// Trang máy in: nối PD01 qua Web Bluetooth, nhận lệnh in từ server, vẽ avatar đen trắng rồi in.
const $ = (id) => document.getElementById(id);
const SERVICE = 0xae30;
const TX = 0xae01; // ghi lệnh
const RX = 0xae02; // máy in báo lại (tạm dừng / hết giấy)
const W = CatPrinter.WIDTH;
const WRITE_GAP_MS = 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let cfg = { deviceName: 'PD01', minCoins: 20, energy: 10000, density: 130, feedAfter: 2 };
let jobs = [];
let printer = null; // { device, tx }
let lastDevice = null;
let busy = false;
let paused = false;
let chunk = 60;
let reconnectTimer = null;

// ---------- Trạng thái ----------
function status(text, kind = '', report = false) {
  $('statusText').textContent = text;
  $('dot').className = `dot ${kind}`;
  $('connect').textContent = printer ? 'Nối máy khác' : 'Nối máy in';
  $('test').disabled = !printer || busy;
  console.log(`[Máy in] ${text}`);
  if (report) post('/api/printer-status', { text }).catch(() => {});
}

async function post(url, body = {}) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return res.json().catch(() => ({ ok: false }));
}

// ---------- Bluetooth ----------
async function connectDevice(device) {
  clearTimeout(reconnectTimer);
  lastDevice = device;
  status(`Đang nối ${device.name ?? 'máy in'}...`, 'busy');
  const gatt = await device.gatt.connect();
  const service = await gatt.getPrimaryService(SERVICE);
  const tx = await service.getCharacteristic(TX);
  try {
    const rx = await service.getCharacteristic(RX);
    await rx.startNotifications();
    rx.addEventListener('characteristicvaluechanged', onNotice);
  } catch { /* máy không có kênh báo lại thì vẫn in được */ }
  if (!device.watching) {
    device.addEventListener('gattserverdisconnected', onDisconnected);
    device.watching = true;
  }
  printer = { device, tx };
  paused = false;
  status(`Đã nối ${device.name ?? 'máy in'}`, 'ok', true);
  pump();
}

function onDisconnected() {
  printer = null;
  status('Mất kết nối máy in, đang nối lại...', 'bad', true);
  scheduleReconnect(3000);
}

function scheduleReconnect(ms) {
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(async () => {
    if (printer || !lastDevice) return;
    try { await connectDevice(lastDevice); } catch (err) {
      status(`Chưa nối được máy in (${err.message}). Bật máy in lên, đang thử lại...`, 'bad');
      scheduleReconnect(10_000);
    }
  }, ms);
}

function onNotice(e) {
  const notice = CatPrinter.parseNotice(new Uint8Array(e.target.value.buffer));
  if (notice?.type === 'flow') paused = notice.pause;
  if (notice?.type === 'state' && notice.problem) status(notice.problem, 'bad', true);
}

async function choosePrinter() {
  try {
    const device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: cfg.deviceName }, { services: [SERVICE] }],
      optionalServices: [SERVICE],
    });
    if (printer?.device !== device) printer?.device.gatt.disconnect();
    await connectDevice(device);
  } catch (err) {
    if (err.name !== 'NotFoundError') status(`Không nối được: ${err.message}`, 'bad', true);
    else if (!printer) status('Chưa chọn máy in', '');
  }
}

// Mở lại trang thì tự nối máy đã chọn lần trước (không cần bấm).
async function autoConnect() {
  if (!navigator.bluetooth?.getDevices) {
    status('Bấm "Nối máy in" rồi chọn ' + cfg.deviceName);
    return;
  }
  const devices = await navigator.bluetooth.getDevices();
  const device = devices.find((d) => (d.name ?? '').startsWith(cfg.deviceName)) ?? devices[0];
  if (!device) { status('Bấm "Nối máy in" rồi chọn ' + cfg.deviceName); return; }
  try {
    await connectDevice(device);
  } catch {
    // Máy chưa phát sóng: chờ nó bật lên rồi nối
    lastDevice = device;
    status(`Đang chờ ${device.name ?? 'máy in'} bật lên...`, 'busy');
    try {
      device.addEventListener('advertisementreceived', () => { if (!printer) connectDevice(device).catch(() => scheduleReconnect(5000)); }, { once: true });
      await device.watchAdvertisements();
    } catch { /* trình duyệt không hỗ trợ */ }
    scheduleReconnect(10_000);
  }
}

async function send(bytes) {
  const { tx } = printer;
  const noResponse = tx.properties.writeWithoutResponse;
  for (let at = 0; at < bytes.length;) {
    const pausedAt = Date.now();
    while (paused && Date.now() - pausedAt < 15_000) await sleep(30);
    if (!printer) throw new Error('Mất kết nối máy in');
    const part = bytes.subarray(at, at + chunk);
    try {
      if (noResponse) await tx.writeValueWithoutResponse(part);
      else await tx.writeValueWithResponse(part);
      at += part.length;
    } catch (err) {
      if (chunk > 20 && printer) { chunk = Math.max(20, chunk >> 1); continue; } // gói to quá thì chia nhỏ hơn
      throw err;
    }
    await sleep(WRITE_GAP_MS);
  }
}

// ---------- Vẽ ảnh in ----------
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('không tải được avatar'));
    img.src = src;
  });
}

function wrap(ctx, text, maxWidth, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else { lines.push(line); line = word; }
  }
  lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] += '…';
  }
  return lines.map((l) => {
    while (ctx.measureText(l).width > maxWidth && l.length > 1) l = l.slice(0, -2) + '…';
    return l;
  });
}

function heartPath(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.4, cy, cx - s * 0.9, cy - s * 1.1, cx, cy - s * 0.45);
  ctx.bezierCurveTo(cx + s * 0.9, cy - s * 1.1, cx + s * 1.4, cy, cx, cy + s * 0.9);
  ctx.closePath();
}

async function render(job) {
  const img = job.hasAvatar ? await loadImage(`/api/print/${job.id}/avatar?t=${Date.now()}`).catch(() => null) : null;
  const canvas = $('preview');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const AV = 300;
  const top = 16;

  ctx.font = '700 36px "Segoe UI", Arial, sans-serif';
  const nameLines = wrap(ctx, job.name, W - 24, 2);
  canvas.width = W;
  canvas.height = top + AV + 18 + nameLines.length * 42 + 34 + 16;

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, canvas.height);

  const cx = W / 2;
  const cy = top + AV / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, AV / 2, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    const scale = Math.max(AV / img.width, AV / img.height);
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  } else {
    ctx.fillStyle = '#eee';
    ctx.fillRect(cx - AV / 2, cy - AV / 2, AV, AV);
    const g = ctx.createLinearGradient(0, cy - 90, 0, cy + 90);
    g.addColorStop(0, '#999');
    g.addColorStop(1, '#222');
    ctx.fillStyle = g;
    heartPath(ctx, cx, cy + 10, 90);
    ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#000';
  ctx.beginPath();
  ctx.arc(cx, cy, AV / 2 - 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  let y = top + AV + 18;
  ctx.font = '700 36px "Segoe UI", Arial, sans-serif';
  for (const line of nameLines) { ctx.fillText(line, cx, y); y += 42; }
  ctx.font = '400 22px "Segoe UI", Arial, sans-serif';
  const time = new Date(job.at ?? Date.now()).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });
  ctx.fillText([job.giftName, time].filter(Boolean).join(' · '), cx, y + 4);

  return dither(ctx, canvas.width, canvas.height);
}

// Floyd–Steinberg: ảnh xám thành chấm đen/trắng. Trả về các dòng 0/1 (1 = đen) và vẽ lại lên khung xem trước.
function dither(ctx, w, h) {
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  const gray = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const g = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    gray[i] = Math.min(255, Math.max(0, (g - 128) * 1.15 + 140)); // sáng hơn chút: giấy nhiệt in đậm
  }
  const rows = [];
  for (let y = 0; y < h; y++) {
    const row = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const old = gray[i];
      const black = old < 128;
      row[x] = black ? 1 : 0;
      const err = old - (black ? 0 : 255);
      if (x + 1 < w) gray[i + 1] += (err * 7) / 16;
      if (y + 1 < h) {
        if (x > 0) gray[i + w - 1] += (err * 3) / 16;
        gray[i + w] += (err * 5) / 16;
        if (x + 1 < w) gray[i + w + 1] += err / 16;
      }
      const v = black ? 0 : 255;
      px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
      px[i * 4 + 3] = 255;
    }
    rows.push(row);
  }
  ctx.putImageData(data, 0, 0);
  $('preview').classList.add('show');
  $('previewHint').textContent = '';
  return rows;
}

// ---------- In ----------
async function printJob(job) {
  status(`Đang in ${job.name}...`, 'busy');
  const rows = await render(job);
  await send(CatPrinter.buildJob(rows, cfg));
  await sleep(1500 + rows.length * 4); // chờ máy in xong trước lệnh sau
  status(`Đã nối ${printer?.device.name ?? 'máy in'}`, printer ? 'ok' : 'bad');
}

async function pump() {
  if (busy || !printer) return;
  const job = jobs.find((j) => j.state === 'pending');
  if (!job) return;
  busy = true;
  let claimed = false;
  try {
    claimed = (await post(`/api/print/${job.id}/claim`)).ok;
    if (!claimed) return;
    await printJob(job);
    await post(`/api/print/${job.id}/done`, { ok: true });
  } catch (err) {
    status(`In lỗi: ${err.message}`, 'bad');
    if (claimed) await post(`/api/print/${job.id}/done`, { ok: false, error: err.message }).catch(() => {});
  } finally {
    busy = false;
    $('test').disabled = !printer;
    setTimeout(pump, 500);
  }
}

// ---------- Hàng chờ ----------
const LABEL = { pending: 'Chờ in', printing: 'Đang in', done: 'Đã in', failed: 'Lỗi' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function renderJobs() {
  const list = [...jobs].reverse().slice(0, 30);
  $('jobs').innerHTML = list.length
    ? list.map((j) => `
      <li>
        <span class="who"><b>${esc(j.name)}</b><small>${esc(j.giftName)} · ${j.coins} xu${j.error ? ` · ${esc(j.error)}` : ''}</small></span>
        <span class="state ${j.state}">${LABEL[j.state] ?? j.state}</span>
        ${j.state === 'done' || j.state === 'failed' ? `<button data-retry="${esc(j.id)}">In lại</button>` : ''}
      </li>`).join('')
    : '<li class="empty">Chưa có ai</li>';
}
$('jobs').addEventListener('click', (e) => {
  const id = e.target.dataset?.retry;
  if (id) post(`/api/print/${id}/retry`);
});

// ---------- Nút ----------
$('connect').addEventListener('click', choosePrinter);
$('test').addEventListener('click', async () => {
  if (!printer || busy) return;
  busy = true;
  try {
    await printJob({ id: 'test', name: 'In thử ♥', giftName: 'Bói Tình Yêu', hasAvatar: false, at: Date.now() });
  } catch (err) {
    status(`In thử lỗi: ${err.message}`, 'bad', true);
  } finally {
    busy = false;
    $('test').disabled = !printer;
    pump();
  }
});

// ---------- Nhận lệnh từ server ----------
const events = new EventSource('/events?printer=1');
let started = false;
events.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.type === 'snapshot') {
    cfg = { ...cfg, ...m.print };
    $('rule').textContent = `Quà từ ${cfg.minCoins} xu: tự in avatar người gửi`;
    jobs = m.jobs;
    renderJobs();
    if (!started) {
      started = true;
      if (!navigator.bluetooth) status('Trình duyệt này không có Bluetooth. Mở trang bằng Edge hoặc Chrome.', 'bad', true);
      else autoConnect().catch((err) => status(err.message, 'bad'));
    }
    pump();
  } else if (m.type === 'jobs') {
    jobs = m.jobs;
    renderJobs();
    pump();
  }
};
events.onerror = () => { if (!printer) status('Không thấy server game. Bấm start.bat trước.', 'bad'); };
status('Đang khởi động...');
