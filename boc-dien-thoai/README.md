# Bốc Điện Thoại

Tên người xem hiện lên đầu danh sách, kèm mèo con và một chiếc điện thoại ngẫu nhiên (quay vài vòng rồi dừng). Tên vào danh sách theo hai cách:

- **Gõ tay**: gõ tên vào ô trên cùng rồi bấm **Enter**.
- **Tự động**: ai gửi quà **1 xu** trên LIVE thì tên người đó tự vào danh sách.

## Chạy

Bấm đúp `start.bat`. Nó mở cửa sổ server (nối TikTok LIVE) và cửa sổ game 9:16 tại <http://127.0.0.1:3020>. Trong LIVE Studio/OBS, thêm nguồn là cửa sổ game.

Chấm nhỏ cạnh chữ TikTok: **xanh** là đã nối LIVE, **xám** là chưa (vẫn gõ tay được). Rê chuột vào để xem lý do. Ô gõ viền đỏ là server chưa chạy.

## Phím

- **Enter**: thêm tên đang gõ.
- **Ctrl+Z** (khi ô trống): bỏ tên mới nhất.
- **Nhấp đúp** một dòng: xóa dòng đó.
- **Ctrl+Shift+X**: xóa hết danh sách (có hỏi lại).

Danh sách lưu ở `data/list.json`, tắt mở lại vẫn còn.

## Cấu hình (`config.json`)

- `tiktokUsername`: kênh TikTok đang LIVE.
- `gift.coins`: giá quà (xu) được tự vào danh sách, mặc định `[1]`. Ví dụ `[1, 5]` thì quà 5 xu cũng tính.
- `gift.cooldownSeconds`: một người gửi liên tục (combo) thì trong ngần này giây chỉ vào danh sách **một lần**, tránh 50 bông hồng thành 50 dòng. Đặt `0` thì mỗi quà một lượt (tối đa 20 lượt mỗi đợt combo).
- `maxEntries`: số dòng giữ lại.

Thử quà không cần LIVE (khi game đang chạy): `npm run thu-qua -- "Tên người xem"`, thêm giá xu nếu muốn: `npm run thu-qua -- "Tên" 5`.

## Thêm/sửa điện thoại

Sửa `phones.json`. Ảnh máy và mèo được vẽ bằng code (`public/js/phones.js`, `public/js/cats.js`), không cần file ảnh. Mỗi máy cần `brand`, `model`, `color`, `cam`, `wall` (2 màu hình nền).
Các kiểu `cam`: `ip-diag`, `ip-vert`, `ip-pro`, `ip-17pro`, `ip-air`, `sam-vert`, `sam-pill`, `pixel`, `circle`, `circle-left`, `square`, `pill-v`, `brick` (Nokia cục gạch).
