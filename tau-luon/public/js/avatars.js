// Ảnh đại diện TikTok (hoặc chữ cái đầu tên trên nền màu riêng của từng người) và mũ VIP, dùng chung cho mọi nơi vẽ người.
const TAU = Math.PI * 2;
const images = new Map();

export function avatarImage(url) {
  if (!url) return null;
  let entry = images.get(url);
  if (!entry) {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    entry = { img, ok: false };
    img.onload = () => (entry.ok = true);
    img.src = url;
    images.set(url, entry);
    if (images.size > 800) images.delete(images.keys().next().value);
  }
  return entry.ok ? entry.img : null;
}

export function hashOf(text) {
  let h = 2166136261;
  for (const ch of String(text ?? '')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

export const colorOf = (key, s = 62, l = 52) => `hsl(${hashOf(key) % 360} ${s}% ${l}%)`;
export const initialOf = (name) => (Array.from(String(name ?? '').trim())[0] ?? '?').toUpperCase();

export function drawFace(g, guest, x, y, r, ring = '#fff', ringWidth = Math.max(2, r * 0.13)) {
  g.save();
  g.beginPath();
  g.arc(x, y, r + ringWidth, 0, TAU);
  g.fillStyle = ring;
  g.fill();
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.clip();
  const img = avatarImage(guest?.avatar);
  if (img) g.drawImage(img, x - r, y - r, r * 2, r * 2);
  else {
    g.fillStyle = colorOf(guest?.id ?? guest?.name);
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = '#fff';
    g.font = `700 ${Math.round(r * 1.05)}px "Be Vietnam Pro", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(initialOf(guest?.name), x, y + r * 0.07);
  }
  g.restore();
}

// Mũ VIP đặt trên đỉnh đầu: cap (VIP), party (VIP+), crown (GOLD / ROYAL).
export function drawHat(g, hat, x, top, r, color = '#e63946') {
  if (!hat) return;
  g.save();
  g.lineJoin = 'round';
  if (hat === 'cap') {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, top + r * 0.32, r * 0.78, r * 0.55, 0, Math.PI, 0);
    g.fill();
    g.fillRect(x - r * 0.1, top + r * 0.28, r * 1.05, r * 0.16);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x, top - r * 0.18, r * 0.12, 0, TAU);
    g.fill();
  } else if (hat === 'party') {
    g.fillStyle = '#8338ec';
    g.beginPath();
    g.moveTo(x - r * 0.5, top + r * 0.3);
    g.lineTo(x + r * 0.5, top + r * 0.3);
    g.lineTo(x + r * 0.08, top - r * 0.95);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ffd166';
    g.lineWidth = r * 0.12;
    g.beginPath();
    g.moveTo(x - r * 0.3, top - r * 0.05);
    g.lineTo(x + r * 0.32, top - r * 0.2);
    g.moveTo(x - r * 0.12, top - r * 0.45);
    g.lineTo(x + r * 0.2, top - r * 0.55);
    g.stroke();
    g.fillStyle = '#ff006e';
    g.beginPath();
    g.arc(x + r * 0.08, top - r * 0.98, r * 0.17, 0, TAU);
    g.fill();
  } else {
    const w = r * 1.25;
    const h = r * 0.75;
    const base = top + r * 0.32;
    g.fillStyle = '#ffc93c';
    g.strokeStyle = '#b8860b';
    g.lineWidth = Math.max(1.5, r * 0.07);
    g.beginPath();
    g.moveTo(x - w / 2, base);
    g.lineTo(x - w / 2, base - h * 0.75);
    g.lineTo(x - w / 4, base - h * 0.35);
    g.lineTo(x, base - h);
    g.lineTo(x + w / 4, base - h * 0.35);
    g.lineTo(x + w / 2, base - h * 0.75);
    g.lineTo(x + w / 2, base);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#e63946';
    g.beginPath();
    g.arc(x, base - h * 0.25, r * 0.1, 0, TAU);
    g.fill();
  }
  g.restore();
}
