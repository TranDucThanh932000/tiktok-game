import { ADVICE, CHALLENGES, CLOSINGS, FILLERS, HEADLINES, INTROS, PREDICTIONS, SCORE_LABELS, STRENGTHS } from './phrases.ts';

// Cùng hai tên (không phân biệt hoa/thường, dấu, thứ tự) luôn ra cùng một số và cùng lời phán.
// Thuật toán giống boi-tinh-yeu/public/js/love.js để bản web và bản LIVE ra cùng kết quả.
export function normalize(name: string): string {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function hash(text: string): number {
  let h = 0x811c9dc5;
  for (const ch of text) {
    h ^= ch.codePointAt(0)!;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // trộn thêm để hai tên gần giống nhau ra số khác xa nhau
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function pairKey(a: string, b: string): string | null {
  const x = normalize(a);
  const y = normalize(b);
  if (!x || !y) return null;
  return [x, y].sort().join('|');
}

export function lovePercent(a: string, b: string): number | null {
  const key = pairKey(a, b);
  return key === null ? null : hash(key) % 101;
}

export function tierOf(percent: number): number {
  if (percent >= 95) return 5;
  if (percent >= 80) return 4;
  if (percent >= 60) return 3;
  if (percent >= 40) return 2;
  if (percent >= 20) return 1;
  return 0;
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SubScore = { icon: string; label: string; value: number };

export type Reading = {
  // Khóa của cặp tên đã chuẩn hóa: hai lần bói cùng cặp có cùng key.
  key: string;
  percent: number;
  headline: string;
  scores: SubScore[];
  lines: string[];
};

// Dùng bộ số ngẫu nhiên riêng để thêm chỉ số không làm đổi lời phán của các cặp đã bói.
function subScores(key: string, percent: number): SubScore[] {
  const rand = mulberry32(hash(`${key}#scores`));
  const labels = [...SCORE_LABELS];
  for (let i = labels.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [labels[i], labels[j]] = [labels[j], labels[i]];
  }
  return labels.slice(0, 5).map(([icon, label]) => ({
    icon,
    label,
    value: Math.min(100, Math.max(0, Math.round(percent + (rand() * 2 - 1) * 25))),
  }));
}

export function readLove(a: string, b: string): Reading | null {
  const key = pairKey(a, b);
  if (key === null) return null;
  const percent = hash(key) % 101;
  const tier = tierOf(percent);
  const rand = mulberry32(hash(`${key}#dr.love`));
  const pick = <T,>(list: T[]): T => list[Math.floor(rand() * list.length)];

  const names: Record<string, string> = { a: a.trim(), b: b.trim() };
  const fill = (template: string) =>
    template.replace(/\{(\w+)\}/g, (match, slot: string) => {
      if (slot in names) return names[slot];
      if (slot === 'n') return String(1 + Math.floor(rand() * 99));
      return FILLERS[slot] ? pick(FILLERS[slot]) : match;
    });

  return {
    key,
    percent,
    headline: pick(HEADLINES[tier]),
    scores: subScores(key, percent),
    lines: [
      pick(INTROS[tier]),
      pick(STRENGTHS),
      pick(CHALLENGES),
      pick(ADVICE[tier]),
      pick(PREDICTIONS),
      pick(CLOSINGS[tier]),
    ].map(fill),
  };
}
