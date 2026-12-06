import { nameWords, parseBirthDate, type BirthDate } from './numerology.ts';

// Chế độ tự động: đọc bình luận LIVE thành yêu cầu bói và xếp hàng.
//   - Người tặng quà luôn đứng trước, ai tặng trước làm trước. Quà dưới 10 xu: bói tên, từ 10 xu: thần số học
//     (xét giá từng món quà, không cộng dồn).
//   - Người không tặng quà chỉ được bói tên, xếp sau tất cả người tặng quà.
//   - Tặng quà thì lấy bình luận đúng cú pháp gần nhất trong 5 phút trước đó; chưa có thì chờ bình luận
//     (không chặn những người sau).

export const NUMEROLOGY_COINS = 10;
export const RECENT_MS = 5 * 60_000;
const MAX_FREE = 30;
const MAX_GIFTS = 200;

export type LoveRequest = { kind: 'love'; a: string; b: string };
export type NumerologyRequest = { kind: 'numerology'; name: string; birth: BirthDate };
export type AutoRequest = LoveRequest | NumerologyRequest;

export type Viewer = { key: string; nickname: string; uniqueId: string; avatar: string };

export type QueueEntry = {
  id: number;
  viewer: Viewer;
  kind: AutoRequest['kind'];
  coins: number;
  request: AutoRequest | null;
  at: number;
};

const DATE = /(^|\D)(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4})(?!\d)/;
const BIRTH_WORDS = /(?<!\p{L})(?:ngày sinh|sinh ngày|ngay sinh|sinh ngay|sinh|ns|sn)(?!\p{L})/giu;
// Dấu câu thường gặp trong câu nói bình thường; có chúng ở giữa thì không coi là cặp tên.
const SENTENCE_PUNCTUATION = /[,.!?;:…"“”'()]/;
const NAME_SEPARATOR = /[^\p{L}\p{N}\s]+|\s+(?:và|va|x|and|with)\s+/iu;

function cleanText(text: string): string {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/[\u200d\u20e3\ufe0e\ufe0f]/g, '')
    .replace(/<3+/g, ' ♥ ')
    .replace(/\s+/g, ' ')
    .trim();
}

// "Tên 1 + Tên 2" (dấu nào ở giữa cũng được) → bói tên; "Họ tên 12/05/1995" → thần số học.
export function parseComment(text: string, today = new Date()): AutoRequest | null {
  const value = cleanText(text);
  const date = value.match(DATE);
  if (date) {
    const birth = parseBirthDate(`${date[2]}/${date[3]}/${date[4]}`, today);
    if (!birth) return null;
    const name = value
      .replace(date[0], date[1])
      .replace(BIRTH_WORDS, ' ')
      .replace(/[^\p{L}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const words = nameWords(name).length;
    if (!words || words > 6 || name.length > 60) return null;
    return { kind: 'numerology', name, birth };
  }

  const trimmed = value.replace(/^[\s.!?…]+|[\s.!?…]+$/g, '');
  if (SENTENCE_PUNCTUATION.test(trimmed)) return null;
  const parts = trimmed
    .split(NAME_SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length !== 2) return null;
  for (const part of parts) {
    if (!/\p{L}/u.test(part) || Array.from(part).length > 30 || part.split(' ').length > 5) return null;
  }
  return { kind: 'love', a: parts[0], b: parts[1] };
}

export const kindForCoins = (coins: number): AutoRequest['kind'] => (coins >= NUMEROLOGY_COINS ? 'numerology' : 'love');

type Recent = Partial<Record<AutoRequest['kind'], { request: AutoRequest; at: number }>>;

export class AutoQueue {
  private gifts: QueueEntry[] = [];
  private free: QueueEntry[] = [];
  private recent = new Map<string, Recent>();
  private seq = 0;
  private now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  list(): QueueEntry[] {
    return [...this.gifts, ...this.free];
  }

  get size(): number {
    return this.gifts.length + this.free.length;
  }

  // Trả về true nếu hàng chờ thay đổi.
  comment(viewer: Viewer, text: string): boolean {
    const request = parseComment(text, new Date(this.now()));
    if (!request) return false;
    const at = this.now();
    const recent = this.recent.get(viewer.key) ?? {};
    recent[request.kind] = { request, at };
    this.recent.delete(viewer.key);
    this.recent.set(viewer.key, recent);
    if (this.recent.size > 5_000) this.recent.delete(this.recent.keys().next().value!);

    const gift = this.gifts.find((e) => e.viewer.key === viewer.key && e.kind === request.kind);
    if (gift) {
      gift.request = request;
      gift.viewer = viewer;
      return true;
    }
    if (request.kind !== 'love' || this.gifts.some((e) => e.viewer.key === viewer.key && e.kind === 'love')) return false;
    const free = this.free.find((e) => e.viewer.key === viewer.key);
    if (free) {
      free.request = request;
      free.viewer = viewer;
      return true;
    }
    if (this.free.length >= MAX_FREE) return false;
    this.free.push({ id: ++this.seq, viewer, kind: 'love', coins: 0, request, at });
    return true;
  }

  // `coins` là giá của món quà vừa tặng (không cộng dồn): dưới 10 xu bói tên, từ 10 xu thần số học.
  // Mỗi người giữ tối đa một chỗ cho mỗi loại; tặng thêm cùng loại khi chưa tới lượt thì không xếp thêm.
  gift(viewer: Viewer, coins: number): boolean {
    if (!(coins > 0)) return false;
    const kind = kindForCoins(coins);
    const entry = this.gifts.find((e) => e.viewer.key === viewer.key && e.kind === kind);
    if (entry) {
      entry.viewer = viewer;
      return false;
    }
    if (this.gifts.length >= MAX_GIFTS) return false;
    if (kind === 'love') this.free = this.free.filter((e) => e.viewer.key !== viewer.key);
    this.gifts.push({ id: ++this.seq, viewer, kind, coins, request: this.recentRequest(viewer.key, kind), at: this.now() });
    return true;
  }

  // Lượt tiếp theo: người tặng quà đã có bình luận, rồi mới tới người không tặng.
  next(): QueueEntry | null {
    const index = this.gifts.findIndex((e) => e.request);
    const entry = index >= 0 ? this.gifts.splice(index, 1)[0] : this.free.shift() ?? null;
    if (entry) {
      // Bình luận đã dùng thì thôi, lần tặng sau cần bình luận mới.
      const recent = this.recent.get(entry.viewer.key);
      if (recent?.[entry.kind]?.request === entry.request) delete recent[entry.kind];
    }
    return entry;
  }

  private recentRequest(key: string, kind: AutoRequest['kind']): AutoRequest | null {
    const recent = this.recent.get(key)?.[kind];
    return recent && this.now() - recent.at <= RECENT_MS ? recent.request : null;
  }
}
