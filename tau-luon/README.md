# Thrill Park · công viên tàu lượn

Game TikTok LIVE màn dọc (1080×1920), chữ trên màn hình bằng tiếng Anh. Người xem vào phòng live là tự đứng vào hàng lên tàu lượn, tặng quà bất kỳ là vào làn VIP. Màn hình không hiện quà. Mỗi người được nhân viên soát vé gọi tên, hiện vé riêng giữa màn hình rồi lên ngồi đúng ghế. Đủ khách thì tàu chạy qua dốc xích kéo, cú lao dốc và vòng nhào lộn, về ga chụp ảnh và vinh danh 3 ghế đầu. Mỗi chuyến đổi sang một tàu lượn khác, người chơi sưu tầm con dấu của 12 tàu.

Game dùng Node, Express và `tiktok-live-connector`, chạy ở cổng 3022. Màn hình game là trang web mở trong cửa sổ Edge `--app` để LIVE Studio hoặc OBS bắt hình. Hình và âm thanh đều vẽ, tổng hợp bằng code. Giọng đọc là giọng tiếng Anh miễn phí của Microsoft Edge.

## Chạy

Bấm đúp `start.bat`. Nó cài thư viện còn thiếu (kể cả gói Python `edge-tts` cho giọng đọc), rồi mở cửa sổ server, cửa sổ game 9:16 (thêm vào LIVE Studio/OBS bằng Window Capture) và bảng điều khiển `http://127.0.0.1:3022/panel.html`.

- Đổi kênh TikTok: sửa `tiktokUsername` trong `config.json`, rồi chạy lại server.
- Chạy thử không kết nối TikTok: `node server.js ""`, rồi giả lập vào phòng, comment, tim, follow, share và quà ở bảng điều khiển.
- Tắt tiếng màn hình game: thêm `?mute` vào địa chỉ.
- Test: `npm test`.
- Lần bật đầu tiên server tạo sẵn khoảng 110 câu thoại cố định (chừng 1 phút, cần mạng). Các lần sau dùng lại ngay từ `data/tts/`.

Con dấu và số chuyến của người chơi lưu ở `data/park.json`. Hàng chờ không lưu: tắt server thì người xem comment (hoặc vào lại phòng) để xếp hàng.

## Luật chơi

| Người xem làm gì | Kết quả |
|---|---|
| Vào phòng live | Tự đứng vào hàng thường (STANDBY): nhân vật mang ảnh đại diện xuất hiện trong lối xếp hàng zig-zag. TikTok chỉ báo người vào phòng khi họ vào lúc server đang chạy, phòng quá đông thì TikTok báo thiếu |
| Comment bất kỳ | Chưa có trong hàng (vào phòng trước lúc bật server, hoặc vừa đi xong một chuyến) thì vào hàng thường. Đang trong hàng thì nhân vật vẫy tay. Comment `bye`, `leave` hoặc `exit` để rời hàng |
| Tặng quà bất kỳ | **VIP PASS**: rời hàng thường sang thảm vàng, được soát vé trước mọi người, ngồi gần đầu tàu. Quà nào cũng tính, kể cả khi TikTok không gửi kèm giá quà (tính 1 xu) |
| Tặng thêm khi đã ngồi trên tàu | **SEAT UPGRADE**: đổi lên ghế trước. Nhiều xu nhất ngồi hàng đầu toa 1 (FRONT ROW) |
| Tặng quà lúc tàu đang chạy | Chuyến sau vào thẳng làn VIP với số xu đó |
| Thả tim | Tim bay lên từ nhân vật. Lúc tàu chạy thì có thêm tiếng hò reo |
| Follow / Share | Hiện lời cảm ơn kèm tên. Loa đọc tên cảm ơn (mỗi 12 giây tối đa một lần, mỗi người một lần mỗi giờ) |

Mức VIP tính theo số xu dồn lại cho chuyến đó:

| Xu | Mức | Trên nhân vật |
|---|---|---|
| 1 | VIP | mũ lưỡi trai |
| 10 | VIP+ | mũ tiệc |
| 30 | GOLD VIP | vương miện |
| 99 | ROYAL VIP | vương miện, áo choàng đỏ, pháo hoa, loa chào tên |

Thứ tự ghế: nhiều xu ngồi trước, bằng xu thì ai lên trước ngồi trước. Người chơi thường xếp sau người VIP.

### Một chuyến tàu

1. **NOW BOARDING**: nhân viên gọi từng người, làn VIP trước. Vé hiện giữa màn hình gồm ảnh, tên, tên tàu, toa, hàng, ghế, dấu CHECKED. Bên dưới hiện hộ chiếu với con dấu của tàu này. Khách đi qua khe cạnh quầy lên sân ga và ngồi vào đúng ghế. Biển `STANDBY WAIT` ở lối vào báo số phút phải chờ.
2. **LONGER TRAIN**: hàng đông hơn số ghế thì nối thêm toa, từ 3 tới 8 toa, mỗi toa 4 ghế.
3. **FINAL CALL**: tàu chưa đầy nhưng hàng trống 18 giây (hoặc đã mở cửa 150 giây) thì loa gọi lần cuối, 15 giây sau tàu chạy. Tàu đầy thì chạy ngay.
4. **DEPARTING**: người điều khiển đọc lời an toàn, thanh khóa ghế hạ xuống, "All clear! Three, two, one. Enjoy your ride!" và tàu lăn bánh đúng lúc câu nói dứt.
5. **RIDE IN PROGRESS** (28 giây): xích kéo lên dốc, lao xuống, vòng nhào lộn (người ngồi lộn ngược), hai đồi, phanh, về ga. Camera bám theo tàu, người ngồi giơ tay la "AAAH!", "WHEEE!".
6. **WELCOME BACK**: ảnh chụp trên tàu (polaroid đoàn tàu đang lao dốc) và 3 ghế đầu kèm huy chương. Loa vinh danh người tặng nhiều nhất. Khách xuống tàu đi ra lối bên trái.
7. **NEXT RIDE**: đổi sang tàu kế, cảnh nền đổi theo, bảng giờ tàu lật chữ, mở cửa đón khách.

Không ai chơi 75 giây thì tàu chạy thử (TEST RUN) với hình nộm, không tính số chuyến. Màn hình không bao giờ đứng yên.

Xuống tàu rồi phải comment (hoặc vào lại phòng) mới được đi chuyến sau. Mỗi chuyến là một tàu mới và một con dấu mới.

### Màn hình không hiện quà

Màn hình không có hình quà, giá quà, chữ xin quà, và cũng không có dòng hướng dẫn hay kêu gọi nào. Người tặng quà được nhận ra qua làn VIP, mũ trên đầu nhân vật và vé VIP PASS. Lời loa cũng không xin quà.

### Park Passport

12 tàu: ⚡ Thunder Loop, 🐉 Dragon Fury, 🚀 Space Rocket, 🌴 Jungle Express, ❄️ Ice Avalanche, 🦂 Desert Scorpion, 🏴‍☠️ Pirate Plunge, 🍭 Candy Twister, 🦇 Haunted Mine, 🌋 Volcano Blast, 🌊 Ocean Wave, 🐍 Sky Viper. Lên tàu nào thì được đóng dấu tàu đó, con dấu mới có chữ NEW. Số con dấu hiện cạnh tên nhân vật (🎟3). Tên, màu và cảnh nền từng tàu sửa ở `src/rides.js`.

## Giọng đọc Microsoft Edge (miễn phí)

Giọng tiếng Anh lấy từ dịch vụ Read Aloud của Microsoft Edge qua gói Python [`edge-tts`](https://github.com/rany2/edge-tts), không cần tài khoản hay khóa. Server chạy một tiến trình Python nền (`scripts/edge_tts_worker.py`). Mỗi câu chỉ tạo một lần rồi lưu `data/tts/<mã>.mp3`.

Có ba giọng, mỗi lúc chỉ một người nói:

| Ai | Giọng (`voices` trong `config.json`) | Nghe như thế nào |
|---|---|---|
| Loa phát thanh (`pa`) | `en-US-AriaNeural`, chậm 6% | Chuông "ding dong ding" trước mỗi thông báo, rồi giọng qua loa nén giống loa phường: cắt trầm, cắt cao, cộng hưởng miệng loa, hơi rè. Vọng lại 4 lớp như các cột loa đặt xa nhau bên trái và phải, kèm hồi âm ngoài trời, tiếng ù và xì của ampli, tiếng tách khi bật/tắt micro, thỉnh thoảng hú rít nhẹ. Cái loa kèn trên cột sân ga phát sóng âm khi loa nói |
| Nhân viên quầy (`attendant`) | `en-US-JennyNeural` | Nói trực tiếp, gần, giọng sạch. Lời nói hiện trong bong bóng cạnh cô nhân viên, miệng cô mấp máy theo |
| Người điều khiển tàu (`station`) | `en-US-GuyNeural` | Qua loa nhỏ ở sân ga, vọng ngắn |

- Lời thoại theo kiểu nhân viên công viên chuyên nghiệp: "Attention please. Thunder Loop is now boarding at Station A.", "Hi Lily! Car 2, row 1. Enjoy your ride!", "Please keep your hands, arms, feet and legs inside the vehicle at all times.". Sửa câu ở `src/lines.js`.
- Loa xen các thông báo của công viên mỗi 45–80 giây (`announcements`): vào công viên là tự xếp hàng, comment để đi lại, khách VIP đi làn vàng, báo thời gian chờ, nhắc giữ đồ, uống nước... Lúc loa nói, nhân viên đợi nói xong mới gọi khách kế. Lúc tàu chạy thì loa im.
- Câu có tên người chơi được tạo ngay lúc người đó xếp hàng, tới lượt là đọc được liền. Tên được đọc bằng giọng tiếng Anh: bỏ dấu, emoji, dãy số dài (`Lê Duy✨` đọc là "Le Duy", `jesus666` là "jesus"). Tên không có chữ Latinh (chữ Nhật, chữ Nga, toàn emoji) thì nhân viên chỉ chào "Welcome aboard!".
- Trang game cắt khoảng lặng Edge chèn ở đầu, cuối mỗi câu và rút quãng nghỉ giữa các câu, để nhân viên nói gọn, loa đọc thong thả.
- Đổi giọng: xem danh sách bằng `python -m edge_tts --list-voices`, rồi sửa `voice`, `rate`, `pitch` trong `voices`. Đổi giọng thì server tự tạo lại câu.
- Mức vọng của loa chỉnh bằng thanh **Vọng loa phường** ở bảng điều khiển: 0 là tắt vọng, 1 là mặc định, 2 là vọng gấp đôi.
- Nút **Đọc thử** ở bảng điều khiển đọc một câu tùy ý bằng giọng bất kỳ (nghe ở cửa sổ game).
- Không chạy được `edge-tts` (thiếu Python, mất mạng): bảng điều khiển báo lỗi. Khi đó game đọc bằng giọng Microsoft có sẵn trong Edge, không có hiệu ứng loa (`tts.browserFallback`), hoặc chỉ hiện chữ. `tts.python` là lệnh chạy Python (mặc định `python`). `tts.enabled: false` để tắt hẳn giọng.
- Dịch vụ Read Aloud không phải API chính thức, Microsoft thỉnh thoảng đổi cách xác thực. Khi giọng báo lỗi dù vẫn có mạng, chạy `python -m pip install -U edge-tts`.

## Âm thanh khác

Toàn bộ tổng hợp bằng Web Audio, không dùng file nhạc:

- Nhạc hộp nhạc nhịp valse phát từ loa công viên ở xa (cảnh đêm chuyển giọng thứ).
- Tiếng đám đông rì rầm, chim hót ban ngày, dế kêu ban đêm.
- Lúc tàu chạy: xích kéo "cạch cạch", bánh xe và gió to dần theo tốc độ, tiếng hét khi lao dốc và qua vòng nhào lộn, phanh hơi.
- Thanh khóa ghế, chuông xuất phát, cửa xoay, dấu vé, máy chụp ảnh, vỗ tay, pháo hoa.
- Có người nói thì nhạc và tiếng đám đông nhỏ lại.

Âm lượng từng nhóm chỉnh ở bảng điều khiển, lưu vào `data/audio.json`.

## Cấu hình (`config.json`)

| Mục | Ý nghĩa |
|---|---|
| `tiktokUsername`, `port` | Kênh TikTok, cổng (3022) |
| `parkName`, `station` | Tên công viên và tên sân ga trên màn hình, trong lời loa |
| `joinWords` | Rỗng: comment gì cũng xếp hàng. Có từ (ví dụ `["ride"]`): chỉ comment bắt đầu bằng từ đó. Vào phòng thì luôn xếp hàng |
| `leaveWords` | Comment để rời hàng |
| `maxQueue` | Số người tối đa trong hàng (thường + VIP) |
| `train` | `seatsPerCar` (2, 4 hoặc 6), `minCars`, `maxCars` |
| `timing` | Giây: soát mỗi khách (`serveSeconds`), mở cửa tối đa, hàng trống bao lâu thì gọi lần cuối, gọi lần cuối, chạy thử, khóa ghế, chạy, xem ảnh, đổi tàu |
| `vip` | Các mức VIP: `coins`, `label`, `hat` (`cap`, `party`, `crown`), `cape`, `fireworks` |
| `social.thankEverySeconds` | Loa cảm ơn follow/share cách nhau ít nhất bấy nhiêu giây |
| `announcements` | Khoảng cách giữa các thông báo xen của loa |
| `voices`, `tts` | Giọng đọc, xem phần trên |
| `audio` | Âm lượng mặc định (bảng điều khiển ghi đè) |

## Bảng điều khiển

- **Đang diễn ra**: giai đoạn, tàu, số người trên tàu và trong hàng, câu đang nói. Các nút: Xuất phát ngay, Bỏ qua giai đoạn này, Đổi sang tàu kế (khi tàu chưa có khách), Loa đọc một thông báo, Xóa hàng chờ (con dấu vẫn giữ).
- **Giọng đọc Microsoft Edge**: trạng thái `edge-tts`, số câu đã có, ô đọc thử.
- **Âm lượng**: nhạc nền, tiếng công viên, hiệu ứng, giọng đọc, vọng loa phường.
- **Chạy thử**: vào phòng, comment, 20 tim, follow, share, quà 1/5/10/30/99/299 xu, 10 khách vào phòng.
- **An toàn**: khi TikTok gửi cảnh báo, chế độ an toàn tự bật (giọng và loa im, game vẫn chạy) và báo về Telegram nếu `.env` có `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID`. Tắt lại bằng nút trên bảng.

## Giới hạn

- Chưa kiểm chứng bằng phiên LIVE thật. Đã chạy thử bằng bảng điều khiển: đủ vòng soát vé, nối toa, gọi lần cuối, chạy, chụp ảnh, đổi tàu, chạy thử khi vắng khách. Đã thu âm cửa sổ game để kiểm tra chuông, tiếng loa vọng và ba giọng.
- Tên tiếng Việt được đọc bằng giọng tiếng Anh nên phát âm kiểu Anh.
- Ảnh đại diện TikTok lấy thẳng từ máy chủ TikTok. Ảnh lỗi thì hiện chữ cái đầu tên trên nền màu.
