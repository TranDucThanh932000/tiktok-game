// Thrill Park: hàng chờ thường, làn VIP, quầy soát vé, đoàn tàu và vòng lặp mỗi chuyến
//   boarding (soát vé, khách lên tàu) -> dispatch (khóa ghế, đếm ngược) -> ride (tàu chạy) -> photo (ảnh chuyến đi)
//   -> next (đổi sang tàu lượn kế) -> boarding ...
// Vào phòng live (hoặc comment) là xếp hàng thường. Tặng quà bất kỳ là vào làn VIP: được soát vé trước và ngồi gần
// đầu tàu hơn (nhiều xu hơn ngồi trước).
import { RIDES, rideAt, rideTitle } from './rides.js';
import { LINES, fill } from './lines.js';
import { readableName } from './spoken.js';

const SECOND = 1000;
const WALK_MS = 1300; // khách đi từ đầu hàng tới quầy
const VIP_WALK_MS = 1700; // khách VIP đi hết thảm vàng
const FULL_BEAT_MS = 1500; // tàu đủ khách: chờ người cuối ngồi xuống rồi mới khóa ghế
const GROW_GAP_MS = 8000; // hai lần nối thêm toa cách nhau ít nhất
const HEAD = 40; // số người đầu hàng gửi cho trang game vẽ
const MAX_GUESTS = 30_000;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const int = (value) => Math.max(0, Math.trunc(Number(value) || 0));
const titleCase = (text) => String(text).toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
const silentVoice = { say: () => false, prepare() {}, busy: () => false, idleMs: () => Infinity };

export class Park {
  constructor(config, { emit = () => {}, voice = silentVoice, now = Date.now, random = Math.random } = {}) {
    Object.assign(this, { config, emit, voice, now, random });
    const t = config.timing;
    this.ms = {
      serve: t.serveSeconds * SECOND,
      boardingMax: t.boardingMaxSeconds * SECOND,
      emptyLine: t.emptyLineSeconds * SECOND,
      finalCall: t.finalCallSeconds * SECOND,
      testRun: t.testRunSeconds * SECOND,
      dispatch: t.dispatchSeconds * SECOND,
      ride: t.rideSeconds * SECOND,
      photo: t.photoSeconds * SECOND,
      next: t.nextSeconds * SECOND,
    };
    this.perCar = config.train.seatsPerCar;
    this.minCars = config.train.minCars;
    this.maxCars = config.train.maxCars;
    this.tiers = [...config.vip].sort((a, b) => a.coins - b.coins);
    this.parkName = titleCase(config.parkName);
    this.guests = new Map();
    this.standby = [];
    this.vipLane = [];
    this.at = new Map(); // id -> 'standby' | 'vip' | 'gate' | 'train'
    this.pending = new Map(); // id -> xu chưa dùng, đổi thành thứ tự ghế khi lên tàu
    this.rejoin = new Set(); // khách đang ngồi tàu mà tặng quà: chuyến sau vào thẳng làn VIP
    this.cooldowns = new Map();
    this.rideIndex = 0;
    this.rideNo = 1;
    this.train = { cars: this.minCars, riders: [], test: false };
    this.gate = null;
    this.phase = 'idle';
    this.phaseAt = 0;
    this.phaseUntil = 0;
    this.finalCallAt = 0;
    this.fullAt = 0;
    this.lastBoardAt = 0;
    this.lastGrowAt = 0;
    this.nextServeAt = 0;
    this.nextIdleAt = 0;
    this.nextPruneAt = 0;
    this.lastIdle = -1;
    this.lastThanks = -Infinity;
    this.dirty = false;
    this.saveDirty = false;
  }

  get ride() {
    return rideAt(this.rideIndex);
  }

  get capacity() {
    return this.train.cars * this.perCar;
  }

  start() {
    this.nextIdleAt = this.now() + 25 * SECOND;
    this.enterBoarding();
  }

  // ---------- Người xem ----------
  guest(who) {
    const id = String(who.id);
    let g = this.guests.get(id);
    if (!g) {
      g = { id, name: '', avatar: '', stamps: new Set(), rides: 0, seenAt: 0, greet: null };
      this.guests.set(id, g);
    }
    const name = String(who.name ?? '').trim();
    if (name) g.name = name;
    else if (!g.name) g.name = 'Guest';
    if (who.avatar) g.avatar = who.avatar;
    g.seenAt = this.now();
    return g;
  }

  coinsOf(id) {
    const rider = this.train.riders.find((r) => r.id === id);
    return (rider?.coins ?? 0) + (this.pending.get(id) ?? 0);
  }

  // Quà bất kỳ là VIP: có xu là ít nhất mức đầu tiên, nhiều xu thì lên mức cao hơn.
  tierFor(coins) {
    if (!(coins > 0)) return null;
    let tier = this.tiers[0];
    for (const t of this.tiers) if (coins >= t.coins) tier = t;
    return tier;
  }

  view(g, coins = this.coinsOf(g.id)) {
    const tier = this.tierFor(coins);
    return { id: g.id, name: g.name, avatar: g.avatar, stamps: g.stamps.size, tier: tier?.label ?? null, hat: tier?.hat ?? null, cape: Boolean(tier?.cape) };
  }

  rideView() {
    const ride = this.ride;
    return { index: ((this.rideIndex % RIDES.length) + RIDES.length) % RIDES.length, id: ride.id, name: ride.name };
  }

  matches(list, text) {
    return (list ?? []).some((word) => {
      const w = String(word).trim().toLowerCase();
      return w && (text === w || text.startsWith(`${w} `));
    });
  }

  cooled(key, ms) {
    const now = this.now();
    if (now - (this.cooldowns.get(key) ?? -Infinity) < ms) return false;
    this.cooldowns.delete(key);
    this.cooldowns.set(key, now);
    if (this.cooldowns.size > 20_000) this.cooldowns.delete(this.cooldowns.keys().next().value);
    return true;
  }

  comment(who, text) {
    if (!who?.id) return 'skip';
    const g = this.guest(who);
    const msg = String(text ?? '').trim().toLowerCase();
    if (this.matches(this.config.leaveWords, msg)) return this.leave(g);
    if (this.config.joinWords?.length && !this.matches(this.config.joinWords, msg)) {
      if (this.at.has(g.id)) this.emit({ type: 'wave', id: g.id });
      return 'ignored';
    }
    return this.join(g);
  }

  // Người xem vào phòng live: tự đứng vào hàng thường. Không vẫy tay, không báo "hàng đầy" để khỏi ồn khi phòng đông.
  enter(who) {
    if (!who?.id) return 'skip';
    return this.join(this.guest(who), { quiet: true });
  }

  join(g, { quiet = false } = {}) {
    if (this.at.has(g.id)) {
      if (!quiet) this.emit({ type: 'wave', id: g.id });
      return 'already';
    }
    if (this.standby.length + this.vipLane.length >= this.config.maxQueue) {
      if (!quiet && this.cooled('full', 30 * SECOND)) {
        this.emit({ type: 'toast', kind: 'full' });
        this.say('lineFull', {}, { priority: 1 });
      }
      return 'full';
    }
    this.standby.push(g.id);
    this.at.set(g.id, 'standby');
    this.prepareGreeting(g, false);
    this.emit({ type: 'join', guest: this.view(g) });
    this.changed();
    return 'joined';
  }

  leave(g) {
    const where = this.at.get(g.id);
    if (where !== 'standby' && where !== 'vip') return where ? 'busy' : 'not-in-line';
    this.standby = this.standby.filter((id) => id !== g.id);
    this.vipLane = this.vipLane.filter((id) => id !== g.id);
    this.at.delete(g.id);
    this.emit({ type: 'leave', id: g.id });
    this.changed();
    return 'left';
  }

  like(who, count) {
    const n = clamp(Math.trunc(Number(count) || 1), 1, 50);
    const id = who?.id ? this.guest(who).id : null;
    if (id && !this.cooled(`like:${id}`, 400)) return 'cheer';
    this.emit({ type: 'cheer', id, count: n });
    return 'cheer';
  }

  gift(who, coins, count = 1) {
    if (!who?.id) return 'skip';
    // Quà nào cũng tính ít nhất 1 xu, kể cả khi TikTok không gửi kèm giá quà.
    const add = Math.max(1, int(coins)) * Math.max(1, int(count));
    const g = this.guest(who);
    const before = this.tierFor(this.coinsOf(g.id));
    const where = this.at.get(g.id);
    const rider = where === 'train' ? this.train.riders.find((r) => r.id === g.id) : null;
    const seated = rider && this.phase === 'boarding';
    if (seated) rider.coins += add;
    else this.pending.set(g.id, (this.pending.get(g.id) ?? 0) + add);
    const tier = this.tierFor(this.coinsOf(g.id));
    let result;
    if (seated) {
      const seat = this.seatOf(g.id);
      this.emit({ type: 'upgrade', guest: this.view(g), seat });
      const name = readableName(g.name);
      this.voice.say('attendant', [name ? fill(this.pick('upgrade'), { name }) : this.pick('upgradeAnon')], { priority: 1, maxWaitMs: 5 * SECOND });
      result = 'upgrade';
    } else if (rider) {
      // Đang ngồi trên tàu sắp chạy / đang chạy: chuyến sau vào thẳng làn VIP với số xu này.
      this.rejoin.add(g.id);
      this.emit({ type: 'vip', guest: this.view(g), next: true });
      result = 'next-ride';
    } else if (where === 'vip' || where === 'gate') {
      this.emit({ type: 'vip', guest: this.view(g), more: true });
      result = 'vip';
    } else {
      if (where === 'standby') this.standby = this.standby.filter((id) => id !== g.id);
      this.vipLane.push(g.id);
      this.at.set(g.id, 'vip');
      this.prepareGreeting(g, true);
      this.emit({ type: 'vip', guest: this.view(g), from: where ?? 'outside' });
      result = 'vip';
    }
    if (tier.fireworks && !before?.fireworks) {
      const name = readableName(g.name);
      this.say(name ? 'royal' : 'royalAnon', { name }, { priority: 2, maxWaitMs: 12 * SECOND });
      this.emit({ type: 'fireworks', id: g.id });
    }
    this.changed();
    return result;
  }

  social(who, kind) {
    if (kind !== 'follow' && kind !== 'share') return 'skip';
    const g = who?.id ? this.guest(who) : null;
    if (g && !this.cooled(`${kind}:${g.id}`, 3600 * SECOND)) return 'repeat';
    this.emit({ type: 'toast', kind, guest: g && this.view(g) });
    const now = this.now();
    if (now - this.lastThanks >= this.config.social.thankEverySeconds * SECOND) {
      this.lastThanks = now;
      const name = g ? readableName(g.name) : '';
      this.say(name ? kind : `${kind}Anon`, { name }, { priority: 1, maxWaitMs: 10 * SECOND });
    }
    return kind;
  }

  // ---------- Lời thoại ----------
  pick(key) {
    const texts = LINES[key].texts;
    return texts[Math.min(texts.length - 1, Math.floor(this.random() * texts.length))];
  }

  vars(extra = {}) {
    return { park: this.parkName, station: this.config.station, ride: rideTitle(this.ride), seconds: this.config.timing.finalCallSeconds, ...extra };
  }

  say(key, extra = {}, opts = {}) {
    return this.voice.say(LINES[key].channel, [fill(this.pick(key), this.vars(extra))], opts);
  }

  // Chọn sẵn lời chào cho khách vừa xếp hàng và tạo giọng ngay, tới lượt soát vé là đọc được liền.
  prepareGreeting(g, vip) {
    const name = readableName(g.name);
    const key = vip ? (name ? 'vipGreet' : 'vipGreetAnon') : name ? 'greet' : 'greetAnon';
    g.greet = { vip, text: fill(this.pick(key), { name }) };
    this.voice.prepare('attendant', g.greet.text);
  }

  // ---------- Ghế ----------
  // Nhiều xu ngồi trước; bằng xu thì ai lên trước ngồi trước.
  order() {
    return [...this.train.riders].sort((a, b) => b.coins - a.coins || a.boardedAt - b.boardedAt);
  }

  seatInfo(index) {
    const car = Math.floor(index / this.perCar) + 1;
    const inCar = index % this.perCar;
    const row = Math.floor(inCar / 2) + 1;
    const side = inCar % 2 ? 'B' : 'A';
    return { index, car, row, side, front: car === 1 && row === 1, label: `CAR ${car} · ROW ${row} · ${side}` };
  }

  seatOf(id) {
    return this.seatInfo(this.order().findIndex((r) => r.id === id));
  }

  // ---------- Các giai đoạn ----------
  setPhase(phase, ms) {
    this.phase = phase;
    this.phaseAt = this.now();
    this.phaseUntil = ms ? this.phaseAt + ms : 0;
  }

  enterBoarding() {
    const now = this.now();
    for (const id of this.rejoin) {
      if (!this.guests.has(id)) continue;
      const where = this.at.get(id);
      // Đã tặng quà lúc ngồi tàu: chuyến này vào làn VIP, kể cả khi đã kịp đứng vào hàng thường.
      if (where === 'standby') this.standby = this.standby.filter((other) => other !== id);
      else if (where) continue;
      this.vipLane.push(id);
      this.at.set(id, 'vip');
      this.prepareGreeting(this.guests.get(id), true);
    }
    this.rejoin.clear();
    const demand = this.standby.length + this.vipLane.length;
    this.train = { cars: clamp(Math.ceil(demand / this.perCar), this.minCars, this.maxCars), riders: [], test: false };
    this.gate = null;
    this.setPhase('boarding', 0);
    this.finalCallAt = 0;
    this.fullAt = 0;
    this.lastBoardAt = now;
    this.lastGrowAt = now;
    this.nextServeAt = now + 2500;
    this.emit({ type: 'boarding', ride: this.rideView(), rideNo: this.rideNo, cars: this.train.cars, capacity: this.capacity });
    this.say('boardingOpen', {}, { priority: 2, maxWaitMs: 10 * SECOND });
    this.changed();
  }

  tickBoarding(now) {
    const waiting = this.standby.length + this.vipLane.length;
    const taken = this.train.riders.length + (this.gate ? 1 : 0);
    // Đông hơn số ghế thì nối thêm toa (tới maxCars).
    if (!this.finalCallAt && taken + waiting > this.capacity && this.train.cars < this.maxCars && now - this.lastGrowAt >= GROW_GAP_MS) {
      this.train.cars++;
      this.lastGrowAt = now;
      this.emit({ type: 'capacity', cars: this.train.cars, capacity: this.capacity });
      this.say('longerTrain', {}, { priority: 1, maxWaitMs: 8 * SECOND });
      this.changed();
    }
    if (this.gate && now >= this.gate.until) this.board(now);
    // Nhân viên đợi loa nói xong mới gọi khách kế (đợi tối đa 4 giây), để hai giọng không đè nhau.
    if (!this.gate && waiting && taken < this.capacity && now >= this.nextServeAt && (!this.voice.busy() || now - this.nextServeAt >= 4 * SECOND)) this.callNext(now);
    if (this.train.riders.length >= this.capacity && !this.gate) {
      this.fullAt ||= now;
      if (now - this.fullAt >= FULL_BEAT_MS) return this.enterDispatch(false);
    } else this.fullAt = 0;
    if (this.train.riders.length && !this.finalCallAt) {
      const quiet = !waiting && !this.gate && now - this.lastBoardAt >= this.ms.emptyLine;
      const long = now - this.phaseAt >= this.ms.boardingMax;
      if (quiet || long) {
        this.finalCallAt = now;
        this.emit({ type: 'final-call', ms: this.ms.finalCall });
        this.say('finalCall', {}, { priority: 2, maxWaitMs: 6 * SECOND });
        this.changed();
      }
    }
    if (this.finalCallAt && !this.gate && now - this.finalCallAt >= this.ms.finalCall) return this.enterDispatch(false);
    // Không ai chơi một lúc lâu: chạy thử bằng hình nộm cho màn hình không đứng yên.
    if (!this.train.riders.length && !waiting && !this.gate && now - this.phaseAt >= this.ms.testRun) return this.enterDispatch(true);
  }

  callNext(now) {
    const vip = this.vipLane.length > 0;
    const id = vip ? this.vipLane.shift() : this.standby.shift();
    const g = this.guests.get(id);
    this.at.set(id, 'gate');
    this.gate = { id, lane: vip ? 'vip' : 'standby', at: now, until: now + (vip ? VIP_WALK_MS : WALK_MS) };
    this.emit({ type: 'gate', guest: this.view(g), lane: this.gate.lane });
    if (!vip && this.random() < 0.3) this.voice.say('attendant', [this.pick('nextGuest')], { priority: 0, maxWaitMs: 1500 });
    this.changed();
  }

  board(now) {
    const { id, lane } = this.gate;
    const g = this.guests.get(id);
    const coins = this.pending.get(id) ?? 0;
    this.pending.delete(id);
    this.train.riders.push({ id, coins, boardedAt: now, lane });
    this.at.set(id, 'train');
    this.gate = null;
    const ride = this.ride;
    const fresh = !g.stamps.has(ride.id);
    g.stamps.add(ride.id);
    g.rides++;
    this.saveDirty = true;
    const seat = this.seatOf(id);
    this.emit({
      type: 'ticket',
      guest: this.view(g),
      lane,
      seat,
      ride: this.rideView(),
      rideNo: this.rideNo,
      passport: { count: g.stamps.size, total: RIDES.length, stamps: RIDES.filter((r) => g.stamps.has(r.id)).map((r) => r.id), fresh: fresh ? ride.id : null },
    });
    const vip = lane === 'vip';
    const name = readableName(g.name);
    const hello = g.greet?.vip === vip ? g.greet.text : fill(this.pick(vip ? (name ? 'vipGreet' : 'vipGreetAnon') : name ? 'greet' : 'greetAnon'), { name });
    const where = seat.front ? this.pick('frontRow') : fill(this.pick('seat'), { car: seat.car, row: seat.row });
    this.voice.say('attendant', [hello, where], { priority: 1, maxWaitMs: 5 * SECOND });
    g.greet = null;
    this.lastBoardAt = now;
    this.nextServeAt = now + this.ms.serve;
    this.changed();
  }

  enterDispatch(test) {
    if (this.gate) this.board(this.now());
    this.setPhase('dispatch', this.ms.dispatch);
    this.train.test = test;
    this.emit({ type: 'dispatch', test, riders: this.train.riders.length });
    const go = { priority: 3, maxWaitMs: 9 * SECOND, onStart: (t) => this.departAt(t) };
    if (test) {
      this.say('testRun', {}, { priority: 3, maxWaitMs: 6 * SECOND });
      this.say('testDispatch', {}, go);
    } else {
      this.say('safety', {}, { priority: 3, maxWaitMs: 6 * SECOND });
      this.say('dispatch', {}, go);
    }
    this.changed();
  }

  // Tàu lăn bánh ngay khi người điều khiển nói xong "Enjoy your ride!".
  departAt({ endsAt }) {
    if (this.phase !== 'dispatch') return;
    this.phaseUntil = clamp(endsAt - 300, this.phaseAt + 4 * SECOND, this.phaseAt + this.ms.dispatch + 5 * SECOND);
    this.changed();
  }

  enterRide() {
    this.setPhase('ride', this.ms.ride);
    const royal = this.train.riders.filter((r) => this.tierFor(r.coins)?.fireworks).map((r) => r.id);
    this.emit({ type: 'ride', ms: this.ms.ride, test: this.train.test, royal });
    this.changed();
  }

  enterPhoto() {
    this.setPhase('photo', this.ms.photo);
    const test = this.train.test;
    const riders = this.order().map((r, i) => ({ guest: this.view(this.guests.get(r.id), r.coins), seat: this.seatInfo(i), coins: r.coins }));
    this.emit({ type: 'photo', ride: this.rideView(), rideNo: this.rideNo, test, riders, top: test ? [] : riders.slice(0, 3) });
    if (!test && riders.length) {
      this.say('unload', {}, { priority: 2, maxWaitMs: 6 * SECOND });
      this.say('welcomeBack', {}, { priority: 1, maxWaitMs: 8 * SECOND });
      const best = riders[0];
      const name = readableName(best.guest.name);
      if (best.coins > 0 && name) this.say('topRider', { name }, { priority: 1, maxWaitMs: 12 * SECOND });
    }
    // Khách xuống tàu: comment lại là xếp hàng chuyến sau (để lấy thêm con dấu).
    for (const r of this.train.riders) if (this.at.get(r.id) === 'train') this.at.delete(r.id);
    this.train = { cars: this.train.cars, riders: [], test };
    this.saveDirty = true;
    this.changed();
  }

  enterNext() {
    // Số chuyến tăng khi mở tàu kế, để bảng vẫn ghi đúng số chuyến trong lúc xem ảnh. Chạy thử không tính.
    if (!this.train.test) this.rideNo++;
    this.rideIndex = (this.rideIndex + 1) % RIDES.length;
    this.setPhase('next', this.ms.next);
    this.train = { cars: this.train.cars, riders: [], test: false };
    this.emit({ type: 'next', ride: this.rideView(), rideNo: this.rideNo });
    this.saveDirty = true;
    this.changed();
  }

  tick() {
    const now = this.now();
    if (this.phase === 'boarding') this.tickBoarding(now);
    else if (this.phaseUntil && now >= this.phaseUntil) {
      if (this.phase === 'dispatch') this.enterRide();
      else if (this.phase === 'ride') this.enterPhoto();
      else if (this.phase === 'photo') this.enterNext();
      else if (this.phase === 'next') this.enterBoarding();
    }
    this.idleTalk(now);
    if (now >= this.nextPruneAt) this.prune(now);
    if (this.dirty) {
      this.dirty = false;
      this.emit({ type: 'state', ...this.state() });
    }
  }

  // Loa phát thanh thỉnh thoảng nhắc chuyện trong công viên, xen giữa lời nhân viên. Tàu đang chạy thì im.
  idleTalk(now) {
    if (this.phase === 'idle' || this.phase === 'dispatch' || this.phase === 'ride' || now < this.nextIdleAt) return;
    if (this.voice.busy()) {
      this.nextIdleAt = now + 2 * SECOND;
      return;
    }
    const { idleMinSeconds: lo, idleMaxSeconds: hi } = this.config.announcements;
    this.nextIdleAt = now + (lo + this.random() * Math.max(0, hi - lo)) * SECOND;
    if (this.standby.length >= 8 && this.random() < 0.35) {
      this.say('waitTime', { minutes: this.waitMinutes() }, { priority: 0, maxWaitMs: 5 * SECOND });
      return;
    }
    const texts = LINES.idle.texts;
    let index = Math.min(texts.length - 1, Math.floor(this.random() * texts.length));
    if (index === this.lastIdle) index = (index + 1) % texts.length;
    this.lastIdle = index;
    this.voice.say('pa', [fill(texts[index], this.vars())], { priority: 0, maxWaitMs: 5 * SECOND });
  }

  // Ước lượng thời gian chờ của người cuối hàng thường (biển "WAIT ~ MIN" ở lối vào).
  waitMinutes() {
    const cap = Math.max(1, this.capacity);
    const line = this.standby.length;
    const cycle = this.ms.dispatch + this.ms.ride + this.ms.photo + this.ms.next;
    const ms = line * (this.ms.serve + 600) + Math.floor(line / cap) * cycle;
    return Math.max(1, Math.round(ms / 60_000));
  }

  // Bỏ bớt người xem đã lâu không quay lại (không có con dấu, không đứng trong hàng) cho nhẹ bộ nhớ.
  prune(now) {
    this.nextPruneAt = now + 60 * SECOND;
    if (this.guests.size <= MAX_GUESTS) return;
    const old = [...this.guests.values()].filter((g) => !this.at.has(g.id) && !this.rejoin.has(g.id) && !g.stamps.size).sort((a, b) => a.seenAt - b.seenAt);
    for (const g of old.slice(0, this.guests.size - MAX_GUESTS)) {
      this.guests.delete(g.id);
      this.pending.delete(g.id);
    }
  }

  changed() {
    this.dirty = true;
  }

  state() {
    const now = this.now();
    return {
      phase: this.phase,
      phaseMs: this.phaseUntil ? this.phaseUntil - this.phaseAt : 0,
      elapsed: now - this.phaseAt,
      finalCall: this.phase === 'boarding' && this.finalCallAt ? Math.max(0, this.ms.finalCall - (now - this.finalCallAt)) : 0,
      ride: this.rideView(),
      rideNo: this.rideNo,
      train: { cars: this.train.cars, capacity: this.capacity, test: this.train.test, seats: this.order().map((r) => this.view(this.guests.get(r.id), r.coins)) },
      standby: { count: this.standby.length, head: this.standby.slice(0, HEAD).map((id) => this.view(this.guests.get(id))) },
      vip: { count: this.vipLane.length, head: this.vipLane.slice(0, 12).map((id) => this.view(this.guests.get(id))) },
      gate: this.gate && { guest: this.view(this.guests.get(this.gate.id)), lane: this.gate.lane, left: Math.max(0, this.gate.until - now) },
      wait: this.waitMinutes(),
    };
  }

  // ---------- Bảng điều khiển ----------
  dispatchNow() {
    if (this.phase !== 'boarding') return false;
    this.enterDispatch(!this.train.riders.length && !this.gate);
    return true;
  }

  skip() {
    if (this.phase === 'boarding') return this.dispatchNow();
    if (this.phase === 'idle') return false;
    this.phaseUntil = this.now();
    return true;
  }

  nextRide() {
    if (this.phase !== 'boarding' || this.train.riders.length || this.gate) return false;
    this.rideIndex = (this.rideIndex + 1) % RIDES.length;
    this.enterBoarding();
    return true;
  }

  announce() {
    this.nextIdleAt = 0;
    return true;
  }

  reset() {
    this.standby = [];
    this.vipLane = [];
    this.at.clear();
    this.pending.clear();
    this.rejoin.clear();
    this.gate = null;
    this.enterBoarding();
    return true;
  }

  // ---------- Lưu sổ (con dấu, số chuyến) ----------
  exportState() {
    const guests = [...this.guests.values()]
      .filter((g) => g.stamps.size)
      .sort((a, b) => b.seenAt - a.seenAt)
      .slice(0, 20_000)
      .map((g) => ({ id: g.id, name: g.name, avatar: g.avatar, stamps: [...g.stamps], rides: g.rides, seenAt: g.seenAt }));
    return { version: 1, rideIndex: this.rideIndex, rideNo: this.rideNo, guests };
  }

  importState(data) {
    if (data?.version !== 1) return 0;
    this.rideIndex = int(data.rideIndex) % RIDES.length;
    this.rideNo = Math.max(1, int(data.rideNo));
    const known = new Set(RIDES.map((r) => r.id));
    let count = 0;
    for (const item of data.guests ?? []) {
      if (!item?.id) continue;
      const stamps = new Set((item.stamps ?? []).filter((id) => known.has(id)));
      this.guests.set(String(item.id), { id: String(item.id), name: String(item.name || 'Guest'), avatar: String(item.avatar ?? ''), stamps, rides: int(item.rides), seenAt: Number(item.seenAt) || 0, greet: null });
      count++;
    }
    return count;
  }
}
