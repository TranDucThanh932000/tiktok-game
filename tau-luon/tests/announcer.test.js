import test from 'node:test';
import assert from 'node:assert/strict';
import { Announcer, CHIME_MS } from '../src/announcer.js';

const profiles = { pa: { voice: 'pa' }, attendant: { voice: 'att' }, station: { voice: 'st' } };

function setup({ readyTexts = null } = {}) {
  let t = 0;
  const said = [];
  const ready = new Set(readyTexts ?? []);
  const cache = {
    enabled: readyTexts !== null,
    clip: () => Promise.resolve(null),
    ready: (text) => (ready.has(text) ? `id:${text}` : null),
    duration: () => 2050,
  };
  const voice = new Announcer({ profiles, cache, emit: (msg) => said.push(msg), now: () => t });
  return { voice, said, ready, advance: (ms) => (t += ms), now: () => t };
}

test('mỗi lúc một giọng, câu quan trọng hơn được đọc trước', () => {
  const { voice, said, advance } = setup({ readyTexts: ['a', 'b', 'c'] });
  voice.say('pa', ['a'], { priority: 0 });
  voice.say('attendant', ['b'], { priority: 1 });
  voice.tick();
  assert.deepEqual(said.map((s) => s.caption), ['b']);
  assert.equal(said[0].ms, 1000);
  voice.tick();
  assert.equal(said.length, 1, 'đang nói thì chưa đọc câu sau');
  advance(1500);
  voice.tick();
  assert.deepEqual(said.map((s) => s.caption), ['b', 'a']);
  assert.equal(said[1].chime, true);
});

test('chuỗi câu cùng giọng giữ đúng thứ tự khi câu trước chưa có giọng', () => {
  const { voice, said, ready, advance } = setup({ readyTexts: ['two'] });
  voice.say('station', ['one'], { priority: 3 });
  voice.say('station', ['two'], { priority: 3 });
  voice.tick();
  assert.equal(said.length, 0);
  ready.add('one');
  voice.tick();
  assert.deepEqual(said.map((s) => s.caption), ['one']);
  advance(2000);
  voice.tick();
  assert.deepEqual(said.map((s) => s.caption), ['one', 'two']);
});

test('onStart báo lúc câu nói xong, tính cả chuông của loa', () => {
  const { voice } = setup({ readyTexts: ['go'] });
  let info = null;
  voice.say('pa', ['go'], { onStart: (t) => (info = t) });
  voice.tick();
  assert.deepEqual(info, { startsAt: CHIME_MS, endsAt: CHIME_MS + 1000 });
});

test('quãng nghỉ giữa hai câu được rút ngắn, độ dài câu tính theo đó', () => {
  const { voice, said } = setup({ readyTexts: ['Car 2, row 1. Enjoy your ride!'] });
  voice.say('attendant', ['Car 2, row 1. Enjoy your ride!']);
  voice.tick();
  assert.equal(said[0].pause, 320);
  assert.equal(said[0].ms, 2050 - 1050 - (1000 - 320));
});

test('câu chờ quá lâu bị bỏ; không có giọng thì vẫn hiện chữ', () => {
  const { voice, said, advance } = setup();
  voice.say('pa', ['old news'], { maxWaitMs: 1000 });
  advance(2000);
  voice.tick();
  assert.equal(said.length, 0);
  voice.say('attendant', ['Next guest, please!']);
  voice.tick();
  assert.equal(said[0].clips.length, 0);
  assert.ok(said[0].ms >= 900);
});
