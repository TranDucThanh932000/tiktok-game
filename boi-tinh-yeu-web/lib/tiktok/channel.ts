// Tên kênh TikTok (uniqueId): chữ, số, dấu chấm, gạch dưới; tối đa 24 ký tự.
// Nhận "tinh.tam.2000", "@tinh.tam.2000" hoặc link "https://www.tiktok.com/@tinh.tam.2000/live".
export function parseChannel(input: string): string | null {
  let value = String(input ?? '').trim();
  const fromUrl = value.match(/tiktok\.com\/@([^/?#\s]+)/i);
  if (fromUrl) value = fromUrl[1];
  value = value.replace(/^@/, '').toLowerCase();
  return /^[a-z0-9._]{2,24}$/.test(value) ? value : null;
}
