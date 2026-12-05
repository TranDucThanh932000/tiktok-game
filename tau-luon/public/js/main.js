// Màn hình game Thrill Park: nhận sự kiện từ server (SSE), vẽ cảnh + quảng trường, phát âm thanh và giọng đọc.
import * as world from './world.js';
import * as people from './people.js';
import * as hud from './hud.js';
import * as audio from './audio.js';

const W = 1080;
const H = 1920;
const stage = document.getElementById('stage');
const canvas = document.getElementById('world');
const g = canvas.getContext('2d');

function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  stage.style.transform = `translate(${(innerWidth - W * scale) / 2}px, ${(innerHeight - H * scale) / 2}px) scale(${scale})`;
}
addEventListener('resize', fit);
fit();

let rides = [];
let theme = null;
let state = null;
let perCar = 4;
let started = false;

// ---------- Trạng thái từ server ----------
function boardKind(st) {
  if (st.phase === 'boarding') return st.finalCall ? 'final' : 'boarding';
  if (st.train.test && (st.phase === 'dispatch' || st.phase === 'ride')) return 'test';
  return st.phase === 'idle' ? 'boarding' : st.phase;
}

function applyState(st, initial = false) {
  state = st;
  const ride = rides[st.ride.index] ?? rides[0];
  if (ride && ride.id !== theme?.id) {
    theme = ride;
    world.setTheme(ride);
    people.setPlazaTheme(ride);
    hud.setAccent(ride.accent);
    hud.setRideName(ride.name, !initial);
    audio.setTheme(ride);
  }
  perCar = Math.max(2, Math.round(st.train.capacity / Math.max(1, st.train.cars)));
  world.setTrain({ cars: st.train.cars, seats: st.train.seats, test: st.train.test, perCar });
  people.syncLine({ standby: st.standby.head, vip: st.vip.head, gate: st.gate });
  people.setPlazaInfo({ minutes: st.wait, count: st.standby.count, open: st.phase === 'boarding' });
  hud.setRiders(st.train.seats.length, st.train.capacity);
  hud.setWait(st.wait, st.standby.count + st.vip.count);
  hud.setBoardMeta({ rideNo: st.rideNo });
  hud.setBoardState(boardKind(st));
  if (initial) {
    if (st.phase === 'ride') {
      world.startRide(st.phaseMs, st.elapsed);
      audio.rideSound.start();
    }
    if (st.phase === 'dispatch' || st.phase === 'ride') world.setBars(true);
  }
}

function init(msg) {
  rides = msg.rides;
  world.setStation(msg.station);
  hud.setBoardMeta({ park: msg.park, station: msg.station });
  audio.setVolumes(msg.audio);
  audio.setFallback(msg.tts?.browserFallback, msg.voices);
  showStatus(msg.status);
  applyState(msg.state, true);
}

function showStatus(status) {
  hud.setStatus(status && !status.connected ? status.text : '');
}

// ---------- Sự kiện ----------
function onTicket(msg) {
  hud.showTicket(msg);
  hud.showPassport({ passport: msg.passport, rides });
  audio.sfx.card();
  setTimeout(() => audio.sfx.stamp(), 600);
  people.attendantPose('scan', 900);
  setTimeout(() => people.attendantPose('point', 1200), 900);
  const id = msg.guest.id;
  world.hideSeat(id);
  const reveal = () => {
    if (!world.riding()) audio.sfx.seat();
    world.showSeat(id);
  };
  const fallback = setTimeout(reveal, 7000);
  setTimeout(() => audio.sfx.turnstile(), 800);
  people.walkToSeat(msg.guest, msg.lane, world.seatScreen(msg.seat.index), () => {
    clearTimeout(fallback);
    reveal();
  });
}

function onDispatch(msg) {
  if (msg.test) hud.banner({ tag: 'TEST RUN', big: 'SAFETY CHECK', sub: 'NO RIDERS ON BOARD' });
  setTimeout(() => {
    world.setBars(true);
    audio.sfx.lapBars(state?.train.cars ?? 4);
  }, 1800);
  people.attendantPose('point', 2000);
}

function onRide(msg) {
  world.startRide(msg.ms, 0);
  world.setBars(true);
  audio.sfx.dispatchBell();
  audio.rideSound.start();
  audio.quietMusic(true);
  people.attendantPose('wave', 2600);
  if (msg.royal?.length) {
    world.fireworks(6);
    for (let i = 0; i < 6; i++) audio.sfx.firework(i * 0.45);
  }
}

function onPhoto(msg) {
  world.finishRide();
  world.setBars(false);
  audio.rideSound.stop();
  audio.quietMusic(false);
  // Khách xuống tàu, đi ra lối bên trái.
  people.exitRiders(msg.riders.map((r) => ({ guest: r.guest, x: world.seatScreen(r.seat.index).x })));
  setTimeout(() => {
    audio.sfx.photo();
    hud.showPhoto({ theme, ride: msg.ride, rideNo: msg.rideNo, riders: msg.riders, top: msg.top, test: msg.test, cars: state?.train.cars ?? 2, perCar });
    if (msg.top.length) setTimeout(() => audio.sfx.applause(), 700);
  }, 900);
}

function onNext(msg) {
  hud.hidePhoto();
  const ride = rides[msg.ride.index];
  hud.banner({ tag: 'NEXT RIDE', big: ride?.name ?? msg.ride.name, sub: `${ride?.emoji ?? '🎢'} NEW STAMP TO COLLECT`, ms: 3800 });
  audio.sfx.whoosh();
  audio.sfx.flaps(16);
}

const vipText = (msg) => (msg.next ? 'VIP PASS · NEXT RIDE ✨' : msg.more ? 'VIP UPGRADE ✨' : 'VIP PASS ✨');

function onSay(msg) {
  const attendant = msg.channel === 'attendant';
  audio.speak(msg, {
    onBegin: () => {
      if (msg.stop) return;
      if (!attendant) {
        hud.showPA(msg.caption, msg.channel);
        if (msg.channel === 'pa') world.setPaTalk(true);
      }
    },
    onStart: () => {
      if (attendant) {
        hud.showBubble(msg.caption);
        people.attendantTalking(true);
      }
    },
    onEnd: () => {
      if (attendant || msg.stop) {
        hud.hideBubble();
        people.attendantTalking(false);
      }
      if (!attendant || msg.stop) {
        hud.hidePA();
        world.setPaTalk(false);
      }
    },
  });
}

function handle(msg) {
  switch (msg.type) {
    case 'snapshot':
      init(msg);
      break;
    case 'state':
      applyState(msg);
      break;
    case 'join':
      audio.sfx.join();
      break;
    case 'wave':
      if (people.wave(msg.id)) audio.sfx.wave();
      break;
    case 'cheer':
      people.cheer(msg.id, msg.count);
      audio.sfx.heart();
      if (world.riding()) audio.rideSound.cheer();
      break;
    case 'vip':
      hud.toast('vip', msg.guest, vipText(msg));
      audio.sfx.vip();
      break;
    case 'upgrade':
      hud.toast('vip', msg.guest, msg.seat.front ? 'FRONT ROW! 👑' : `SEAT UPGRADE · CAR ${msg.seat.car}`);
      audio.sfx.vip();
      break;
    case 'gate':
      people.attendantPose('wave', 900);
      break;
    case 'ticket':
      onTicket(msg);
      break;
    case 'capacity':
      hud.banner({ tag: 'LONGER TRAIN!', big: `${msg.cars} CARS`, sub: `${msg.capacity} SEATS · MORE RIDERS` });
      audio.sfx.capacity();
      break;
    case 'final-call':
      hud.banner({ tag: 'FINAL CALL', big: 'LAST CHANCE!', sub: 'COMMENT NOW TO RIDE', kind: 'final', ms: 3200 });
      break;
    case 'dispatch':
      onDispatch(msg);
      break;
    case 'ride':
      onRide(msg);
      break;
    case 'photo':
      onPhoto(msg);
      break;
    case 'next':
      onNext(msg);
      break;
    case 'boarding':
      hud.hidePhoto();
      break;
    case 'toast':
      if (msg.kind === 'follow') hud.toast('follow', msg.guest, '❤ THANKS FOR THE FOLLOW!');
      else if (msg.kind === 'share') hud.toast('share', msg.guest, 'SHARED THE PARK! 🙌');
      else if (msg.kind === 'full') hud.toast('full', null, 'THE LINE IS FULL · TRY THE NEXT TRAIN');
      break;
    case 'fireworks':
      world.fireworks(5);
      for (let i = 0; i < 5; i++) audio.sfx.firework(i * 0.45);
      break;
    case 'say':
      onSay(msg);
      break;
    case 'audio':
      audio.setVolumes(msg);
      break;
    case 'tts':
      audio.setFallback(msg.browserFallback, null);
      break;
    case 'status':
      showStatus(msg);
      break;
    case 'safe-mode':
      if (msg.on) audio.stopSpeech();
      break;
  }
}

function connect() {
  const source = new EventSource('/events');
  source.onmessage = (event) => {
    try {
      handle(JSON.parse(event.data));
    } catch (err) {
      console.error('Lỗi xử lý sự kiện', err);
    }
  };
}
connect();

// ---------- Âm thanh ----------
audio.onAudioState((ok) => {
  hud.soundHint(!ok, () => audio.unlock());
  if (ok && !started) {
    started = true;
    audio.startAmbience();
    audio.startMusic();
  }
});
audio.unlock();

// ---------- Vòng vẽ ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const info = world.update(dt, t);
  if (world.riding()) audio.rideSound.update(info);
  people.updatePeople(dt);
  world.draw(g, t);
  people.drawPeople(g, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
