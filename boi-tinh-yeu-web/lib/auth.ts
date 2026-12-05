// Đăng nhập bằng tài khoản/mật khẩu trong .env. Cookie chứa hạn dùng + chữ ký HMAC; khóa ký gồm cả
// mật khẩu nên đổi APP_PASSWORD hoặc AUTH_SECRET là mọi phiên cũ hết hiệu lực.
// Dùng Web Crypto để chạy được cả trong proxy lẫn route/server action.

export const SESSION_COOKIE = 'btv_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

const encoder = new TextEncoder();

export function authConfigured(): boolean {
  return Boolean(process.env.APP_PASSWORD);
}

export function usernameRequired(): boolean {
  return Boolean(process.env.APP_USERNAME);
}

async function sign(message: string): Promise<string> {
  const secret = `${process.env.AUTH_SECRET ?? ''}|${process.env.APP_USERNAME ?? ''}|${process.env.APP_PASSWORD ?? ''}`;
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(mac), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkCredentials(username: string, password: string): Promise<boolean> {
  if (!authConfigured()) return false;
  // So sánh chữ ký thay vì chuỗi gốc để thời gian so sánh không lộ độ dài/nội dung mật khẩu.
  const [givenUser, wantUser, givenPass, wantPass] = await Promise.all([
    sign(`user:${usernameRequired() ? username.trim() : ''}`),
    sign(`user:${process.env.APP_USERNAME ?? ''}`),
    sign(`pass:${password}`),
    sign(`pass:${process.env.APP_PASSWORD}`),
  ]);
  return safeEqual(givenUser, wantUser) && safeEqual(givenPass, wantPass);
}

export async function createSessionToken(): Promise<string> {
  const expires = Date.now() + SESSION_MAX_AGE * 1000;
  return `${expires}.${await sign(`session:${expires}`)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token || !authConfigured()) return false;
  const [expires, mac] = token.split('.');
  if (!/^\d+$/.test(expires ?? '') || Number(expires) < Date.now() || !mac) return false;
  return safeEqual(mac, await sign(`session:${expires}`));
}

// Chỉ cho quay lại đường dẫn nội bộ, tránh bị lợi dụng để chuyển hướng sang trang lạ.
export function safeNextPath(value: unknown): string {
  const next = typeof value === 'string' ? value : '';
  return next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}
