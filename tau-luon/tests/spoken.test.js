import test from 'node:test';
import assert from 'node:assert/strict';
import { readableName } from '../src/spoken.js';

test('tên TikTok thành tên đọc được bằng giọng tiếng Anh', () => {
  assert.equal(readableName('biggie_buzz'), 'biggie buzz');
  assert.equal(readableName('Lê Duy✨'), 'Le Duy');
  assert.equal(readableName('jesus666'), 'jesus');
  assert.equal(readableName('SHIAKA'), 'Shiaka');
  assert.equal(readableName('LeDuy'), 'Le Duy');
  assert.equal(readableName('🏳️‍🌈 😎 Delvie ...'), 'Delvie');
  assert.equal(readableName('Nguyễn Thúy Quỳnh đẹp'), 'Nguyen Thuy Quynh');
  assert.equal(readableName('xX_Dragon_Slayer_Xx'), 'Dragon Slayer Xx');
});

test('tên không có chữ Latinh thì bỏ tên, câu thoại không gọi tên', () => {
  assert.equal(readableName('プムルプラウド'), '');
  assert.equal(readableName('медет'), '');
  assert.equal(readableName('🆘🆘🆘'), '');
  assert.equal(readableName('12345678'), '');
  assert.equal(readableName(''), '');
});
