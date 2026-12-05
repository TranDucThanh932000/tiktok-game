// Âm thanh tạo bằng Web Audio, không cần file mp3. Trình duyệt chỉ cho phát sau khi người dùng bấm/gõ,
// nên chỉ gọi các hàm này từ thao tác của người dùng (bấm nút bói).

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !window.AudioContext) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(c: AudioContext, at: number, freq: number, endFreq: number, peak: number, length: number, type: OscillatorType) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(endFreq, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// "Thình thịch": hai nhịp trầm sát nhau.
export function playHeartbeat() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.01;
  tone(c, t, 95, 45, 0.9, 0.16, 'sine');
  tone(c, t + 0.17, 80, 40, 0.6, 0.16, 'sine');
}

// Tiếng "ting" khi có kết quả; điểm cao thì thêm nốt cao cho vui tai.
export function playReveal(percent: number) {
  const c = audio();
  if (!c) return;
  const notes = percent >= 60 ? [523.25, 659.25, 783.99, 1046.5] : percent >= 30 ? [523.25, 659.25, 783.99] : [392, 349.23];
  const t = c.currentTime + 0.02;
  notes.forEach((freq, i) => tone(c, t + i * 0.1, freq, freq, 0.18, 0.5, 'triangle'));
}

// Tiếng pháo hoa: vài tiếng nổ lách tách cao dần.
export function playFireworks() {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + 0.05;
  [0, 0.35, 0.6, 0.95, 1.2].forEach((delay, i) => {
    tone(c, t + delay, 700 + i * 180, 120, 0.12, 0.35, 'sawtooth');
    tone(c, t + delay + 0.05, 1500 + i * 200, 900, 0.06, 0.25, 'square');
  });
}
