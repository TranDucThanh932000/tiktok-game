// Quảng trường trước sân ga: lối xếp hàng zig-zag có cột dây, làn VIP trải thảm vàng, quầy soát vé có cô nhân viên,
// và các nhân vật mang ảnh đại diện người xem: xếp hàng, ra quầy, lên sân ga ngồi vào ghế, xuống tàu đi ra.
import { colorOf, drawFace, drawHat } from './avatars.js';
import { SCENE_H, W } from './world.js';

const TAU = Math.PI * 2;
const ROWS = [1302, 1418, 1534, 1650, 1766];
const LEFT = 78;
const RIGHT = 800;
const SPACING = 84;
const WALK = 230; // px/giây
const GATE = { standby: { x: 418, y: 1228 }, vip: { x: 662, y: 1228 } };
const GAP = { standby: 455, vip: 625 };
const PLATFORM_Y = 1018;
const ATTENDANT = { x: 540, y: 1112 };

function pathOf(points) {
  const out = [{ ...points[0], d: 0 }];
  for (let i = 1; i < points.length; i++) out.push({ ...points[i], d: out[i - 1].d + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y) });
  return out;
}
const STANDBY_PATH = pathOf([
  { x: 400, y: 1286 },
  { x: LEFT, y: ROWS[0] },
  { x: LEFT, y: ROWS[1] },
  { x: RIGHT, y: ROWS[1] },
  { x: RIGHT, y: ROWS[2] },
  { x: LEFT, y: ROWS[2] },
  { x: LEFT, y: ROWS[3] },
  { x: RIGHT, y: ROWS[3] },
  { x: RIGHT, y: ROWS[4] },
  { x: LEFT, y: ROWS[4] },
]);
const VIP_PATH = pathOf([{ x: 690, y: 1292 }, { x: 960, y: 1314 }, { x: 960, y: 1800 }]);

function along(path, d) {
  d = Math.max(0, Math.min(path[path.length - 1].d, d));
  for (let i = 1; i < path.length; i++) {
    if (d <= path[i].d) {
      const a = path[i - 1];
      const b = path[i];
      const u = (d - a.d) / (b.d - a.d || 1);
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
  }
  return { x: path[path.length - 1].x, y: path[path.length - 1].y };
}

// ---------- Nhân vật ----------
const people = new Map(); // id -> person
let attendant = { pose: 'idle', poseUntil: 0, talking: false, mouth: 0, mouthAt: 0 };
const hearts = [];
let theme = null;
let wait = 1;
let lineCount = 0;
let gateOpen = true;

export function setPlazaTheme(t) {
  theme = t;
}

export function setPlazaInfo({ minutes, count, open }) {
  if (Number.isFinite(minutes)) wait = minutes;
  if (Number.isFinite(count)) lineCount = count;
  if (open != null) gateOpen = open;
}

function person(guest, init) {
  let p = people.get(guest.id);
  if (!p) {
    p = { id: guest.id, guest, x: init.x, y: init.y, mode: 'free', tx: init.x, ty: init.y, path: null, d: 0, td: 0, scale: 0.9, born: performance.now(), phase: Math.random() * TAU, moving: false, jumpAt: 0, labelUntil: 0, state: '', waypoints: [], onArrive: null, alpha: 1 };
    people.set(guest.id, p);
  }
  p.guest = guest;
  return p;
}

// Đồng bộ với trạng thái server: ai đứng hàng thường, ai ở làn VIP, ai đang ở quầy.
export function syncLine({ standby = [], vip = [], gate = null }) {
  const seen = new Set();
  standby.forEach((guest, i) => {
    const slot = along(STANDBY_PATH, i * SPACING);
    const p = person(guest, slot);
    if (p.state === 'board' || p.state === 'exit') return;
    seen.add(guest.id);
    const target = i * SPACING;
    if (p.state !== 'queue') {
      if (p.state === '') {
        p.path = STANDBY_PATH;
        p.d = p.td = target;
        p.mode = 'path';
      } else {
        p.mode = 'free';
        p.tx = slot.x;
        p.ty = slot.y;
        p.onArrive = () => {
          p.mode = 'path';
          p.path = STANDBY_PATH;
          p.d = target;
        };
      }
      p.state = 'queue';
    }
    p.td = target;
  });
  vip.forEach((guest, i) => {
    const slot = along(VIP_PATH, i * 88);
    const p = person(guest, { x: 1000, y: 1800 });
    if (p.state === 'board' || p.state === 'exit') return;
    seen.add(guest.id);
    if (p.state !== 'vip') {
      // Mới tặng quà: đi thẳng sang thảm vàng rồi nhập làn VIP.
      p.mode = 'free';
      p.tx = slot.x;
      p.ty = slot.y;
      p.onArrive = () => {
        p.mode = 'path';
        p.path = VIP_PATH;
        p.d = i * 88;
      };
      p.state = 'vip';
      p.labelUntil = performance.now() + 6000;
    }
    p.td = i * 88;
    if (p.mode === 'free' && !p.onArrive) {
      p.tx = slot.x;
      p.ty = slot.y;
    }
  });
  if (gate) {
    const spot = GATE[gate.lane] ?? GATE.standby;
    const p = person(gate.guest, gate.lane === 'vip' ? { x: 1000, y: 1800 } : along(STANDBY_PATH, 0));
    seen.add(gate.guest.id);
    if (p.state !== 'gate' && p.state !== 'board') {
      p.state = 'gate';
      p.mode = 'free';
      p.tx = spot.x;
      p.ty = spot.y;
      p.onArrive = null;
    }
  }
  for (const [id, p] of people) {
    if (!seen.has(id) && (p.state === 'queue' || p.state === 'vip' || p.state === 'gate' || p.state === '')) people.delete(id);
  }
}

// Khách vừa soát vé: đi qua khe cạnh quầy, lên sân ga, tới đúng toa rồi ngồi xuống.
export function walkToSeat(guest, lane, seat, onSeated) {
  const p = person(guest, GATE[lane] ?? GATE.standby);
  const gapX = GAP[lane] ?? GAP.standby;
  p.state = 'board';
  p.mode = 'way';
  p.waypoints = [
    { x: gapX, y: 1090 },
    { x: gapX, y: PLATFORM_Y },
    { x: seat.x, y: PLATFORM_Y, scale: 0.82 },
  ];
  p.onArrive = () => {
    people.delete(p.id);
    onSeated?.();
  };
  p.labelUntil = performance.now() + 2500;
}

// Xuống tàu: từ chỗ ngồi đi dọc sân ga ra lối bên trái.
export function exitRiders(list) {
  for (const { guest, x } of list) {
    const p = { id: `exit:${guest.id}:${Math.random()}`, guest, x, y: PLATFORM_Y, mode: 'way', scale: 0.82, born: performance.now(), phase: Math.random() * TAU, moving: true, jumpAt: 0, labelUntil: 0, state: 'exit', alpha: 1 };
    p.waypoints = [{ x: -90 - Math.random() * 60, y: PLATFORM_Y + (Math.random() - 0.5) * 10, scale: 0.82 }];
    p.onArrive = () => people.delete(p.id);
    p.delay = Math.random() * 900;
    people.set(p.id, p);
  }
}

export function wave(id) {
  const p = people.get(id);
  if (!p) return false;
  p.jumpAt = performance.now();
  p.labelUntil = performance.now() + 3000;
  return true;
}

export function cheer(id, count) {
  const p = id ? people.get(id) : null;
  const x = p ? p.x : 980 + Math.random() * 60;
  const y = p ? p.y - 150 : 1700;
  for (let i = 0; i < Math.min(4, Math.ceil(count / 5)); i++) hearts.push({ x: x + (Math.random() - 0.5) * 40, y, at: performance.now() + i * 120, hue: 340 + Math.random() * 25 });
  if (hearts.length > 80) hearts.splice(0, hearts.length - 80);
  return Boolean(p);
}

export function attendantPose(pose, ms = 1200) {
  attendant.pose = pose;
  attendant.poseUntil = performance.now() + ms;
}

export function attendantTalking(on) {
  attendant.talking = on;
}

export function positionOf(id) {
  const p = people.get(id);
  return p ? { x: p.x, y: p.y } : null;
}

function step(p, dt) {
  if (p.delay > 0) {
    p.delay -= dt * 1000;
    p.moving = false;
    return;
  }
  let moving = false;
  if (p.mode === 'path') {
    const diff = p.td - p.d;
    if (Math.abs(diff) > 1) {
      p.d += Math.sign(diff) * Math.min(Math.abs(diff), WALK * dt);
      moving = true;
    }
    const pos = along(p.path, p.d);
    p.x = pos.x;
    p.y = pos.y;
  } else {
    const target = p.mode === 'way' ? p.waypoints[0] : { x: p.tx, y: p.ty };
    if (target) {
      const dx = target.x - p.x;
      const dy = target.y - p.y;
      const dist = Math.hypot(dx, dy);
      const speed = p.mode === 'way' ? WALK * 1.25 : WALK * 1.1;
      if (dist > 2) {
        const k = Math.min(1, (speed * dt) / dist);
        p.x += dx * k;
        p.y += dy * k;
        if (target.scale) p.scale += (target.scale - p.scale) * Math.min(1, dt * 4);
        moving = true;
      } else if (p.mode === 'way') {
        p.waypoints.shift();
        if (!p.waypoints.length) {
          const done = p.onArrive;
          p.onArrive = null;
          p.mode = 'free';
          p.tx = p.x;
          p.ty = p.y;
          done?.();
        }
      } else if (p.onArrive) {
        const done = p.onArrive;
        p.onArrive = null;
        done();
      }
    }
  }
  p.moving = moving;
  if (moving) p.phase += dt * 11;
}

export function updatePeople(dt) {
  for (const p of [...people.values()]) step(p, dt);
  const now = performance.now();
  if (attendant.talking && now >= attendant.mouthAt) {
    attendant.mouth = attendant.mouth ? 0 : 0.4 + Math.random() * 0.6;
    attendant.mouthAt = now + 70 + Math.random() * 110;
  } else if (!attendant.talking) attendant.mouth = 0;
  if (attendant.pose !== 'idle' && now > attendant.poseUntil) attendant.pose = 'idle';
}

// ---------- Vẽ ----------
function rope(g, x1, x2, y, color) {
  g.strokeStyle = color;
  g.lineWidth = 7;
  g.beginPath();
  const posts = Math.max(1, Math.round((x2 - x1) / 180));
  for (let i = 0; i < posts; i++) {
    const a = x1 + ((x2 - x1) * i) / posts;
    const b = x1 + ((x2 - x1) * (i + 1)) / posts;
    g.moveTo(a, y - 34);
    g.quadraticCurveTo((a + b) / 2, y - 14, b, y - 34);
  }
  g.stroke();
  for (let i = 0; i <= posts; i++) {
    const x = x1 + ((x2 - x1) * i) / posts;
    g.fillStyle = 'rgba(0,0,0,.15)';
    g.beginPath();
    g.ellipse(x, y + 2, 16, 6, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#c9ced8';
    g.fillRect(x - 4, y - 44, 8, 46);
    g.fillStyle = '#e9edf3';
    g.beginPath();
    g.arc(x, y - 46, 8, 0, TAU);
    g.fill();
  }
}

function sign(g, x, y, w, h, top, big, fill, ink) {
  g.fillStyle = '#5c677d';
  g.fillRect(x + w / 2 - 5, y + h, 10, 46);
  g.fillStyle = fill;
  g.strokeStyle = '#111a2e';
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(x, y, w, h, 16);
  g.fill();
  g.stroke();
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 20px "Be Vietnam Pro", sans-serif';
  g.fillText(top, x + w / 2, y + 22);
  g.font = '700 38px "Be Vietnam Pro", sans-serif';
  g.fillText(big, x + w / 2, y + h - 28);
}

function drawPlaza(g) {
  const accent = theme?.accent ?? '#e63946';
  g.fillStyle = '#ece6da';
  g.fillRect(0, SCENE_H, W, 1920 - SCENE_H);
  g.fillStyle = '#e2dacb';
  g.fillRect(30, 1200, 820, 600);
  g.strokeStyle = 'rgba(120,100,70,.12)';
  g.lineWidth = 2;
  g.beginPath();
  for (let x = 0; x <= W; x += 90) {
    g.moveTo(x, SCENE_H);
    g.lineTo(x, 1920);
  }
  for (let y = SCENE_H + 40; y <= 1920; y += 90) {
    g.moveTo(0, y);
    g.lineTo(W, y);
  }
  g.stroke();
  g.fillStyle = '#b9bcc6';
  g.fillRect(0, SCENE_H, W, 18);
  // Thảm vàng làn VIP.
  g.strokeStyle = '#b8860b';
  g.lineWidth = 92;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(GATE.vip.x, GATE.vip.y - 20);
  for (const p of VIP_PATH) g.lineTo(p.x, p.y);
  g.lineTo(960, 1920);
  g.stroke();
  g.strokeStyle = '#ffcf3f';
  g.lineWidth = 76;
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 4;
  g.setLineDash([18, 22]);
  g.stroke();
  g.setLineDash([]);
  // Dây chắn giữa các hàng (chừa chỗ quay đầu).
  for (let i = 0; i < ROWS.length - 1; i++) {
    const y = (ROWS[i] + ROWS[i + 1]) / 2 + 24;
    if (i % 2 === 0) rope(g, LEFT + 80, RIGHT + 40, y, accent);
    else rope(g, LEFT - 40, RIGHT - 80, y, accent);
  }
  rope(g, LEFT - 40, RIGHT + 40, ROWS[4] + 84, accent);
  // Biển thời gian chờ như ở công viên thật, và biển làn VIP.
  sign(g, 40, 1054, 240, 88, 'STANDBY WAIT', `${wait} MIN`, '#fff', accent);
  sign(g, 800, 1054, 240, 88, 'VIP PASS', 'NO WAIT', '#ffcf3f', '#3a2600');
  g.fillStyle = '#111a2e';
  g.font = '700 26px "Be Vietnam Pro", sans-serif';
  g.textAlign = 'left';
  if (lineCount > 40) g.fillText(`+${lineCount - 40} MORE IN LINE`, 90, 1810);
}

function drawHeart(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y + r * 0.9);
  g.bezierCurveTo(x - r * 1.6, y - r * 0.2, x - r * 0.6, y - r * 1.5, x, y - r * 0.5);
  g.bezierCurveTo(x + r * 0.6, y - r * 1.5, x + r * 1.6, y - r * 0.2, x, y + r * 0.9);
  g.fill();
}

function drawPerson(g, p, t) {
  const now = performance.now();
  const s = p.scale * Math.min(1, (now - p.born) / 260 + 0.2);
  const jump = now - p.jumpAt < 600 ? Math.sin(((now - p.jumpAt) / 600) * Math.PI) * 34 : 0;
  const x = p.x;
  const y = p.y - jump;
  const walk = p.moving ? Math.sin(p.phase) : 0;
  const guest = p.guest;
  const vip = Boolean(guest.tier);
  const shirt = vip ? '#2b2d42' : colorOf(guest.id, 58, 56);
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.beginPath();
  g.ellipse(x, p.y, 27 * s, 8 * s, 0, 0, TAU);
  g.fill();
  if (guest.cape) {
    g.fillStyle = '#c1121f';
    g.beginPath();
    g.moveTo(x - 24 * s, y - 84 * s);
    g.lineTo(x + 24 * s, y - 84 * s);
    g.lineTo(x + 36 * s + walk * 4, y - 14 * s);
    g.lineTo(x - 36 * s + walk * 4, y - 14 * s);
    g.fill();
  }
  g.strokeStyle = '#3d405b';
  g.lineCap = 'round';
  g.lineWidth = 12 * s;
  g.beginPath();
  g.moveTo(x - 10 * s, y - 36 * s);
  g.lineTo(x - 10 * s + walk * 8 * s, y - 4 * s);
  g.moveTo(x + 10 * s, y - 36 * s);
  g.lineTo(x + 10 * s - walk * 8 * s, y - 4 * s);
  g.stroke();
  g.strokeStyle = shirt;
  g.lineWidth = 11 * s;
  const waving = now - p.jumpAt < 800;
  g.beginPath();
  g.moveTo(x - 22 * s, y - 72 * s);
  g.lineTo(x - 30 * s - walk * 6 * s, y - 40 * s);
  g.moveTo(x + 22 * s, y - 72 * s);
  if (waving) g.lineTo(x + 40 * s, y - (104 + Math.sin(now / 60) * 8) * s);
  else g.lineTo(x + 30 * s + walk * 6 * s, y - 40 * s);
  g.stroke();
  g.fillStyle = shirt;
  g.beginPath();
  g.roundRect(x - 26 * s, y - 86 * s, 52 * s, 54 * s, 18 * s);
  g.fill();
  if (vip) {
    g.strokeStyle = '#ffc93c';
    g.lineWidth = 6 * s;
    g.beginPath();
    g.moveTo(x - 20 * s, y - 84 * s);
    g.lineTo(x + 20 * s, y - 40 * s);
    g.stroke();
  }
  const r = 33 * s;
  if (vip) {
    g.fillStyle = 'rgba(255,201,60,.35)';
    g.beginPath();
    g.arc(x, y - 118 * s, r + 14 * s, 0, TAU);
    g.fill();
  }
  drawFace(g, guest, x, y - 118 * s, r, vip ? '#ffc93c' : '#fff', 4.5 * s);
  if (guest.hat) drawHat(g, guest.hat, x, y - 118 * s - r, r, theme?.accent);
  const showLabel = p.state === 'gate' || p.state === 'board' || p.state === 'vip' || now < p.labelUntil;
  if (showLabel && s > 0.5) {
    const name = Array.from(guest.name ?? '').slice(0, 14).join('');
    g.font = `700 ${Math.round(22 * s)}px "Be Vietnam Pro", sans-serif`;
    const badge = guest.stamps ? `🎟${guest.stamps} ` : '';
    const text = `${badge}${name}`;
    const w = g.measureText(text).width + 24 * s;
    const ly = p.y + 22 * s;
    g.fillStyle = vip ? '#ffcf3f' : 'rgba(255,255,255,.95)';
    g.strokeStyle = vip ? '#b8860b' : 'rgba(17,26,46,.25)';
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(x - w / 2, ly - 16 * s, w, 32 * s, 16 * s);
    g.fill();
    g.stroke();
    g.fillStyle = '#111a2e';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, ly + 1);
  }
}

function drawAttendant(g, t) {
  const { x, y } = ATTENDANT;
  const accent = theme?.accent ?? '#e63946';
  const pose = attendant.pose;
  const bob = Math.sin(t * 2) * 2;
  g.fillStyle = accent;
  g.beginPath();
  g.roundRect(x - 52, y - 98 + bob, 104, 110, 30);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(x - 24, y - 98 + bob);
  g.lineTo(x, y - 72 + bob);
  g.lineTo(x + 24, y - 98 + bob);
  g.fill();
  g.fillStyle = '#ffd166';
  g.fillRect(x + 14, y - 66 + bob, 26, 12);
  // Tay: vẫy, soát vé, chỉ lối lên tàu.
  g.strokeStyle = accent;
  g.lineWidth = 20;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - 44, y - 80 + bob);
  g.lineTo(x - 66, y - 26 + bob);
  g.moveTo(x + 44, y - 80 + bob);
  if (pose === 'wave') g.lineTo(x + 82, y - (150 + Math.sin(t * 14) * 14) + bob);
  else if (pose === 'scan') g.lineTo(x + 74, y - 46 + Math.sin(t * 20) * 6 + bob);
  else if (pose === 'point') g.lineTo(x + 96, y - 128 + bob);
  else g.lineTo(x + 66, y - 26 + bob);
  g.stroke();
  g.fillStyle = '#f1c27d';
  const hand = pose === 'wave' ? [x + 82, y - 150 + Math.sin(t * 14) * 14] : pose === 'scan' ? [x + 74, y - 46] : pose === 'point' ? [x + 96, y - 128] : [x + 66, y - 26];
  g.beginPath();
  g.arc(hand[0], hand[1] + bob, 12, 0, TAU);
  g.arc(x - 66, y - 26 + bob, 12, 0, TAU);
  g.fill();
  if (pose === 'scan') {
    g.fillStyle = '#2b2d42';
    g.fillRect(hand[0] - 8, hand[1] - 30 + bob, 16, 28);
    g.fillStyle = '#ff4d6d';
    g.fillRect(hand[0] - 4, hand[1] - 34 + bob, 8, 6);
  }
  // Đầu, tóc búi, mặt, mũ.
  const hy = y - 140 + bob;
  g.fillStyle = '#5a3825';
  g.beginPath();
  g.arc(x, hy - 30, 24, 0, TAU);
  g.fill();
  g.fillStyle = '#f6d2b0';
  g.beginPath();
  g.arc(x, hy, 44, 0, TAU);
  g.fill();
  g.fillStyle = '#5a3825';
  g.beginPath();
  g.arc(x, hy - 8, 44, Math.PI * 1.05, Math.PI * 1.95);
  g.fill();
  g.fillStyle = '#2b2d42';
  for (const dx of [-15, 15]) {
    g.beginPath();
    g.ellipse(x + dx, hy + 4, 4.5, 6.5, 0, 0, TAU);
    g.fill();
  }
  g.fillStyle = 'rgba(255,120,140,.45)';
  for (const dx of [-26, 26]) {
    g.beginPath();
    g.arc(x + dx, hy + 16, 7, 0, TAU);
    g.fill();
  }
  if (attendant.mouth > 0) {
    g.fillStyle = '#8c2f39';
    g.beginPath();
    g.ellipse(x, hy + 22, 9, 4 + attendant.mouth * 7, 0, 0, TAU);
    g.fill();
  } else {
    g.strokeStyle = '#8c2f39';
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(x, hy + 14, 11, 0.2 * Math.PI, 0.8 * Math.PI);
    g.stroke();
  }
  g.fillStyle = accent;
  g.beginPath();
  g.ellipse(x, hy - 34, 40, 18, 0, Math.PI, 0);
  g.fill();
  g.fillRect(x - 6, hy - 38, 56, 9);
  g.fillStyle = '#fff';
  g.font = '700 18px "Be Vietnam Pro", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('★', x, hy - 42);
  // Quầy soát vé đứng trước cô nhân viên.
  g.fillStyle = '#2b2d42';
  g.beginPath();
  g.roundRect(x - 76, y - 4, 152, 80, 14);
  g.fill();
  g.fillStyle = accent;
  g.fillRect(x - 76, y + 18, 152, 12);
  g.fillStyle = '#fff';
  g.font = '700 17px "Be Vietnam Pro", sans-serif';
  g.fillText('TICKETS', x, y + 54);
  g.fillStyle = gateOpen ? '#3ddc84' : '#ff4d6d';
  g.beginPath();
  g.arc(x + 56, y + 6, 7, 0, TAU);
  g.fill();
}

function drawGates(g) {
  // Khe lên sân ga hai bên quầy; tàu đang chạy thì kéo xích chắn.
  for (const x of [GAP.standby, GAP.vip]) {
    g.fillStyle = '#c9ced8';
    g.fillRect(x - 52, 1046, 10, 64);
    g.fillRect(x + 42, 1046, 10, 64);
    if (!gateOpen) {
      g.strokeStyle = '#ff4d6d';
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(x - 42, 1066);
      g.quadraticCurveTo(x, 1086, x + 42, 1066);
      g.stroke();
    }
  }
}

export function drawPeople(g, t) {
  drawPlaza(g);
  drawGates(g);
  const list = [...people.values()].filter((p) => !(p.delay > 0));
  const items = [...list.map((p) => ({ y: p.y, draw: () => drawPerson(g, p, t) })), { y: ATTENDANT.y + 70, draw: () => drawAttendant(g, t) }];
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();
  const now = performance.now();
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    const age = (now - h.at) / 1400;
    if (age < 0) continue;
    if (age >= 1) {
      hearts.splice(i, 1);
      continue;
    }
    g.globalAlpha = 1 - age;
    drawHeart(g, h.x + Math.sin(age * 9 + i) * 14, h.y - age * 170, 13 + age * 6, `hsl(${h.hue} 90% 60%)`);
  }
  g.globalAlpha = 1;
}
