import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { parseChannel } from '@/lib/tiktok/channel';
import { liveHub } from '@/lib/tiktok/live-hub';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const unauthorized = () => Response.json({ error: 'Chưa đăng nhập' }, { status: 401 });

// Đặt kênh TikTok cần nối: { channel: "tinh.tam.2000" | "@tinh.tam.2000" | link TikTok }.
export async function POST(request: NextRequest) {
  if (!(await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))) return unauthorized();
  const body = (await request.json().catch(() => ({}))) as { channel?: string };
  const channel = parseChannel(String(body.channel ?? ''));
  if (!channel) return Response.json({ error: 'Tên kênh không hợp lệ' }, { status: 400 });
  await liveHub.setChannel(channel);
  return Response.json({ ok: true, channel });
}

// Ngắt kết nối và bỏ kênh.
export async function DELETE(request: NextRequest) {
  if (!(await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))) return unauthorized();
  await liveHub.setChannel('');
  return Response.json({ ok: true });
}
