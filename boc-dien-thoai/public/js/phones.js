// Hàm vẽ ảnh điện thoại bằng SVG (mặt sau + mặt trước chồng lên nhau).
// Không cần file ảnh: mỗi máy có màu, kiểu cụm camera và hình nền riêng.
(function () {
  // Danh sách máy nằm ở phones.json (server gửi xuống). Mỗi máy: brand, model, color, cam, wall, island?, w?, n?, ring?

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function isLight(hex) {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150;
  }

  function lens(x, y, r) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#0c0e13" stroke="#5b5e66" stroke-width="0.7"/>` +
      `<circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#1b2840"/>` +
      `<circle cx="${x - r * 0.28}" cy="${y - r * 0.28}" r="${r * 0.2}" fill="#fff" opacity="0.55"/>`;
  }
  const flash = (x, y) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#f6ecc9"/>`;

  function camera(p, bx, by, W) {
    const mod = shade(p.color, isLight(p.color) ? -0.08 : 0.1);
    const edge = shade(p.color, isLight(p.color) ? -0.22 : 0.25);
    const box = (x, y, w, h, rx, fill = mod) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${edge}" stroke-width="0.6"/>`;
    switch (p.cam) {
      case 'ip-diag':
        return box(bx + 3, by + 3, 17, 17, 5) + lens(bx + 8, by + 8, 3.5) + lens(bx + 15, by + 15, 3.5) + flash(bx + 15.5, by + 7.5);
      case 'ip-vert':
        return box(bx + 3, by + 3, 10.5, 20, 5.2) + lens(bx + 8.2, by + 8.2, 3.4) + lens(bx + 8.2, by + 17.8, 3.4) + flash(bx + 16, by + 7);
      case 'ip-pro':
        return box(bx + 3, by + 3, 21, 21, 6) + lens(bx + 9, by + 9, 3.9) + lens(bx + 9, by + 18, 3.9) + lens(bx + 18, by + 13.5, 3.9) + flash(bx + 18.5, by + 6.5);
      case 'ip-17pro':
        return box(bx + 0.6, by + 3, W - 1.2, 22, 4) + lens(bx + 8, by + 8.8, 3.7) + lens(bx + 8, by + 19.2, 3.7) + lens(bx + 16.5, by + 14, 3.7) + flash(bx + W - 6, by + 9);
      case 'ip-air':
        return box(bx + 1.5, by + 4, W - 3, 11, 5.5) + lens(bx + 8, by + 9.5, 3.3) + flash(bx + 15, by + 9.5) + `<circle cx="${bx + W - 8}" cy="${by + 9.5}" r="1" fill="#222"/>`;
      case 'sam-vert': {
        const n = p.n || 3; let s = '';
        for (let i = 0; i < n; i++) s += lens(bx + 8, by + 7.5 + i * 7.6, 3.2);
        return s + flash(bx + 14.5, by + 7.5);
      }
      case 'sam-pill': {
        const n = p.n || 3;
        return box(bx + 3.5, by + 3, 9, 7.6 * n + 1.5, 4.5) + Array.from({ length: n }, (_, i) => lens(bx + 8, by + 7.5 + i * 7.6, 3)).join('') + flash(bx + 15, by + 7.5);
      }
      case 'pixel':
        return `<rect x="${bx}" y="${by + 12}" width="${W}" height="10" rx="5" fill="#26272b"/>` + lens(bx + 9, by + 17, 3) + lens(bx + 16.5, by + 17, 3) + flash(bx + 24, by + 17);
      case 'circle': {
        const cx = bx + 14, cy = by + 16;
        return `<circle cx="${cx}" cy="${cy}" r="11.5" fill="${p.ring || mod}" stroke="${edge}" stroke-width="0.8"/>` +
          lens(cx - 4.4, cy - 4.4, 3.2) + lens(cx + 4.4, cy - 4.4, 3.2) + lens(cx - 4.4, cy + 4.4, 3.2) + lens(cx + 4.4, cy + 4.4, 3.2);
      }
      case 'circle-left': {
        const cx = bx + 13, cy = by + 13;
        return `<circle cx="${cx}" cy="${cy}" r="10" fill="${mod}" stroke="${edge}" stroke-width="0.8"/>` +
          lens(cx, cy - 4, 3.2) + lens(cx - 3.5, cy + 3.5, 3) + lens(cx + 3.5, cy + 3.5, 3);
      }
      case 'square':
        return box(bx + 3, by + 3, 22, 22, 6) + lens(bx + 9, by + 9, 3.6) + lens(bx + 19, by + 9, 3.6) + lens(bx + 9, by + 19, 3.6) + flash(bx + 19, by + 19);
      case 'flip': // máy gập vỏ sò: màn hình phụ đen nửa trên, đường bản lề giữa lưng
        return `<rect x="${bx + 1.6}" y="${by + 1.6}" width="${W - 3.2}" height="36" rx="6" fill="#0f1116"/>` +
          lens(bx + 7.5, by + 8, 3) + lens(bx + 15.5, by + 8, 3) + flash(bx + 22, by + 8) +
          `<text x="${bx + W / 2}" y="${by + 26}" font-size="6" text-anchor="middle" fill="#fff" opacity="0.8" font-family="Segoe UI, Arial">12:30</text>` +
          `<line x1="${bx}" y1="${by + 41}" x2="${bx + W}" y2="${by + 41}" stroke="${edge}" stroke-width="1"/>`;
      case 'pill-v':
        return box(bx + 3, by + 3, 12.5, 25, 6.2) + lens(bx + 9.2, by + 9.2, 4) + lens(bx + 9.2, by + 21.5, 4) + flash(bx + 19, by + 8);
      default:
        return '';
    }
  }

  let uid = 0;
  function brick(p) {
    const id = 'b' + (++uid);
    const keys = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++)
      keys.push(`<rect x="${27 + c * 9.5}" y="${58 + r * 7}" width="7" height="4.6" rx="2.2" fill="#d7dbe2"/>`);
    return `<svg class="phone-svg" viewBox="0 0 80 100" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="${shade(p.color, 0.25)}"/><stop offset="0.5" stop-color="${p.color}"/><stop offset="1" stop-color="${shade(p.color, -0.35)}"/></linearGradient></defs>
      <rect x="20" y="6" width="40" height="88" rx="13" fill="url(#${id})" stroke="${shade(p.color, -0.5)}" stroke-width="1"/>
      <rect x="25" y="18" width="30" height="26" rx="3" fill="#222"/>
      <rect x="27" y="20" width="26" height="22" rx="1.5" fill="${p.wall[0]}"/>
      <text x="40" y="33" font-size="6" text-anchor="middle" fill="#2c3a14" font-family="monospace" font-weight="bold">NOKIA</text>
      <rect x="32" y="47" width="16" height="7" rx="3.5" fill="#c4c9d2"/>
      ${keys.join('')}
    </svg>`;
  }

  function render(p) {
    if (p.cam === 'brick') return brick(p);
    const id = 'g' + (++uid);
    const W = p.w || 36, H = 82, bx = 4, by = 9;
    const fw = 38, fh = 88, fx = bx + W - 9, fy = 4;
    const vw = fx + fw + 4;
    const frame = shade(p.color, isLight(p.color) ? -0.25 : 0.3);
    const logo = p.brand === 'Apple' ? '' :
      `<text x="${bx + W / 2}" y="${by + H - 10}" font-size="3.4" text-anchor="middle" letter-spacing="0.4" fill="${isLight(p.color) ? '#000' : '#fff'}" opacity="0.35" font-family="Segoe UI, Arial" font-weight="700">${p.brand.toUpperCase()}</text>`;
    const top = p.island
      ? `<rect x="${fx + fw / 2 - 6}" y="${fy + 4}" width="12" height="3.6" rx="1.8" fill="#000"/>`
      : `<circle cx="${fx + fw / 2}" cy="${fy + 5.5}" r="1.5" fill="#000"/>`;
    return `<svg class="phone-svg" viewBox="0 0 ${vw} 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${shade(p.color, 0.22)}"/><stop offset="0.55" stop-color="${p.color}"/><stop offset="1" stop-color="${shade(p.color, -0.18)}"/></linearGradient>
        <linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${p.wall[0]}"/><stop offset="1" stop-color="${p.wall[1]}"/></linearGradient>
        <clipPath id="${id}c"><rect x="${fx + 1.6}" y="${fy + 1.6}" width="${fw - 3.2}" height="${fh - 3.2}" rx="6.5"/></clipPath>
      </defs>
      <rect x="${bx}" y="${by}" width="${W}" height="${H}" rx="7.5" fill="url(#${id}b)" stroke="${frame}" stroke-width="1.3"/>
      ${camera(p, bx, by, W)}
      ${logo}
      <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" rx="8" fill="#0b0b0d" stroke="${frame}" stroke-width="1.3"/>
      <g clip-path="url(#${id}c)">
        <rect x="${fx}" y="${fy}" width="${fw}" height="${fh}" fill="url(#${id}w)"/>
        <circle cx="${fx + fw * 0.85}" cy="${fy + fh * 0.62}" r="${fw * 0.62}" fill="${p.wall[1]}" opacity="0.45"/>
        <circle cx="${fx + fw * 0.1}" cy="${fy + fh * 0.32}" r="${fw * 0.45}" fill="${p.wall[0]}" opacity="0.5"/>
        <path d="M${fx} ${fy + fh * 0.75} Q ${fx + fw * 0.5} ${fy + fh * 0.45} ${fx + fw} ${fy + fh * 0.7} L ${fx + fw} ${fy + fh} L ${fx} ${fy + fh} Z" fill="#fff" opacity="0.14"/>
      </g>
      ${top}
      <text x="${fx + fw / 2}" y="${fy + 24}" font-size="8" text-anchor="middle" fill="#fff" opacity="0.92" font-family="Segoe UI, Arial" font-weight="600">9:41</text>
    </svg>`;
  }

  window.Phones = { render };
})();
