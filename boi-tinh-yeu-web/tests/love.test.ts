import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lovePercent, readLove } from '../lib/love.ts';
import { ADVICE, CHALLENGES, CLOSINGS, HEADLINES, INTROS, PREDICTIONS, STRENGTHS } from '../lib/phrases.ts';

test('cùng hai tên ra cùng kết quả dù khác hoa/thường, dấu hay thứ tự', () => {
  const a = readLove('Trần Đức Thành', 'Ngọc Trinh');
  assert.deepEqual(readLove('ngoc trinh', 'TRAN DUC THANH')?.percent, a?.percent);
  assert.deepEqual(readLove('Trần Đức Thành', 'Ngọc Trinh'), a);
  assert.equal(lovePercent('  ', 'Trinh'), null);
  assert.equal(readLove('Thành', ''), null);
});

test('lời phán và chỉ số phụ điền đủ tên, không sót chỗ giữ và không lặp', () => {
  for (let i = 0; i < 500; i++) {
    const reading = readLove(`Người ${i}`, `Crush ${i * 7}`)!;
    assert.ok(reading.percent >= 0 && reading.percent <= 100);
    assert.equal(new Set(reading.lines).size, reading.lines.length);
    for (const line of [reading.headline, ...reading.lines]) assert.doesNotMatch(line, /[{}]/);
    assert.equal(new Set(reading.scores.map((s) => s.label)).size, 5);
    for (const { value } of reading.scores) assert.ok(value >= 0 && value <= 100 && Math.abs(value - reading.percent) <= 25);
  }
});

test('kho câu không có câu trùng nhau', () => {
  const all = [HEADLINES, INTROS, ADVICE, CLOSINGS].flatMap((tiers) => tiers.flat()).concat(STRENGTHS, CHALLENGES, PREDICTIONS);
  const dupes = all.filter((line, i) => all.indexOf(line) !== i);
  assert.deepEqual(dupes, []);
  for (const tiers of [HEADLINES, INTROS, ADVICE, CLOSINGS]) assert.equal(tiers.length, 6);
});
