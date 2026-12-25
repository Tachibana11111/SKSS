# 16. Đối chiếu video buồng lái E5 thật với camera trong game

Nguồn: video "前面展望" E5 はやぶさ, Shin-Aomori → Tokyo (kênh ビコム, tập #22, 11:02), https://www.youtube.com/watch?v=poBSqTrO4wI . Xem ở 1080p, chụp khung hình bằng trình duyệt tích hợp, đo trên lưới phần trăm đặt chồng lên khung (không phải đo từ dữ liệu của hãng). Chỉ dùng cá nhân.

Nhãn: [D] đo trực tiếp trên video · [I] suy luận từ số đo · [?] chưa kiểm chứng. Sai số đọc toạ độ khoảng ±1–2 % chiều cao khung.

## 1. Số đo trực tiếp [D]

Khung hình 16:9. Phần ảnh qua kính chắn gió chiếm khoảng 0–80 % chiều cao từ trên xuống; dải đen từ 80 % trở xuống là bảng táp-lô.

| Hạng mục | Số đo (so với chiều cao khung) | Khung hình |
|---|---|---|
| Chân trời (điểm tụ của đường ray) | khoảng 54 % từ trên xuống, nhất quán ở 4 khung ban ngày | 50 s, 190 s, 300 s, 450 s, 530 s |
| Điểm tụ theo chiều ngang | 48–50 % chiều rộng, tức camera đặt giữa buồng lái | cùng các khung trên |
| Mép trên mũi tàu (màu xanh ngọc) | khoảng 70 % | cùng các khung |
| Mép dưới kính chắn gió, nơi bắt đầu bảng táp-lô | khoảng 79–80 % | cùng các khung |
| Đỉnh cột điện gần nhất, bên đường ray của mình | khoảng 25–29 % từ trên xuống, tức cao hơn chân trời khoảng 26 % chiều cao khung | 300 s, 530 s |
| Hai cần gạt nước | ở nửa phải, cong lên, chiếm khoảng 20 % chiều rộng khung | mọi khung ngoài hầm |

Tính theo phần cửa kính (0–80 %): chân trời nằm ở 54/80 ≈ 67 % từ trên xuống, mũi tàu chiếm khoảng 13 % dưới cùng. Phần lớn khung hình là trời; đường ray chỉ chiếm khoảng 1/3 phía dưới.

Nhịp qua cột điện ở đoạn chú thích "320km/h" (Morioka – Shin-Hanamaki, đo lúc 531–538 s bằng cách lấy mẫu độ sáng mỗi khung): các vệt tối của cột đi qua một cột pixel cố định cách nhau trung bình khoảng 0,45 s (các lần 0,40–0,49 s).

## 2. Suy luận [I] và điều chưa chắc [?]

- [I] Cột điện nằm sát tường chắn của cầu cạn: từ đường ray của mình đến cột là khoảng 2,5–3 m. Với tỉ lệ độ cao/độ lệch ngang đo được (khoảng 2,2), đỉnh cột cao khoảng 8,5–9 m so với mặt ray. Game đang dùng 7,8 m (cột thường) và 8,5 m (cột ống), nên chiều cao gần đúng, có thể tăng 0,3–0,5 m cho cột thường.
- [I] Nếu đúng 320 km/h (88,9 m/s) thì khoảng cột là 0,45 s × 88,9 ≈ 40 m. Game đặt cột cách 50 m (tại 320 km/h là 0,56 s mỗi cột). Đây là kết luận có điều kiện: tốc độ thực ở đoạn đó có thể không đúng 320 km/h, và tôi chưa tìm được số liệu chính thức về khoảng cột. [?]
- [?] Chiều cao mắt/camera so với mặt ray: ước lượng từ khổ ray 1,435 m cho 2,6–4,2 m (đọc ảnh không đủ chính xác). Giá trị 2,9 m của game nằm trong khoảng này, nhưng video không xác nhận được.
- [?] Góc nhìn ngang: tôi không tách được độ rộng góc nhìn ra khỏi khoảng cách tới cột. Ước lượng thô nằm trong khoảng 45–60 độ, và ống kính có méo thùng nhẹ. Cần đo thêm trên khung có hai ray của đường mình thấy rõ.
- [?] Rung và nghiêng khi chạy nhanh: chưa đo. Bằng mắt thấy hình khá êm, không có rung mạnh ở đoạn trên cầu cạn.
- [?] Web chưa cho số chính thức về chiều cao sàn buồng lái E5, khoảng cột điện hay chiều cao mắt lái tàu (đã tìm hai lượt, không có kết quả).

## 3. So với game hiện tại ([cabview.js](../prototype/drive/cabview.js))

| Thông số | Game | Video E5 |
|---|---|---|
| Vị trí chân trời | `hy = py + ph * 0.40` (40 % chiều cao khung buồng lái) | khoảng 54 % của khung, 67 % của phần cửa kính |
| Cao độ camera | `CAMH = 2,9` m | chưa xác nhận (2,6–4,2 m) [?] |
| Tiêu cự | `f = min(0,92 pw, 1,45 ph)` (≈ 57° ngang khi theo chiều rộng) | ~45–60° [?] |
| Cột điện cách nhau | 50 m | ~40 m nếu đúng 320 km/h [I] |
| Chiều cao cột | 7,8 m (thường), 8,5 m (ống) | ~8,5–9 m [I] |
| Mũi tàu, cần gạt nước, bảng táp-lô | không có | có: mũi tàu 70–80 %, gạt nước nửa phải |

## 4. Đề xuất áp dụng (chưa làm, chờ bạn chọn)

1. Hạ chân trời từ 40 % xuống khoảng 54–60 % chiều cao khung để có nhiều trời hơn, giống video (rủi ro thấp, chỉnh một hằng số, nhưng đổi toàn bộ khung hình nên cần xem lại mọi cảnh).
2. Thêm mũi tàu và cần gạt nước ở dưới cùng khung (thêm đồ hoạ mới, đụng tới giao diện buồng lái nên cần bạn đồng ý).
3. Rút khoảng cột từ 50 m xuống khoảng 40 m ở tuyến tốc độ cao nếu bạn muốn cảm giác tốc độ giống video (ảnh hưởng `gantry`/`supportPlan`, test mục 33b).
4. Nâng cột thường lên 8,2–8,5 m.

Trước khi sửa số 3 và số 4 nên đo thêm: chọn vài đoạn tốc độ đã biết, đếm nhịp cột để loại sai số do tốc độ.

## 5. Đã áp dụng vào game (23/12/2026)

Số liệu do người dùng chốt sau khi xem mockup (`docs/mockups/camera_buong_lai_truoc_sau.html`), không phải số đo trực tiếp từ video:

| Thông số | Trước | Sau | Nơi sửa |
|---|---|---|---|
| Chân trời khung buồng lái | 40 % chiều cao | 69 % (tính trên chiều cao kính, tương đương 55 % trên khung video có dải bảng điều khiển) | `cabview.js` (`c.hy`) |
| Cao độ camera | 2,9 m | 2,8 m (đã thử 2,4 m và 3,0 m, chốt 24/12/2026) | `CAMH` trong `cabview.js` và `scenery3d.js` |
| Góc nhìn ngang (tính cho khung 16:9 cùng chiều cao; tiêu cự theo chiều cao khung) | khoảng 57° | 45° lúc chậm, nới dần từ 40 km/h tới 67° ở 320 km/h (hiệu ứng tốc độ kiểu FOV) | `cabview.js` (`fovD`, `c.f`) |
| Khoảng cột điện | 50 m | 50 m, giữ nguyên (đã thử 35 m rồi trả lại; cảm giác nhanh tạo bằng hiệu ứng, không đổi khoảng cột). Hằng số `POLE_SP` | `cabview.js` (vòng lặp `gantry`, nhịp dây treo) |
| Cột tay đòn đơn (ngoài ga) | cao 8,5 m | 10 m | `cabview.js` (`colTop`, bóng cột `hc`) |
| Tay đòn dây phụ (trên) | 8,0 m, dây treo 7,4 m | 9,4 m, dây treo 8,8 m | `cabview.js` (`cant`, `shareFrom`) |
| Tay đòn chính (dưới) | 5,9 m | 5,9 m, giữ nguyên | |

Chưa áp dụng: nhoè chuyển động (tốn vẽ nhiều lần mỗi khung), mũi tàu (bỏ theo yêu cầu), dải bảng điều khiển (bỏ theo yêu cầu), rung và viền tối (không có trong video, đã bỏ). Giá dàn ở ga (xà dàn, mái đầu hồi) giữ độ cao cũ. Cửa sổ hành khách (`winview.js`) vẫn dùng khoảng cột 50 m và độ cao mắt 2,9 m. [?] Chưa chạy bộ test sau thay đổi này.
