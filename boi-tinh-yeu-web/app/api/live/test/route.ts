import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { liveHub } from '@/lib/tiktok/live-hub';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NAMES = ['Ngọc Trinh', 'Minh Tuấn', 'Bé Mèo', 'Hoàng Anh', 'Thu Hà', 'Quốc Bảo'];
const GIFTS: [string, number][] = [['Hoa hồng', 1], ['TikTok', 1], ['Kem', 1], ['Mũ', 99], ['Tim', 5], ['Nhẫn kim cương', 300]];

// Quà giả để thử dashboard khi chưa LIVE. Chỉ gửi tới các tab đang mở, không lưu.
export async function POST(request: NextRequest) {
  if (!(await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))) {
    return Response.json({ error: 'Chưa đăng nhập' }, { status: 401 });
  }
  const index = Math.floor(Math.random() * NAMES.length);
  const name = NAMES[index];
  const [giftName, diamonds] = GIFTS[Math.floor(Math.random() * GIFTS.length)];
  const id = `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  liveHub.publishGift({
    id,
    streakKey: id,
    userId: `70000000000000000${index + 1}`,
    uniqueId: `thu.${name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '').toLowerCase()}`,
    nickname: `${name} (thử)`,
    avatar: '',
    giftId: 'test',
    giftName,
    diamonds,
    count: 1 + Math.floor(Math.random() * 3),
    streaking: false,
    at: Date.now(),
  });
  return Response.json({ ok: true });
}
