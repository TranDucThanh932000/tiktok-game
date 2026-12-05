// Hàng chờ in avatar: quà từ `minCoins` xu trở lên thì tạo một lệnh in.
// Trang máy in (printer.html) "nhận" lệnh trước khi in, nên mở hai trang cũng không in trùng.
const STUCK_MS = 2 * 60_000; // nhận rồi mà quá lâu không báo xong (đóng trang giữa chừng) thì trả lại hàng chờ
const MAX_ATTEMPTS = 3;
const KEEP_DONE = 30;

export class PrintQueue {
  constructor({ minCoins = 20, cooldownMs = 10_000, now = Date.now } = {}) {
    this.minCoins = minCoins;
    this.cooldownMs = cooldownMs;
    this.now = now;
    this.jobs = [];
    this.lastByUser = new Map();
    this.seq = 0;
  }

  // Trả về lệnh in mới, hoặc null nếu quà dưới mức / người này vừa được in (combo).
  consider({ userId, name, username = '', avatar = '', giftName = '', coins = 0 }) {
    if (!(coins >= this.minCoins)) return null;
    const at = this.now();
    if (userId) {
      const last = this.lastByUser.get(userId);
      if (last != null && at - last < this.cooldownMs) return null;
      this.lastByUser.set(userId, at);
      if (this.lastByUser.size > 5000) this.lastByUser.delete(this.lastByUser.keys().next().value);
    }
    const job = {
      id: `${at.toString(36)}-${(++this.seq).toString(36)}`,
      name: String(name || 'Ẩn danh').slice(0, 40),
      username: String(username).slice(0, 40),
      avatar: /^https:\/\//.test(avatar) ? avatar : '',
      giftName: String(giftName).slice(0, 40),
      coins,
      at,
      state: 'pending',
      attempts: 0,
      error: '',
    };
    this.jobs.push(job);
    return job;
  }

  get(id) {
    return this.jobs.find((j) => j.id === id) ?? null;
  }

  claim(id) {
    this.#unstick();
    const job = this.get(id);
    if (!job || job.state !== 'pending') return null;
    job.state = 'printing';
    job.claimedAt = this.now();
    return job;
  }

  finish(id, ok, error = '') {
    const job = this.get(id);
    if (!job || job.state !== 'printing') return null;
    job.attempts += 1;
    job.error = ok ? '' : String(error).slice(0, 200);
    job.state = ok ? 'done' : job.attempts >= MAX_ATTEMPTS ? 'failed' : 'pending';
    job.finishedAt = this.now();
    this.#trim();
    return job;
  }

  retry(id) {
    const job = this.get(id);
    if (!job || job.state === 'printing') return null;
    Object.assign(job, { state: 'pending', attempts: 0, error: '' });
    return job;
  }

  list() {
    this.#unstick();
    return this.jobs;
  }

  #unstick() {
    const at = this.now();
    for (const job of this.jobs) {
      if (job.state === 'printing' && at - job.claimedAt > STUCK_MS) Object.assign(job, { state: 'pending', error: 'Trang máy in không báo kết quả' });
    }
  }

  #trim() {
    const done = this.jobs.filter((j) => j.state === 'done');
    if (done.length > KEEP_DONE) {
      const drop = new Set(done.slice(0, done.length - KEEP_DONE));
      this.jobs = this.jobs.filter((j) => !drop.has(j));
    }
  }

  toJSON() {
    return { seq: this.seq, jobs: this.jobs };
  }

  restore(data) {
    this.seq = Number(data?.seq) || 0;
    this.jobs = (Array.isArray(data?.jobs) ? data.jobs : []).map((j) => (j.state === 'printing' ? { ...j, state: 'pending' } : j));
  }
}
