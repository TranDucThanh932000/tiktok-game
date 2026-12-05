// Mèo cạnh tên: đầu mèo bên trái (avatar) và 1–2 sticker mèo tròn ôm đồ vật bên phải.
// Vẽ bằng SVG, chọn ngẫu nhiên theo seed của từng dòng nên mở lại vẫn ra đúng con mèo cũ.
(function () {
  const S = '#3b2a20';          // viền
  const PINK = '#ffb3c1';
  const FURS = [
    { fur: '#ffffff' },
    { fur: '#ffffff' },
    { fur: '#fff6e9' },
    { fur: '#f6b26b', ear: '#ffc9a8' },
    { fur: '#b9bec6' },
    { fur: '#ffffff', patch: '#f4a259', patch2: '#4a3a33' }, // mèo tam thể
    { fur: '#3a3335', ear: '#d98a9c', dark: true },
  ];
  const PROPS = ['heart', 'cake', 'fish', 'flower', 'star', 'tea', 'gift'];
  const EYES = ['dot', 'dot', 'happy', 'wink', 'sparkle'];

  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  const pickR = (r, a) => a[Math.floor(r() * a.length)];

  function ears(f, y = 0) {
    const inner = f.ear || PINK;
    return `<path d="M6.5 ${18 + y} L8 ${3.5 + y} L18.5 ${10.5 + y} Z" fill="${f.fur}" stroke="${S}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M33.5 ${18 + y} L32 ${3.5 + y} L21.5 ${10.5 + y} Z" fill="${f.patch2 || f.fur}" stroke="${S}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M9.6 ${13 + y} L10.2 ${7.6 + y} L14.8 ${11 + y} Z" fill="${inner}"/>` +
      `<path d="M30.4 ${13 + y} L29.8 ${7.6 + y} L25.2 ${11 + y} Z" fill="${inner}"/>`;
  }

  function face(f, eyes, cy) {
    const ink = f.dark ? '#fff' : '#2a1d16';
    const lx = 14, rx = 26, y = cy;
    let e;
    if (eyes === 'happy') {
      e = `<path d="M${lx - 2.2} ${y + 0.8} Q${lx} ${y - 2} ${lx + 2.2} ${y + 0.8}" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>` +
        `<path d="M${rx - 2.2} ${y + 0.8} Q${rx} ${y - 2} ${rx + 2.2} ${y + 0.8}" stroke="${ink}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
    } else if (eyes === 'wink') {
      e = `<circle cx="${lx}" cy="${y}" r="1.9" fill="${ink}"/><circle cx="${lx + 0.6}" cy="${y - 0.6}" r="0.6" fill="#fff"/>` +
        `<path d="M${rx - 2.2} ${y} L${rx + 2} ${y - 1.2} M${rx - 2.2} ${y} L${rx + 2} ${y + 1.2}" stroke="${ink}" stroke-width="1.4" stroke-linecap="round"/>`;
    } else if (eyes === 'sparkle') {
      e = [lx, rx].map((x) => `<ellipse cx="${x}" cy="${y}" rx="2.3" ry="2.7" fill="${ink}"/>` +
        `<circle cx="${x + 0.8}" cy="${y - 1}" r="0.9" fill="#fff"/><circle cx="${x - 0.7}" cy="${y + 0.9}" r="0.45" fill="#fff"/>`).join('');
    } else {
      e = [lx, rx].map((x) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${ink}"/><circle cx="${x + 0.6}" cy="${y - 0.6}" r="0.6" fill="#fff"/>`).join('');
    }
    return e +
      `<ellipse cx="${lx - 3}" cy="${y + 3.6}" rx="2.6" ry="1.6" fill="#ff8fa3" opacity="0.75"/>` +
      `<ellipse cx="${rx + 3}" cy="${y + 3.6}" rx="2.6" ry="1.6" fill="#ff8fa3" opacity="0.75"/>` +
      `<path d="M19.1 ${y + 1.6} L20.9 ${y + 1.6} L20 ${y + 2.6} Z" fill="#ff7f96"/>` +
      `<path d="M18 ${y + 3} Q19 ${y + 4.4} 20 ${y + 3} Q21 ${y + 4.4} 22 ${y + 3}" stroke="${ink}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
  }

  // Mảng màu cho mèo tam thể, vẽ trên phần lông trước khi vẽ viền
  function patches(f, cx, cy, rx, ry) {
    if (!f.patch) return '';
    return `<path d="M${cx - rx + 1} ${cy - 1} Q${cx - rx + 3} ${cy - ry + 1} ${cx - 3} ${cy - ry + 0.6} Q${cx - 6} ${cy - 4} ${cx - 5} ${cy + 1} Q${cx - 9} ${cy + 3} ${cx - rx + 1} ${cy - 1} Z" fill="${f.patch}"/>` +
      `<path d="M${cx + 4} ${cy - ry + 0.8} Q${cx + rx - 2} ${cy - ry + 2} ${cx + rx - 0.6} ${cy - 3} Q${cx + 9} ${cy - 3} ${cx + 4} ${cy - ry + 0.8} Z" fill="${f.patch2}"/>`;
  }

  function head(f, eyes) {
    const cx = 20, cy = 23, rx = 15, ry = 12.5;
    return `<svg class="cat-svg" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg">
      ${ears(f)}
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f.fur}"/>
      ${patches(f, cx, cy, rx, ry)}
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${S}" stroke-width="1.6"/>
      ${face(f, eyes, 22.5)}
    </svg>`;
  }

  function prop(kind) {
    switch (kind) {
      case 'heart':
        return `<path d="M20 36 C11.5 30 12.5 24.5 16.3 24.5 C18.2 24.5 19.4 25.8 20 27 C20.6 25.8 21.8 24.5 23.7 24.5 C27.5 24.5 28.5 30 20 36 Z" fill="#ff4d6d" stroke="${S}" stroke-width="1.2" stroke-linejoin="round"/>` +
          `<ellipse cx="17" cy="27.4" rx="1.4" ry="0.9" fill="#fff" opacity="0.7"/>`;
      case 'cake':
        return `<path d="M13 35 L27 35 L27 29.5 L13 27 Z" fill="#ffe2b8" stroke="${S}" stroke-width="1.2" stroke-linejoin="round"/>` +
          `<path d="M13 27 L27 29.5 L27 31.3 Q25 32.6 23 31 Q21 32.4 19 30.6 Q17 31.8 15 29.8 Q14 30.4 13 29.6 Z" fill="#ff8fb1"/>` +
          `<circle cx="18.5" cy="26.6" r="1.9" fill="#e8173f" stroke="${S}" stroke-width="0.9"/>`;
      case 'fish':
        return `<path d="M11.5 30.5 Q17 24.5 24.5 30.5 Q17 36.5 11.5 30.5 Z" fill="#7cc4f2" stroke="${S}" stroke-width="1.2"/>` +
          `<path d="M24 30.5 L29 27 L29 34 Z" fill="#7cc4f2" stroke="${S}" stroke-width="1.2" stroke-linejoin="round"/>` +
          `<circle cx="15" cy="29.6" r="0.9" fill="${S}"/>`;
      case 'flower':
        return [0, 72, 144, 216, 288].map((a) => {
          const r = a * Math.PI / 180;
          return `<circle cx="${20 + Math.sin(r) * 3.6}" cy="${30.5 - Math.cos(r) * 3.6}" r="2.8" fill="#ff9ec2" stroke="${S}" stroke-width="0.9"/>`;
        }).join('') + `<circle cx="20" cy="30.5" r="2.2" fill="#ffd43b" stroke="${S}" stroke-width="0.9"/>`;
      case 'star':
        return `<path d="M20 23.8 L22.1 28.2 L26.9 28.7 L23.3 31.9 L24.3 36.6 L20 34.2 L15.7 36.6 L16.7 31.9 L13.1 28.7 L17.9 28.2 Z" fill="#ffd43b" stroke="${S}" stroke-width="1.2" stroke-linejoin="round"/>`;
      case 'tea':
        return `<path d="M22 21.5 L24.5 27" stroke="${S}" stroke-width="1.6" stroke-linecap="round"/>` +
          `<path d="M15 26.5 L25 26.5 L24 36 L16 36 Z" fill="#f3d9b1" stroke="${S}" stroke-width="1.2" stroke-linejoin="round"/>` +
          `<circle cx="18" cy="33.6" r="0.9" fill="${S}"/><circle cx="20.5" cy="34.2" r="0.9" fill="${S}"/><circle cx="22.4" cy="33.2" r="0.9" fill="${S}"/>`;
      case 'gift':
        return `<rect x="14" y="27" width="12" height="9" rx="1.2" fill="#8ad3ff" stroke="${S}" stroke-width="1.2"/>` +
          `<rect x="19" y="27" width="2.2" height="9" fill="#ff5c8a"/>` +
          `<path d="M20 27 Q16 22.5 15.5 25.5 Q16 27 20 27 Q24 22.5 24.5 25.5 Q24 27 20 27 Z" fill="#ff5c8a" stroke="${S}" stroke-width="0.9"/>`;
      default:
        return '';
    }
  }

  function sticker(f, eyes, kind, flip) {
    const cx = 20, cy = 23, rx = 15.5, ry = 13.5;
    const paw = (x) => `<ellipse cx="${x}" cy="30" rx="3" ry="2.4" fill="${f.fur}" stroke="${S}" stroke-width="1.2"/>`;
    const extra = kind === 'heart'
      ? `<path d="M35.5 9.5 C33.6 8.2 33.8 6.8 34.7 6.8 C35.1 6.8 35.4 7.1 35.5 7.4 C35.6 7.1 35.9 6.8 36.3 6.8 C37.2 6.8 37.4 8.2 35.5 9.5 Z" fill="#ff4d6d"/>`
      : '';
    return `<svg class="cat-svg sticker" viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg"${flip ? ' style="transform:scaleX(-1)"' : ''}>
      ${ears(f, 1)}
      <ellipse cx="${cx}" cy="${cy + 1}" rx="${rx}" ry="${ry}" fill="${f.fur}"/>
      ${patches(f, cx, cy + 1, rx, ry)}
      <ellipse cx="${cx}" cy="${cy + 1}" rx="${rx}" ry="${ry}" fill="none" stroke="${S}" stroke-width="1.6"/>
      ${face(f, eyes, 19)}
      ${prop(kind)}
      ${paw(13.6)}${paw(26.4)}
      ${extra}
    </svg>`;
  }

  // Trả về HTML đầu mèo và sticker cho một dòng theo seed
  function forSeed(seed) {
    const r = rng(seed);
    const hf = pickR(r, FURS), he = pickR(r, EYES);
    const n = r() < 0.5 ? 1 : 2;
    const used = new Set();
    let st = '';
    for (let i = 0; i < n; i++) {
      let k; do { k = pickR(r, PROPS); } while (used.has(k)); used.add(k);
      const f = r() < 0.7 ? FURS[0] : pickR(r, FURS);
      st += sticker(f, pickR(r, EYES), k, r() < 0.3);
    }
    return { head: head(hf, he), stickers: st };
  }

  function seedFrom(text) {
    let h = 2166136261;
    for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  window.Cats = { forSeed, seedFrom };
})();
