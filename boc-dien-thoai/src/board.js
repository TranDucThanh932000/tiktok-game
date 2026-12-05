// Danh sách bốc điện thoại: mới nhất ở đầu, mỗi dòng có tên, máy bốc được và seed để vẽ mèo.

const clean = (text, max) => Array.from(String(text ?? '').replace(/\s+/g, ' ').trim()).slice(0, max).join('');
export const keyOf = (phone) => `${phone.brand}|${phone.model}`;

export class Board {
  constructor(phones, { max = 300, maxName = 28, random = Math.random, now = Date.now } = {}) {
    if (!phones.length) throw new Error('phones.json không có máy nào');
    this.phones = phones;
    this.keys = new Set(phones.map(keyOf));
    this.max = max;
    this.maxName = maxName;
    this.random = random;
    this.now = now;
    this.entries = [];
    this.seq = 0;
  }

  pickPhone() {
    const last = this.entries[0]?.phone;
    for (;;) {
      const key = keyOf(this.phones[Math.floor(this.random() * this.phones.length)]);
      if (key !== last || this.phones.length === 1) return key;
    }
  }

  // Trả về dòng mới, hoặc null nếu tên rỗng.
  add(name, source = 'type') {
    const text = clean(name, this.maxName);
    if (!text) return null;
    const entry = {
      id: `${this.now().toString(36)}-${(++this.seq).toString(36)}`,
      name: text,
      phone: this.pickPhone(),
      seed: Math.floor(this.random() * 2 ** 32),
      source,
      at: this.now(),
    };
    this.entries.unshift(entry);
    if (this.entries.length > this.max) this.entries.length = this.max;
    return entry;
  }

  remove(id) {
    const i = this.entries.findIndex((e) => e.id === id);
    if (i < 0) return false;
    this.entries.splice(i, 1);
    return true;
  }

  clear() {
    this.entries = [];
  }

  toJSON() {
    return { entries: this.entries, seq: this.seq };
  }

  // Bỏ dòng hỏng hoặc máy đã bị xóa khỏi phones.json.
  restore(data) {
    const list = Array.isArray(data?.entries) ? data.entries : [];
    this.entries = list
      .filter((e) => e && typeof e.id === 'string' && clean(e.name, this.maxName) && this.keys.has(e.phone))
      .map((e) => ({ ...e, name: clean(e.name, this.maxName), seed: Number(e.seed) >>> 0 }))
      .slice(0, this.max);
    this.seq = Number(data?.seq) || 0;
  }
}

// Cùng một người quà liên tục (combo) chỉ vào danh sách một lần trong cooldown giây; 0 là mỗi quà một lượt.
export class GiftGate {
  constructor({ cooldownMs = 10_000, now = Date.now } = {}) {
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.last = new Map();
  }

  // Số dòng cần thêm cho repeatCount quà của userId.
  allow(userId, repeatCount = 1) {
    if (this.cooldownMs <= 0) return Math.max(1, Math.min(20, repeatCount));
    const t = this.now();
    const prev = this.last.get(userId);
    this.last.set(userId, t);
    if (this.last.size > 20_000) this.last.delete(this.last.keys().next().value);
    return prev !== undefined && t - prev < this.cooldownMs ? 0 : 1;
  }
}
