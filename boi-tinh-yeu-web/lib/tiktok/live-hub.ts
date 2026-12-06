import { commentOf, createGiftNormalizer, type CommentEvent, type GiftEvent } from './gifts';

// Một kết nối TikTok LIVE dùng chung cho mọi tab dashboard. Server không lưu quà: quà chỉ được đẩy
// thẳng tới các tab đang mở, tab mở sau (hoặc F5) bắt đầu với danh sách trống.
// Kết nối mở khi có tab đầu tiên và đóng sau IDLE_MS nếu không còn tab nào.

export type LiveStatus = {
  state: 'off' | 'waiting' | 'connected' | 'error';
  text: string;
  username: string;
  roomId?: string;
};

export type LiveMessage =
  | { type: 'status'; status: LiveStatus }
  | { type: 'gift'; gift: GiftEvent }
  | { type: 'comment'; comment: CommentEvent };

type Listener = (message: LiveMessage) => void;

const IDLE_MS = 2 * 60_000;
const RECONNECT_MS = 10_000;
const RETRY_MS = 30_000;

class LiveHub {
  private listeners = new Set<Listener>();
  private status: LiveStatus = { state: 'off', text: 'Chưa kết nối', username: '' };
  private conn: any = null;
  private session = 0;
  private abort: AbortController | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  private roomId = '';
  private normalizer = createGiftNormalizer();
  private seen = new Set<string>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    clearTimeout(this.idleTimer);
    listener({ type: 'status', status: this.status });
    if (!this.conn) void this.start();
    return () => {
      if (!this.listeners.delete(listener) || this.listeners.size) return;
      clearTimeout(this.idleTimer);
      this.idleTimer = setTimeout(() => void this.stop(), IDLE_MS);
    };
  }

  publishGift(gift: GiftEvent) {
    if (this.remember(gift.id)) this.broadcast({ type: 'gift', gift });
  }

  publishComment(comment: CommentEvent) {
    if (this.remember(comment.id)) this.broadcast({ type: 'comment', comment });
  }

  // Trả về false nếu đã gặp id này (gói lặp lại khi kết nối lại).
  private remember(id: string): boolean {
    if (this.seen.has(id)) return false;
    this.seen.add(id);
    if (this.seen.size > 10_000) this.seen.delete(this.seen.values().next().value!);
    return true;
  }

  private broadcast(message: LiveMessage) {
    for (const listener of this.listeners) {
      try {
        listener(message);
      } catch (err) {
        console.error('[TikTok] Không gửi được tới dashboard:', err);
      }
    }
  }

  private setStatus(state: LiveStatus['state'], text: string, roomId?: string) {
    this.status = { state, text, username: this.username(), roomId };
    console.log(`[TikTok] ${text}`);
    this.broadcast({ type: 'status', status: this.status });
  }

  private username() {
    return (process.env.TIKTOK_USERNAME ?? '').trim().replace(/^@/, '');
  }

  private async start() {
    const username = this.username();
    if (!username) {
      this.setStatus('error', 'Chưa đặt TIKTOK_USERNAME trong file .env');
      return;
    }
    const session = ++this.session;
    const { TikTokLiveConnection, WebcastEvent, ControlEvent } = await import('tiktok-live-connector');
    if (session !== this.session) return;

    const conn = new TikTokLiveConnection(username, { processInitialData: false });
    this.conn = conn;
    this.abort = new AbortController();

    conn.on(WebcastEvent.GIFT, (raw: unknown) => {
      try {
        const gift = this.normalizer.gift(raw);
        if (gift) this.publishGift(gift);
      } catch (err) {
        console.error('[TikTok] Không đọc được quà:', err);
      }
    });
    conn.on(WebcastEvent.CHAT, (raw: unknown) => {
      try {
        const comment = commentOf(raw);
        if (comment) this.publishComment(comment);
      } catch (err) {
        console.error('[TikTok] Không đọc được bình luận:', err);
      }
    });
    conn.on(WebcastEvent.STREAM_END, () => {
      if (session === this.session) this.retry(session, RETRY_MS, `@${username} đã kết thúc live`);
    });
    conn.on(ControlEvent.ERROR, (err: any) => console.error('[TikTok]', err?.message ?? err));
    conn.on(ControlEvent.DISCONNECTED, () => {
      if (session === this.session) this.retry(session, RECONNECT_MS, 'Mất kết nối TikTok');
    });

    void this.run(session);
  }

  private retry(session: number, ms: number, reason: string) {
    this.setStatus('waiting', `${reason}, thử lại sau ${ms / 1000} giây`);
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.run(session), ms);
  }

  private async run(session: number) {
    const conn = this.conn;
    if (session !== this.session || !conn || this.busy || conn.isConnected) return;
    const username = this.username();
    this.busy = true;
    try {
      this.setStatus('waiting', `Đang chờ @${username} lên live...`);
      await conn.waitUntilLive(30, this.abort?.signal);
      if (session !== this.session) return;
      const state = await conn.connect();
      if (session !== this.session) return;
      if (state.roomId !== this.roomId) {
        this.roomId = state.roomId;
        this.normalizer.reset();
        this.seen.clear();
      }
      this.setStatus('connected', `Đã kết nối live @${username}`, state.roomId);
    } catch (err: any) {
      if (session === this.session) this.retry(session, RETRY_MS, `Lỗi: ${err?.message ?? err}`);
    } finally {
      this.busy = false;
    }
  }

  private async stop() {
    if (this.listeners.size) return;
    this.session++;
    clearTimeout(this.retryTimer);
    this.abort?.abort();
    const conn = this.conn;
    this.conn = null;
    this.busy = false;
    this.status = { state: 'off', text: 'Đã ngắt kết nối vì không còn ai mở dashboard', username: this.username() };
    console.log(`[TikTok] ${this.status.text}`);
    try {
      if (conn?.isConnected) await conn.disconnect();
    } catch (err) {
      console.error('[TikTok] Lỗi khi ngắt kết nối:', err);
    }
  }
}

// Giữ một hub duy nhất qua các lần hot-reload khi chạy dev.
const globalForHub = globalThis as unknown as { __btvLiveHub?: LiveHub };
export const liveHub = (globalForHub.__btvLiveHub ??= new LiveHub());
