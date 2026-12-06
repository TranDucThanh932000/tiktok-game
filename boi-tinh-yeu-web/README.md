# Bói Tình Yêu (Next.js)

Nhập tên của bạn và tên crush, trái tim đổ đầy tới số **%** hợp nhau, kèm một câu phán, 5 chỉ số phụ (hợp tính cách, độ chung thủy, mức độ ghen…) và 6 dòng đánh giá của Dr.Love (mở đầu, điểm cộng, thử thách, lời khuyên, dự đoán, lời kết).

- Cùng hai tên luôn ra cùng một số, cùng chỉ số phụ và cùng lời phán, dù gõ hoa/thường, có dấu hay không, đổi chỗ hai tên. Con số giống hệt bản LIVE trong `../boi-tinh-yeu`.
- Kho câu có khoảng 300 câu chia theo 6 mức điểm (`lib/phrases.ts`), thêm câu mới vào đúng mảng là xong. Chỉ số phụ lấy 5 trong 10 loại ở `SCORE_LABELS`.
- Hiệu ứng: tim đập kèm tiếng "thình thịch" lúc đang đo, tiếng "ting" khi ra kết quả, tim bay lên, từ **90%** trở lên có pháo hoa. Nút 🔊 ở góc để tắt/bật tiếng.
- Dưới game có **Vừa bói** (8 cặp gần nhất) và **Cặp hợp nhất** (top 5 theo %), bấm vào một cặp để xem lại. Chỉ lưu trên trang, F5 là mất.

### Kết nối LIVE

Màn **📡 Kết nối LIVE** (`/ket-noi`): nhập tên kênh TikTok (`tinh.tam.2000`, `@tinh.tam.2000` hoặc dán link `tiktok.com/@.../live`) rồi bấm **Kết nối**.
- Kênh chưa LIVE thì server tự chờ, 15 giây kiểm tra một lần, lên LIVE là tự nối. Trạng thái hiện ngay trên màn (vàng: đang chờ, xanh: đã kết nối, đỏ: chưa kết nối/lỗi).
- Đã kết nối thì có nút vào thẳng Bói tình yêu hoặc Dashboard quà. Nút **Ngắt** để bỏ kênh.
- Kênh chỉ nhớ trong bộ nhớ server: khởi động lại server thì vào màn này bấm Kết nối lại (ô nhập được điền sẵn kênh lần trước).
- Chế độ tự động, dashboard quà đều dùng chung kết nối này. Chưa nhập kênh thì khung tự động báo "Chưa nhập kênh TikTok → Kết nối LIVE".

### Chế độ tự động (đọc bình luận LIVE)

Tích ô **Tự động đọc bình luận LIVE** trên trang Bói tình yêu. Trang chuyển sang **khung LIVE dọc 9:16**:
- Khung vẽ ở 540×960 rồi phóng to/thu nhỏ vừa khít cửa sổ, hai bên là nền tối nếu cửa sổ rộng hơn.
- Thanh điều hướng, lịch sử và nút bấm được ẩn. Trang không cuộn, chỉ vùng kết quả cuộn bên trong khung.
- Mở cửa sổ 9:16 riêng để đưa vào LIVE Studio/OBS: `npm.cmd run window` (sau khi `npm.cmd start`). Lần đầu cần đăng nhập trong cửa sổ đó.

Trang nối vào LIVE của kênh đã nhập ở màn **Kết nối LIVE**, đọc bình luận, tự điền vào ô tên và tự bói lần lượt từng người trong hàng chờ (có avatar, số thứ tự, loại bói, số xu).

- **Cú pháp bình luận:**
  - Bói tên: `Tên 1 + Tên 2`. Ở giữa dùng dấu nào cũng được (`+ - x , . / & ❤ 😍 <3`, chữ `và`). Màn hình chỉ ghi hướng dẫn `Tên 1 + Tên 2`.
  - Thần số học: `Họ tên dd/mm/yyyy`, ví dụ `Nguyễn Văn An 12/05/1995` hoặc `Lê Vy sinh ngày 1-2-2000`.
- **Ưu tiên:**
  - Người tặng quà luôn đứng trước, ai tặng trước làm trước.
  - Xét giá **từng món quà**, không cộng dồn: quà **dưới 10 💎** là bói tên, quà **từ 10 💎** là thần số học.
  - Mỗi người giữ tối đa một chỗ cho mỗi loại (một bói tên, một thần số học). Tặng thêm cùng loại khi chưa tới lượt thì không xếp thêm.
  - Một chuỗi combo (bấm tặng liên tục cùng một quà) chỉ tính là một lần tặng.
  - Người không tặng quà chỉ được bói tên miễn phí, xếp sau (tối đa 30 người, mỗi người một chỗ).
- **Tặng quà mà chưa bình luận:**
  - Dùng bình luận đúng cú pháp gần nhất trong 5 phút trước đó.
  - Chưa có thì avatar mờ kèm "⏳ chờ bình luận" và không chặn người sau. Bình luận sau đó sẽ được dùng.
  - Bình luận đã được bói thì lần tặng sau phải bình luận lại.
- Mỗi lượt bói tên giữ kết quả **5 giây** sau khi trái tim đổ xong. Lượt thần số học đổi tiêu đề khung thành "Thần Số Học", tự điền họ tên + ngày sinh vào ô, khoảng 1 giây sau ra kết quả và giữ **10 giây** (`LOVE_HOLD_MS`, `NUMEROLOGY_TYPING_MS`, `NUMEROLOGY_HOLD_MS` trong `components/LoveGame.tsx`).
- **Tự cuộn vùng kết quả** theo lượt:
  - Bói tên: đầu lượt về đầu (thấy ô tên và trái tim), ra kết quả thì cuộn chậm xuống tới dòng nhận xét cuối.
  - Thần số học: cuộn từ đầu tới cuối kết quả trong 10 giây.
  - Lăn chuột hoặc vuốt thì dừng cuộn của lượt đó.
- Bảng giá nhỏ (1 💎 Bói tình yêu, 10 💎 Thần số học) hiện cạnh hàng chờ.
- Hàng chờ chỉ nằm trên trang, F5 là mất. Bỏ tích là dừng ngay và nhập tay lại được.
- **Thử không cần LIVE**: hiện ở góc trái dưới, bên ngoài khung 9:16, khi cửa sổ đủ rộng (ví dụ mở trang trong trình duyệt thường trên máy tính). Chọn người xem giả rồi gửi bình luận hoặc bấm Tặng 1 💎 / 10 💎.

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

Kênh TikTok không đặt trong `.env` mà nhập ở màn **Kết nối LIVE** (`/ket-noi`).

Đổi `.env` xong thì khởi động lại server.

## Chạy

```powershell
npm.cmd run build
npm.cmd start        # http://127.0.0.1:3040
```

Khi sửa code: `npm.cmd run dev`. Chạy test: `npm.cmd test`.

## Dashboard quà

- Dashboard dùng chung kết nối với màn **Kết nối LIVE**. Đóng hết các trang đang nghe LIVE 2 phút thì server tạm ngắt, mở lại là tự nối lại kênh cũ.
- Quà combo (tặng liên tục) được gộp vào một dòng, nền vàng khi combo còn đang chạy.
- Ô tìm kiếm lọc theo tên, @id, user id hoặc tên quà. **Xóa danh sách** chỉ xóa trên tab đang mở.
- **Gửi quà thử** tạo một quà giả (tên có chữ "thử") tới mọi tab dashboard đang mở, để thử khi chưa LIVE.
