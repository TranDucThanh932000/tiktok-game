// Server Bói Tình Yêu: phục vụ public/ và nối TikTok LIVE để ghi log quà (tên người gửi + tên quà).
// Quà chỉ được ghi log, không đổi kết quả bói.
import http from 'node:http';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { createTikTokNormalizer } from '../shared/tiktok-events.mjs';
import { EventDeduplicator } from '../shared/event-deduplicator.mjs';
import { PrintQueue } from './src/print-queue.js';

const root = import.meta.dirname;
const publicDir = path.join(root, 'public');
const config = JSON.parse(readFileSync(path.join(root, 'config.json'), 'utf8'));
const username = (process.argv[2] ?? config.tiktokUsername ?? '').trim().replace(/^@/, '');
const port = Number(process.env.PORT) || config.port || 3021;
const host = '127.0.0.1';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

// Máy in avatar: quà từ print.minCoins xu thì in avatar người gửi (trang printer.html lo phần Bluetooth).
const printConfig = {
  minCoins: 20,
  cooldownSeconds: 10,
  deviceName: 'PD01',
  energy: 10000,
  density: 130,
  feedAfter: 2,
  ...config.print,
};
const queue = new PrintQueue({ minCoins: printConfig.minCoins, cooldownMs: printConfig.cooldownSeconds * 1000 });
const queuePath = path.join(root, 'data', 'print-queue.json');
if (existsSync(queuePath)) {
  try {
    queue.restore(JSON.parse(readFileSync(queuePath, 'utf8')));
    const waiting = queue.list().filter((j) => j.state === 'pending').length;
    if (waiting) console.log(`[In] Còn ${waiting} avatar chờ in từ lần trước`);
  } catch (err) {
    console.error(`[In] Bỏ qua data/print-queue.json hỏng: ${err.message}`);
  }
}
function saveQueue() {
  try {
    mkdirSync(path.dirname(queuePath), { recursive: true });
    writeFileSync(`${queuePath}.tmp`, JSON.stringify(queue));
    renameSync(`${queuePath}.tmp`, queuePath);
  } catch (err) {
    console.error(`[In] Không lưu được hàng chờ in: ${err.message}`);
  }
}
// Trang máy in không cần địa chỉ ảnh gốc, chỉ cần biết có avatar hay không.
const publicJob = ({ avatar, ...job }) => ({ ...job, hasAvatar: Boolean(avatar) });
function jobsChanged() {
  saveQueue();
  broadcast({ type: 'jobs', jobs: queue.list().map(publicJob) });
}
const printerPages = () => [...clients].filter((res) => res.isPrinter).length;

// ---------- Gửi log xuống trang (Server-Sent Events) ----------
const clients = new Set();
const recent = []; // vài quà gần nhất, trang mở sau vẫn thấy trong Console
let status = { connected: false, text: username ? `Chuẩn bị kết nối @${username}` : 'Chưa đặt tiktokUsername trong config.json' };
const send = (res, message) => res.write(`data: ${JSON.stringify(message)}\n\n`);
const broadcast = (message) => clients.forEach((res) => send(res, message));

function setStatus(connected, text) {
  status = { connected, text };
  console.log(`[TikTok] ${text}`);
  broadcast({ type: 'status', ...status });
}

const time = (ms) => new Date(ms).toLocaleTimeString('vi-VN', { hour12: false });

function logGift({ userId, avatar, ...gift }) {
  const job = queue.consider({ userId, avatar, name: gift.name, username: gift.username, giftName: gift.giftName, coins: gift.coins });
  gift.print = Boolean(job);
  const who = gift.username && gift.username !== gift.name ? `${gift.name} (@${gift.username})` : gift.name;
  console.log(`[Quà ${time(gift.at)}] ${who} → ${gift.giftName} x${gift.count}${gift.coins ? ` (${gift.coins} xu)` : ''}${job ? ' → in avatar' : ''}`);
  if (job && !printerPages()) console.log('[In] Trang máy in chưa mở, avatar sẽ in khi mở trang và nối máy in');
  recent.push(gift);
  if (recent.length > 50) recent.shift();
  broadcast({ type: 'gift', gift });
  if (job) jobsChanged();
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
        if (!dedup.accept(event.eventId)) continue;
        logGift({
          userId: event.userId,
          avatar: event.avatar,
          at: event.timestamp,
          name: event.nickname || event.username || 'Ẩn danh',
          username: event.username,
          giftName: event.giftName || `Quà #${event.giftId}`,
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
function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; if (body.length > 2048) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${host}`);
  // Chỉ trả lời yêu cầu gửi tới chính máy này (chặn DNS rebinding).
  const hostname = (req.headers.host ?? '').replace(/:\d+$/, '');
  if (!['127.0.0.1', 'localhost'].includes(hostname)) { res.writeHead(403).end(); return; }

  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    res.isPrinter = url.searchParams.has('printer');
    send(res, { type: 'snapshot', status, gifts: recent, print: printConfig, jobs: queue.list().map(publicJob) });
    clients.add(res);
    if (res.isPrinter) console.log('[In] Trang máy in đã mở');
    res.on('close', () => clients.delete(res));
    return;
  }

  const json = (code, data) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));

  // Quà giả để thử không cần live: npm run thu-qua -- "Tên" "Tên quà" [xu] [số lượng]
  if (url.pathname === '/api/test-gift' && req.method === 'POST') {
    const body = await readBody(req);
    const name = String(body.name ?? '').trim().slice(0, 24) || 'Khách thử';
    logGift({
      userId: `test:${name}`,
      avatar: String(body.avatar ?? ''),
      at: Date.now(),
      name,
      username: '',
      giftName: String(body.gift ?? '').trim().slice(0, 40) || 'Hoa hồng',
      coins: Number(body.coins) || 1,
      count: Number(body.count) || 1,
    });
    json(200, { ok: true });
    return;
  }

  // Trang máy in: nhận lệnh, báo xong/lỗi, in lại, lấy avatar
  const printMatch = url.pathname.match(/^\/api\/print\/([\w-]+)\/(claim|done|retry|avatar)$/);
  if (printMatch) {
    const [, id, action] = printMatch;
    if (action === 'avatar') {
      const job = queue.get(id);
      if (!job?.avatar) { res.writeHead(404).end(); return; }
      try {
        const upstream = await fetch(job.avatar, {
          signal: AbortSignal.timeout(10_000),
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36' },
        });
        const type = upstream.headers.get('content-type') ?? '';
        if (!upstream.ok || !type.startsWith('image/')) throw new Error(`HTTP ${upstream.status} ${type}`);
        const body = Buffer.from(await upstream.arrayBuffer());
        if (body.length > 5_000_000) throw new Error('ảnh quá lớn');
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
      } catch (err) {
        console.error(`[In] Không tải được avatar của ${job.name}: ${err.message}`);
        res.writeHead(502).end();
      }
      return;
    }
    if (req.method !== 'POST') { res.writeHead(405).end(); return; }
    const body = await readBody(req);
    let job = null;
    if (action === 'claim') job = queue.claim(id);
    if (action === 'retry') job = queue.retry(id);
    if (action === 'done') {
      job = queue.finish(id, Boolean(body.ok), body.error);
      if (job) console.log(job.state === 'done' ? `[In] Đã in avatar ${job.name}` : `[In] In avatar ${job.name} lỗi (${job.error})${job.state === 'failed' ? ', đã dừng thử lại' : ', sẽ thử lại'}`);
    }
    if (job) jobsChanged();
    json(job ? 200 : 409, { ok: Boolean(job), job: job && publicJob(job) });
    return;
  }

  if (url.pathname === '/api/printer-status' && req.method === 'POST') {
    const body = await readBody(req);
    console.log(`[Máy in] ${String(body.text ?? '').slice(0, 200)}`);
    json(200, { ok: true });
    return;
  }

  const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const file = path.join(publicDir, rel);
  if (!file.startsWith(publicDir + path.sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Không tìm thấy');
  }
});
setInterval(() => clients.forEach((res) => res.write(': ping\n\n')), 20_000);

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Cổng ${port} đang bận: game có lẽ đã chạy rồi.` : err.message);
  process.exit(1);
});
server.listen(port, host, () => {
  console.log(`Bói Tình Yêu: http://${host}:${port}/`);
  console.log(`Máy in: http://${host}:${port}/printer.html · quà từ ${printConfig.minCoins} xu thì in avatar`);
  if (username) connectTikTok();
  else console.log('[TikTok] Chưa đặt tiktokUsername trong config.json, chỉ bói bằng gõ tên');
});
