// Phần chữ trên màn hình (DOM): bảng giờ tàu kiểu lật chữ, thanh loa, bong bóng lời nhân viên, vé, hộ chiếu, ảnh chuyến đi.
// Tên người xem chỉ gắn bằng textContent, không bao giờ qua innerHTML.
import { colorOf, initialOf } from './avatars.js';
import { drawRidePhoto } from './world.js';

const $ = (id) => document.getElementById(id);

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  for (const child of children) if (child != null && child !== false) node.append(child);
  return node;
}

function avatarEl(guest, className = 'ava') {
  const initials = () => {
    const node = el('i', { className, textContent: initialOf(guest?.name) });
    node.style.background = colorOf(guest?.id ?? guest?.name);
    return node;
  };
  if (!guest?.avatar) return initials();
  const img = el('img', { className, src: guest.avatar, alt: '', referrerPolicy: 'no-referrer' });
  img.onerror = () => img.replaceWith(initials());
  return img;
}

const later = new Map();
function after(key, ms, fn) {
  clearTimeout(later.get(key));
  later.set(key, setTimeout(fn, ms));
}

// ---------- Bảng giờ tàu ----------
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
let flipTimer = null;
export function setRideName(name, animate = true) {
  const box = $('flaps');
  const chars = Array.from(String(name).toUpperCase());
  box.replaceChildren(...chars.map((c) => el('span', { className: c === ' ' ? 'flap space' : 'flap', textContent: animate && c !== ' ' ? LETTERS[Math.floor(Math.random() * LETTERS.length)] : c })));
  clearInterval(flipTimer);
  if (!animate) return;
  const tiles = [...box.children];
  const start = performance.now();
  flipTimer = setInterval(() => {
    const elapsed = performance.now() - start;
    let busy = false;
    tiles.forEach((tile, i) => {
      if (chars[i] === ' ') return;
      if (elapsed < 250 + i * 70) {
        busy = true;
        tile.textContent = LETTERS[Math.floor(Math.random() * LETTERS.length)];
        tile.classList.remove('turn');
        void tile.offsetWidth;
        tile.classList.add('turn');
      } else tile.textContent = chars[i];
    });
    if (!busy) clearInterval(flipTimer);
  }, 60);
}

const STATES = {
  boarding: 'NOW BOARDING',
  final: 'FINAL CALL',
  dispatch: 'DEPARTING',
  ride: 'RIDE IN PROGRESS',
  photo: 'WELCOME BACK',
  next: 'NEXT RIDE',
  test: 'TEST RUN',
};
export function setBoardState(kind) {
  const node = $('board-state');
  node.className = `state ${kind}`;
  node.textContent = STATES[kind] ?? kind;
}

export function setBoardMeta({ park, station, rideNo }) {
  if (park != null) $('board-park').textContent = park;
  if (station != null) $('board-station').textContent = `STATION ${station}`;
  if (rideNo != null) $('board-ride-no').textContent = `RIDE #${rideNo}`;
}

export function setRiders(seated, capacity) {
  $('riders').textContent = `${seated} / ${capacity}`;
  $('bar-fill').style.width = `${capacity ? Math.min(100, (seated / capacity) * 100) : 0}%`;
}

export function setWait(minutes, count) {
  $('wait').textContent = `~${minutes} MIN`;
  $('in-line').textContent = String(count);
}

export function setAccent(color) {
  document.documentElement.style.setProperty('--accent', color);
}

// ---------- Loa, bong bóng ----------
export function showPA(text, channel) {
  const bar = $('pa');
  bar.className = channel === 'station' ? 'station' : '';
  $('pa-text').textContent = text;
  bar.hidden = false;
}
export const hidePA = () => ($('pa').hidden = true);

export function showBubble(text) {
  const bubble = $('bubble');
  bubble.textContent = text;
  bubble.hidden = false;
  bubble.style.animation = 'none';
  void bubble.offsetWidth;
  bubble.style.animation = '';
}
export const hideBubble = () => ($('bubble').hidden = true);

// ---------- Thông báo nhỏ ----------
export function toast(kind, guest, text) {
  const box = $('toasts');
  const node = el('div', { className: `toast ${kind}` }, guest ? avatarEl(guest) : null, guest ? el('span', { className: 'name', textContent: guest.name }) : null, el('em', { textContent: text }));
  box.append(node);
  while (box.children.length > 3) box.firstElementChild.remove();
  setTimeout(() => node.remove(), 3300);
}

// ---------- Banner ----------
export function banner({ tag, big, sub, kind = '', ms = 2600 }) {
  const node = $('banner');
  node.className = kind;
  node.replaceChildren(el('div', { className: 'tag', textContent: tag }), big ? el('div', { className: 'big', textContent: big }) : null, sub ? el('div', { className: 'sub', textContent: sub }) : null);
  node.hidden = false;
  node.style.animation = 'none';
  void node.offsetWidth;
  node.style.animation = '';
  after('banner', ms, () => (node.hidden = true));
}

// ---------- Vé ----------
export function showTicket({ guest, lane, seat, ride, rideNo }) {
  const card = $('ticket');
  const vip = lane === 'vip' || Boolean(guest.tier);
  card.className = vip ? 'vip' : '';
  const main = el(
    'div',
    { className: 'main' },
    el('div', { className: 'head' }, el('span', { textContent: vip ? '👑 VIP PASS' : '🎢 RIDE TICKET' }), el('span', { textContent: `RIDE #${rideNo}` })),
    el(
      'div',
      { className: 'body' },
      avatarEl(guest),
      el('div', { className: 'info' }, el('div', { className: 'k', textContent: 'GUEST' }), el('div', { className: 'v', textContent: guest.name }), el('div', { className: 'k', textContent: 'RIDE' }), el('div', { className: 'v ride', textContent: ride.name })),
    ),
  );
  const stub = el(
    'div',
    { className: 'stub' },
    el('div', { className: 'seat' }, 'CAR', el('b', { textContent: String(seat.car) })),
    el('div', { className: 'seat' }, 'ROW', el('b', { textContent: `${seat.row}${seat.side}` })),
    seat.front ? el('div', { className: 'front', textContent: 'FRONT ROW!' }) : null,
    guest.tier ? el('div', { className: 'tier', textContent: guest.tier }) : null,
    el('div', { className: 'barcode' }),
    el('div', { className: 'stamp', textContent: 'CHECKED' }),
  );
  card.replaceChildren(main, stub);
  card.hidden = false;
  card.style.animation = 'none';
  void card.offsetWidth;
  card.style.animation = '';
  after('ticket', 2300, () => {
    card.classList.add('out');
    after('ticket', 350, () => (card.hidden = true));
  });
}

// ---------- Hộ chiếu ----------
export function showPassport({ passport, rides }) {
  const box = $('passport');
  const fresh = rides.find((r) => r.id === passport.fresh);
  const stamps = rides.map((r) => el('div', { className: `stampdot${passport.stamps.includes(r.id) ? ' got' : ''}${r.id === passport.fresh ? ' fresh' : ''}`, textContent: r.emoji, title: r.name }));
  box.replaceChildren(
    el('div', { className: 'title' }, '🎫 PARK PASSPORT', el('b', { textContent: `${passport.count} / ${passport.total}` })),
    el('div', { className: 'stamps' }, ...stamps),
    fresh ? el('div', { className: 'new', textContent: `NEW · ${fresh.name}` }) : null,
  );
  box.hidden = false;
  box.style.animation = 'none';
  void box.offsetWidth;
  box.style.animation = '';
  after('passport', 3200, () => (box.hidden = true));
}

// ---------- Ảnh chuyến đi ----------
const MEDALS = ['🥇', '🥈', '🥉'];
export function showPhoto({ theme, ride, rideNo, riders, top, test, cars, perCar }) {
  drawRidePhoto($('photo-canvas'), theme, riders, { cars, perCar, test });
  $('photo-caption').textContent = test ? `${ride.name} · TEST RUN · ALL CLEAR ✓` : `${ride.name} · RIDE #${rideNo} · ${riders.length} ${riders.length === 1 ? 'RIDER' : 'RIDERS'}`;
  $('top-riders').replaceChildren(
    ...top.map((r, i) =>
      el('div', { className: 'top' }, el('span', { className: 'medal', textContent: MEDALS[i] }), avatarEl(r.guest), el('div', {}, el('div', { className: 'name', textContent: r.guest.name }), el('small', { textContent: r.seat.label }))),
    ),
  );
  $('photo').hidden = false;
}
export const hidePhoto = () => ($('photo').hidden = true);

// ---------- Trạng thái ----------
export function setStatus(text) {
  const node = $('status');
  node.textContent = text ?? '';
  node.hidden = !text;
}

export function soundHint(show, onClick) {
  const node = $('sound-hint');
  node.hidden = !show;
  node.onclick = onClick;
}
