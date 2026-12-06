import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { liveHub } from '@/lib/tiktok/live-hub';
import { TEST_NAMES } from '@/lib/test-viewers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const GIFTS: [string, number][] = [['Hoa hồng', 1], ['TikTok', 1], ['Kem', 1], ['Tim', 5], ['Mũ', 99], ['Nhẫn kim cương', 300]];

const viewerOf = (index: number) => {
  const name = TEST_NAMES[index];
  return {
    userId: `70000000000000000${index + 1}`,
    uniqueId: `thu.${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '').toLowerCase()}`,
    nickname: `${name} (thử)`,
    avatar: '',
  };
};

// Quà/bình luận giả để thử khi chưa LIVE. Chỉ gửi tới các tab đang mở, không lưu.
// Body (không bắt buộc): { kind: 'comment', viewer, text } hoặc { kind: 'gift', viewer, coins }.
export async function POST(request: NextRequest) {
  if (!(await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))) {
    return Response.json({ error: 'Chưa đăng nhập' }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { kind?: string; viewer?: number; text?: string; coins?: number };
  const index =
    Number.isInteger(body.viewer) && body.viewer! >= 0 && body.viewer! < TEST_NAMES.length
      ? body.viewer!
      : Math.floor(Math.random() * TEST_NAMES.length);
  const viewer = viewerOf(index);
  const id = `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  if (body.kind === 'comment') {
    const text = String(body.text ?? '').trim().slice(0, 200);
    if (!text) return Response.json({ error: 'Thiếu nội dung bình luận' }, { status: 400 });
    liveHub.publishComment({ id: `c:${id}`, ...viewer, text, at: Date.now() });
    return Response.json({ ok: true });
  }

  const coins = Math.trunc(Number(body.coins));
  let giftName: string;
  let diamonds: number;
  let count: number;
  if (coins > 0) {
    giftName = GIFTS.find(([, d]) => d === coins)?.[0] ?? `Quà ${coins} xu`;
    diamonds = Math.min(coins, 100_000);
    count = 1;
  } else {
    [giftName, diamonds] = GIFTS[Math.floor(Math.random() * GIFTS.length)];
    count = 1 + Math.floor(Math.random() * 3);
  }
  liveHub.publishGift({ id, streakKey: id, ...viewer, giftId: 'test', giftName, diamonds, count, streaking: false, at: Date.now() });
  return Response.json({ ok: true });
}
