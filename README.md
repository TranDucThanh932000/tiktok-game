# tiktok-game

## Thrill Park — công viên tàu lượn, giọng tiếng Anh của Microsoft

Chạy [start.bat của game](tau-luon/start.bat). Nó mở game tại <http://127.0.0.1:3022> và [bảng điều khiển](http://127.0.0.1:3022/panel.html).

- Vào phòng live là tự xếp hàng (comment để đi lại chuyến sau), tặng quà bất kỳ là vào làn VIP (soát vé trước, ngồi gần đầu tàu; tặng thêm thì đổi ghế lên trước). Màn hình không hiện quà. Mỗi người được gọi tên và hiện vé riêng, đủ khách thì tàu chạy qua dốc, vòng nhào lộn, về ga chụp ảnh và vinh danh 3 ghế đầu. Mỗi chuyến một tàu khác, sưu tầm 12 con dấu. Chữ trên màn hình bằng tiếng Anh.
- Giọng tiếng Anh miễn phí của Microsoft Edge qua gói Python `edge-tts` (`start.bat` tự cài): loa phát thanh có chuông và vọng như loa phường, nhân viên quầy nói trực tiếp, người điều khiển tàu nói qua loa sân ga, đan xen nhau.
- Hình và âm thanh khác đều vẽ, tổng hợp bằng code. `npm test` chạy test logic.

Xem [luật chơi, giọng đọc và cấu hình](tau-luon/README.md).

## Bói Tình Yêu — gõ hai tên, tim hiện % hợp nhau

Chạy [start.bat của game](boi-tinh-yeu/start.bat). Nó mở game tại <http://127.0.0.1:3021>.

- Gõ tên mình và người ấy rồi bấm Enter: nước trong tim dâng tới số %, kèm câu phán. Cùng hai tên luôn ra cùng số.
- Quà trên LIVE được ghi log (tên người gửi + tên quà) ở cửa sổ server và tab Console (F12) của trang game; không đổi kết quả.
- Quà từ 20 xu: máy in nhiệt Bluetooth PD01 tự in avatar người gửi (cửa sổ "Máy in avatar", nối qua Web Bluetooth của Edge).

Xem [hướng dẫn](boi-tinh-yeu/README.md).

## Bốc Điện Thoại — gõ tên hoặc quà 1 xu, bốc máy ngẫu nhiên

Chạy [start.bat của game](boc-dien-thoai/start.bat). Nó mở game tại <http://127.0.0.1:3020>.

- Gõ tên rồi bấm Enter, hoặc người xem gửi quà 1 xu: tên lên đầu danh sách kèm mèo con và một chiếc điện thoại ngẫu nhiên (46 máy, có cả Nokia cục gạch).
- Combo quà của cùng một người trong 10 giây chỉ tính một lần (đổi trong `config.json`).
- Ctrl+Z bỏ tên mới nhất, nhấp đúp để xóa một dòng, Ctrl+Shift+X để xóa hết. `npm run thu-qua -- "Tên"` để thử quà không cần live.

Xem [hướng dẫn](boc-dien-thoai/README.md).

## Sân Khấu Có Duyên — game ghép đôi 3D

Chạy [start.bat của game](san-khau-co-duyen/start.bat). Nó mở game tại <http://127.0.0.1:3130> và [bảng điều khiển](http://127.0.0.1:3130/panel.html).

- Có hàng chờ Nam/Nữ, hai MC, nhân vật khán giả lên/xuống sân khấu, điểm và combo quà.
- Quyết định đúng 10 giây, giấu đáp án, đủ ba nhánh kết quả và các luồng rút lui/kiểm duyệt/khôi phục.
- Có chế độ mô phỏng chơi được không cần API; mặc định MC dùng phụ đề.
- Đã có adapter TikTok và Vbee với hai mã giọng đã chọn; **chưa kiểm chứng bằng tài khoản/phiên LIVE thật**.
- `start.bat` mở cửa sổ server, game và bảng điều khiển; nếu server đã chạy thì chỉ mở lại trang, không lỗi trùng cổng.

Xem [hướng dẫn chạy game, cấu hình API, kiểm thử và giới hạn](san-khau-co-duyen/README.md).

Phòng thử hai nhân vật độc lập vẫn có tại [characters/start.bat](san-khau-co-duyen/characters/start.bat), cổng 3126. Đây không phải launcher của game chính.

Các thiết kế HTML cũ trong thư mục Desktop được giữ nguyên.

## Rung Chuông Vàng — gameshow loại trực tiếp

Chạy [start.bat của game](rung-chuong-vang/start.bat). Nó mở game tại <http://127.0.0.1:3013> và [bảng điều khiển](http://127.0.0.1:3013/panel.html).

- Người xem comment `VÀO` để lên sàn, trả lời bằng `A` `B` `C` `D`. Sai một câu là rời sàn, có cứu trợ khi sàn còn ít người, người cuối cùng trả lời câu hỏi vàng để rung chuông.
- MC giọng nam đọc câu hỏi, công bố đáp án, gọi tên người chơi (Vbee, dùng chung tài khoản với Lớp Học).
- Bộ 1000 câu chép từ Lớp Học. Quà tính theo giá xu: cổ vũ, phao, quay lại sàn.

Xem [luật chơi, quà và cấu hình](rung-chuong-vang/README.md).

## Sút Penalty — tặng quà để sút

Chạy [start.bat của game](sut-penalty/start.bat). Nó mở game tại <http://127.0.0.1:3017> và [bảng điều khiển](http://127.0.0.1:3017/panel.html).

- 4 cầu thủ áo MU, Real, Barça, PSG và 1 thủ môn. Người xem comment tên đội để vào đội.
- Hoa hồng = 1 lượt sút, Bánh vòng 30 xu = 50 lượt, Hộp quà 100 xu = 200 lượt, 50 tim = 1 lượt. Thủ môn bắt được 50%. Chữ trên màn hình game là tiếng Anh.
- Ảnh chibi nhân vật: làm theo [prompt-nhan-vat.txt](sut-penalty/prompt-nhan-vat.txt) rồi `npm run cat-anh`.

Xem [luật chơi, ảnh nhân vật và cấu hình](sut-penalty/README.md).

## Đám Cưới Online — game cưới 3D, cướp vai chú rể/cô dâu

Chạy [start.bat của game](dam-cuoi/start.bat). Nó mở game tại <http://127.0.0.1:3018> và [bảng điều khiển](http://127.0.0.1:3018/panel.html).

- Làm theo [GAME_PLAN.md](GAME_PLAN.md) nhưng bằng Node + Three.js thay cho Unity, nên không phải cài thêm gì.
- Hoa hồng = đăng ký chú rể, TikTok = đăng ký cô dâu (vai có người thì vào hàng chờ). Kem (5 xu) = đổi vai chú rể, Bắn tim = đổi vai cô dâu (đá văng người cũ). Bánh vòng = hủy hôn, Kem ốc quế (1 xu) = mừng 1 chỉ vàng.
- Đủ đôi thì tự làm 8 nghi lễ cưới Việt Nam, từ rước dâu, gia tiên, lên đèn, trao nhẫn đến cảm ơn hai họ. Có người đổi vai giữa chừng thì lễ làm lại từ đầu. Xong lễ thì cặp sau trong hàng chờ lên thay.
- Quà dồn dập được xếp hàng và diễn lần lượt, hàng dài thì diễn nhanh hơn. `npm run test-mode` sinh quà giả không cần live.

Xem [cách chơi, cách lấy tên quà thật và cấu hình](dam-cuoi/README.md).

## Đua Trâu 5 nước (Buffalo Race)

Chạy [start.bat của game](dua-trau/start.bat). Nó mở game tại <http://127.0.0.1:3019> và [bảng điều khiển](http://127.0.0.1:3019/panel.html).

- 5 con trâu chibi: Thái Lan, Việt Nam, Trung Quốc, Campuchia, Philippines. Chữ trên màn hình bằng tiếng Anh, để ít nhất có thể.
- Comment tên nước +0,1 m. Mỗi nước có một quà riêng, mỗi quà +1 m: TikTok → Thái Lan, Hoa hồng → Việt Nam, GG → Trung Quốc, Kem ốc quế → Campuchia, Tim cam → Philippines.
- Mỗi vòng 60 giây, nước đi xa nhất thắng vòng, có bảng đếm số vòng thắng.
- Ảnh trâu chibi: làm theo [PROMPT-CHIBI.md](dua-trau/PROMPT-CHIBI.md) (3 ảnh) rồi `npm run cat-anh`.

Xem [luật chơi và cấu hình](dua-trau/README.md).
