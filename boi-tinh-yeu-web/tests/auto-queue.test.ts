import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AutoQueue, parseComment, RECENT_MS, type Viewer } from '../lib/auto-queue.ts';

const today = new Date(2026, 11, 6);
const viewer = (key: string): Viewer => ({ key, nickname: key, uniqueId: key, avatar: '' });

test('đọc cặp tên với dấu bất kỳ ở giữa (kể cả dấu câu), bỏ qua bình luận không phải 2 tên', () => {
  for (const text of ['An + Bình', 'An - Bình', 'An x Bình', 'An và Bình', 'An ❤️ Bình', 'An😍Bình', 'An & Bình!!', 'An, Bình', 'An.Bình', 'An / Bình', 'An ; Bình', '"An" + "Bình"']) {
    assert.deepEqual(parseComment(text, today), { kind: 'love', a: 'An', b: 'Bình' }, text);
  }
  assert.deepEqual(parseComment('Minh Anh <3 Tuấn Kiệt', today), { kind: 'love', a: 'Minh Anh', b: 'Tuấn Kiệt' });
  for (const text of ['hay quá!!', 'A + B + C', '😍😍', '123 + 456', 'An +']) {
    assert.equal(parseComment(text, today), null, text);
  }
});

test('đọc họ tên + ngày sinh cho thần số học', () => {
  assert.deepEqual(parseComment('Nguyễn Văn An 12/05/1995', today), {
    kind: 'numerology',
    name: 'Nguyễn Văn An',
    birth: { day: 12, month: 5, year: 1995 },
  });
  assert.deepEqual(parseComment('Lê Vy sinh ngày 1-2-2000', today), { kind: 'numerology', name: 'Lê Vy', birth: { day: 1, month: 2, year: 2000 } });
  assert.equal(parseComment('An 31/02/2000', today), null);
  assert.equal(parseComment('12/05/1995', today), null);
});

test('người tặng quà đi trước người bình luận miễn phí, ai tặng trước làm trước', () => {
  const q = new AutoQueue(() => today.getTime());
  q.comment(viewer('free'), 'A + B');
  q.comment(viewer('g1'), 'C + D');
  q.comment(viewer('g2'), 'Trần Thị Lan 02/03/1999');
  q.gift(viewer('g1'), 1);
  q.gift(viewer('g2'), 10);
  assert.deepEqual(q.list().map((e) => [e.viewer.key, e.kind, e.coins]), [['g1', 'love', 1], ['g2', 'numerology', 10], ['free', 'love', 0]]);
  assert.deepEqual(q.next()?.request, { kind: 'love', a: 'C', b: 'D' });
  assert.equal(q.next()?.request?.kind, 'numerology');
  assert.equal(q.next()?.viewer.key, 'free');
  assert.equal(q.next(), null);
});

test('tặng quà chưa bình luận thì chờ, không chặn người sau; bình luận sau được dùng', () => {
  const q = new AutoQueue(() => today.getTime());
  q.gift(viewer('waiting'), 1);
  q.comment(viewer('free'), 'A + B');
  assert.equal(q.list()[0].request, null);
  assert.equal(q.next()?.viewer.key, 'free');
  q.comment(viewer('waiting'), 'Mai + Nam');
  assert.deepEqual(q.next()?.request, { kind: 'love', a: 'Mai', b: 'Nam' });
});

test('xét giá từng món quà, không cộng dồn; mỗi loại một chỗ; bình luận quá 5 phút không dùng', () => {
  let now = today.getTime();
  const q = new AutoQueue(() => now);
  q.comment(viewer('u'), 'Hà Linh 05/06/2001');
  q.comment(viewer('u'), 'Linh + Nam');
  q.gift(viewer('u'), 5);
  q.gift(viewer('u'), 5);
  assert.deepEqual(q.list().map((e) => [e.kind, e.coins, e.request?.kind]), [['love', 5, 'love']]);
  q.gift(viewer('u'), 10);
  assert.deepEqual(q.list().map((e) => [e.kind, e.coins, e.request?.kind]), [['love', 5, 'love'], ['numerology', 10, 'numerology']]);

  q.comment(viewer('old'), 'A + B');
  q.next();
  q.next();
  now += RECENT_MS + 1;
  q.gift(viewer('old'), 1);
  assert.equal(q.list()[0].request, null);
});

test('bình luận đã dùng thì lần tặng sau phải bình luận lại', () => {
  const q = new AutoQueue(() => today.getTime());
  q.comment(viewer('u'), 'A + B');
  q.gift(viewer('u'), 1);
  q.next();
  q.gift(viewer('u'), 1);
  assert.equal(q.list()[0].request, null);
});
