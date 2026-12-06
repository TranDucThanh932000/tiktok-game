import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGiftNormalizer } from '../lib/tiktok/gifts.ts';
import { parseChannel } from '../lib/tiktok/channel.ts';

test('nhận tên kênh dạng tên, @tên hoặc link TikTok', () => {
  for (const input of ['tinh.tam.2000', '@tinh.tam.2000', ' @Tinh.Tam.2000 ', 'https://www.tiktok.com/@tinh.tam.2000/live', 'tiktok.com/@tinh.tam.2000?lang=vi']) {
    assert.equal(parseChannel(input), 'tinh.tam.2000', input);
  }
  for (const bad of ['', '@', 'tinh tam', 'tình.tâm', 'a'.repeat(25)]) assert.equal(parseChannel(bad), null, bad);
});

const packet = (msgId: string, repeatCount: number, repeatEnd = 0) => ({
  common: { msgId, createTime: String(Date.now()) },
  user: { id: '6801', uniqueId: 'ngoctrinh', nickname: 'Ngọc Trinh' },
  giftId: 5655,
  giftType: 1,
  groupId: '99',
  repeatCount,
  repeatEnd,
  giftDetails: { name: 'Hoa hồng', diamondCount: 1, type: 1 },
});

test('quà combo chỉ tính phần tăng thêm, gói kết thúc lặp lại không tính thêm', () => {
  const n = createGiftNormalizer();
  const counts = [packet('1', 1), packet('2', 3), packet('3', 5, 1), packet('4', 5, 1)].map((p) => n.gift(p));
  assert.deepEqual(counts.map((g) => g?.count ?? 0), [1, 2, 2, 0]);
  assert.equal(new Set(counts.filter(Boolean).map((g) => g!.streakKey)).size, 1);
  assert.equal(counts[2]?.streaking, false);
  assert.deepEqual(
    { userId: counts[0]?.userId, uniqueId: counts[0]?.uniqueId, nickname: counts[0]?.nickname, giftName: counts[0]?.giftName },
    { userId: '6801', uniqueId: 'ngoctrinh', nickname: 'Ngọc Trinh', giftName: 'Hoa hồng' },
  );
});
