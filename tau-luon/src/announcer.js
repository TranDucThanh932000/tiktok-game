// Người đọc chung của công viên: xếp câu của ba giọng (loa phát thanh, nhân viên quầy, người điều khiển tàu)
// thành một hàng, mỗi lúc một người nói cho rõ. Server biết độ dài từng câu (đọc từ file mp3) nên trang game
// chỉ việc phát, còn game biết lúc nào câu nói xong (ví dụ tàu lăn bánh ngay sau "Enjoy your ride!").
export const CHIME_MS = 1600; // chuông "ding dong" của loa trước mỗi thông báo
const PART_GAP_MS = 90;
const LINE_GAP_MS = 380;
// Edge TTS để ~0,2 giây lặng ở đầu và ~0,9 giây ở cuối mỗi file; trang game cắt đi nên câu ngắn hơn file.
const TRIM_MS = 1050;
// Hết mỗi câu (dấu . ! ?) Edge TTS nghỉ ~1 giây. Trang game rút còn chừng này: loa đọc thong thả, nhân viên nói gọn.
const NATIVE_BREAK_MS = 1000;
export const KEEP_BREAK_MS = { pa: 600, attendant: 320, station: 380 };
const MAX_QUEUE = 16;

const breaks = (text) => (String(text).match(/[.!?]+\s+(?=\S)/g) ?? []).length;

export function estimateMs(text, channel) {
  const words = String(text).split(/\s+/).filter(Boolean).length;
  const perSecond = channel === 'pa' ? 2.4 : 2.8;
  return Math.max(900, Math.round((words / perSecond) * 1000) + 250);
}

export class Announcer {
  constructor({ profiles, cache = null, emit = () => {}, now = Date.now, enabled = () => true }) {
    Object.assign(this, { profiles, cache, emit, now, enabled });
    this.queue = [];
    this.busyUntil = 0;
    this.seq = 0;
  }

  get voiceOn() {
    return Boolean(this.cache?.enabled);
  }

  profile(channel) {
    return this.profiles[channel] ?? this.profiles.pa;
  }

  // parts: các câu đọc nối nhau (ví dụ lời chào có tên + số ghế). key: câu mới cùng key thay câu cũ còn trong hàng.
  // onStart({ startsAt, endsAt }) báo lúc câu thật sự được phát.
  say(channel, parts, { priority = 1, maxWaitMs = 6000, loadMs = 3500, chime = channel === 'pa', caption, key, onStart } = {}) {
    const list = (Array.isArray(parts) ? parts : [parts]).map((part) => String(part ?? '').trim()).filter(Boolean);
    if (!list.length || !this.enabled()) return false;
    const now = this.now();
    if (key) this.queue = this.queue.filter((item) => item.key !== key);
    if (this.voiceOn) for (const part of list) this.cache.clip(part, this.profile(channel), { urgent: true });
    this.queue.push({ id: ++this.seq, channel, parts: list, caption: caption ?? list.join(' '), priority, maxWaitMs, loadUntil: now + loadMs, chime, key, onStart, at: now });
    if (this.queue.length > MAX_QUEUE) {
      const worst = [...this.queue].sort((a, b) => a.priority - b.priority || a.at - b.at)[0];
      this.queue = this.queue.filter((item) => item !== worst);
    }
    return true;
  }

  // Tạo sẵn giọng cho câu sắp dùng (ví dụ lời chào tên khách vừa xếp hàng), không đọc.
  prepare(channel, text) {
    if (this.voiceOn && text) this.cache.clip(text, this.profile(channel));
  }

  busy() {
    return this.now() < this.busyUntil || this.queue.length > 0;
  }

  idleMs() {
    return this.queue.length ? 0 : this.now() - this.busyUntil;
  }

  tick() {
    const now = this.now();
    if (now < this.busyUntil || !this.queue.length) return;
    this.queue = this.queue.filter((item) => now - item.at <= item.maxWaitMs);
    const order = [...this.queue].sort((a, b) => b.priority - a.priority || a.at - b.at);
    // Câu đang chờ tạo giọng giữ chỗ cho các câu sau cùng giọng, để chuỗi câu (an toàn -> xuất phát) không đảo thứ tự.
    const blocked = new Set();
    for (const item of order) {
      if (blocked.has(item.channel)) continue;
      const ids = this.voiceOn ? item.parts.map((part) => this.cache.ready(part, this.profile(item.channel))) : [];
      const ready = this.voiceOn && ids.every(Boolean);
      if (this.voiceOn && !ready && now < item.loadUntil) {
        blocked.add(item.channel);
        continue;
      }
      this.queue = this.queue.filter((other) => other !== item);
      this.play(item, ready ? ids : [], now);
      return;
    }
  }

  play(item, ids, now) {
    const keep = KEEP_BREAK_MS[item.channel] ?? 400;
    const speech = ids.length
      ? ids.reduce((sum, id, i) => sum + Math.max(200, this.cache.duration(id) - TRIM_MS - breaks(item.parts[i]) * (NATIVE_BREAK_MS - keep)), 0) + PART_GAP_MS * (ids.length - 1)
      : estimateMs(item.caption, item.channel);
    const startsAt = now + (item.chime ? CHIME_MS : 0);
    const endsAt = startsAt + speech;
    this.busyUntil = endsAt + LINE_GAP_MS;
    this.emit({ type: 'say', channel: item.channel, caption: item.caption, clips: ids, ms: speech, chime: item.chime, pause: keep, gap: PART_GAP_MS });
    item.onStart?.({ startsAt, endsAt });
  }

  // Chế độ an toàn: im ngay, bỏ hết câu đang chờ.
  stop() {
    this.queue = [];
    this.busyUntil = 0;
    this.emit({ type: 'say', stop: true });
  }
}
