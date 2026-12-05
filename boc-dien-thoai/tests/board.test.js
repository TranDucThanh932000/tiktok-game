import test from 'node:test';
import assert from 'node:assert/strict';
import { Board, GiftGate } from '../src/board.js';

const phones = [{ brand: 'A', model: '1' }, { brand: 'B', model: '2' }];

test('thêm tên: mới nhất ở đầu, gọn khoảng trắng, bỏ tên rỗng', () => {
  const b = new Board(phones);
  assert.equal(b.add('   '), null);
  b.add('  An  ');
  b.add('Bình   Minh');
  assert.deepEqual(b.entries.map((e) => e.name), ['Bình Minh', 'An']);
});

test('không bốc trùng máy với dòng ngay trước', () => {
  const b = new Board(phones);
  for (let i = 0; i < 50; i++) b.add(`N${i}`);
  for (let i = 1; i < b.entries.length; i++) assert.notEqual(b.entries[i].phone, b.entries[i - 1].phone);
});

test('xóa, giới hạn số dòng, khôi phục bỏ máy không còn', () => {
  const b = new Board(phones, { max: 10 });
  for (let i = 0; i < 15; i++) b.add(`N${i}`);
  assert.equal(b.entries.length, 10);
  assert.ok(b.remove(b.entries[0].id));
  const saved = JSON.parse(JSON.stringify(b));
  saved.entries[0].phone = 'X|9';
  const c = new Board(phones, { max: 10 });
  c.restore(saved);
  assert.equal(c.entries.length, 8);
});

test('cooldown: combo của một người chỉ vào một lần', () => {
  let t = 0;
  const g = new GiftGate({ cooldownMs: 10_000, now: () => t });
  assert.equal(g.allow('u1', 5), 1);
  t = 3000; assert.equal(g.allow('u1'), 0);
  assert.equal(g.allow('u2'), 1);
  t = 20_000; assert.equal(g.allow('u1'), 1);
  assert.equal(new GiftGate({ cooldownMs: 0 }).allow('u', 3), 3);
});
