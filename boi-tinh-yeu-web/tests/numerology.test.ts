import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculate, parseBirthDate } from '../lib/numerology.ts';
import { DAY_NUMBER, EXPRESSION, LIFE_PATH, PERSONAL_YEAR, PERSONALITY, SOUL } from '../lib/numerology-content.ts';

const today = new Date(2026, 11, 5);
const calc = (name: string, birth: string) => calculate(name, parseBirthDate(birth, today)!, today);

test('số chủ đạo giữ 10, 11, 22 và rút gọn số lớn hơn 11', () => {
  const r = calc('An', '12/05/1995');
  assert.equal(r.lifePath, 5);
  assert.equal(r.lifePathSteps, '1+2+5+1+9+9+5 = 32 → 3+2 = 5');
  assert.equal(calc('An', '02/01/1990').lifePath, 22);
  assert.equal(calc('An', '09/09/2008').lifePath, 10);
  assert.equal(calc('An', '29/09/1999').lifePath, 3);
});

test('số linh hồn, tính cách, sứ mệnh tính từ tên bỏ dấu; Y cạnh nguyên âm là phụ âm', () => {
  const r = calc('Nguyễn Văn An', '12/05/1995');
  assert.deepEqual([r.soul, r.personality, r.expression], [1, 11, 3]);
  assert.equal(calc('Vy', '12/05/1995').soul, 7);
  assert.equal(calc('Huy', '12/05/1995').soul, 3);
});

test('ngày sinh, năm cá nhân, mũi tên và số thiếu', () => {
  const r = calc('An', '12/05/1995');
  assert.equal(r.dayNumber, 3);
  assert.equal(r.personalYear, 9);
  assert.deepEqual(r.missing, [3, 4, 6, 7, 8]);
  assert.deepEqual(r.arrows, [{ id: '1-5-9', full: true }]);
  assert.deepEqual(calc('An', '04/06/2000').arrows, [
    { id: '7-8-9', full: false },
    { id: '1-5-9', full: false },
    { id: '3-5-7', full: false },
  ]);
  assert.equal(calc('An', '29/11/1990').dayNumber, 11);
});

test('ngày sinh sai hoặc ở tương lai bị từ chối, nhận nhiều kiểu viết', () => {
  for (const bad of ['31/02/2000', '12/13/1999', '01/01/2030', '1/1/1899', 'abc']) assert.equal(parseBirthDate(bad, today), null);
  assert.deepEqual(parseBirthDate('1995-05-12', today), { day: 12, month: 5, year: 1995 });
  assert.deepEqual(parseBirthDate('12.5.1995', today), { day: 12, month: 5, year: 1995 });
});

test('mọi số có thể ra đều có nội dung luận giải', () => {
  const start = new Date(1900, 0, 1);
  const names = ['Nguyễn Văn An', 'Trần Thị Thu Thủy', 'Lê Vy', 'Phạm Quốc Huy', 'Đỗ Ngọc Yến', 'Hoàng Minh Khôi'];
  for (let d = new Date(start), i = 0; d <= today; d.setDate(d.getDate() + 3), i++) {
    const r = calculate(names[i % names.length], { day: d.getDate(), month: d.getMonth() + 1, year: d.getFullYear() }, today);
    assert.ok(LIFE_PATH[r.lifePath], `số chủ đạo ${r.lifePath}`);
    assert.ok(DAY_NUMBER[r.dayNumber], `số ngày sinh ${r.dayNumber}`);
    assert.ok(PERSONAL_YEAR[r.personalYear], `năm cá nhân ${r.personalYear}`);
    assert.ok(SOUL[r.soul!] && PERSONALITY[r.personality!] && EXPRESSION[r.expression!]);
  }
});
