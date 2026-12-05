// Gửi quà giả vào game đang chạy để thử log không cần live.
// npm run thu-qua -- "Tên người xem" ["Tên quà"] [xu] [số lượng] [link avatar https]
// Từ 20 xu thì có lệnh in avatar, ví dụ: npm run thu-qua -- "Lan" "Mũ" 99
const [name = 'Khách thử', gift = 'Hoa hồng', coins = '1', count = '1', avatar = ''] = process.argv.slice(2);
const port = Number(process.env.PORT) || 3021;
try {
  const res = await fetch(`http://127.0.0.1:${port}/api/test-gift`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, gift, coins: Number(coins), count: Number(count), avatar }),
  });
  console.log(res.ok ? `Đã gửi "${gift}" của "${name}"` : `Lỗi ${res.status}`);
} catch {
  console.log(`Game chưa chạy ở cổng ${port}. Bấm start.bat trước.`);
}
