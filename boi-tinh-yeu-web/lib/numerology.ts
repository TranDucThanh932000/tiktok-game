// Thần số học Pitago, theo cách tính phổ biến ở Việt Nam. Chỉ tính toán, không lưu gì.

export type BirthDate = { day: number; month: number; year: number };

export type ArrowResult = { id: string; full: boolean };

export type NumerologyResult = {
  lifePath: number;
  // Các bước cộng để người xem tự kiểm tra, ví dụ "1+2+0+5+1+9+9+5 = 32 → 3+2 = 5".
  lifePathSteps: string;
  dayNumber: number;
  soul: number | null;
  personality: number | null;
  expression: number | null;
  personalYear: number;
  currentYear: number;
  // counts[d] = số lần chữ số d (1–9) xuất hiện trong ngày sinh.
  counts: number[];
  arrows: ArrowResult[];
  missing: number[];
};

// Vị trí các số trên biểu đồ ngày sinh, hàng trên xuống dưới.
export const CHART_ROWS = [
  [3, 6, 9],
  [2, 5, 8],
  [1, 4, 7],
];

export const ARROW_LINES: Record<string, number[]> = {
  '1-2-3': [1, 2, 3],
  '4-5-6': [4, 5, 6],
  '7-8-9': [7, 8, 9],
  '1-4-7': [1, 4, 7],
  '2-5-8': [2, 5, 8],
  '3-6-9': [3, 6, 9],
  '1-5-9': [1, 5, 9],
  '3-5-7': [3, 5, 7],
};

const digitSum = (n: number) => String(n).split('').reduce((sum, d) => sum + Number(d), 0);

export function reduceNumber(n: number, masters: number[] = [11, 22, 33]): number {
  while (n > 9 && !masters.includes(n)) n = digitSum(n);
  return n;
}

// 22 và 33 thường được viết kèm số rút gọn: 22/4, 33/6.
export function displayNumber(n: number): string {
  if (n === 22) return '22/4';
  if (n === 33) return '33/6';
  return String(n);
}

export function formatBirth({ day, month, year }: BirthDate): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(day)}/${pad(month)}/${year}`;
}

// Nhận "12/5/1995", "12-05-1995", "12.05.1995" hoặc "1995-05-12" (ô chọn ngày của trình duyệt).
export function parseBirthDate(text: string, today = new Date()): BirthDate | null {
  const value = text.trim();
  let match = value.match(/^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/);
  let day: number, month: number, year: number;
  if (match) {
    [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
  } else {
    match = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) return null;
    [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  if (year < 1900 || date > today) return null;
  return { day, month, year };
}

// Họ tên thành các từ chữ cái A–Z (bỏ dấu, đ → d).
export function nameWords(name: string): string[] {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

const letterValue = (ch: string) => ((ch.charCodeAt(0) - 65) % 9) + 1;
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

// Y là nguyên âm khi không đứng cạnh nguyên âm khác (Vy, My), là phụ âm trong Huy, Thuy, Uyen, Yen.
function isVowel(word: string, i: number): boolean {
  const ch = word[i];
  if (VOWELS.has(ch)) return true;
  if (ch !== 'Y') return false;
  return !VOWELS.has(word[i - 1] ?? '') && !VOWELS.has(word[i + 1] ?? '');
}

function nameNumbers(name: string) {
  let vowels = 0;
  let consonants = 0;
  for (const word of nameWords(name)) {
    for (let i = 0; i < word.length; i++) {
      if (isVowel(word, i)) vowels += letterValue(word[i]);
      else consonants += letterValue(word[i]);
    }
  }
  const total = vowels + consonants;
  return {
    soul: vowels ? reduceNumber(vowels) : null,
    personality: consonants ? reduceNumber(consonants) : null,
    expression: total ? reduceNumber(total) : null,
  };
}

function lifePath({ day, month, year }: BirthDate) {
  const digits = `${day}${month}${year}`.split('').map(Number);
  let n = digits.reduce((sum, d) => sum + d, 0);
  const steps = [`${digits.join('+')} = ${n}`];
  // Số chủ đạo kiểu Việt Nam giữ nguyên 10 và 11, chỉ rút gọn khi lớn hơn 11 (trừ 22, 33).
  while (n > 11 && n !== 22 && n !== 33) {
    const next = digitSum(n);
    steps.push(`${String(n).split('').join('+')} = ${next}`);
    n = next;
  }
  return { value: n, steps: steps.join(' → ') };
}

export function calculate(name: string, birth: BirthDate, today = new Date()): NumerologyResult {
  const lp = lifePath(birth);
  const currentYear = today.getFullYear();
  const counts = Array.from({ length: 10 }, () => 0);
  for (const d of `${birth.day}${birth.month}${birth.year}`) if (d !== '0') counts[Number(d)]++;

  const arrows: ArrowResult[] = [];
  for (const [id, line] of Object.entries(ARROW_LINES)) {
    if (line.every((d) => counts[d] > 0)) arrows.push({ id, full: true });
    else if (line.every((d) => counts[d] === 0)) arrows.push({ id, full: false });
  }

  return {
    lifePath: lp.value,
    lifePathSteps: lp.steps,
    dayNumber: reduceNumber(birth.day, [11, 22]),
    ...nameNumbers(name),
    personalYear: reduceNumber(digitSum(birth.day) + digitSum(birth.month) + digitSum(currentYear), []),
    currentYear,
    counts,
    arrows,
    missing: [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => counts[d] === 0),
  };
}
