import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/js/love.js';

const { lovePercent, verdict } = globalThis.__love;

test('đảo thứ tự, hoa thường, dấu, khoảng trắng đều ra cùng số', () => {
  const p = lovePercent('Nguyễn Văn Đức', 'Trần Thị Hoa');
  assert.equal(lovePercent('tran thi hoa', 'nguyen van duc'), p);
  assert.equal(lovePercent('  TRẦN   thị hoa ', 'Nguyen Van Duc'), p);
});

test('kết quả trong 0..100 và trải đều', () => {
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const p = lovePercent(`người ${i}`, 'Linh');
    assert.ok(Number.isInteger(p) && p >= 0 && p <= 100);
    seen.add(Math.floor(p / 10));
  }
  assert.equal(seen.size, 11);
});

test('thiếu tên thì không tính', () => {
  assert.equal(lovePercent('', 'Linh'), null);
  assert.equal(lovePercent('Nam', '  '), null);
});

test('có lời phán cho mọi mức', () => {
  for (const p of [0, 19, 20, 50, 79, 80, 95, 100]) assert.ok(verdict(p).length > 0);
});
