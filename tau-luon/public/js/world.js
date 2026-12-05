// Cảnh tàu lượn: nền theo chủ đề (nhiều lớp trôi chậm theo chiều sâu), đường ray, sân ga, đoàn tàu và camera.
// Đường ray khép kín theo chiều ngang (dài L): sân ga -> dốc xích kéo -> lao dốc -> vòng nhào lộn -> 2 đồi -> phanh -> về ga.
import { drawFace, drawHat } from './avatars.js';

export const W = 1080;
export const SCENE_H = 1040; // đáy vùng cảnh trên màn hình; bên dưới là quảng trường xếp hàng
export const CAR_LEN = 122;
export const FRONT_X = 1012; // mũi tàu khi đỗ ở ga
const ANCHOR_Y = 560;
const L = 5800;
const LOOP_X = 3150;
const R = 290;
const KEYS = [[0, 0], [1400, 0], [2200, 640], [2330, 650], [2780, 30], [2950, 30], [LOOP_X, 30], [3400, 30], [3700, 380], [4000, 30], [4200, 200], [4400, 30], [4900, 20], [5200, 0], [L, 0]];
const GRAVITY = 900;
const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;
const smooth = (u) => u * u * (3 - 2 * u);
const lerp = (a, b, u) => a + (b - a) * u;

// ---------- Đường ray ----------
function heightAt(x) {
  for (let i = 1; i < KEYS.length; i++) {
    const [x1, h1] = KEYS[i];
    if (x <= x1) {
      const [x0, h0] = KEYS[i - 1];
      return h0 + (h1 - h0) * smooth((x - x0) / (x1 - x0));
    }
  }
  return 0;
}

const pts = [];
let loopStart = 0;
let loopEnd = 0;
{
  const add = (x, y) => {
    const last = pts[pts.length - 1];
    pts.push({ x, y, s: last ? last.s + Math.hypot(x - last.x, y - last.y) : 0 });
  };
  for (let x = 0; x < LOOP_X; x += 6) add(x, -heightAt(x));
  loopStart = pts[pts.length - 1].s;
  const cy = -(heightAt(LOOP_X) + R);
  const n = Math.ceil((TAU * R) / 6);
  for (let i = 0; i <= n; i++) {
    const th = Math.PI / 2 - (i / n) * TAU;
    add(LOOP_X + R * Math.cos(th), cy + R * Math.sin(th));
  }
  loopEnd = pts[pts.length - 1].s;
  for (let x = LOOP_X + 6; x <= L; x += 6) add(x, -heightAt(x));
}
const S = pts[pts.length - 1].s;
const S_START = FRONT_X; // ga bằng phẳng nên quãng đường = x
const H_CREST = heightAt(2330);
const D_CREST = 2330 - FRONT_X + 300;

function pointAt(s) {
  const lap = Math.floor(s / S);
  const r = s - lap * S;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].s <= r) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const u = (r - a.s) / (b.s - a.s || 1);
  return { x: a.x + (b.x - a.x) * u + lap * L, y: a.y + (b.y - a.y) * u };
}

function angleAt(s) {
  const a = pointAt(s - 12);
  const b = pointAt(s + 12);
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function sectionAt(s) {
  const r = mod(s, S);
  if (r >= loopStart && r <= loopEnd) return 'loop';
  const x = mod(pointAt(r).x, L);
  if (r < S_START || x >= 5200) return 'return';
  if (x < 1400) return 'station';
  if (x < 2280) return 'lift';
  if (x < LOOP_X) return 'drop';
  if (x < 4400) return 'hills';
  return 'brake';
}

// Tốc độ theo vị trí mũi tàu: rời ga tăng dần, lên dốc đều (xích kéo), qua đỉnh thì theo bảo toàn năng lượng
// (chậm ở đỉnh vòng nhào lộn, nhanh ở đáy dốc), phanh rồi chạy chậm vào ga và dừng êm.
function speedAt(s, vLift) {
  const section = sectionAt(s);
  const d = s - S_START;
  const p = pointAt(s);
  const x = mod(p.x, L);
  const physics = () => Math.sqrt(Math.max(900, vLift * vLift + 2 * GRAVITY * (H_CREST + p.y))) * (1 - 0.000025 * Math.max(0, d - D_CREST));
  let v;
  if (section === 'station') v = lerp(Math.min(200, 35 + Math.sqrt(520 * Math.max(0, d))), vLift, smooth(Math.min(1, Math.max(0, (x - 1250) / 150))));
  else if (section === 'lift') v = vLift;
  else if (section === 'brake') v = lerp(physics(), 280, smooth((x - 4400) / 800));
  else if (section === 'return') v = 280;
  else v = physics();
  return Math.max(30, Math.min(v, 30 + Math.sqrt(640 * Math.max(0, S - d))));
}

// Lịch chạy cho đúng `ms` của server: chọn tốc độ xích kéo cho vừa, rồi co giãn thời gian cho khớp hẳn.
const timelines = new Map();
function timeline(ms) {
  if (timelines.has(ms)) return timelines.get(ms);
  const STEP = 6;
  const total = (vLift) => {
    let t = 0;
    for (let d = 0; d < S; d += STEP) t += STEP / speedAt(S_START + d + STEP / 2, vLift);
    return t;
  };
  const target = Math.max(8, ms / 1000 - 0.8);
  let lo = 70;
  let hi = 360;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (total(mid) > target) lo = mid;
    else hi = mid;
  }
  const vLift = (lo + hi) / 2;
  const times = [0];
  const dists = [0];
  let t = 0;
  for (let d = 0; d < S; d += STEP) {
    t += STEP / speedAt(S_START + d + STEP / 2, vLift);
    times.push(t);
    dists.push(Math.min(S, d + STEP));
  }
  const scale = target / t;
  for (let i = 0; i < times.length; i++) times[i] *= scale;
  const line = { times, dists, total: target };
  timelines.set(ms, line);
  return line;
}

function sample(line, t) {
  const { times, dists } = line;
  let lo = 0;
  let hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const dt = times[hi] - times[lo] || 1e-6;
  const u = Math.min(1, Math.max(0, (t - times[lo]) / dt));
  return { d: lerp(dists[lo], dists[hi], u), v: (dists[hi] - dists[lo]) / dt };
}

// ---------- Trạng thái ----------
const state = {
  theme: null,
  cars: 2,
  perCar: 4,
  seats: [],
  test: false,
  hidden: new Set(),
  lap: 0,
  ride: null,
  d: 0,
  speed: 0,
  section: 'station',
  bars: 0,
  barsTarget: 0,
  paTalk: false,
  fireworks: [],
  pops: [],
  popAt: 0,
  snapshot: null,
  fadeStart: 0,
  wantSnapshot: false,
};
const cam = { x: 540, y: -400, z: 1 };

export function setTheme(theme) {
  if (state.theme && theme && state.theme.id !== theme.id) state.wantSnapshot = true;
  state.theme = theme;
}

export function setTrain({ cars, seats, test, perCar }) {
  if (Number.isFinite(cars)) state.cars = cars;
  if (Number.isFinite(perCar)) state.perCar = perCar;
  if (seats) state.seats = seats;
  if (test != null) state.test = test;
}

export const hideSeat = (id) => state.hidden.add(id);
export const showSeat = (id) => state.hidden.delete(id);
export const setBars = (down) => (state.barsTarget = down ? 1 : 0);
export const setPaTalk = (on) => (state.paTalk = on);
export const riding = () => Boolean(state.ride);

export function startRide(ms, elapsed = 0) {
  state.ride = { line: timeline(ms), start: performance.now() - Math.max(0, elapsed) };
  state.bars = 1;
  state.barsTarget = 1;
}

export function finishRide() {
  if (!state.ride) return;
  state.ride = null;
  state.lap++;
  state.d = 0;
  state.speed = 0;
  state.section = 'station';
}

const frontS = () => state.lap * S + S_START + state.d;

export function update(dt, t) {
  if (state.ride) {
    const elapsed = (performance.now() - state.ride.start) / 1000;
    if (elapsed >= state.ride.line.total) finishRide();
    else {
      const now = sample(state.ride.line, elapsed);
      state.d = now.d;
      state.speed = now.v;
      state.section = sectionAt(frontS());
    }
  }
  state.bars += (state.barsTarget - state.bars) * Math.min(1, dt * 6);
  const target = cameraTarget();
  const k = 1 - Math.exp(-dt * (state.ride ? 5 : 2.2));
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
  cam.z += (target.z - cam.z) * (1 - Math.exp(-dt * 1.8));
  updateEffects(dt, t);
  return { speed: state.speed, section: state.ride ? state.section : 'station' };
}

function cameraTarget() {
  if (!state.ride) return { x: state.lap * L + 540, y: -400, z: 1 };
  const p = pointAt(frontS() - (state.cars * CAR_LEN) / 2);
  const z = state.section === 'loop' ? 0.6 : 0.74;
  return { x: p.x + 140, y: Math.min(p.y - 40, -(SCENE_H - 60 - ANCHOR_Y) / z), z };
}

const toScreen = (x, y) => ({ x: (x - cam.x) * cam.z + W / 2, y: (y - cam.y) * cam.z + ANCHOR_Y });

// Vị trí ghế trên màn hình khi tàu đỗ ở ga (khách đi bộ tới đó rồi ngồi xuống).
export function seatScreen(index) {
  const k = Math.floor(index / state.perCar);
  const inCar = index % state.perCar;
  const rows = state.perCar / 2;
  const row = Math.floor(inCar / 2);
  const rx = rows === 1 ? 0 : (CAR_LEN - 10) / 2 - 30 - row * ((CAR_LEN - 70) / (rows - 1));
  const x = state.lap * L + FRONT_X - k * CAR_LEN - CAR_LEN / 2 + rx;
  return toScreen(x, -70);
}

// ---------- Màu ----------
function shade(hex, amount) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  if (!Number.isFinite(n)) return hex;
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount / 100) : v + (255 - v) * (amount / 100)))));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (text) => [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

// ---------- Các lớp nền (vẽ sẵn một lần mỗi chủ đề, lặp ngang) ----------
const TILE = 2160;
const LAYERS = { far: { h: 560, px: 0.12, py: 0.3 }, skyline: { h: 640, px: 0.25, py: 0.45 }, mid: { h: 400, px: 0.5, py: 0.7 } };
const tiles = new Map();

function tile(theme, layer) {
  const key = `${theme.id}:${layer}`;
  if (!tiles.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = TILE;
    canvas.height = LAYERS[layer].h;
    const g = canvas.getContext('2d');
    const rand = rng(seedOf(key));
    if (layer === 'far') drawFar(g, theme, rand, canvas.height);
    else if (layer === 'skyline') drawSkyline(g, theme, rand, canvas.height);
    else drawMid(g, theme, rand, canvas.height);
    tiles.set(key, canvas);
  }
  return tiles.get(key);
}

function ridge(g, h, color, base, amp, waves, rand, sharp = false) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  const phase = rand() * TAU;
  for (let x = 0; x <= TILE; x += sharp ? 60 : 12) {
    const u = (x / TILE) * TAU;
    let y = 0;
    for (const [k, a] of waves) y += Math.sin(u * k + phase * k) * a;
    if (sharp) y += (rand() - 0.5) * amp * 0.5;
    g.lineTo(x, base - amp * (0.5 + y / 2));
  }
  g.lineTo(TILE, h);
  g.closePath();
  g.fill();
}

function drawFar(g, theme, rand, h) {
  const c = theme.far.color;
  switch (theme.far.kind) {
    case 'mountains':
    case 'planets': {
      ridge(g, h, shade(c, 25), h - 120, 300, [[3, 0.6], [7, 0.3], [13, 0.1]], rand, true);
      ridge(g, h, c, h - 40, 220, [[4, 0.6], [9, 0.3], [17, 0.1]], rand, true);
      break;
    }
    case 'snowpeaks': {
      ridge(g, h, shade(c, 35), h - 140, 320, [[3, 0.6], [8, 0.4]], rand, true);
      ridge(g, h, c, h - 60, 240, [[5, 0.6], [11, 0.4]], rand, true);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.fillRect(0, 0, TILE, h - 330);
      g.globalCompositeOperation = 'source-over';
      break;
    }
    case 'dunes': {
      ridge(g, h, shade(c, 18), h - 120, 160, [[2, 0.7], [5, 0.3]], rand);
      ridge(g, h, c, h - 40, 130, [[3, 0.7], [7, 0.3]], rand);
      break;
    }
    case 'sea': {
      ridge(g, h, shade(c, 45), h - 150, 90, [[2, 0.5], [6, 0.5]], rand);
      g.fillStyle = c;
      g.fillRect(0, h - 150, TILE, 150);
      g.strokeStyle = 'rgba(255,255,255,.45)';
      g.lineWidth = 3;
      for (let i = 0; i < 70; i++) {
        const x = rand() * TILE;
        const y = h - 140 + rand() * 130;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 14, y - 6, x + 28, y);
        g.stroke();
      }
      break;
    }
    case 'city': {
      ridge(g, h, shade(c, 30), h - 60, 140, [[2, 0.6], [5, 0.4]], rand);
      for (let x = 20; x < TILE - 40; ) {
        const w = 50 + rand() * 90;
        const bh = 120 + rand() * 300;
        g.fillStyle = shade(c, rand() * 20 - 10);
        g.fillRect(x, h - bh, w, bh);
        g.fillStyle = 'rgba(255,230,150,.55)';
        for (let wy = h - bh + 14; wy < h - 20; wy += 26) for (let wx = x + 10; wx < x + w - 14; wx += 18) if (rand() < 0.45) g.fillRect(wx, wy, 8, 12);
        x += w + 6 + rand() * 30;
      }
      break;
    }
    case 'volcano': {
      ridge(g, h, shade(c, 20), h - 60, 140, [[3, 0.6], [7, 0.4]], rand, true);
      const cx = TILE / 2;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(cx - 520, h);
      g.lineTo(cx - 110, h - 420);
      g.lineTo(cx + 110, h - 420);
      g.lineTo(cx + 520, h);
      g.fill();
      const glow = g.createRadialGradient(cx, h - 430, 10, cx, h - 430, 220);
      glow.addColorStop(0, 'rgba(255,170,40,.95)');
      glow.addColorStop(1, 'rgba(255,80,0,0)');
      g.fillStyle = glow;
      g.fillRect(cx - 240, h - 660, 480, 460);
      g.strokeStyle = '#ff6a00';
      g.lineWidth = 10;
      g.beginPath();
      g.moveTo(cx - 40, h - 415);
      g.quadraticCurveTo(cx - 90, h - 250, cx - 160, h - 60);
      g.moveTo(cx + 50, h - 415);
      g.quadraticCurveTo(cx + 120, h - 230, cx + 210, h - 40);
      g.stroke();
      break;
    }
    default:
      ridge(g, h, shade(c, 22), h - 110, 200, [[2, 0.6], [5, 0.3], [9, 0.1]], rand);
      ridge(g, h, c, h - 30, 170, [[3, 0.6], [7, 0.3], [11, 0.1]], rand);
  }
}

// Bóng dáng công viên ở xa: đu quay, tháp rơi tự do, lều xiếc, một tàu lượn khác.
function drawSkyline(g, theme, rand, h) {
  g.fillStyle = theme.skyline;
  g.strokeStyle = theme.skyline;
  const wheel = (cx, r) => {
    g.lineWidth = 8;
    g.beginPath();
    g.arc(cx, h - r - 30, r, 0, TAU);
    g.stroke();
    g.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.beginPath();
      g.moveTo(cx, h - r - 30);
      g.lineTo(cx + Math.cos(a) * r, h - r - 30 + Math.sin(a) * r);
      g.stroke();
      g.beginPath();
      g.arc(cx + Math.cos(a) * r, h - r - 30 + Math.sin(a) * r, 11, 0, TAU);
      g.fill();
    }
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(cx - r * 0.6, h);
    g.lineTo(cx, h - r - 30);
    g.lineTo(cx + r * 0.6, h);
    g.stroke();
  };
  const tower = (cx, th) => {
    g.fillRect(cx - 12, h - th, 24, th);
    g.fillRect(cx - 34, h - th * 0.62, 68, 26);
    g.beginPath();
    g.moveTo(cx - 16, h - th);
    g.lineTo(cx, h - th - 40);
    g.lineTo(cx + 16, h - th);
    g.fill();
  };
  const tent = (cx, w) => {
    g.beginPath();
    g.moveTo(cx - w / 2, h);
    g.lineTo(cx - w / 2, h - 90);
    g.lineTo(cx, h - 210);
    g.lineTo(cx + w / 2, h - 90);
    g.lineTo(cx + w / 2, h);
    g.fill();
    g.fillRect(cx - 3, h - 250, 6, 44);
  };
  const coaster = (x0, w) => {
    g.lineWidth = 7;
    g.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const u = x / w;
      const y = h - 40 - Math.abs(Math.sin(u * Math.PI * 2.4)) * 230 * (1 - u * 0.4);
      if (x === 0) g.moveTo(x0 + x, y);
      else g.lineTo(x0 + x, y);
    }
    g.stroke();
    g.lineWidth = 3;
    for (let x = 0; x <= w; x += 36) {
      const u = x / w;
      const y = h - 40 - Math.abs(Math.sin(u * Math.PI * 2.4)) * 230 * (1 - u * 0.4);
      g.beginPath();
      g.moveTo(x0 + x, y);
      g.lineTo(x0 + x, h);
      g.stroke();
    }
    g.lineWidth = 7;
    g.beginPath();
    g.arc(x0 + w + 90, h - 170, 120, 0, TAU);
    g.stroke();
  };
  wheel(260 + rand() * 80, 190);
  tower(700 + rand() * 60, 470);
  tent(980 + rand() * 60, 230);
  coaster(1250 + rand() * 40, 520);
  tent(2020, 160);
}

function drawMid(g, theme, rand, h) {
  const c = theme.mid.color;
  g.fillStyle = shade(theme.ground, -10);
  g.fillRect(0, h - 30, TILE, 30);
  const kind = theme.mid.kind;
  for (let x = 80 + rand() * 120; x < TILE - 100; x += 170 + rand() * 230) {
    const s = 0.42 + rand() * 0.32;
    g.save();
    g.translate(x, h - 26);
    g.scale(s, s);
    midShape(g, kind, c, rand, theme);
    g.restore();
  }
}

function midShape(g, kind, c, rand, theme) {
  g.fillStyle = c;
  g.strokeStyle = c;
  switch (kind) {
    case 'pines':
      g.fillStyle = shade(c, -30);
      g.fillRect(-7, -30, 14, 30);
      g.fillStyle = c;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(-60 + i * 12, -30 - i * 55);
        g.lineTo(0, -120 - i * 55);
        g.lineTo(60 - i * 12, -30 - i * 55);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.moveTo(-18, -200);
      g.lineTo(0, -230);
      g.lineTo(18, -200);
      g.fill();
      break;
    case 'palms':
      g.lineWidth = 14;
      g.strokeStyle = '#8b5e34';
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(30, -120, 10, -220);
      g.stroke();
      g.fillStyle = c;
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i - 2.5) * 0.55;
        g.save();
        g.translate(10, -220);
        g.rotate(a);
        g.beginPath();
        g.ellipse(55, 0, 60, 14, 0.25, 0, TAU);
        g.fill();
        g.restore();
      }
      break;
    case 'pagodas':
      for (let i = 0; i < 4; i++) {
        const w = 150 - i * 28;
        const y = -i * 58;
        g.fillStyle = shade(c, 20);
        g.fillRect(-w * 0.32, y - 46, w * 0.64, 46);
        g.fillStyle = c;
        g.beginPath();
        g.moveTo(-w / 2 - 18, y - 40);
        g.quadraticCurveTo(0, y - 70, w / 2 + 18, y - 40);
        g.lineTo(w / 2, y - 54);
        g.lineTo(-w / 2, y - 54);
        g.fill();
      }
      g.fillRect(-4, -280, 8, 50);
      break;
    case 'cacti':
      g.lineCap = 'round';
      g.lineWidth = 30;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -170);
      g.moveTo(0, -80);
      g.lineTo(-45, -80);
      g.lineTo(-45, -130);
      g.moveTo(0, -110);
      g.lineTo(42, -110);
      g.lineTo(42, -150);
      g.stroke();
      break;
    case 'lollipops': {
      g.fillStyle = '#fff';
      g.fillRect(-5, -150, 10, 150);
      const colors = ['#ff5fa2', '#ffd166', '#06d6a0', '#8338ec'];
      g.fillStyle = colors[Math.floor(rand() * colors.length)];
      g.beginPath();
      g.arc(0, -180, 52, 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.85)';
      g.lineWidth = 9;
      g.beginPath();
      for (let a = 0; a < TAU * 2.5; a += 0.2) g.lineTo(Math.cos(a) * a * 3.3, -180 + Math.sin(a) * a * 3.3);
      g.stroke();
      break;
    }
    case 'deadtrees':
      g.lineCap = 'round';
      g.lineWidth = 16;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-10, -100, 8, -180);
      g.stroke();
      g.lineWidth = 7;
      for (const [x1, y1, x2, y2] of [[4, -120, -60, -170], [6, -150, 55, -210], [-2, -90, 48, -120], [8, -175, -20, -240]]) {
        g.beginPath();
        g.moveTo(x1, y1);
        g.quadraticCurveTo((x1 + x2) / 2, y2 + 20, x2, y2);
        g.stroke();
      }
      break;
    case 'rocks':
      for (let i = 0; i < 3; i++) {
        g.fillStyle = shade(c, i * 12);
        g.beginPath();
        g.ellipse(-50 + i * 50, -30 - i * 8, 60 - i * 10, 44 - i * 6, 0, Math.PI, 0);
        g.fill();
      }
      g.fillStyle = '#ff6a00';
      g.fillRect(-20, -8, 50, 6);
      break;
    case 'ships': {
      g.fillStyle = '#0a8fc0';
      g.fillRect(-160, -30, 320, 30);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-110, -40);
      g.lineTo(110, -40);
      g.lineTo(80, 0);
      g.lineTo(-80, 0);
      g.fill();
      g.fillRect(-4, -230, 8, 190);
      g.fillStyle = '#f5efe0';
      g.beginPath();
      g.moveTo(-90, -70);
      g.quadraticCurveTo(-40, -150, -80, -210);
      g.lineTo(-6, -210);
      g.lineTo(-6, -70);
      g.fill();
      g.beginPath();
      g.moveTo(90, -70);
      g.quadraticCurveTo(50, -140, 80, -190);
      g.lineTo(6, -190);
      g.lineTo(6, -70);
      g.fill();
      g.fillStyle = '#111';
      g.fillRect(4, -250, 34, 20);
      break;
    }
    case 'lighthouse':
      g.fillStyle = '#6b705c';
      g.beginPath();
      g.ellipse(0, 0, 90, 30, 0, Math.PI, 0);
      g.fill();
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? '#fff' : c;
        g.beginPath();
        g.moveTo(-34 + i * 3, -20 - i * 44);
        g.lineTo(34 - i * 3, -20 - i * 44);
        g.lineTo(31 - i * 3, -64 - i * 44);
        g.lineTo(-31 + i * 3, -64 - i * 44);
        g.fill();
      }
      g.fillStyle = '#ffe066';
      g.fillRect(-18, -290, 36, 30);
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-26, -290);
      g.lineTo(0, -320);
      g.lineTo(26, -290);
      g.fill();
      break;
    case 'towers':
      g.fillStyle = c;
      g.fillRect(-10, -260, 20, 260);
      g.beginPath();
      g.arc(0, -260, 30, 0, TAU);
      g.fill();
      g.fillStyle = theme.track;
      g.beginPath();
      g.arc(0, -260, 10, 0, TAU);
      g.fill();
      g.fillStyle = shade(c, 15);
      g.beginPath();
      g.arc(70, 0, 60, Math.PI, 0);
      g.fill();
      break;
    default:
      g.fillStyle = '#7a5230';
      g.fillRect(-8, -60, 16, 60);
      g.fillStyle = c;
      for (const [x, y, r] of [[0, -110, 58], [-38, -80, 40], [40, -82, 42]]) {
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
      g.fillStyle = 'rgba(255,255,255,.12)';
      g.beginPath();
      g.arc(-14, -128, 22, 0, TAU);
      g.fill();
  }
}

// ---------- Vẽ cảnh ----------
const clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 420 + Math.random() * 200, y: 150 + Math.random() * 330, s: 0.6 + Math.random() * 0.7 }));
const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * 720, r: 0.8 + Math.random() * 2, p: Math.random() * TAU }));

function drawSky(g, theme, t) {
  const grad = g.createLinearGradient(0, 0, 0, 960);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(1, theme.sky[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, SCENE_H);
  if (theme.stars) {
    for (const s of stars) {
      g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2 + s.p);
      g.fillStyle = '#fff';
      g.fillRect(s.x, s.y, s.r, s.r);
    }
    g.globalAlpha = 1;
  }
  if (theme.moon) {
    g.fillStyle = '#fdf6c9';
    g.beginPath();
    g.arc(820, 380, 62, 0, TAU);
    g.fill();
    g.fillStyle = theme.sky[0];
    g.beginPath();
    g.arc(846, 362, 56, 0, TAU);
    g.fill();
  } else if (theme.sun) {
    const glow = g.createRadialGradient(830, 400, 20, 830, 400, 200);
    glow.addColorStop(0, theme.sun);
    glow.addColorStop(0.35, `${theme.sun}cc`);
    glow.addColorStop(1, `${theme.sun}00`);
    g.fillStyle = glow;
    g.fillRect(630, 200, 400, 400);
    g.fillStyle = theme.sun;
    g.beginPath();
    g.arc(830, 400, 64, 0, TAU);
    g.fill();
  }
  if (theme.far.kind === 'planets') {
    g.fillStyle = '#ff9e6d';
    g.beginPath();
    g.arc(240, 420, 86, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,220,180,.8)';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(240, 420, 150, 34, -0.35, 0, TAU);
    g.stroke();
  }
  if (!theme.stars) {
    g.fillStyle = 'rgba(255,255,255,.88)';
    for (const c of clouds) {
      const x = mod(c.x - cam.x * 0.05 - t * 8, W + 400) - 200;
      for (const [dx, dy, r] of [[0, 0, 40], [42, -18, 46], [86, 0, 38], [42, 10, 40]]) {
        g.beginPath();
        g.arc(x + dx * c.s, c.y + dy * c.s, r * c.s, 0, TAU);
        g.fill();
      }
    }
  }
}

function drawLayers(g, theme) {
  const groundY = toScreen(0, 0).y;
  for (const name of ['far', 'skyline', 'mid']) {
    const layer = LAYERS[name];
    const img = tile(theme, name);
    const base = 960 + (groundY - 960) * layer.py;
    const offset = -mod(cam.x * layer.px, TILE);
    for (let x = offset; x < W; x += TILE) g.drawImage(img, x, base - layer.h);
    if (name !== 'skyline') {
      g.fillStyle = name === 'far' ? theme.far.color : shade(theme.ground, -10);
      g.fillRect(0, base - 1, W, SCENE_H - base + 1);
    }
  }
}

function drawGround(g, theme) {
  const y = toScreen(0, 0).y;
  if (y >= SCENE_H) return;
  g.fillStyle = theme.ground;
  g.fillRect(0, y, W, SCENE_H - y);
  g.fillStyle = shade(theme.ground, -14);
  g.fillRect(0, y, W, 10 * cam.z);
  g.fillStyle = shade(theme.ground, -8);
  const step = 140;
  const start = Math.floor((cam.x - W / 2 / cam.z) / step) * step;
  for (let wx = start; wx < cam.x + W / 2 / cam.z + step; wx += step) {
    const p = toScreen(wx + (mod(wx * 7, 60) - 30), 40);
    g.beginPath();
    g.ellipse(p.x, p.y, 18 * cam.z, 5 * cam.z, 0, 0, TAU);
    g.fill();
  }
}

function visibleLaps() {
  const minX = cam.x - W / 2 / cam.z - 200;
  const maxX = cam.x + W / 2 / cam.z + 200;
  const laps = [];
  for (let lap = Math.floor(minX / L); lap <= Math.floor(maxX / L); lap++) laps.push(lap);
  return { minX, maxX, laps };
}

function drawTrack(g, theme) {
  const { minX, maxX, laps } = visibleLaps();
  const z = cam.z;
  for (const lap of laps) {
    const ox = lap * L;
    g.strokeStyle = theme.support;
    g.lineCap = 'round';
    for (let x = 1440; x < 5200; x += 90) {
      if (x + ox < minX || x + ox > maxX || Math.abs(x - LOOP_X) < R + 30) continue;
      const h = heightAt(x);
      if (h < 28) continue;
      const top = toScreen(x + ox, -h + 12);
      const bottom = toScreen(x + ox, 0);
      g.lineWidth = 8 * z;
      g.beginPath();
      g.moveTo(top.x, top.y);
      g.lineTo(bottom.x, bottom.y);
      g.stroke();
      const h2 = heightAt(x + 90);
      if (h > 140 && h2 > 140 && Math.abs(x + 90 - LOOP_X) >= R + 30) {
        g.lineWidth = 3 * z;
        g.beginPath();
        for (let yy = 40; yy < Math.min(h, h2) - 40; yy += 90) {
          const a = toScreen(x + ox, -yy);
          const b = toScreen(x + 90 + ox, -yy - 80);
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
        }
        g.stroke();
      }
    }
    // Chân đỡ vòng nhào lộn.
    const cy = -(heightAt(LOOP_X) + R);
    g.lineWidth = 10 * z;
    for (const dx of [-R * 0.92, R * 0.92]) {
      const a = toScreen(LOOP_X + dx + ox, cy + 60);
      const b = toScreen(LOOP_X + dx * 1.25 + ox, 0);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
    // Ray: sống ray đậm, mặt ray sáng, thanh ngang.
    const segments = [[]];
    for (const p of pts) {
      const x = p.x + ox;
      if (x < minX || x > maxX) {
        if (segments[segments.length - 1].length) segments.push([]);
        continue;
      }
      segments[segments.length - 1].push(toScreen(x, p.y));
    }
    for (const [width, color] of [[17, shade(theme.track, -40)], [8, theme.track]]) {
      g.lineWidth = width * z;
      g.strokeStyle = color;
      g.lineJoin = 'round';
      for (const seg of segments) {
        if (seg.length < 2) continue;
        g.beginPath();
        seg.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.stroke();
      }
    }
    g.strokeStyle = shade(theme.track, -55);
    g.lineWidth = 3 * z;
    g.beginPath();
    for (const seg of segments) {
      for (let i = 4; i < seg.length - 1; i += 4) {
        const a = seg[i - 1];
        const b = seg[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = (-(b.y - a.y) / len) * 11 * z;
        const ny = ((b.x - a.x) / len) * 11 * z;
        g.moveTo(seg[i].x - nx, seg[i].y - ny);
        g.lineTo(seg[i].x + nx, seg[i].y + ny);
      }
    }
    g.stroke();
  }
}

function drawStation(g, theme, part, t) {
  const { minX, maxX, laps } = visibleLaps();
  const z = cam.z;
  for (const lap of laps) {
    const ox = lap * L;
    if (ox + 1180 < minX || ox - 80 > maxX) continue;
    const P = (x, y) => toScreen(x + ox, y);
    if (part === 'back') {
      // Cổng sân ga: hai cột treo loa kèn đỡ biển tên tàu, để nền phía sau vẫn thấy rõ.
      g.fillStyle = shade(theme.accent, -25);
      for (const x of [330, 690]) {
        const a = P(x - 9, -318);
        g.fillRect(a.x, a.y, 18 * z, 312 * z);
      }
      const sign = P(300, -372);
      g.fillStyle = '#111a2e';
      roundRect(g, sign.x, sign.y, 420 * z, 62 * z, 16 * z);
      g.fill();
      g.strokeStyle = theme.accent;
      g.lineWidth = 5 * z;
      g.stroke();
      g.fillStyle = '#ffd166';
      g.font = `700 ${Math.round(26 * z)}px "Be Vietnam Pro", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`STATION ${state.station ?? 'A'} · ${theme.name}`, sign.x + 210 * z, sign.y + 32 * z);
      // Loa kèn treo trên cột: loa phát thanh đang nói thì có sóng âm tỏa ra.
      for (const [x, dir] of [[330, -1], [690, 1]]) {
        const m = P(x + dir * 46, -262);
        const base = P(x, -270);
        g.fillStyle = '#8d99ae';
        g.beginPath();
        g.moveTo(base.x, base.y - 6 * z);
        g.lineTo(m.x, m.y - 22 * z);
        g.lineTo(m.x, m.y + 22 * z);
        g.lineTo(base.x, base.y + 10 * z);
        g.fill();
        g.fillStyle = '#5c677d';
        g.beginPath();
        g.ellipse(m.x, m.y, 7 * z, 22 * z, 0, 0, TAU);
        g.fill();
        if (state.paTalk) {
          g.strokeStyle = 'rgba(255,255,255,.85)';
          g.lineWidth = 4 * z;
          for (let i = 0; i < 3; i++) {
            const r = ((t * 70 + i * 26) % 78) * z + 12 * z;
            g.globalAlpha = 1 - r / (90 * z);
            g.beginPath();
            g.arc(m.x, m.y, r, dir < 0 ? Math.PI * 0.75 : -Math.PI * 0.25, dir < 0 ? Math.PI * 1.25 : Math.PI * 0.25);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
      }
      // Buồng người điều khiển tàu ở cuối sân ga.
      const booth = P(1050, -160);
      g.fillStyle = '#f1f1f1';
      roundRect(g, booth.x, booth.y, 96 * z, 152 * z, 8 * z);
      g.fill();
      g.fillStyle = theme.accent;
      g.fillRect(booth.x - 6 * z, booth.y - 14 * z, 108 * z, 18 * z);
      g.fillStyle = '#bde0fe';
      g.fillRect(booth.x + 12 * z, booth.y + 22 * z, 72 * z, 50 * z);
      g.fillStyle = '#f1c27d';
      g.beginPath();
      g.arc(booth.x + 48 * z, booth.y + 56 * z, 14 * z, 0, TAU);
      g.fill();
      g.fillStyle = theme.accent;
      g.fillRect(booth.x + 32 * z, booth.y + 38 * z, 32 * z, 8 * z);
    } else {
      const top = P(-80, -6);
      g.fillStyle = '#b9bcc6';
      g.fillRect(top.x, top.y, 1240 * z, 76 * z);
      g.fillStyle = '#8f93a1';
      g.fillRect(top.x, top.y, 1240 * z, 8 * z);
      g.fillStyle = '#ffd166';
      g.fillRect(top.x, top.y + 10 * z, 1240 * z, 7 * z);
      g.fillStyle = 'rgba(0,0,0,.12)';
      for (let i = 0; i < 25; i++) {
        const a = P(-60 + i * 50, 30);
        g.fillRect(a.x, a.y, 2 * z, 40 * z);
      }
    }
  }
}

// ---------- Đoàn tàu ----------
function drawCar(g, k, t, o) {
  const [body, trim] = o.theme.train;
  const len = CAR_LEN - 10;
  const half = len / 2;
  const rows = o.perCar / 2;
  g.fillStyle = '#23232b';
  for (const wx of [-half + 20, half - 20]) {
    g.beginPath();
    g.arc(wx, 4, 9, 0, TAU);
    g.fill();
  }
  for (let r = rows - 1; r >= 0; r--) {
    const rx = rows === 1 ? 0 : half - 30 - r * ((len - 60) / (rows - 1));
    for (const side of [1, 0]) {
      const index = k * o.perCar + r * 2 + side;
      const guest = o.seats[index];
      const hx = rx - side * 10;
      const hy = -78 - side * 12;
      const hr = side ? 18 : 21;
      g.fillStyle = shade(body, -40);
      roundRect(g, hx - 13, -74 - side * 10, 26, 30, 8);
      g.fill();
      if (o.test) {
        g.fillStyle = '#4aa3df';
        roundRect(g, hx - 13, hy - 15, 26, 32, 9);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.7)';
        g.fillRect(hx - 9, hy - 2, 18, 3);
        continue;
      }
      if (!guest || o.hidden?.has(guest.id)) continue;
      if (o.excited && (index + Math.floor(t * 1.5)) % 4 !== 0) {
        const wave = Math.sin(t * 9 + index) * 4;
        g.strokeStyle = '#f1c27d';
        g.lineWidth = 6;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(hx - hr * 0.6, hy + hr * 0.4);
        g.lineTo(hx - hr * 1.25 + wave, hy - hr * 1.35);
        g.moveTo(hx + hr * 0.6, hy + hr * 0.4);
        g.lineTo(hx + hr * 1.25 - wave, hy - hr * 1.35);
        g.stroke();
      }
      drawFace(g, guest, hx, hy, hr, guest.tier ? '#ffc93c' : '#fff', 3);
      if (guest.hat) drawHat(g, guest.hat, hx, hy - hr, hr, o.theme.accent);
    }
  }
  g.fillStyle = body;
  roundRect(g, -half, -62, len, 52, 14);
  g.fill();
  if (k === 0) {
    g.beginPath();
    g.moveTo(half - 10, -62);
    g.quadraticCurveTo(half + 34, -52, half + 30, -12);
    g.lineTo(half - 10, -10);
    g.fill();
    g.fillStyle = '#fff3b0';
    g.beginPath();
    g.arc(half + 16, -32, 7, 0, TAU);
    g.fill();
  }
  g.fillStyle = trim;
  g.fillRect(-half + 6, -46, len - 12, 9);
  g.fillStyle = 'rgba(255,255,255,.18)';
  g.fillRect(-half + 8, -58, len - 16, 6);
  g.strokeStyle = '#2b2d42';
  g.lineWidth = 6;
  g.lineCap = 'round';
  if (o.bars > 0.04) {
    g.globalAlpha = Math.min(1, o.bars * 1.5);
    for (let r = 0; r < rows; r++) {
      const rx = rows === 1 ? 0 : half - 30 - r * ((len - 60) / (rows - 1));
      const lift = 26 * (1 - o.bars);
      g.beginPath();
      g.moveTo(rx - 18, -64 - lift);
      g.lineTo(rx + 16, -64 - lift * 0.3);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.fillStyle = 'rgba(255,255,255,.9)';
  g.font = '700 16px "Be Vietnam Pro", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(k + 1), -half + 16, -24);
}

function drawTrain(g, theme, t) {
  const s0 = frontS();
  const excited = Boolean(state.ride) && ['drop', 'loop', 'hills'].includes(state.section);
  const opts = { theme, perCar: state.perCar, seats: state.seats, test: state.test, hidden: state.hidden, bars: state.bars, excited };
  for (let k = state.cars - 1; k >= 0; k--) {
    const s = s0 - k * CAR_LEN - CAR_LEN / 2;
    const at = pointAt(s);
    const p = toScreen(at.x, at.y);
    if (p.x < -200 || p.x > W + 200 || p.y < -200 || p.y > SCENE_H + 200) continue;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(angleAt(s));
    g.scale(cam.z, cam.z);
    drawCar(g, k, t, opts);
    g.restore();
  }
}

// ---------- Hiệu ứng: pháo hoa, tiếng hét chữ ----------
const SHOUTS = ['AAAH!', 'WHEEE!', 'WOOHOO!', 'YEAH!', 'OMG!', 'AAAAH!'];
export function fireworks(count = 4) {
  for (let i = 0; i < count; i++) {
    const at = performance.now() + i * 450;
    const x = 120 + Math.random() * 840;
    const y = 140 + Math.random() * 360;
    const hue = Math.floor(Math.random() * 360);
    const parts = Array.from({ length: 46 }, (_, j) => {
      const a = (j / 46) * TAU + Math.random() * 0.1;
      const v = 160 + Math.random() * 140;
      return { vx: Math.cos(a) * v, vy: Math.sin(a) * v };
    });
    state.fireworks.push({ at, x, y, hue, parts });
  }
}

function updateEffects(dt, t) {
  const now = performance.now();
  state.fireworks = state.fireworks.filter((f) => now - f.at < 1900);
  state.pops = state.pops.filter((p) => now - p.at < 900);
  if (state.ride && !state.test && ['drop', 'loop', 'hills'].includes(state.section) && now >= state.popAt) {
    state.popAt = now + 280 + Math.random() * 300;
    const filled = state.seats.map((guest, i) => (guest ? i : -1)).filter((i) => i >= 0);
    if (filled.length) {
      const index = filled[Math.floor(Math.random() * filled.length)];
      const k = Math.floor(index / state.perCar);
      const p = pointAt(frontS() - k * CAR_LEN - CAR_LEN / 2);
      const s = toScreen(p.x, p.y);
      state.pops.push({ at: now, x: s.x + (Math.random() - 0.5) * 60, y: s.y - 120 * cam.z, text: SHOUTS[Math.floor(Math.random() * SHOUTS.length)] });
    }
  }
}

function drawEffects(g) {
  const now = performance.now();
  for (const f of state.fireworks) {
    const age = (now - f.at) / 1000;
    if (age < 0) continue;
    g.fillStyle = `hsl(${f.hue} 100% ${65 + Math.sin(age * 20) * 10}%)`;
    g.globalAlpha = Math.max(0, 1 - age / 1.9);
    for (const p of f.parts) {
      const x = f.x + p.vx * age;
      const y = f.y + p.vy * age + 90 * age * age;
      g.beginPath();
      g.arc(x, y, 4, 0, TAU);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  g.font = '700 40px "Be Vietnam Pro", sans-serif';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  for (const p of state.pops) {
    const age = (now - p.at) / 900;
    g.globalAlpha = 1 - age;
    g.lineWidth = 8;
    g.strokeStyle = '#111a2e';
    g.strokeText(p.text, p.x, p.y - age * 50);
    g.fillStyle = '#fff';
    g.fillText(p.text, p.x, p.y - age * 50);
  }
  g.globalAlpha = 1;
}

export function setStation(name) {
  state.station = name;
}

export function draw(g, t) {
  const theme = state.theme;
  if (!theme) return;
  if (state.wantSnapshot) {
    // Đổi tàu: giữ ảnh cảnh cũ rồi mờ dần sang cảnh mới.
    state.wantSnapshot = false;
    const snap = document.createElement('canvas');
    snap.width = W;
    snap.height = SCENE_H;
    snap.getContext('2d').drawImage(g.canvas, 0, 0, W, SCENE_H, 0, 0, W, SCENE_H);
    state.snapshot = snap;
    state.fadeStart = performance.now();
  }
  g.save();
  g.beginPath();
  g.rect(0, 0, W, SCENE_H);
  g.clip();
  drawSky(g, theme, t);
  drawLayers(g, theme);
  drawGround(g, theme);
  drawTrack(g, theme);
  drawStation(g, theme, 'back', t);
  drawTrain(g, theme, t);
  drawStation(g, theme, 'front', t);
  drawEffects(g);
  if (state.snapshot) {
    const u = (performance.now() - state.fadeStart) / 1200;
    if (u >= 1) state.snapshot = null;
    else {
      g.globalAlpha = 1 - u;
      g.drawImage(state.snapshot, 0, 0);
      g.globalAlpha = 1;
    }
  }
  g.restore();
}

// ---------- Ảnh chụp trên tàu ----------
// Như ảnh chụp tự động ở các công viên thật: đoàn tàu đang lao dốc, mọi người giơ tay la hét.
export function drawRidePhoto(canvas, theme, riders, { cars, perCar, test }) {
  const g = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, theme.sky[0]);
  grad.addColorStop(1, theme.sky[1]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const rand = rng(seedOf(theme.id));
  g.save();
  g.translate(0, h * 0.15);
  ridge(g, h, theme.far.color, h * 0.75, 160, [[2, 0.6], [5, 0.4]], rand);
  g.restore();
  const angle = 0.42;
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 3;
  for (let i = 0; i < 26; i++) {
    const x = rand() * w * 1.4 - w * 0.2;
    const y = rand() * h;
    const len = 80 + rand() * 160;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - Math.cos(angle) * len, y - Math.sin(angle) * len);
    g.stroke();
  }
  const scale = 1.7;
  const fx = w * 0.86;
  const fy = h * 0.74;
  g.strokeStyle = shade(theme.track, -40);
  g.lineWidth = 26;
  g.beginPath();
  g.moveTo(fx + 200 * Math.cos(angle), fy + 200 * Math.sin(angle) + 18);
  g.lineTo(fx - 900 * Math.cos(angle), fy - 900 * Math.sin(angle) + 18);
  g.stroke();
  g.strokeStyle = theme.track;
  g.lineWidth = 12;
  g.stroke();
  const shown = Math.min(cars, 3);
  const seats = riders.map((r) => r.guest);
  for (let k = shown - 1; k >= 0; k--) {
    const d = (k * CAR_LEN + CAR_LEN / 2) * scale;
    g.save();
    g.translate(fx - Math.cos(angle) * d, fy - Math.sin(angle) * d + 10);
    g.rotate(angle);
    g.scale(scale, scale);
    drawCar(g, k, 0.6 + k, { theme, perCar, seats, test, hidden: null, bars: 1, excited: true });
    g.restore();
  }
  const vignette = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.7);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,.35)');
  g.fillStyle = vignette;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.font = '700 30px "Be Vietnam Pro", sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(`🎢 ${theme.name}`, 24, h - 24);
}
