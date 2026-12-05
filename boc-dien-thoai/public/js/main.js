// Gõ tên + Enter (hoặc quà 1 xu trên LIVE): tên vào đầu danh sách và bốc ngẫu nhiên một chiếc điện thoại.
// Danh sách do server giữ; trang này chỉ vẽ và gửi lệnh.
// Phím tắt: Ctrl+Z bỏ tên mới nhất, nhấp đúp một dòng để xóa dòng đó, Ctrl+Shift+X xóa hết.
(function () {
  const form = document.getElementById('form');
  const input = document.getElementById('name');
  const list = document.getElementById('list');
  const bar = document.querySelector('.bar');
  const badge = document.querySelector('.badge');

  let phones = [];
  let byKey = new Map();
  let entries = []; // mới nhất ở đầu
  const keyOf = (p) => p.brand + '|' + p.model;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const post = (url, body) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then((r) => r.ok)
      .catch(() => false);

  // Âm thanh nhỏ khi quay và khi ra máy
  let audio;
  function beep(freq, dur, vol = 0.05, type = 'square') {
    try {
      audio = audio || new AudioContext();
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      o.connect(g).connect(audio.destination);
      o.start(); o.stop(audio.currentTime + dur);
    } catch { /* bỏ qua */ }
  }

  function phoneHTML(p) {
    return window.Phones.render(p) +
      `<div class="info"><div class="brand">${p.brand}</div><div class="model">${p.model}</div></div>`;
  }

  function rowEl(e, num) {
    const li = document.createElement('li');
    li.className = 'row';
    li.dataset.id = e.id;
    const cats = window.Cats.forSeed(e.seed);
    li.innerHTML = `<span class="num"></span><span class="avatar">${cats.head}</span><span class="name"></span>` +
      `<span class="stickers">${cats.stickers}</span><div class="phone"></div>`;
    li.querySelector('.num').textContent = num;
    li.querySelector('.name').textContent = e.name;
    const p = byKey.get(e.phone);
    if (p) li.querySelector('.phone').innerHTML = phoneHTML(p);
    return li;
  }

  function renumber() {
    list.querySelectorAll('.row').forEach((li, i) => {
      li.querySelector('.num').textContent = entries.length - i;
    });
  }

  function renderAll() {
    list.innerHTML = '';
    entries.forEach((e, i) => list.appendChild(rowEl(e, entries.length - i)));
  }

  function roll(box, final) {
    box.classList.add('rolling');
    const steps = 14;
    let i = 0, delay = 45;
    const tick = () => {
      if (!box.isConnected) return;
      if (i++ < steps) {
        box.innerHTML = phoneHTML(pick(phones));
        beep(900 + Math.random() * 500, 0.03, 0.03);
        delay *= 1.13;
        setTimeout(tick, delay);
      } else {
        box.classList.remove('rolling');
        box.innerHTML = phoneHTML(final);
        box.classList.add('landed');
        beep(880, 0.12, 0.06, 'triangle');
        setTimeout(() => beep(1320, 0.25, 0.06, 'triangle'), 90);
      }
    };
    tick();
  }

  function added(e) {
    if (entries.some((x) => x.id === e.id)) return;
    entries.unshift(e);
    const li = rowEl(e, entries.length);
    li.classList.add('fresh');
    list.prepend(li);
    list.scrollTop = 0;
    const p = byKey.get(e.phone);
    if (p) roll(li.querySelector('.phone'), p);
  }

  function removed(id) {
    entries = entries.filter((e) => e.id !== id);
    const li = list.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (li) li.remove();
    renumber();
  }

  // ---------- Nhận từ server ----------
  function connect() {
    const es = new EventSource('/events');
    es.onopen = () => bar.classList.remove('offline');
    es.onerror = () => bar.classList.add('offline');
    es.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'snapshot') {
        phones = msg.phones;
        byKey = new Map(phones.map((p) => [keyOf(p), p]));
        entries = msg.entries;
        renderAll();
        setStatus(msg.status);
      } else if (msg.type === 'added') added(msg.entry);
      else if (msg.type === 'removed') removed(msg.id);
      else if (msg.type === 'cleared') { entries = []; renderAll(); }
      else if (msg.type === 'status') setStatus(msg);
    };
  }
  function setStatus(s) {
    badge.classList.toggle('live', Boolean(s && s.connected));
    badge.title = (s && s.text) || '';
  }

  // ---------- Gõ tên và phím tắt ----------
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = input.value.replace(/\s+/g, ' ').trim();
    if (!name) return;
    input.value = '';
    if (!(await post('/api/add', { name }))) {
      input.value = name; // server chưa chạy: giữ lại chữ đã gõ
      bar.classList.add('offline');
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.ctrlKey && !ev.shiftKey && ev.key.toLowerCase() === 'z' && !input.value) {
      ev.preventDefault();
      if (entries[0]) post('/api/remove', { id: entries[0].id });
    } else if (ev.ctrlKey && ev.shiftKey && ev.key.toLowerCase() === 'x') {
      ev.preventDefault();
      if (entries.length && confirm('Xóa hết danh sách?')) post('/api/clear');
    }
    if (document.activeElement !== input) input.focus();
  });

  list.addEventListener('dblclick', (ev) => {
    const li = ev.target.closest('.row');
    if (li) post('/api/remove', { id: li.dataset.id });
  });

  // Luôn giữ con trỏ ở ô gõ tên
  document.addEventListener('mouseup', () => setTimeout(() => input.focus(), 0));
  window.addEventListener('focus', () => input.focus());

  connect();
  input.focus();
})();
