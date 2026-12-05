import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Park } from '../src/park.js';
import { RIDES } from '../src/rides.js';

const baseConfig = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));

function setup(overrides = {}) {
  let t = 1_000_000;
  const events = [];
  const lines = [];
  const voice = {
    say(channel, parts, opts = {}) {
      lines.push({ channel, text: parts.join(' ') });
      opts.onStart?.({ startsAt: t, endsAt: t + 2000 });
      return true;
    },
    prepare() {},
    busy: () => false,
    idleMs: () => Infinity,
  };
  const config = {
    ...baseConfig,
    ...overrides,
    timing: { ...baseConfig.timing, ...overrides.timing },
    train: { ...baseConfig.train, ...overrides.train },
  };
  const park = new Park(config, { emit: (msg) => events.push(msg), voice, now: () => t, random: () => 0 });
  park.start();
  const run = (ms) => {
    for (let left = ms; left > 0; left -= 100) {
      t += Math.min(100, left);
      park.tick();
    }
  };
  const until = (phase, max = 300_000) => {
    for (let spent = 0; park.phase !== phase; spent += 100) {
      assert.ok(spent < max, `không tới được giai đoạn ${phase}, đang ở ${park.phase}`);
      run(100);
    }
  };
  const who = (n) => ({ id: `u${n}`, name: `Guest ${n}`, avatar: '' });
  const of = (type) => events.filter((e) => e.type === type);
  return { park, events, lines, run, until, who, of, config };
}

test('comment xếp hàng một lần, comment lại chỉ vẫy tay', () => {
  const { park, who, of } = setup();
  assert.equal(park.comment(who(1), 'hi'), 'joined');
  assert.equal(park.comment(who(1), 'hello again'), 'already');
  assert.deepEqual(park.standby, ['u1']);
  assert.equal(of('join').length, 1);
  assert.equal(of('wave').length, 1);
});

test('comment "bye" rời hàng', () => {
  const { park, who } = setup();
  park.comment(who(1), 'hi');
  assert.equal(park.comment(who(1), 'bye'), 'left');
  assert.deepEqual(park.standby, []);
});

test('vào phòng là tự đứng vào hàng thường, vào lại không vẫy tay', () => {
  const { park, who, of } = setup();
  assert.equal(park.enter(who(1)), 'joined');
  assert.equal(park.enter(who(1)), 'already');
  assert.deepEqual(park.standby, ['u1']);
  assert.equal(of('wave').length, 0);
});

test('quà bất kỳ là vào làn VIP, kể cả quà TikTok không gửi kèm giá', () => {
  const { park, who } = setup();
  park.enter(who(2));
  assert.equal(park.gift(who(2), 0), 'vip');
  assert.deepEqual(park.vipLane, ['u2']);
  assert.deepEqual(park.standby, []);
  assert.equal(park.state().vip.head[0].tier, 'VIP');
});

test('joinWords giới hạn câu được tính là xếp hàng', () => {
  const { park, who } = setup({ joinWords: ['ride'] });
  assert.equal(park.comment(who(1), 'hello'), 'ignored');
  assert.equal(park.comment(who(1), 'ride please'), 'joined');
});

test('tặng quà chuyển sang làn VIP và được soát vé trước', () => {
  const { park, run, who } = setup();
  park.comment(who(1), 'hi');
  park.comment(who(2), 'hi');
  assert.equal(park.gift(who(2), 1, 1), 'vip');
  assert.deepEqual(park.vipLane, ['u2']);
  assert.deepEqual(park.standby, ['u1']);
  run(2600);
  assert.equal(park.gate.id, 'u2');
  assert.equal(park.gate.lane, 'vip');
});

test('nhiều xu ngồi gần đầu tàu, tặng thêm khi đã ngồi thì được đổi ghế', () => {
  const { park, run, who, of } = setup();
  for (const n of [1, 2, 3]) park.comment(who(n), 'hi');
  park.gift(who(3), 5);
  park.gift(who(2), 30);
  run(20_000);
  assert.deepEqual(park.state().train.seats.map((s) => s.id), ['u2', 'u3', 'u1']);
  assert.equal(park.state().train.seats[0].tier, 'GOLD VIP');
  assert.equal(park.gift(who(1), 100), 'upgrade');
  assert.equal(park.state().train.seats[0].id, 'u1');
  assert.equal(of('upgrade').at(-1).seat.front, true);
});

test('đông hơn số ghế thì nối thêm toa', () => {
  const { park, run, who, of } = setup({ train: { minCars: 2, maxCars: 8 } });
  for (let n = 1; n <= 12; n++) park.comment(who(n), 'hi');
  assert.equal(park.train.cars, 2);
  run(8100);
  assert.equal(park.train.cars, 3);
  assert.equal(of('capacity').length, 1);
});

test('tàu đủ khách: khóa ghế, chạy, chụp ảnh, đổi sang tàu kế; con dấu được ghi', () => {
  const { park, until, who, of, lines } = setup({ train: { minCars: 2, maxCars: 2 } });
  for (let n = 1; n <= 8; n++) park.comment(who(n), 'ride');
  until('dispatch');
  assert.equal(of('dispatch')[0].test, false);
  assert.equal(of('final-call').length, 0);
  assert.ok(lines.some((l) => l.channel === 'station' && /Enjoy your ride|Have a great ride/.test(l.text)));
  until('ride');
  until('photo');
  const photo = of('photo')[0];
  assert.equal(photo.riders.length, 8);
  assert.equal(photo.top.length, 3);
  assert.equal(photo.ride.id, RIDES[0].id);
  assert.ok(park.guests.get('u1').stamps.has(RIDES[0].id));
  until('next');
  until('boarding');
  assert.equal(park.ride.id, RIDES[1].id);
  assert.equal(park.rideNo, 2);
  assert.equal(park.comment(who(1), 'again'), 'joined');
  const tickets = of('ticket');
  assert.equal(tickets.length, 8);
  assert.equal(tickets[0].passport.fresh, RIDES[0].id);
});

test('hàng trống thì gọi lần cuối rồi xuất phát với khách đang có', () => {
  const { park, until, who, of } = setup();
  park.comment(who(1), 'hi');
  until('dispatch');
  assert.equal(of('final-call').length, 1);
  assert.equal(of('dispatch')[0].test, false);
});

test('không ai chơi thì chạy thử, không tính số chuyến', () => {
  const { park, until, of } = setup();
  until('dispatch');
  assert.equal(of('dispatch')[0].test, true);
  until('photo');
  assert.equal(of('photo')[0].test, true);
  assert.equal(of('photo')[0].top.length, 0);
  assert.equal(park.rideNo, 1);
});

test('đang ngồi tàu chạy mà tặng quà thì chuyến sau vào thẳng làn VIP', () => {
  const { park, until, who } = setup();
  park.comment(who(1), 'hi');
  until('ride');
  assert.equal(park.gift(who(1), 10), 'next-ride');
  until('boarding');
  assert.deepEqual(park.vipLane, ['u1']);
  assert.equal(park.state().vip.head[0].tier, 'VIP+');
});

test('tặng quà lúc ngồi tàu rồi vào lại hàng thường: chuyến sau vẫn chuyển sang làn VIP', () => {
  const { park, until, who } = setup();
  park.enter(who(1));
  until('ride');
  park.gift(who(1), 1);
  until('photo');
  assert.equal(park.enter(who(1)), 'joined');
  until('boarding');
  assert.deepEqual(park.vipLane, ['u1']);
  assert.deepEqual(park.standby, []);
});

test('quà lớn: pháo hoa và loa chào khách VIP hoàng gia', () => {
  const { park, who, of, lines } = setup();
  park.gift(who(7), 99);
  assert.equal(of('fireworks').length, 1);
  assert.ok(lines.some((l) => l.channel === 'pa' && /royal VIP, Guest/.test(l.text)));
});

test('lưu và nạp lại giữ con dấu, tàu đang chạy và số chuyến', () => {
  const { park, until, who, config } = setup();
  park.comment(who(1), 'hi');
  until('next');
  const data = JSON.parse(JSON.stringify(park.exportState()));
  const again = new Park(config, { now: () => 0 });
  assert.equal(again.importState(data), 1);
  assert.ok(again.guests.get('u1').stamps.has(RIDES[0].id));
  assert.equal(again.rideIndex, park.rideIndex);
  assert.equal(again.rideNo, 2);
});
