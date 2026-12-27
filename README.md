<div align="center">

<img src="docs/screenshots/logo_vi.gif" alt="Logo Tân Cán Tuyến động" width="560">

**Tiếng Việt** · [English](README.en.md) · [日本語](README.ja.md)

Game lái tàu Shinkansen của 5 công ty JR, chạy hoàn toàn trong trình duyệt (HTML/JS, không cần cài gì).

![Buồng lái Nozomi N700S trên tuyến Tokaido](docs/screenshots/cab.jpg)

</div>

Dự án sở thích, **không chính thức và không liên quan tới JR hay bất kỳ công ty nào được nhắc tên**. Tên, mẫu tàu, tên ga là tên gọi thật chỉ nhằm mô phỏng.

**Chơi:** trang GitHub Pages của kho này (xem tab *Settings → Pages*), hoặc chạy ở máy (xem mục *Chạy ở máy*). Giao diện có 3 ngôn ngữ: **English, 日本語, Tiếng Việt** (chọn ở Cài đặt; mặc định theo ngôn ngữ trình duyệt).

## Có gì
- **7 tuyến, 5 công ty JR:** Tokaido–Sanyo–Kyushu, Tohoku–Hokkaido, Joetsu, Hokuriku, Nishi-Kyushu và hai tuyến Mini-Shinkansen Yamagata, Akita (kể cả đoàn ghép/tách tại Tokyo, Fukushima, Morioka). **Lịch tàu thật tháng 10/2026**, đủ mẫu tàu từ N700/N700S, E5, E6, E7/W7, E8, H5, 800, N700S-8000 tới tàu kiểm tra 923 Doctor Yellow, E926 East i.
- **Lái thật:** 13 nấc kéo, 8 nấc phanh, ATC 4 nấc (BẬT / CHỈ BÁO / CHẠY CHẬM 30 / CẮT), tốc độ không đổi, gạt mưa, đèn pha, đoạn cách điện đổi tần số, đường tránh và đường thông qua ở ga, ghi ra/vào sân ga, tàu chạy trước và tàu thông qua theo lịch thật. Trên đường đơn Akita/Yamagata, tàu ta dừng tránh tàu ngược chiều (kể cả ở ga không có lịch dừng); tàu mini chờ đoàn Tohoku về ga rồi mới nối, không chạy vào đoạn ghi nối khi Tohoku chưa tới.
- **Thanh hành trình và logo tuyến:** dải đen phía trên có thanh hành trình (ga đầu, ga cuối, ga dừng, sự kiện trôi qua con trỏ) và nhãn tàu kèm logo tuyến theo mác tàu (Tokaido, Kyushu, Nishi-Kyushu, Tohoku, Hokkaido, Yamagata, Akita); đoàn ghép hiện hai logo cho tới khi tách, Hayabusa/Hayate sang Hokkaido đổi logo theo vị trí, tàu kiểm tra không có logo. Tuyến Yamagata đã dựng lại đủ 35 ga theo sơ đồ.
- **Thế giới chạy theo lịch thật:** tàu ngược chiều, tàu đỗ ở ga, tàu thông qua và tàu đi trước đều là tàu thật trong danh mục lịch, hiện đúng vị trí như bản đồ toàn quốc; tàu bị giữ (động đất, mưa gió, sự cố) đứng yên hẳn. Sự cố ngẫu nhiên xảy ra với **mọi tàu**, không riêng tàu bạn lái.
- **Thời tiết và sự cố ngẫu nhiên (theo seed):** mưa (hạt mưa đọng trên kính lái, gạt mưa lau đi), tuyết, bão, động đất, cháy trong hầm, hành khách bệnh, xe kẹt ở đường ngang (chỉ có ở Yamagata và Akita, hai tuyến duy nhất có đường ngang), lệnh điều độ phải nhắc lại, dừng nhường tàu nhanh. 4 độ khó.
- **Chế độ tự do:** có nút tự lái, chuyến không tính điểm; trên bản đồ toàn quốc bấm một tàu rồi chọn "Vào buồng lái" để ngó buồng lái tàu đó (kể cả tàu kiểm tra Doctor Yellow, East i).
- **Góc nhìn:** buồng lái 3D giả với cảnh vật 3D xung quanh (Three.js, cần WebGL; không có thì vẽ 2D), bản đồ nhỏ nhìn từ trên (bắc ở trên, đè ở góc trên trái; tàu kiểm tra thì ở góc dưới phải) và bản đồ toàn quốc; bấm vào một trong hai bản đồ để đổi nó làm khung chính.
- **Bảng điều khiển** (trái → phải): bản đồ toàn quốc (cần ATC ở dưới) · cần phanh · đồng hồ tốc độ, đồng hồ phụ, Tốc độ đều / Chạy lùi · cần ga · nút điều khiển và TIMS · điện đàm (luôn hiện, có thanh cuộn). Tàu kiểm tra có thêm hai bảng đo ở phía trên khung chính.
- **Cảnh vật:** dựng từ dữ liệu OpenStreetMap; mặt đầu và đuôi tàu nghiêng theo hình dáng mũi tàu thật; giá đỡ dây điện nhiều kiểu (cổng thép, xà ống thép, xà かご, cột bên có tay đòn xoay, giá treo trần hầm), không đặt cột giữa hai đường; đoạn nền đất có tấm bê tông dưới ray và hàng rào thép hai bên (hở ở đường ngang của Yamagata, Akita).
- **Bản đồ toàn quốc** ([ảnh](#ảnh-chụp)): 47 tỉnh với **mọi đảo có trong dữ liệu** (kể cả các đảo Lãnh thổ phương Bắc vẽ nét đứt), 10 đoạn tuyến theo màu Wikipedia, **mọi tàu chạy theo lịch thật** cùng thời tiết và động đất; bấm ga hoặc tàu để xem chi tiết, kể cả tàu phía trước/sau và khoảng cách.
- **Phát thanh trên tàu bằng giọng tiếng Nhật**, kèm phụ đề (giao diện tiếng Nhật chỉ có một dòng phụ đề), báo ga kế tiếp, tuyến đổi tàu, cửa mở bên nào, trễ giờ, sự cố. Cửa mở đúng phía theo đường sân ga tàu được xếp vào, kể cả ga có nhiều đường.
- **Học lái:** 4 bài từng bước (lái và dừng ga, thiết bị, sự cố, cần ATC 4 nấc và tàu đứng phía trước). **Hồ sơ:** 14 thành tích, kết quả tốt nhất, lịch sử, xem lại chuyến đã chơi.
- **Âm thanh:** tiếng chạy, gió, mưa, còi, tiếng nền ga; ù cabin máy bay (J); **trình phát nhạc** ở menu với 21 giai điệu ga Shinkansen.
- **Đa ngôn ngữ:** English, 日本語 (tên ga bằng chữ Hán, tên chuyến dạng のぞみ1号), Tiếng Việt.
- Tài liệu nghiệp vụ ở [`docs/`](docs/00-progress.md), kiến trúc mô phỏng ở [`docs/14-kien-truc-mo-phong.md`](docs/14-kien-truc-mo-phong.md), thiết kế game ở [`docs/10-thiet-ke-game.md`](docs/10-thiet-ke-game.md).

## Ảnh chụp
| | |
|---|---|
| ![Bản đồ toàn quốc](docs/screenshots/natmap.jpg)<br>Bản đồ toàn quốc: mọi tàu theo lịch thật | ![Tổng kết chuyến](docs/screenshots/score.jpg)<br>Tổng kết chuyến: điểm, thành tích, lời khuyên |

## Menu
- **Màn hình chủ:** Lái tàu · Học lái · Hồ sơ · Cài đặt · Ghi công tài nguyên (và logo 5 công ty JR, bấm vào mở trang chính thức).
- **Thiết lập chuyến đi:** hình đầu đoàn 2D của tàu đang chọn; tuyến, chiều, tàu, ga đi/đến, độ khó, thời tiết; mỗi chuyến tự bốc một seed ngẫu nhiên (không cần chọn), "Chơi lại" dùng lại đúng seed đó nên cho cùng một chuyến. Các chuyến Tohoku có cặp mini cùng số hiệu, cùng giờ, cùng ga dừng (56 chuyến: Hayabusa+Komachi, Yamabiko+Tsubasa) **luôn nối đoàn** từ Tokyo tới Morioka/Fukushima, kể cả khi sự cố ngẫu nhiên làm lịch linh hoạt.
- **Chế độ thực tế** (ô đánh dấu đầu cột bên phải): lấy **giờ Nhật Bản** (chỉ còn các chuyến chưa rời ga; hết chuyến thì chỉ còn tàu kiểm tra Doctor Yellow, East i), **thời tiết thật** (mưa, tuyết, gió giật theo giờ dọc tuyến, từ Open-Meteo) và **động đất thật** (P2PQuake: vài giờ qua thì chạy kiểm tra chậm quanh tâm chấn; trận xảy ra **trong lúc đang chơi** thì cắt điện nếu rung đủ mạnh tại tàu). Độ khó cố định Thường. Cần mạng khi bấm Bắt đầu và (cho động đất) trong lúc chơi; mất mạng thì dùng thời tiết ngẫu nhiên. Dữ liệu được chụp lại lúc bắt đầu và các trận động đất mới được ghi như thao tác, nên xem lại chuyến vẫn đúng.
- **Chế độ tự do** (ô đánh dấu cạnh Chế độ thực tế): có nút tự lái; chuyến không tính điểm, không ghi thành tựu và không lưu vào lịch sử/kỷ lục. Trên bản đồ toàn quốc bấm một tàu rồi chọn "Vào buồng lái" để ngó buồng lái tàu đó (tàu đó chạy tự lái, các bộ điều khiển bị khóa); nút "Quay về tàu của bạn" đưa bạn về. Không chọn thì không có tự lái và chuyến được tính điểm.
- **Tạm dừng (P hoặc Esc):** Tiếp tục · Cài đặt · Hồ sơ · Chụp cảnh (F9) · Chơi lại · Về menu chính.
- **Cài đặt:** ngôn ngữ và **bảng phím tắt đầy đủ**. Khi có điện đàm, tua tự về ×1.
- **Trình phát nhạc** (góc dưới trái, chỉ ở menu): phát/tạm dừng, bài trước/sau, đổi chế độ lặp danh sách/lặp một bài/ngẫu nhiên, danh sách bài, tắt tiếng và âm lượng, thanh tiến trình, thu gọn; phát qua trình nhúng YouTube (cần mạng), tự phát từ lần bấm đầu tiên.

## Điều khiển nhanh
Cửa do **trưởng tàu** đóng: ga đầu khoảng 10 giây sau khi vào màn chơi, các ga sau theo giờ đi; các toa trong bảng TIMS chuyển xanh là cửa đã đóng. Trưởng tàu cũng tự phát thanh trấn an khi tàu đứng giữa đường lâu.
Bảng đầy đủ nằm trong **Cài đặt → Phím tắt**.

| Phím | Việc |
|---|---|
| W / S | nâng / hạ cần phanh (N … B7, EB; từ B7 lên EB phải bấm W hai lần, đã vào EB thì khoá tới khi tàu dừng hẳn; tàu đỗ ga ở B7, phải hạ về N mới chạy) |
| ↓ / ↑ | tăng / giảm cần ga (N … P13). Áp phanh khi đang kéo thì ga bị **ngắt** (sọc vàng); muốn kéo lại phải đưa phanh về N rồi cần ga về N |
| C · [ ] | tốc độ không đổi · chỉnh ∓5 km/h |
| A / D | cần ATC 4 nấc nằm ngang: A hạ nấc (BẬT → CHỈ BÁO → CHẠY CHẬM 30 → CẮT, xuống CẮT phải bấm A lần nữa trong 4 s), D tăng nấc; bấm chuột vào nấc cũng được |
| V · L | gạt mưa · đèn pha |
| Y / N · B | nhắc lại lệnh, chấp nhận / từ chối; **Y cũng là xác nhận "người chết"**: lái tay mà không thao tác gì 60 s thì điện đàm yêu cầu bấm Y, 5 s sau chưa bấm thì bíp 10 s, hết 10 s tàu tự vào EB và bị trừ điểm (tự lái và Học lái không có) · chạy lùi (chỉ khi đã dừng hẳn) |
| K | (tàu kiểm tra) đánh dấu lỗi (đo tự chạy từ lúc rời ga) |
| Tab | đổi khung nhìn (buồng lái ↔ bản đồ nhìn từ trên) |
| J | bật/tắt ù cabin máy bay (nút loa góc trên phải: bấm 1 lần xổ thanh âm lượng, bấm lần 2 tắt tiếng) |
| M | hoán đổi nhanh giữa bản đồ toàn quốc và góc nhìn đang dùng, bấm M lần nữa để về buồng lái (con lăn zoom, kéo di chuyển, bấm ga/tàu xem chi tiết; nút định vị về tàu ta) |
| H | còi (game cũng tự bấm còi ở khu làm việc, ga không dừng, đường ngang, tàu đứng phía trước) |
| P (hoặc Esc) · F9 · F11 | tạm dừng · chụp cảnh (ảnh PNG + tệp JSON dựng lại cảnh) · toàn màn hình |
| 1 2 3 · T · R | tua ×1/×4/×16 (nút vuông ×N góc trên phải đổi vòng ×1 → ×4 → ×16) · tự lái · chạy lại |

## Chạy ở máy
```
cd prototype/drive
python -m http.server            # rồi mở http://localhost:8000
```
Mở thẳng `index.html` cũng chạy, nhưng âm thanh nền ga không tua được và trình phát nhạc cần địa chỉ `http://`.

## Kiểm thử và triển khai
```
node tests/run.js                # kiểm thử tuần tự như CI: mô phỏng, bản đồ, đa ngôn ngữ... (~15 phút)
node tests/run.js --time         # in thời gian từng phần
node tests/run.js --only=k       # chỉ chạy phần thứ k
node tests/run.js --shard=1/4    # chỉ chạy lô 1 trong 4 (chia để chạy song song)
node tests/run-parallel.js       # mỗi phần một tiến trình (~12 phút); nhanh hơn nhưng không bắt được lỗi phụ thuộc thứ tự
node tests/soak.js --lines=aki   # kiểm tra bền: tự lái cả chuyến với sự kiện và thời tiết xấu, rà xuyên tàu, đứng mãi, ngoại lệ...
```
Trước khi đẩy mã nên chạy lượt tuần tự (`tests/run.js`) vì CI chạy như vậy. `tests/soak.js` không nằm trong CI; chuyến báo lỗi tái hiện được bằng `--tag` và `--seed`. GitHub Actions: `ci.yml` chạy kiểm thử mỗi lần đẩy mã; `pages.yml` chạy kiểm thử rồi đưa thư mục `prototype/drive` lên GitHub Pages. Ghi chú kỹ thuật (tệp, đa ngôn ngữ, bản đồ, nhạc) ở [`prototype/README.md`](prototype/README.md); kiến trúc mô phỏng và độ tin cậy các cơ chế ở [`docs/14-kien-truc-mo-phong.md`](docs/14-kien-truc-mo-phong.md) và [`docs/15-do-tin-cay-co-che-moi.md`](docs/15-do-tin-cay-co-che-moi.md).

## Ghi công và giấy phép tài nguyên
| Thành phần | Tác giả / nguồn | Giấy phép |
|---|---|---|
| Biểu tượng tab trang (`prototype/drive/assets/logo.png`) | 西日本旅客鉄道 (JR West), [File:Shinkansen-W.png](https://commons.wikimedia.org/wiki/File:Shinkansen-W.png), Wikimedia Commons | CC BY-SA 4.0 |
| Logo JR Hokkaido / East / Central / West / Kyushu ở màn hình chủ (`jr_*.png`) | Các công ty JR tương ứng | Nhãn hiệu của từng công ty; chỉ minh hoạ, bấm vào mở trang chính thức |
| Hình tàu 2D (N700, N700S, E5, E6, E7/W7, E8, H5, 800, N700S-8000, 923, E926, E2, 500, E3, E4) và hình mặt trước cắt từ các hình đó | Nanyue Express / K.Y. Chung — [rail.kychung.com](https://rail.kychung.com/) | CC BY-NC-ND 4.0. Dải toa trong `prototype/drive/assets/*_strip.*` và ảnh xem trước `pv_*.png` là bản cắt ghép từ hình gốc; **chỉ dùng phi thương mại**, chủ sở hữu hình có quyền yêu cầu gỡ. Xem `prototype/drive/assets/NGUON.md`. |
| Bản đồ, nhà, đường, công viên, cây; đường bờ các đảo Lãnh thổ phương Bắc | © OpenStreetMap contributors — [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright), dữ liệu tải từ [Geofabrik](https://download.geofabrik.de/) và Overpass API | ODbL 1.0. Dữ liệu biên dịch trong `prototype/drive/world/` và `japanmap_nt.js` là cơ sở dữ liệu phái sinh, cũng theo ODbL. |
| Ranh giới 47 tỉnh (bản đồ toàn quốc, `japanmap.js`) | [geoBoundaries](https://www.geoboundaries.org) gbOpen JPN ADM1 (2017) | ODbL 1.0 |
| Tiếng nền ga và tàu qua ga | Flavien Gillié, "Odawara Station, Préfecture de Kanagawa, Japon – Shinkansen train leaving for Tokyo", Internet Archive `aporee_70029_81567` | Public Domain Mark 1.0 |
| Giai điệu ga Shinkansen (trình phát nhạc) | Video YouTube [`bddFo2Vzi4A`](https://www.youtube.com/watch?v=bddFo2Vzi4A), phát qua trình nhúng chính thức, không lưu tệp | Thuộc chủ sở hữu video và JR; theo điều khoản YouTube |
| Bố trí đường và sân ga từng ga | Wikipedia tiếng Nhật (các bài về từng ga) | CC BY-SA 4.0 |
| Sơ đồ bố trí đường ga (`docs/data/haisen/`: 76 tệp SVG gốc, cùng trang xem và đồ thị do chương trình sinh ra từ chúng) | 配線略図.net — [haisenryakuzu.net](https://www.haisenryakuzu.net/documents/jr/shinkansen/); các hình chỉ được xếp lại, bộ xem lọc bỏ script/liên kết, không sửa nội dung hình | CC BY 4.0 |
| Logo tuyến cạnh nhãn tàu (`prototype/drive/assets/lineicons/`: 7 tệp SVG) | 配線略図.net — [haisenryakuzu.net](https://www.haisenryakuzu.net/documents/jr/shinkansen/); giữ nguyên tệp gốc | CC BY 4.0 |
| Vị trí, chiều dài và tên từng hầm (Tokaido–Sanyo, Kyushu, Tohoku–Hokkaido, Joetsu, Hokuriku đến Kanazawa); km thực các ga Joetsu và Hokuriku. Dùng trong `data-lines.js` (do `tools/build_struct.py`, `tools/build_lines.py` sinh); bảng gốc nằm ở `docs/data/tanuki/`, **không đưa vào repo** | 西川紀明 — [tanukiacademy.com/Shinkansen](https://www.tanukiacademy.com/Shinkansen/) (「新幹線の橋梁・トンネル一覧」, 「新幹線の実キロ程」) | Dữ liệu biên soạn của tác giả; chỉ dùng cá nhân, không có giấy phép phân phối lại. Tên hầm giữ nguyên tiếng Nhật |
| Thời tiết thật (chế độ thực tế) | [Open-Meteo.com](https://open-meteo.com/), dự báo theo giờ; gọi từ trình duyệt khi bấm Bắt đầu, không lưu lại ngoài snapshot của chuyến | CC BY 4.0 (dữ liệu), dùng phi thương mại |
| Động đất thật (chế độ thực tế) | [P2P地震情報](https://www.p2pquake.net/) (dữ liệu Cục Khí tượng Nhật Bản, JMA); gọi từ trình duyệt khi bấm Bắt đầu | Theo điều khoản của P2P地震情報 và JMA |
| Lịch tàu thật tháng 10/2026 (`docs/data/`, `data-lines.js`) | JR East (lịch tàu số), JR West / JRおでかけネット (một ngày thật) | Dữ liệu thuộc về JR East, JR West và Kotsu Shimbunsha; đọc từ trang công khai (robots.txt cho phép). Dùng làm dữ liệu mô phỏng, không chính thức. |
| Số liệu kỹ thuật, quy trình, sự cố | Danh mục nguồn ở cuối từng tệp trong `docs/` (JR Central, JTSB, trafficnews, Wikipedia…) | Chỉ trích dẫn, không chép nguyên văn |

Nếu bạn là chủ sở hữu một tài nguyên ở trên và muốn gỡ hoặc ghi công khác, hãy mở issue; tài nguyên sẽ được gỡ. Ảnh chụp trong `docs/screenshots/` chứa hình tàu CC BY-NC-ND và dữ liệu OSM nói trên.

## Giấy phép
**Mã nguồn** (các tệp `.js`, `.html`, `.py` do tác giả viết) theo [MIT](LICENSE), © 2026 Tachibana11111.

Giấy phép MIT **không áp dụng** cho: hình tàu và dải toa (CC BY-NC-ND 4.0, K.Y. Chung), dữ liệu OpenStreetMap và geoBoundaries đã biên dịch (ODbL), dữ liệu hầm và km thực của 西川紀明 (chỉ dùng cá nhân), logo, âm thanh và nhạc, lịch tàu, tài liệu nghiệp vụ và ảnh chụp; mỗi thứ giữ giấy phép hoặc điều kiện riêng ghi ở bảng trên. Tên "Shinkansen", "JR" và tên các mẫu tàu thuộc chủ sở hữu tương ứng; giấy phép này không cấp quyền dùng chúng.
