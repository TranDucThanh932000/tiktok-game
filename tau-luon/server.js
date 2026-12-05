import path from 'node:path';
import { appendFileSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseEnv } from 'node:util';
import express from 'express';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { createTikTokNormalizer, safeImageUrl, userOf } from '../shared/tiktok-events.mjs';
import { EventDeduplicator } from '../shared/event-deduplicator.mjs';
import { Park } from './src/park.js';
import { Announcer } from './src/announcer.js';
import { createClipCache, createEdgeWorker } from './src/tts.js';
import { RIDES, rideAt, rideTitle } from './src/rides.js';
import { staticLines } from './src/lines.js';

const root = import.meta.dirname;
const config = JSON.parse(readFileSync(path.join(root, 'config.json'), 'utf8'));
const username = (process.argv[2] ?? config.tiktokUsername ?? '').trim().replace(/^@/, '');
const port = Number(process.env.PORT) || config.port || 3022;
const host = '127.0.0.1';
// DATA_DIR để chạy thử song song mà không đụng sổ con dấu đang có; giọng đọc vẫn dùng chung data/tts.
const dataDir = process.env.DATA_DIR?.trim() || path.join(root, 'data');
const ttsDir = path.join(root, 'data', 'tts');

const positive = (value) => Number.isFinite(value) && value > 0;
const timing = config.timing ?? {};
const TIMING_KEYS = ['serveSeconds', 'boardingMaxSeconds', 'emptyLineSeconds', 'finalCallSeconds', 'testRunSeconds', 'dispatchSeconds', 'rideSeconds', 'photoSeconds', 'nextSeconds'];
const problems = [
  [[2, 4, 6].includes(config.train?.seatsPerCar), 'train.seatsPerCar là 2, 4 hoặc 6'],
  [Number.isInteger(config.train?.minCars) && Number.isInteger(config.train?.maxCars) && config.train.minCars >= 1 && config.train.maxCars >= config.train.minCars && config.train.maxCars <= 10, 'train: minCars từ 1, maxCars từ minCars tới 10'],
  [TIMING_KEYS.every((key) => positive(timing[key])), `timing: ${TIMING_KEYS.join(', ')} là số giây lớn hơn 0`],
  [timing.rideSeconds >= 15, 'timing.rideSeconds từ 15 giây (tàu cần chạy hết đường ray)'],
  [Array.isArray(config.vip) && config.vip.length && config.vip.every((tier) => Number.isInteger(tier.coins) && tier.coins >= 1 && tier.label), 'vip: mỗi mức cần coins (số nguyên từ 1) và label'],
  [['pa', 'attendant', 'station'].every((key) => typeof config.voices?.[key]?.voice === 'string'), 'voices cần pa, attendant, station, mỗi cái có voice (vd en-US-AriaNeural)'],
  [Number.isInteger(config.maxQueue) && config.maxQueue >= 10, 'maxQueue là số nguyên từ 10'],
  [typeof config.station === 'string' && config.station.trim() !== '', 'station là tên sân ga, vd "A"'],
  [positive(config.announcements?.idleMinSeconds) && config.announcements.idleMaxSeconds >= config.announcements.idleMinSeconds, 'announcements: idleMinSeconds lớn hơn 0, idleMaxSeconds từ idleMinSeconds'],
  [Number.isFinite(config.social?.thankEverySeconds) && config.social.thankEverySeconds >= 0, 'social.thankEverySeconds là số giây từ 0'],
].filter(([ok]) => !ok);
if (problems.length) throw new Error(`config.json: ${problems.map(([, text]) => text).join('; ')}`);

const clients = new Set();
let status = { connected: false, text: username ? `Chuẩn bị kết nối @${username}` : 'Chế độ thử: chưa đặt kênh TikTok' };
const send = (res, message) => res.write(`data: ${JSON.stringify(message)}\n\n`);
const broadcast = (message) => clients.forEach((res) => send(res, message));

function setStatus(connected, text) {
  status = { connected, text };
  console.log(`[TikTok] ${text}`);
  broadcast({ type: 'status', ...status });
}

const lastSeen = new Map();
function cooledDown(key, ms) {
  const now = Date.now();
  if (now - (lastSeen.get(key) ?? 0) < ms) return false;
  lastSeen.delete(key);
  lastSeen.set(key, now);
  if (lastSeen.size > 5000) lastSeen.delete(lastSeen.keys().next().value);
  return true;
}

// ---------- Giọng đọc Microsoft Edge ----------
const ttsOn = config.tts?.enabled !== false;
const worker = createEdgeWorker({ python: config.tts?.python || 'python', script: path.join(root, 'scripts', 'edge_tts_worker.py') });
const cache = createClipCache({
  dir: ttsDir,
  synth: worker.synth,
  enabled: ttsOn,
  onError(err, text) {
    if (cooledDown(`tts:${err.message}`, 60_000)) console.error(`[Giọng] Lỗi đọc "${text.slice(0, 60)}": ${err.message}`);
  },
});
const voices = config.voices;

let safeMode = false;
const announcer = new Announcer({
  profiles: voices,
  cache,
  enabled: () => !safeMode,
  emit(msg) {
    broadcast(msg);
    if (msg.channel === 'pa') console.log(`[Loa] ${msg.caption}`);
  },
});

function ttsInfo() {
  let clips = 0;
  try {
    clips = readdirSync(ttsDir).filter((name) => name.endsWith('.mp3')).length;
  } catch {
    // Chưa có thư mục giọng.
  }
  return { enabled: ttsOn, ...worker.info(), clips, browserFallback: config.tts?.browserFallback !== false };
}
let ttsSent = '';
setInterval(() => {
  const info = ttsInfo();
  const text = JSON.stringify(info);
  if (text !== ttsSent) {
    ttsSent = text;
    broadcast({ type: 'tts', ...info });
  }
}, 5000);

// Tạo sẵn mọi câu cố định (tàu đang mở trước), chỉ lần đầu; sau đó đọc từ data/tts.
function warmVoices() {
  const rides = RIDES.map((_, i) => rideTitle(rideAt(park.rideIndex + i)));
  const list = staticLines({ rides, park: park.parkName, station: config.station, seconds: config.timing.finalCallSeconds, maxCars: config.train.maxCars, rows: config.train.seatsPerCar / 2 });
  const missing = list.filter(({ channel, text }) => !cache.ready(text, voices[channel]));
  if (!missing.length) return console.log(`[Giọng] Đã có sẵn ${list.length} câu cố định`);
  console.log(`[Giọng] Đang tạo ${missing.length} câu bằng giọng Microsoft Edge, chỉ lần đầu (khoảng ${Math.max(1, Math.ceil(missing.length / 120))} phút)...`);
  let made = 0;
  Promise.all(missing.map(({ channel, text }) => cache.clip(text, voices[channel]).then((id) => id && made++))).then(() => {
    console.log(`[Giọng] Xong câu cố định: ${made}/${missing.length}${made < missing.length ? ' (câu lỗi sẽ thử lại khi cần đọc)' : ''}`);
    broadcast({ type: 'tts', ...ttsInfo() });
  });
}

// ---------- Công viên ----------
const vipLabel = (guest) => (guest?.tier ? ` [${guest.tier}]` : '');
function logEvent(msg) {
  if (msg.type === 'vip') console.log(`[VIP] ${msg.guest.name}${vipLabel(msg.guest)}${msg.next ? ' · chuyến sau' : ''}`);
  if (msg.type === 'upgrade') console.log(`[Đổi ghế] ${msg.guest.name} → ${msg.seat.label}`);
  if (msg.type === 'capacity') console.log(`[Nối toa] ${msg.cars} toa · ${msg.capacity} ghế`);
  if (msg.type === 'boarding') console.log(`[Mở cửa] ${msg.ride.name} · chuyến #${msg.rideNo} · ${msg.capacity} ghế`);
  if (msg.type === 'dispatch') console.log(msg.test ? '[Xuất phát] Chạy thử (không có khách)' : `[Xuất phát] ${msg.riders} khách`);
  if (msg.type === 'photo' && !msg.test) console.log(`[Về ga] ${msg.ride.name} #${msg.rideNo} · ${msg.riders.length} khách · ghế đầu: ${msg.top.map((r) => r.guest.name).join(', ')}`);
  if (msg.type === 'toast' && msg.guest) console.log(`[${msg.kind === 'follow' ? 'Follow' : 'Share'}] ${msg.guest.name}`);
}

const statePath = path.join(dataDir, 'park.json');
const park = new Park(config, {
  voice: announcer,
  emit(msg) {
    broadcast(msg);
    logEvent(msg);
  },
});
try {
  const count = park.importState(JSON.parse(readFileSync(statePath, 'utf8')));
  console.log(`[Sổ] Đã nạp ${count} khách có con dấu · chuyến #${park.rideNo} · tàu ${park.ride.name}`);
} catch {
  // Chưa có sổ cũ.
}
function save() {
  if (!park.saveDirty) return;
  park.saveDirty = false;
  try {
    mkdirSync(path.dirname(statePath), { recursive: true });
    writeFileSync(`${statePath}.tmp`, JSON.stringify(park.exportState()));
    renameSync(`${statePath}.tmp`, statePath);
  } catch (err) {
    console.error(`[Sổ] Không lưu được: ${err.message}`);
  }
}
setInterval(save, 5000);
park.start();
setInterval(() => {
  park.tick();
  announcer.tick();
}, 100);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) {
  process.on(signal, () => {
    save();
    worker.stop();
    process.exit(0);
  });
}

// Âm lượng do bảng điều khiển chỉnh, lưu lại cho lần bật sau.
const audioPath = path.join(dataDir, 'audio.json');
let audio = { ...config.audio };
try {
  audio = { ...audio, ...JSON.parse(readFileSync(audioPath, 'utf8')) };
} catch {
  // Dùng mức trong config.json.
}

// ---------- Chế độ an toàn, cảnh báo TikTok, Telegram ----------
function setSafeMode(on, reason) {
  if (safeMode === on) return;
  safeMode = on;
  console.log(`[Chế độ an toàn] ${on ? `Bật: ${reason}` : 'Tắt'}`);
  broadcast({ type: 'safe-mode', on });
  if (on) announcer.stop();
}

const MODERATION_TYPES = new Set(['WebcastPerceptionMessage', 'WebcastNoticeMessage', 'WebcastPartnershipPunishMessage', 'WebcastRoomVerifyMessage']);
const alerts = [];
const textOf = (t) => (typeof t === 'string' ? t : t?.defaultPattern || '');
// TikTok cũng đẩy các tin này với mọi trường rỗng; như vậy không phải cảnh báo.
const hasContent = (value) =>
  Array.isArray(value) ? value.some(hasContent) : value && typeof value === 'object' ? Object.values(value).some(hasContent) : Boolean(value) && value !== '0';

function reportModeration(type, data) {
  const punish = data.punishInfo ?? {};
  const dialog = data.dialog ?? data.perceptionDialog ?? {};
  const parts = [punish.showReason, punish.punishReason, dialog.title, dialog.subTitle, dialog.policyTip, data.noticeTitle, data.noticeContent, data.violationReason, data.content, data.tips, data.toast, data.floatText, data.common?.displayText];
  const text = parts.map(textOf).filter((part) => part && part !== '0').join(' · ').slice(0, 300) || type;
  console.warn(`[TikTok cảnh báo] ${type}: ${text}`);
  const raw = JSON.stringify(data, (key, value) => (typeof value === 'bigint' ? String(value) : value));
  appendFileSync(path.join(root, 'moderation.log'), `${new Date().toISOString()} ${type} ${raw}\n`);
  const alert = { at: Date.now(), text };
  alerts.push(alert);
  if (alerts.length > 10) alerts.shift();
  broadcast({ type: 'moderation', ...alert });
  setSafeMode(true, 'có cảnh báo TikTok');
  if (cooledDown(`telegram:${text}`, 600_000)) {
    const at = new Date(alert.at).toLocaleTimeString('vi-VN');
    alertTelegram(`⚠️ TikTok cảnh báo phiên live @${username} (Thrill Park) lúc ${at}\n${text}\nHãy kiểm tra hộp thư TikTok.`);
  }
}

// Đọc .env mỗi lần gửi, sửa Telegram không cần bật lại server.
function telegramConfig() {
  let file = {};
  try {
    file = parseEnv(readFileSync(path.join(root, '.env'), 'utf8'));
  } catch {
    // Không có .env: chỉ dùng biến môi trường.
  }
  const read = (key) => String(file[key] ?? process.env[key] ?? '').trim();
  return { token: read('TELEGRAM_BOT_TOKEN'), chatId: read('TELEGRAM_ADMIN_CHAT_ID') };
}

// Trả lời lỗi, hoặc '' khi đã gửi. Token nằm trong URL nên không bao giờ in URL ra.
async function sendTelegram(text) {
  const { token, chatId } = telegramConfig();
  if (!token || !chatId) return 'Thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_ADMIN_CHAT_ID trong .env';
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return '';
    const body = await res.json().catch(() => ({}));
    return `Telegram báo lỗi ${res.status}: ${body.description ?? ''}`.trim();
  } catch (err) {
    return `Không gửi được Telegram: ${err.message}`;
  }
}

async function alertTelegram(text) {
  for (let attempt = 1; attempt <= 30; attempt++) {
    const error = await sendTelegram(text);
    if (!error) return;
    if (attempt === 1) console.error(`[Telegram] ${error}. Sẽ thử lại mỗi phút trong 30 phút.`);
    await sleep(60_000);
  }
}

// ---------- TikTok LIVE ----------
let session = { roomId: '', diamonds: 0, gifts: 0 };
let viewers = 0;
const normalizer = createTikTokNormalizer({ likeGapToCommunity: false });
let dedup = new EventDeduplicator();
const viewerOf = (event) => (event.userId ? { id: event.userId, name: event.nickname || event.username || 'Guest', avatar: event.avatar } : null);

function connectTikTok() {
  const conn = new TikTokLiveConnection(username, { processInitialData: false });
  const receive = (type, handle) => (raw) => {
    try {
      for (const event of normalizer[type](raw)) {
        if (!dedup.accept(event.eventId)) continue;
        const who = viewerOf(event);
        if (who) handle(event, who);
      }
    } catch (err) {
      console.error(`[TikTok] Không đọc được ${type}: ${err.message}`);
    }
  };

  conn.on(ControlEvent.DECODED_DATA, (type, event) => {
    const data = event?.data ?? event ?? {};
    const { common, ...fields } = data;
    const warning = type === 'WebcastControlMessage' ? [data.punishInfo, data.perceptionDialog] : MODERATION_TYPES.has(type) ? [fields, common?.displayText] : [];
    if (hasContent(warning)) reportModeration(type, data);
  });
  conn.on(WebcastEvent.CHAT, receive('comment', (event, who) => park.comment(who, event.message.slice(0, 200))));
  conn.on(WebcastEvent.LIKE, receive('like', (event, who) => park.like(who, event.count)));
  conn.on(WebcastEvent.SHARE, receive('share', (event, who) => park.social(who, 'share')));
  conn.on(
    WebcastEvent.GIFT,
    receive('gift', (event, who) => {
      session.diamonds += event.diamonds * event.repeatCount;
      session.gifts += event.repeatCount;
      broadcast({ type: 'session', ...session });
      console.log(`[Quà TikTok] ${who.name}: ${event.giftName || 'quà'} (${event.diamonds} xu) x${event.repeatCount}`);
      park.gift(who, event.diamonds, event.repeatCount);
    }),
  );
  conn.on(WebcastEvent.FOLLOW, (raw) => {
    const user = userOf(raw?.user);
    const msgId = raw?.common?.msgId != null ? `follow:${raw.common.msgId}` : '';
    if (!user.userId || (msgId && !dedup.accept(msgId))) return;
    park.social({ id: user.userId, name: user.nickname || user.username, avatar: user.avatar }, 'follow');
  });
  // Vào phòng live là tự đứng vào hàng thường (action 1 = vào phòng; các action khác như đăng ký thì bỏ qua).
  conn.on(WebcastEvent.MEMBER, (raw) => {
    if (Number(raw?.action) > 1) return;
    const user = userOf(raw?.user);
    const msgId = raw?.common?.msgId != null ? `member:${raw.common.msgId}` : '';
    if (!user.userId || (msgId && !dedup.accept(msgId))) return;
    park.enter({ id: user.userId, name: user.nickname || user.username, avatar: user.avatar });
  });
  conn.on(WebcastEvent.ROOM_USER, (e) => {
    const count = Number(e.total ?? e.viewerCount);
    if (Number.isFinite(count) && count >= 0 && count !== viewers) {
      viewers = count;
      broadcast({ type: 'viewers', count });
    }
  });
  conn.on(WebcastEvent.STREAM_END, ({ action }) => {
    console.log(`[Phiên live] Tổng: ${session.diamonds.toLocaleString('vi-VN')} kim cương từ ${session.gifts} quà`);
    if (action === 4) reportModeration('StreamSuspended', { tips: 'TikTok đã đình chỉ phiên live' });
    setStatus(false, action === 4 ? `TikTok đã đình chỉ phiên live của @${username}` : `@${username} đã kết thúc live`);
  });
  conn.on(ControlEvent.ERROR, (err) => console.error('[TikTok]', err?.message ?? err));
  conn.on(ControlEvent.DISCONNECTED, () => retry(10_000, 'Mất kết nối TikTok'));

  let timer;
  let busy = false;
  function retry(ms, reason) {
    setStatus(false, `${reason}, thử lại sau ${ms / 1000} giây`);
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  }
  async function run() {
    if (busy || conn.isConnected) return;
    busy = true;
    try {
      setStatus(false, `Đang chờ @${username} lên live...`);
      await conn.waitUntilLive(30);
      const state = await conn.connect();
      if (state.roomId !== session.roomId) {
        session = { roomId: state.roomId, diamonds: 0, gifts: 0 };
        normalizer.reset();
        dedup = new EventDeduplicator();
        broadcast({ type: 'session', ...session });
      }
      setStatus(true, `Đã kết nối live @${username} (room ${state.roomId})`);
    } catch (err) {
      retry(30_000, `Lỗi: ${err?.message ?? err}`);
    } finally {
      busy = false;
    }
  }
  run();
}

// ---------- Web server ----------
const app = express();
app.disable('x-powered-by');
// Chỉ trả lời yêu cầu gửi tới chính máy này (chặn DNS rebinding).
app.use((req, res, next) => (['127.0.0.1', 'localhost'].includes(req.hostname) ? next() : res.status(403).end()));
app.use(express.static(path.join(root, 'public')));
app.use(express.json({ limit: '4kb' }));

app.get('/health', (req, res) => res.json({ app: 'tau-luon' }));

app.get('/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 2000\n\n');
  send(res, {
    type: 'snapshot',
    park: config.parkName,
    station: config.station,
    rides: RIDES,
    status,
    session,
    viewers,
    safeMode,
    alerts,
    audio,
    tts: ttsInfo(),
    voices: Object.fromEntries(Object.entries(voices).map(([key, profile]) => [key, profile.voice])),
    state: park.state(),
  });
  clients.add(res);
  res.on('close', () => clients.delete(res));
});
setInterval(() => clients.forEach((res) => res.write(': ping\n\n')), 20_000);

app.get('/tts/:id', (req, res) => {
  const buf = cache.audio(req.params.id);
  if (!buf) return res.status(404).end();
  res.set('Cache-Control', 'public, max-age=31536000, immutable').type('audio/mpeg').send(buf);
});

const clampInt = (value, min, max) => Math.min(max, Math.max(min, Math.trunc(Number(value)) || min));
const SAMPLE_NAMES = ['Lily', 'Minh Anh', 'Carlos', 'Yuki', 'Ahmed', 'Sofia', 'Tuấn Kiệt', 'Emma', 'Noah', 'Linh Chi', 'Jack', 'Olivia', 'Mateo', 'Hana', 'Bảo Ngọc', 'Lucas', 'Aria', 'Diego', 'Mai', 'Ethan'];
let sampleNo = 0;

// Chỉ nhận JSON: trình duyệt không gửi được application/json sang trang khác nếu không qua CORS preflight.
app.post('/api/simulate', (req, res) => {
  if (!req.is('application/json')) return res.status(415).end();
  const { kind, name, text, coins, count, avatar } = req.body ?? {};
  const nickname = Array.from(typeof name === 'string' && name.trim() ? name.trim() : 'Bạn thử').slice(0, 24).join('');
  const who = { id: `sim:${nickname}`, name: nickname, avatar: safeImageUrl(avatar ?? '') };
  if (kind === 'chat') return res.json({ result: park.comment(who, String(text ?? 'hi').slice(0, 200)) });
  if (kind === 'enter') return res.json({ result: park.enter(who) });
  if (kind === 'like') return res.json({ result: park.like(who, clampInt(count, 1, 500)) });
  if (kind === 'gift') return res.json({ result: park.gift(who, clampInt(coins, 1, 50_000), clampInt(count, 1, 999)) });
  if (kind === 'follow' || kind === 'share') return res.json({ result: park.social(who, kind) });
  if (kind === 'crowd') {
    const n = clampInt(count, 1, 50);
    for (let i = 0; i < n; i++) {
      const base = SAMPLE_NAMES[sampleNo % SAMPLE_NAMES.length];
      sampleNo++;
      park.enter({ id: `sim:crowd:${sampleNo}`, name: sampleNo > SAMPLE_NAMES.length ? `${base} ${sampleNo}` : base, avatar: '' });
    }
    return res.json({ result: `+${n}` });
  }
  res.status(400).json({ error: 'kind không hợp lệ' });
});

const controls = {
  dispatch: () => park.dispatchNow(),
  skip: () => park.skip(),
  next: () => park.nextRide(),
  announce: () => park.announce(),
  reset: () => park.reset(),
};
app.post('/api/control', (req, res) => {
  if (!req.is('application/json')) return res.status(415).end();
  const action = controls[req.body?.action];
  if (!action) return res.status(400).json({ error: 'action không hợp lệ' });
  res.json({ ok: action() });
});

// Đọc thử một câu bằng một trong ba giọng (bảng điều khiển).
app.post('/api/say', (req, res) => {
  if (!req.is('application/json')) return res.status(415).end();
  const channel = ['pa', 'attendant', 'station'].includes(req.body?.channel) ? req.body.channel : 'pa';
  const text = String(req.body?.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!text) return res.status(400).json({ error: 'Chưa có câu để đọc' });
  res.json({ ok: announcer.say(channel, [text], { priority: 4, maxWaitMs: 20_000, loadMs: 15_000 }) });
});

app.post('/api/audio', (req, res) => {
  if (!req.is('application/json')) return res.status(415).end();
  for (const key of ['music', 'ambience', 'sfx', 'voice', 'loudspeaker']) {
    const value = Number(req.body?.[key]);
    if (Number.isFinite(value)) audio[key] = Math.min(2, Math.max(0, Math.round(value * 100) / 100));
  }
  broadcast({ type: 'audio', ...audio });
  try {
    mkdirSync(path.dirname(audioPath), { recursive: true });
    writeFileSync(audioPath, JSON.stringify(audio));
  } catch (err) {
    console.error(`[Âm lượng] Không lưu được: ${err.message}`);
  }
  res.json(audio);
});

app.post('/api/safe-mode', (req, res) => {
  if (!req.is('application/json')) return res.status(415).end();
  setSafeMode(req.body?.on === true, 'bật tay từ bảng điều khiển');
  res.status(204).end();
});

app.post('/api/telegram-test', async (req, res) => {
  if (!req.is('application/json')) return res.status(415).end();
  const error = await sendTelegram('✅ Thrill Park đã kết nối Telegram. Nếu TikTok cảnh báo phiên live, tin sẽ được gửi vào đây.');
  res.json({ message: error || 'Đã gửi tin thử, bạn kiểm tra Telegram nhé.' });
});

app.listen(port, host, (err) => {
  if (err) throw err;
  console.log(`Màn hình game:   http://${host}:${port}/`);
  console.log(`Bảng điều khiển: http://${host}:${port}/panel.html`);
  console.log(`Vào phòng là xếp hàng (comment ${config.joinWords?.length ? `"${config.joinWords[0]}"` : 'bất kỳ'} để đi lại chuyến sau) · quà bất kỳ vào làn VIP · tàu ${config.train.minCars}-${config.train.maxCars} toa x ${config.train.seatsPerCar} ghế`);
  const { token, chatId } = telegramConfig();
  console.log(token && chatId ? 'Báo cảnh báo qua Telegram: bật' : 'Báo cảnh báo qua Telegram: tắt (thiếu TELEGRAM_BOT_TOKEN hoặc TELEGRAM_ADMIN_CHAT_ID trong .env)');
  if (ttsOn) {
    console.log(`Giọng Microsoft Edge: loa ${voices.pa.voice} · nhân viên ${voices.attendant.voice} · điều khiển tàu ${voices.station.voice}`);
    worker.start();
    warmVoices();
  } else console.log('Giọng đọc: tắt (tts.enabled = false), chỉ hiện chữ');
  if (username) connectTikTok();
  else console.log('Chưa đặt kênh TikTok (npm start -- ten_kenh, hoặc tiktokUsername trong config.json). Đang ở chế độ thử.');
});
