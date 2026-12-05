// Âm thanh Thrill Park, tự tổng hợp bằng Web Audio (không cần file), trừ giọng đọc mp3 tạo bằng Microsoft Edge.
//  - Loa phát thanh (pa): chuông "ding dong ding", giọng lọc dải hẹp như loa nén, méo nhẹ, vọng nhiều lớp như loa phường
//    treo ở nhiều cột xa nhau, thêm hồi âm ngoài trời, tiếng ù/xì của ampli, tiếng tách lúc bật/tắt micro.
//  - Nhân viên quầy (attendant): nói trực tiếp ở gần, giọng sạch.
//  - Người điều khiển tàu (station): loa nhỏ ở sân ga, gần hơn loa phường, vọng ngắn.
// Thêm ?mute vào địa chỉ để tắt tiếng.
const muted = new URLSearchParams(location.search).has('mute');
const ctx = new AudioContext({ latencyHint: 'playback' });
const CHIME_S = 1.6; // khớp CHIME_MS ở server (src/announcer.js)

const out = new GainNode(ctx, { gain: muted ? 0 : 1 });
const limiter = new DynamicsCompressorNode(ctx, { threshold: -8, knee: 6, ratio: 10, attack: 0.003, release: 0.25 });
out.connect(limiter).connect(ctx.destination);
const bus = {
  music: new GainNode(ctx, { gain: 0.5 }),
  ambience: new GainNode(ctx, { gain: 0.6 }),
  sfx: new GainNode(ctx, { gain: 0.8 }),
  voice: new GainNode(ctx, { gain: 1 }),
};
// Nhạc nền và tiếng đám đông nhỏ lại khi có người nói.
const duck = new GainNode(ctx, { gain: 1 });
bus.music.connect(duck);
bus.ambience.connect(duck);
duck.connect(out);
bus.sfx.connect(out);
bus.voice.connect(out);

export const running = () => !muted && ctx.state === 'running';
export function unlock() {
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function onAudioState(fn) {
  ctx.addEventListener('statechange', () => fn(muted || ctx.state === 'running'));
  fn(muted || ctx.state === 'running');
}
addEventListener('pointerdown', unlock);

// ---------- Vật liệu dùng chung ----------
const noise = (() => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
})();
const brown = (() => {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return buffer;
})();

// Hồi âm tạo bằng nhiễu tắt dần: color < 1 làm đuôi tối hơn (không gian ngoài trời).
function impulse(seconds, decay, color) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      last += (Math.random() * 2 - 1 - last) * color;
      data[i] = last * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}
const OUTDOOR = impulse(2.8, 3.4, 0.5);
const NEAR = impulse(0.45, 4, 0.8);

function softClip(amount) {
  const curve = new Float32Array(2048);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

const chainOf = (...nodes) => nodes.reduce((a, b) => (a.connect(b), b));
const bp = (frequency, Q = 1) => new BiquadFilterNode(ctx, { type: 'bandpass', frequency, Q });
const lp = (frequency, Q = 0.7) => new BiquadFilterNode(ctx, { type: 'lowpass', frequency, Q });
const hp = (frequency, Q = 0.7) => new BiquadFilterNode(ctx, { type: 'highpass', frequency, Q });
const peak = (frequency, gain, Q = 1) => new BiquadFilterNode(ctx, { type: 'peaking', frequency, gain, Q });
const gainNode = (gain) => new GainNode(ctx, { gain });

// ---------- Ba "nguồn" giọng ----------
function makeLoudspeaker() {
  const input = gainNode(1);
  const wet = gainNode(1); // mức vọng của loa, chỉnh trong bảng điều khiển
  const post = gainNode(0.4);
  // Loa nén (loa phường): cắt trầm, cắt cao, cộng hưởng mũi ~900 Hz và miệng loa ~1,7 kHz, ampli hơi rè.
  // Cắt trầm thêm lần nữa sau tầng méo vì méo sinh lại âm trầm mà loa kèn thật không phát ra được.
  chainOf(input, hp(430, 0.9), hp(300, 0.6), peak(900, 3, 2), peak(1700, 8, 1.1), gainNode(2.3), new WaveShaperNode(ctx, { curve: softClip(6), oversample: '2x' }), hp(380, 0.7), lp(3600, 0.9), lp(4300), post);
  post.connect(gainNode(0.95)).connect(bus.voice);
  // Mỗi cột loa xa hơn: tới trễ hơn, nhỏ hơn, tối hơn, lệch trái/phải.
  for (const [delay, level, pan, cutoff] of [[0.17, 0.42, -0.55, 2800], [0.38, 0.3, 0.6, 2300], [0.66, 0.18, -0.3, 1800], [1.02, 0.09, 0.4, 1400]]) {
    chainOf(post, new DelayNode(ctx, { delayTime: delay, maxDelayTime: 2 }), lp(cutoff), hp(360), gainNode(level), new StereoPannerNode(ctx, { pan }), wet);
  }
  chainOf(post, new ConvolverNode(ctx, { buffer: OUTDOOR }), gainNode(0.3), wet);
  wet.connect(bus.voice);
  return { input, wet };
}

function makeAttendant() {
  const input = gainNode(1);
  const body = chainOf(input, hp(110), peak(3000, 2.5, 0.9), new DynamicsCompressorNode(ctx, { threshold: -20, ratio: 3, attack: 0.005, release: 0.15 }));
  body.connect(gainNode(1.2)).connect(bus.voice);
  chainOf(body, new ConvolverNode(ctx, { buffer: NEAR }), gainNode(0.08), bus.voice);
  return { input };
}

function makeStation() {
  const input = gainNode(1);
  const wet = gainNode(1);
  const body = chainOf(input, hp(280), lp(5200), peak(2200, 5, 1), gainNode(1.4), new WaveShaperNode(ctx, { curve: softClip(2) }), gainNode(0.72));
  body.connect(bus.voice);
  chainOf(body, new DelayNode(ctx, { delayTime: 0.11 }), lp(3000), gainNode(0.22), new StereoPannerNode(ctx, { pan: 0.35 }), wet);
  chainOf(body, new ConvolverNode(ctx, { buffer: OUTDOOR }), gainNode(0.12), wet);
  wet.connect(bus.voice);
  return { input, wet };
}

const voices = { pa: makeLoudspeaker(), attendant: makeAttendant(), station: makeStation() };

export function setVolumes(v = {}) {
  const set = (param, value) => Number.isFinite(value) && param.setTargetAtTime(value, ctx.currentTime, 0.08);
  set(bus.music.gain, v.music);
  set(bus.ambience.gain, v.ambience);
  set(bus.sfx.gain, v.sfx);
  set(bus.voice.gain, v.voice);
  set(voices.pa.wet.gain, v.loudspeaker);
  set(voices.station.wet.gain, v.loudspeaker);
}

// ---------- Nốt nhạc, tiếng gõ ----------
function env(param, at, peakValue, attack, release) {
  param.setValueAtTime(0.0001, at);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peakValue), at + attack);
  param.exponentialRampToValueAtTime(0.0001, at + attack + release);
}

function tone({ at = ctx.currentTime, freq, to, dur = 0.2, type = 'sine', level = 0.2, attack = 0.005, dest = bus.sfx, pan = 0 }) {
  const osc = new OscillatorNode(ctx, { type, frequency: freq });
  if (to) osc.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = gainNode(0);
  env(g.gain, at, level, attack, dur);
  chainOf(osc, g, pan ? new StereoPannerNode(ctx, { pan }) : gainNode(1), dest);
  osc.start(at);
  osc.stop(at + attack + dur + 0.05);
}

function hiss({ at = ctx.currentTime, dur = 0.2, freq = 2000, to, Q = 1, type = 'bandpass', level = 0.2, attack = 0.005, dest = bus.sfx, pan = 0, buffer = noise }) {
  const src = new AudioBufferSourceNode(ctx, { buffer });
  const filter = new BiquadFilterNode(ctx, { type, frequency: freq, Q });
  if (to) filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  const g = gainNode(0);
  env(g.gain, at, level, attack, dur);
  chainOf(src, filter, g, pan ? new StereoPannerNode(ctx, { pan }) : gainNode(1), dest);
  src.start(at, Math.random() * Math.max(0, buffer.duration - attack - dur - 0.1));
  src.stop(at + attack + dur + 0.05);
}

// Tiếng chuông kim loại: các họa âm lệch tần, họa âm cao tắt nhanh hơn.
function bell(at, freq, level, dest, decay = 1.6) {
  for (const [ratio, amp, d] of [[1, 1, 1], [2, 0.45, 0.7], [2.76, 0.22, 0.5], [4.2, 0.1, 0.35], [5.4, 0.05, 0.25]]) {
    tone({ at, freq: freq * ratio, dur: decay * d, level: level * amp, attack: 0.004, dest });
  }
}

const gates = new Map();
function gate(name, ms) {
  const now = performance.now();
  if (!running() || now - (gates.get(name) ?? -1e9) < ms) return false;
  gates.set(name, now);
  return true;
}

export const sfx = {
  join() {
    if (gate('join', 120)) tone({ freq: 520, to: 980, dur: 0.07, level: 0.12, type: 'triangle' });
  },
  wave() {
    if (gate('wave', 150)) tone({ freq: 700, to: 1300, dur: 0.09, level: 0.07, type: 'sine' });
  },
  heart() {
    if (gate('heart', 90)) tone({ freq: 1200 + Math.random() * 500, dur: 0.06, level: 0.04, type: 'triangle' });
  },
  vip() {
    if (!gate('vip', 300)) return;
    const at = ctx.currentTime;
    [1568, 1976, 2349, 3136].forEach((f, i) => bell(at + i * 0.07, f, 0.07, bus.sfx, 0.9));
    hiss({ at, dur: 0.8, freq: 7000, type: 'highpass', level: 0.05, attack: 0.05 });
  },
  turnstile() {
    if (!gate('turnstile', 300)) return;
    const at = ctx.currentTime;
    for (let i = 0; i < 3; i++) hiss({ at: at + i * 0.05, dur: 0.02, freq: 2600, Q: 4, level: 0.16 });
    tone({ at: at + 0.16, freq: 140, to: 90, dur: 0.08, level: 0.12 });
  },
  stamp() {
    if (!gate('stamp', 200)) return;
    const at = ctx.currentTime;
    tone({ at, freq: 110, to: 50, dur: 0.12, level: 0.35 });
    hiss({ at, dur: 0.06, freq: 3500, type: 'highpass', level: 0.12 });
  },
  card() {
    if (gate('card', 150)) hiss({ dur: 0.18, freq: 1800, to: 5000, Q: 0.8, level: 0.08, attack: 0.02 });
  },
  seat() {
    if (gate('seat', 120)) tone({ freq: 180, to: 110, dur: 0.07, level: 0.12, type: 'triangle' });
  },
  // Khóa ghế: mỗi toa một tiếng "cạch", cuối cùng xì hơi.
  lapBars(cars = 4) {
    if (!running()) return;
    const at = ctx.currentTime;
    for (let i = 0; i < cars; i++) {
      const t = at + i * 0.13 + Math.random() * 0.03;
      hiss({ at: t, dur: 0.04, freq: 900, Q: 2.5, level: 0.22 });
      tone({ at: t, freq: 190, to: 120, dur: 0.07, level: 0.14 });
    }
    hiss({ at: at + cars * 0.13 + 0.15, dur: 0.7, freq: 2600, to: 1400, Q: 0.7, level: 0.07, attack: 0.04 });
  },
  dispatchBell() {
    if (!running()) return;
    const at = ctx.currentTime;
    bell(at, 1568, 0.12, bus.sfx, 1.1);
    bell(at + 0.32, 1568, 0.12, bus.sfx, 1.1);
  },
  capacity() {
    if (!gate('capacity', 1000)) return;
    const at = ctx.currentTime;
    hiss({ at, dur: 0.12, freq: 700, Q: 3, level: 0.3 });
    tone({ at, freq: 220, dur: 0.4, level: 0.08, type: 'triangle' });
    tone({ at, freq: 333, dur: 0.35, level: 0.05, type: 'triangle' });
    [523, 659, 784, 1047].forEach((f, i) => tone({ at: at + 0.2 + i * 0.09, freq: f, dur: 0.3, level: 0.07, type: 'sawtooth' }));
  },
  photo() {
    if (!gate('photo', 1000)) return;
    const at = ctx.currentTime;
    hiss({ at, dur: 0.03, freq: 4000, type: 'highpass', level: 0.25 });
    hiss({ at: at + 0.07, dur: 0.05, freq: 2500, Q: 2, level: 0.2 });
  },
  flaps(count = 12) {
    if (!gate('flaps', 400)) return;
    const at = ctx.currentTime;
    for (let i = 0; i < count; i++) hiss({ at: at + i * 0.035 + Math.random() * 0.02, dur: 0.012, freq: 3200, Q: 3, level: 0.08, pan: Math.random() - 0.5 });
  },
  whoosh() {
    if (gate('whoosh', 500)) hiss({ dur: 0.6, freq: 400, to: 3000, Q: 0.8, level: 0.12, attack: 0.15 });
  },
  applause(seconds = 1.8) {
    if (!gate('applause', 2000)) return;
    const at = ctx.currentTime;
    for (let i = 0; i < seconds * 45; i++) hiss({ at: at + Math.random() * seconds, dur: 0.02, freq: 1200 + Math.random() * 2500, Q: 1.5, level: 0.05 * (1 - i / (seconds * 60)), pan: Math.random() * 1.6 - 0.8 });
  },
  firework(delay = 0) {
    if (!running()) return;
    const at = ctx.currentTime + delay;
    tone({ at, freq: 700, to: 2200, dur: 0.9, level: 0.03, attack: 0.05 });
    hiss({ at: at + 0.9, dur: 0.6, freq: 180, type: 'lowpass', level: 0.4, buffer: brown });
    for (let i = 0; i < 14; i++) hiss({ at: at + 1 + Math.random() * 0.8, dur: 0.015, freq: 5000, type: 'highpass', level: 0.06, pan: Math.random() * 2 - 1 });
  },
};

// ---------- Âm thanh lúc tàu chạy ----------
// Tiếng "ầm ầm" bánh xe và gió to theo tốc độ, tiếng "cạch cạch" xích kéo lên dốc, tiếng hét khi lao dốc / vòng nhào lộn.
function scream(at, { voices = 4, dur = 1.6, level = 1 } = {}) {
  for (let i = 0; i < voices; i++) {
    const t = at + Math.random() * 0.25;
    const f0 = 300 + Math.random() * 420;
    const osc = new OscillatorNode(ctx, { type: 'sawtooth', frequency: f0 * 0.85 });
    osc.frequency.linearRampToValueAtTime(f0 * 1.18, t + 0.25);
    osc.frequency.linearRampToValueAtTime(f0 * 0.92, t + dur);
    const vibrato = new OscillatorNode(ctx, { frequency: 5 + Math.random() * 3 });
    vibrato.connect(gainNode(f0 * 0.035)).connect(osc.frequency);
    const g = gainNode(0);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.045 * level, t + 0.08);
    g.gain.setValueAtTime(0.04 * level, t + dur * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const pan = new StereoPannerNode(ctx, { pan: Math.random() * 1.4 - 0.7 });
    g.connect(pan).connect(bus.sfx);
    // Ba formant của tiếng "aaa".
    for (const [f, q, amp] of [[820, 6, 1], [1250, 8, 0.6], [2700, 10, 0.28]]) chainOf(osc, bp(f * (0.9 + Math.random() * 0.2), q), gainNode(amp), g);
    osc.start(t);
    vibrato.start(t);
    osc.stop(t + dur + 0.05);
    vibrato.stop(t + dur + 0.05);
  }
  hiss({ at, dur: dur * 0.8, freq: 1600, Q: 0.8, level: 0.03 * level, attack: 0.08 });
}

function whoo(at, count = 3) {
  for (let i = 0; i < count; i++) {
    const t = at + Math.random() * 0.3;
    const f = 380 + Math.random() * 300;
    tone({ at: t, freq: f, to: f * 1.9, dur: 0.6, level: 0.04, type: 'triangle', attack: 0.06, pan: Math.random() - 0.5 });
  }
}

export const rideSound = {
  nodes: null,
  section: '',
  clackAt: 0,
  start() {
    if (!running() || this.nodes) return;
    const roarSrc = new AudioBufferSourceNode(ctx, { buffer: brown, loop: true });
    const roarFilter = lp(200, 0.8);
    const roar = gainNode(0);
    chainOf(roarSrc, roarFilter, roar, bus.sfx);
    const windSrc = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
    const windFilter = hp(900, 0.5);
    const wind = gainNode(0);
    chainOf(windSrc, windFilter, wind, bus.sfx);
    const hum = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 40 });
    const humGain = gainNode(0);
    chainOf(hum, lp(120), humGain, bus.sfx);
    roarSrc.start();
    windSrc.start();
    hum.start();
    this.nodes = { roarSrc, roarFilter, roar, windSrc, windFilter, wind, hum, humGain };
    this.section = '';
  },
  // speed: đơn vị/giây trên đường ray; section: station | lift | drop | loop | hills | brake | return.
  update({ speed, section }) {
    const n = this.nodes;
    if (!n) return;
    const now = ctx.currentTime;
    const s = Math.min(1, speed / 1100);
    n.roar.gain.setTargetAtTime(0.05 + s * 0.55, now, 0.08);
    n.roarFilter.frequency.setTargetAtTime(120 + s * 900, now, 0.08);
    n.wind.gain.setTargetAtTime(s * s * 0.16, now, 0.1);
    n.windFilter.frequency.setTargetAtTime(700 + s * 2200, now, 0.1);
    n.humGain.gain.setTargetAtTime(section === 'lift' ? 0.06 : 0.02 + s * 0.05, now, 0.1);
    n.hum.frequency.setTargetAtTime(section === 'lift' ? 48 : 35 + s * 40, now, 0.1);
    if (section === 'lift' && now >= this.clackAt) {
      this.clackAt = now + 0.115;
      hiss({ at: now, dur: 0.014, freq: 2100, Q: 3, level: 0.18 });
      tone({ at: now, freq: 150, to: 100, dur: 0.03, level: 0.06 });
    }
    if (section !== this.section) {
      if (section === 'drop' || section === 'loop') scream(now, { voices: 5, dur: section === 'loop' ? 2.2 : 1.8 });
      if (section === 'hills') whoo(now, 4);
      if (section === 'brake') hiss({ at: now, dur: 1.2, freq: 3200, to: 1100, Q: 0.6, level: 0.18, attack: 0.03 });
      this.section = section;
    }
  },
  // Thả tim lúc tàu chạy: thêm vài tiếng hét.
  cheer() {
    if (this.nodes && gate('ride-cheer', 700)) whoo(ctx.currentTime, 2);
  },
  stop() {
    const n = this.nodes;
    if (!n) return;
    const now = ctx.currentTime;
    for (const g of [n.roar, n.wind, n.humGain]) g.gain.setTargetAtTime(0, now, 0.3);
    for (const src of [n.roarSrc, n.windSrc, n.hum]) src.stop(now + 1.5);
    this.nodes = null;
  },
};

// ---------- Không khí công viên ----------
let ambience = null;
let night = false;
export function startAmbience() {
  if (ambience || !running()) return;
  // Tiếng đám đông rì rầm ở xa: nhiễu nâu qua hai dải tiếng người, to nhỏ chậm rãi.
  const crowd = new AudioBufferSourceNode(ctx, { buffer: brown, loop: true });
  const level = gainNode(0.5);
  for (const [freq, rate] of [[420, 0.07], [950, 0.11]]) {
    const band = gainNode(0.35);
    const lfo = new OscillatorNode(ctx, { frequency: rate });
    lfo.connect(gainNode(0.18)).connect(band.gain);
    lfo.start();
    chainOf(crowd, bp(freq, 0.8), band, level);
  }
  level.connect(bus.ambience);
  crowd.start();
  ambience = { crowd };
  // Thỉnh thoảng có tiếng chim hót (ban ngày) hoặc dế kêu (ban đêm).
  (function critters() {
    if (running()) {
      const at = ctx.currentTime;
      if (night) for (let i = 0; i < 6; i++) tone({ at: at + i * 0.09, freq: 4400, dur: 0.04, level: 0.012, dest: bus.ambience, pan: 0.5 });
      else for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone({ at: at + i * 0.12, freq: 3000 + Math.random() * 1500, to: 4200 + Math.random() * 1500, dur: 0.08, level: 0.015, dest: bus.ambience, pan: Math.random() * 2 - 1 });
    }
    setTimeout(critters, (night ? 1800 : 5000) + Math.random() * 6000);
  })();
}

// ---------- Nhạc nền: hộp nhạc nhịp valse, nghe như phát từ loa công viên ở xa ----------
const musicOut = gainNode(0.11);
chainOf(musicOut, hp(220), lp(3800), bus.music);
chainOf(musicOut, new ConvolverNode(ctx, { buffer: OUTDOOR }), gainNode(0.25), bus.music);
const MAJOR = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]];
const MINOR = [[9, 12, 16], [5, 9, 12], [0, 4, 7], [4, 8, 11], [9, 12, 16], [2, 5, 9], [4, 8, 11], [9, 12, 16]];
const music = { on: false, next: 0, step: 0, beat: 60 / 104 };
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

function musicNote(at, n, level, dur = 1.1) {
  tone({ at, freq: midi(n), dur, level, dest: musicOut, attack: 0.003 });
  tone({ at, freq: midi(n) * 3, dur: dur * 0.4, level: level * 0.18, dest: musicOut, attack: 0.002 });
}

export function startMusic() {
  if (music.on) return;
  music.on = true;
  music.next = ctx.currentTime + 0.3;
  setInterval(() => {
    if (!running()) {
      music.next = ctx.currentTime + 0.3;
      return;
    }
    while (music.next < ctx.currentTime + 0.4) {
      const bar = Math.floor(music.step / 3);
      const beat = music.step % 3;
      const chord = (night ? MINOR : MAJOR)[bar % 8];
      const root = 60;
      if (beat === 0) musicNote(music.next, root - 12 + chord[0], 0.5, 1.4);
      else musicNote(music.next, root + chord[1 + ((beat + bar) % 2)], 0.22, 0.6);
      // Giai điệu hộp nhạc: nốt trong hợp âm, lên xuống theo nhịp.
      const melody = root + 12 + chord[(bar + beat * 2) % 3] + (beat === 2 && bar % 2 ? 2 : 0);
      if (!(bar % 4 === 3 && beat === 2)) musicNote(music.next + (beat === 1 ? music.beat / 2 : 0), melody, 0.3, 0.9);
      music.next += music.beat;
      music.step++;
    }
  }, 120);
}

export function setTheme(theme) {
  night = Boolean(theme?.stars);
}

// Tàu chạy thì nhạc nhỏ đi.
export function quietMusic(on) {
  musicOut.gain.setTargetAtTime(on ? 0.04 : 0.11, ctx.currentTime, 0.5);
}

// ---------- Giọng đọc ----------
const clips = new Map(); // `${id}:${pause}` -> Promise<AudioBuffer | null>

// Cắt khoảng lặng hai đầu (chừa 30 ms) và rút các quãng nghỉ giữa câu xuống `pauseMs`.
function tidy(buffer, pauseMs) {
  const data = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  const limit = 0.006;
  let start = 0;
  let end = data.length - 1;
  while (start < end && Math.abs(data[start]) < limit) start++;
  while (end > start && Math.abs(data[end]) < limit) end--;
  const pad = Math.round(rate * 0.03);
  start = Math.max(0, start - pad);
  end = Math.min(data.length, end + pad);
  if (end - start < rate * 0.05) return buffer;
  const keep = Math.round((rate * pauseMs) / 1000);
  const step = Math.round(rate * 0.01);
  const parts = [];
  let from = start;
  let quiet = -1;
  for (let i = start; i < end; i += step) {
    let loud = false;
    for (let j = i; j < Math.min(end, i + step); j++) {
      if (Math.abs(data[j]) >= limit) {
        loud = true;
        break;
      }
    }
    if (!loud) {
      if (quiet < 0) quiet = i;
    } else {
      if (quiet >= 0 && i - quiet > keep) {
        parts.push([from, quiet + (keep >> 1)]);
        from = i - (keep >> 1);
      }
      quiet = -1;
    }
  }
  parts.push([from, end]);
  const length = parts.reduce((sum, [a, b]) => sum + (b - a), 0);
  const result = ctx.createBuffer(1, length, rate);
  const target = result.getChannelData(0);
  let at = 0;
  const fade = Math.round(rate * 0.004);
  for (const [a, b] of parts) {
    target.set(data.subarray(a, b), at);
    for (let k = 0; k < fade && k < b - a; k++) {
      target[at + k] *= k / fade;
      target[at + b - a - 1 - k] *= k / fade;
    }
    at += b - a;
  }
  return result;
}

function loadClip(id, pauseMs) {
  const key = `${id}:${pauseMs}`;
  if (!clips.has(key)) {
    clips.set(
      key,
      fetch(`/tts/${id}`)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(res.status))))
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => tidy(buffer, pauseMs))
        .catch(() => {
          clips.delete(key);
          return null;
        }),
    );
    if (clips.size > 400) clips.delete(clips.keys().next().value);
  }
  return clips.get(key);
}

// Mở micro loa phát thanh: tiếng "tách", ù 50 Hz và xì nhẹ của ampli suốt lúc đọc, thỉnh thoảng hú rít một chút.
function openMic(at, until) {
  const input = voices.pa.input;
  hiss({ at, dur: 0.012, freq: 1500, Q: 0.7, level: 0.5, dest: input });
  const hum = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 50 });
  const humGain = gainNode(0);
  humGain.gain.setValueAtTime(0.0001, at);
  humGain.gain.exponentialRampToValueAtTime(0.03, at + 0.08);
  humGain.gain.setValueAtTime(0.03, until);
  humGain.gain.exponentialRampToValueAtTime(0.0001, until + 0.2);
  chainOf(hum, lp(500), humGain, input);
  hum.start(at);
  hum.stop(until + 0.3);
  const air = new AudioBufferSourceNode(ctx, { buffer: noise, loop: true });
  const airGain = gainNode(0);
  airGain.gain.setValueAtTime(0.0001, at);
  airGain.gain.exponentialRampToValueAtTime(0.02, at + 0.1);
  airGain.gain.setValueAtTime(0.02, until);
  airGain.gain.exponentialRampToValueAtTime(0.0001, until + 0.2);
  chainOf(air, bp(2600, 0.7), airGain, input);
  air.start(at);
  air.stop(until + 0.3);
  hiss({ at: until + 0.15, dur: 0.012, freq: 1200, Q: 0.7, level: 0.4, dest: input });
  if (Math.random() < 0.15) tone({ at: at + 0.05, freq: 2850 + Math.random() * 300, dur: 0.45, level: 0.025, attack: 0.25, dest: input });
}

// Chuông "ding dong ding" đi qua chính loa phát thanh nên cũng vọng như giọng.
function chime(at) {
  [523.25, 659.25, 783.99].forEach((f, i) => bell(at + 0.12 + i * 0.4, f, 0.5, voices.pa.input, 1.8));
}

let speechRun = 0;
let line = Promise.resolve();
const playing = new Set();
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

export function stopSpeech() {
  speechRun++;
  for (const src of playing) {
    try {
      src.stop();
    } catch {
      // Đã dừng.
    }
  }
  playing.clear();
  duck.gain.setTargetAtTime(1, ctx.currentTime, 0.2);
  window.speechSynthesis?.cancel();
}

let fallback = { on: false, voices: {} };
export function setFallback(on, voiceNames) {
  fallback = { on: Boolean(on) && 'speechSynthesis' in window, voices: voiceNames ?? fallback.voices };
}

// Giọng dự phòng khi server chưa có file mp3: giọng Microsoft có sẵn trong Edge, không có hiệu ứng loa.
function browserVoice(channel) {
  const list = speechSynthesis.getVoices().filter((v) => /^en[-_]/i.test(v.lang));
  const wanted = String(fallback.voices[channel] ?? '').replace(/^en-\w+-/, '').replace(/Neural$/, '');
  return list.find((v) => wanted && v.name.includes(wanted) && /Natural/.test(v.name)) ?? list.find((v) => wanted && v.name.includes(wanted)) ?? list.find((v) => /Natural/.test(v.name) && /en-US/i.test(v.lang)) ?? list[0];
}

function speakBrowser(msg) {
  return new Promise((resolve) => {
    const utter = new SpeechSynthesisUtterance(msg.caption);
    const voice = browserVoice(msg.channel);
    if (voice) utter.voice = voice;
    utter.lang = voice?.lang ?? 'en-US';
    utter.rate = msg.channel === 'pa' ? 0.95 : 1.02;
    utter.onend = utter.onerror = () => resolve();
    speechSynthesis.speak(utter);
    setTimeout(resolve, msg.ms + 2500);
  });
}

// msg: { channel, caption, clips, ms, chime, pause, gap }. Các câu phát lần lượt, câu trễ quá 9 giây thì bỏ.
// onBegin: lúc bắt đầu (cả chuông), onStart: lúc giọng cất lên, onEnd: lúc nói xong.
export function speak(msg, { onBegin = () => {}, onStart = () => {}, onEnd = () => {} } = {}) {
  if (msg.stop) {
    stopSpeech();
    line = Promise.resolve();
    onEnd();
    return;
  }
  const receivedAt = performance.now();
  const loads = (msg.clips ?? []).map((id) => loadClip(id, msg.pause ?? 400));
  const run = speechRun;
  line = line.then(() => (run === speechRun ? playLine(msg, loads, receivedAt, { onBegin, onStart, onEnd }) : null)).catch(() => onEnd());
}

async function playLine(msg, loads, receivedAt, { onBegin, onStart, onEnd }) {
  if (performance.now() - receivedAt > 9000) return;
  const run = speechRun;
  const began = performance.now();
  onBegin();
  const leadMs = msg.chime ? CHIME_S * 1000 : 0;
  const audible = running();
  const t0 = ctx.currentTime + 0.05;
  if (audible && msg.chime) chime(t0);
  const buffers = (await Promise.all(loads)).filter(Boolean);
  if (run !== speechRun) return;
  if (audible && buffers.length && buffers.length === loads.length) {
    const target = voices[msg.channel] ?? voices.attendant;
    let at = Math.max(ctx.currentTime + 0.03, t0 + leadMs / 1000);
    const begin = at;
    for (const buffer of buffers) {
      const src = new AudioBufferSourceNode(ctx, { buffer });
      src.connect(target.input);
      playing.add(src);
      src.onended = () => playing.delete(src);
      src.start(at);
      at += buffer.duration + (msg.gap ?? 90) / 1000;
    }
    const end = at;
    if (msg.channel === 'pa') openMic(t0, end + 0.2);
    duck.gain.setTargetAtTime(0.35, begin - 0.1, 0.15);
    duck.gain.setTargetAtTime(1, end + 0.3, 0.4);
    await wait((begin - ctx.currentTime) * 1000);
    if (run !== speechRun) return;
    onStart();
    await wait((end - ctx.currentTime) * 1000);
    onEnd();
    return;
  }
  // Không có file giọng (hoặc đang tắt tiếng): vẫn hiện chữ đúng nhịp, có thể đọc bằng giọng của Edge.
  await wait(leadMs - (performance.now() - began));
  if (run !== speechRun) return;
  onStart();
  if (audible && fallback.on) await speakBrowser(msg);
  else await wait(msg.ms);
  onEnd();
}
