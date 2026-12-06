import { createHash } from 'node:crypto';

// Chuyển gói WebcastGiftMessage của tiktok-live-connector 2.x thành sự kiện quà gọn cho dashboard.
// Port phần quà từ shared/tiktok-events.mjs (Next không import được file ngoài thư mục project).

export type GiftEvent = {
  id: string;
  // Quà combo gửi nhiều gói cho cùng một chuỗi: dashboard gộp các gói cùng streakKey vào một dòng.
  streakKey: string;
  userId: string;
  uniqueId: string;
  nickname: string;
  avatar: string;
  giftId: string;
  giftName: string;
  diamonds: number;
  count: number;
  streaking: boolean;
  at: number;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

const clean = (text: unknown, max: number) =>
  Array.from(String(text ?? '').replace(/\s+/g, ' ').trim()).slice(0, max).join('');

function safeImageUrl(value: unknown): string {
  try {
    const url = new URL(String(value));
    return url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

function userOf(user: Raw) {
  const id = user?.id != null ? String(user.id) : String(user?.userId ?? '');
  const uniqueId = clean(user?.displayId ?? user?.uniqueId, 32);
  const nickname = clean(user?.nickname, 40) || uniqueId;
  const urls: string[] = [
    ...(user?.avatarMedium?.urlList ?? []),
    ...(user?.avatarThumb?.urlList ?? []),
    ...(user?.avatarLarge?.urlList ?? []),
    ...(user?.profilePicture?.urls ?? []),
  ];
  // Trình duyệt không vẽ được HEIC, TikTok đôi khi để HEIC lên đầu.
  const avatar = safeImageUrl(urls.find((url) => !/\.heic\b/i.test(url)) ?? urls[0] ?? '');
  return { userId: id && id !== '0' ? id : '', uniqueId, nickname: nickname || 'Ẩn danh', avatar };
}

function eventTime(common: Raw, receivedAt: number): number {
  let t = Number(common?.createTime) || 0;
  if (t > 0 && t < 1e12) t *= 1000;
  return t > 0 && Math.abs(t - receivedAt) < 24 * 3600_000 ? t : receivedAt;
}

export type CommentEvent = {
  id: string;
  userId: string;
  uniqueId: string;
  nickname: string;
  avatar: string;
  text: string;
  at: number;
};

export function commentOf(raw: Raw, now = Date.now()): CommentEvent | null {
  const text = clean(raw?.comment ?? raw?.content, 200);
  if (!text) return null;
  const user = userOf(raw?.user);
  const msgId = raw?.common?.msgId != null ? String(raw.common.msgId) : '';
  const id =
    msgId && msgId !== '0'
      ? msgId
      : `h${createHash('sha1')
          .update(JSON.stringify([raw?.user?.id ?? '', raw?.common?.createTime ?? '', text]))
          .digest('hex')
          .slice(0, 20)}`;
  return { id: `c:${id}`, ...user, text, at: eventTime(raw?.common, now) };
}

export function createGiftNormalizer(now: () => number = Date.now) {
  // Quà combo gửi lại tổng đang chạy theo (người, quà, nhóm); chỉ phần tăng thêm là quà mới.
  const streaks = new Map<string, { repeat: number; ended: boolean; at: number }>();

  return {
    gift(raw: Raw): GiftEvent | null {
      const receivedAt = now();
      const extra = raw?.extendedGiftInfo ?? {};
      const gift = raw?.giftDetails ?? raw?.gift ?? extra;
      const giftId = String(raw?.giftId ?? gift.id ?? '');
      const repeat = Math.max(1, Math.trunc(Number(raw?.repeatCount) || 1));
      if (!Number.isSafeInteger(repeat)) return null;
      const combo = Number(raw?.giftType ?? gift.type ?? gift.giftType ?? extra.type) === 1;
      const ended = Number(raw?.repeatEnd) === 1;
      const user = userOf(raw?.user);
      const msgId = raw?.common?.msgId != null ? String(raw.common.msgId) : '';
      const id =
        msgId && msgId !== '0'
          ? msgId
          : `h${createHash('sha1')
              .update(JSON.stringify([raw?.user?.id ?? '', raw?.common?.createTime ?? '', giftId, repeat, raw?.groupId, ended]))
              .digest('hex')
              .slice(0, 20)}`;

      let count = repeat;
      let streakKey = id;
      if (combo) {
        const key = `${user.userId || user.uniqueId}:${giftId}:${raw?.groupId ?? ''}`;
        for (const [k, s] of streaks) if (receivedAt - s.at > 5 * 60_000) streaks.delete(k);
        const previous = streaks.get(key);
        const hasGroup = raw?.groupId != null && String(raw.groupId) !== '0' && String(raw.groupId) !== '';
        const restarted = !hasGroup && Boolean(previous?.ended) && !ended;
        const highWater = restarted ? 0 : previous?.repeat ?? 0;
        count = Math.max(0, repeat - highWater);
        streaks.delete(key);
        streaks.set(key, {
          repeat: Math.max(highWater, repeat),
          ended: ended || (!restarted && Boolean(previous?.ended)),
          at: receivedAt,
        });
        if (streaks.size > 20_000) streaks.delete(streaks.keys().next().value!);
        streakKey = key;
      }
      if (count <= 0) return null;

      return {
        id,
        streakKey,
        ...user,
        giftId,
        giftName: clean(gift.name || gift.giftName || extra.name, 40) || `Quà #${giftId}`,
        diamonds: Math.max(0, Number(gift.diamondCount || extra.diamond_count || extra.diamondCount) || 0),
        count,
        streaking: combo && !ended,
        at: eventTime(raw?.common, receivedAt),
      };
    },

    // Phòng LIVE mới thì nhóm combo cũng mới.
    reset() {
      streaks.clear();
    },
  };
}
