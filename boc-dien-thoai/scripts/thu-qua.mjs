// Gửi quà giả vào game đang chạy để thử không cần live.
// npm run thu-qua -- "Tên người xem" [xu] [số lượng]
const [name = 'Khách thử', coins = '1', count = '1'] = process.argv.slice(2);
const port = Number(process.env.PORT) || 3020;
try {
  const res = await fetch(`http://127.0.0.1:${port}/api/test-gift`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, coins: Number(coins), count: Number(count) }),
  });
  console.log(res.ok ? `Đã gửi quà ${coins} xu của "${name}"` : `Lỗi ${res.status}`);
} catch {
  console.log(`Game chưa chạy ở cổng ${port}. Bấm start.bat trước.`);
}
