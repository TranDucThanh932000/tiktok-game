import type { NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth';
import { liveHub, type LiveMessage } from '@/lib/tiktok/live-hub';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Server-Sent Events: đẩy trạng thái kết nối và từng lượt quà xuống dashboard.
export async function GET(request: NextRequest) {
  if (!(await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value))) {
    return new Response('Chưa đăng nhập', { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const write = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };
      write('retry: 3000\n\n');
      // Chỉ chế độ tự động cần bình luận (?comments=1); dashboard quà không nhận để đỡ tốn băng thông.
      const withComments = request.nextUrl.searchParams.has('comments');
      const unsubscribe = liveHub.subscribe((message: LiveMessage) => {
        if (message.type === 'comment' && !withComments) return;
        write(`data: ${JSON.stringify(message)}\n\n`);
      });
      const ping = setInterval(() => write(': ping\n\n'), 20_000);
      cleanup = () => {
        cleanup = () => {};
        clearInterval(ping);
        unsubscribe();
      };
      request.signal.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
