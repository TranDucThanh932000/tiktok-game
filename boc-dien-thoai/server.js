import path from 'node:path';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import express from 'express';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { createTikTokNormalizer } from '../shared/tiktok-events.mjs';
import { EventDeduplicator } from '../shared/event-deduplicator.mjs';
import { Board, GiftGate } from './src/board.js';

const root = import.meta.dirname;
const config = JSON.parse(readFileSync(path.join(root, 'config.json'), 'utf8'));
const phones = JSON.parse(readFileSync(path.join(root, 'phones.json'), 'utf8'));
const username = (process.argv[2] ?? config.tiktokUsername ?? '').trim().replace(/^@/, '');
const port = Number(process.env.PORT) || config.port || 3020;
const host = '127.0.0.1';

const giftCoins = config.gift?.coins ?? [1];
const problems = [
  [Array.isArray(giftCoins) && giftCoins.length && giftCoins.every((c) => Number.isInteger(c) && c >= 1), 'gift.coins là danh sách giá quà (xu) được tự vào danh sách, ví dụ [1]'],
  [(config.gift?.cooldownSeconds ?? 10) >= 0, 'gift.cooldownSeconds từ 0 trở lên (0 là mỗi quà một lượt)'],
  [Number.isInteger(config.maxEntries ?? 300) && (config.maxEntries ?? 300) >= 10, 'maxEntries là số dòng giữ lại, số nguyên từ 10'],
  [Array.isArray(phones) && phones.length && phones.every((p) => p.brand && p.model && /^#[0-9a-f]{6}$/i.test(p.color) && p.cam), 'phones.json: mỗi máy cần brand, model, color (#rrggbb), cam'],
].filter(([ok]) => !ok);
if (problems.length) throw new Error(`config: ${problems.map(([, text]) => text).join('; ')}`);

// ---------- Danh sách ----------
const board = new Board(phones, { max: config.maxEntries ?? 300 });
const gate = new GiftGate({ cooldownMs: (config.gift?.cooldownSeconds ?? 10) * 1000 });
const statePath = path.join(process.env.DATA_DIR?.trim() || path.join(root, 'data'), 'list.json');
if (existsSync(statePath)) {
  try {
    board.restore(JSON.parse(readFileSync(statePath, 'utf8')));
    console.log(`[Khôi phục] ${board.entries.length} tên trong danh sách`);
  } catch (err) {
    console.error(`[Khôi phục] Bỏ qua data/list.json hỏng: ${err.message}`);
  }
}
let saveTimer = null;
const saveSoon = () => { saveTimer ??= setTimeout(saveNow, 1000); };
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    mkdirSync(path.dirname(statePath), { recursive: true });
    writeFileSync(`${statePath}.tmp`, JSON.stringify(board));
    renameSync(`${statePath}.tmp`, statePath);
  } catch (err) {
    console.error(`[Lưu] Không lưu được danh sách: ${err.message}`);
  }
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(signal, () => { saveNow(); process.exit(0); });

const clients = new Set();
let status = { connected: false, text: username ? `Chuẩn bị kết nối @${username}` : 'Chưa đặt kênh TikTok, chỉ gõ tên tay' };
const send = (res, message) => res.write(`data: ${JSON.stringify(message)}\n\n`);
const broadcast = (message) => clients.forEach((res) => send(res, message));
function setStatus(connected, text) {
  status = { connected, text };
  console.log(`[TikTok] ${text}`);
  broadcast({ type: 'status', ...status });
}

function addName(name, source) {
  const entry = board.add(name, source);
  if (!entry) return null;
  console.log(`[${source === 'gift' ? 'Quà' : 'Gõ'}] #${board.entries.length} ${entry.name} → ${entry.phone.replace('|', ' ')}`);
  broadcast({ type: 'added', entry });
  saveSoon();
  return entry;
}

// Quà đúng giá trong gift.coins thì tên người gửi tự vào danh sách.
function onGift({ userId, name, giftName, coins, count }) {
  if (!giftCoins.includes(coins)) {
    console.log(`[Quà bỏ qua] ${name}: ${giftName} (${coins} xu) x${count}`);
    return;
  }
  const times = gate.allow(userId, count);
  if (!times) return;
  for (let i = 0; i < times; i++) addName(name, 'gift');
}

// ---------- TikTok LIVE ----------
const normalizer = createTikTokNormalizer({ likeGapToCommunity: false });
let dedup = new EventDeduplicator();
let roomId = '';

function connectTikTok() {
  const conn = new TikTokLiveConnection(username, { processInitialData: false });
  conn.on(WebcastEvent.GIFT, (raw) => {
    try {
      for (const event of normalizer.gift(raw)) {
        if (!dedup.accept(event.eventId) || !event.userId) continue;
        onGift({
          userId: event.userId,
          name: event.nickname || event.username || 'Ẩn danh',
          giftName: event.giftName,
          coins: event.diamonds,
          count: event.repeatCount,
        });
      }
    } catch (err) {
      console.error(`[TikTok] Không đọc được quà: ${err.message}`);
    }
  });
  conn.on(WebcastEvent.STREAM_END, () => setStatus(false, `@${username} đã kết thúc live`));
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
      if (state.roomId !== roomId) {
        roomId = state.roomId;
        normalizer.reset();
        dedup = new EventDeduplicator();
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
app.use(express.json({ limit: '2kb' }));

app.get('/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  res.write('retry: 2000\n\n');
  send(res, { type: 'snapshot', status, phones, entries: board.entries });
  clients.add(res);
  res.on('close', () => clients.delete(res));
});
setInterval(() => clients.forEach((res) => res.write(': ping\n\n')), 20_000);

app.post('/api/add', (req, res) => {
  const entry = addName(req.body?.name, 'type');
  res.status(entry ? 200 : 400).json({ ok: Boolean(entry) });
});
app.post('/api/remove', (req, res) => {
  const ok = board.remove(String(req.body?.id ?? ''));
  if (ok) { broadcast({ type: 'removed', id: req.body.id }); saveSoon(); }
  res.json({ ok });
});
app.post('/api/clear', (req, res) => {
  board.clear();
  broadcast({ type: 'cleared' });
  saveSoon();
  console.log('[Xóa hết] Danh sách trống');
  res.json({ ok: true });
});
// Quà giả để thử không cần live: npm run thu-qua -- "Tên" [xu]
app.post('/api/test-gift', (req, res) => {
  const name = String(req.body?.name ?? '').trim() || 'Khách thử';
  onGift({ userId: `test:${name}`, name, giftName: 'Quà thử', coins: Number(req.body?.coins) || 1, count: Number(req.body?.count) || 1 });
  res.json({ ok: true });
});

app
  .listen(port, host, () => {
    console.log(`Bốc Điện Thoại: http://${host}:${port}/`);
    console.log(`Quà ${giftCoins.join(', ')} xu tự vào danh sách · mỗi người tối đa 1 lần / ${config.gift?.cooldownSeconds ?? 10} giây`);
    if (username) connectTikTok();
    else console.log('[TikTok] Chưa đặt tiktokUsername trong config.json, chỉ gõ tên tay');
  })
  .on('error', (err) => {
    console.error(err.code === 'EADDRINUSE' ? `Cổng ${port} đang bận: game có lẽ đã chạy rồi.` : err.message);
    process.exit(1);
  });
