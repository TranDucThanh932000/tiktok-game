# Bói Tình Yêu (Next.js)

Nhập tên của bạn và tên crush, trái tim đổ đầy tới số **%** hợp nhau, kèm một câu phán, 5 chỉ số phụ (hợp tính cách, độ chung thủy, mức độ ghen…) và 6 dòng đánh giá của Dr.Love (mở đầu, điểm cộng, thử thách, lời khuyên, dự đoán, lời kết).

- Cùng hai tên luôn ra cùng một số, cùng chỉ số phụ và cùng lời phán, dù gõ hoa/thường, có dấu hay không, đổi chỗ hai tên. Con số giống hệt bản LIVE trong `../boi-tinh-yeu`.
- Kho câu có khoảng 300 câu chia theo 6 mức điểm (`lib/phrases.ts`), thêm câu mới vào đúng mảng là xong. Chỉ số phụ lấy 5 trong 10 loại ở `SCORE_LABELS`.
- Hiệu ứng: tim đập kèm tiếng "thình thịch" lúc đang đo, tiếng "ting" khi ra kết quả, tim bay lên, từ **90%** trở lên có pháo hoa. Nút 🔊 ở góc để tắt/bật tiếng.
- Dưới game có **Vừa bói** (8 cặp gần nhất) và **Cặp hợp nhất** (top 5 theo %), bấm vào một cặp để xem lại. Chỉ lưu trên trang, F5 là mất.

Có thêm trang **Thần số học** (`/than-so-hoc`): nhập họ tên đầy đủ và ngày sinh dương lịch của một người để xem:

- **Số chủ đạo** (cộng mọi chữ số ngày sinh, rút gọn tới 2–11; giữ 22/4 và 33/6), kèm bước tính, tổng quan, điểm mạnh, điểm cần cải thiện, tình yêu, nghề hợp, lời khuyên.
- **Số ngày sinh**, **số linh hồn** (nguyên âm trong tên), **số tính cách** (phụ âm), **số sứ mệnh** (cả tên), **năm cá nhân** của năm hiện tại. Chữ Y là nguyên âm khi không đứng cạnh nguyên âm khác (Vy, My) và là phụ âm trong Huy, Thủy, Uyên, Yến.
- **Biểu đồ ngày sinh** 3×3, các mũi tên (đủ hoặc trống) và các số thiếu.
- Mọi thứ tính ngay trên trình duyệt, không gửi lên server, không lưu. Cách tính ở `lib/numerology.ts`, nội dung ở `lib/numerology-content.ts`.

Có thêm trang **Dashboard quà** (`/dashboard`): danh sách người tặng quà trong phiên LIVE TikTok (tên, @id, user id, tên quà, số lượng, xu). Server không lưu gì, tải lại trang (F5) là danh sách trống lại.

## Cài đặt

```powershell
npm.cmd install
Copy-Item .env.example .env   # rồi sửa .env
```

Trong `.env`:

| Biến | Ý nghĩa |
| --- | --- |
| `APP_USERNAME` | Tài khoản để vào web. Bỏ trống thì chỉ hỏi mật khẩu. |
| `APP_PASSWORD` | Mật khẩu để vào web (bắt buộc). |
| `AUTH_SECRET` | Chuỗi ngẫu nhiên dài để ký cookie đăng nhập. Đổi chuỗi này hoặc đổi mật khẩu là mọi người bị đăng xuất. |
| `TIKTOK_USERNAME` | Tài khoản TikTok đang LIVE để lấy quà cho dashboard. |

Đổi `.env` xong thì khởi động lại server.

## Chạy

```powershell
npm.cmd run build
npm.cmd start        # http://127.0.0.1:3040
```

Khi sửa code: `npm.cmd run dev`. Chạy test: `npm.cmd test`.

## Dashboard quà

- Mở `/dashboard` là server tự nối vào LIVE của `TIKTOK_USERNAME` (chưa live thì chờ và tự thử lại). Đóng hết tab dashboard 2 phút thì server ngắt kết nối.
- Quà combo (tặng liên tục) được gộp vào một dòng, nền vàng khi combo còn đang chạy.
- Ô tìm kiếm lọc theo tên, @id, user id hoặc tên quà. **Xóa danh sách** chỉ xóa trên tab đang mở.
- **Gửi quà thử** tạo một quà giả (tên có chữ "thử") tới mọi tab dashboard đang mở, để thử khi chưa LIVE.
