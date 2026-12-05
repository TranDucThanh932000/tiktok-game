# Bói Tình Yêu

Gõ tên mình và tên người ấy, bấm **Enter**: trái tim giữa màn hình đập nhanh, nước dâng lên tới số **%** hợp nhau, kèm một câu phán và tim bay ra.

- Cùng hai tên luôn ra cùng một số, dù gõ hoa/thường, có dấu hay không, đổi chỗ hai tên.
- 4 cặp vừa bói hiện ở cuối màn hình.

## Chạy

Bấm đúp `start.bat`. Nó mở cửa sổ server (nối TikTok LIVE) và cửa sổ game 9:16 tại <http://127.0.0.1:3021>. Trong LIVE Studio/OBS, thêm nguồn là cửa sổ game.

## Phím

- **Enter** ở ô đầu: sang ô sau (nếu ô sau còn trống), đủ hai tên thì bói luôn.
- **Esc**: xóa hai ô, gõ lại từ đầu.
- Bói xong, chữ trong ô đầu được bôi đen sẵn, gõ tên mới là thay luôn.

## Log quà

Ai gửi quà trên LIVE thì tên người gửi và tên quà được ghi ở hai chỗ:

- **Cửa sổ server** (cửa sổ đen `Boi Tinh Yeu - server`): `[Quà 16:50:31] Ngọc Trinh (@ngoctrinh) → Hoa hồng x3 (1 xu)`.
- **Tab Console** của cửa sổ game: bấm **F12** → **Console**. Mở trang sau khi đã có quà thì 50 quà gần nhất vẫn hiện, ghi chú `[trước khi mở trang]`.

Quà chỉ được ghi log, không đổi kết quả bói.

Thử không cần LIVE (khi game đang chạy): `npm run thu-qua -- "Tên người xem" "Hoa hồng"`, thêm giá xu và số lượng nếu muốn: `npm run thu-qua -- "Tên" "Hoa hồng" 1 5`.

## In avatar (máy in Bluetooth PD01)

Ai gửi một món quà giá **từ 20 xu trở lên** thì máy in nhiệt PD01 tự in avatar người đó, kèm tên, tên quà và giờ.

`start.bat` mở thêm cửa sổ **Máy in avatar** (không cần đưa lên LIVE). Lần đầu:

1. Bật máy in PD01.
2. Bấm **Nối máy in**, chọn **PD01** trong danh sách, bấm **Ghép nối**.
3. Bấm **In thử**: ra một trái tim và chữ "In thử ♥" là được.

Từ lần sau, mở cửa sổ là trang tự nối lại PD01. Mất kết nối (máy in tắt, hết pin) thì trang tự nối lại khi máy bật lên.

- Phải để cửa sổ Máy in mở thì mới in. Quà đến lúc cửa sổ đóng hoặc máy in tắt thì nằm trong **Hàng chờ** (lưu ở `data/print-queue.json`), nối lại là in tiếp.
- In lỗi thì tự thử lại, tối đa 3 lần. Bấm **In lại** ở hàng chờ để in thêm một tờ.
- Một người gửi combo thì trong 10 giây chỉ in một tờ.
- Quà dưới 20 xu chỉ ghi log, không in. Combo nhiều quà nhỏ (ví dụ 20 bông hồng 1 xu) cũng không in.
- Cửa sổ server ghi `→ in avatar`, `[In] Đã in avatar ...` hoặc lỗi.

Thử không cần LIVE: `npm run thu-qua -- "Tên" "Mũ" 99`, thêm link ảnh `https://...` ở cuối để thử với avatar.

Lưu ý: điện thoại đang mở app của máy in thì máy tính không nối được, vì PD01 chỉ nhận một kết nối một lúc.

## Cấu hình (`config.json`)

- `tiktokUsername`: kênh TikTok đang LIVE. Để trống thì chỉ bói bằng gõ tên.
- `port`: cổng, mặc định `3021`.
- `print.minCoins`: giá quà (xu) từ mức này thì in avatar, mặc định `20`.
- `print.cooldownSeconds`: một người trong ngần này giây chỉ in một tờ, mặc định `10`. Đặt `0` thì mỗi quà một tờ.
- `print.deviceName`: tên Bluetooth của máy in, mặc định `PD01`.
- `print.energy`, `print.density`: độ đậm. Ảnh nhạt thì tăng (energy tới khoảng `15000`, density tới `150`), ảnh đen sì thì giảm.
- `print.feedAfter`: số lần đẩy giấy sau khi in, để xé dễ.

## Kiểm thử

`npm test` kiểm tra cách tính % (đổi chỗ/dấu/hoa thường ra cùng số, kết quả trong 0–100), cách đóng gói lệnh in PD01 và hàng chờ in (mức 20 xu, combo, in lỗi thì thử lại).
