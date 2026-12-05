// Bói Tình Yêu: gõ tên hai người, bấm Enter, nước trong tim dâng lên tới số %.
const $ = (id) => document.getElementById(id);
const inputA = $('a');
const inputB = $('b');
const wrap = $('heartWrap');
const level = $('level');
const num = $('num');
const pct = $('pct');
const pair = $('pair');
const verdictEl = $('verdict');
const historyEl = $('history');

const EMPTY_Y = 184; // mặt nước nằm dưới đáy tim
const FULL_Y = -10;  // mặt nước tràn qua đỉnh tim
const THINK_MS = 900;
const FILL_MS = 2600;
const HISTORY_MAX = 4;

let run = 0; // tăng mỗi lần bói, lần cũ đang chạy dở sẽ tự dừng
let shownLevel = 0;

function setLevel(p) {
  shownLevel = p;
  level.setAttribute('transform', `translate(0 ${EMPTY_Y + (FULL_Y - EMPTY_Y) * p / 100})`);
}

function setState(state) {
  wrap.classList.remove('idle', 'thinking', 'done');
  void wrap.offsetWidth; // chạy lại hiệu ứng "pop" khi bói liên tiếp
  wrap.classList.add(state);
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clean = (s) => s.trim().replace(/\s+/g, ' ');

// ---------- Âm thanh (tạo bằng WebAudio, không cần file) ----------
let audio = null;
function tone(freq, start, dur, gain = 0.08, type = 'sine') {
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime + start;
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(audio.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* không có âm thanh thì thôi */ }
}
const tick = (p) => tone(420 + p * 6, 0, 0.06, 0.035, 'triangle');
function chime(p) {
  const notes = p >= 80 ? [523, 659, 784, 1047] : p >= 40 ? [523, 659, 784] : [392, 330];
  notes.forEach((f, i) => tone(f, i * 0.11, 0.5, 0.07));
}

// ---------- Tim bắn ra ----------
function burst(p) {
  const box = wrap.getBoundingClientRect();
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height * 0.45;
  const count = Math.round(6 + p * 0.34);
  const glyphs = p >= 40 ? ['♥', '♥', '♥', '❤', '💕'] : ['♡', '♥', '💔'];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'burst';
    el.textContent = glyphs[i % glyphs.length];
    el.style.fontSize = `${14 + Math.random() * 22}px`;
    document.body.append(el);
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 160;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 40;
    el.animate([
      { transform: `translate(${cx}px, ${cy}px) scale(0.3)`, opacity: 1 },
      { transform: `translate(${cx + dx}px, ${cy + dy}px) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${cx + dx * 1.1}px, ${cy + dy + 60}px) scale(0.8)`, opacity: 0 },
    ], { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => el.remove();
  }
}

// ---------- Lịch sử mấy cặp vừa bói ----------
let history = [];
try { history = JSON.parse(localStorage.getItem('boi-tinh-yeu:history')) ?? []; } catch { history = []; }
function renderHistory() {
  historyEl.innerHTML = history
    .map((h) => `<li><span class="who">${esc(h.a)}<i>♥</i>${esc(h.b)}</span><span class="p">${h.p}%</span></li>`)
    .join('');
}
function remember(a, b, p) {
  const key = Love.normalize(a) + '|' + Love.normalize(b);
  history = [{ a, b, p }, ...history.filter((h) => Love.normalize(h.a) + '|' + Love.normalize(h.b) !== key)].slice(0, HISTORY_MAX);
  try { localStorage.setItem('boi-tinh-yeu:history', JSON.stringify(history)); } catch { /* bỏ qua */ }
  renderHistory();
}

// ---------- Bói ----------
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function predict(a, b) {
  const p = Love.lovePercent(a, b);
  if (p === null) return;
  const me = ++run;

  pair.innerHTML = `<b>${esc(a)}</b><span class="h">♥</span><b>${esc(b)}</b>`;
  verdictEl.classList.remove('show');
  verdictEl.textContent = '';
  pct.textContent = '%';
  setState('thinking');

  // Nhịp 1: tim đập nhanh, nước rút về 0, số nhảy lung tung
  const startLevel = shownLevel;
  let t0 = null;
  let lastTick = -1;
  function think(now) {
    if (me !== run) return;
    t0 ??= now;
    const t = Math.min(1, (now - t0) / THINK_MS);
    setLevel(startLevel * (1 - easeOut(t)));
    num.textContent = Math.floor(Math.random() * 100);
    if (t < 1) requestAnimationFrame(think);
    else requestAnimationFrame(fill);
  }

  // Nhịp 2: nước dâng tới đúng số %
  let t1 = null;
  function fill(now) {
    if (me !== run) return;
    t1 ??= now;
    const t = Math.min(1, (now - t1) / FILL_MS);
    const value = p * easeOut(t);
    setLevel(value);
    const shown = Math.round(value);
    num.textContent = shown;
    if (shown !== lastTick && shown % 3 === 0) { lastTick = shown; tick(shown); }
    if (t < 1) { requestAnimationFrame(fill); return; }

    num.textContent = p;
    setState('done');
    verdictEl.textContent = Love.verdict(p);
    verdictEl.classList.add('show');
    chime(p);
    burst(p);
    remember(a, b, p);
  }
  requestAnimationFrame(think);
}

function nudge(input) {
  input.classList.remove('need');
  void input.offsetWidth;
  input.classList.add('need');
  input.focus();
}

function submit(from) {
  const a = clean(inputA.value);
  const b = clean(inputB.value);
  if (!a || !b) {
    const empty = !a && !b ? from : !a ? inputA : inputB;
    // Enter ở ô đầu khi ô sau còn trống: chỉ chuyển sang ô sau
    if (empty === inputB && from === inputA && a) inputB.focus();
    else nudge(empty);
    return;
  }
  predict(a, b);
  inputA.focus();
  inputA.select();
}

for (const input of [inputA, inputB]) {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submit(input); }
    if (e.key === 'Escape') { inputA.value = ''; inputB.value = ''; inputA.focus(); }
  });
  input.addEventListener('animationend', () => input.classList.remove('need'));
  input.addEventListener('focus', () => input.select());
}
$('form').addEventListener('submit', (e) => e.preventDefault());

// Bấm ra ngoài (khi đang LIVE) thì con trỏ vẫn quay về ô gõ
document.addEventListener('mousedown', (e) => {
  if (e.target !== inputA && e.target !== inputB) {
    e.preventDefault();
    (document.activeElement === inputB ? inputB : inputA).focus();
  }
});

// ---------- Tim nhỏ bay nền ----------
const sky = $('sky');
for (let i = 0; i < 18; i++) {
  const s = document.createElement('span');
  s.textContent = '♥';
  s.style.left = `${Math.random() * 100}%`;
  s.style.fontSize = `${10 + Math.random() * 22}px`;
  s.style.setProperty('--o', (0.12 + Math.random() * 0.25).toFixed(2));
  s.style.animationDuration = `${9 + Math.random() * 10}s`;
  s.style.animationDelay = `${-Math.random() * 18}s`;
  sky.append(s);
}

setLevel(0);
renderHistory();

// ---------- Log quà TikTok vào Console (F12) ----------
// Quà chỉ được ghi log, không đổi kết quả bói.
function logGift(g, old = false) {
  const t = new Date(g.at).toLocaleTimeString('vi-VN', { hour12: false });
  const who = g.username && g.username !== g.name ? `${g.name} (@${g.username})` : g.name;
  console.log(
    `%c🎁 ${t}%c ${who} %c→ ${g.giftName} x${g.count}${g.coins ? ` (${g.coins} xu)` : ''}${g.print ? '  🖨️ in avatar' : ''}${old ? '  [trước khi mở trang]' : ''}`,
    'color:#ff4f86;font-weight:700', 'font-weight:700', 'color:#c77d00',
  );
}
try {
  const events = new EventSource('/events');
  events.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type === 'snapshot') {
      console.log(`[TikTok] ${m.status.text}`);
      m.gifts.forEach((g) => logGift(g, true));
    } else if (m.type === 'status') console.log(`[TikTok] ${m.text}`);
    else if (m.type === 'gift') logGift(m.gift);
  };
} catch { /* không có server thì vẫn bói được */ }

// Mở sẵn với ?a=Tên&b=Tên thì bói luôn (để thử nhanh)
const query = new URLSearchParams(location.search);
if (query.get('a') && query.get('b')) {
  inputA.value = query.get('a');
  inputB.value = query.get('b');
  submit(inputA);
}
