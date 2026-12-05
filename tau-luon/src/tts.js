// Giọng tiếng Anh miễn phí của Microsoft Edge (edge-tts). Một tiến trình Python chạy nền nhận việc qua stdin,
// mỗi câu tạo một lần rồi lưu data/tts/<id>.mp3: lần bật server sau dùng lại ngay, không gọi mạng nữa.
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { mp3Seconds } from '../../shared/mp3.mjs';

export function createEdgeWorker({ python = 'python', script, log = console.log, timeoutMs = 45_000 }) {
  let child = null;
  let state = 'idle'; // idle | starting | ready | failed
  let version = '';
  let error = '';
  let failures = 0;
  let restartAt = 0;
  let seq = 0;
  let stderr = [];
  const jobs = new Map();
  const queued = [];

  function failAll(message) {
    for (const [id, job] of jobs) {
      clearTimeout(job.timer);
      job.reject(new Error(message));
      jobs.delete(id);
    }
    queued.length = 0;
  }

  function start() {
    if (child || state === 'failed' || Date.now() < restartAt) return;
    state = 'starting';
    stderr = [];
    try {
      child = spawn(python, ['-u', script], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
        env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' },
      });
    } catch (err) {
      state = 'failed';
      error = `Không chạy được ${python}: ${err.message}`;
      return;
    }
    const proc = child;
    proc.on('error', (err) => {
      state = 'failed';
      error = err.code === 'ENOENT' ? `Không tìm thấy "${python}". Cài Python rồi chạy: ${python} -m pip install edge-tts` : err.message;
      log(`[Giọng] ${error}`);
      failAll(error);
      child = null;
    });
    proc.on('exit', (code) => {
      if (child === proc) child = null;
      if (state === 'failed') return failAll(error);
      failures++;
      restartAt = Date.now() + Math.min(60_000, 2000 * failures);
      state = 'idle';
      const detail = stderr.slice(-3).join(' | ');
      log(`[Giọng] Tiến trình edge-tts dừng (mã ${code})${detail ? `: ${detail}` : ''}. Sẽ chạy lại.`);
      failAll('edge-tts vừa dừng');
    });
    proc.stdin.on('error', () => {});
    readline.createInterface({ input: proc.stderr }).on('line', (line) => {
      stderr.push(line.trim());
      if (stderr.length > 20) stderr.shift();
    });
    readline.createInterface({ input: proc.stdout }).on('line', (line) => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      if (msg.fatal) {
        state = 'failed';
        error = `Python chưa có edge-tts. Chạy: ${python} -m pip install edge-tts`;
        log(`[Giọng] ${error}`);
        return;
      }
      if (msg.ready) {
        state = 'ready';
        version = String(msg.version ?? '');
        failures = 0;
        for (const text of queued.splice(0)) proc.stdin.write(text);
        return;
      }
      const job = jobs.get(String(msg.id));
      if (!job) return;
      jobs.delete(String(msg.id));
      clearTimeout(job.timer);
      if (msg.ok) job.resolve();
      else job.reject(new Error(msg.error || 'edge-tts lỗi'));
    });
  }

  function synth({ text, voice, rate, pitch, out }) {
    start();
    if (state === 'failed') return Promise.reject(new Error(error));
    const id = String(++seq);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        jobs.delete(id);
        reject(new Error(`edge-tts quá ${timeoutMs / 1000} giây`));
      }, timeoutMs);
      jobs.set(id, { resolve, reject, timer });
      const line = `${JSON.stringify({ id, text, voice, rate, pitch, out })}\n`;
      if (state === 'ready' && child) child.stdin.write(line);
      else {
        queued.push(line);
        // Đang chờ chạy lại sau lỗi: hẹn giờ khởi động để việc trong hàng không bị treo tới lúc hết giờ.
        if (!child) setTimeout(start, Math.max(0, restartAt - Date.now()) + 20);
      }
    });
  }

  return {
    synth,
    start,
    info: () => ({ state, version, error }),
    stop() {
      child?.stdin.end();
      child?.kill();
      child = null;
    },
  };
}

// Kho câu đã đọc. profile = { voice, rate, pitch }; cùng câu + cùng giọng thì cùng một file.
export function createClipCache({ dir, synth, enabled = true, onError = () => {}, concurrency = 3 }) {
  const mem = new Map(); // id -> Buffer
  const known = new Map(); // khóa (giọng + câu) -> id đã có file
  const pending = new Map(); // khóa -> Promise<id | null>
  const lengths = new Map(); // id -> ms
  if (enabled) mkdirSync(dir, { recursive: true });

  const clean = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
  const keyOf = (text, p) => `${p.voice}|${p.rate ?? ''}|${p.pitch ?? ''}|${text}`;
  const idOf = (key) => createHash('sha1').update(key).digest('hex').slice(0, 16);
  const file = (id) => path.join(dir, `${id}.mp3`);

  function remember(map, key, value, limit) {
    map.delete(key);
    map.set(key, value);
    if (map.size > limit) map.delete(map.keys().next().value);
  }

  function audio(id) {
    if (!/^[0-9a-f]{16}$/.test(String(id))) return null;
    let buf = mem.get(id);
    if (!buf) {
      try {
        buf = readFileSync(file(id));
      } catch {
        return null;
      }
      if (buf.length < 512) return null;
      remember(mem, id, buf, 300);
    }
    return buf;
  }

  function ready(text, profile) {
    const t = clean(text);
    if (!t || !enabled) return null;
    const key = keyOf(t, profile);
    if (known.has(key)) return known.get(key);
    const id = idOf(key);
    try {
      if (statSync(file(id)).size < 512) return null;
    } catch {
      return null;
    }
    remember(known, key, id, 20_000);
    return id;
  }

  let active = 0;
  const waiting = [];
  function slot(task, urgent) {
    return new Promise((resolve, reject) => {
      const run = () => {
        active++;
        task()
          .then(resolve, reject)
          .finally(() => {
            active--;
            waiting.shift()?.();
          });
      };
      if (active < concurrency) run();
      else if (urgent) waiting.unshift(run);
      else waiting.push(run);
    });
  }

  // Promise<id | null>. Câu đang tạo dở thì dùng chung một việc. urgent: chen lên đầu hàng (câu sắp đọc).
  function clip(text, profile, { urgent = false } = {}) {
    const t = clean(text);
    if (!t || !enabled) return Promise.resolve(null);
    const have = ready(t, profile);
    if (have) return Promise.resolve(have);
    const key = keyOf(t, profile);
    if (pending.has(key)) return pending.get(key);
    const id = idOf(key);
    const job = slot(async () => {
      await synth({ text: t, voice: profile.voice, rate: profile.rate, pitch: profile.pitch, out: file(id) });
      if (!audio(id)) throw new Error('file mp3 rỗng');
      remember(known, key, id, 20_000);
      return id;
    }, urgent)
      .catch((err) => {
        onError(err, t);
        return null;
      })
      .finally(() => pending.delete(key));
    pending.set(key, job);
    return job;
  }

  function duration(id) {
    if (!lengths.has(id)) {
      const buf = audio(id);
      if (!buf) return 0;
      remember(lengths, id, Math.round(mp3Seconds(buf) * 1000), 20_000);
    }
    return lengths.get(id);
  }

  return { enabled, clip, ready, audio, duration, busy: () => active + waiting.length };
}
