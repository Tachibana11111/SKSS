// Lõi mô phỏng lái Shinkansen v0.4 (không phụ thuộc trình duyệt).
// Số liệu: docs/03 (tàu), 04 (lịch), 06 (ATC, ngưỡng thời tiết), 07 (lái), 09 (sự cố). Nhãn [I] = đơn giản hóa/suy luận (xem docs/10).
(function (root) {
  // hệ ATC theo tuyến [N, docs/06 §2]: ATC-NS (Tokaido/Sanyo), DS-ATC (Tohoku/Joetsu/Hokuriku/Hokkaido), KS-ATC (Kyushu/Nishi-Kyushu)
  const ATCN = { NS: 'ATC-NS', DS: 'DS-ATC', KS: 'KS-ATC' };
  const G = { aATC: 0.72, stopTol: 30, atcBuf: 400, turnoutV: 80 / 3.6, turnoutIn: 1300, turnoutOut: 870 };   // vùng 80 km/h bao cả đoạn cắt ghi chữ X (1300 m trước/720 m sau vạch + 150 m dài ghi) [I]; trước 18/11: 1150/630   // mẫu ATC [I]; ATC chặn ở vạch + 30 m; đệm khoảng cách 400 m [I]
  const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
  const NOTCH_MIN = -8, NOTCH_MAX = 13;
  const notchName = n => n > 0 ? 'P' + n : n === 0 ? 'N' : n === -8 ? 'EB' : 'B' + (-n);

  // ---- Loại tàu (docs/03 §2b). Số in nghiêng [I]: N700S, N700-8, S800, hệ số cản gió, công suất hiệu dụng
  const VEH = {
    'N700':   { name: 'N700',   len: 404.7, m: 715e3, a0: 0.72,  P: 14.5e6, vmax: 300 / 3.6, aB7: 0.75, aEB: 1.04, cap: 1323, cd: 1.0,  cars: 16 },
    'N700S':  { name: 'N700S',  len: 404.7, m: 700e3, a0: 0.72,  P: 14.5e6, vmax: 300 / 3.6, aB7: 0.75, aEB: 1.04, cap: 1323, cd: 1.0,  cars: 16 },
    'N700-8': { name: _t('N700 (8 toa)'), len: 204.7, m: 360e3, a0: 0.72, P: 8.4e6, vmax: 285 / 3.6, aB7: 0.75, aEB: 1.04, cap: 546, cd: 1.0, cars: 8 },
    'S800':   { name: '800 series', len: 152, m: 255e3, a0: 0.62, P: 5.6e6, vmax: 260 / 3.6, aB7: 0.75, aEB: 1.04, cap: 392, cd: 1.0, cars: 6 },
    'E7':     { name: 'E7 / W7', len: 300.0, m: 480e3, a0: 0.5, P: 9.6e6, vmax: 275 / 3.6, aB7: 0.75, aEB: 1.04, cap: 934, cd: 0.5, cars: 12 },
    'N700S-6': { name: _t('N700S 8000 (6 toa)'), len: 154.7, m: 275e3, a0: 0.72, P: 5.4e6, vmax: 260 / 3.6, aB7: 0.75, aEB: 1.04, cap: 391, cd: 1.0, cars: 6 },
    'H5':     { name: 'H5',     len: 253,   m: 453.5e3, a0: 0.475, P: 9.2e6, vmax: 320 / 3.6, aB7: 0.75, aEB: 1.04, cap: 658, cd: 0.55, cars: 10 },
    'E5':     { name: 'E5',     len: 253,   m: 453.5e3, a0: 0.475, P: 9.2e6, vmax: 320 / 3.6, aB7: 0.75, aEB: 1.04, cap: 723, cd: 0.55, cars: 10 }
  };
  // mini-Shinkansen: E6 (Komachi) và E8 (Tsubasa) 7 toa, khổ thân hẹp; số liệu công suất/khối lượng là [I]
  VEH['E6'] = { name: 'E6', len: 152.8, m: 335e3, a0: 0.5, P: 5.0e6, vmax: 320 / 3.6, aB7: 0.75, aEB: 1.04, cap: 338, cd: 0.6, cars: 7 };
  VEH['E8'] = { name: 'E8', len: 152.8, m: 336e3, a0: 0.5, P: 5.0e6, vmax: 300 / 3.6, aB7: 0.75, aEB: 1.04, cap: 355, cd: 0.6, cars: 7 };
  VEH['T4'] = { name: '923 Doctor Yellow', len: 177.1, m: 360e3, a0: 0.72, P: 6.0e6, vmax: 270 / 3.6, aB7: 0.75, aEB: 1.04, cap: 0, cd: 1.0, cars: 7 };          // tàu kiểm tra Tokaido/Sanyo; số liệu [K]
  VEH['E2'] = { name: _t('E2-1000 (đang rút dần)'), len: 251, m: 474e3, a0: 0.5, P: 9.6e6, vmax: 275 / 3.6, aB7: 0.75, aEB: 1.04, cap: 814, cd: 0.6, cars: 10 };            // đoàn đã rút (chạy Tohoku/Joetsu/Nagano); số liệu [K]
  VEH['E926'] = { name: 'E926 East i', len: 135.0, m: 300e3, a0: 0.5, P: 4.8e6, vmax: 275 / 3.6, aB7: 0.75, aEB: 1.04, cap: 0, cd: 0.6, cars: 6 };               // tàu kiểm tra JR East; số liệu [K]
  // tàu ghép hai đoàn (Hayabusa + Komachi, Yamabiko + Tsubasa): đoàn đầu + đoàn sau; parts dùng để vẽ từng đoạn
  function combo(a, b) { const A = VEH[a], B = VEH[b], gap = 2.5; return { name: A.name + ' + ' + B.name, len: A.len + gap + B.len, m: A.m + B.m, a0: (A.a0 * A.m + B.a0 * B.m) / (A.m + B.m), P: A.P + B.P, vmax: Math.min(A.vmax, B.vmax), aB7: 0.75, aEB: 1.04, cap: A.cap + B.cap, cd: (A.cd * A.len + B.cd * B.len) / (A.len + B.len), cars: A.cars + B.cars, parts: [a, b], gap }; }
  VEH['E5+E6'] = combo('E5', 'E6'); VEH['E5+E8'] = combo('E5', 'E8'); VEH['E6+E5'] = combo('E6', 'E5'); VEH['E8+E5'] = combo('E8', 'E5');
  Object.keys(VEH).forEach(k => { VEH[k].key = k; });
  const lenFactor = v => 0.55 + 0.45 * v.len / 404.7;

  // ---- Tuyến: giới hạn tốc độ (km thực dọc tuyến), hầm lớn, cảnh quan, độ dốc mô phỏng. Chỉ có [I] (số liệu thật: docs/02)
  const LINE_META = {
    tsk: {
      pa: '東海道・山陽・九州', atc: 'NS', defVeh: 'N700', flipDown: true, snow: [[385, 405, 120, _t('tuyết Sekigahara')], [405, 462, 170, _t('tuyết Maibara–Otsu')]],
      limits: [[0, 6.8, 110], [6.8, 90, 270], [90, 515.4, 285], [515.4, 1069.1, 300], [1069.1, 1325.9, 260]],
      tunnels: [],      // hầm lấy từ dữ liệu thật (L.struct, tên ở phần tử thứ 4): xem tools/build_struct.py
      biomes: [[0, 42, 'urban'], [70, 112, 'mountain'], [335, 352, 'urban'], [360, 372, 'urban'], [384, 420, 'mountain'], [452, 470, 'mountain'], [470, 520, 'urban'],
               [520, 560, 'urban'], [560, 700, 'mountain'], [660, 690, 'urban'], [820, 830, 'urban'], [870, 1060, 'mountain'], [1060, 1075, 'urban'], [1180, 1325.9, 'mountain']],
      grade: [[0, 515.4, 8, 20], [515.4, 1069.1, 9, 18], [1069.1, 1325.9, 13, 35]]   // [km0, km1, điển hình ‰, tối đa ‰]; hình dạng giả lập, tối đa theo docs/02
    },
    toh: {
      pa: '東北・北海道', atc: 'DS', defVeh: 'E5', flipDown: false, junctions: [{ km: 32.58, side: -1, branch: true, R: 4000, len: 1.5, to: 'Joetsu / Hokuriku', fk: { a0: 4.3, x0: -8.6, zb1: 338, code: '3-4-1o' } }, { km: 256.1, side: -1, branch: true, R: 1500, len: 1.2, to: 'Yamagata', fk: { a0: 15, x0: -19.3, zb1: 600 } }, { km: 498.5, side: -1, branch: true, one: true, R: 1500, len: 1.2, to: 'Akita' }], coupleMini: { maxKm: 496.5, p: 0.4, mini: 'E6' }, snow: [[330, 400, 230, _t('tuyết Sendai–Morioka')], [520, 674, 200, _t('tuyết Morioka–Shin-Aomori')]],
      limits: [[0, 31.3, 110], [31.3, 109, 275], [109, 496.5, 320], [496.5, 703.8, 260], [703.8, 719.6, 140], [719.6, 773.5, 160], [773.5, 786.3, 140], [786.3, 823.7, 260]],   // Hokkaido: đoạn dùng chung ray ba với tàu hàng (Shin-Nakaoguni–Kikonai) 140 km/h ngoài hầm, 160 km/h trong hầm Seikan [N]
      tunnels: [],
      biomes: [[0, 36, 'urban'], [100, 112, 'urban'], [320, 330, 'urban'], [490, 500, 'urban'], [520, 565, 'mountain'], [636, 674.9, 'mountain'], [674.9, 715, 'mountain'], [773.5, 823.7, 'field']],
      grade: [[0, 36, 15, 25], [36, 674.9, 7, 15], [674.9, 823.7, 8, 20.8]],
      refuges: [732.9, 755.9],     // 竜飛定点 (km 58.0 từ Shin-Aomori) và 吉岡定点 (81.0) trong hầm Seikan [N]
      // điểm cứu hộ trong hầm Seikan (cũ: 竜飛海底駅/吉岡海底駅; 2 sân ga bên, 2 đường; sân ga đã dỡ/rút ngắn khi đóng ga 3/2014). Toạ độ: Wikipedia JA (bài 竜飛定点, 吉岡定点), là điểm trên mặt đất gần nhất [N, hai nguồn lệch ≤ 80 m]; độ sâu [N]; km thực = km các ga + 営業キロ giữa các ga (19,5 / 23,0 / 32,3) [N, khớp refuges]
      refugeInfo: [{ km: 732.9, jp: '竜飛定点', kana: 'たっぴていてん', en: 'Tappi', lat: 41.25722, lon: 140.34806, depth: 135.0 }, { km: 755.9, jp: '吉岡定点', kana: 'よしおかていてん', en: 'Yoshioka', lat: 41.44222, lon: 140.23917, depth: 149.5 }],      // kana [K]: điền theo kiến thức nền, chưa đối chiếu nguồn
      notes: [{ km: 703.8, dir: 'down', text: _t('Vào đoạn dùng chung ray ba với tàu hàng (Shin-Nakaoguni–Kikonai, ~82 km): ≤ 140 km/h ngoài hầm, ≤ 160 km/h trong hầm Seikan (53,85 km).') },
              { km: 786.3, dir: 'up', text: _t('Vào đoạn dùng chung ray ba với tàu hàng (Kikonai–Shin-Nakaoguni): ≤ 140 km/h ngoài hầm, ≤ 160 km/h trong hầm Seikan.') },
              { km: 732.9, dir: 'down', text: _t('Dưới đáy biển eo Tsugaru (≈ 23 km). Nếu có cháy: không dừng giữa hầm, chạy tới điểm cứu hộ 吉岡 hoặc ra khỏi hầm.') },
              { km: 731.7, dir: 'down', text: _t('Sắp qua điểm cứu hộ 竜飛定点 (Tappi, sâu 135 m dưới mực nước biển, cũ là ga ngầm): sân ga hẹp hai bên, đèn thoát hiểm xanh.') },
              { km: 754.7, dir: 'down', text: _t('Sắp qua điểm cứu hộ 吉岡定点 (Yoshioka, sâu 149,5 m dưới mực nước biển, cũ là ga ngầm sâu nhất thế giới): sân ga hẹp hai bên, đèn thoát hiểm xanh.') },
              { km: 757.1, dir: 'up', text: _t('Sắp qua điểm cứu hộ 吉岡定点 (Yoshioka, sâu 149,5 m dưới mực nước biển, cũ là ga ngầm sâu nhất thế giới): sân ga hẹp hai bên, đèn thoát hiểm xanh.') },
              { km: 734.1, dir: 'up', text: _t('Sắp qua điểm cứu hộ 竜飛定点 (Tappi, sâu 135 m dưới mực nước biển, cũ là ga ngầm): sân ga hẹp hai bên, đèn thoát hiểm xanh.') }]
    },
    yam: {
      pa: '山形', atc: 'DS', defVeh: 'E8', flipDown: false,
      snow: [[262, 300, 100, _t('tuyết đèo Itaya')], [300, 403.7, 110, _t('tuyết Yamagata–Shinjo')]],
      limits: [[0, 31.3, 110], [31.3, 109, 275], [109, 255.1, 300], [255.1, 403.7, 130]],        // Fukushima–Shinjo là đường sắt thường khổ chuẩn: tối đa 130 km/h [N]
      curveA: 1.3, curveFrom: 255.1, tunnels: [], coupleMini: { maxKm: 255.1, p: 0.55, mini: 'E8' }, junctions: [{ km: 32.58, side: -1, branch: true, R: 4000, len: 1.5, to: 'Joetsu / Hokuriku', fk: { a0: 4.3, x0: -8.6, zb1: 338, code: '3-4-1o' } }, { km: 256.1, side: -1, line: 'toh', fk: { a0: 15, x0: -19.3, zb1: 600 } }],
      biomes: [[0, 36, 'urban'], [100, 112, 'urban'], [208, 220, 'urban'], [250, 262, 'urban'], [262, 292, 'mountain'], [292, 300, 'urban'], [336, 348, 'urban'], [348, 400, 'field'], [400, 403.7, 'urban']],
      grade: [[0, 36, 15, 25], [36, 255.1, 7, 15], [255.1, 296, 26, 37.5], [296, 403.7, 9, 20]],   // dốc tối đa 37,5‰ (đèo Itaya) [N]
      notes: [{ km: 255.1, dir: 'down', text: _t('Rời Shinkansen thật, vào đường sắt thường Ou (khổ chuẩn): ≤ 130 km/h, đường đơn gần hết chặng, nhiều đường ngang, cong gắt và dốc tới 37,5‰ ở đèo Itaya.') },
              { km: 311.2, dir: 'down', text: _t('Đoạn đường đôi Akayu–Kita-Akayu ngắn; sau đó đường đơn: tàu ngược chiều đợi ở ga.') },
              { km: 255.1, dir: 'up', text: _t('Sắp ghép với Yamabiko tại Fukushima (nếu là tàu ghép): dừng đúng vạch, chờ ghép xong.') }]
    },
    aki: {
      pa: '秋田', atc: 'DS', defVeh: 'E6', flipDown: false,
      snow: [[330, 400, 230, _t('tuyết Sendai–Morioka')], [496.5, 545, 95, _t('tuyết Sengan-toge')], [545, 623.8, 110, _t('tuyết Akita')]],
      limits: [[0, 31.3, 110], [31.3, 109, 275], [109, 496.5, 320], [496.5, 623.8, 130]],
      curveA: 1.3, curveFrom: 496.5, tunnels: [], coupleMini: { maxKm: 496.5, p: 0.6, mini: 'E6' }, junctions: [{ km: 32.58, side: -1, branch: true, R: 4000, len: 1.5, to: 'Joetsu / Hokuriku', fk: { a0: 4.3, x0: -8.6, zb1: 338, code: '3-4-1o' } }, { km: 256.1, side: -1, branch: true, R: 1500, len: 1.2, to: 'Yamagata', fk: { a0: 15, x0: -19.3, zb1: 600 } }, { km: 498.5, side: -1, line: 'toh', run: { km0: 497.8, km1: 497.65 } }],
      biomes: [[0, 36, 'urban'], [100, 112, 'urban'], [320, 330, 'urban'], [490, 500, 'urban'], [515, 548, 'mountain'], [548, 616, 'field'], [616, 623.8, 'urban']],
      grade: [[0, 36, 15, 25], [36, 496.5, 7, 15], [496.5, 545, 22, 37], [545, 623.8, 8, 18]],
      notes: [{ km: 496.5, dir: 'down', text: _t('Rời Shinkansen thật tại Morioka, vào Tazawako Line (đường sắt thường khổ chuẩn): ≤ 130 km/h, đường đơn, đường ngang, đèo Sengan-toge cong và dốc.') },
              { km: 572.1, dir: 'down', text: _t('Tại Omagari tàu đổi chiều chạy (switchback): từ đây tới Akita ghế quay ngược chiều. (Mô hình giữ nguyên hướng nhìn.)') }]
    },
    jts: {
      pa: '上越', atc: 'DS', defVeh: 'E7', flipDown: false, junctions: [{ km: 32.58, side: -1, line: 'toh', shared: true, fk: { a0: 4.3, x0: -8.6, zb1: 338, code: '3-4-1o' } }, { km: 110.62, side: -1, branch: true, R: 4000, len: 1.5, to: 'Hokuriku', xb: true }], snow: [[149.9, 246.6, 200, _t('tuyết Jomo-Kogen–Nagaoka')]],
      limits: [[0, 31.3, 110], [31.3, 133.2, 275], [133.2, 148.0, 260], [148.0, 300.81, 275]],       // hầm Nakayama có cong R=1.500 m: trang Wikipedia JP ghi 160 km/h (số cũ); lịch 2026 chạy nhanh hơn nhiều nên dùng 260 km/h [I]
      tunnels: [],      // hầm lấy từ dữ liệu thật (L.struct, tên ở phần tử thứ 4): xem tools/build_struct.py
      biomes: [[0, 37.4, 'urban'], [62.9, 73.2, 'urban'], [103.5, 114.9, 'urban'], [114.9, 238.4, 'mountain'], [238.4, 249.6, 'urban'], [288.1, 300.81, 'urban']],
      grade: [[0, 37.4, 15, 25], [37.4, 300.81, 8, 15]]
    },
    nks: {
      pa: '西九州', atc: 'KS', defVeh: 'N700S-6', flipDown: true, snow: [],
      limits: [[0, 66.0, 260]],
      tunnels: [[1.2, 6.9, 'Tawarazaka'], [14.5, 17.4, 'Kiba'], [35.5, 40.5, 'Kuyama'], [50.0, 57.5, 'Shin-Nagasaki']],   // tên [N]; vị trí km [I]
      biomes: [[0, 12, 'mountain'], [30, 36, 'field'], [43, 47, 'urban'], [47, 60, 'mountain'], [60, 66, 'urban']],
      grade: [[0, 66.0, 12, 30]]
    },
    hok: {
      pa: '北陸', atc: 'DS', defVeh: 'E7', flipDown: true, junctions: [{ km: 32.58, side: -1, line: 'toh', shared: true, fk: { a0: 4.3, x0: -8.6, zb1: 338, code: '3-4-1o' } }, { km: 110.62, side: -1, line: 'jts', shared: true, xb: true }], snow: [[143.6, 303.6, 200, _t('tuyết Karuizawa–Joetsu-Myoko')], [303.6, 579.2, 180, _t('tuyết Itoigawa–Tsuruga')]],
      limits: [[0, 31.3, 110], [31.3, 108.62, 275], [108.62, 579.2, 260]],
      tunnels: [],
      biomes: [[0, 37.4, 'urban'], [62.9, 73.2, 'urban'], [103.5, 115.6, 'urban'], [123.6, 163.6, 'mountain'], [221.6, 231.6, 'urban'], [243.6, 338.6, 'mountain'], [389.6, 401.6, 'urban'], [448.6, 461.6, 'urban'], [579.2 - 10, 579.2, 'urban']],
      grade: [[0, 37.4, 15, 25], [37.4, 108.62, 8, 15], [108.62, 150.6, 20, 30], [150.6, 579.2, 9, 15]],
      freq: [{ km: 153.1, len: 90, hz: [50, 60], label: '新軽井沢SP' }, { km: 297.1, len: 90, hz: [60, 50], label: '新高田SP' }, { km: 325.6, len: 90, hz: [50, 60], label: '新糸魚川SP' }]   // [N: SP của Wikipedia JP; km và chiều dài là I]
    }
  };
  const lineData = id => (root.LINES || {})[id];
  const DIFF = {
    easy:   { name: _t('Dễ'),         events: [1, 1], hint: 2, atcOver: 6 / 3.6, tolK: 2.0, comfortK: 6,  rate: 1.0, timeK: 0.5, eqk: 0,    fault: 0,   reopen: 0.05, confirm: 'auto', rare: 0 },
    normal: { name: _t('Thường'),     events: [2, 3], hint: 1, atcOver: 2 / 3.6, tolK: 1.0, comfortK: 12, rate: 1.0, timeK: 1.0, eqk: 0.1,  fault: 0,   reopen: 0.10, confirm: 'auto5', rare: 0.1 },
    hard:   { name: _t('Khó'),        events: [4, 5], hint: 0, atcOver: 0.5 / 3.6, tolK: 0.7, comfortK: 16, rate: 0.85, timeK: 1.3, eqk: 0.25, fault: 0.2, reopen: 0.15, confirm: 'manual', rare: 0.25 },
    expert: { name: _t('Chuyên gia'), events: [6, 7], hint: 0, atcOver: 0.3 / 3.6, tolK: 0.5, comfortK: 20, rate: 0.7, timeK: 1.6, eqk: 0.45, fault: 0.5, reopen: 0.20, confirm: 'manual', rare: 0.5 }
  };
  const WEATHER = { auto: _t('Ngẫu nhiên'), clear: _t('Trời quang'), rain: _t('Mưa lớn'), typhoon: _t('Bão (mưa + gió)'), snow: _t('Tuyết'), eqk: _t('Động đất'), real: _t('Thực tế (dữ liệu thật)') };
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---- Hình học tuyến -----------------------------------------------------
  const sOfKm = (km, dir, kmEnd) => dir === 'up' ? (kmEnd - km) * 1000 : km * 1000;
  const kmOfS = (s, dir, kmEnd) => dir === 'up' ? kmEnd - s / 1000 : s / 1000;
  function lineOf(id) { const L = lineData(id); if (!L) throw new Error(_t('Thiếu dữ liệu tuyến ') + id); if (!L.meta) {
      L.meta = LINE_META[id]; L.skm = L.stations.map(s => s.km); retimeInspect(L);
      if (L.meta.curveA && !L.meta._cl) {          // đường sắt thường: tốc độ qua đường cong v = sqrt(a·R) (a = gia tốc ngang cho phép, chưa có nghiêng thân) [I]
        L.meta._cl = true; const extra = [];
        for (const [a, b, R] of L.curves || []) if (a >= L.meta.curveFrom) { const v = Math.floor(3.6 * Math.sqrt(L.meta.curveA * R) / 5) * 5; if (v < 125) extra.push([a, b, Math.max(40, v)]); }
        L.meta.limits = L.meta.limits.concat(extra);
      }
      if (L.struct) { const named = L.meta.tunnels; L.meta.tunnels = L.struct.filter(g => g[2] === 't').map(g => { const n = named.find(t => t[0] === g[0] && t[1] === g[1]); return n ? n : g[3] ? [g[0], g[1], g[3]] : [g[0], g[1]]; }); }   // mọi hầm (kể cả hầm sinh theo tỷ lệ) [I]
    } return L; }
  // kết cấu nền (g đất / v cầu cạn / b cầu / t hầm) và đường cong tại km; cong: {R, sg} hoặc null
  // tra cứu theo khoảng km: dựng một lần chỉ mục đã sắp xếp (nếu các khoảng không chồng nhau) rồi tìm nhị phân; kết quả giống hệt duyệt tuần tự. Các hàm này được gọi hàng nghìn lần mỗi khung ở góc nhìn cửa sổ hành khách.
  function ivIndex(list) { const a = (list || []).slice().sort((x, y) => x[0] - y[0]); for (let i = 0; i + 1 < a.length; i++) if (a[i + 1][0] < a[i][1]) return null; return a; }
  function ivFind(a, km) { let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (a[m][0] <= km) { r = m; lo = m + 1; } else hi = m - 1; } return r >= 0 && km < a[r][1] ? a[r] : null; }
  function structAt(L, km) { let ix = L._stIx; if (ix === undefined || L._stSrc !== L.struct) { ix = L._stIx = ivIndex(L.struct); L._stSrc = L.struct; } if (ix === null) { for (const [a, b, k] of L.struct || []) if (km >= a && km < b) return k; return 'g'; } const e = ivFind(ix, km); return e ? e[2] : 'g'; }
  // ---- Giá đỡ dây điện trên cao (cabview.js, scene.js): kiểu giá theo kết cấu và bối cảnh, chất liệu cột đổi theo từng đoạn 6 km, kiểu treo dây theo tuyến. Nguồn và nhãn: docs/12 mục "Giá đỡ dây điện".
  // Không bao giờ có cột đứng giữa hai đường (supportColumns): hai cột ở hai mép ngoài hoặc một cột bên (đường đơn).
  const SUP_POLES = { tsk: ['steel', 'steel', 'conc'], toh: ['steel', 'conc', 'conc'], jts: ['conc', 'steel', 'pipe'], hok: ['conc', 'pipe', 'conc'], nks: ['conc', 'pipe', 'steel'], yam: ['steel', 'conc'], aki: ['steel', 'conc'] };
  const SUP_SIMPLE_FROM = { toh: 496.5, yam: 256.1, aki: 498.5, hok: 110.62 };      // km từ đó dùng simple catenary (trước đó là compound nặng chung với tuyến cha); jts luôn compound, nks luôn simple
  function wireAt(L, id, km) {
    if (id === 'tsk') { if (L._hkKm === undefined) { const h = L.stations.find(x => x.en === 'Hakata'); L._hkKm = h ? h.km : null; } return L._hkKm !== null && km > L._hkKm + 0.3 ? 'simple' : 'compound'; }      // Tokaido/Sanyo: compound nặng; Kyushu (sau Hakata): simple
    if (id === 'jts') return 'compound'; if (id === 'nks') return 'simple';
    return SUP_SIMPLE_FROM[id] !== undefined && km >= SUP_SIMPLE_FROM[id] ? 'simple' : 'compound';
  }
  // o: { single: tàu ở đoạn đường đơn, wide: hành lang rộng (ga nhiều đường) } → { kind: 'portal' | 'pipe' | 'cage' | 'bracket' | 'tunnel', pole: 'steel' | 'conc' | 'pipe', wire: 'compound' | 'simple' }
  function supportAt(L, id, km, o) {
    o = o || {}; const st = structAt(L, km), kind = st === 't' ? 'tunnel' : o.single ? 'bracket' : o.wide ? 'cage' : (st === 'v' || st === 'b') ? 'pipe' : 'portal';
    const pl = SUP_POLES[id] || ['steel'], hsh = hash01(Math.floor(km / 6) + 1, id.charCodeAt(0) * 31 + id.charCodeAt(1));
    let pole = pl[Math.floor(hsh * pl.length)]; if (kind === 'pipe' && pole === 'steel') pole = 'pipe';      // xà ống thép nhẹ đi với cột thép ống hoặc cột bê tông
    return { kind, pole, wire: wireAt(L, id, km) };
  }
  // vị trí các cột (X, m) của một giá: hai cột ở hai mép ngoài; đường đơn một cột bên; không bao giờ ở giữa hai đường (heads = X của các dây)
  function supportColumns(kind, xa, xb, heads) {
    const lo = Math.min(...heads), hi = Math.max(...heads), cols = kind === 'bracket' ? [xa] : kind === 'tunnel' ? [] : [xa, xb];
    return cols.filter(x => !(x > lo + 0.01 && x < hi - 0.01));
  }
  // Bố cục giá đỡ dây điện theo các đường (heads = X của dây) và hai mép hành lang (xa, xb; cột phải nằm ngoài hai mép này, nên không bao giờ cắm vào đường ray hay sân ga). Xem docs/12 mục "Giá đỡ mới (27/11/2026)".
  // o: { kind: kiểu từ supportAt ('tunnel' → giá trần hầm), inSt: đang ở vùng ga, noPair: không ghép cặp (nhánh/ngã rẽ) } → { type: 'cant' | 'gable' | 'truss' | 'tunnel', cols, arms, posts, singles, drops, m }
  //  cant: mỗi đường một cột bên + tay đòn (ngoài ga, vùng ghi còn ≤ 2 đường riêng biệt, ga đơn đường); gable: hai thanh thép góc tù úp ngược (đường đôi trong ga, hai đường kề nhau);
  //  truss: một xà dàn giữa hai cột ngoài (ga/vùng ghi từ 3 đường riêng biệt, hoặc đường đôi tách qua sân ga đảo); tunnel: không cột, giá treo cắm vào trần hầm.
  //  posts: bộ treo đôi {xm, xa, xb, real?} (real: chỉ một bên khi là làn lẻ); singles: dây treo riêng từ xà; drops: trụ treo đơn trong hầm. [I: bố cục do người dùng chốt 27/11/2026]
  const SUP_MERGE = 2.0, SUP_PAIR_MIN = 4.0, SUP_PAIR_MAX = 6.0, SUP_GABLE_MAX = 6.0;
  function supportPlan(heads, xa, xb, o) {
    o = o || {}; const hs = heads.slice().sort((p, q) => p - q), g = [];
    for (const x of hs) { const l = g[g.length - 1]; if (l && x - l.x1 < SUP_MERGE) { l.x1 = x; l.x = (l.x0 + x) / 2; } else g.push({ x0: x, x1: x, x }); }      // các làn chồng nhau (chưa tách khỏi ghi) coi là một
    const gx = g.map(q => q.x), m = gx.length, lo = Math.min(xa, xb), hi = Math.max(xa, xb), posts = [], singles = [], drops = [];
    const pairUp = tunnel => { let i = 0; while (i < m) {
      if (o.noPair) { singles.push(gx[i]); i++; continue; }      // đường nhánh/ngã rẽ vẽ riêng từng đường: không dùng chung bộ treo
      if (i + 1 < m && gx[i + 1] - gx[i] >= SUP_PAIR_MIN && gx[i + 1] - gx[i] <= SUP_PAIR_MAX) { posts.push({ xm: (gx[i] + gx[i + 1]) / 2, xa: gx[i], xb: gx[i + 1] }); i += 2; }
      else if (i + 1 < m && gx[i + 1] - gx[i] < SUP_PAIR_MIN) { singles.push(gx[i]); i++; }      // còn đang tách: mỗi đường một dây treo riêng
      else { const l = gx[i]; if (tunnel) drops.push(l); else { const dir = i === 0 ? -1 : i === m - 1 ? 1 : (l - gx[i - 1] > gx[i + 1] - l ? -1 : 1); posts.push({ xm: l + dir * 2.15, xa: dir > 0 ? l : l + dir * 4.3, xb: dir > 0 ? l + dir * 4.3 : l, real: [l] }); } i++; } } };
    if (o.kind === 'tunnel') { pairUp(true); return { type: 'tunnel', m, cols: [], arms: [], posts, singles, drops, lanes: gx }; }
    const gap = m === 2 ? gx[1] - gx[0] : 0;
    if (m === 1 || (m === 2 && !o.inSt)) {
      const arms = m === 1 ? [[Math.abs(xa - gx[0]) <= Math.abs(xb - gx[0]) ? xa : xb, gx[0]]] : [[lo, gx[0]], [hi, gx[1]]];
      return { type: 'cant', m, cols: arms.map(a => a[0]), arms, posts, singles, drops, lanes: gx }; }
    // o.throat: cổ ga hai đầu (trong vùng ga nhưng ngoài phạm vi sân ga) luôn dùng xà dàn đan lưới (17/12/2026, người dùng chốt); hai thanh thép góc tù chỉ còn trong phạm vi sân ga
    if (m === 2 && gap <= SUP_GABLE_MAX && !o.throat) { posts.push({ xm: (gx[0] + gx[1]) / 2, xa: gx[0], xb: gx[1] }); return { type: 'gable', m, cols: [lo, hi], arms: [], posts, singles, drops, lanes: gx }; }
    pairUp(false); return { type: 'truss', m, cols: [lo, hi], arms: [], posts, singles, drops, lanes: gx };
  }
  // Đoạn đường trên nền đất (kết cấu 'g'; không phải cầu cạn, cầu, hầm, ga): tấm bê tông dưới ray và hàng rào thép hai bên, cách cột giá đỡ 1 m về phía ngoài, hở ở đường ngang (chỉ Yamagata, Akita). [I: quy ước thiết kế của game, không phải dữ liệu từng đoạn]
  const FENCE_H = 3.6, FENCE_OFF = 1.0, XING_GAP_KM = 0.0055, FENCE_XGAP = XING_GAP_KM * 1000;      // cao ngang tàu (N700 ≈ 3,65 m), cách cột 1 m, nửa chiều dài chỗ hở ở đường ngang (5,5 m)
  // Cầu bộ hành (10/12/2026, người dùng chốt): chỉ còn ở các ga của hai tuyến mini-Shinkansen SAU Fukushima / Morioka; mọi ga khác không có. Số lối vẫn theo mã bố cục ga (Layout.bridgeCountOf).
  const FOOTBRIDGE_FROM = { yam: 255.1, aki: 496.5 };
  // Rào quanh ga (10/12/2026, người dùng chốt): hai tuyến mini sau Fukushima / Morioka bỏ tường rào quanh ga, thay bằng lan can sau sân ga; riêng năm ga Yamagata sau đây giữ tường rào (Toge, Osawa, Sakuranbo-Higashine, Sodesaki, Shinjo). Mọi ga khác giữ tường rào như cũ.
  const WALL_KEEP = { yam: ['Toge', 'Osawa', 'Sakuranbo-Higashine', 'Sodesaki', 'Shinjo'] };      // Akita (ga cuối) và Omagari (ga đổi chiều) không có tường bao quanh ga nhưng vẫn còn tường chắn giảm chấn cuối đường (vẽ riêng ở hai đầu tuyến / Omagari, không thuộc tường bao ga); Shinjo giữ nguyên tường bao
  function stationWall(L, stn) { const m = FOOTBRIDGE_FROM[L.id]; if (m === undefined || stn.km <= m + 0.05) return true; return !!(WALL_KEEP[L.id] && WALL_KEEP[L.id].includes(stn.en)); }
  function miniStation(L, stn) { const m = FOOTBRIDGE_FROM[L.id]; return m !== undefined && stn.km > m + 0.05; }      // ga thuộc đoạn mini-Shinkansen (sau Fukushima / Morioka)
  function footbridgeN(L, stn) { const m = FOOTBRIDGE_FROM[L.id]; return m !== undefined && stn.km > m + 0.05 ? root.Layout.bridgeCountOf(stn.lay || '2-2-0') : 0; }
  function slabAt(L, km, nearStation) { if (nearStation || structAt(L, km) !== 'g') return false; const m = FOOTBRIDGE_FROM[L.id]; return !(m !== undefined && km > m); }      // tấm bê tông / lót nền dưới ray chỉ ở nền đất của Shinkansen thường; hai tuyến mini (sau Fukushima / Morioka) là đường sắt thường: đá dăm, không lót nền (10/12/2026)
  function fenceAt(L, km, nearStation) { if (nearStation || structAt(L, km) !== 'g') return false; for (const k of L.xings || []) if (Math.abs(k - km) < XING_GAP_KM) return false; return true; }
  function curveAt(L, km) { for (const [a, b, R, sg] of L.curves || []) if (km >= a && km < b) return { R, sg, a, b }; return null; }
  function biomeAt(L, km) { const m = L.meta; let ix = m._bmIx; if (ix === undefined || m._bmSrc !== m.biomes) { ix = m._bmIx = ivIndex(m.biomes); m._bmSrc = m.biomes; } if (ix === null) { for (const [a, b, t] of m.biomes) if (km >= a && km < b) return t; return 'field'; } const e = ivFind(ix, km); return e ? e[2] : 'field'; }
  function gradeKm(L, km) {                                               // ‰ theo chiều tăng km: mô phỏng [I]
    let typ = 8, mx = 20; for (const [a, b, t, m] of L.meta.grade) if (km >= a && km < b) { typ = t; mx = m; }
    const n = Math.sin(km * 0.37 + 1.1) * 0.55 + Math.sin(km * 0.91 + 0.4) * 0.3 + Math.sin(km * 2.3 + 2.0) * 0.15;
    let dmin = 1e9; const sk = L.skm; let lo = 0, hi = sk.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (sk[mid] <= km) lo = mid; else hi = mid; }
    dmin = Math.min(Math.abs(km - sk[lo]), Math.abs(sk[hi] - km));
    const flat = clamp((dmin - 0.6) / 1.2, 0, 1);                           // ga nằm trên đoạn bằng
    return clamp(n * typ * 1.6, -mx, mx) * flat;
  }
  function gradeAt(W, s) { const km = kmOfS(s, W.dir, W.line.kmEnd); const g = gradeKm(W.line, km); return W.dir === 'up' ? -g : g; }  // ‰ theo chiều chạy (+ là lên dốc)
  function limitKm(L, km) { let v = null; for (const [a, b, lv] of L.meta.limits) if (km >= a && km < b) v = v === null ? lv : Math.min(v, lv); return v === null ? 285 : v; }
  function staticLimit(W, T, s) { const km = kmOfS(s, W.dir, W.line.kmEnd); return Math.min(limitKm(W.line, km) / 3.6, T.veh.vmax); }
  function staticBoundaries(W, T) {   // [s bắt đầu đoạn, tốc độ] theo chiều chạy
    const out = []; for (const [a, b, lv] of W.line.meta.limits) { const sa = sOfKm(a, W.dir, W.line.kmEnd), sb = sOfKm(b, W.dir, W.line.kmEnd); out.push([Math.min(sa, sb), Math.min(lv / 3.6, T.veh.vmax)]); } return out;
  }
  // hầm có phần thân tàu đang nằm trong (đầu tàu ở x, thân dài len): trả {name, len, lo, hi} hoặc null; tính mọi hầm, không phân biệt dài ngắn (theo yêu cầu 14/12/2026). Mảng hầm theo chiều chạy dựng một lần mỗi (tuyến, chiều) [I]
  function tunnelAt(W, x, len) {
    const m = W.line.meta, key = '_tunNm' + W.dir; let c = m[key]; if (!c || c.src !== m.tunnels) { c = m[key] = { src: m.tunnels, a: m.tunnels.map(([k0, k1, nm]) => { const p = sOfKm(k0, W.dir, W.line.kmEnd), q = sOfKm(k1, W.dir, W.line.kmEnd); return { lo: Math.min(p, q), hi: Math.max(p, q), name: nm || '' }; }).sort((p, q) => p.lo - q.lo) }; }
    const a = c.a; let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (a[mid].lo <= x) { r = mid; lo = mid + 1; } else hi = mid - 1; }
    if (r < 0 || a[r].hi < x - (len || 0)) return null; const t = a[r]; return { name: t.name, len: t.hi - t.lo, lo: t.lo, hi: t.hi };
  }
  // loại cửa hầm theo mật độ nhà OSM (tools/tunnel_kinds.js -> tunnel-kinds.js): 'u' đô thị (mặt toà nhà, đèn trần), 'h' đồi có nhà, 'm' núi/ruộng; hầm không có trong bảng: theo biome như cũ [I]
  function tunnelKindAt(L, km, strict) {
    const T = (typeof window !== 'undefined' ? window : globalThis).TUNNEL_KIND, a = T && T[L.id];
    if (a) for (const r of a) if (km >= r[0] - 0.001 && km <= r[1] + 0.001) return r[2];
    return strict ? null : biomeAt(L, km) === 'urban' ? 'u' : 'm';
  }
  function tunnelForestAt(L, km) {      // tỷ lệ rừng quanh hầm (0–1, OSM) của hầm có trong tunnel-kinds.js; không có: 0,5
    const T = (typeof window !== 'undefined' ? window : globalThis).TUNNEL_KIND, a = T && T[L.id];
    if (a) for (const r of a) if (km >= r[0] - 0.001 && km <= r[1] + 0.001 && r[4] != null) return r[4];
    return 0.5;
  }
  function tunnelConcreteAt(L, km) {      // cửa hầm gần km nhất có kè bê tông chống sạt mái dốc (hai bên cửa là đồi rừng, OSM; tunnel-kinds.js phần tử 6, 7) [I]
    const T = (typeof window !== 'undefined' ? window : globalThis).TUNNEL_KIND, a = T && T[L.id];
    if (a) for (const r of a) if (km >= r[0] - 0.003 && km <= r[1] + 0.003) return !!(Math.abs(km - r[0]) <= Math.abs(km - r[1]) ? r[5] : r[6]);
    return false;
  }
  function tunnelWallAt(L, km) {      // cửa hầm kiểu tường chắn đứng + cửa tròn: hầm núi/đồi (m, h) cách mọi ga > 1,5 km, trừ cửa ra thẳng đất trống (có dữ liệu OSM mà rừng < 30 % và không có kè) [I]
    const k = tunnelKindAt(L, km); if (k !== 'm' && k !== 'h') return false;
    const t = L.meta.tunnels.find(q => km >= q[0] - 0.003 && km <= q[1] + 0.003); if (!t) return false;
    const nearA = Math.abs(km - t[0]) <= Math.abs(km - t[1]), kp = nearA ? t[0] : t[1];
    if (!L.stations.every(s => Math.abs(s.km - kp) > 1.5)) return false;
    const T = (typeof window !== 'undefined' ? window : globalThis).TUNNEL_KIND, a = T && T[L.id], r = a && a.find(x => km >= x[0] - 0.003 && km <= x[1] + 0.003);
    return !(r && r[4] != null && r[4] < 0.3 && !(nearA ? r[5] : r[6]));
  }
  // các khoảng hầm LIỀN MẠCH (km): hầm cách nhau ≤ 1 m (kể cả khít 0 m như 第1上野 / 上野(上野地下駅) / 第2上野) gộp thành một, để không hiện cửa ra/vào giả giữa hai hầm; tên hầm vẫn đổi theo vị trí (tunnelAt)
  function tunnelSpans(L) {
    const m = L.meta; if (m._tunSp && m._tunSpSrc === m.tunnels) return m._tunSp;
    const a = m.tunnels.map(t => [t[0], t[1]]).sort((p, q) => p[0] - q[0]), out = [];
    for (const [x, y] of a) { const l = out[out.length - 1]; if (l && x <= l[1] + 0.001) l[1] = Math.max(l[1], y); else out.push([x, y]); }
    m._tunSpSrc = m.tunnels; return (m._tunSp = out);
  }
  function inTunnel(W, x) {      // khoảng s của các hầm theo chiều chạy, gộp chồng và sắp xếp một lần cho mỗi (tuyến, chiều)
    const m = W.line.meta, key = '_tunIv' + W.dir; let c = m[key]; if (!c || c.src !== m.tunnels) { const iv = m.tunnels.map(([k0, k1]) => { const a = sOfKm(k0, W.dir, W.line.kmEnd), b = sOfKm(k1, W.dir, W.line.kmEnd); return [Math.min(a, b), Math.max(a, b)]; }).sort((p, q) => p[0] - q[0]), mg = []; for (const v of iv) { const l = mg[mg.length - 1]; if (l && v[0] <= l[1]) l[1] = Math.max(l[1], v[1]); else mg.push(v.slice()); } c = m[key] = { src: m.tunnels, iv: mg }; }
    const a = c.iv; let lo = 0, hi = a.length - 1, r = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (a[mid][0] <= x) { r = mid; lo = mid + 1; } else hi = mid - 1; } return r >= 0 && x <= a[r][1];
  }

  // ---- Lịch tàu --------------------------------------------------------------
  const trainSeq = rec => rec.s.map(e => ({ i: e[0], arr: e[1], dep: e[2], stop: !e[3] }));
  function timeAt(L, rec, i) {
    const seq = trainSeq(rec), km = j => L.stations[j].km, down = rec.d === 'down';
    const e = seq.find(x => x.i === i); if (e && e.stop) return e.arr != null ? e.arr : e.dep;
    const idxs = seq.map(x => x.i); const lo = Math.min(idxs[0], idxs[idxs.length - 1]), hi = Math.max(idxs[0], idxs[idxs.length - 1]);
    if (i < lo || i > hi) return null;
    let a = null, b = null;
    for (const x of seq) { if (!x.stop) continue; const before = down ? km(x.i) <= km(i) : km(x.i) >= km(i); if (before) a = x; else { b = x; break; } }
    if (!a || !b) return null;
    const ta = a.dep != null ? a.dep : a.arr, tb = b.arr != null ? b.arr : b.dep, p = (km(i) - km(a.i)) / (km(b.i) - km(a.i)); return ta + (tb - ta) * p;
  }
  function makeTrip(lineId, rec, fromI, toI) {
    const L = lineOf(lineId), seq = trainSeq(rec);
    const a = seq.findIndex(e => e.i === fromI && e.stop), b = seq.findIndex(e => e.i === toI && e.stop);
    if (a < 0 || b < 0 || b <= a) return null;
    const t0 = seq[a].dep != null ? seq[a].dep : seq[a].arr;
    const M = seq.slice(a, b + 1).map(e => ({ name: _s(L.stations[e.i]), rom: L.stations[e.i].en, jp: L.stations[e.i].jp, i: e.i, s: sOfKm(L.stations[e.i].km, rec.d, L.kmEnd), stop: e.stop, loop: stationLoop(L, e.i, rec.d), sig: !!L.stations[e.i].sig, arr: e.arr != null ? e.arr - t0 : null, dep: e.dep != null ? e.dep - t0 : null }));
    M[0].arr = null; M[0].dep = 0; M[M.length - 1].dep = null;
    return { lineId, rec, dir: rec.d, M, t0, label: _tl(rec.t, rec.n), seq };
  }
  function fillPlan(M) {
    const stops = M.map((m, k) => m.stop ? k : -1).filter(k => k >= 0);
    M.forEach((m, k) => {
      if (m.stop) { m.pt = m.arr != null ? m.arr : m.dep; return; }
      const a = stops.filter(q => q < k).pop(), b = stops.find(q => q > k);
      if (a === undefined || b === undefined) { m.pt = null; return; }
      const ta = M[a].dep != null ? M[a].dep : M[a].arr, tb = M[b].arr != null ? M[b].arr : M[b].dep;
      m.pt = ta + (tb - ta) * (m.s - M[a].s) / (M[b].s - M[a].s);
    });
    return M;
  }
  const catalogOf = (L, dir) => L.trains.filter(t => t.d === dir);
  function pickLead(L, catalog, trip) {
    const fromI = trip.M[0].i, toI = trip.M[trip.M.length - 1].i, lo = Math.min(fromI, toI), hi = Math.max(fromI, toI), tOur = timeAt(L, trip.rec, fromI);
    let best = null, bestGap = 1e9;
    for (const rec of catalog) {
      if (rec === trip.rec) continue;
      const tf = timeAt(L, rec, fromI); if (tf == null) continue;
      const gap = tOur - tf; if (gap < 60 || gap > 1500) continue;
      let ok = true;
      for (let i = lo; i <= hi; i++) { const a = timeAt(L, rec, i), b = timeAt(L, trip.rec, i); if (a == null || b == null) continue; if (a > b + 5) { ok = false; break; } }
      if (ok && gap < bestGap) { best = rec; bestGap = gap; }
    }
    return best;
  }
  function passers(L, catalog, trip) {
    const out = {};
    trip.M.forEach((m, k) => {
      if (k === 0 || k === trip.M.length - 1 || !m.stop || !m.loop || m.arr == null) return;
      const arr = trip.t0 + m.arr, dep = trip.t0 + (m.dep != null ? m.dep : m.arr);
      for (const rec of catalog) {
        if (rec === trip.rec || ownPair(trip.rec, rec, L.stations[m.i].km)) continue; const e = trainSeq(rec).find(x => x.i === m.i); if (e && e.stop) continue;
        const t = timeAt(L, rec, m.i); if (t == null) continue;
        if (t > arr - 5 && t < dep + 60) (out[k] = out[k] || []).push({ label: labelAt(rec, L.stations[m.i].km), t: t - trip.t0, v: vehAt(rec, L.stations[m.i].km) });
      }
      for (const sh of shareInfo(L)) {            // tàu của tuyến cha chạy chung đường (trước ngã rẽ) thông qua ga ta đang đỗ ở đường tránh
        if (!sh.j.shared || m.i > sh.maxI) continue;
        for (const rec of sh.LF.trains) {
          if (rec.d !== trip.dir || ownPair(trip.rec, rec, L.stations[m.i].km)) continue; const e = trainSeq(rec).find(x => x.i === m.i); if (e && e.stop) continue;
          const t = timeAt(sh.LF, rec, m.i); if (t == null) continue;
          if (t > arr - 5 && t < dep + 60) (out[k] = out[k] || []).push({ label: labelAt(rec, sh.LF.stations[m.i].km), t: t - trip.t0, v: vehAt(rec, sh.LF.stations[m.i].km) });
        }
      }
    });
    return out;
  }

  // ---- Tàu -------------------------------------------------------------------
  function newTrain(M, W, opts) {
    opts = opts || {}; const cpDone = !!opts.cp && (M[M.length - 1].i >= M[0].i ? M[0].i >= opts.cp[0] : M[0].i <= opts.cp[0]);      // chuyến bắt đầu sau ga ghép/tách: đã ở dạng đoàn sau khi ghép/tách
    const veh = cpDone ? VEH[opts.cp[1]] : (VEH[opts.veh] || VEH['N700']), downTrip = M[M.length - 1].i >= M[0].i;
    const T = { M, W, veh, load: opts.load != null ? opts.load : 0.7, k: 0, x: M[0].s, v: 0, f: 0, cmd: 0, pw: 0, bk: opts.lead ? 0 : 7, pwCut: false, notch: 0, a: 0, phase: 'dwell', dwellT: 0, started: false, atc: false, atcCount: 0, atcOk: 0, confirmed: false, needConfirm: false,
      allowed: 0, why: '', results: [], log: [], comfort: 0, jerkTime: 0, earlyDep: 0, excused: 0, holds: {}, forced: -1, cut: false, arrT: 0, free: 0,
      lamp: 'auto', lampBad: 0, atcOn: true, atcMode: 3, atcWarn: false, warnBad: 0, atcArm: -1e9, atcOffBad: 0, atcCuts: 0, door: opts.lead ? 'closed' : 'open', doorT: 0, doorDur: 0, willReopen: false, doorFaultOnce: false, cs: false, csSet: 0, wiper: false, horn: 0, hornAt: -99, hornPen: 0, wiperBad: 0, 
      xingHit: 0, cp: opts.cp ? { i: opts.cp[0], v: opts.cp[1], done: cpDone, kind: downTrip ? 'split' : 'join' } : null, coup: null, cc: null, gapX: 0, deadViol: 0, vcbUntil: -1e9, bt: 0, kwh: 0, regen: 0, grade: 0, anx: 0, anxMax: 0, paAt: -999, fireTunnel: 0, waitFor: null, blockedT: 0, trace: [],
      isLead: !!opts.lead, label: opts.label || '', id: opts.id || '' };
    // chuyến mini-Shinkansen xuất phát từ Tokyo: bắt đầu bằng cảnh ghép với đoàn Tohoku ở sân ga (khoảng cách thu lại rồi nối)
    if (T.cp && !T.cp.done && downTrip && M[0].i === 0 && T.veh.parts) { T.coup = { kind: 'join0', byDwell: true, dur: 45, to: T.veh }; T.gapX = 46; }
    return T;
  }
  const massOf = T => T.veh.m + T.load * T.veh.cap * 70;
  const resistOf = (T, v) => (2000 + 80 * v) * (massOf(T) / 715e3) + 19.5 * v * v * T.veh.cd * lenFactor(T.veh);
  const tractiveOf = (T, v) => Math.min(T.veh.m * T.veh.a0, T.veh.P / Math.max(v, 1));
  const EBCMD = T => -T.veh.aEB / T.veh.aB7;
  const handleCmd = T => T.bk > 0 ? (T.bk >= 8 ? EBCMD(T) : -T.bk / 7) : (T.pwCut ? 0 : T.pw / 13);      // cần ga bị ngắt (đã phanh khi đang kéo): không có lực kéo tới khi về N
  const nextTarget = T => { for (let j = T.k + 1; j < T.M.length; j++) if (T.M[j].stop || T.forced === j) return j; return T.M.length - 1; };
  const allTrains = W => [W.player, W.lead].concat(W.net ? W.net.trains : []).filter(Boolean);
  // tàu sắp rẽ vào đường tránh ở ga có đường thông qua (trong 2,5 km) coi như rời đường chính: tàu sau vẫn chạy thẳng
  function offMain(O) { if (O.phase !== 'run' || O.cut) return false; const j = nextTarget(O), m = O.M[j]; return !!(m && m.loop && m.stop && Math.abs(m.s - O.x) < 2500); }
  // tàu chạy trước thuộc tuyến cha đã qua hẳn ngã rẽ (chiều xuống): nó đi đường chính, không còn cản đường ta
  function leadDiverged(W, Ld) {
    if (Ld.fj === undefined || W.dir !== 'down') return false; return Ld.x - Ld.veh.len > sOfKm(W.line.meta.junctions[Ld.fj].km, 'down', W.line.kmEnd) + 60;
  }
  function leaderOf(T) {
    const W = T.W; if (!W.net) return T.isLead ? null : (W.lead && W.lead.x > T.x ? W.lead : null);
    let best = null; for (const O of W.net.trains) { if (O === T || O.phase === 'end' || O.x <= T.x || (best && O.x >= best.x)) continue; if (O.phase === 'dwell' ? !(stopsWhereFull(W, T, O)) : offMain(O)) continue; best = O; } return best;
  }
  // ---- Ghi (đường rẽ vào đường sân ga): giới hạn 80 km/h [I] từ 1.300 m trước vạch tới 870 m sau vạch (bao cả ghi chéo ở 1300/720 m), chỉ với ga có đường dừng khác đường chính
  function stationDiverts(L, i, dir, W) { const Ly = root.Layout; if (!Ly || !L.stations[i] || !L.stations[i].lay) return false; return Ly.diverts(L.stations[i].lay, dir, Ly.pickOf(L.stations[i], i, W)); }
  const divertsAt = (T, j) => { const m = T.M[j]; return !!(m && (m.stop || T.forced === j || (j === T.k && T.phase !== 'end')) && !m.mainStop && stationDiverts(T.W.line, m.i, T.W.dir, T.W)); };
  const geoS = m => m.sOrig !== undefined ? m.sOrig : m.s;      // vị trí gốc của ga (hình học sân ga/ghi); m.s có thể lùi lại khi chờ ghép
  // đoạn vòng của đường chính qua ghi (Sendai chiều xuống): tàu chạy trên đường chính (thông qua, hoặc đã đỗ ở đường chính) bị giới hạn 80 km/h [I] suốt đoạn vòng; tàu rẽ vào đường sân ga đã có vùng 80 km/h bao cả đoạn này
  function turnoutZones(T) { const out = [], Ly = root.Layout; for (let j = 0; j < T.M.length; j++) { const m = T.M[j]; if (divertsAt(T, j)) out.push({ s0: geoS(m) - G.turnoutIn, s1: geoS(m) + G.turnoutOut, v: G.turnoutV, j });
      else if (Ly && Ly.detourSpan && T.W.line.stations[m.i] && T.W.line.stations[m.i].lay) { const ds = Ly.detourSpan(T.W.line.stations[m.i].lay, T.W.dir); if (ds) out.push({ s0: geoS(m) + ds.z0, s1: geoS(m) + ds.z1, v: G.turnoutV, j }); } } return out; }
  // vị trí các ghi và ghi chéo (chữ X) mà đoàn tàu đi qua quanh một ga: dùng cho âm thanh
  function switchPoints(T) { const pts = []; for (let j = 0; j < T.M.length; j++) { const m = T.M[j], sM = geoS(m), dv = divertsAt(T, j);
    const Ly = root.Layout; for (const xv of Ly && Ly.xovers ? Ly.xovers(T.W.line.stations[m.i], T.W.dir, false) : [{ z: -1300 }, { z: 720 }]) pts.push(sM + xv.z + 35, sM + xv.z + 115); if (dv) pts.push(sM - G.turnoutIn, sM + G.turnoutOut); } return pts.sort((a, b) => a - b); }
  // sức chứa ga: số đường dừng cùng chiều (ít nhất 1) so với số tàu đang đỗ ở vạch; ga ĐẦY thì tàu cũng định dừng ở ga đó phải chờ phía sau, ATC giữ khoảng cách như với tàu đi trước (ga 2 đường dừng đã có 2 tàu thì tàu thứ ba không được đi xuyên qua)
  function dwellersAt(W, O) { const m = O.M[O.k]; if (!m) return 0; let n = 0; for (const X of allTrains(W)) if (!X.ghost && X.phase === 'dwell' && X.atMark && X.M[X.k] && X.M[X.k].i === m.i) n++; return n; }
  function stopCap(W, i) { const Ly = root.Layout, st = W.line.stations[i]; return Math.max(1, Ly && st && st.lay ? Ly.stopCount(st.lay, W.dir) : 1); }
  function stationFull(W, O) { const m = O.M[O.k]; return !!m && dwellersAt(W, O) >= stopCap(W, m.i); }
  // ga có làn thông THEO CHIỀU dir: cờ loop của ga (chữ số thứ ba của mã, đúng cả hai chiều) hoặc bố cục các đường của chiều đó (Okutsugaru-Imabetsu chỉ chiều xuống, Kikonai chỉ chiều lên)
  function stationLoop(L, i, dir) { const st = L.stations[i], Ly = root.Layout; return !!(st && (st.loop || (Ly && Ly.hasThrough && st.lay && Ly.hasThrough(st.lay, dir)))); }
  function stationHasThrough(W, i) { return stationLoop(W.line, i, W.dir); }
  function stopsWhereFull(W, T, O) {      // tàu T gặp ga đầy phía trước: tàu định dừng ở đó phải chờ; tàu chạy suốt cũng phải chờ nếu ga không có đường thông riêng (không phải ga loại ...-1: ở đó tàu đỗ nằm ở đường dừng, đường thông còn trống)
    if (O.phase !== 'dwell' || !O.atMark) return false; const mo = O.M[O.k]; if (!mo) return false; const full = stationFull(W, O), onMain = !!mo.mainStop;      // onMain: dừng khẩn ở ĐƯỜNG CHÍNH (quá gần để rẽ ghi): tàu đỗ chắn cả đường thông, kể cả ga có đường thông riêng
    if (!full && !onMain) return false;
    for (let j = T.k; j < T.M.length; j++) { const mt = T.M[j]; if (mt.i === mo.i) return mt.stop ? full : (onMain || !stationHasThrough(W, mo.i)); } return false; }
  // ga có từ 2 đường dừng cùng chiều: hai tàu có thể đỗ cùng lúc (mỗi tàu một đường); chỉ 1 đường: tàu sau phải chờ phía sau
  function sharesPlatformLane(W, Ld) { const Ly = root.Layout, m = Ld.M[Ld.k], st = m && W.line.stations[m.i]; return !!(Ly && st && st.lay && Ly.stopCount(st.lay, W.dir) >= 2); }
  function allowedSpeed(T) {
    const W = T.W;
    if (T.phase === 'dwell' || T.phase === 'end') { T.why = T.phase === 'end' ? '' : 'ga'; return 0; }
    if (T.cut) { T.why = 'eqk'; return 0; }
    const x = T.x; let a = staticLimit(W, T, x), why = 'line', hard = Infinity;      // hard: đường cong phanh liên tục an toàn (ga đích, tàu phía trước, chặn ghép): mức trần cho phép nội suy (làm mượt) không được vượt
    for (const [s0, vz] of staticBoundaries(W, T)) if (s0 > x && vz < a) { const q = Math.sqrt(vz * vz + 2 * G.aATC * (s0 - x)); if (q < a) a = q; }
    for (const z of W.zones) {
      if (z.hold || W.t < z.tA || W.t > z.tB) continue;
      const zv = z.kind === 'atcfault' && T.atcMode === 1 && T === W.player ? 30 / 3.6 : z.v;      // vùng ATC mất mã: ở nấc CHẠY CHẬM được chạy qua ≤ 30 km/h
      if (x >= z.s0 && x < z.s1) { if (zv < a) { a = zv; why = z.kind; } }
      else if (z.s0 > x && zv < a) { const q = Math.sqrt(zv * zv + 2 * G.aATC * (z.s0 - x)); if (q < a) { a = q; why = z.kind; } }
    }
    for (const z of turnoutZones(T)) {       // ghi vào / ra đường sân ga
      if (x >= z.s0 && x < z.s1) { if (z.v < a) { a = z.v; why = 'turnout'; } }
      else if (z.s0 > x && z.v < a) { const q = Math.sqrt(z.v * z.v + 2 * G.aATC * (z.s0 - x)); if (q < a) { a = q; why = 'turnout'; } }
    }
    T.free = a;
    const j = nextTarget(T), tgt = T.M[j].s, d = tgt + G.stopTol - x; let q = d > 0 ? Math.sqrt(2 * G.aATC * d) : 0; if (!T.M[j].thru) hard = Math.min(hard, q);
    if (W.line.meta.atc === 'KS' && !T.M[j].thru && q >= 60 / 3.6 && q < 170 / 3.6) q = (q >= 160 / 3.6 ? 160 : q >= 110 / 3.6 ? 110 : 60) / 3.6;      // KS-ATC: dừng ga phanh BA giai đoạn (160 → 110 → 60 km/h, dưới 60 theo mẫu liên tục) [N: ba giai đoạn; các mức km/h là I]
    if (q < a && !T.M[j].thru) { a = q; why = 'stop'; }
    const L = leaderOf(T);
    if (L && L.phase !== 'end' && !leadDiverged(W, L) && !(L.phase === 'dwell' && L.atMark && sharesPlatformLane(W, L) && !stationFull(W, L)) && !offMain(L)) {
      const gap = L.x - L.veh.len - x - G.atcBuf;
      if (gap < 15000) { const qq = gap > 0 ? Math.sqrt(2 * G.aATC * gap) : 0; hard = Math.min(hard, qq); if (qq < a) { a = qq; why = 'lead'; } }
    }
    { const ob = T === W.player ? W.obs : null;      // đoàn khác (từ danh mục lịch toàn quốc) chạy hoặc dừng giữa đường phía trước: ATC giữ khoảng cách như với tàu đi trước thật, không thể vượt
      if (ob) { const gap = ob.x + ob.v * (W.t - ob.t) - ob.len - x - G.atcBuf; if (gap < 15000) { const qq = gap > 0 ? Math.sqrt(2 * G.aATC * gap) : 0; hard = Math.min(hard, qq); if (qq < a) { a = qq; why = 'lead'; W.obsLabel = ob.label; } } } }
    { const jg = T === W.player ? joinGate(T) : null;      // tàu nhánh chưa được vào phạm vi ga ghép khi đoàn Tohoku chưa về ga: ATC chặn ở điểm trước đầu ga
      if (jg && x < jg.sIn) { const dj = jg.s - 60 - x, qq = dj > 0 ? Math.sqrt(2 * G.aATC * dj) : 0; /* dừng sớm hơn điểm chặn 60 m; lỡ vượt thì giữ chặt (v = 0) cho tới đầu sân ga */ hard = Math.min(hard, qq); if (qq < a) { a = qq; why = 'lead'; W.obsLabel = jg.js.label; } } }
    if (T.mapCap !== undefined && T.mapCap < a) { a = T.mapCap; why = T.mapWhy || 'eqk'; }      // tàu vào buồng lái từ bản đồ: bản đồ của tàu ta đang giữ tàu này (động đất, mưa gió lớn) thì phải dừng
    if (T.mapCap !== undefined) hard = Math.min(hard, T.mapCap);
    T.hard = hard; T.why = why; return a;
  }

  // ---- Điều khiển của người lái ---------------------------------------------
  function cancelCS(T, why) { if (T.cs) { T.cs = false; if (!T.isLead) T.W.say('info', _t('Chạy tốc độ không đổi: TẮT') + (why ? ' (' + why + ')' : '')); } }
  // Chạy lùi (chỉ chế độ nhà phát triển, UI chặn ở index.html): bật/tắt chỉ khi tàu đã dừng hẳn; T.v là độ lớn tốc độ nên về 0 xong mới đổi chiều được; giới hạn tốc độ và ATC giữ như khi chạy tiến
  function toggleReverse(T) {
    const W = T.W; if (T.v > 0.05) { W.say('warn', _t('Chỉ đổi giữa chạy tiến và chạy lùi khi tàu đã dừng hẳn (0 km/h).')); return false; }
    if (T.phase !== 'run' || T.finished) { W.say('warn', _t('Chạy lùi chỉ dùng được khi tàu đang ở đường chạy (không ở ga đang đỗ).')); return false; }
    T.rev = !T.rev; T.pw = 0; W.say('info', T.rev ? _t('Chạy lùi: BẬT. Kéo cần gia tốc để lùi; về 0 km/h rồi bấm lại để chạy tiến.') : _t('Chạy lùi: TẮT. Tàu chạy tiến như bình thường.')); return true;
  }
  // cần ga (P0 = N … P13) và cần phanh (N … B7, EB): phanh có thể áp dù cần ga đang ở nấc cao (ga bị NGẮT giữa chừng, không tự về N); muốn kéo lại phải đưa phanh về N rồi đưa cần ga về N, sau đó mới kéo lại
  function setPower(T, n) { n = clamp(Math.round(n), 0, 13);
    if (n > T.pw && (T.bk > 0 || T.pwCut)) { if (!T.isLead && T.W.t - (T.lastIlk === undefined ? -99 : T.lastIlk) > 3) { T.lastIlk = T.W.t; T.W.say('warn', T.bk > 0 ? _t('Cần phanh chưa về N: không kéo được (liên động).') : _t('Cần ga đang bị ngắt: đưa cần ga về N rồi mới kéo lại.')); } return false; }
    if (n !== T.pw && T.cs) cancelCS(T, _t('thao tác cần gia tốc')); T.pw = n; if (n === 0) T.pwCut = false; return true; }
  // EB (phanh khẩn cấp): từ B7 lên EB người lái phải bấm HAI lần (W W) trong 3 s; đã vào EB (người lái, ATC khẩn cấp, mất điện/động đất, tự lái gặp sự kiện khẩn) thì khoá nấc phanh cho tới khi tàu dừng hẳn
  // Thiết bị "người chết" (deadman, giống EB装置 [K]): chế độ chấm điểm và chế độ tự do khi tắt tự lái. Không thao tác gì 60 s thì điện đàm yêu cầu bấm Y; 5 s sau vẫn chưa bấm thì chuông bíp 10 s (vẫn chờ Y); hết 10 s không bấm thì tàu tự vào EB (khoá tới khi dừng hẳn) và bị trừ điểm. Chỉ tính khi tàu đang chạy (v > 0), mọi thao tác của người lái đặt lại bộ đếm (Sim.dmTouch, gọi từ các hàm act ở index.html nên xem lại chuyến cũng tái hiện đúng)
  const DM = { idle: 60, ask: 5, alarm: 10, pen: 6, penMax: 24 };
  function dmTouch(T) { const d = T && T.dm; if (d && d.stage === 0) d.idle = 0; }
  function dmAck(T) { const d = T && T.dm; if (!d || d.stage === 0) { dmTouch(T); return false; } d.stage = 0; d.idle = 0; d.t = 0; T.W.say('info', _t('Đã xác nhận. Cảm ơn.')); return true; }
  function dmStep(W, T, dt, auto) {
    if (!W.deadman || T !== W.player || T.isLead || T.ghost) return; const d = T.dm || (T.dm = { idle: 0, stage: 0, t: 0 });
    if (auto || T.phase !== 'run' || T.finished || T.v < 0.5 || T.cut || T.ebLatch) { d.idle = 0; d.stage = 0; d.t = 0; return; }
    if (d.stage === 0) { d.idle += dt; if (d.idle >= DM.idle) { d.stage = 1; d.t = 0; W.say('warn', _t('Điện đàm: lái tàu hãy xác nhận còn tỉnh táo, bấm Y.')); } return; }
    d.t += dt;
    if (d.stage === 1 && d.t >= DM.ask) { d.stage = 2; d.t = 0; W.say('bad', _t('CHƯA XÁC NHẬN! Bấm Y ngay, nếu không tàu sẽ tự phanh khẩn cấp (EB).')); }
    else if (d.stage === 2 && d.t >= DM.alarm) { goEB(T); T.dmEb = (T.dmEb || 0) + 1; d.stage = 0; d.idle = 0; d.t = 0; T.log.push(['DM', W.t, _t('EB do không thao tác (thiết bị người chết)')]); W.say('bad', _t('Không xác nhận: tàu tự vào EB (thiết bị người chết). Chờ tàu dừng hẳn.')); }
  }
  const EB_ARM_S = 3;
  function goEB(T) { T.ebLatch = true; T.ebArm = undefined; T.pw = 0; T.pwCut = false; T.bk = 8; cancelCS(T, _t('phanh')); }
  function setBrake(T, n, force) { n = clamp(Math.round(n), 0, 8); const W = T.W;
    if (T.ebLatch && T.v > 0.05 && !force) { if (!T.isLead && W && W.t - (T.lastEbLock === undefined ? -99 : T.lastEbLock) > 3) { T.lastEbLock = W.t; W.say('warn', _t('Đã vào EB: không đổi được nấc phanh cho tới khi tàu dừng hẳn.')); } return false; }
    if (n === 8 && T.bk < 8 && !force) { if (T.ebArm === undefined || !W || W.t - T.ebArm > EB_ARM_S) { T.ebArm = W ? W.t : 0; if (W && !T.isLead) W.say('warn', _t('Bấm thêm lần nữa để vào EB (phanh khẩn cấp: không nhả được cho tới khi tàu dừng hẳn).')); return false; } goEB(T); return true; }
    T.ebArm = undefined; T.bk = n; if (n > 0) { if (T.pw > 0) T.pwCut = true; cancelCS(T, _t('phanh')); } return true; }
  function coast(T) { T.pw = 0; T.bk = 0; T.pwCut = false; cancelCS(T, _t('về N')); }
  function toggleCS(T) {
    if (T.cs) { cancelCS(T); return; }
    if (T.phase !== 'run' || T.v < 70 / 3.6 || T.atc) { T.W.say('warn', _t('Chỉ bật tốc độ không đổi khi đang chạy ≥ 70 km/h và ATC không phanh.')); return; }
    T.cs = true; T.csSet = Math.round(T.v * 3.6 / 5) * 5 / 3.6; T.pw = 0; T.bk = 0; T.pwCut = false; T.W.say('info', _t('Chạy tốc độ không đổi: BẬT {0} km/h ([ ] đổi ±5 km/h).', Math.round(T.csSet * 3.6)));
  }
  function adjustCS(T, d) { if (T.cs) T.csSet = clamp(T.csSet + d / 3.6, 70 / 3.6, T.veh.vmax); }
  function toggleWiper(T) { T.wiper = !T.wiper; }
  // đèn pha: chế độ tự động / bật / tắt do lái tàu chọn. Cần đèn khi trong hầm, ban đêm (trước 6:18, sau 17:54) hoặc mưa lúc nhá nhem
  function needsLight(W, T) { const h = (((W.trip.t0 + W.t) % 86400) + 86400) % 86400 / 3600; return inTunnel(W, T.x) || h < 6.3 || h > 17.9 || (W.rainHere && (h < 7.2 || h > 16.8)); }
  const lampOn = (W, T) => !T.cut && (T.lamp === 'on' || (T.lamp !== 'off' && needsLight(W, T)));
  function cycleLamp(T) { T.lamp = T.lamp === 'auto' ? 'on' : T.lamp === 'on' ? 'off' : 'auto'; }
  function honk(T) {
    const W = T.W; if (W.t - T.hornAt < 0.6 && T.started) return; T.hornAt = W.t; T.horn = 1.4; T.hornN = (T.hornN || 0) + 1;
    for (const z of W.workers || []) if (!z.checked && T.x >= z.s0 - 800 && T.x <= z.s1) z.hornOK = true;
  }
  // Cần ATC 4 nấc (mockup docs/mockups/atc_switch.html): 3 = BẬT (tự phanh khi vượt), 2 = CHỈ BÁO (vòng giới hạn + chuông, không tự phanh), 1 = CHẠY CHẬM (trần 30 km/h, tự phanh nếu vượt), 0 = CẮT (không bảo vệ; phải xác nhận: bấm lại trong 4 s).
  // T.atcOn giữ nghĩa cũ (false khi CẮT) để mã cũ dùng được. Mỗi lần đi một nấc: A hạ nấc, D tăng nấc.
  const ATC_NAMES = [_t('CẮT'), _t('CHẠY CHẬM 30'), _t('CHỈ BÁO'), _t('BẬT')];
  function atcApply(T, n, quiet) {
    const W = T.W, was = T.atcMode; T.atcMode = n; T.atcOn = n !== 0; T.atcArm = -1e9; T.needConfirm = false; if (n !== 3 || was === 0) T.atc = false; T.atcWarn = false;
    if (quiet || T.ghost) return;
    if (n === 0) { if (T.phase === 'run' && T.v > 1) T.atcCuts++; W.say('bad', _t('ATC: ĐÃ CẮT. KHÔNG còn phanh tự động bảo vệ. Chỉ cắt khi có lệnh; giữ tốc độ ≤ 30 km/h theo quy định [I]. Bấm D để chuyển lên nấc CHẠY CHẬM.')); }
    else if (n === 1) W.say('warn', _t('ATC: CHẠY CHẬM. Trần tốc độ 30 km/h, ATC vẫn tự phanh nếu vượt.'));
    else if (n === 2) W.say('warn', _t('ATC: CHỈ BÁO. ATC chỉ kêu chuông khi vượt giới hạn, KHÔNG tự phanh: bạn tự giữ tốc độ (vượt giới hạn bị trừ điểm nặng hơn).'));
    else W.say('info', _t('ATC: BẬT.'));
  }
  // d = -1: hạ một nấc (A), +1: tăng một nấc (D). Xuống CẮT phải xác nhận (lần đầu chỉ "lên cò", lần hai trong 4 s mới cắt).
  function atcMove(T, d) {
    const W = T.W, m = T.atcMode === undefined ? 3 : T.atcMode, n = clamp(m + d, 0, 3); if (n === m) return m;
    if (n === 0 && !T.ghost) { if (W.t - T.atcArm <= 4) { atcApply(T, 0); return 0; } T.atcArm = W.t; W.say('warn', _t('CẮT ATC? Bấm A lần nữa trong 4 giây để xác nhận.')); return 'arm'; }
    atcApply(T, n); return n;
  }
  // bấm chuột vào nấc i: đi một nấc theo hướng nấc đó (không nhảy cách nấc)
  function atcGo(T, i) { const m = T.atcMode === undefined ? 3 : T.atcMode; return i === m ? m : atcMove(T, i > m ? 1 : -1); }
  // tương thích bản ghi cũ (lệnh atcsw: bật/cắt như trước)
  function toggleATC(T) { if (T.atcOn === false) { atcApply(T, 3, true); if (!T.ghost) T.W.say('info', _t('ATC: BẬT.')); return 'on'; } if (T.ghost) { atcApply(T, 0, true); T.atc = false; return 'off'; } if (T.W.t - T.atcArm <= 4) { atcApply(T, 0); return 'off'; } T.atcArm = T.W.t; T.W.say('warn', _t('CẮT ATC? Bấm A lần nữa trong 4 giây để xác nhận.')); return 'arm'; }
  function confirmATC(T) { if (T.atc) T.confirmed = true; }
  // phát thanh trấn an hành khách (giảm bất an); hồi lại sau 45 s
  function announcePA(T) {
    const W = T.W; if (W.mission) return false;      // tàu kiểm tra không chở khách
    if (W.t - T.paAt < 45) { W.say('info', _t('Vừa phát thanh xong, đợi thêm ') + Math.ceil(45 - (W.t - T.paAt)) + ' s.'); return false; }
    T.paAt = W.t; T.anx = Math.max(0, T.anx - 45); W.paCount = (W.paCount || 0) + 1; W.say('stop', _t('Đã phát thanh cho hành khách (mức bất an giảm).')); W.paEvent = W.t; return true;
  }
  function answerDecision(W, which) {
    const d = W.decision; if (!d) return false; const o = which === 'a' ? d.a : d.b; W.decision = null; o.fn(W); W.decisions = (W.decisions || 0) + 1; return true;
  }
  // Thời gian mở cửa tối thiểu theo loại ga, phân loại theo SỐ CHUYẾN DỪNG ở ga (so với ga đông nhất cùng tuyến) [I, người dùng chốt 10/12/2026]: ga nhỏ 35 s, vừa 50 s, khá lớn 60 s, ga lớn 90 s;
  // ga phải tránh tàu (có tàu thông qua trong lúc ta đỗ) ≥ 180 s; không vượt quá thời gian dừng trong lịch trừ ~15 s cho mở/đóng cửa (lịch chỉ có độ phân giải 1 phút) và không dưới 30 s. Tàu đến muộn vẫn phải đỗ đủ mức này.
  const _stopCnt = {};
  function stopCounts(L) { let c = _stopCnt[L.id]; if (!c) { c = L.stations.map(() => 0); for (const t of L.trains) for (const e of t.s) if (!e[3]) c[e[0]]++; _stopCnt[L.id] = c; } return c; }
  function minOpenFor(T, j, mk) {
    const W = T.W, c = stopCounts(W.line), f = c[mk.i] / Math.max(...c, 1); let base = f >= 0.9 ? 90 : f >= 0.6 ? 60 : f >= 0.35 ? 50 : 35;
    const pl = W.passers && W.passers[j]; if (pl && pl.length) base = Math.max(base, 180);
    const plan = mk.arr != null && mk.dep != null ? mk.dep - (mk.arr0 !== undefined && mk.arr0 !== null ? mk.arr0 : mk.arr) : null;
    return Math.max(30, plan != null ? Math.min(base, plan - 15) : base);      // trừ ~15 s: 5 s trễ mở cửa + thời gian đóng cửa nằm trong thời gian dừng của lịch
  }
  function requestClose(T) {
    const W = T.W;
    if (T.phase !== 'dwell' || T.v > 0.05 || T.door !== 'open') return false;
    if (T.coup) return false;      // đang ghép / tách toa: trưởng tàu tự biết khi nào xong và tự đóng cửa (chuyến thật gọi lại requestClose mỗi nhịp), không thông báo "chưa thể đóng cửa" liên tục nữa (10/12/2026)
    if (T.k > 0 && (T.openT || 0) < (T.minOpen || 20)) return false;      // chưa đủ thời gian mở cửa tối thiểu của loại ga: trưởng tàu tự đóng khi đủ, không báo; tàu đến muộn vẫn phải đỗ đủ mức này
    T.door = 'closing'; T.doorT = 0; T.doorDur = 9 + (T.k === 0 ? 0 : W.rnd() * 6);
    T.depMel = null; { const Mel = root.Melody, mk = T.M[T.k];      // ga có melody khởi hành: đèn cửa chỉ xanh sau PA nhắc + ngắt + melody (thời lượng cố định, không phụ thuộc giọng đọc)
      if (Mel && !T.isLead) { const id = Mel.dep(W.line, mk.i, W.dir); if (id) { T.depMel = id; T.doorDur = Math.max(T.doorDur, Mel.depChain(W.line, mk.i, W.dir)); } } }
    T.willReopen = T.doorFaultOnce || W.rnd() < W.diff.reopen; T.doorFaultOnce = false;
    if (!T.isLead) W.say('info', _t('Trưởng tàu: bắt đầu đóng cửa...'));
    return true;
  }
  function doorStep(T, dt) {
    if (T.door === 'opening') { T.doorT += dt; if (T.doorT >= T.doorDur) { T.door = 'open'; T.doorT = 0; T.openT = 0; } return; }
    if (T.door !== 'closing') return;
    const W = T.W; T.doorT += dt;
    if (T.doorT >= T.doorDur) {
      if (T.willReopen) { T.door = 'open'; T.willReopen = false; T.dwellT = Math.max(T.dwellT, 20); T.openT = 0; T.minOpen = 15; T.excused += T.doorDur + 4;      // cửa kẹt do hành khách/cửa lỗi, trưởng tàu xử lý: thời gian mất thêm không tính lỗi của người lái
        W.say('warn', _t('Trưởng tàu: cửa bị kẹt (hành khách/cửa lỗi), mở lại. Trưởng tàu sẽ đóng cửa lại.')); W.faults = (W.faults || []).filter(f => f.kind !== 'door'); }
      else { T.door = 'closed'; W.say('info', _t('Trưởng tàu: đã đóng cửa (các toa báo xanh). Được khởi hành: hạ cần phanh về N rồi kéo cần ga.')); if (T.k === 0 && !T.started) { T.started = true; W.running = true; } if (W.sw) swFlip(T); }
    }
  }
  // Ghép / tách toa của tàu mini-Shinkansen tại Fukushima (Yamabiko + Tsubasa) và Morioka (Hayabusa + Komachi). Thời gian lấy từ thời gian dừng trong lịch [I]
  const COUPLE_GAP = 2.5, coupLeft = T => T.coup.byDwell ? Math.max(0, T.coup.dur - T.dwellT) : Math.max(0, T.coup.end - T.W.t);
  function startCoupling(T, mk) {
    if (!T.cp || T.cp.done || mk.i !== T.cp.i) return;
    if (T.cp.kind === 'join') { joinSync(T); const js = joinState(T.W, T); if (js && !js.arrived) { T.cpWait = true; return; } }      // đoàn Tohoku chưa vào ga: chờ, chưa nối
    const W = T.W, to = VEH[T.cp.v], plan = mk.arr != null && mk.dep != null ? mk.dep - (mk.arr0 !== undefined && mk.arr0 !== null ? mk.arr0 : mk.arr) : 360, dur = clamp(plan - 90, 100, 300);      // arr0: giờ đến kế hoạch gốc (trước khi dời theo giờ đoàn Tohoku tới)
    T.coup = { end: W.t + dur, to, kind: T.cp.kind }; T.cp.done = true;
    if (T.isLead) return;
    if (T.cp.kind === 'join') W.say('info', _t('Ghép toa: {0} nối vào phía sau đoàn {1} đang chờ ở sân ga. Chờ nối xong (~{2} s), đừng khởi hành.', VEH[to.parts[1]].name, VEH[to.parts[0]].name, Math.round(dur)));
    else W.say('info', _t('Tách toa: {0} ở phía sau được tách ra và ở lại sân ga; {1} chạy tiếp một mình sang tuyến riêng. Chờ tách xong (~{2} s).', VEH[T.veh.parts[1]].name, to.name, Math.round(dur)));
  }
  function coupStep(T) {
    const c = T.coup; if (!c) return; const W = T.W;
    if (c.kind === 'join0') {              // ghép ở Tokyo: đoàn Tohoku ở phía sau chạy tới nối vào
      T.gapX = Math.max(0, 46 * (1 - T.dwellT / 30)); if (T.dwellT < c.dur) return;
      T.gapX = 0; T.coup = null; if (!T.isLead) W.say('stop', _t('Ghép xong ở Tokyo: đoàn {0} ({1} toa, {2} m). Được khởi hành.', T.veh.name, T.veh.cars, Math.round(T.veh.len))); return;
    }
    if (c.kind === 'pjoin0') {            // ta (E5) ở sân ga Tokyo: tàu nhánh lùi từ phía trước vào nối vào đầu ta
      const mp = W.parked.find(p => p.cc); if (mp) mp.front = T.M[0].sOrig + 46 * Math.max(0, 1 - T.dwellT / 30);
      if (T.dwellT < c.dur) return;
      const m = T.M[0]; T.veh = c.to; T.coup = null; T.x += m.sOrig - m.s; m.s = m.sOrig; delete m.sOrig; W.parked = W.parked.filter(p => !p.cc);
      if (!T.isLead) { W.cabSwitchAt = W.t; W.say('stop', _t('Ghép xong ở Tokyo: {0} ({1} toa, {2} m). Chuyển sang buồng lái đầu đoàn (đầu tàu nhánh); ta được kéo cùng. Được khởi hành.', T.veh.name, T.veh.cars, Math.round(T.veh.len))); } return;
    }
    if (c.kind === 'pjoin') {             // chiều lên: tàu nhánh tiến vào nối vào đuôi ta (quãng đường giảm dần theo hàm bình phương)
      const el = c.byDwell ? T.dwellT : W.t - c.tA, mp = W.parked.find(p => p.cc), u = Math.min(1, el / c.aDur); if (mp) mp.front = T.x - T.veh.len - COUPLE_GAP - c.D0 * (1 - u) * (1 - u);
      if (c.byDwell ? T.dwellT < c.dur : W.t < c.end) return;
      T.veh = c.to; T.coup = null; W.parked = W.parked.filter(p => !p.cc);
      if (!T.isLead) W.say('stop', _t('Ghép xong: {0} ({1} toa, {2} m). Được khởi hành.', T.veh.name, T.veh.cars, Math.round(T.veh.len))); return;
    }
    if (W.t < c.end) return;
    if (c.kind === 'psplit') {            // chiều xuống: tàu nhánh (phía trước) tách ra; đầu E5 lùi về đúng vị trí đầu E5, tàu nhánh đứng ở vị trí cũ rồi chạy trước
      const mv = VEH[c.mini], m = T.M[T.k], x0 = T.x; T.veh = c.to; T.coup = null; T.x -= mv.len + COUPLE_GAP; if (m.sOrig === undefined) { m.sOrig = m.s; m.s -= mv.len + COUPLE_GAP; }
      W.parked.push({ key: c.mini, front: x0, kind: 'wait', jn: T.cc.jn, cc: 1, own: true, mv: { v: 0, a: 0.7, vmax: 34, delay: 25, t0: W.t } });
      if (!T.isLead) { W.cabSwitchAt = W.t; W.say('stop', _t('Tách xong: {0} sắp chạy trước vào tuyến nhánh. Về buồng lái E5 (đoàn {1} toa, {2} m). Chờ nó rời ga rồi khởi hành.', mv.name, T.veh.cars, Math.round(T.veh.len))); } return;
    }
    const from = T.veh; T.veh = c.to; T.coup = null;
    if (c.kind === 'split') {
      if (!T.isLead) W.parked.push({ key: from.parts.find(k => k !== c.to.key), front: T.x - c.to.len - COUPLE_GAP, kind: 'left' });          // phần Tohoku ở lại sân ga
    } else {
      const m = T.M[T.k]; if (m.sOrig !== undefined) { if (!T.isLead) { W.cabSwitchAt = W.t; W.say('info', _t('Chuyển sang buồng lái đầu đoàn (đầu tàu Tohoku). Đoàn đã nối xong, không dịch chuyển: chỉ đổi vị trí lái.')); } T.x += m.sOrig - m.s; m.s = m.sOrig; delete m.sOrig; }                              // đầu đoàn mới = đầu tàu Tohoku đã chờ
      W.parked = W.parked.filter(p => p.kind !== 'wait');
    }
    if (!T.isLead) W.say('stop', T.veh.parts ? _t('Ghép xong: đoàn {0} ({1} toa, {2} m). Được khởi hành.', T.veh.name, T.veh.cars, Math.round(T.veh.len)) : _t('Tách xong: còn {0} ({1} toa, {2} m) chạy tiếp. Được khởi hành.', T.veh.name, T.veh.cars, Math.round(T.veh.len)));
  }
  // ---- người chơi lái chuyến Tohoku (E5): ghép / tách với tàu nhánh. Hayabusa/Hayate ghép E6 (Akita) ở Morioka, Yamabiko ghép E8 (Yamagata) ở Fukushima; Nasuno không ghép.
  // Chiều xuống: mini ở PHÍA TRƯỚC (nối ở Tokyo rồi ta lùi vạch dừng nhường chỗ; tách ở ga nhánh: mini chạy trước vào tuyến nhánh, ta ở lại rồi đi tiếp). Chiều lên: mini nối vào ĐUÔI ta ở ga nhánh. Tỉ lệ và các quy tắc là [I].
  // Ghép cặp: một chuyến Tohoku và chuyến mini (Akita/Yamagata) cùng số hiệu, cùng giờ, cùng ga dừng trên đoạn chung luôn nối đoàn (Hayabusa 1 + Komachi 1, Yamabiko 123 + Tsubasa 123...). Dò từ dữ liệu lịch của hai tuyến mini; không còn tuỳ chọn hay xác suất. Khoá: tên|số hiệu|chiều.
  let PAIRS = null, PAIRS_FOR = null; const RPAIRS = new Map();
  function miniPairs() {
    const LN = root.LINES; if (!LN || !LN.toh) return {}; if (PAIRS_FOR === LN) return PAIRS; PAIRS_FOR = LN; PAIRS = {}; RPAIRS.clear();
    const T = LN.toh, ti = new Map(T.stations.map((st, k) => [st.jp, k])), MINI = { aki: 'E6', yam: 'E8' };
    for (const id of ['aki', 'yam']) { const L = LN[id]; if (!L) continue;
      for (const t of L.trains) { if (!t.cp) continue; const st = t.s.filter(e => !e[3]), sp = st.findIndex(e => e[0] === t.cp[0]); if (sp < 0) continue;
        const sig = (t.d === 'down' ? st.slice(0, sp + 1) : st.slice(sp)).map(e => [ti.get(L.stations[e[0]].jp), e[1], e[2]]); if (sig.some(x => x[0] === undefined)) continue;
        const hs = T.trains.filter(h => h.d === t.d && String(h.n) === String(t.n) && sig.every(([k, a, d]) => { const e = h.s.find(y => y[0] === k && !y[3]); return e && e[1] === a && e[2] === d; }));
        if (hs.length === 1) { const sk = ti.get(L.stations[t.cp[0]].jp); PAIRS[hs[0].t + '|' + hs[0].n + '|' + hs[0].d] = { mini: MINI[id], line: id, split: sk, splitKm: T.stations[sk].km, rec: t, toh: hs[0] }; RPAIRS.set(t, { rec: hs[0], mini: MINI[id], line: id, split: sk, splitKm: T.stations[sk].km }); } } }
    return PAIRS;
  }
  const miniPairOf = rec => rec && miniPairs()[rec.t + '|' + rec.n + '|' + rec.d] || null;
  // Đoàn ghép (Tohoku + mini): thông tin cho phần hiển thị. role 'toh' (bản ghi Tohoku, có mini đi cùng) hoặc 'mini' (bản ghi Komachi/Tsubasa); sh = đoạn đi chung (km từ Tokyo ≤ splitKm).
  function coupleOf(rec) {
    if (!rec) return null; const p = miniPairOf(rec); if (p) return { role: 'toh', self: rec, partner: p.rec, mini: p.mini, line: p.line, splitKm: p.splitKm };
    miniPairs(); const r = RPAIRS.get(rec); return r ? { role: 'mini', self: rec, partner: r.rec, mini: r.mini, line: r.line, splitKm: r.splitKm } : null;
  }
  // nhãn chuyến của người chơi: đang là đoàn ghép (veh có parts) thì "Hayabusa 36 + Komachi 36"; tách rồi thì chỉ tên chuyến của mình
  function hudLabel(W, T) {
    const rec = W.trip && W.trip.rec, ci = coupleOf(rec); if (!ci || !T.veh || !T.veh.parts) return W.trip.label;
    const a = ci.role === 'toh' ? rec : ci.partner, b = ci.role === 'toh' ? ci.partner : rec; return _tl(a.t, a.n) + ' + ' + _tl(b.t, b.n);
  }
  // logo tuyến cạnh nhãn tàu trên HUD (assets/lineicons/*.svg, 配線略図.net, CC BY 4.0): theo mác tàu; đoàn ghép có hai mác thì hai logo cho tới khi tách; tàu kiểm tra (không có mác trong bảng) không có logo.
  // Tohoku (Hayabusa, Hayate, Yamabiko, Nasuno) sang Hokkaido (quá Shin-Aomori) thì đổi sang logo Hokkaido theo vị trí; Joetsu và Hokuriku dùng chung hình Tohoku (như trang nguồn); San-yo dùng chung hình Tokaido
  const LOGO_OF = { Nozomi: 'tokaido', Hikari: 'tokaido', Kodama: 'tokaido', Mizuho: 'tokaido', Sakura: 'tokaido', Tsubame: 'kyushu', Kamome: 'nishi_kyushu', Hayabusa: 'tohoku', Hayate: 'tohoku', Yamabiko: 'tohoku', Nasuno: 'tohoku', Toki: 'tohoku', Tanigawa: 'tohoku', Asama: 'tohoku', Hakutaka: 'tohoku', Kagayaki: 'tohoku', Tsurugi: 'tohoku', Tsubasa: 'yamagata', Komachi: 'akita' };
  function logosOf(W, T) {
    const rec = W && W.trip && W.trip.rec; if (!rec || !T) return [];
    const ci = coupleOf(rec), recs = ci && T.veh && T.veh.parts ? (ci.role === 'toh' ? [rec, ci.partner] : [ci.partner, rec]) : [rec];
    const sa = W.lineId === 'toh' && W.line.stations.find(s => s.en === 'Shin-Aomori'), hok = !!sa && kmOfS(mapX(T), W.dir, W.line.kmEnd) > sa.km + 0.05;
    return recs.map(r => { const k = LOGO_OF[r.t]; return k === 'tohoku' && hok ? 'hokkaido' : k; }).filter(Boolean);
  }
  // vị trí mũi tàu để vẽ lên bản đồ: vạch dừng bị lùi lại để chờ ghép/tách (m.sOrig) thì cộng bù dần khi tới gần, để tàu đã vào ga hiện đúng chỗ ga chứ không dừng trước ga ~250 m
  function mapX(T) { let x = T.x; for (const m of T.M) { if (m.sOrig === undefined || !m.stop) continue; const sh = m.sOrig - m.s; if (!(sh > 0)) continue; const u = 1 - Math.abs(x - m.s) / 1500; if (u > 0) x += sh * Math.min(1, u); } return x; }
  // rec2 là đối tác ghép của chuyến rec đang đi chung đoạn tại km (cùng một đoàn ghép): không được coi là tàu khác
  const ownPair = (rec, rec2, km) => { const ci = rec && coupleOf(rec); return !!ci && ci.partner === rec2 && onShared(ci, km); };
  const onShared = (ci, km) => !!ci && km != null && km <= ci.splitKm + 0.05;
  // tên chuyến theo vị trí km: đang đi chung thì ghép tên cả hai ("Hayabusa 36 + Komachi 36", Tohoku trước); sau khi tách chỉ còn tên của chính nó
  function labelAt(rec, km) {
    const ci = coupleOf(rec); if (!ci || !onShared(ci, km)) return _tl(rec.t, rec.n);
    const a = ci.role === 'toh' ? rec : ci.partner, b = ci.role === 'toh' ? ci.partner : rec; return _tl(a.t, a.n) + ' + ' + _tl(b.t, b.n);
  }
  // mẫu tàu theo vị trí km: đang ghép thì "E5+E6" (đoàn xuống: mini ở đầu nên "E6+E5"), ngoài ra mẫu của chính bản ghi
  function vehAt(rec, km) { const ci = coupleOf(rec); if (!ci) return rec.v; if (!onShared(ci, km)) return ci.role === 'mini' && rec.d === 'down' && rec.cp ? rec.cp[1] : rec.v; const toh = ci.role === 'toh' ? rec : ci.partner; return toh.d === 'down' ? ci.mini + '+E5' : 'E5+' + ci.mini; }
  // bản ghi Komachi/Tsubasa đi chung với Tohoku thì không vẽ riêng lần nữa trên bản đồ (đã gộp vào chuyến Tohoku)
  const dupHidden = (rec, km) => { const ci = coupleOf(rec); return !!ci && ci.role === 'mini' && onShared(ci, km); };
  function planCouple(W, L, trip, P) {
    const rec = trip.rec; if (W.lineId !== 'toh' || !L.meta.coupleMini || trip.mission || rec.cp || P.veh.key !== 'E5') return;
    const pr = miniPairOf(rec); if (!pr) return;
    const mini = pr.mini, iS = pr.split, M = P.M;
    const down = trip.dir === 'down', jM = M.findIndex(m => m.i === iS && m.stop), jn = L.meta.junctions.findIndex(j => j.branch && j.to === (mini === 'E8' ? 'Yamagata' : 'Akita'));
    if (jM < 0 || jn < 0 || (down && jM >= M.length - 1)) return;      // chiều xuống: ga tách phải không phải ga cuối
    if (down ? !(M[0].i < iS) : !(M[0].i >= iS && jM >= (M[0].i > iS ? 1 : 0))) return;
    const comp = down ? mini + '+E5' : 'E5+' + mini, cc = P.cc = { kind: down ? 'down' : 'up', i: iS, mini, comp, jn, done: false };
    if (down) {
      if (M[0].i === 0) {         // xuất phát từ Tokyo: mini chờ ở phía trước, lùi vào nối vào đầu ta; vạch dừng của ta lùi về phía sau một đoạn bằng chiều dài mini + khe nối
        const m0 = M[0]; m0.sOrig = m0.s; m0.s -= VEH[mini].len + COUPLE_GAP; P.x = m0.s;
        W.parked.push({ key: mini, front: m0.sOrig + 46, kind: 'wait', jn, cc: 1, own: true });
        P.coup = { kind: 'pjoin0', byDwell: true, dur: 45, to: VEH[comp], miniLen: VEH[mini].len }; cc.joined0 = true;
      } else P.veh = VEH[comp];       // đã ghép từ Tokyo
    } else if (jM === 0) startCoupP(P, M[0]);      // chiều lên, xuất phát đúng ga ghép
  }
  // gặp ga ghép/tách khi tới ga (gọi cùng startCoupling)
  function startCoupP(T, mk) {
    const cc = T.cc; if (!cc || cc.done || mk.i !== cc.i || T.isLead) return;
    const W = T.W, plan = mk.arr != null && mk.dep != null ? mk.dep - mk.arr : 360, dur = clamp(plan - 90, 100, 300), mv = VEH[cc.mini], line = cc.mini === 'E8' ? 'Yamagata' : 'Akita'; cc.done = true;
    if (cc.kind === 'down') {
      T.coup = { end: W.t + dur, kind: 'psplit', to: VEH.E5, mini: cc.mini };
      W.say('info', _t('Tách toa: {0} ở phía trước tách ra và chạy trước vào tuyến {1}. Chờ tách xong (~{2} s), rồi đợi nó rời ga mới được khởi hành.', mv.name, line, Math.round(dur)));
    } else {
      const D0 = 900, aDur = Math.min(60, dur - 15), st = !W.running && !T.started; T.coup = st ? { byDwell: true, dur, kind: 'pjoin', to: VEH[cc.comp], aDur, D0 } : { end: W.t + dur, kind: 'pjoin', to: VEH[cc.comp], tA: W.t, aDur, D0 };
      W.parked.push({ key: cc.mini, front: T.x - T.veh.len - COUPLE_GAP - D0, kind: 'left', jn: cc.jn, cc: 1, own: true });
      W.say('info', _t('Ghép toa: {0} từ tuyến {1} chạy vào nối vào ĐUÔI đoàn của ta. Xem trên bản đồ nhỏ. Chờ nối xong (~{2} s), đừng khởi hành.', mv.name, line, Math.round(dur)));
    }
  }
  // chuyển động của tàu nhánh (AI): tàu tách chạy đi trước; tàu ghép tiến vào đuôi
  function moveParked(W, dt) {
    for (const p of W.parked) {
      if (!p.mv) continue; const m = p.mv; if (W.t < m.t0 + m.delay) continue; m.v = Math.max(0, Math.min(m.vmax, m.v + m.a * dt)); p.front += m.v * dt; if (p.stopAt !== undefined && p.front >= p.stopAt) { p.front = p.stopAt; m.v = 0; m.a = 0; }
    }
  }
  // vùng giữ tàu đang hiệu lực (mưa ≥ 60 mm/h, gió ≥ 30 m/s) nằm trên chặng từ ga này tới ga dừng kế tiếp: tàu chờ ở ga TRƯỚC vùng đó tới khi hết hạn (kể cả ga xuất phát)
  function gateZone(T) {
    const W = T.W, sNext = T.M[nextTarget(T)].s;
    return W.zones.find(z => z.gate && W.t >= z.tA && W.t < z.tB && z.s1 > T.x && z.s0 < sNext) || null;
  }
  // Ghép đoàn chiều lên (Komachi ghép Hayabusa ở Morioka, Tsubasa ghép Yamabiko ở Fukushima): đoàn Tohoku thật (bản sao trong danh mục, đã tính sự cố/độ trễ) phải vào ga và dừng trước, tàu nhánh mới được vào ga nối vào đuôi nó (không để Tohoku chạy xuyên qua tàu nhánh).
  // Tàu nhánh chờ ở ga dừng liền trước ga ghép (không dừng giữa đường). null = không áp dụng (không tìm được đoàn Tohoku đối tác: giữ cách cũ, đoàn chờ có sẵn).
  const todS = s => { s = Math.round(s) % 86400; return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0'); };
  function joinState(W, T) {
    const cp = T.cp, NC = root.NatCat, LN = root.LINES; if (!cp || cp.done || cp.kind !== 'join' || T !== W.player || T.isLead || W.mission || !NC || !LN || !W.trip) return null;
    const ci = coupleOf(W.trip.rec); if (!ci || ci.role !== 'mini') return null;
    const jc = W._jc !== undefined ? W._jc : (W._jc = (() => { const c = NC.build(LN).find(x => x.rec === ci.partner); if (!c) return null; const LL = LN[c.line], jj = LL.stations.findIndex(x => x.jp === W.line.stations[cp.i].jp), p = c.stops.find(q => q.i === jj); return p ? { c, p } : null; })());
    if (!jc) return null; const d = NC.delayOf(W, jc.c.key), now = W.trip.t0 + W.t, eta = jc.c.ta(jc.p) + (d ? d.delay : 0), arrived = now - (d ? d.delay : 0) >= jc.c.ta(jc.p), mk = T.M.find(m => m.i === cp.i);
    return { eta, now, arrived, soon: !arrived && !(d && d.hold > 0) && eta - now <= 45, near: now - (d ? d.delay : 0) >= jc.c.ta(jc.p) - 34, held: !arrived && !!(d && d.hold > 0), label: _tl(ci.partner.t, ci.partner.n), st: mk ? mk.name : '' };
  }
  // đoàn Tohoku đã vào ga ghép thì hiện đoàn chờ ở sân ga; tàu nhánh tới sau mà đoàn chưa tới (bị giữ sau khi ta rời ga trước) thì chờ ở vạch, chưa nối
  const JOIN_GATE = 1500;      // điểm chặn cách vị trí tham chiếu của ga ghép (m): trước đoạn ghi rẽ vào sân ga (1150 m) một đoạn dư cho tàu nặng phanh trôi
  // hình học quanh ga ghép: đoạn ghi nối tuyến nhánh vào tuyến Tohoku (meta.junctions, line 'toh') nằm cách ga ghép ~2 km, dài ~1,2 km; tàu nhánh phải đứng chờ SAU đoạn ghi đó (trên đường nhánh), không đứng trên đường chung với Tohoku
  function joinGeom(T) {
    const W = T.W, cp = T.cp; if (!cp || cp.kind !== 'join' || T !== W.player || T.isLead) return null; const mk = T.M.find(m => m.i === cp.i && m.stop); if (!mk) return null;
    const so = mk.sOrig !== undefined ? mk.sOrig : mk.s, stKm = W.line.stations[cp.i].km, jn = (W.line.meta.junctions || []).find(j => j.line === 'toh' && Math.abs(j.km - stKm) < 10);
    const dist = jn ? Math.abs(jn.km - stKm) * 1000 : 0, half = jn ? (jn.len || 1.2) * 500 : 0, zs = jn ? so - dist - half : so - 1000;      // zs: mép đoạn ghi nối phía tàu nhánh chạy tới
    return { so, zs, s: zs - 500, sIn: zs, jn: !!jn };      // s: điểm chặn (đệm 500 m cho tàu nặng phanh trôi); sIn: còn phía trước đoạn ghi thì ATC giữ chặt
  }
  function joinGate(T) {
    const cp = T.cp; if (!cp || cp.done || cp.kind !== 'join') return null; const g = joinGeom(T); if (!g) return null; const js = joinState(T.W, T); if (!js || js.arrived || js.soon) return null;      // soon: đoàn Tohoku sắp đỗ (≤ 45 s), đã qua khỏi đoạn ghi nối: thả tàu nhánh để tới ga kịp nối
    return { s: g.s, sIn: g.sIn, js };
  }
  function joinSync(T) {
    const W = T.W, cp = T.cp; if (!cp || cp.done || cp.kind !== 'join') return; const js = joinState(W, T); if (!js) return;
    if (!js.arrived && !js.held) { const jn = T.M.findIndex(m => m.i === cp.i && m.stop), mk = jn >= 0 ? T.M[jn] : null; if (mk) { if (mk.arr0 === undefined) mk.arr0 = mk.arr; if (mk.arr0 != null) mk.arr = Math.max(mk.arr0, js.eta - W.trip.t0 + 110); } }      // giờ tới ga ghép (nhịp chạy đúng giờ của tự lái/người lái) dời theo giờ thực đoàn Tohoku tới (+110 s: chạy từ điểm chặn ngoài đoạn ghi nối vào ga): tàu nhánh tới ngay sau nó, không tới sớm rồi đứng chờ ngoài vạch
    if (js.near && !cp.e5) { const j = T.M.findIndex(m => m.i === cp.i && m.stop); if (j >= 0 && T.M[j].sOrig !== undefined) { const so = T.M[j].sOrig, far = so - 420 > T.x + T.veh.len; W.parked.push(far ? { key: 'E5', front: so - 420, kind: 'wait', i: cp.i, stopAt: so, mv: { v: 25, a: -25 * 25 / (2 * 420), vmax: 25, delay: 0, t0: W.t } } : { key: 'E5', front: so, kind: 'wait', i: cp.i }); cp.e5 = true; } }      // đoàn Tohoku chạy vào ga (hãm từ 90 km/h trong 420 m) rồi đỗ ở vị trí tham chiếu, ở phía trước tàu nhánh đang chờ ngoài ga
    { const jg = joinGate(T); if (jg && !cp.gateSaid && T.v < 0.5 && Math.abs(T.x - jg.s) < 150) { cp.gateSaid = true; W.say('warn', _t('Chờ trước ga {1}: {0} chưa về ga. Dừng trước đầu ga, chỉ được vào ga sau khi {0} đã dừng ở sân ga.', js.label, js.st)); } }
    if (T.cpWait && js.arrived && T.phase === 'dwell') { T.cpWait = false; startCoupling(T, T.M[T.k]); }
  }
  // ga THÔNG QUA dùng để chờ ghép: ga thông qua gần ga ghép nhất (lùi tối đa 3 ga) không phải ga MỘT đường; tàu chờ rẽ vào đường nhánh, không chiếm đường chính (Okama thay cho Maegata một đường, để tàu chiều xuống đi Akita không bị chặn). Không có ga nào như vậy thì dùng ga thông qua liền trước (cách cũ); -1 = không có ga thông qua
  function joinWaitIdx(T, jn) { const M = T.M, L = T.W.line, Ly = root.Layout; let first = -1;
    for (let q = jn - 1; q >= 0 && q >= jn - 3; q--) { const m = M[q]; if (!m) break; if (m.jwait) return q; if (m.stop) break; if (first < 0) first = q; const st = L.stations[m.i]; if (!(Ly && st && Ly.isSolo(st.lay))) return q; }
    return first; }
  function joinBlock(T) {
    const W = T.W, cp = T.cp; if (!cp || cp.done || cp.kind !== 'join') return null; const js = joinState(W, T); if (!js || js.arrived) return null;
    const M = T.M, jn = M.findIndex(m => m.i === cp.i && m.stop); if (jn < 0) return null;
    if (T.cpWait || T.phase === 'dwell' && T.k === jn) return js.held ? _t('Chờ {0} vào ga {1} để ghép toa (đang bị giữ, chưa rõ giờ tới). Tàu nhánh chờ ở ga này.', js.label, js.st) : _t('Chờ {0} vào ga {1} để ghép toa (dự kiến {2}). Tàu nhánh chờ ở ga này, không dừng giữa đường.', js.label, js.st, todS(js.eta));
    if (T.phase !== 'dwell') return null; let nx = T.k + 1; while (nx < M.length && !M[nx].stop) nx++; if (nx !== jn) return null;      // chỉ chặn ở ga dừng liền trước ga ghép
    { const pj = joinWaitIdx(T, jn); if (pj > T.k && M[pj] && !M[pj].stop) return null; }      // có ga THÔNG QUA để chờ (Okama, có đường nhánh; Maegata một đường chỉ là phương án cuối): tàu nhánh chạy tới đó rồi mới chờ (joinDispatch), không chờ ở ga dừng xa hơn (Shizukuishi)
    const dep = M[T.k].dep != null ? M[T.k].dep : W.t, arr = M[jn].arr0 !== undefined && M[jn].arr0 !== null ? M[jn].arr0 : (M[jn].arr != null ? M[jn].arr : M[jn].pt), tr = arr != null ? Math.max(60, arr - dep) : 420;      // thời gian chạy theo kế hoạch tới ga ghép
    if (!js.held && js.eta <= js.now + 0.92 * tr - 20) return null;      // rời ga khi dự đoán tàu nhánh tới ga ghép sau đoàn Tohoku ≥ 20 s (chạy thực ≈ 90-98% thời gian kế hoạch; lịch cho hai đoàn cùng giờ tới): không cần đoàn Tohoku đỗ xong mới đi, rồi nối ~5 phút (clamp(đỗ-90, 100, 300) s)
    return js.held ? _t('Chờ {0} vào ga {1} để ghép toa (đang bị giữ, chưa rõ giờ tới). Tàu nhánh chờ ở ga này.', js.label, js.st) : _t('Chờ {0} vào ga {1} để ghép toa (dự kiến {2}). Tàu nhánh chờ ở ga này, không dừng giữa đường.', js.label, js.st, todS(js.eta));
  }
  function departBlock(T, startOnly) {
    if (T.foreign) { const dh = root.NatCat && T.W.fgn ? root.NatCat.delayOf(T.W, T.W.fgn.c.key) : null; if (dh && dh.hold > 0) return _t('Đang giữ tàu theo lệnh điều độ (còn {0} s)', Math.ceil(dh.hold)); }      // bản đồ của tàu ta giữ tàu này (động đất, mưa gió, sự cố ngẫu nhiên của danh mục)
    const W = T.W, hold = T.holds[T.k];
    if (hold != null && W.t < hold) return _t('Đang giữ tàu theo lệnh điều độ (còn {0} s)', Math.ceil(hold - W.t));
    const gz = T.ghost ? null : gateZone(T); if (gz) return _t('Giữ tàu: {0} phía trước (còn {1} s)', gz.label, Math.ceil(gz.tB - W.t));
    if (W.mission && T === W.player) { const m = T.M[T.k]; if (m && m.stop && T.k > 0 && T.k < T.M.length - 1 && m.dep != null && W.t < m.dep) return W.sw && m.i === W.sw.i ? _t('Omagari: đổi đầu tàu, rời ga lúc {0} (còn {1} s)', todS(W.trip.t0 + m.dep), Math.ceil(m.dep - W.t)) : _t('Đường đơn: chờ tàu ngược chiều qua đoạn phía trước, rời ga lúc {0} (còn {1} s)', todS(W.trip.t0 + m.dep), Math.ceil(m.dep - W.t)); }      // điểm chờ của tàu kiểm tra ở ga tránh (inspectPlan): giữ tàu tới giờ kế hoạch
    { const jb = joinBlock(T); if (jb) return jb; }
    { const ow = swWait(W, T); if (ow) return ow; }      // hai tàu ngược chiều gặp nhau tại Omagari: tàu nào tới trước chờ tàu kia vào ga (tối đa 20 phút sau giờ đi)
    if (T === W.player && !T.isLead && !T.foreign && !T.ghost && root.NatCat && root.NatCat.singleBusy) { const sb = root.NatCat.singleBusy(W, T); if (sb && T.sbSince == null) T.sbSince = W.t; if (sb) return _t('Đường đơn: chờ {0} (ngược chiều) qua đoạn phía trước rồi mới được rời ga', sb); }
    if (T === W.player && !T.isLead && !T.ghost) { const oc = oppClash(W, T); if (oc) return _t('Đường ga nhập vào đường chính ngược chiều: chờ {0} (ngược chiều) vào ga rồi mới được rời ga ({1} s)', oc.label, oc.wait); }
    if (startOnly) return T.cut ? _t('Mất điện / kiểm tra sau sự cố') : null;
    if (T.waitFor && T.waitFor.train.phase !== 'end' && T.waitFor.train.x < T.waitFor.s + 120) return _t('Chờ {0} vượt qua ga', T.waitFor.train.label);
    if (T.cut) return _t('Mất điện / kiểm tra sau sự cố');
    const lv = W.parked.find(p => p.mv && p.cc && p.front - VEH[p.key].len - T.x < 450); if (lv) return _t('Chờ {0} rời khỏi ga (tàu nhánh chạy trước)', VEH[lv.key].name);
    if (T.coup) return T.coup.to.parts ? _t('Đang ghép toa (còn {0} s)', Math.ceil(coupLeft(T))) : _t('Đang tách toa (còn {0} s)', Math.ceil(coupLeft(T)));
    return null;
  }
  // ga xuất phát có đường dừng thuộc nhóm đường ngược chiều (Tokyo...): sau khi rời ga tàu ta đi chung đường chính ngược chiều rồi mới chéo sang đường của mình (khoảng 330-870 m), nên không được rời ga khi có tàu ngược chiều sắp vào ga
  function oppClash(W, T) {
    const Ly = root.Layout, m = T.M[T.k], ls = m && W.line.stations[m.i]; if (!Ly || !ls || !ls.lay || !W.oppState || m.mainStop) return null;
    const C = W._crossSt || (W._crossSt = {}), key = m.i + ':' + W.dir + ':' + (W.termPick && W.termPick[m.i] !== undefined ? W.termPick[m.i] : ''), st = C[key] || (C[key] = Ly.station(ls.lay, W.dir, Ly.pickOf(ls, m.i, W)));
    if (st.ours.own) return null;
    let b = null; for (const s of W.oppState.values()) { const d = s.t0 - W.t; if (d > -6 && d < 65 && (!b || s.t0 > b.t0)) b = s; }
    return b ? { label: b.label, wait: Math.max(1, Math.ceil(b.t0 - W.t + 6)) } : null; }
  function departNow(T, silent) {
    const W = T.W;
    if (T.phase !== 'dwell' || T.v > 0.05) return false;
    const blk = T.k > 0 ? departBlock(T) : (T === W.player ? departBlock(T, true) : null);      // ga xuất phát của người chơi: chỉ lệnh giữ tàu, vùng giữ tàu và mất điện (không đụng ghép/tách toa)
    if (blk) {      // điện đàm: MỘT dòng cho mỗi lý do giữ tàu (giờ của dòng là giờ hiện tại, chữ có sẵn số giây còn lại lúc đó), không đếm giây lại; chỉ nhắc lại khi đổi lý do hoặc thời gian giữ bị kéo dài thêm > 20 s
      if (!silent && !T.isLead) { const key = blk.replace(/\d+/g, '#'), mm = /(\d+) s\b/.exec(blk), end = mm ? W.t + (+mm[1]) : null;
        if (key !== T.lastBlockKey || (end != null && T.lastBlockEnd != null && end > T.lastBlockEnd + 20)) { W.say('warn', blk); T.lastBlockKey = key; T.lastBlockEnd = end; } }
      return false; }
    T.lastBlockKey = null; T.lastBlockEnd = null;
    if (T.waitFor) T.waitFor = null;
    if (W.sw && W.sw.ph === 'A') swFlip(T);
    if (T === W.player && !T.ghost && root.NatCat && root.NatCat.playerClaim) root.NatCat.playerClaim(W, T);
    const mk = T.M[T.k], dep = mk.dep != null ? mk.dep : 0;
    if (T.holds[T.k] != null && T.holds[T.k] > dep) T.excused += T.holds[T.k] - Math.max(dep, T.arrT);
    if (T.swWaited) { T.excused += Math.max(0, W.t - Math.max(dep, T.arrT)); T.swWaited = false; }
    if (T.sbSince != null) { T.excused += Math.max(0, W.t - Math.max(T.sbSince, dep, T.arrT)); T.sbSince = null; }      // chờ tàu ngược chiều qua đoạn đường đơn phía trước: không tính là trễ do người lái      // chờ tàu ngược chiều vào Omagari (luật gặp nhau tại ga) không tính là trễ do người lái
    if (!T.isLead && !T.ghost && !mk.sig && T.k > 0 && mk.dep != null && W.t < mk.dep - 0.5) { T.earlyDep += mk.dep - W.t; T.log.push(['EARLY', W.t, _t('Khởi hành sớm')]); W.say('warn', _t('Khởi hành sớm {0} s', (mk.dep - W.t).toFixed(0))); }
    T.started = true; T.phase = 'run'; return true;
  }

  function step(T, dt, input) {
    if (T.phase === 'end') return;
    const W = T.W, D = W.diff, M = T.M, veh = T.veh, mass = massOf(T);
    let cmd = input && input.cmd !== undefined ? input.cmd : handleCmd(T);
    { let raw = allowedSpeed(T); if (T.atcMode === 1 && T.phase === 'run' && raw > 30 / 3.6) { raw = 30 / 3.6; T.why = 'creep'; }      // nấc CHẠY CHẬM: trần cứng 30 km/h
           // ATC giảm dần: giới hạn tốc độ rơi tối đa 1,6 × gia tốc ATC (≈ 3 km/h mỗi giây) thay vì nhảy bậc (vd 130 → 60); không bao giờ vượt đường cong phanh liên tục an toàn (T.hard); động đất / đứng ga: tức thì
      T.allowed = (T.phase === 'run' && !T.cut && T.allowedS !== undefined && raw < T.allowedS) ? Math.max(raw, Math.min(T.allowedS - 1.6 * G.aATC * dt, T.hard)) : raw; T.allowedS = T.allowed; }
    if (T.cs) {
      if (T.phase !== 'run' || T.atc || T.cut) cancelCS(T, T.atc ? _t('ATC phanh') : '');
      else { const vset = Math.min(T.csSet, Math.max(0, T.allowed - 3 / 3.6)), err = vset - T.v; cmd = clamp((resistOf(T, T.v) + mass * 9.81 * T.grade / 1000) / tractiveOf(T, T.v) + 0.6 * err, -0.25, 1); }
    }
    if (T.vcbUntil > W.t && cmd > 0) cmd = 0;                                    // máy cắt chính nhảy: mất lực kéo
    if (T.ebLatch && !T.isLead) { cmd = EBCMD(T); T.pw = 0; T.pwCut = false; T.bk = 8; if (T.cs) cancelCS(T, _t('phanh')); }      // đã vào EB: giữ EB tới khi dừng hẳn, mọi lệnh khác (kể cả tự lái) vô hiệu
    if (T.cut) { cmd = EBCMD(T); T.atc = false; if (T === W.player && !T.isLead) goEB(T); }      // động đất / mất điện: cần ga tự về N, cần phanh tự lên EB
    else if (T.atcOn === false) { T.atc = false; T.needConfirm = false; T.atcWarn = false; }      // ATC đang cắt: không có phanh tự động
    else if (T.atcMode === 2) { T.atc = false; T.needConfirm = false; const over = T.v > T.allowed + D.atcOver && T.v > 0.5; T.atcWarn = over; if (over && !T.isLead && !T.ghost) T.warnBad += dt; }      // CHỈ BÁO: chuông khi vượt giới hạn, không phanh; thời gian vượt bị trừ điểm
    else {
      if (!T.atc && T.v > T.allowed + (T.isLead ? 0.3 : D.atcOver) && T.v > 0.5) {
        T.atc = true; T.atcOk = 0; T.confirmed = false;
        const grace = W.zones.some(z => z.kind === T.why && W.t - z.tA < 45 && W.t >= z.tA) || (T.why === 'lead' && W.t - (W.leadStopAt || -999) < 60) || T.why === 'eqk' || (T.why === 'stop' && W.t - (T.holdAt || -999) < 60) || W.t - (T.orderAt || -999) < 60;
        if (!grace) T.atcCount++;
        if (!T.isLead) T.log.push(['ATC', W.t, _t('ATC phanh tự động (') + T.why + ')' + (grace ? _t(' — không tính lỗi') : '')]);
      }
      if (T.atc) {
        if (T.v <= T.allowed - 0.8 || (T.phase === 'dwell' && T.v < 0.05)) {      // đã đứng yên ở ga thì nhả (giới hạn lúc này là 0 nên điều kiện đầu không bao giờ đạt: trước đây tàu bị tàu phía trước chắn sát ga có thể kẹt phanh ATC)
          T.atcOk += dt; const need = 0;          // ATC tự nhả khi tốc độ đã xuống dưới giới hạn (không còn nút xác nhận)
          if (T.confirmed || T.atcOk >= need) { T.atc = false; T.atcOk = 0; T.confirmed = false; T.needConfirm = false; } else T.needConfirm = true;
        } else { T.atcOk = 0; T.needConfirm = false; }
      } else T.needConfirm = false;
      if (T.atc && !T.isLead && !T.ghost && T.phase === 'run' && !T.ebLatch && ((T.why === 'lead' && T.v > T.hard + 1.5) || T.why === 'eqk')) { goEB(T); cmd = EBCMD(T); if (T === W.player) T.log.push(['EB', W.t, _t('ATC phanh khẩn cấp (EB)')]); }      // ATC tự vào EB: quá sát tàu phía trước (vượt cả đường cong phanh an toàn) hoặc động đất
      if (T.atc) cmd = Math.min(cmd, -1);
    }
    if (T.phase === 'dwell') {
      joinSync(T); coupStep(T);
      doorStep(T, dt);
      if (T.door === 'closed' && cmd > 0.01) { if (!departNow(T)) cmd = 0; }
      else if (T.door !== 'closed' && cmd > 0.01 && T === W.player && !T.isLead && !W.mission && W.t - (T.lastDoorWarn === undefined ? -99 : T.lastDoorWarn) > 8) { T.lastDoorWarn = W.t; W.say('warn', _t('Cửa chưa đóng: chờ trưởng tàu đóng cửa (các toa báo xanh) rồi mới kéo cần ga.')); }
      if (T.phase === 'dwell') cmd = Math.min(cmd, 0);
    }
    T.notch = T.bk > 0 ? -T.bk : (T.pwCut ? 0 : T.pw); T.cmd = cmd;
    const rate = T.isLead ? 1 : D.rate, r = rate * dt, rUp = (T.f >= 0 && cmd > T.f ? 0.6 * rate : rate) * dt;
    T.f += Math.max(-r, Math.min(rUp, cmd - T.f));
    // độ dốc, nhiệt má phanh, hiệu suất phanh
    T.grade = T.phase === 'dwell' ? 0 : gradeAt(W, T.x);
    const fade = 1 - 0.35 * clamp((T.bt - 0.8) / 0.5, 0, 1);
    const Rg = (T.rev ? -1 : 1) * mass * 9.81 * T.grade / 1000, Rv = T.v > 0.01 ? resistOf(T, T.v) : 0;
    let a, Ft = 0, aBr = 0;
    if (T.f >= 0) { Ft = T.f * tractiveOf(T, T.v); a = (Ft - Rv - Rg) / mass; } else { aBr = -T.f * veh.aB7 * fade; a = -aBr - (Rv + Rg) / mass; }
    if (T.v <= 0 && a < 0) a = 0;
    if (T.phase === 'dwell') { a = 0; T.v = 0; }
    const prevA = T.a, v0 = T.v;
    T.v = Math.max(0, T.v + a * dt); if (T.ghost && T.pw <= 0 && T.bk <= 0 && T.f <= 0.001 && T.v < 0.55) { T.v = 0; a = 0; }      // tàu ma (chế độ nhà phát triển) ở nút N, gần đứng yên: giữ đứng yên như phanh đỗ (không lăn theo độ dốc); đang chạy nhanh hơn thì vẫn lăn tự do
    T.x += (T.rev ? -T.v : T.v) * dt; T.a = a; if (T.ebLatch && T.v < 0.02) T.ebLatch = false;      // dừng hẳn: mở khoá nấc phanh
    if (T.rev) { const W2 = T.W, bufS = W2.sw && W2.sw.ph === 'B' && Math.abs(T.x - W2.sw.sM) < 3000 ? W2.sw.sM - W2.sw.ub : -440, xl = bufS + T.veh.len + 1; if (T.x < xl) { T.x = xl; T.v = 0; } }      // chạy lùi (chế độ nhà phát triển): không lùi xuyên chắn cuối đường (đuôi tàu dừng sát chắn: đầu tuyến cách vạch 0 là 440 m, Omagari khung ĐI là chắn sau lưng)
    // nhiệt phanh (má phanh nóng khi dùng phanh đĩa; tái sinh chia bớt ở tốc độ cao; phanh khẩn không tái sinh) và điện năng
    if (aBr > 0 && T.v > 0.2) { const rg = T.f < -1.05 ? 0 : (T.v > 25 ? 0.7 : T.v > 12 ? 0.35 : 0.05); T.bt += 0.0004 * (1 - rg) * aBr * T.v * dt; T.regen += aBr * mass * T.v * rg * 0.75 * dt / 3.6e6; }
    T.bt = Math.max(0, T.bt - 0.003 * (1 + T.v / 30) * T.bt * dt); if (T.bt > (T.btMax || 0)) T.btMax = T.bt;
    if (Ft > 0) T.kwh += Ft * T.v / 0.9 * dt / 3.6e6;
    if (T.horn > 0) T.horn = Math.max(0, T.horn - dt);
    deadStep(T); noteStep(T); xingStep(T); if (T === W.player) { if (T.cp && !T.cp.done) joinSync(T); refreshOpposing(W, T); smoothPassers(W); refreshDwellers(W, T); animDwellers(W); singleDispatch(W, T); joinDispatch(W, T); }
    // bất an của hành khách khi đứng giữa đường
    if (!T.isLead) {
      if (T.phase === 'run' && T.v < 0.3 && W.running && !W.mission && !T.noPax) { T.anx = Math.min(100, T.anx + dt * 100 / 900); } else if (T.anx > 0) T.anx = Math.max(0, T.anx - dt * 0.4);
      T.anxMax = Math.max(T.anxMax, T.anx);
      if (T.anx >= 100 && !T.panic) { T.panic = true; W.say('bad', _t('Hành khách hoảng loạn và đòi sơ tán! Trưởng tàu đang trấn an hành khách và báo điều độ.')); T.anx = 60; }
      if (T.v > 0.5 && !T.atc && !T.cut) { const jerk = (a - prevA) / dt; if (Math.abs(jerk) > 0.7) T.jerkTime += dt; T.comfort += Math.max(0, Math.abs(jerk) - 0.7) * dt; }
      if (W.rainHere && !T.wiper && T.v > 5) T.wiperBad += dt;
      if (T.atcOn === false && T.v > 30 / 3.6) T.atcOffBad += dt;                // cắt ATC mà chạy quá 30 km/h
      if (T.lamp === 'off' && T.v > 5 && needsLight(W, T)) T.lampBad += dt;           // tắt đèn pha khi trong hầm / ban đêm
      checkRoadEvents(T);
      if (T.v < 0.5 && T.phase === 'run' && W.fireActive && inTunnel(W, T.x) && !W.fireTunnelDone) {
        if (atRefuge(W, T.x)) { W.fireTunnelDone = true; W.say('stop', _t('Dừng tại điểm cứu hộ (定点) trong hầm: đúng quy trình hầm Seikan, sơ tán qua đường hầm cứu hộ.')); }
        else { T.fireTunnel = 1; W.fireTunnelDone = true; W.say('bad', _t('ĐÃ DỪNG TRONG HẦM khi có cháy! (nguyên tắc: ra khỏi hầm rồi mới dừng)')); }
      }
      if (W.trace && T.phase !== 'end' && Math.floor((W.t) ) !== Math.floor(W.t - dt) && W.running) T.trace.push([Math.round(W.t), Math.round(T.x), +(T.v * 3.6).toFixed(1), +(T.allowed * 3.6).toFixed(1), +T.pw, T.bk]);
    }
    if (!T.isLead && T.phase === 'run' && T.why !== 'line' && T.why !== 'stop' && T.free > 1) T.excused += dt * Math.max(0, 1 - T.v / T.free);
    if (T.phase === 'run') {
      const j = nextTarget(T), mk = M[j];
      if (T.v < 0.05 && Math.abs(T.x - mk.s) <= G.stopTol + 5) {
        T.v = 0; T.f = 0; T.k = j; T.arrT = W.t; T.sbSince = null; T.atMark = true; if (!T.isLead) { T.pw = 0; T.pwCut = false; T.bk = 7; T.ebLatch = false; T.ebArm = undefined; }      // đỗ ga: cần phanh ở B7 (không dùng EB)
        T.door = (T.isLead || mk.mainStop || T.noPax || mk.sig) ? 'closed' : 'opening'; T.doorT = 0; T.doorDur = 5; T.openT = 0; T.minOpen = minOpenFor(T, j, mk);      // cửa mở sau ~5 s (nhả cửa rồi mở, có PA) và phải mở ít nhất minOpen s theo loại ga; tàu kiểm tra (không hành khách): đỗ ở ga nhưng không mở cửa T.cs = false;
        if (mk.mainStop && !T.isLead) W.say('bad', _t('Dừng ở ĐƯỜNG CHÍNH tại {0} (quá gần để rẽ ghi sang đường sân ga): không có sân ga bên cạnh, cửa KHÔNG mở. Chờ lệnh điều độ rồi chạy tiếp.', mk.name));
        const e = T.x - mk.s, planned = mk.arr != null ? mk.arr : mk.pt;
        if (!T.isLead && !T.ghost && mk.sig) W.say('info', mk.jwait ? _t('{0}: dừng chờ ghép toa (cửa không mở). Được chạy tiếp khi đoàn Tohoku đã vào ga ghép.', mk.name) : _t('{0} (tín hiệu trường): dừng tránh tàu, cửa không mở. Chờ tàu ngược chiều qua rồi chạy tiếp.', mk.name));      // tín hiệu trường: không chấm điểm dừng ga, không mở cửa
        else if (!T.isLead && !T.ghost) {
          const res = { station: mk.name, err: e, delay: planned != null ? W.t - planned : 0, excused: T.excused, atc: T.atcCount, extra: !mk.stop, t: W.t };
          T.results.push(res);
          W.say('stop', _t('{0}: lệch {1}{2} m', mk.name, e >= 0 ? '+' : '', e.toFixed(1)) + (planned != null ? `, ${res.delay >= 0 ? _t('trễ') : _t('sớm')} ${Math.abs(res.delay).toFixed(0)} s` : '') + (j < M.length - 1 ? _t('. Cửa mở.') : ''));
          const pl = W.passers && W.passers[j];
          if (pl && pl.length) W.say('info', _t('{0}: {1} (trên đường thông qua). Ta ở đường tránh.', mk.name, pl.map(p => p.label + _t(' thông qua ') + fmtT(p.t)).join(', ')));
        } else if (W.net) { T.lastArrDelay = W.t - (mk.arr != null ? mk.arr : (mk.pt != null ? mk.pt : W.t)); T.results.push({ station: mk.name, delay: T.lastArrDelay, t: W.t }); }
        if (T.forced === j) T.forced = -1;
        if (j === M.length - 1) { T.phase = 'end'; if (!T.isLead) T.finished = true; }
        else { T.phase = 'dwell'; T.dwellT = 0; startCoupling(T, mk); startCoupP(T, mk);
          if (mk.xwait && !T.isLead) { W.passers = W.passers || {}; (W.passers[j] = W.passers[j] || []).push({ syn: true, label: W.line.meta.defVeh + _t(' (ngược chiều)'), t: W.t + Math.max(30, mk.xwait * 0.6), v: W.line.meta.defVeh }); T.holds[j] = Math.max(T.holds[j] || 0, W.t + mk.xwait); W.say('info', _t('{0}: đang chờ tàu ngược chiều (đường đơn).', mk.name)); } }
      } else if (T.x > mk.s + G.stopTol + 80) {
        T.phase = 'end';
        if (!T.isLead) { T.finished = true; T.failed = true; T.log.push(['FAIL', W.t, _t('Chạy quá ga')]); W.say('bad', _t('Chạy quá ga ') + mk.name); T.results.push({ station: mk.name, err: T.x - mk.s, delay: NaN, overrun: true }); }
      }
    }
    if (T.phase === 'dwell') { T.dwellT += dt; if (T.door === 'open') T.openT = (T.openT || 0) + dt; } else T.atMark = false;
    if (T.isLead && W.net && T.phase === 'run' && T.allowed < T.free - 1 && T.why === 'lead') T.blockedT += dt;
  }
  function checkRoadEvents(T) {
    const W = T.W;
    for (const z of W.workers || []) {
      if (z.checked || T.x <= z.s1) continue; z.checked = true;
      if (z.hornOK) W.say('info', _t('Đã bấm còi báo hiệu khi qua khu có nhân viên làm việc.')); else { T.hornPen += 4; W.say('bad', _t('Quên bấm còi khi qua khu có nhân viên làm việc trên đường.')); }
    }
  }
  function plannedTime(T) {
    const M = T.M;
    if (T.phase !== 'run') { const m = M[Math.min(T.k, M.length - 1)]; return m.dep != null ? m.dep : (m.arr != null ? m.arr : T.W.t); }
    const a = T.k; let b = a + 1; while (b < M.length - 1 && M[b].pt == null) b++;
    const ta = M[a].dep != null ? M[a].dep : M[a].pt, tb = M[b].pt, p = clamp((T.x - M[a].s) / (M[b].s - M[a].s), 0, 1);
    return ta + (tb - ta) * p;
  }

  // ---- Tự lái (tàu chạy trước/tàu mạng, và chế độ xem mẫu) --------------------
  function depLead(T) { const Mel = root.Melody, mk = T.M[T.k]; return Mel && mk && !mk.sig ? Mel.depChain(T.W.line, mk.i, T.W.dir) : 0; }      // thời gian (s) cần đóng cửa sớm hơn giờ đi ở ga có melody khởi hành
  function autoDepart(T) {
    if (T.phase !== 'dwell') return;

    const mk = T.M[T.k], dep = mk.dep != null ? mk.dep : 0, W = T.W;
    if (T.isLead) { if (!T.started) { if (W.t >= dep) { T.started = true; departNow(T, true); } } else if (T.dwellT >= 20 && W.t >= dep) departNow(T, true); return; }
    if (T.door === 'open') {
      if (T.k === 0 && !T.started) requestClose(T);
      else if (T.k === 0 && T.foreign && T.dwellT >= 15 && W.t >= dep - Math.max(10, depLead(T))) requestClose(T);      // tàu vào buồng lái từ bản đồ (spawnAt) đang đỗ ở ga đầu của chặng: chờ tới giờ rồi đóng cửa
      else if (T.k > 0 && (T.openT || 0) >= (T.minOpen || 20) && W.t >= Math.max(dep, T.holds[T.k] || 0) - Math.max(10, depLead(T))) requestClose(T);
    }
  }
  // trưởng tàu lo việc đóng cửa cho tàu của người chơi: ga đầu thì ~10 s sau khi vào màn chơi, các ga sau theo giờ đi (như tự lái). Người lái chỉ chờ đèn các toa xanh rồi hạ phanh về N và kéo ga
  function captainDoor(T, dt) {
    const W = T.W; if (T !== W.player || T.isLead || W.mission || T.ghost) return;
    if (T.anx > 40 && T.v < 0.5 && W.t - T.paAt > 45 && !T.noPax && !(T.M[T.k] && T.M[T.k].sig)) announcePA(T);      // trưởng tàu tự phát thanh trấn an khi tàu đứng yên giữa đường lâu
    if (T.phase !== 'dwell' || T.door !== 'open') return;
    if (T.k === 0 && !T.started && !T.foreign) { T.capT = (T.capT || 0) + dt; if (T.capT >= 10) requestClose(T); return; }
    autoDepart(T);
  }
  function autoHorn(T) {       // còi tự động khi tới gần nhân viên làm việc / thú rừng trên đường (không còn nút còi)
    const W = T.W;
    for (const z of W.workers || []) if (!z.checked && T.x >= z.s0 - 600 && T.x <= z.s0 + 200) honk(T);
    if (T.phase !== 'run' || T.isLead) return;
    // các chỗ còi tự kêu thêm, mỗi chỗ một lần [I: lựa chọn của game, chưa có quy định kiểm chứng]: ga không dừng (còn 600 m), đường ngang đang bị chắn (còn 700 m), tàu phía trước đứng trên đường chính (còn 1500 m)
    const once = key => { W.hornDone = W.hornDone || {}; if (W.hornDone[key]) return false; W.hornDone[key] = true; return true; };
    T.M.forEach((m, k) => { if (k > 0 && k < T.M.length - 1 && !m.stop && T.x < m.s && m.s - T.x < 600 && once('thru' + k)) honk(T); });
    const g = xingAhead(W, T, 700); if (g && once('xing' + Math.round(g.s))) honk(T);
    const L = W.lead; if (L && L.phase === 'run' && L.v < 2 && L.x > T.x && L.x - L.veh.len - T.x < 1500 && once('lead' + (W.leadStopAt || 0))) honk(T);
  }
  function autoExtras(T) {
    const W = T.W; T.wiper = !!W.rainHere;
    const p = (W.pending || []).find(m => !m.done); if (p && W.t - p.t > 6) ackOldest(W);
    if (W.decision && W.t - W.decision.t0 > 8) answerDecision(W, 'a');
    if (T.anx > 40 && T.v < 0.5 && W.t - T.paAt > 45 && !T.noPax && !(T.M[T.k] && T.M[T.k].sig)) announcePA(T);
    if (T.needConfirm || T.atc) confirmATC(T);
    autoHorn(T);
  }
  function autopilot(T, margin) {
    const c = autoRaw(T, margin);
    if (c === undefined) { T._ap = 0; return c; }
    if (c <= -1.3) { T._ap = c; return c; }      // khẩn cấp (EB): không làm mượt
    const p = T._ap || 0, lim = (c < p ? 0.8 : 0.35) * 0.05;
    T._ap = Math.max(p - lim, Math.min(p + lim, c)); return T._ap;
  }
  function autoRaw(T, margin) {
    if (!T.isLead && T.phase === 'dwell' && T.door === 'closed') { if (T.noPax) { const mk0 = T.M[T.k], dep0 = mk0.dep != null ? mk0.dep : 0; if (T.dwellT < 5 || (!T.ghost && T.W.t < Math.max(dep0, T.holds[T.k] || 0))) return 0; } return 0.3; }      // tàu kiểm tra: cửa luôn đóng, tự rời ga đúng giờ biểu đồ
    if (T.phase !== 'run') return undefined;
    const W = T.W, j = nextTarget(T), mk = T.M[j], d = mk.s - T.x, v = T.v;
    if (deadAt(W, T.x, 450, 30) && d > 600) return 0;                           // đoạn cách điện: trôi
    const m = (margin === undefined ? (T.isLead ? 4 : (W.diff.atcOver * 3.6 < 1 ? 9 : 4)) : margin) / 3.6;
    let vT = Math.max(0, T.allowed - m);
    { const xg = xingAhead(W, T, 2500); if (xg) { const vx = Math.sqrt(2 * 0.45 * Math.max(0, xg.s - 90 - T.x)); if (v < 0.6 && xg.s - T.x < 700) return -0.3; if (v > vx) { const need = v * v / (2 * Math.max(xg.s - 30 - T.x, 1)); return need >= T.veh.aB7 ? EBCMD(T) : -1; } vT = Math.min(vT, vx); } }      // đã dừng (hoặc gần dừng) trước đường ngang có xe kẹt: giữ phanh ổn định B1          // xe kẹt ở đường ngang: dừng trước đường ngang
    let soft = false;                                                    // giới hạn do kế hoạch đúng giờ (không phải an toàn): chỉ trôi/phanh nhẹ khi vượt đáng kể
    const arr = mk.arr != null ? mk.arr : (mk.pt != null && mk.stop ? mk.pt : null), remT = arr != null ? arr - W.t : 0;
    const ai = T.isLead && W.net, slack = ai ? 50 : 20, fac = ai ? 1.12 : 1.06;
    if (arr != null && remT > slack && T.forced < 0 && !(ai && W.net.catchUp) && !(W.trip && INSPECT[W.trip.rec.v])) {      // tàu kiểm tra: không giữ tốc độ theo giờ kế hoạch, chạy theo giới hạn ATC cao nhất của đoạn đường (ngang tàu khách) để đo ở tốc độ khai thác thật
 const vNeed = (d + 600) / Math.max(remT - slack, 1); const vN = Math.max(vNeed * fac, 15); if (vN < vT) soft = true; else if (!T.isLead) vT = Math.max(vT, Math.max(0, T.allowed - 2 / 3.6)); vT = Math.min(vT, vN); }      // không kịp giờ: tự lái chạy sát giới hạn ATC (chỉ cách 2 km/h) để bù trễ
    if (arr != null && remT <= slack && !T.isLead && T.forced < 0 && !(W.trip && INSPECT[W.trip.rec.v])) vT = Math.max(vT, Math.max(0, T.allowed - 2 / 3.6));      // đã muộn: sát giới hạn ATC
    const lead = Math.max(d - v * 1.6, 0), thru = !!mk.thru;
    const vL = thru ? 1e9 : Math.sqrt(2 * 0.55 * lead) + 0.5, curveLim = vL < vT; if (curveLim) soft = true; vT = Math.min(vT, vL);
    if (!thru && d < 400 && v * v / (2 * Math.max(d - v * 1.2, 0.3)) > 0.35) { const need = (v * v) / (2 * Math.max(d - v * 1.2, 0.3)); let cb0 = Math.min(1, Math.max(0.03, need / T.veh.aB7)); if (v < 4 && T._stopB !== undefined && cb0 > T._stopB) cb0 = T._stopB; T._stopB = cb0; return -cb0; }
    if (!thru && d < 60) { if (v < 0.25 && d > 0.8) return 0.04; const need = (v * v) / (2 * Math.max(d, 0.15)); let cb = Math.min(1, Math.max(v < 0.25 ? 0.01 : 0.05, need / T.veh.aB7));
      if (v < 4 && T._stopB !== undefined && cb > T._stopB) cb = T._stopB;      // những mét cuối: chỉ nhả dần, không đạp phanh lại (tránh B2 ↔ B3 nhảy ở sát vạch dừng)
      T._stopB = cb; return -cb; }
    T._stopB = undefined;
    const err = vT - v;
    if (curveLim && v > vL - 0.5) return -Math.min(1, 0.12 + 0.6 * (v - vL + 0.5));        // bám đường cong phanh về ga: phanh liên tục theo độ lệch, không nhấp nhả
    const cruise = (resistOf(T, v) + massOf(T) * 9.81 * T.grade / 1000) / tractiveOf(T, v) + 0.6 * err;      // luật giữ tốc độ trơn, giống chế độ khoá tốc độ (CS): lực kéo bù cản + độ dốc, cộng hiệu chỉnh theo sai lệch
    // giữ tốc độ (giới hạn an toàn như 110 km/h, hoặc theo kế hoạch giờ): luật trơn liên tục, không có ngưỡng bật/tắt nên không dội (trước đây phanh mạnh khi sai lệch < -0,8 m/s rồi nhả về -0,09 làm nấc B1-B2-B3 nhảy ~3 lần/giây); chỉ vượt nhiều mới phanh mạnh
    if (err < (soft ? -2.5 : -1.5)) { T._apBrk = 1; return -Math.min(1, (-err) * 0.6 + 0.05); }
    T._apBrk = 0; return Math.max(-0.25, Math.min(1, cruise));
  }

  // ---- Đường đơn (mini-Shinkansen) và đường ngang
  // trọng số "đường đơn" tại s (0..1, chuyển tiếp 300 m); singleEff trừ phần nằm trong vùng ga (ga có đường tránh để tàu ngược chiều gặp nhau)
  const smooth01 = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function singleW(W, s) {
    const L = W.line; if (!L.single || !L.single.length) return 0; let w = 0;
    for (const [k0, k1] of L.single) { const a = sOfKm(k0, W.dir, L.kmEnd), b = sOfKm(k1, W.dir, L.kmEnd), lo = Math.min(a, b), hi = Math.max(a, b); w = Math.max(w, smooth01(lo, lo + 300, s) * smooth01(hi, hi - 300, s)); }
    return w;
  }
  function singleEff(W, s) {
    const w = singleW(W, s); if (w <= 0) return 0; const Ly = root.Layout; let cov = 0;
    const solo = m => { const st = W.line.stations[m.i]; return !!(st && Ly.isSingle(st.lay)); };      // ga một đường (Kita-Omagari): không có đường ngược chiều thật nên vẫn là đường đơn
    if (Ly && W.player) for (const m of W.player.M) { if (!solo(m)) cov = Math.max(cov, Ly.spread(s, m.s, (W.line.stations[m.i] || {}).lay, W.dir)); } else if (Ly && W.net) for (const m of (W.net.trains[0] ? W.net.trains[0].M : [])) { if (!solo(m)) cov = Math.max(cov, Ly.spread(s, m.s, (W.line.stations[m.i] || {}).lay, W.dir)); }
    return w * (1 - cov);
  }
  const worldXings = (L, dir) => (L.xings || []).map(k => ({ s: sOfKm(k, dir, L.kmEnd), blocked: false, until: 0, hit: false, cleared: false })).sort((a, b) => a.s - b.s);
  function xingStep(T) {
    const W = T.W; if (T.isLead || !W.xings || !W.xings.length) return;
    if (W.armedX && T.x >= W.armedX.s - 1000 + 0.0) { const g = W.armedX.xg; W.armedX = null; g.blocked = true; g.until = W.t + 150 + W.rnd() * 90; W.xingAt = W.t;
      W.say('bad', _t('ĐƯỜNG NGANG PHÍA TRƯỚC: đèn đỏ nhấp nháy (特殊信号発光機): có xe kẹt trên đường ngang! Phanh khẩn cấp ngay (EB), dừng trước đường ngang.')); }
    for (const g of W.xings) {
      if (g.blocked && W.t >= g.until && !g.cleared && T.x < g.s + 5) { g.blocked = false; g.cleared = true; W.say('info', _t('Đường ngang đã thông (xe được dời đi). Được chạy tiếp, ≤ 25 km/h qua đường ngang.')); }
      if (g.blocked && !g.hit && T.x >= g.s - 4 && T.x < g.s + 60) {
        g.hit = true; g.blocked = false; T.xingHit++; W.shakeAt = W.t; W.shakeAmp = 6; T.cut = true; W.eqkActive = true; W.eqkRelease = W.t + 420 + W.rnd() * 240; W.recoverText = _t('Kiểm tra xe và đường sau va chạm tại đường ngang.'); W.recoverV = 100;
        W.say('bad', _t('VA CHẠM TẠI ĐƯỜNG NGANG: xe ô tô bị kẹt, tàu không kịp dừng. Phanh khẩn cấp, dừng kiểm tra.'));
      }
    }
  }
  const xingAhead = (W, T, dist) => (W.xings || []).find(g => g.blocked && g.s > T.x - 5 && g.s - T.x < dist);

  // ---- Đoạn cách điện đổi tần số (Hokuriku: 50/60 Hz) [N: Wikipedia JP 北陸新幹線 — 新軽井沢SP, 新高田SP, 新糸魚川SP; vị trí km là I]
  // Tàu phải cắt lực kéo (về N) trước đoạn này và trôi qua; kéo lực khi vào đoạn => hồ quang, máy cắt chính nhảy, mất lực 12 s.
  function deadSections(L, dir) {
    return ((L.meta && L.meta.freq) || []).map(f => {
      const a = sOfKm(f.km - f.len / 2000, dir, L.kmEnd), b = sOfKm(f.km + f.len / 2000, dir, L.kmEnd), hz = dir === 'up' ? [f.hz[1], f.hz[0]] : f.hz;
      return { s0: Math.min(a, b), s1: Math.max(a, b), hzA: hz[0], hzB: hz[1], label: f.label, warned: false, hit: false };
    }).sort((p, q) => p.s0 - q.s0);
  }
  const atRefuge = (W, x) => ((W.line.meta && W.line.meta.refuges) || []).some(k => Math.abs(sOfKm(k, W.dir, W.line.kmEnd) - x) < 400);      // điểm cứu hộ (定点) trong hầm dài: dừng ở đó khi cháy là đúng quy trình [N: Seikan 竜飛・吉岡]
  const deadAt = (W, x, pre, post) => (W.dead || []).find(d => x >= d.s0 - pre && x <= d.s1 + post);
  // ghi chú dọc tuyến: hiện một dòng thông báo khi tàu tới gần (meta.notes = [{km, text}], km theo chiều tăng; hiện theo chiều chạy)
  function noteStep(T) {
    const W = T.W; if (T.isLead) return; const ns = W.line.meta.notes; if (!ns) return; W.notesShown = W.notesShown || {};
    ns.forEach((n, i) => { if (W.notesShown[i]) return; const s = sOfKm(n.km, W.dir, W.line.kmEnd); if (T.x >= s - 3000 && T.x < s + 500 && !(n.dir && n.dir !== W.dir)) { W.notesShown[i] = 1; W.say('info', n.text); } });
  }
  function deadStep(T) {
    const W = T.W; if (T.isLead) return;
    for (const d of W.dead || []) {
      if (!d.warned && T.x >= d.s0 - 2500 && T.x < d.s0) { d.warned = true; W.say('warn', _t('Phía trước: đoạn cách điện đổi tần số {0}→{1} Hz ({2}). Về N (cắt lực kéo) trước vạch và chạy trôi qua.', d.hzA, d.hzB, d.label)); }
      if (T.x >= d.s0 && T.x <= d.s1 && !d.hit && T.f > 0.05 && !T.cut) {
        d.hit = true; T.deadViol++; T.vcbUntil = W.t + 12; W.shakeAt = W.t; W.shakeAmp = 2;
        W.say('bad', _t('Vào đoạn cách điện ({0}) khi đang kéo lực: hồ quang, máy cắt chính nhảy. Mất lực kéo 12 s. Lần sau về N trước vạch.', d.label));
      }
    }
  }

  // ---- Thế giới -----------------------------------------------------------------
  function baseWorld(lineId, dir, diffKey, seed, weather) {
    const L = lineOf(lineId), diff = DIFF[diffKey || 'normal'];
    const W = { t: 0, line: L, lineId, dir, diff, diffKey: diffKey || 'normal', zones: [], msgs: [], events: [], lead: null, running: false, weather: weather || 'auto', seed: seed || 1,
      pending: [], faults: [], workers: [], wires: [], ackPen: 0, rainHere: false, rnd: rng((seed || 1) * 7919 + 13), netScore: 0, decision: null, trace: true,
      say(kind, text, o) { const m = { t: this.t, kind, text }; this.msgs.push(m); if (kind !== 'pa') this.newMsg = true; if (o && o.ack) { m.ack = true; this.pending.push(m); } } };
    W.dead = deadSections(L, dir); W.xings = worldXings(L, dir); W.parked = []; W.stabled = [];
    return W;
  }
  // ---- Tàu ngược chiều có thể là đoàn ghép (Tohoku + mini) ở đoạn Tohoku; tàu đỗ ở đường phụ của ga
  const hash01 = (a, b) => { let x = Math.imul((a | 0) ^ 0x9e3779b9, 2654435761) ^ Math.imul(((b | 0) + 0x7f4a7c15) | 0, 1597334677); x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; return ((x >>> 0) % 100000) / 100000; };
  // ---- tàu ngược chiều theo lịch thật (cùng danh mục với bản đồ toàn quốc): vị trí mỗi đoàn ngược chiều theo giờ, đổi sang km của tuyến ta; giờ gặp nhau tính từ khoảng cách thật và tốc độ hiện tại của ta
  function buildOppCat(W, trip) {
    const L = W.line, oppDir = trip.dir === 'down' ? 'up' : 'down', out = [], idxOf = new Map(L.stations.map((s, i) => [s.jp, i]));
    for (const id of Object.keys(LINE_META)) { const LL = lineOf(id); if (!LL || !LL.trains) continue;
      for (const rec of LL.trains) { if (rec.d !== oppDir || (id === W.lineId && rec === trip.rec)) continue;
        let run = [], best = []; for (const e of rec.s) { if (e[3]) continue; const i = idxOf.get(LL.stations[e[0]].jp);
          if (i === undefined) { if (run.length > best.length) best = run; run = []; continue; } run.push({ km: L.stations[i].km, ta: e[1] != null ? e[1] : e[2], td: e[2] != null ? e[2] : e[1] }); }
        if (run.length > best.length) best = run; if (best.length >= 2) out.push({ id: id + rec.t + rec.n + rec.d, rec, pts: best }); } }
    return out;
  }
  // tàu cùng chiều thông qua ga ta đang đỗ: lấy từ danh mục toàn quốc (mọi tuyến) theo giờ thật cộng độ trễ, cùng nguồn với bản đồ; giữ thêm các tàu giả lập đặt tay (syn)
  function refreshPassers(W, T) {
    const NC = root.NatCat, k = T.k; if (!NC) return;
    if (!T.M[k].loop) { W.passDyn = { k, list: ((W.passers && W.passers[k]) || []).filter(p => p.syn) }; return; }      // ga chỉ có hai đường (không đường tránh): tàu cùng chiều không thể chạy xuyên qua tàu đang đỗ, nên không có tàu thông qua
    if (!W.passCand || W.passCand.k !== k) { const en = W.line.stations[T.M[k].i].jp, list = [];
      for (const c of NC.build(root.LINES)) { if (c.rec.d !== W.dir || c.rec === W.trip.rec) continue; const LL = root.LINES[c.line], jj = LL.stations.findIndex(s => s.jp === en); if (jj < 0) continue; const kmJ = LL.stations[jj].km, S = c.stops; if (ownPair(W.trip.rec, c.rec, kmJ)) continue;      // đối tác ghép của chính đoàn ta (Hayabusa ↔ Komachi cùng số hiệu) đang đi chung với ta: không phải tàu khác thông qua
        if (S.some(p => p.i === jj)) continue;
        for (let q = 0; q < S.length - 1; q++) { const k0 = LL.stations[S[q].i].km, k1 = LL.stations[S[q + 1].i].km; if (kmJ > Math.min(k0, k1) && kmJ < Math.max(k0, k1)) { list.push({ c, tb: c.td(S[q]) + (c.ta(S[q + 1]) - c.td(S[q])) * ((kmJ - k0) / (k1 - k0)) }); break; } } }
      W.passCand = { k, list }; W.passObj = new Map(); }
    const out = [], t0 = W.trip.t0; if (NC && W.haz) NC.step(W);
    for (const e of W.passCand.list) { const d = NC && W.haz ? NC.delayOf(W, e.c.key) : null; if (d && d.hold > 0) continue; const t = e.tb + (d ? d.delay : 0) - t0; if (t < W.t - 20 || t > W.t + 150) continue;
      let o = W.passObj.get(e.c.key); if (!o) { const kmE = W.line.stations[T.M[k].i].km; o = { label: labelAt(e.c.rec, kmE), v: vehAt(e.c.rec, kmE) }; W.passObj.set(e.c.key, o); }
      o.cr = o.t === undefined ? 0 : o.t - t; o.tg = t; o.cw = W.t; if (o.t === undefined) o.t = t; out.push(o); }      // tg: giờ qua ga theo danh mục (tính lại mỗi 0,4 s); cr: phần lệch so với giờ đang hiển thị, tiêu dần trong PASS_TAU giây (smoothPassers) nên tàu vượt chạy qua mượt, không giật
    for (const p of (W.passers && W.passers[k]) || []) if (p.syn) out.push(p);
    W.passDyn = { k, list: out };
  }
  const PASS_TAU = 1.0;
  function smoothPassers(W) { for (const l of [W.passDyn && W.passDyn.list, W.oppThru]) if (l) for (const o of l) if (o.tg !== undefined) o.t = o.tg + o.cr * Math.max(0, 1 - (W.t - o.cw) / PASS_TAU); }
  // thời gian tàu thông qua đi hết đoạn nhìn thấy (thân tàu + 520 m) với tốc độ giới hạn tại ga: ga 110 km/h thì chậm hơn ga 285 km/h
  const passDur = (W, k, len) => { const st = W.line.stations[W.trip.M[k].i], v = Math.max(40, Math.min(285, limitKm(W.line, st.km))) / 3.6; return Math.min(40, (len + 520) / v); };
  // tàu ngược chiều thông qua ga: mũi tàu đi từ 900 m phía trước ta tới (thân tàu + 300 m) phía sau ta, cùng tốc độ giới hạn tại ga
  const OPP_Z0 = 900, OPP_Z1 = 300, oppThruDur = (W, k, len) => { const st = W.line.stations[W.trip.M[k].i], v = Math.max(40, Math.min(285, limitKm(W.line, st.km))) / 3.6; return Math.min(50, (len + OPP_Z0 + OPP_Z1) / v); };
  const oppThruZ = (u, len) => OPP_Z0 - u * (len + OPP_Z0 + OPP_Z1);      // vị trí mũi tàu so với mũi tàu ta (m)
  const passersAt = (W, k) => (W.passDyn && W.passDyn.k === k ? W.passDyn.list : (W.passers && W.passers[k]) || []);
  // vị trí tàu ngược chiều đúng như bản đồ toàn quốc (đường tốc độ tăng tốc/chạy đều/phanh, ga cho thông qua), đổi sang km của tuyến ta; null = không tính được (dùng nội suy thẳng như cũ); {km:null} = đang đỗ ga hoặc chưa/không còn hiện
  function oppPos(W, c, nowE, dl) {
    const NC = root.NatCat, LN = root.LINES; if (!NC || !LN) return null;
    const M = W.oppNC || (W.oppNC = new Map(NC.build(LN).map(x => [x.key, x]))), cat = M.get(c.id); if (!cat) return null;
    const s = NC.stateOf(LN, cat, nowE, dl && dl.skip); if (!s) return { km: null }; if (!s.moving) return { km: null };
    const J = W.oppJp || (W.oppJp = new Map(W.line.stations.map((q, i) => [q.jp, i]))), Lc = LN[cat.line], S = cat.stops, p = S[s.k], q = S[s.nk];
    const ip = J.get(Lc.stations[p.i].jp), iq = J.get(Lc.stations[q.i].jp); if (ip === undefined || iq === undefined) return null;
    const kp = Lc.stations[p.i].km, kq = Lc.stations[q.i].km, f = (s.km - kp) / ((kq - kp) || 1), a = W.line.stations[ip].km, b = W.line.stations[iq].km;
    return { km: a + (b - a) * f, vo: Math.abs(b - a) / (Math.abs(kq - kp) || 1) * s.kmh / 3.6 };
  }
  function refreshOpposing(W, T) {
    if (T.phase === 'dwell' && W.opposing && W.opposing.length) { W.opposing = []; W.oppInfo = []; }      // vừa vào ga: bỏ ngay danh sách đang vẽ (không đợi nhịp cập nhật 0,4 s)
    if (!W.oppCat || (W.oppAt !== undefined && W.t - W.oppAt < 0.4 && W.t >= W.oppAt)) return; W.oppAt = W.t;
    const NC = root.NatCat; if (NC && W.haz) NC.step(W); if (NC) NC.updateObstacle(W, T);
    if (T.phase === 'dwell') refreshPassers(W, T);
    const now = W.trip.t0 + W.t, kmP = kmOfS(T.x, W.dir, W.line.kmEnd), down = W.dir === 'down', st = W.oppState || (W.oppState = new Map());
    const held = [];
    for (const c of W.oppCat) { const p = c.pts, dl = NC && W.haz ? NC.delayOf(W, c.id) : null, nowE = now - (dl ? dl.delay : 0), px = oppPos(W, c, nowE, dl); let km = null, vo = 0;
      if (dl && dl.hold > 0) { st.delete(c.id); for (let k = 0; k < p.length - 1; k++) { const a = p[k], b = p[k + 1]; if (nowE > a.td && nowE < b.ta) { const f = (nowE - a.td) / ((b.ta - a.td) || 1), kh = px && px.km != null ? px.km : a.km + (b.km - a.km) * f, gc =(down ? kh - kmP : kmP - kh) * 1000;      // tàu ngược chiều đang bị giữ (động đất, mưa gió) dừng giữa hai ga: vẫn nằm trên đường, vẽ đứng yên
            if (gc > -1500 && gc < 4500 && !dupHidden(c.rec, kh)) held.push({ id: c.id, key: vehAt(c.rec, kh), label: labelAt(c.rec, kh), sC: sOfKm(kh, W.dir, W.line.kmEnd) }); break; } } continue; }
      if (px) { if (px.km != null) { km = px.km; vo = px.vo; } } else for (let k = 0; k < p.length && km === null; k++) { if (nowE >= p[k].ta && nowE <= p[k].td) { km = p[k].km; vo = 0; } else if (k < p.length - 1 && nowE > p[k].td && nowE < p[k + 1].ta) { const f = (nowE - p[k].td) / ((p[k + 1].ta - p[k].td) || 1); km = p[k].km + (p[k + 1].km - p[k].km) * f; vo = Math.abs(p[k + 1].km - p[k].km) * 1000 / ((p[k + 1].ta - p[k].td) || 1); } }
      if (km === null || vo < 5) { if (!st.has(c.id) || st.get(c.id).t0 > W.t) st.delete(c.id); continue; }
      if (dupHidden(c.rec, km)) { st.delete(c.id); continue; }      // chuyến Komachi/Tsubasa đang ghép với chuyến Tohoku cùng số hiệu: chỉ vẽ một đoàn ghép (chuyến Tohoku)
      const gap = (down ? km - kmP : kmP - km) * 1000;
      if (gap > 0 && gap < 40000) st.set(c.id, { t0: W.t + gap / Math.max(40, T.v + vo), v: vehAt(c.rec, km), label: labelAt(c.rec, km) }); }
    for (const [k, s] of st) if (W.t - s.t0 > 6) st.delete(k);
    W.heldOpp = held;
    // tàu ngược chiều CHẠY THÔNG QUA ga ta đang đỗ (không dừng ở ga này): lao qua đường thông qua phía ngược chiều; giờ qua ga nội suy giữa hai ga dừng kề của nó theo lịch thật cộng độ trễ
    if (T.phase === 'dwell') { const kmS = W.line.stations[T.M[T.k].i].km, out = [], t0 = W.trip.t0, ob = W.oppThruObj || (W.oppThruObj = new Map());
      for (const c of W.oppCat) { const p = c.pts, dl = NC && W.haz ? NC.delayOf(W, c.id) : null; if (dl && dl.hold > 0) continue;
        for (let k = 0; k < p.length - 1; k++) { const a = p[k], b = p[k + 1]; if ((kmS - a.km) * (kmS - b.km) >= 0) continue; if (dupHidden(c.rec, kmS)) break;
          const tp = a.td + (b.ta - a.td) * ((kmS - a.km) / (b.km - a.km)) + (dl ? dl.delay : 0) - t0; if (tp < W.t - 30 || tp > W.t + 150) break;
          let o = ob.get(c.id); if (!o) { o = { id: c.id, label: labelAt(c.rec, kmS), v: vehAt(c.rec, kmS) }; ob.set(c.id, o); }
          o.cr = o.t === undefined ? 0 : o.t - tp; o.tg = tp; o.cw = W.t; if (o.t === undefined) o.t = tp; out.push(o); break; } }
      W.oppThru = out.sort((x, y) => x.t - y.t); } else W.oppThru = [];
    const arr = [...st.values()].filter(s => s.t0 - W.t < 150).sort((a, b) => a.t0 - b.t0); W.opposing = T.phase === 'dwell' ? [] : arr.map(s => s.t0); W.oppInfo = T.phase === 'dwell' ? [] : arr;      // ta đang đỗ ở ga: tàu ngược chiều sắp tới ga (hoặc sẽ dừng ở ga này) không được vẽ như lao vụt qua làn bên cạnh (xuyên sân ga); trạng thái vẫn theo dõi để khi ta chạy lại thì khớp
  }
  // Đường đơn: ga sắp tới là ga chạy thông qua mà đoạn phía sau nó đang có tàu ngược chiều (theo lịch thật) thì điều độ ra lệnh dừng tránh ở ga đó (運転停車); tàu đã ở ga thì Sim.departBlock giữ cho tới khi đoạn trống
  function singleDispatch(W, T) {
    const NC = root.NatCat; if (!NC || !NC.singleBusy || T.isLead || W.mission || T.phase !== 'run' || (W.lineId !== 'aki' && W.lineId !== 'yam')) return;
    const jt = nextTarget(T); let j = -1, m = null, sb = null;      // duyệt các ga thông qua nằm giữa ta và ga dừng kế tiếp (nextTarget luôn trả về ga dừng, nên trước đây hàm này không bao giờ ra lệnh: soak 2026-11-15, tàu chạy thông qua vào đoạn đường đơn đang có tàu ngược chiều)
    for (let q = T.k + 1; q < jt && q < T.M.length - 1; q++) { const mq = T.M[q]; if (!mq || mq.stop || mq.sdisp || mq.pt == null) continue; const lq = W.line.stations[mq.i].lay; if (root.Layout && root.Layout.isSolo(lq)) continue;      // ga MỘT đường (Kita-Omagari...) không có chỗ tránh: không dừng tránh ở đó
        const d = mq.s - T.x; if (d < 1200) continue; if (d > 7000) break; const s = NC.singleBusy(W, T, q); if (s) { j = q; m = mq; sb = s; break; } }
    if (!m) return;
    m.sdisp = true; m.stop = true; m.arr = m.pt; m.dep = m.pt + 90; fillPlan(T.M); T.orderAt = W.t;
    W.say('warn', _t('Điều độ: đoạn đường đơn phía sau {0} đang có {1} (ngược chiều), DỪNG TRÁNH tại {0}. Dừng đúng vạch, chờ tàu ngược chiều qua rồi mới chạy tiếp.', m.name, sb));
  }
  // Ghép toa chiều lên (Komachi/Tsubasa + Hayabusa/Yamabiko): đoàn Tohoku chưa kịp vào ga ghép thì tàu nhánh chạy tới GA THÔNG QUA có đường nhánh gần ga ghép nhất (Okama trước Maegata, Morioka) và dừng chờ ở đó (cửa không mở, không PA/melody) cho tới khi đoàn Tohoku đã vào ga; quyết định khi còn ≥ 1200 m (kịp hãm), cùng tiêu chuẩn với joinBlock (không chờ nếu đoàn Tohoku sẽ tới đủ sớm)
  function joinDispatch(W, T) {
    const cp = T.cp; if (!cp || cp.done || cp.kind !== 'join' || T !== W.player || T.isLead || T.ghost || W.mission || T.phase !== 'run') return;
    const M = T.M, jn = M.findIndex(m => m.i === cp.i && m.stop), pj = jn >= 0 ? joinWaitIdx(T, jn) : -1, mp = M[pj]; if (jn < 2 || pj < 0 || !mp || mp.stop || mp.sdisp || pj <= T.k || mp.pt == null) return;
    const d = mp.s - T.x; if (d < 1200 || d > 9000) return; const js = joinState(W, T); if (!js || js.arrived) return;
    const arrJ = M[jn].arr0 !== undefined && M[jn].arr0 !== null ? M[jn].arr0 : (M[jn].arr != null ? M[jn].arr : M[jn].pt), tr = arrJ != null ? Math.max(60, arrJ - mp.pt) : 240, tTo = d / Math.max(T.v, 20);
    if (!js.held && js.eta <= js.now + tTo + 0.92 * tr - 20) return;
    mp.sdisp = true; mp.stop = true; mp.sig = true; mp.jwait = true; mp.arr = mp.pt; mp.dep = mp.pt + 90; fillPlan(M); T.orderAt = W.t;
    W.say('warn', _t('Điều độ: {0} chưa vào ga {1} để ghép toa, DỪNG CHỜ tại {2} (cửa không mở). Chạy tiếp khi {0} đã vào ga.', js.label, js.st, mp.name));
  }
  function oppKey(W, T, t0) {
    if (W.oppInfo) { let b = null; for (const s of W.oppInfo) if (!b || Math.abs(s.t0 - t0) < Math.abs(b.t0 - t0)) b = s; if (b && Math.abs(b.t0 - t0) < 1.5 && VEH[b.v]) return b.v; }
    const cm = W.line.meta.coupleMini; if (!cm) return W.line.meta.defVeh;
    const km = kmOfS(T.x, W.dir, W.line.kmEnd); if (km > cm.maxKm) return W.line.meta.defVeh;
    const sd = W.seed || 1, r = hash01(Math.round(t0), sd); if (r > cm.p) return 'E5';
    const mini = km <= 255 && hash01(Math.round(t0) + 7, sd) < 0.45 ? 'E8' : (km <= 255 ? 'E6' : cm.mini);
    return W.dir === 'down' ? 'E5+' + mini : mini + '+E5';          // ta xuống thì tàu ngược chiều đi lên: mini ở đuôi; ta lên thì ngược lại
  }
  // độ lệch ngang của đường chính Tohoku so với đường ta khi tuyến mini rẽ ra (hoặc nhập vào) ở gần ga ghép/tách
  // đường chính Tohoku (đi thẳng) so với đường ta (rẽ sang tuyến mini, bị cong): độ lệch ngang = −(độ lệch của ta so với tiếp tuyến tại ngã rẽ)
  const trunkCache = new Map();
  // jn: chỉ số ngã rẽ trong meta.junctions (bỏ trống = ngã rẽ nào đang trong tầm 3,2 km); các ngã rẽ không chồng lên nhau.
  // Tuyến con: đường chính của tuyến cha lệch ngang so với đường ta. Tuyến cha (branch: true): đường nhánh sang tuyến con lệch sang bên `side`.
  function trunkOff(W, s, jn) {
    const js = W.line.meta.junctions; if (!js) return 0; const Ly = root.Layout, L = W.line;
    for (let q = 0; q < js.length; q++) {
      if (jn !== undefined && jn !== q) continue; const sj = sOfKm(js[q].km, W.dir, L.kmEnd), d = W.dir === 'down' ? s - sj : sj - s; if (d <= 0 || (d > 3200 && jn === undefined)) continue;
      const key = W.lineId + W.dir + q, jq = js[q]; let tb = trunkCache.get(key);
      if (!tb) {       // nhánh rẽ ra từ tuyến cha: dùng đường cong ảo của tuyến con (R, dài) bắt đầu ở ngã rẽ
        const LL = jq.branch ? { curves: [[jq.km, jq.km + jq.len, jq.R, jq.side]], kmEnd: L.kmEnd } : L;
        tb = W.dir === 'down' ? Ly.lateralTable(LL, root.Sim || api, W.dir, sj, 3200, 10) : Ly.lateralTableBack(LL, root.Sim || api, W.dir, sj, 3200, 10); trunkCache.set(key, tb); }
      const f = Math.min(d, 3190) / 10, i = Math.floor(f), v = tb[i] + (tb[i + 1] - tb[i]) * (f - i); return jq.branch ? (W.dir === 'down' ? -jq.side : jq.side) * Math.abs(v) : -v - (jq.fk ? jq.fk.a0 : 0);      // nhánh rẽ trái (khi đi xuống) thì khi đi lên nằm bên PHẢI
    }
    return 0;
  }
  // các làn của đường nhánh/tuyến kia ở một ngã rẽ, tính theo độ lệch so với trunkOff: mặc định CẶP đường (làn của ta và làn ngược chiều); ngã rẽ có cờ one (nhánh Akita, hình tohoku/020_10, tazawako/010_05)
  // chỉ MỘT đường nhánh gắn vào đường chính XUỐNG: chiều xuống nó là đường nối từ làn của ta, chiều lên (và camera sau của chiều xuống) nó nối từ làn ngược chiều (camera sau: làn ngược chiều nằm bên đối diện)
  function branchDeltas(W, jc) { const ADJ = root.Layout.ADJ, rd = W.dir; if (jc && jc.run && !jc.branch && rd === 'up') return [-ADJ, 0]; if (!jc || !jc.one || !jc.branch) return [0, ADJ]; return rd === 'down' ? [0] : [ADJ]; }      // ngã rẽ cờ run, chiều LÊN: hai đường chính Tohoku lệch so với đường mini: đường chính xuống (làn ngược chiều của tàu mini) trùng đường mini ở ngã rẽ, đường chính lên nằm bên trái nó
  // ---- Ngã rẽ Akita, chiều LÊN (cờ run, hình tohoku/020_10 và tazawako/010_05): tàu mini nhập vào đường chính XUỐNG (làn ngược chiều của nó), chạy làn đó tới ghi chéo đơn 's' của Morioka rồi sang đường chính lên (làn của nó) trước ga
  // Khung hình: đường chính Tohoku cố định (khung 'T': đường chính lên X = 0, đường chính xuống X = ADJ); camera ở làn runLane(s) (ADJ trước ghi chéo, về 0 sau ghi chéo); vật thể nằm TRƯỚC ngã rẽ (theo km) thuộc khung đường mini nên lệch thêm runStep (ADJ) vì ở ngã rẽ đường mini trùng đường chính xuống
  const runCache = new Map();
  function runCfg(W) {
    const js = W.line.meta.junctions; if (!js) return null; const q = js.findIndex(j => j.run); if (q < 0) return null; if (W.dir !== 'up') return null;
    const key = W.lineId + W.dir; let c = runCache.get(key); if (!c) { const jq = js[q]; c = { q, km: jq.km, k0: jq.run.km0, k1: jq.run.km1, sg: 1, sj: sOfKm(jq.km, W.dir, W.line.kmEnd) }; runCache.set(key, c); } return c;
  }
  const runW = (c, km) => { if (km >= c.k0) return 1; if (km <= c.k1) return 0; const t = (c.k0 - km) / (c.k0 - c.k1); return 1 - t * t * (3 - 2 * t); };
  function runLane(W, s) { const c = runCfg(W); return (c ? c.sg * root.Layout.ADJ * runW(c, kmOfS(s, W.dir, W.line.kmEnd)) : 0) + fkLane(W, s); }
  function runStep(W, s) { const c = runCfg(W); return (c && kmOfS(s, W.dir, W.line.kmEnd) > c.km ? c.sg * root.Layout.ADJ : 0) + fkStep(W, s); }
  // ---- Tuyến Yamagata đi theo hai đường RÌA của Fukushima (junction fk, cả hai chiều): đường của ta KHÔNG phải đường chính Tohoku nên khung hình (gốc X = đường chính) đổi gốc tại ngã rẽ.
  // Cùng cơ chế với ngã rẽ Akita (cờ run): làn camera bền vững (fkLane) cộng với bước khung (fkStep) của mọi vật nằm ở phía đường Yamagata (chiều xuống: sau ngã rẽ; chiều lên: trước ngã rẽ). Chiều xuống làn camera = đường rìa bắc (+15 m) giữ mãi; chiều lên = đường rìa nam (+15 m trong khung chiều lên) rồi nhập lại đường chính sau ga.
  const fkFollows = (W, s) => { const q = fkOf(W, s); return q >= 0 && !!W.line.meta.junctions[q].line; };      // tuyến CON của ngã rẽ (junction có line: yam ở Fukushima; jts, hok ở Omiya) đi theo hai đường rìa
  const _fkg = new WeakMap();
  function fkGeo(W, q) {      // hình học ga của ngã rẽ fk thứ q (Fukushima, Omiya) của thế giới W (đường dừng của ta = đường rìa) và vạch tham chiếu sM
    let gm = _fkg.get(W); if (!gm) _fkg.set(W, gm = {}); let g = gm[q]; if (g !== undefined) return g; const Ly = root.Layout, code = W.line.meta.junctions[q].fk.code || Ly.FUK, i = W.line.stations.findIndex(s => s.lay === code), m = i >= 0 ? W.player.M.find(mm => mm.i === i) : null;
    g = i >= 0 ? { o: Ly.station(code, W.dir, -1).ours, sM: m ? (m.sOrig !== undefined ? m.sOrig : m.s) : sOfKm(W.line.stations[i].km, W.dir, W.line.kmEnd) } : null; if (g && W.termPick && W.termPick[i] !== undefined) g.alt = Ly.station(code, W.dir, { i: W.termPick[i] }).ours; if (g) gm[q] = g; return g || null;      // g.alt: đường dừng thay thế khi đường rìa đang bận (Omiya, omiPicks)      // chuyến không đi qua Fukushima (bắt đầu sau ga / kết thúc trước ga / tàu ma dịch chuyển): vẫn phải có làn Yamagata (+15 m), lấy vạch ga từ km
  }
  function fkLane(W, s) { if (!fkFollows(W, s)) return 0; const g = fkGeo(W, fkOf(W, s)); if (!g) return 0; const st = fkStep(W, s); if (st) return st; const Ly = root.Layout, o = g.o; if (g.alt && o.fkr) { const rimX = Ly.trackX(o, s, g.sM), altX = Ly.laneOf(g.alt, s, g.sM, Ly.trackW(g.alt, s, g.sM), 0, 0, 0), e = Ly.smooth(g.sM + o.fkr.z0, g.sM + o.fkr.z0 + o.fkr.len, s); return o.fkr.pre ? rimX + (altX - rimX) * e : altX + (rimX - altX) * e; } const w = Ly.laneW(o, s, g.sM, true); return o.plain + (o.x - o.plain) * w; }      // đỗ ở đường thay thế (T3/T4): đường chính → đường nối → qua ghi chéo đơn SA/SB sang đường rìa (chiều lên ngược lại)      // phía đường Yamagata của ngã rẽ: luôn ở đường rìa (trọng số của đường dừng giảm về 0 xa ga nên không dùng được ở đó)
  function fkStep(W, s) { if (!fkFollows(W, s)) return 0; const jq = W.line.meta.junctions[fkOf(W, s)], sj = sOfKm(jq.km, W.dir, W.line.kmEnd); return (W.dir === 'down' ? s > sj : s < sj) ? jq.fk.a0 : 0; }
  // làn ngược chiều của ta (trong khung đường của ta) trên đoạn đường Yamagata sát ngã rẽ: từ đường rìa kia (cách 34,3 m) hội tụ về đôi đường chuẩn 4,3 m trên zb1 m
  function fkOwnOpp(W, s) { const jq = W.line.meta.junctions[fkOf(W, s)], fk = jq.fk, sj = sOfKm(jq.km, W.dir, W.line.kmEnd), u = W.dir === 'down' ? s - sj : sj - s, d0 = fk.a0 - fk.x0; return u <= 0 ? -d0 : -(d0 + (XB_PAIR - d0) * ease01(u / fk.zb1)); }
  function leadDelta(W) { const c = runCfg(W); return c ? -c.sg * root.Layout.ADJ : 0; }      // tàu Tohoku đi trước ở ngã rẽ (cờ run) chạy trên đường chính lên: lệch so với trunkOff
  // ngã rẽ cờ run (Akita): đường ngược chiều của tuyến mini (làn thứ hai của đường đơn) chỉ tồn tại tới ngã rẽ; sau đó chỉ còn MỘT đường mini rẽ khỏi đường chính xuống, đường chính lên Tohoku đi thẳng (hình tohoku/020_10)
  function runJn(W) { const js = W.line.meta.junctions; if (!js) return null; const q = js.findIndex(j => j.run); return q < 0 ? null : { q, km: js[q].km, sj: sOfKm(js[q].km, W.dir, W.line.kmEnd) }; }
  // vị trí ngang của TỪNG đường của tuyến kia ở ngã rẽ đang trong tầm (độ lệch trunkOff cộng độ lệch riêng của đường theo branchDeltas), cho bề rộng mặt cầu / hàng rào / cột điện; rỗng nếu không có ngã rẽ trong tầm
  // tuyến CON của ngã rẽ Omiya (jts, hok): làn của tuyến kia là hai đường chính Tohoku (độ lệch trunkOff), không phải A, B (là làn của chính ta)
  function trunkLanes(W, s) { const js = W.line.meta.junctions; if (!js) return []; const L = W.line; for (let q = 0; q < js.length; q++) { const sj = sOfKm(js[q].km, W.dir, L.kmEnd), d = W.dir === 'down' ? s - sj : sj - s; if (d <= 0 || d > 3200) continue; if (js[q].fk) { if (js[q].line && js[q].fk.code) { const o = trunkOff(W, s, q); return branchDeltas(W, js[q]).map(dl => o + dl); } const l = fkLanes(W, s); return l ? [l.A, l.B] : []; } const o = trunkOff(W, s, q); return branchDeltas(W, js[q]).map(dl => o + dl); } return []; }
  const runBefore = (W, z, T) => { const c = runCfg(W); return !!c && kmOfS(T.x + z, W.dir, W.line.kmEnd) > c.km; };
  // ---- Nút giao Takasaki (junction có cờ xb, docs/16):
  const branchLane0 = (W, jn) => branchDeltas(W, (W.line.meta.junctions || [])[jn])[0];      // làn của đường nhánh gắn vào đường chính (lệch so với trunkOff) cho tàu nhánh đỗ / ghép ở ngã rẽ
  // ---- Nút giao Takasaki (junction có cờ xb, docs/16): Hokuriku chiều lên đi theo đường nhánh dưới của ga (kéo dài về phía đông, bên phải đôi đường Joetsu), rồi chui dưới hai đường chính Joetsu sang trái và hội tụ về đôi đường chuẩn (4,3 m) với Hokuriku chiều xuống;
  // Hokuriku chiều xuống rẽ ra từ đường chính xuống (đường cong ngã rẽ cũ). Hình học theo tọa độ VẬT LÝ (m, dương = bên trái người đi xuống; 0 = đường chính xuống Joetsu, -4,3 = đường chính lên Joetsu) rồi đổi sang toạ độ khung nhìn (0 = đường chính của chiều thật).
  const XB_ZB1 = 360, XB_X0 = -8.6, XB_PAIR = 4.3, ease01 = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  function xbOf(W) { const js = W.line.meta.junctions; if (!js) return -1; return js.findIndex(j => j.xb); }
  function xbLanes(W, s) {      // null nếu tuyến không có nút giao kiểu này
    const q = xbOf(W); if (q < 0) return null; const L = W.line, jq = L.meta.junctions[q], sj = sOfKm(jq.km, W.dir, L.kmEnd), down = W.dir === 'down', u = down ? s - sj : sj - s, sg = down ? 1 : -1, real = W.dir;
    const xa = uu => uu <= 0 ? 0 : Math.abs(trunkOff(W, down ? sj + uu : sj - uu, q));      // Hokuriku xuống rời đường chính xuống Joetsu theo cung ngã rẽ
    const xb = uu => uu <= 0 ? XB_X0 : xa(uu) - (-XB_X0 + (XB_PAIR + XB_X0) * ease01(uu / XB_ZB1));      // đường lên bám theo đường xuống: khoảng cách giữa hai đường thu từ 8,6 m về 4,3 m (không bao giờ nhỏ hơn 4,3 m)
    const M0 = (W.lineId === 'hok' ? xa(u) : 0) - (real === 'up' ? XB_PAIR : 0);      // đường chính của chiều thật trong hệ vật lý (tuyến Hokuriku đi theo đường xuống Hokuriku sau ngã rẽ)
    return { q, u, sj, A: sg * (xa(u) - M0), B: sg * (xb(u) - M0), jD: sg * (0 - M0), jU: sg * (-XB_PAIR - M0) };
  }
  // cao độ TUYỆT ĐỐI (m so với mặt đất) của đường Hokuriku lên (B) tại s: từ cầu cạn ga (9 m) hạ dần trong 300 m, bắt đầu 200 m trước ngã rẽ, để chui dưới cầu cạn Joetsu; sau đó ở mặt đất (2 m)
  // ---- Ngã rẽ Yamagata ở Fukushima (junction có cờ fk, docs/14 §8e): hai đường rìa của ga (bắc x = a0 = +15 m, nam x = x0 = -19,3 m so với đường chính xuống) kéo dài sang đông tới ngã rẽ cách ga ~1,0 km;
  // đường rìa bắc rẽ bắc theo cung ngã rẽ (A = đường Yamagata xuống); đường rìa nam (B = đường Yamagata lên) CẮT ĐỒNG MỨC hai đường chính (không cầu vượt) rồi hội tụ về đôi đường chuẩn 4,3 m với A trên zb1 m.
  // Toạ độ vật lý (m, dương = bên trái người đi xuống; 0 = đường chính xuống Tohoku, -4,3 = đường chính lên) rồi đổi sang toạ độ khung nhìn (0 = đường chính của chiều thật).
  // ngã rẽ kiểu fk (hai đường rìa kéo dài): tuyến có thể có nhiều (toh: Omiya và Fukushima); có s (m theo chiều chạy) thì lấy ngã rẽ gần s nhất, không có s thì lấy ngã rẽ fk đầu tiên
  function fkOf(W, s) { const js = W.line.meta.junctions; if (!js) return -1; let b = -1, bd = Infinity; for (let q = 0; q < js.length; q++) { if (!js[q].fk) continue; if (s === undefined) return q; const d = Math.abs(sOfKm(js[q].km, W.dir, W.line.kmEnd) - s); if (d < bd) { bd = d; b = q; } } return b; }
  function fkLanes(W, s) {      // null nếu tuyến không có ngã rẽ kiểu này
    const q = fkOf(W, s); if (q < 0) return null; const L = W.line, jq = L.meta.junctions[q], fk = jq.fk, sj = sOfKm(jq.km, W.dir, L.kmEnd), down = W.dir === 'down', u = down ? s - sj : sj - s, sg = down ? 1 : -1, PAIR = XB_PAIR;
    const xa = uu => uu <= 0 ? 0 : Math.abs(trunkOff(W, down ? sj + uu : sj - uu, q)), Ap = fk.a0 + xa(u), d0 = fk.a0 - fk.x0;      // xa: độ lệch của cung ngã rẽ so với tiếp tuyến đường chính
    const Bp = u <= 0 ? fk.x0 : Ap - (d0 + (PAIR - d0) * ease01(u / fk.zb1)), M0 = down ? 0 : -PAIR;
    return { q, u, sj, A: sg * (Ap - M0), B: sg * (Bp - M0), jD: sg * (0 - M0), jU: sg * (-PAIR - M0) };
  }
  function xbBprof(W, s) { const l = xbLanes(W, s), E = root.Layout.ELEV; return Infinity; }      // một mặt phẳng: không hạ độ cao
  // tàu chạy trước trên đường Tohoku có thể là đoàn ghép (Hayabusa + Komachi, Yamabiko + Tsubasa): thêm đơn vị mini và ga tách/ghép cho nó
  function withMini(L, rec, dir) {
    const cm = L.meta.coupleMini; if (!cm || rec.cp) return rec; const pr = miniPairOf(rec); if (!pr) return rec;
    const stops = new Set(rec.s.filter(e => !e[3]).map(e => e[0])); if (!stops.has(pr.split)) return rec;
    return Object.assign({}, rec, dir === 'down' ? { v: pr.mini + '+E5', cp: [pr.split, 'E5'] } : { v: 'E5', cp: [pr.split, 'E5+' + pr.mini] });
  }
  // ---- Tàu thật đang đỗ ở ga: lấy từ danh mục tàu (cùng nguồn với bản đồ toàn quốc và tooltip ga), không còn tàu nền ngẫu nhiên.
  // Tàu ngược chiều đỗ ở đường dừng chiều kia (đường chính hoặc đường phụ có sân ga kề); tàu cùng chiều chỉ hiện ở đường phụ cùng chiều (ga không có đường phụ thì không có chỗ cho tàu cùng chiều đỗ cạnh ta).
  // Cập nhật mỗi giây theo giờ biểu đồ (kể cả độ trễ); tàu chạy vào ga (hãm đều từ V_ARR trong T_ARR giây) rồi đỗ, tới giờ đi thì tăng tốc ra (gia tốc A_DEP, T_DEP giây); đã có chỗ thì giữ nguyên đường.
  // Tàu xuất phát tại ga đó (không có giờ đến) và tàu kết thúc ở ga đó thì không có chuyển động vào/ra.
  const DW_AHEAD = 2600, DW_BEHIND = 1500, T_ARR = 30, V_ARR = 40, A_DEP = 1.0, T_DEP = 45;
  function platAdj(sc, t) { const E = root.Layout.EDGE; return sc.plats.some(p => Math.abs(Math.min(Math.abs(p.xa - t.x), Math.abs(p.xb - t.x)) - E) < 0.01); }
  function dwellInfo(W, k) {      // đường đỗ khả dụng của ga k (tính một lần)
    const c0 = W.dwInfo || (W.dwInfo = {}); if (c0[k]) return c0[k]; const Ly = root.Layout, m = W.player.M[k], st = W.line.stations[m.i], sc = Ly.station(st.lay || '2-2-0', W.dir, Ly.pickOf(st, m.i, W));
    // tàu ngược chiều đỗ chỉ ở đường PHỤ có sân ga kề: đường chính ngược chiều là đường tàu chạy thông qua ga đi (vẽ ở làn đường chính), và đường tàu của ta đang dùng cũng bị loại, nếu không các tàu sẽ đi xuyên qua nhau
    const oppSide = sc.tracks.filter(x => !x.own && !x.main && !x.thr && x !== sc.ours && platAdj(sc, x));
    const ownL = sc.tracks.filter(x => x.own && !x.main && !x.thr && (x !== sc.ours || !m.stop)); return c0[k] = { jp: st.jp, own: ownL, opp: sc.code === root.Layout.OMA || root.Layout.MAINUP.has(sc.code) ? ownL : oppSide };      // ta chạy thông qua ga (không dừng) thì đường dừng của ta để trống cho tàu khác đỗ
  }
  function refreshDwellers(W, T) {
    if (!W.dwOn || W.mission || !root.NatCat || !root.LINES || (W.dwAt !== undefined && W.t - W.dwAt < 1 && W.t >= W.dwAt)) return; W.dwAt = W.t;
    const NC = root.NatCat, LN = root.LINES, M = T.M, me = W.trip.rec, cm = me && coupleOf(me), now = W.trip.t0 + W.t, near = new Map();
    for (let k = 0; k < M.length; k++) { const d = geoS(M[k]) - T.x; if (d <= DW_AHEAD && d >= -DW_BEHIND) near.set(W.line.stations[M[k].i].jp, k); }
    const cur = W.dwMap || (W.dwMap = new Map()), seen = new Set(); let changed = false; const cat = NC.build(LN), idxC = W.dwIdx || (W.dwIdx = {});
    if (near.size) for (const c of cat) {
      if (c.rec === me || (me && c.line === W.lineId && c.rec.t === me.t && c.rec.n === me.n && c.rec.d === me.d)) continue;
      const d = NC.delayOf(W, c.key), dl = d ? d.delay : 0, eff = now - dl; if (eff < c.t0 - T_ARR - 5 || eff > c.t1 + T_DEP + 5) continue; const LL = LN[c.line]; if (!LL || (LL.meta && W.line.meta && LL.meta.atc !== W.line.meta.atc)) continue;      // chỉ tuyến dùng chung đường ga (cùng hệ ATC): ga trùng tên nhưng khác sân (Tokyo: Tokaido 14-19 / Tohoku 20-23) không lẫn nhau
      for (const [jp, k] of near) {
        const ik = c.line + '|' + jp; if (idxC[ik] === undefined) idxC[ik] = LL.stations.findIndex(x => x.jp === jp); const jj = idxC[ik]; if (jj < 0) continue;
        const p = c.stops.find(q => q.i === jj); if (!p) continue; const km = LL.stations[jj].km;
        if (cm && cm.partner === c.rec && onShared(cm, km)) continue;      // đối tác ghép của tàu ta (đã nối, hoặc đang chờ nối: đoàn chờ vẽ riêng ở W.parked) không vẽ thêm bản sao ở đường kề
        // một đoàn của bản đồ: [{cu: đoàn danh mục, key: mẫu tàu, label, dl: độ trễ, ac/dc: giờ vào/rời kể cả hiệu chỉnh, first/last}]
        const catBy = W.dwCat || (W.dwCat = new Map(cat.map(x => [x.rec, x]))), unitOf = (cu, key, label) => { const du = NC.delayOf(W, cu.key), k2 = cu.line + '|' + jp; if (idxC[k2] === undefined) idxC[k2] = LN[cu.line].stations.findIndex(x => x.jp === jp); const ju = idxC[k2], pu = ju >= 0 ? cu.stops.find(q => q.i === ju) : null; if (!pu) return null; const f1 = pu === cu.stops[0], l1 = pu === cu.stops[cu.stops.length - 1];
          return { cu, key, label, dl: du ? du.delay : 0, ac: cu.ta(pu) - (f1 ? 10 : 0), dc: cu.td(pu) + (l1 ? 10 : 0), first: f1, last: l1 }; };
        const cio = coupleOf(c.rec), units = [];
        if (cio && cio.role === 'toh' && Math.abs(km - cio.splitKm) < 0.1) {      // đoàn ghép ngay tại ga ghép/tách (Morioka...): vẽ hai đoàn riêng (Tohoku + mini) để lúc tách/ghép thấy chúng rời nhau; phần mini nằm ở phía bắc
          const c2 = catBy.get(cio.partner), ue = unitOf(c, c.rec.v, _tl(c.rec.t, c.rec.n)), um = c2 && unitOf(c2, cio.mini, _tl(c2.rec.t, c2.rec.n));
          if (ue && um) { const dn = c.rec.d === 'down', Hd = dn ? um : ue, Tl = dn ? ue : um;      // Hd: phần đi trước theo chiều chạy (mini khi xuống, Tohoku khi lên), Tl: phần đuôi
            if (dn) { Tl.ac = Hd.ac; Tl.dc = Math.max(Tl.dc, Hd.dc + 25); } else { Tl.ac = Math.max(Tl.ac, Hd.ac + 20); Hd.dc = Tl.dc = Math.max(Hd.dc, Tl.dc); }      // tách: cùng vào ga, phần đầu rời trước rồi phần đuôi; ghép: phần đuôi vào sau rồi cả hai cùng đi
            units.push(Hd, Tl); } }
        if (!units.length) { if (dupHidden(c.rec, km)) continue; const u0 = unitOf(c, vehAt(c.rec, km), labelAt(c.rec, km)); if (u0) units.push(u0); }
        const same = c.rec.d === W.dir || W.line.stations[M[k].i].lay === root.Layout.OMA, h = hash01(c.cid !== undefined ? c.cid : (c.rec.n | 0), (W.seed || 1) + M[k].i), fBase = geoS(M[k]) - (same ? 10 + 40 * h : 0); let created = false, trk = null;
        const hiIdx = units.length === 2 ? (same ? 0 : 1) : 0;      // phần nằm ở đầu s lớn (phía trước theo chiều đi của ta): cùng chiều thì phần đi trước, ngược chiều thì phần đuôi
        for (let ui = 0; ui < units.length; ui++) { const u = units[ui], eff = now - u.dl; if (eff < u.ac - (u.first ? 0 : T_ARR) || eff > u.dc + (u.last ? 0 : T_DEP)) continue;
          const ck = u.cu.key; seen.add(ck); const old = cur.get(ck);
          if (old && old.k === k) { old.dl = u.dl; old.ac = u.ac; old.dc = u.dc; trk = old.track; continue; }      // đã có chỗ: giữ nguyên đường, chỉ cập nhật giờ
          if (!VEH[u.key]) continue; let track = trk;
          if (!track) { const info = dwellInfo(W, k), used = new Set(); for (const e of cur.values()) if (e.k === k) used.add(e.track); const pool = (same ? info.own : info.opp).filter(x => !used.has(x)); if (!pool.length) continue; track = pool[Math.floor(h * pool.length)]; trk = track; }
          const f0 = units.length === 2 ? (ui === hiIdx ? fBase : fBase - VEH[units[hiIdx].key].len - COUPLE_GAP) : fBase;
          cur.set(ck, { k, i: M[k].i, track, key: u.key, face: same ? 1 : -1, front: f0, f0, ck, label: u.label, dl: u.dl, ac: u.ac, dc: u.dc, arrA: !u.first, depA: !u.last, v: 0 }); changed = true; created = true; }
        if (created) break;
      }
    }
    if (near.size) for (const c of cat) {      // tàu NGƯỢC chiều bị giữ ở ga vì đường đơn (NatCat.singleStep) dù không có giờ dừng ở đó: đỗ ở đường tránh khi ta chạy suốt qua ga. Cùng nguồn với bản đồ toàn quốc: tàu đứng yên đúng km ga
      if (c.line !== W.lineId || c.rec.d === W.dir || c.rec === me) continue;
      const d = NC.delayOf(W, c.key), old = cur.get(c.key), held = !!(d && d.hold > 0 && d.why === 'single');
      if (!held) { if (old && old.hd) { if (!old.hdRel) { old.hdRel = true; old.depA = true; old.dc = now - (d ? d.delay : old.dl); } if (d) old.dl = d.delay; if (now - old.dl <= old.dc + T_DEP + 5) seen.add(c.key); } continue; }      // hết bị giữ: tăng tốc rời ga rồi biến mất
      const LL = LN[c.line], s = NC.stateOf(LN, c, now - d.delay, d.skip); if (!s || s.dwell) continue;
      const j = LL.stations.findIndex(x => Math.abs(x.km - s.km) < 0.12); if (j < 0 || c.stops.some(q => q.i === j)) continue; const k = near.get(LL.stations[j].jp); if (k === undefined) continue;
      if (old && old.hd && old.k === k) { old.dl = d.delay; old.hdRel = false; old.depA = false; seen.add(c.key); continue; }
      if (old) continue;
      const info = dwellInfo(W, k), used = new Set(); for (const e of cur.values()) if (e.k === k) used.add(e.track); const pool = info.opp.filter(x => !used.has(x)); if (!pool.length) continue;
      const kmE = LL.stations[j].km, vk = vehAt(c.rec, kmE); if (!VEH[vk]) continue; const fz = geoS(M[k]);
      cur.set(c.key, { k, i: M[k].i, track: pool[0], key: vk, face: -1, front: fz, f0: fz, ck: c.key, label: labelAt(c.rec, kmE), dl: d.delay, ac: -1e18, dc: 1e18, arrA: false, depA: false, v: 0, hd: true }); seen.add(c.key); changed = true; }
    for (const [ck, e] of cur) if (!seen.has(ck) || !near.has(W.line.stations[e.i].jp)) { cur.delete(ck); changed = true; }
    if (changed || !W.stabled) W.stabled = [...cur.values()];
  }
  function animDwellers(W) {      // mỗi nhịp: vị trí tàu theo giờ biểu đồ (hãm vào ga / đỗ / tăng tốc ra)
    const cur = W.dwMap; if (!cur || !cur.size) return; const now = W.trip.t0 + W.t;
    for (const e of cur.values()) { if (W.sw && e.i === W.sw.i && e.depA && now - e.dl > e.dc) e.face = -1;      // Omagari (switchback): tàu đỗ vào ga hướng về chắn cuối, tới giờ đi thì đổi đầu và chạy NGƯỢC ra (face −1 → off âm), không tiến xuyên qua chắn cuối
      const eff = now - e.dl, same = e.face === 1; let off = 0, v = 0;
      if (e.arrA && eff < e.ac) { const tau = Math.max(0, e.ac - eff); off = (same ? -1 : 1) * V_ARR * tau * tau / (2 * T_ARR); v = V_ARR * tau / T_ARR; }
      else if (e.depA && eff > e.dc) { const tau = eff - e.dc; off = (same ? 1 : -1) * 0.5 * A_DEP * tau * tau; v = A_DEP * tau; }
      e.front = e.f0 + off; e.v = v; }
  }
  // ---- Tàu của tuyến cha chạy chung đường trước ngã rẽ (Tohoku trên Tokyo–Omiya; Joetsu trên Omiya–Takasaki): đi trước ta, buộc ta giữ giãn cách
  // thời điểm (s) tàu rec của tuyến LF ở km (nội suy giữa các ga dừng); null nếu km nằm ngoài hành trình
  function tAtKm(LF, rec, km) {
    const st = rec.s.filter(e => !e[3]); if (st.length < 2) return null;
    for (let q = 0; q < st.length - 1; q++) {
      const a = LF.stations[st[q][0]].km, b = LF.stations[st[q + 1][0]].km; if ((km - a) * (km - b) > 0) continue;
      const ta = st[q][2] != null ? st[q][2] : st[q][1], tb = st[q + 1][1] != null ? st[q + 1][1] : st[q + 1][2];
      return a === b ? ta : ta + (tb - ta) * (km - a) / (b - a);
    }
    return null;
  }
  function shareInfo(L) {       // các ngã rẽ nơi tuyến này tách khỏi tuyến cha; chỉ số ga trùng nhau (cùng danh sách ga đầu tuyến)
    if (L._share) return L._share; L._share = [];
    (L.meta.junctions || []).forEach((j, q) => {
      let maxI = -1; L.stations.forEach((st, i) => { if (st.km <= j.km) maxI = i; }); const LF = j.shared ? lineOf(j.line) : null;
      if (LF && maxI >= 0 && L.stations.slice(0, maxI + 1).every((st, i) => LF.stations[i] && LF.stations[i].en === st.en)) L._share.push({ q, j, LF, maxI });
    });
    return L._share;
  }
  function pickForeign(L, trip) {
    const M = trip.M, down = trip.dir === 'down', ka = L.stations[M[0].i].km, kb = L.stations[M[M.length - 1].i].km, lo = Math.min(ka, kb), hi = Math.max(ka, kb); let best = null;
    for (const sh of shareInfo(L)) {
      const hi2 = Math.min(hi, sh.j.km); if (hi2 - lo < 1) continue;
      const kref = down ? lo : hi2, tOur = tAtKm(L, trip.rec, kref); if (tOur == null) continue;
      for (const rec of sh.LF.trains) {
        if (rec.d !== trip.dir) continue; const tf = tAtKm(sh.LF, rec, kref); if (tf == null) continue; const gap = tOur - tf; if (gap < 90 || gap > 1500) continue;
        let ok = true; for (let k = lo; k <= hi2 && ok; k += 2) { const a = tAtKm(sh.LF, rec, k), b = tAtKm(L, trip.rec, k); if (a != null && b != null && a > b + 5) ok = false; }      // không để tàu ta vượt tàu kia
        if (ok && (!best || gap < best.gap)) best = { rec, gap, sh };
      }
    }
    return best;
  }
  // lịch của tàu chạy trước thuộc tuyến cha: cắt ở ngã rẽ; sau ngã rẽ (chiều xuống) chạy thẳng "thông qua" rồi biến mất, chiều lên xuất hiện đang chạy ngay trước ngã rẽ
  function foreignLeadM(L, trip, f) {
    const { rec, sh } = f, LF = sh.LF, down = trip.dir === 'down', t0 = trip.t0, seq = trainSeq(rec).filter(e => e.i <= sh.maxI);
    const mk = e => ({ name: _s(L.stations[e.i]), rom: L.stations[e.i].en, jp: L.stations[e.i].jp, i: e.i, s: sOfKm(L.stations[e.i].km, trip.dir, L.kmEnd), stop: e.stop, arr: e.arr != null ? e.arr - t0 : null, dep: e.dep != null ? e.dep - t0 : null });
    const kx = down ? sh.j.km + 10 : sh.j.km + 3, tx = tAtKm(LF, rec, kx), LM = seq.map(mk), mid = { name: sh.j.line, jp: '', i: sh.maxI + 1, s: sOfKm(kx, trip.dir, L.kmEnd), stop: false };
    if (tx != null) { if (down) { LM.push(Object.assign(mid, { thru: true, arr: tx - t0, dep: null })); } else { LM.unshift(Object.assign(mid, { fly: true, arr: null, dep: tx - t0 })); } }
    return fillPlan(LM);
  }
  // ---- Nhiệm vụ kiểm tra tự do: 923 Doctor Yellow (T4) và E926 East i. Không có ga dừng cố định: chọn ga đầu/ga cuối bất kỳ trên tuyến, chạy vào đêm giữa chuyến khách cuối và chuyến khách đầu ngày.
  // Số liệu thiết bị là mô phỏng [I]: chỉ đúng về loại phép đo, không đúng về giá trị.
  const INSPECT = { T4: { name: 'Doctor Yellow', band: [160, 270], sensors: ['track', 'axle', 'wire', 'volt', 'signal', 'radio', 'ber', 'noise', 'ride'] }, E926: { name: 'East i', band: [140, 275], sensors: ['track', 'axle', 'wire', 'volt', 'signal', 'radio', 'ber', 'noise', 'contact'] } };      // mỗi tàu một bộ cảm biến [I]; East i: 9 phép đo theo mục 車内および周辺機器 của trang Wikipedia tiếng Nhật về E926 [N] (toa 3 đo 軸重・横圧, toa 5 đo 電車線電圧・電車電流, toa 1 đo ピット誤り率); Doctor Yellow cũng 9 (thay lực tiếp xúc cần vẹt bằng dao động toa) [I]
  const SENSORS = {
    track: { name: _t('Hình học ray'), unit: 'mm', vlo: 120, bad: [_t('cao thấp (高低) lệch'), _t('hướng (通り) lệch'), _t('khổ ray (軌間) lệch'), _t('vênh (水準) lệch')], amp: 7 },
    axle: { name: _t('Tải trục · lực ngang'), unit: 'kN', vlo: 120, bad: [_t('lực ngang (横圧) vượt ngưỡng'), _t('tải trục (軸重) lệch')], amp: 9 },
    wire: { name: _t('Dây điện'), unit: 'mm', vlo: 100, bad: [_t('dây chùng'), _t('dây lệch ngang (偏位)'), _t('giá treo lỏng'), _t('độ cao dây lệch'), _t('mòn dây tiếp xúc'), _t('khe hở dây trên không quá hẹp'), _t('chồng lấp dây (オーバーラップ) lỗi'), _t('cầu nối dây (渡り線) lỗi')], amp: 40 },
    volt: { name: _t('Điện áp · dòng dây'), unit: 'kV', vlo: 80, bad: [_t('điện áp tụt cục bộ'), _t('dòng đột biến làm sụt áp'), _t('điện áp dây cao bất thường')], amp: 2.2 },
    signal: { name: _t('Tín hiệu ATC'), unit: 'dB', vlo: 100, bad: [_t('mã ATC yếu'), _t('mã ATC sai'), _t('vòng ray nhiễu'), _t('transponder không đọc được'), _t('số hiệu chuyến (列番) sai'), _t('lệch vị trí phát hiện')], amp: 6 },
    radio: { name: _t('Vô tuyến'), unit: 'dB', vlo: 40, bad: [_t('mất sóng vô tuyến tàu'), _t('nhiễu rò sóng (LCX)')], amp: 8 },
    noise: { name: _t('Tiếng ồn'), unit: 'dB', vlo: 100, bad: [_t('ồn dội trong hầm vượt ngưỡng'), _t('ồn kết cấu trên cầu cạn vượt ngưỡng'), _t('tiếng rít bánh xe ở đường cong'), _t('ồn bất thường ở đoạn này')], amp: 6 },      // lỗi tiếng ồn chỉ đặt ở hầm, cầu cạn/cầu, đường cong (initMission) [I]
    ber: { name: _t('Lỗi bit vô tuyến'), unit: '%', vlo: 40, bad: [_t('tỷ lệ lỗi bit (ピット誤り率) cao'), _t('trạm gốc yếu')], amp: 3 },
    ride: { name: _t('Dao động toa'), unit: 'm/s²', vlo: 80, bad: [_t('rung ngang vượt ngưỡng'), _t('rung dọc vượt ngưỡng')], amp: 0.25 },
    contact: { name: _t('Lực tiếp xúc cần vẹt'), unit: 'N', vlo: 100, bad: [_t('lực tiếp xúc thấp (cần vẹt bật nảy)'), _t('điểm cứng trên dây (hard spot)'), _t('lực tiếp xúc quá cao')], amp: 35 } };
  const MCELL = 100, MBUF = 600;     // ô phủ 100 m; chừa 10 phút trước chuyến khách đầu ngày [I]
  const ceil5 = t => Math.ceil(t / 300) * 300;
  // chuyến khách cuối cùng cùng chiều tới ga cuối của nó (giây trong ngày); tàu kiểm tra ra ga ngay lúc mốc này (chuyến khách cuối dừng ở ga cuối), thay cho giờ cố định trong dữ liệu [I]
  function lastTermArr(L, dir) { let m = 0; for (const rec of L.trains) { if (INSPECT[rec.v] || rec.d !== dir) continue; const st = rec.s.filter(e => !e[3]), a = st.length ? st[st.length - 1][1] : null; if (a != null && a > m) m = a; } return m; }
  function retimeInspect(L) {
    for (const rec of L.trains) { if (!INSPECT[rec.v]) continue; const f = rec.s.find(e => e[2] != null); if (!f) continue; const sh = lastTermArr(L, rec.d) - f[2]; if (!sh) continue; for (const e of rec.s) { if (e[1] != null) e[1] += sh; if (e[2] != null) e[2] += sh; } }
  }
  // Giờ xuất phát SỚM NHẤT của tàu kiểm tra trên đoạn ga đi → ga đến (16/12/2026) [I]: tàu kiểm tra chạy không dừng, tốc độ = min(hạn chế tuyến, tốc độ tối đa của tàu), tăng tốc 0,6 m/s²,
  // và tại MỌI ga của đoạn phải tới sau chuyến khách muộn nhất cùng chiều qua ga đó ít nhất INSPECT_HEADWAY (5 phút; giờ rời ga với ga đỗ, giờ nội suy với ga thông qua). Chuyến khách chỉ ảnh hưởng các ga nằm trong đoạn nó chạy.
  const INSPECT_HEADWAY = 300;
  function outAt(L, rec, i) { const e = trainSeq(rec).find(x => x.i === i && x.stop); return e ? (e.dep != null ? e.dep : e.arr) : timeAt(L, rec, i); }
  // đoạn đầu của Joetsu/Hokuriku/Yamagata/Akita đi chung đường với tuyến cha (khớp world.js SHARE): chuyến khách của tuyến cha trên đoạn chung cũng phải nằm trong tính toán
  const SHARE_PARENT = { jts: ['toh', 31.3], hok: ['jts', 108.62], yam: ['toh', 255.1], aki: ['toh', 496.5] };
  function lastPassAt(L, dir, i) {      // giờ muộn nhất một chuyến khách (không phải tàu kiểm tra) cùng chiều qua ga i, kể cả chuyến của tuyến cha trên đoạn dùng chung; nhớ theo (tuyến, chiều)
    const c = L._lastPass || (L._lastPass = {}), a = c[dir] || (c[dir] = []); if (a[i] !== undefined) return a[i];
    let last = -1; for (const r of L.trains) { if (INSPECT[r.v] || r.d !== dir) continue; const x = outAt(L, r, i); if (x != null && x > last) last = x; }
    const par = SHARE_PARENT[L.id]; if (par && L.stations[i].km < par[1] + 0.01) { const P = lineOf(par[0]), j = P.stations.findIndex(s => s.jp === L.stations[i].jp); if (j >= 0) last = Math.max(last, lastPassAt(P, dir, j)); }
    return (a[i] = last);
  }
  function inspectProfile(L, vehKey, fromI, toI) {      // thời gian chạy không dừng (s) từ ga đi tới từng ga: v = min(hạn chế tuyến, tốc độ tối đa của tàu), tăng tốc 0,6 m/s²
    const step = toI > fromI ? 1 : -1, vmax = VEH[vehKey].vmax, tt = {}; let t = 0, v0 = 0; tt[fromI] = 0;
    for (let i = fromI + step; i !== toI + step; i += step) { const a = L.stations[i - step].km, bk = L.stations[i].km, n = Math.max(1, Math.round(Math.abs(bk - a) / 0.1)), dx = (bk - a) / n;
      for (let k = 0; k < n; k++) { const vl = Math.min(limitKm(L, a + dx * (k + 0.5)) / 3.6, vmax), ds = Math.abs(dx) * 1000, vv = Math.min(vl, Math.sqrt(v0 * v0 + 2 * 0.6 * ds)); t += ds / Math.max(1, (vv + v0) / 2); v0 = vv; } tt[i] = t; }
    return { tt };
  }
  function inspectEarliest(L, vehKey, fromI, toI) {
    if (!INSPECT[vehKey] || fromI === toI) return null;
    const dir = toI > fromI ? 'down' : 'up', step = dir === 'down' ? 1 : -1, vmax = VEH[vehKey].vmax;
    let t0 = -Infinity, t = 0, v0 = 0; const tt = {};
    for (let i = fromI; ; i += step) {
      if (i !== fromI) { const a = L.stations[i - step].km, bk = L.stations[i].km, n = Math.max(1, Math.round(Math.abs(bk - a) / 0.1)), dx = (bk - a) / n;
        for (let k = 0; k < n; k++) { const vl = Math.min(limitKm(L, a + dx * (k + 0.5)) / 3.6, vmax), ds = Math.abs(dx) * 1000, vv = Math.min(vl, Math.sqrt(v0 * v0 + 2 * 0.6 * ds)); t += ds / Math.max(1, (vv + v0) / 2); v0 = vv; } }
      tt[i] = t; const last = lastPassAt(L, dir, i);
      if (last >= 0) t0 = Math.max(t0, last + INSPECT_HEADWAY - t);
      if (i === toI) break;
    }
    if (t0 === -Infinity) return lastTermArr(L, dir);
    return Math.ceil(t0 / 60) * 60;
  }
  // Kế hoạch tàu kiểm tra trên ĐƯỜNG ĐƠN (tuyến mini): đi tới đầu mỗi khối (giữa hai ga tránh / biên đoạn đơn); nếu khối đó sẽ bị chuyến khách NGƯỢC chiều chiếm trong lúc ta đi qua (giãn 2 phút) thì DỪNG CHỜ ở ga đầu khối (thêm 60 s cho hãm/tăng tốc), tới khi hết xung đột.
  // Trả { t0, waits: [{ i, arr, dep }] }: chờ ngay ở ga xuất phát thì lùi t0; còn lại là các điểm dừng trong lịch nhiệm vụ.
  // tàu kiểm tra đi XUYÊN qua Omagari (switchback) phải dừng đổi đầu như mọi tàu; Omagari ở đầu/cuối đoạn thì chặng tự bắt đầu/kết thúc ở đó [I: đỗ 180 s, thêm 30 s hãm và 30 s tăng tốc]
  const SW_STOP = 180;
  const swStn = (L, lo, hi) => { const Ly = root.Layout, i = Ly ? L.stations.findIndex(x => x.lay === Ly.OMA) : -1; return i > lo && i < hi ? i : -1; };
  const swStop = (i, t) => ({ i, arr: Math.round(t + 30), dep: Math.round(t + 30 + SW_STOP) });
  function inspectPlan(L, vehKey, fromI, toI) {
    let t0 = inspectEarliest(L, vehKey, fromI, toI); if (t0 == null) return { t0: null, waits: [] };
    const dir = toI > fromI ? 'down' : 'up', lo = Math.min(fromI, toI), hi = Math.max(fromI, toI), sw = swStn(L, lo, hi), single = !!(L.single && L.single.length);
    if (!single && sw < 0) return { t0, waits: [] };
    const P = inspectProfile(L, vehKey, fromI, toI), waits = []; let delay = 0, swDone = sw < 0;
    const swAdd = () => { waits.push(swStop(sw, t0 + P.tt[sw] + delay)); delay += SW_STOP + 60; swDone = true; };
    const bl = !single ? [] : singleBlocks(L).filter(q => Math.min(q.ia, q.ib) >= lo && Math.max(q.ia, q.ib) <= hi).sort((x, y) => dir === 'down' ? x.ia - y.ia : y.ib - x.ib);
    for (const q of bl) { const A = dir === 'down' ? q.ia : q.ib, B = dir === 'down' ? q.ib : q.ia, d = P.tt[B] - P.tt[A], clash = x => q.occ.some(([od, a, c]) => od !== dir && x < c + 120 && x + d > a - 120);
      if (!swDone && (dir === 'down' ? A >= sw : A <= sw)) swAdd();
      const base = t0 + P.tt[A] + delay; let w = 0; while (clash(base + w) && w < 10800) w += 30;
      if (w > 0) { if (A === fromI) { t0 += w; } else { w += 60; waits.push({ i: A, arr: Math.round(base), dep: Math.round(base + w) }); delay += w; } } }
    if (!swDone) swAdd();
    return { t0, waits };
  }
  // các khối đường đơn của tuyến (giữa hai ga tránh `loop === 1` hoặc biên đoạn đơn) kèm khoảng thời gian mỗi chuyến khách chiếm khối: [chiều, giờ rời ga đầu khối, giờ tới ga cuối khối]; nhớ theo tuyến
  function singleBlocks(L) {
    if (L._sblk) return L._sblk; const out = [], idx = km => L.stations.findIndex(s => Math.abs(s.km - km) < 0.05), inAt = (r, i) => { const e = trainSeq(r).find(x => x.i === i && x.stop); return e ? (e.arr != null ? e.arr : e.dep) : timeAt(L, r, i); };
    for (const [a, c] of L.single) { const pts = [a].concat(L.stations.filter(s => s.loop === 1 && s.km > a + 0.05 && s.km < c - 0.05).map(s => s.km), [c]);
      for (let k = 0; k < pts.length - 1; k++) { const ia = idx(pts[k]), ib = idx(pts[k + 1]); if (ia < 0 || ib < 0) continue; const occ = [];
        for (const r of L.trains) { if (INSPECT[r.v]) continue; const t1 = r.d === 'down' ? outAt(L, r, ia) : outAt(L, r, ib), t2 = r.d === 'down' ? inAt(r, ib) : inAt(r, ia); if (t1 != null && t2 != null) occ.push([r.d, t1, t2]); }
        out.push({ ia, ib, occ }); } }
    return (L._sblk = out);
  }
  function inspectWindow(L, lo, hi, dir) {
    const first = {}, last = {};
    for (const rec of L.trains) { if (INSPECT[rec.v]) continue; for (let i = lo; i <= hi; i++) { const t = timeAt(L, rec, i); if (t == null) continue; if (first[i] === undefined || t < first[i]) first[i] = t; if (last[i] === undefined || t > last[i]) last[i] = t; } }
    return { first, last, t0: lastTermArr(L, dir) };
  }
  // makeMission(lineId, [ga0, ga1, ga2...], veh, chặng = 0, giờ bắt đầu chặng (chặng ≥ 1)) hoặc makeMission(lineId, từ, đến, veh) cho một chặng; mỗi chặng là một thế giới riêng, đổi chiều ở ga giữa
  function makeMission(lineId, a, b, c, d, e) {
    const stations = Array.isArray(a) ? a : [a, b], vehKey = Array.isArray(a) ? b : c, leg = Array.isArray(a) ? (c || 0) : 0, carry = Array.isArray(a) ? d : null;
    const L = lineOf(lineId), fromI = stations[leg], toI = stations[leg + 1], count = stations.length - 1; if (!INSPECT[vehKey] || toI === undefined || fromI === toI || !L.stations[fromI] || !L.stations[toI]) return null;
    const dir = toI > fromI ? 'down' : 'up', step = dir === 'down' ? 1 : -1, lo = Math.min(fromI, toI), hi = Math.max(fromI, toI), win = inspectWindow(L, lo, hi, dir), sw = swStn(L, lo, hi), plan = leg > 0 && carry ? { t0: ceil5(carry), waits: sw < 0 ? [] : [swStop(sw, ceil5(carry) + inspectProfile(L, vehKey, fromI, toI).tt[sw])] } : inspectPlan(L, vehKey, fromI, toI), t0 = plan.t0, waitAt = Object.fromEntries(plan.waits.map(w => [w.i, w])), waitTot = plan.waits.reduce((a, w) => a + (w.dep - w.arr), 0);
    const km = i => L.stations[i].km, distM = Math.abs(km(toI) - km(fromI)) * 1000, s = [];
    for (let i = fromI; i !== toI + step; i += step) s.push(i === fromI ? [i, null, t0, 0] : i === toI ? [i, t0 + Math.round(distM / (190 / 3.6)) + 180 + waitTot, null, 0] : waitAt[i] ? [i, waitAt[i].arr, waitAt[i].dep, 0] : [i, null, null, 1]);
    const rec = { t: INSPECT[vehKey].name, n: _t('nhiệm vụ'), d: dir, v: vehKey, s, src: 'M', mir: 0 }, trip = makeTrip(lineId, rec, fromI, toI);
    if (!trip) return null; trip.mission = { veh: vehKey, win, lo, hi, leg, count, stations }; trip.label = _t('{0} · nhiệm vụ {1} → {2}', rec.t, _s(L.stations[fromI]), _s(L.stations[toI])) + (count > 1 ? _t(' · chặng {0}/{1}', leg + 1, count) : ''); return trip;
  }
  function initMission(W, trip, seed) {
    const M = W.player.M, s0 = M[0].s, s1 = M[M.length - 1].s, n = Math.ceil((s1 - s0) / MCELL) + 1, r = rng((seed || 1) * 313 + 7), keys = INSPECT[trip.mission.veh].sensors.slice(), cov = {}, defects = [];
    for (const k of keys) cov[k] = new Float32Array(n);
    const cnt = Math.max(4, Math.round((s1 - s0) / 1000 / 22 * (0.8 + r() * 0.4)));      // khoảng 1 lỗi mỗi 22 km, chia cho các cảm biến
    // đoạn ồn (theo s): hầm, cầu cạn, cầu (L.struct) và đường cong (L.curves); lỗi tiếng ồn chỉ rơi vào đây, nhãn lỗi theo loại đoạn [I]
    const noisy = []; if (keys.includes('noise')) { const ln = W.line, add = (a, b, kind) => { const p = sOfKm(a, W.dir, ln.kmEnd), q2 = sOfKm(b, W.dir, ln.kmEnd), lo = Math.max(Math.min(p, q2), s0 + 900), hi = Math.min(Math.max(p, q2), s1 - 900); if (hi - lo > 100) noisy.push([lo, hi, kind]); };
      for (const g of ln.struct || []) if (g[2] === 't') add(g[0], g[1], 0); else if (g[2] === 'v' || g[2] === 'b') add(g[0], g[1], 1); for (const c of ln.curves || []) add(c[0], c[1], 2); }
    for (let q = 0, tries = 0; q < cnt && tries < 400; tries++) { let s = s0 + 900 + r() * Math.max(1, s1 - s0 - 1800); const k = keys[Math.floor(r() * keys.length)]; let kind = 3;
      if (k === 'noise' && noisy.length) { const iv = noisy[Math.floor(r() * noisy.length)]; s = iv[0] + r() * (iv[1] - iv[0]); kind = iv[2]; }
      if (defects.some(d => Math.abs(d.s - s) < 900)) continue; q++;
      const sev = 1 + Math.floor(r() * 3), lab = SENSORS[k].bad[k === 'noise' ? kind : Math.floor(r() * SENSORS[k].bad.length)]; defects.push({ sensor: k, s, sev, label: lab, val: +(SENSORS[k].amp * (0.9 + sev * 0.7)).toFixed(2), seen: false, missed: false, marked: false, passed: false }); }
    defects.sort((a, b) => a.s - b.s);
    return { keys, leg: trip.mission.leg, count: trip.mission.count, t0: trip.t0, veh: trip.mission.veh, win: trip.mission.win, lo: trip.mission.lo, hi: trip.mission.hi, s0, s1, n, cov, defects, measure: false, rec: Object.fromEntries(keys.map(k => [k, []])), lastRecS: s0, falseMarks: 0, marks: 0, measT: 0, inBandT: 0, outBandT: 0, minMargin: 1e9, conflict: false, warned: {}, flash: null, markedAt: -99 };
  }
  const bandOf = vk => INSPECT[vk].band;
  // chất lượng phép đo (0..1) của một cảm biến ngay bây giờ: cần đang bật đo, đúng dải tốc độ, ổn định, ATC bật (tín hiệu), cần vẹt nâng (dây điện)
  function measureQ(T, k) {
    const Ms = T.W.mission; if (!Ms || !Ms.measure || T.phase !== 'run' || T.cut) return 0; const kmh = T.v * 3.6, sn = SENSORS[k];
    if (kmh < sn.vlo || (k === 'track' || k === 'axle' || k === 'noise' || k === 'wire' || k === 'signal' || k === 'contact') && kmh < bandOf(Ms.veh)[0] * 0.75) return 0;
    if (k === 'signal' && T.atcOn === false) return 0;
    const inBand = kmh >= bandOf(Ms.veh)[0] && kmh <= bandOf(Ms.veh)[1] + 1, steady = Math.abs(T.a) < 0.25 ? 1 : Math.abs(T.a) < 0.6 ? 0.6 : 0.3;
    return (inBand ? 1 : 0.55) * steady;
  }
  const hash1 = x => { const v = Math.sin(x * 12.9898) * 43758.5453; return v - Math.floor(v); };
  function missionValue(Ms, k, s) {         // giá trị đọc được của cảm biến k tại s: nền ngẫu nhiên nhỏ + gờ ở chỗ lỗi
    const sn = SENSORS[k]; let v = (hash1(s * 0.07 + [...k].reduce((q, c) => q + c.charCodeAt(0), 0)) - 0.5) * sn.amp * 0.35;
    for (const d of Ms.defects) if (d.sensor === k) { const u = (s - d.s) / 55; if (Math.abs(u) < 3) v += d.val * Math.exp(-u * u) * (d.sev === 2 ? 0.9 : 1); }
    return v;
  }
  function missionStep(W, T, dt) {
    const Ms = W.mission; if (!Ms || T.phase === 'end') return; const x = T.x;
    Ms.measure = T.phase === 'run';      // đo tự chạy từ lúc tàu rời ga xuất phát (không còn nút bật/tắt)
    if (T.phase === 'run') {
      const cell = clamp(Math.floor((x - Ms.s0) / MCELL), 0, Ms.n - 1), kmh = T.v * 3.6;
      if (Ms.measure) { Ms.measT += dt; const b = bandOf(Ms.veh); if (kmh >= b[0] && kmh <= b[1] + 1) Ms.inBandT += dt; else Ms.outBandT += dt; }
      for (const k of Ms.keys) { const q = measureQ(T, k); if (q > Ms.cov[k][cell]) Ms.cov[k][cell] = q; }
      while (x - Ms.lastRecS >= 5) { Ms.lastRecS += 5; for (const k of Ms.keys) { const q = measureQ(T, k); const a = Ms.rec[k]; a.push({ s: Ms.lastRecS, v: q > 0.3 ? missionValue(Ms, k, Ms.lastRecS) : null }); if (a.length > 800) a.splice(0, a.length - 800); } }
      for (const d of Ms.defects) { if (d.passed || x < d.s) continue; d.passed = true; if (measureQ(T, d.sensor) >= 0.4) { d.seen = true; d.seenT = W.t; Ms.flash = { t: W.t, text: `${SENSORS[d.sensor].name}: ${d.label} ${d.val} ${SENSORS[d.sensor].unit}`, sev: d.sev }; } else d.missed = true; }
    }
    // không xung đột với chuyến khách đầu ngày: tới từng ga phía trước phải trước giờ chuyến khách đầu tiên qua ga đó trừ 10 phút
    const j = T.M.findIndex(m => m.s > x - 1); if (j >= 0) { const m = T.M[j], i = m.i, tAbs = W.trip.t0 + W.t + (m.s - x) / Math.max(T.v, 40); let fa = Ms.win.first[i]; if (fa !== undefined) { while (fa <= Ms.t0) fa += 86400; const margin = fa - MBUF - tAbs; Ms.minMargin = Math.min(Ms.minMargin, margin); Ms.nextFirst = { i, name: m.name, margin };
      const wr = Ms.warned; if (margin < 1800 && !wr.w30) { wr.w30 = 1; W.say('warn', _t('Chuyến khách đầu ngày qua {0} sau ~{1} phút: lên kế hoạch rời đoạn này.', m.name, Math.round(margin / 60))); }
      if (margin < 600 && !wr.w10) { wr.w10 = 1; W.say('bad', _t('Chuyến khách đầu ngày sắp tới {0} (còn ~{1} phút): phải kết thúc đo và về ga!', m.name, Math.round(margin / 60))); }
      if (margin < 0 && !Ms.conflict) { Ms.conflict = true; W.say('bad', _t('XUNG ĐỘT LỊCH TÀU KHÁCH tại {0}: bạn chiếm đường quá giờ cho phép (−30 điểm).', m.name)); } } }
  }
  function toggleMeasure(T) { const Ms = T.W.mission; return !!(Ms && Ms.measure); }      // đo tự chạy (missionStep); giữ hàm cho tương thích
  function markDefect(T) {
    const W = T.W, Ms = W.mission; if (!Ms || T.phase !== 'run') return false; Ms.marks++;
    const d = Ms.defects.find(q => q.seen && !q.marked && T.x - q.s >= 0 && T.x - q.s <= 600);
    if (d) { d.marked = true; W.say('stop', _t('Đã đánh dấu: {0} · {1} ({2} {3}) tại km {4}.', SENSORS[d.sensor].name, d.label, d.val, SENSORS[d.sensor].unit, kmOfS(d.s, W.dir, W.line.kmEnd).toFixed(1))); return true; }
    Ms.falseMarks++; W.say('warn', _t('Đánh dấu nhưng không có tín hiệu lỗi trong 600 m vừa qua (đánh dấu sai).')); return false;
  }
  function missionScore(T, W) {
    const Ms = W.mission, keys = Ms.keys, out = [];
    let covSum = 0; const found = Ms.defects.filter(d => d.marked).length, tot = Ms.defects.length;
    for (const k of keys) { const a = Ms.cov[k], c = a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), ds = Ms.defects.filter(d => d.sensor === k), fd = ds.filter(d => d.marked).length; covSum += c;
      out.push([SENSORS[k].name, _t('phủ {0}% · tìm {1}/{2} lỗi', Math.round(c * 100), fd, ds.length), Math.round(c * 100), ds.length ? Math.round(fd / ds.length * 100) : 100]); }
    const covScore = covSum / keys.length * 100, findScore = tot ? found / tot * 100 : 100, comfort = Math.max(0, 100 - T.comfort * W.diff.comfortK);
    const confPen = Ms.conflict ? 30 : 0, falsePen = Math.min(20, Ms.falseMarks * 3), atcPen = Math.min(25, T.atcCount * 5), warnPen = Math.min(25, Math.round((T.warnBad || 0) / 2)), bandPen = Ms.measT > 60 ? Math.min(20, Math.round(Ms.outBandT / Ms.measT * 30)) : 0, unfinished = T.finished && !T.failed ? 0 : 15;
    const final = Math.max(0, Math.min(100, Math.round(covScore * 0.4 + findScore * 0.4 + comfort * 0.2 - confPen - falsePen - atcPen - warnPen - bandPen - unfinished)));
    return { mission: true, leg: Ms.leg, count: Ms.count, legKm: Math.abs(Ms.s1 - Ms.s0) / 1000, out, covScore: Math.round(covScore), findScore: Math.round(findScore), found, tot, comfort: Math.round(comfort), confPen, falsePen, atcPen, warnPen, bandPen, minMargin: Ms.minMargin, marks: Ms.marks, falseMarks: Ms.falseMarks, earlyPen: 0, ackPen: 0, hornPen: 0, wiperPen: 0, lampPen: 0, atcOffPen: 0, anxPen: 0, firePen: 0, deadPen: 0, xingPen: 0, netBonus: 0, final, kwh: Math.round(T.kwh), regen: Math.round(T.regen), btMax: T.btMax || 0 };
  }
  // ga cuối tuyến (đầu hoặc cuối hành trình là ga đầu/cuối của tuyến): mỗi chuyến chọn ngẫu nhiên (theo seed, không đụng dòng ngẫu nhiên của thế giới) MỘT trong mọi đường có sân ga.
  // Chọn đường thuộc nhóm đường chính ngược chiều (nhóm u) thì tàu phải qua ghi chữ X để sang đường chính của ta [I, sơ đồ HaisenNet]; ga giữa tuyến: giữ cách chọn cũ.
  function termPicks(W, L, M, seed) {
    const Ly = root.Layout; if (!Ly) return; const r = rng(seed * 977 + 13); W.termPick = {};
    for (const m of [M[0], M[M.length - 1]]) { if (!m || m.i === undefined) continue; if (m.i !== 0 && m.i !== L.stations.length - 1) continue; if (L.meta.curveA && m.i !== 0) continue; const st = L.stations[m.i];      // tuyến mini (Yamagata, Akita): ga cuối phía nhánh (Shinjo, Akita) là đường đơn, không chọn đường và không qua ghi chữ X; chỉ Tokyo mới có if (!st || !st.lay || st.side) continue;
      const pt = Ly.station(st.lay, W.dir, 0).platTracks; if (pt.length < 2) continue; W.termPick[m.i] = pt[Math.floor(r() * pt.length)].i; }
  }
  // Omiya, tuyến jts/hok: tàu đỗ ở đường rìa (T1/T6); nếu tàu CÙNG TUYẾN khác của danh mục đang đỗ ở Omiya trong khoảng giờ ta dừng (±90 s) thì đường rìa đang bận: ta dùng đường nối (T3/T4, chỉ số token 3) rồi qua ghi chéo đơn sang đường rìa (hoặc ngược lại khi lên).
  function omiPicks(W, L, M, trip) {
    const Ly = root.Layout; if (!Ly || !Ly.OMI) return;
    for (const m of M) { const st = L.stations[m.i]; if (!st || st.lay !== Ly.OMI || st.side !== 1 || !m.stop) continue;
      const a0 = m.arr != null ? m.arr : m.dep, d0 = m.dep != null ? m.dep : m.arr; if (a0 == null) continue; const A = trip.t0 + a0, D = trip.t0 + d0;
      let busy = false; for (const rec of W.catalog) { if (rec === trip.rec) continue; const e = trainSeq(rec).find(x => x.i === m.i && x.stop); if (!e) continue; const ea = e.arr != null ? e.arr : e.dep, ed = e.dep != null ? e.dep : e.arr; if (ea != null && ea - 90 < D && ed + 90 > A) { busy = true; break; } }
      if (busy) { W.termPick = W.termPick || {}; W.termPick[m.i] = 3; } }
  }
  function createWorld(lineId, trip, opts) {
    opts = opts || {};
    const rnd = rng(opts.seed || 1), W = baseWorld(lineId, trip.dir, opts.diff, opts.seed, opts.weather), L = W.line;
    W.real = opts.real || null; W.trip = trip; W.catalog = catalogOf(L, trip.dir);
    const M = fillPlan(trip.M.map(m => Object.assign({}, m)));
    termPicks(W, L, M, opts.seed || 1); omiPicks(W, L, M, trip);
    W.load = opts.load != null ? opts.load : 0.45 + W.rnd() * 0.55;
    W.player = newTrain(M, W, { veh: trip.rec.v, label: trip.label, load: W.load, cp: trip.rec.cp });
    W.passers = passers(L, W.catalog, { ...trip, M });      // nhiệm vụ kiểm tra cũng có tàu ngược chiều (xuất phát sớm hơn chuyến khách cuối)
    if (trip.mission) { opts.events = false; W.mission = initMission(W, trip, opts.seed || 1); }
    { const P = W.player; if (P.cp && !P.cp.done && P.cp.kind === 'join') { const j = M.findIndex(m => m.i === P.cp.i), pv = VEH['E5'];      // đoàn Tohoku chờ sẵn ở ga: ta dừng cách đuôi nó 2,5 m
        if (j >= 0) { M[j].sOrig = M[j].s; M[j].s -= pv.len + COUPLE_GAP; if (!joinState(W, P)) W.parked.push({ key: 'E5', front: M[j].sOrig, kind: 'wait', i: P.cp.i }); } } }
    { const P = W.player; if (P.cp && P.cp.done && P.cp.kind === 'split' && M[0].i === P.cp.i) W.parked.push({ key: 'E5', front: M[0].s - P.veh.len - COUPLE_GAP, kind: 'left' }); }      // xuất phát đúng ga tách: phần Tohoku còn đứng ở sân ga phía sau
    if (!trip.mission) planCouple(W, L, trip, W.player);
    if (opts.stabled !== false) W.dwOn = true;      // tàu thật đang đỗ ở ga (refreshDwellers)
    let leadRec = opts.lead === false ? null : pickLead(L, W.catalog, trip), fgn = opts.lead === false ? null : pickForeign(L, trip);
    if (fgn && leadRec && timeAt(L, trip.rec, trip.M[0].i) - timeAt(L, leadRec, trip.M[0].i) <= fgn.gap) fgn = null;       // chọn tàu đi trước sát hơn (cùng tuyến hay tuyến cha)
    if (fgn) leadRec = fgn.rec; else if (leadRec) leadRec = withMini(L, leadRec, trip.dir, opts.seed || 1);
    if (leadRec) {
      const seq = trainSeq(leadRec);
      const LM = fgn ? foreignLeadM(L, trip, fgn) : fillPlan(seq.map(e => ({ name: _s(L.stations[e.i]), rom: L.stations[e.i].en, jp: L.stations[e.i].jp, i: e.i, s: sOfKm(L.stations[e.i].km, trip.dir, L.kmEnd), stop: e.stop, arr: e.arr != null ? e.arr - trip.t0 : null, dep: e.dep != null ? e.dep - trip.t0 : null })));
      LM[0].arr = null; LM[LM.length - 1].dep = null; W.leadLabel = fgn ? _tl(leadRec.t, leadRec.n) : labelAt(trip.rec.d === leadRec.d ? leadRec : leadRec, L.stations[trip.M[0].i].km); W.leadRef = { t: leadRec.t, n: leadRec.n, d: leadRec.d };
      if (opts.events !== false && L.single && L.single.length) {      // tàu chạy trước cũng dừng tránh tàu ngược chiều trên đường đơn
        const rr = rng((opts.seed || 1) * 977 + 3), inS = km => L.single.some(([a, b]) => km > a && km < b), cpI = leadRec.cp ? leadRec.cp[0] : -1;
        const cand = LM.map((m, k) => k).filter(k => k > 0 && k < LM.length - 1 && !LM[k].stop && LM[k].pt != null && LM[k].i !== cpI && inS(L.stations[LM[k].i].km));
        for (let q = 0, n = Math.min(cand.length, 1 + Math.floor(rr() * 2)); q < n; q++) { const j = cand.splice(Math.floor(rr() * cand.length), 1)[0], dw = 70 + Math.floor(rr() * 5) * 25; LM[j].stop = true; LM[j].arr = LM[j].pt; LM[j].dep = LM[j].pt + dw; }
        fillPlan(LM);
      }
      W.lead = newTrain(LM, W, { lead: true, veh: leadRec.v, label: W.leadLabel, load: 0.6, cp: fgn ? null : leadRec.cp });
      W.leadStartT = LM[0].dep != null ? LM[0].dep : -600;
      if (fgn) {
        W.lead.fj = fgn.sh.q; W.leadForeign = fgn.sh.j.line;
        if (LM[0].fly) { const Ld = W.lead, j1 = LM.findIndex((m, q) => q > 0 && m.stop), ds = j1 < 0 ? 1e9 : LM[j1].s - LM[0].s;      // xuất hiện đang chạy trên đường chính, trước ngã rẽ
          Ld.started = true; Ld.phase = 'run'; Ld.door = 'closed'; Ld.x = LM[0].s; Ld.v = Math.min(limitKm(L, kmOfS(Ld.x, trip.dir, L.kmEnd)) / 3.6, Ld.veh.vmax, Math.sqrt(2 * G.aATC * 0.7 * Math.max(ds - 300, 0))); }
      }
    }
    if (opts.events === false) { W.weatherKind = 'clear'; W.opposing = []; if (trip.mission) W.oppCat = buildOppCat(W, trip); } else {      // nhiệm vụ kiểm tra: có tàu ngược chiều và vật cản (mọi đoàn đi trước trong danh mục toàn quốc, không chỉ một tàu dẫn đầu) nhưng không có sự kiện ngẫu nhiên
 if (!trip.mission) W.oppCat = buildOppCat(W, trip); genEvents(W, M, rnd); if (!trip.mission && root.NatCat) root.NatCat.init(W); }
    W.t = W.lead ? W.leadStartT - 5 : 0;
    prerun(W);
    if (W.mission) { const P = W.player; P.door = 'closed'; P.started = true; W.running = true; }      // tàu kiểm tra: không có hành khách nên không cần mở/đóng cửa, kéo cần là chạy
    swSync(W); return W;
  }
  // tàu chạy trước: cảnh báo trên điện đàm khi nó đứng trên đường chính, và VA CHẠM (mũi tàu ta chạm đuôi nó) là kết thúc chuyến; điều kiện loại trừ giống ATC (đã rẽ đường tránh, cùng sân ga)
  // ---- Vào buồng lái tàu khác (chế độ tự do): dựng thế giới riêng cho đoàn trong danh mục, đặt đúng vị trí/tốc độ/trạng thái ga lúc bấm, rồi để tự lái chạy tiếp
  // st = { km, kmh, dwellI }: km vị trí trên tuyến (km của tuyến lineId); dwellI = chỉ số ga nếu đang đỗ ở ga dừng. Trả về world (W.player là đoàn đó) hoặc null (đã tới ga cuối / không dựng được).
  function spawnAt(lineId, rec, tAbs, st, opts) {
    opts = opts || {};
    const L = lineOf(lineId), seq = trainSeq(rec), stops = seq.filter(e => e.stop), sg = rec.d === 'down' ? 1 : -1;
    if (stops.length < 2) return null;
    let a = st.dwellI !== undefined ? stops.findIndex(e => e.i === st.dwellI) : -1;
    if (a < 0) { a = 0; for (let q = 0; q < stops.length; q++) if (sg * (L.stations[stops[q].i].km - st.km) <= 0.05) a = q; }
    if (a >= stops.length - 1) return null;      // đã tới ga cuối: không còn gì để lái
    const trip = makeTrip(lineId, rec, stops[a].i, stops[stops.length - 1].i); if (!trip) return null;
    const W = createWorld(lineId, trip, { diff: opts.diff || 'easy', seed: opts.seed || 1, weather: opts.weather, real: opts.real, lead: false, events: !opts.ghost });
    W.events = [];      // không có sự cố ngẫu nhiên riêng cho đoàn này (môi trường: đường ngang, thời tiết, vùng chậm... vẫn có)
    const T = W.player, M = T.M; W.t = tAbs - trip.t0; T.started = true; W.running = true; T.foreign = true; if (INSPECT[rec.v]) { T.load = 0; T.noPax = true; }      // tàu kiểm tra (Doctor Yellow, East i): vào buồng lái như tàu thường nhưng không có hành khách
    { const pr = W.lineId === 'toh' && !rec.cp && T.veh.key === 'E5' ? miniPairOf(rec) : null;      // đoàn Tohoku đang ghép với mini (Hayabusa + Komachi, Yamabiko + Tsubasa): đoạn ghép thì vào buồng lái là cả đoàn ghép (nhãn hai tên, 2D và bản đồ nhỏ đúng), không dựng lại cảnh ghép ở ga xuất phát
      if (pr) { const down = rec.d === 'down', sSp = sOfKm(W.line.stations[pr.split].km, rec.d, W.line.kmEnd), m0 = M[0], xPos = st.dwellI !== undefined ? geoS(m0) : sOfKm(st.km, rec.d, W.line.kmEnd);
        if (down ? xPos < sSp - 5 : xPos > sSp + 5) { T.veh = VEH[down ? pr.mini + '+E5' : 'E5+' + pr.mini]; if (T.coup && T.coup.kind === 'pjoin0') { T.coup = null; T.gapX = 0; W.parked = W.parked.filter(p => !(p.kind === 'wait' && p.own)); if (m0.sOrig !== undefined) m0.s = m0.sOrig; } } } }
    if (st.dwellI !== undefined) { T.phase = 'dwell'; T.k = 0; T.x = M[0].s; T.v = 0; T.door = T.noPax ? 'closed' : 'open'; T.dwellT = 20; T.openT = 20; T.minOpen = 20; T.arrT = W.t; }
    else { const j = nextTarget(T), x0 = M[0].s, x1 = M[j].s; T.phase = 'run'; T.k = 0; T.x = clamp(sOfKm(st.km, rec.d, L.kmEnd), Math.min(x0, x1), Math.max(x0, x1)); T.door = 'closed'; T.bk = 0; T.v = Math.max(0, Math.min((st.kmh || 0) / 3.6, allowedSpeed(T) - 2 / 3.6)); }      // bắt đầu trong giới hạn ATC của vị trí đó (không xuất hiện đang vượt tốc độ rồi phanh gấp)
    if (opts.ghost) { W.ghost = true; T.ghost = true; T.foreign = false; T.bk = 0; T.noPax = true; T.load = 0; T.door = 'closed'; T.dwellT = 0; T.started = true; if (W.player.phase === 'run') T.v = 0; T.atcOn = false; T.atcMode = 0; T.atc = false; T.needConfirm = false;      // không bật ATC (không phanh tự động, không cảnh báo cắt ATC)
      for (let j = 1; j < M.length - 1; j++) M[j].stop = false; fillPlan(M); }      // tàu ma không dừng ga theo lịch (chạy thông qua mọi ga giữa đường, chỉ còn ga cuối chuyến mẫu); không giờ biểu đồ, không báo dừng ga, không PA/melody      // chế độ nhà phát triển: TÀU MA, đứng yên (tốc độ 0) tại điểm chọn; không có sự cố ngẫu nhiên; các tàu khác, ga và ATC của chúng không thấy tàu này (xem NatCat.step, updateObstacle, dwellersAt, departBlock); tàu này cũng không bị tàu khác chặn
    swSync(W); return W;
  }
  // sự kiện ngẫu nhiên của danh mục khi xảy ra với tàu đang được ta ngồi buồng lái (NatCat.bindEvents): tạo đúng hiện tượng như chuyến của ta (thông báo, vùng chạy chậm, giữ tàu, hộp thoại...) để tự lái xử lý (autoExtras: còi, nhắc lệnh, hộp thoại; autoDepart: đóng cửa).
  // trả về true nếu đã xảy ra, false nếu chưa đúng lúc (ga dừng / đang chạy) thì thử lại sau 5 s
  function fgnEvent(W, kind, dur) {
    const T = W.player, M = T.M, last = M.length - 1, sgn = M[last].s >= M[0].s ? 1 : -1; if (T.phase === 'end' || T.finished) return true;
    const atStop = ['hold', 'addstop', 'sick', 'doorfault', 'overtake', 'planned', 'fault', 'skip'].includes(kind); if (atStop ? !(T.phase === 'dwell' && T.k < last) : T.phase !== 'run') return false;
    const nm = M[T.k].name;
    if (kind === 'hold' || kind === 'addstop' || kind === 'planned') { const rel = W.t + dur; T.holds[T.k] = Math.max(T.holds[T.k] || 0, rel); W.say('warn', _t('Điều độ: giữ tàu tại {0} thêm {1} s (chờ tàu nhanh vượt / nối chuyến). Không khởi hành trước {2}. Nhấn Y để nhắc lại lệnh.', nm, dur, fmtT(rel)), { ack: true }); }
    else if (kind === 'sick') { const rel = W.t + dur; T.holds[T.k] = Math.max(T.holds[T.k] || 0, rel); W.say('warn', _t('Trưởng tàu: hành khách bệnh đột ngột. Điều độ giữ tàu tại {0} thêm {1} s để đưa cấp cứu. Không khởi hành trước {2}. Nhấn Y để nhắc lại lệnh.', nm, dur, fmtT(rel)), { ack: true }); }
    else if (kind === 'doorfault') { const car = 1 + Math.floor(W.rnd() * Math.max(1, T.veh.cars)); W.faults.push({ car, kind: 'door', text: _t('Toa {0}: cửa lỗi (không đóng hoàn toàn)', car), level: 'warn', t: W.t }); T.doorFaultOnce = true; W.say('warn', _t('TIMS: toa {0} báo lỗi cửa. Lần đóng cửa tới có thể phải mở lại.', car)); }
    else if (kind === 'overtake') inject(W, 'overtake');
    else if (kind === 'fault') { const car = 1 + Math.floor(W.rnd() * Math.max(1, T.veh.cars)); W.faults.push({ car, kind: 'hotbox', text: _t('Toa {0}: nhiệt độ ổ trục cao', car), level: 'bad', t: W.t }); W.zones.push({ s0: -1e9, s1: 1e9, v: 230 / 3.6, tA: W.t, tB: 1e9, kind: 'fault', label: _t('nhiệt độ ổ trục cao') }); W.say('bad', _t('CẢNH BÁO TIMS: toa {0} nhiệt độ bệ ổ trục cao. Hạn chế ≤ 230 km/h tới hết chuyến (tài liệu 06 §5.4). Nhấn Y để nhắc lại lệnh.', car), { ack: true }); }
    else if (kind === 'skip') { const j = nextTarget(T); if (j >= last || !M[j].stop) return true; M[j].stop = false; T.orderAt = W.t; fillPlan(M); W._lastSkip = M[j].i; W.say('warn', _t('Điều độ: THÔNG QUA ga {0} (không dừng). Chạy tiếp tới {1}. Nhấn Y để nhắc lại lệnh.', M[j].name, M[nextTarget(T)].name), { ack: true }); }
    else if (kind === 'workers' || kind === 'wire' || kind === 'fire') inject(W, kind);
    else if (kind === 'xingcar') { const cand = W.xings.filter(g => !g.hit && g.s > T.x + 3500 && (g.s - M[last].s) * sgn < 0 && Math.abs(g.s - T.x) < 25000); if (cand.length) W.armedX = { xg: cand[0], s: cand[0].s }; }
    else if (kind === 'slow') { const s1 = T.x + sgn * 20000; W.zones.push({ s0: Math.min(T.x, s1), s1: Math.max(T.x, s1), v: 170 / 3.6, tA: W.t, tB: W.t + dur, kind: 'order', label: _t('chạy chậm theo lệnh') }); W.say('warn', _t('Điều độ: kiểm tra nền đường/thi công, chạy chậm ≤ 170 km/h trên một đoạn phía trước (xem bản đồ). Nhấn Y để nhắc lại lệnh.'), { ack: true }); }
    return true;
  }
  function leadWatch(W, T) {
    const L = W.lead; if (!L || !W.running || !T.started || T.finished || T.phase === 'end' || T.phase === 'dwell') return;
    if (L.phase === 'end' || leadDiverged(W, L) || (L.phase === 'dwell' && L.atMark && sharesPlatformLane(W, L) && !stationFull(W, L)) || offMain(L)) return;
    const gap = L.x - L.veh.len - T.x;
    { const ls = L.M[L.k], ts = T.M[T.k]; if (gap <= 0 && ls && ts && ls.i === ts.i && Math.abs(T.x - ts.s) < 400 && Math.abs(L.x - ts.s) < 600 && sharesPlatformLane(W, L) && !stationFull(W, L)) return; }      // tàu đi trước vừa rời đúng ga đa đường mà ta đang đứng: hai tàu ở hai đường sân ga song song, đuôi nó chưa qua mũi tàu ta thì chưa thể va chạm (soak: Omiya, Tanigawa 471 sau Hayabusa 3)
    const still = L.v < 2 && L.phase === 'run'; W.leadWarn = W.leadWarn || { a: false, b: false, c: 0 };
    if (!still) { W.leadWarn.a = W.leadWarn.b = false; }
    if (L.x > T.x) {
      if (still && gap < 3500 && !W.leadWarn.a) { W.leadWarn.a = true; W.say('warn', _t('Tàu phía trước ({0}) đang ĐỨNG trên đường chính, cách {1} m. Giảm tốc, chuẩn bị dừng.', W.leadLabel || _t('tàu khác'), Math.round(gap))); }
      if (still && gap < 900 && !W.leadWarn.b) { W.leadWarn.b = true; W.say('bad', _t('Tàu phía trước đứng cách {0} m! Phanh ngay.', Math.round(gap))); }
      if (T.atcOn === false && gap < 1500 && T.v > 15 && W.t - W.leadWarn.c > 8) { W.leadWarn.c = W.t; W.say('bad', _t('ATC đang CẮT, tàu phía trước cách {0} m: không còn ai phanh thay bạn.', Math.round(gap))); }
    }
    if (gap <= 0 && L.x > T.x - 1) { T.collision = true; T.failed = true; T.finished = true; T.phase = 'end'; T.cut = true; T.log.push(['FAIL', W.t, _t('Va chạm tàu phía trước')]); W.say('bad', _t('VA CHẠM với tàu phía trước ({0}) ở {1} km/h. Chuyến kết thúc.', W.leadLabel || _t('tàu khác'), Math.round(T.v * 3.6))); W.shakeAt = W.t; W.shakeAmp = 9; }
  }
  function advanceLead(W, dt) {
    const L = W.lead; if (!L) return;
    if (W.leadHoldUntil && W.t < W.leadHoldUntil) L.cut = true; else if (L.cut && !W.eqkActive) L.cut = false;
    autoDepart(L); const c = autopilot(L); step(L, dt, c === undefined ? {} : { cmd: c });
  }
  function prerun(W) { const dt = 0.1, saved = W.events; W.events = []; while (W.t < 0) { W.t += dt; advanceLead(W, dt); } W.t = 0; W.running = false; W.events = saved; }
  function ackOldest(W) {
    const m = (W.pending || []).find(p => !p.done); if (!m) return false; m.done = true; W.ackCount = (W.ackCount || 0) + 1;
    if (W.t - m.t > 60 && !m.timeout) { W.ackPen += 2; W.say('warn', _t('Nhắc lại lệnh chậm (> 60 s): −2 điểm.')); }
    else W.say('stop', _t('Đã nhắc lại lệnh với điều độ: "') + m.text.slice(0, 48) + (m.text.length > 48 ? '…' : '') + '"');
    return true;
  }
  // ---- Omagari (switchback): khung ĐẾN ('A', tàu chạy về chắn cuối) → đóng cửa → khung ĐI ('B', quay 180°, chắn cuối nằm sau lưng). Trạng thái ở W.sw; mã chọn đường ở W.termPick[i] = 10·(đã đổi đầu) + làn (xem Layout.omPkCode)
  function swIdx(W) { if (W._swI === undefined) { const Ly = root.Layout; W._swI = Ly ? W.line.stations.findIndex(x => x.lay === Ly.OMA) : -1; } return W._swI; }
  function swSync(W) {
    if (W.sw === null) return; const Ly = root.Layout, T = W.player;
    if (W.sw === undefined) {
      const i = swIdx(W); if (i < 0) { W.sw = null; return; } const k = T.M.findIndex(m => m.i === i); if (k < 0) { W.sw = null; return; }
      const sM = geoS(T.M[k]), lane = hash01(k * 31 + 7, W.seed || 1) < 0.5 ? 0 : 1, ph = T.k < k ? 'A' : T.k > k ? 'B' : (T.phase === 'dwell' ? (k === 0 ? 'B' : 'A') : (T.x < sM - 1 ? 'A' : 'B'));
      W.sw = { i, k, sM, lane, ph, ub: T.veh.len + 12 }; if (!W.termPick) W.termPick = {};
    }
    const w = W.sw; if (w.pend && w.ph === 'A' && T.phase === 'dwell' && T.door === 'closed') swFlip(T); else if (w.pend && (T.phase !== 'dwell' || T.door !== 'closed')) w.pend = false;
    if (W.mission && w.ph === 'A' && T.phase === 'dwell' && T.v < 0.05 && W.t - T.arrT >= 8) swFlip(T);      // tàu kiểm tra không mở/đóng cửa: đổi đầu vài giây sau khi đỗ
    if (!W.termPick) W.termPick = {}; const code = Ly.omPkCode(w.ph, w.lane); if (W.termPick[w.i] !== code) { W.termPick[w.i] = code; if (W.dwInfo) W.dwInfo = {}; if (W._crossSt) W._crossSt = {}; }
  }
  function swWait(W, T) {      // lý do chưa được rời Omagari (tàu ngược chiều chưa vào ga) hoặc null
    if (T !== W.player || !W.sw || T.isLead || T.ghost || !T.M[T.k] || T.M[T.k].i !== W.sw.i || !root.NatCat || !root.NatCat.omMeeting) return null;
    const mt = root.NatCat.omMeeting(W, T), md = T.M[T.k].dep != null ? T.M[T.k].dep : 0, bl = !!(mt && !mt.arrived && W.t < md + 600); if (bl) T.swWaited = true; return bl ? _t('Omagari: chờ {0} (ngược chiều) vào ga rồi mới được rời ga ({1} s)', mt.label, Math.max(1, Math.ceil(mt.eta))) : null;
  }
  function swFlip(T) {      // đóng cửa xong ở Omagari (khung ĐẾN): đổi đầu tàu, góc nhìn chuyển sang đuôi cũ; nếu tàu ngược chiều chưa vào ga thì chờ (tàu kia còn đang chạy vào ga theo khung ĐẾN)
    const W = T.W, w = W.sw; if (!w || w.ph !== 'A' || T !== W.player || T.phase !== 'dwell' || !T.M[T.k] || T.M[T.k].i !== w.i) return false;
    if (swWait(W, T)) { w.pend = true; return false; } w.pend = false;
    w.ph = 'B'; w.ub = T.veh.len + 12; w.flipT = W.t; swSync(W); W.say('info', _t('Đổi đầu tàu tại Omagari: góc nhìn chuyển sang đuôi tàu (đầu tàu mới), chắn cuối nằm sau lưng.')); return true;
  }
  function tick(W, dt, input, auto) {
    const T = W.player; if (W.sw !== null) swSync(W);
    if (auto) { autoDepart(T); autoExtras(T); }
    if (W.running) {
      W.t += dt; dmStep(W, T, dt, auto); fire(W); advanceLead(W, dt);
      for (const m of W.pending) if (!m.done && !m.timeout && W.t - m.t > 120) { m.timeout = true; W.ackPen += 4; W.say('bad', _t('Điều độ: KHÔNG nhận được nhắc lại lệnh! (−4 điểm). Hãy nhấn Y để nhắc lại.')); }
      if (W.decision && W.t - W.decision.t0 > W.decision.timeout) { W.say('warn', _t('Hết thời gian trả lời: coi như từ chối.')); answerDecision(W, 'b'); }
      if (W.armedFire && T.x >= W.armedFire.s) { const af = W.armedFire; W.armedFire = null; af.fn(W); }
    }
    if (W.running && T.k === 0 && T.phase === 'dwell' && T.started && !T.isLead && departBlock(T, true)) W.depOff = (W.depOff || 0) + dt;      // đang bị giữ ở ga xuất phát: sự kiện ngẫu nhiên chưa tính giờ
    moveParked(W, dt);
    if (W.parked.length) W.parked = W.parked.filter(p => !(p.kind === 'left' && Math.abs(T.x - p.front) > 6000) && !(p.mv && (p.front - T.x > 9000 || p.front - T.x < -1500)));      // tàu nhánh đã tách: bỏ khi cách xa phía trước, hoặc khi ta đã vượt qua nó (trước đây còn chặn khởi hành ở ga kế tiếp tới khi nó chạy vượt lại, mất ~20 phút)
    W.rainHere = W.zones.some(z => z.kind === 'rain' && !z.hold && W.t >= z.tA && W.t <= z.tB && T.x >= z.s0 && T.x < z.s1);
    if (auto) {
      { const zf = W.zones.find(z => z.kind === 'atcfault' && W.t >= z.tA && W.t <= z.tB && T.x >= z.s0 - 900 && T.x <= z.s1 + 100), want = zf ? 1 : 3; if (T.atcMode !== want && !T.ghost) atcApply(T, want); }      // tự lái: vào vùng ATC mất mã thì chuyển CHẠY CHẬM (30 km/h), ra khỏi vùng thì BẬT lại
      const c = autopilot(T);
      if (c !== undefined && c < -1.05 && !T.ebLatch && !T.isLead) goEB(T);      // tự lái chỉ vào EB khi gặp sự kiện khẩn cấp (không dừng kịp trước chướng ngại)
      if (T.cs && c !== undefined && c < -0.02) cancelCS(T, _t('phanh'));      // tự lái áp phanh thì tắt tốc độ đều để tàu giảm tốc (nếu không tốc độ đều đè lệnh phanh)
      if (c !== undefined && !T.ebLatch) { T.pwCut = false; if (c >= 0) { T.pw = Math.round(c * 13); T.bk = 0; } else { T.pw = 0; const raw = -c * 7, cur = T.bk; let nb = Math.min(7, Math.round(raw));
        if (nb >= 1 && nb < 8 && cur >= 1 && cur < 8 && Math.abs(raw - cur) < 0.8) nb = cur;      // trễ: nấc phanh hiển thị chỉ đổi khi lực lệch hẳn khỏi nấc hiện tại (không nhấp nháy khi lực nằm sát ranh giới hai nấc)
        T.bk = nb >= 1 ? nb : (c < -0.001 && T._apBrk ? 1 : 0); } }      // lực phanh rất nhỏ (< nấc B1) hiện là N      // lực phanh rất nhỏ (< nấc B1) hiện là N, không nhấp nháy B1 ↔ N
      step(T, dt, c === undefined ? {} : { cmd: c });
    } else { autoHorn(T); captainDoor(T, dt); step(T, dt, input || {}); }
    if (W.mission) missionStep(W, T, dt);
    if (!T.isLead) leadWatch(W, T);
    if (W.eqkActive && W.t >= W.eqkRelease) {
      W.eqkActive = false;
      for (const X of allTrains(W)) { X.cut = false; if (X === T) W.zones.push({ s0: X.x - 2000, s1: X.x + 12000, v: (W.recoverV || 70) / 3.6, tA: W.t, tB: W.t + 1500, kind: 'eqk', label: _t('chạy kiểm tra sau sự cố') }); }
      W.say('info', W.recoverText || _t('Điều độ: kiểm tra xong. Được chạy lại, tốc độ ≤ 70 km/h trong 12 km đầu.')); W.recoverText = null; W.recoverV = null;
    }
    if (W.fireActive && W.t > W.fireEnd) W.fireActive = false;
  }
  // sự kiện ngẫu nhiên tính theo thời gian chạy thật của tàu (không đếm lúc bị giữ ở ga xuất phát: W.depOff); sự kiện abs (thời tiết thật, thiên tai tại ga đầu, động đất thật) theo đồng hồ chuyến
  function fire(W) { const off = W.depOff || 0; for (const e of W.events) if (!e.done && (e.abs ? W.t : W.t - off) >= e.at) { e.done = true; e.fire(W); } }
  const fmtT = s => { s = Math.round(s); const m = Math.floor(s / 60), r = ((s % 60) + 60) % 60; return m + ':' + String(r).padStart(2, '0'); };

  // ---- Sự kiện ----------------------------------------------------------------
  function startHold(W, sEnd, dur, why, sMin) {
    const rel = W.t + dur; W.lastHold = { t: W.t, why: why || _t('khác'), dur, seq: ((W.lastHold && W.lastHold.seq) || 0) + 1 };
    for (const T of allTrains(W)) {
      if (!T || T.phase === 'end' || T.x >= sEnd || (sMin != null && T.x < sMin)) continue;      // sMin: chỉ giữ tàu đã sát hoặc đang trong vùng; tàu còn xa sẽ tự chờ ở ga trước vùng (gateZone)
      T.holdAt = W.t; let jj = -1; const brk = T.v * T.v / (2 * 0.6) + 300;
      for (let j = T.k + (T.phase === 'dwell' ? 0 : 1); j < T.M.length; j++) { if (T.M[j].s - T.x > brk || (T.phase === 'dwell' && j === T.k)) { jj = j; break; } }
      if (jj < 0) jj = T.M.length - 1;
      if (jj === T.k && T.phase === 'dwell') { T.holds[jj] = Math.max(T.holds[jj] || 0, rel); continue; }
      if (!T.M[jj].stop) T.forced = jj;
      if (T.forced === jj && stationDiverts(W.line, T.M[jj].i, W.dir, W)) {       // (ga không có lịch dừng) còn kịp giảm tốc xuống tốc độ qua ghi và rẽ vào đường sân ga không?
        const need = G.turnoutIn + Math.max(0, (T.v * T.v - G.turnoutV * G.turnoutV) / (2 * G.aATC)) + 150;
        if (T.M[jj].s - T.x < need) { T.M[jj].mainStop = true; if (T === W.player) W.say('warn', _t('Dừng khẩn tại {0}: quá gần để rẽ ghi, tàu sẽ dừng ở ĐƯỜNG CHÍNH trước/ngay ga (không có sân ga).', T.M[jj].name)); }
      }
      T.holds[jj] = Math.max(T.holds[jj] || 0, rel);
    }
  }
  // ---- Chế độ thực tế: dựng thời tiết và dư chấn từ snapshot W.real (chụp lúc bắt đầu chuyến; xem realmode.js). Ngưỡng mưa ≥ 50/60 mm/h và gió ≥ 30 m/s lấy như thời tiết ngẫu nhiên; các mức nhẹ hơn (mưa 30 mm/h, gió 20–25 m/s, tuyết) là [I].
  const hav = (a, b, c, d) => { const p = Math.PI / 180, x = (c - a) * p, y = (d - b) * p * Math.cos((a + c) / 2 * p); return 6371 * Math.hypot(x, y); };      // km (xấp xỉ phẳng)
  const hmOf = s => { s = ((Math.floor(s) % 86400) + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0'); };
  function realWeather(W, M, ev, planT) {
    const wx = W.real.wx, t0 = W.trip.t0, lo = Math.min(M[0].s, M[M.length - 1].s) - 3000, hi = Math.max(M[0].s, M[M.length - 1].s) + 3000;
    const P = wx.pts.map(p => ({ p, s: sOfKm(p.km, W.dir, W.line.kmEnd) })).sort((a, b) => a.s - b.s), worst = { rain: 0, snow: 0, gust: 0 }; W.realCells = [];
    for (let j = 0; j < P.length; j++) {
      const a = j ? (P[j - 1].s + P[j].s) / 2 : lo, b = j < P.length - 1 ? (P[j].s + P[j + 1].s) / 2 : hi, s0 = Math.max(lo, a), s1 = Math.min(hi, b); if (s1 <= s0) continue;
      const p = P[j].p, nH = p.rain.length;
      for (let h = 0; h < nH; h++) {
        const tA = (wx.h0 + h) * 3600 - t0, tB = tA + 3600; if (tB < 0 || tA > planT * 1.5 + 1800) continue;
        const rain = p.rain[h] || 0, snow = p.snow[h] || 0, gust = p.gust[h] || 0, zone = (v, kind, label) => W.zones.push({ s0, s1, v, tA, tB, kind, label });
        worst.rain = Math.max(worst.rain, rain); worst.snow = Math.max(worst.snow, snow); worst.gust = Math.max(worst.gust, gust);
        if (rain >= 0.5) zone(rain >= 50 ? 70 / 3.6 : rain >= 30 ? 170 / 3.6 : 1e3, 'rain', rain >= 50 ? _t('mưa ≥ 50 mm/h') : rain >= 30 ? _t('mưa ≥ 30 mm/h') : _t('mưa'));
        if (snow >= 0.2) zone((snow >= 3 ? 110 : snow >= 1 ? 160 : 230) / 3.6, 'snow', _t('tuyết rơi'));
        if (gust >= 20 && gust < 30) zone((gust >= 25 ? 170 : 230) / 3.6, 'wind', gust >= 25 ? _t('gió ≥ 25 m/s') : _t('gió ≥ 20 m/s'));
        if (rain >= 0.5) W.realCells.push({ kind: 'rain', lat: p.lat, lon: p.lon, r: 60, t0: tA, t1: tB });
        if (snow >= 0.2) W.realCells.push({ kind: 'snow', lat: p.lat, lon: p.lon, r: 60, t0: tA, t1: tB });
        if (gust >= 15) W.realCells.push({ kind: 'wind', lat: p.lat, lon: p.lon, r: 60, t0: tA, t1: tB });
        { const rr = Math.max(40, (s1 - s0) / 2000 + 10); if (rain >= 60) W.realCells.push({ kind: 'rain', stop: true, lat: p.lat, lon: p.lon, r: rr, t0: tA, t1: tB }); if (gust >= 30) W.realCells.push({ kind: 'wind', stop: true, lat: p.lat, lon: p.lon, r: rr, t0: tA, t1: tB }); }      // ô giữ tàu cho các tàu theo lịch (natcat.js)
        const hold = (kind, label, msg) => { const dur = Math.max(300, Math.min(1800, tB - Math.max(0, tA))), at = Math.max(0, tA), ss0 = s0, ss1 = s1;
          W.zones.push({ s0: ss0, s1: ss1, v: 0, tA, tB, kind, hold: true, gate: true, label });
          ev(at, w => { const P = w.player; if (P && P.x >= ss0 - 8000 && P.x < ss1) w.say('bad', msg + ' ' + _t('Nhấn Y để nhắc lại lệnh.'), { ack: true }); startHold(w, ss1, dur, kind, ss0 - 8000); }); };
        if (rain >= 60) hold('rain', _t('mưa ≥ 60 mm/h'), _t('Thời tiết thật: mưa {0} mm/h (≥ 60): DỪNG chạy, về ga gần nhất chờ lệnh.', Math.round(rain)));
        if (gust >= 30) hold('wind', _t('gió ≥ 30 m/s'), _t('Thời tiết thật: gió giật {0} m/s (≥ 30): DỪNG chạy, chờ kiểm tra ray.', Math.round(gust)));
      }
    }
    const kind = worst.gust >= 25 && worst.rain >= 10 ? 'typhoon' : worst.snow >= 0.2 ? 'snow' : worst.rain >= 0.5 ? 'rain' : 'clear', fx = v => v.toFixed(1);
    ev(0, w => w.say('info', _t('Chế độ thực tế · {0} (giờ Nhật) · dọc tuyến: mưa tối đa {1} mm/h, gió giật tối đa {2} m/s, tuyết tối đa {3} cm/h.', hmOf(t0), fx(worst.rain), fx(worst.gust), fx(worst.snow))));
    return kind;
  }
  // dư chấn của động đất thật (JMA qua P2PQuake) trong vài giờ qua: chạy kiểm tra chậm ở đoạn gần tâm chấn
  function realQuakes(W, M, ev) {
    const Q = W.real && W.real.eq; if (!Q || !Q.length) return; const t0 = W.trip.t0, lo = Math.min(M[0].s, M[M.length - 1].s) - 3000, hi = Math.max(M[0].s, M[M.length - 1].s) + 3000;
    for (const q of Q) {
      if (q.shindo < 4) continue; let best = null;
      for (const st of W.line.stations) { const s = sOfKm(st.km, W.dir, W.line.kmEnd); if (s < lo || s > hi || !(st.lat > 0)) continue; const d = hav(st.lat, st.lon, q.lat, q.lon); if (!best || d < best.d) best = { d, s }; }
      if (!best || best.d > 120) continue;
      const tq = q.t - t0, dur = q.shindo >= 5.5 ? 10800 : 5400; if (tq + dur < 0) continue;
      W.zones.push({ s0: best.s - 40000, s1: best.s + 40000, v: (q.shindo >= 5 ? 70 : 110) / 3.6, tA: tq, tB: tq + dur, kind: 'eqk', label: _t('kiểm tra sau động đất') });
      ev(0, w => w.say('warn', _t('Động đất thật lúc {0}: {1} (M{2}, 震度 {3}). Chạy kiểm tra chậm ở đoạn gần tâm chấn.', hmOf(q.t), q.name || '?', q.mag.toFixed(1), q.shindo)));
    }
  }
  // Động đất thật xảy ra TRONG lúc chơi (index.html thăm dò P2PQuake ở chế độ thực tế, rồi gọi qua thao tác 'quake' để được ghi lại và xem lại đúng).
  // q = { lat, lon, mag, depth, shindo, name, t }. Rung đủ mạnh tại tàu (ước lượng 震度 giảm 1 mỗi 60 km, ngưỡng cắt điện 3,5) thì cắt điện sau khi sóng S tới; gần tuyến thì chạy kiểm tra chậm; còn lại chỉ thông báo [I].
  function injectQuake(W, q) {
    const T = W.player; if (!T || !(q.shindo >= 3)) return false;
    const L = W.line, S = L.stations, km = kmOfS(T.x, W.dir, L.kmEnd); let j = 0; while (j < S.length - 2 && S[j + 1].km < km) j++;
    const a = S[j], b = S[Math.min(j + 1, S.length - 1)], f = Math.max(0, Math.min(1, (km - a.km) / ((b.km - a.km) || 1)));
    const dKm = hav(a.lat + (b.lat - a.lat) * f, a.lon + (b.lon - a.lon) * f, q.lat, q.lon), mag = q.mag > 0 ? q.mag : 3 + q.shindo * 0.5, name = q.name || '?';
    if (W.haz) W.haz.quakes.push({ t: W.t, lat: q.lat, lon: q.lon, mag, depth: q.depth >= 0 ? q.depth : 10, real: true });
    if (dKm <= (q.shindo - 3.5) * 60) {
      const delay = Math.min(60, dKm / 4), dur = 480 + (q.shindo >= 5 ? 300 : 0) + Math.round(dKm * 4);
      W.say('bad', _t('Động đất thật vừa xảy ra lúc {0}: {1} (M{2}, 震度 {3}), cách tàu khoảng {4} km. Chuẩn bị chịu rung.', hmOf(q.t), name, mag.toFixed(1), q.shindo, Math.round(dKm)));
      W.events.push({ at: W.t + delay, done: false, abs: true, fire: w => { w.eqkAt = w.t; w.eqkActive = true; w.eqkRelease = w.t + dur + 20; for (const X of allTrains(w)) X.cut = true; w.say('bad', _t('CẢNH BÁO ĐỘNG ĐẤT: cắt điện, tàu phanh khẩn cấp. Giữ nguyên, chờ kiểm tra ray và dây điện. Trưởng tàu sẽ phát thanh trấn an hành khách.')); } });
      return true;
    }
    const M = T.M, lo = Math.min(M[0].s, M[M.length - 1].s) - 3000, hi = Math.max(M[0].s, M[M.length - 1].s) + 3000; let best = null;
    for (const st of S) { const s = sOfKm(st.km, W.dir, L.kmEnd); if (s < lo || s > hi || !(st.lat > 0)) continue; const d = hav(st.lat, st.lon, q.lat, q.lon); if (!best || d < best.d) best = { d, s }; }
    if (best && best.d <= 120 && q.shindo >= 4) {
      W.zones.push({ s0: best.s - 40000, s1: best.s + 40000, v: (q.shindo >= 5 ? 70 : 110) / 3.6, tA: W.t, tB: W.t + (q.shindo >= 5.5 ? 10800 : 5400), kind: 'eqk', label: _t('kiểm tra sau động đất') });
      W.say('warn', _t('Động đất thật lúc {0}: {1} (M{2}, 震度 {3}). Chạy kiểm tra chậm ở đoạn gần tâm chấn.', hmOf(q.t), name, mag.toFixed(1), q.shindo));
    } else W.say('info', _t('Động đất thật lúc {0}: {1} (M{2}, 震度 {3}), ở xa tuyến nên không ảnh hưởng chuyến.', hmOf(q.t), name, mag.toFixed(1), q.shindo));
    return true;
  }
  function genEvents(W, M, rnd) {
    const D = W.diff, lastS = M[M.length - 1].s, firstS = M[0].s, span = Math.abs(lastS - firstS), sgn = lastS >= firstS ? 1 : -1;
    const planT = M[M.length - 1].arr || 600;
    const pts = []; M.forEach(m => { if (m.arr != null) pts.push([m.arr, m.s]); if (m.dep != null) pts.push([m.dep, m.s]); if (m.pt != null && !m.stop) pts.push([m.pt, m.s]); }); pts.sort((a, b) => a[0] - b[0]);
    const sAtTime = t => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [t0, s0_] = pts[i - 1], [t1, s1_] = pts[i]; return t1 === t0 ? s1_ : s0_ + (s1_ - s0_) * (t - t0) / (t1 - t0); } return pts[pts.length - 1][1]; };
    const ev = (at, fn) => W.events.push({ at, fire: fn, done: false }), evAbs = (at, fn) => W.events.push({ at, fire: fn, done: false, abs: true });
    const stopsIdx = M.map((m, k) => m.stop && k > 0 && k < M.length - 1 ? k : -1).filter(k => k >= 0), usedJ = new Set();
    const pickJ = list => { const c = list.filter(k => !usedJ.has(k)); if (!c.length) return -1; const j = c[Math.floor(rnd() * c.length)]; usedJ.add(j); return j; };
    let weather = W.weather; if (weather === 'real' && !(W.real && W.real.wx)) weather = 'auto';      // thiếu dữ liệu thật (mất mạng): thời tiết ngẫu nhiên theo seed
    if (weather === 'auto') { const r = rnd(); weather = r < 0.3 ? 'clear' : r < 0.62 ? 'rain' : r < 0.76 ? 'typhoon' : r < 0.88 ? 'snow' : (W.real ? 'clear' : 'eqk'); }      // chế độ thực tế (kể cả khi mất mạng): không có động đất giả
    const isReal = weather === 'real'; if (isReal) weather = realWeather(W, M, evAbs, planT); if (W.real) realQuakes(W, M, evAbs);
    W.weatherKind = weather;
    const n = D.events[0] + Math.floor(rnd() * (D.events[1] - D.events[0] + 1)), pool = [];
    if (weather === 'eqk' || (!W.real && rnd() < D.eqk)) pool.push('eqk');      // chế độ thực tế: chỉ động đất thật (dư chấn), không có động đất ngẫu nhiên theo seed
    if (weather === 'snow' && !isReal) {
      // vùng tuyết: Sekigahara–Maibara (Tokaido) và vùng núi Tohoku phía bắc; chỉ có [I]
      const zs = W.line.meta.snow || [];
      for (const [k0, k1, v, lab] of zs) { const a = sOfKm(k0, W.dir, W.line.kmEnd), b = sOfKm(k1, W.dir, W.line.kmEnd); W.zones.push({ s0: Math.min(a, b), s1: Math.max(a, b), v: v / 3.6, tA: -1e9, tB: 1e9, kind: 'snow', label: lab }); }
      ev(0, w => w.say('info', _t('Dự báo: tuyết dày ở vùng núi. Chạy chậm theo quy định (tài liệu 06 §5.3).')));
    }
    if (!isReal) { if (weather === 'rain') pool.push('rain', 'rain'); if (weather === 'typhoon') pool.push('rain', 'wind', 'rain'); }
    const orders = ['hold', 'skip', 'addstop', 'slow', 'workers', 'doorfault', 'sick', 'overtake', 'planned']; if (W.lead) orders.push('leadstop');
    const rare = ['wire', 'fire'];
    while (pool.length < n) pool.push(orders[Math.floor(rnd() * orders.length)]);
    if (D.fault && rnd() < D.fault) pool.push('fault');
    for (const k of rare) if (rnd() < D.rare) pool.push(k);
    if (W.xings && W.xings.length && rnd() < 0.15 + D.rare) pool.push('xingcar');
    if (!W.real && D.rare > 0 && hash01(W.seed || 1, 4242) < D.rare) {      // thiên tai/thời tiết đã có hiệu lực tại ga xuất phát: giữ tàu ở ga 5–15 phút (mưa ≥ 60 mm/h, gió ≥ 30 m/s hoặc động đất)
      const h = hash01(W.seed || 1, 4243), dur = 300 + Math.round(hash01(W.seed || 1, 4244) * 600), p0 = M[0].s, kind0 = h < 0.4 ? 'rain' : h < 0.75 ? 'wind' : 'eqk';
      (W.hazPlan = W.hazPlan || []).push({ kind: kind0, at: 0, dur, s: p0, r: 60, stop: kind0 !== 'eqk' });
      if (kind0 === 'eqk') evAbs(0, w => { w.eqkAt = w.t; w.eqkActive = true; w.eqkRelease = w.t + dur + 20; for (const X of allTrains(w)) X.cut = true; w.say('bad', _t('CẢNH BÁO ĐỘNG ĐẤT: cắt điện, tàu phanh khẩn cấp. Giữ nguyên, chờ kiểm tra ray và dây điện. Trưởng tàu sẽ phát thanh trấn an hành khách.')); });
      else { W.zones.push({ s0: p0 - 3000, s1: p0 + 40000, v: 0, tA: 0, tB: dur, kind: kind0, hold: true, gate: true, label: kind0 === 'rain' ? _t('mưa ≥ 60 mm/h') : _t('gió ≥ 30 m/s') });
        evAbs(0, w => w.say('bad', (kind0 === 'rain' ? _t('Cục Khí tượng: mưa ≥ 60 mm/h ở khu vực ga xuất phát. Giữ tàu tại ga, chờ lệnh (~{0}).', fmtT(dur)) : _t('Cảnh báo gió ≥ 30 m/s ở khu vực ga xuất phát. Giữ tàu tại ga, chờ kiểm tra ray (~{0}).', fmtT(dur))) + ' ' + _t('Nhấn Y để nhắc lại lệnh.'), { ack: true })); }
    }
    for (const kind of pool) {
      const at = Math.round(planT * (0.12 + rnd() * 0.6));
      if (kind === 'rain') {
        const c = sAtTime(at + 350 + rnd() * 400), hw = 20000 + rnd() * 20000, d50 = 900 + rnd() * 900, stop = rnd() < 0.4, stopDelay = 240 + rnd() * 300, stopDur = 600 + rnd() * 600;
        const ss0 = Math.min(c - hw, c + hw), ss1 = Math.max(c - hw, c + hw); (W.hazPlan = W.hazPlan || []).push({ kind: 'rain', at, dur: d50, s: c, r: hw / 1000 + 25, stopAt: stop ? at + Math.round(stopDelay) : undefined, stopDur: Math.round(stopDur) });
        ev(at - 240, w => w.say('info', _t('Cục Khí tượng: mưa lớn sắp tới đoạn phía trước (dự báo ~50 mm/h). Chuẩn bị chạy chậm, bật gạt mưa (V).')));
        ev(at, w => { w.zones.push({ s0: ss0, s1: ss1, v: 70 / 3.6, tA: w.t, tB: w.t + d50, kind: 'rain', label: _t('mưa ≥ 50 mm/h') }); w.say('warn', _t('Mưa 50 mm/h: chạy chậm 70 km/h trong vùng mưa (tài liệu 06 §5.3). Nhấn Y để nhắc lại lệnh.'), { ack: true }); });
        if (stop) ev(at + stopDelay, w => { w.zones.push({ s0: ss0, s1: ss1, v: 0, tA: w.t, tB: w.t + stopDur, kind: 'rain', hold: true, label: _t('mưa ≥ 60 mm/h') }); startHold(w, ss1, stopDur, 'rain'); w.say('bad', _t('Mưa ≥ 60 mm/h: DỪNG chạy. Về ga gần nhất rồi chờ lệnh (~{0}). Nhấn Y để nhắc lại lệnh.', fmtT(stopDur)), { ack: true }); });
      } else if (kind === 'wind') {
        const c = sAtTime(at + 300 + rnd() * 400), hw = 25000 + rnd() * 20000, dur = 600 + rnd() * 900, ss0 = Math.min(c - hw, c + hw), ss1 = Math.max(c - hw, c + hw); (W.hazPlan = W.hazPlan || []).push({ kind: 'wind', at, dur, s: c, r: hw / 1000 + 25, stop: true });
        ev(at - 300, w => w.say('info', _t('Cảnh báo gió mạnh 25–30 m/s ở đoạn phía trước.')));
        ev(at, w => { w.zones.push({ s0: ss0, s1: ss1, v: 0, tA: w.t, tB: w.t + dur, kind: 'wind', hold: true, label: _t('gió ≥ 30 m/s') }); startHold(w, ss1, dur, 'wind'); w.say('bad', _t('Gió ≥ 30 m/s: DỪNG chạy. Về ga gần nhất, chờ kiểm tra ray (~{0}). Nhấn Y để nhắc lại lệnh.', fmtT(dur)), { ack: true }); });
      } else if (kind === 'eqk') {
        const at2 = Math.round(planT * (0.2 + rnd() * 0.6)), dur = 480 + rnd() * 600; (W.hazPlan = W.hazPlan || []).push({ kind: 'eqk', at: at2, dur, s: sAtTime(at2) });
        ev(at2, w => { w.eqkAt = w.t; w.eqkActive = true; w.eqkRelease = w.t + dur + 20; for (const X of allTrains(w)) X.cut = true; w.say('bad', _t('CẢNH BÁO ĐỘNG ĐẤT: cắt điện, tàu phanh khẩn cấp. Giữ nguyên, chờ kiểm tra ray và dây điện. Trưởng tàu sẽ phát thanh trấn an hành khách.')); });
      } else if (kind === 'leadstop') {
        const d = 240 + rnd() * 420;
        ev(at, w => { w.leadHoldUntil = w.t + d; w.leadStopAt = w.t; w.say('warn', _t('Điều độ: tàu phía trước ({0}) dừng khẩn do hành khách bệnh, ~{1}. ATC sẽ giữ khoảng cách.', w.leadLabel, fmtT(d))); });
      } else if (kind === 'hold' && stopsIdx.length) {
        const j = pickJ(stopsIdx); if (j < 0) continue;
        const extra = 60 + Math.floor(rnd() * 5) * 30, tNotice = Math.max(0, (M[j].arr || 0) - 600 - rnd() * 300);
        ev(tNotice, w => { const T = w.player; if (T.k >= j || !M[j] || !M[j].stop) return; const rel = (M[j].dep != null ? M[j].dep : M[j].arr) + extra; T.holds[j] = rel; w.say('warn', _t('Điều độ: giữ tàu tại {0} thêm {1} s (chờ tàu nhanh vượt / nối chuyến). Không khởi hành trước {2}. Nhấn Y để nhắc lại lệnh.', M[j].name, extra, fmtT(rel)), { ack: true }); });
      } else if (kind === 'skip' && stopsIdx.length > 1) {
        const j = pickJ(stopsIdx.slice(1).filter(k => !(W.player.cc && M[k].i === W.player.cc.i))); if (j < 0) continue; const tNotice = Math.max(0, (M[j].arr || 0) - 700);
        ev(tNotice, w => { const T = w.player; if (T.k >= j - 1 || !M[j] || !M[j].stop) return; M[j].stop = false; T.orderAt = w.t; fillPlan(M); w.say('warn', _t('Điều độ: THÔNG QUA ga {0} (không dừng). Chạy tiếp tới {1}. Nhấn Y để nhắc lại lệnh.', M[j].name, M[nextTarget(T)].name), { ack: true }); });
      } else if (kind === 'addstop' || kind === 'sick') {
        const canYield = i => { const st = W.line.stations[i], Ly = root.Layout; return !!(st && (stationHasThrough(W, i) || (Ly && Ly.stopCount && Ly.stopCount(st.lay || '2-2-0', W.dir) >= 2))); };      // 18/11: "dừng thêm vì tàu phía sau cần vượt" chỉ ở ga có chỗ cho tàu nhanh vượt (đường thông riêng hoặc từ 2 đường dừng cùng chiều); 'sick' (cấp cứu) thì ga nào cũng được
        const passIdx = M.map((m, k) => !m.stop && k > 0 && k < M.length - 1 && (kind === 'sick' || canYield(m.i)) ? k : -1).filter(k => k >= 0); if (!passIdx.length) continue;
        const j = pickJ(passIdx); if (j < 0) continue; const tNotice = Math.max(0, (M[j].pt || 0) - 700), dwell = kind === 'sick' ? 180 : 60;
        ev(tNotice, w => { const T = w.player; if (T.k >= j - 1 || !M[j] || M[j].stop || M[j].pt == null) return; M[j].stop = true; M[j].arr = M[j].pt; M[j].dep = M[j].pt + dwell; T.orderAt = w.t; fillPlan(M);
          const car = 1 + Math.floor(rnd() * Math.max(1, T.veh.cars));
          w.say('warn', kind === 'sick' ? _t('Trưởng tàu: hành khách toa {0} bệnh đột ngột. Điều độ cho DỪNG THÊM tại {1} ({2} s) để đưa cấp cứu. Phanh đúng vạch. Nhấn Y để nhắc lại lệnh.', car, M[j].name, dwell) : _t('Điều độ: DỪNG THÊM tại {0} (60 s) vì tàu phía sau cần vượt. Phanh đúng vạch. Nhấn Y để nhắc lại lệnh.', M[j].name), { ack: true }); });
      } else if (kind === 'slow') {
        const c = sAtTime(at + 500 + rnd() * 500), len = 15000 + rnd() * 15000, ss0 = Math.min(c, c + sgn * len), ss1 = Math.max(c, c + sgn * len), dur = 900 + rnd() * 900;
        ev(Math.max(0, at - 300), w => { w.zones.push({ s0: ss0, s1: ss1, v: 170 / 3.6, tA: w.t, tB: w.t + dur, kind: 'order', label: _t('chạy chậm theo lệnh') }); w.say('warn', _t('Điều độ: kiểm tra nền đường/thi công, chạy chậm ≤ 170 km/h trên một đoạn phía trước (xem bản đồ). Nhấn Y để nhắc lại lệnh.'), { ack: true }); });
      } else if (kind === 'workers') {
        const gap = 20000 + rnd() * 10000, len = 3000;
        ev(at, w => { const T = w.player, s = T.x + sgn * gap; if ((s - lastS) * sgn > -len) return; const s0 = Math.min(s, s + sgn * len), s1 = Math.max(s, s + sgn * len);
          const z = { s0, s1, checked: false, hornOK: false }; w.workers.push(z); w.zones.push({ s0, s1, v: 230 / 3.6, tA: w.t, tB: w.t + 1500, kind: 'order', label: _t('nhân viên làm việc') });
          w.say('warn', _t('Điều độ: có nhân viên bảo trì làm việc cạnh đường ở phía trước (3 km). Chạy ≤ 230 km/h và BẤM CÒI (H) khi tới gần. Nhấn Y để nhắc lại lệnh.'), { ack: true }); });
      } else if (kind === 'doorfault') {
        ev(at, w => { const car = 1 + Math.floor(rnd() * Math.max(1, w.player.veh.cars)); w.faults.push({ car, kind: 'door', text: _t('Toa {0}: cửa lỗi (không đóng hoàn toàn)', car), level: 'warn', t: w.t }); w.player.doorFaultOnce = true; w.say('warn', _t('TIMS: toa {0} báo lỗi cửa. Lần đóng cửa tới có thể phải mở lại.', car)); });
      } else if (kind === 'fault') {
        ev(at, w => { if (w.line.meta.atc === 'NS' && hash01(Math.round(at), W.seed || 1) < 0.5) { inject(w, 'atcfault', {}); return; } const car = 1 + Math.floor(rnd() * Math.max(1, w.player.veh.cars)); w.faults.push({ car, kind: 'hotbox', text: _t('Toa {0}: nhiệt độ ổ trục cao', car), level: 'bad', t: w.t }); w.zones.push({ s0: -1e9, s1: 1e9, v: 230 / 3.6, tA: w.t, tB: 1e9, kind: 'fault', label: _t('nhiệt độ ổ trục cao') }); w.say('bad', _t('CẢNH BÁO TIMS: toa {0} nhiệt độ bệ ổ trục cao. Hạn chế ≤ 230 km/h tới hết chuyến (tài liệu 06 §5.4). Nhấn Y để nhắc lại lệnh.', car), { ack: true }); });
      } else if (kind === 'xingcar') {
        ev(at, w => { const T = w.player, cand = w.xings.filter(g => !g.hit && g.s > T.x + 3500 && (g.s - lastS) * sgn < 0 && Math.abs(g.s - T.x) < 25000); if (!cand.length) return; const g = cand[Math.floor(rnd() * Math.min(3, cand.length))]; w.armedX = { xg: g, s: g.s }; });
      } else if (kind === 'wire') {
        const dur = 1500 + rnd() * 1500;
        ev(at, w => { const T = w.player, s = T.x + sgn * 12000; w.wires.push({ s, tA: w.t, tB: w.t + dur }); w.zones.push({ s0: s - 1500, s1: s + 1500, v: 0, tA: w.t, tB: w.t + dur, kind: 'wire', hold: true, label: _t('dây điện hỏng') }); startHold(w, s + 1500, dur, 'wire');
          w.say('bad', _t('SỰ CỐ DÂY ĐIỆN: dây điện võng ở phía trước, mất điện đoạn này. DỪNG chạy, về ga gần nhất, chờ khôi phục (~{0}). Trưởng tàu sẽ phát thanh trấn an. Nhấn Y để nhắc lại lệnh.', fmtT(dur)), { ack: true }); });
      } else if (kind === 'fire') {
        const doFire = w => { const car = 1 + Math.floor(rnd() * Math.max(1, w.player.veh.cars)); w.fireActive = true; w.fireEnd = w.t + 900; w.fireCar = car; const dur = 900 + rnd() * 600;
          startHold(w, 1e12, dur, 'fire'); w.faults.push({ car, kind: 'fire', text: _t('Toa {0}: báo cháy/khói', car), level: 'bad', t: w.t });
          w.say('bad', _t('BÁO CHÁY toa {0}: nếu đang TRONG HẦM thì KHÔNG dừng, chạy ra khỏi hầm; ngoài hầm thì dừng ở ga gần nhất. Báo điều độ (Y); trưởng tàu sẽ phát thanh trấn an.', car), { ack: true }); };
        ev(at, w => { // nếu sắp có hầm phía trước thì chờ tới khi tàu vào hầm
          const T = w.player; let target = null; for (const [k0, k1] of w.line.meta.tunnels) { if (k1 - k0 < 2.5) continue; const a = sOfKm(k0, w.dir, w.line.kmEnd), b = sOfKm(k1, w.dir, w.line.kmEnd), lo = Math.min(a, b), hi = Math.max(a, b); const ent = sgn > 0 ? lo : hi; if ((ent - T.x) * sgn > 3000 && (ent - T.x) * sgn < 40000 && (ent - lastS) * sgn < 0) { target = ent + sgn * 1500; break; } }
          if (target != null) { w.armedFire = { s: target, fn: doFire }; w.say('info', _t('Tàu sắp vào hầm. Hãy sẵn sàng.')); } else doFire(w); });
      } else if (kind === 'overtake') {
        const cands = stopsIdx.filter(j => W.passers[j] && W.passers[j].length && !usedJ.has(j)); if (!cands.length) continue; const j = pickJ(cands), p = W.passers[j][0];
        const tNotice = Math.max(0, (M[j].arr || 0) - 500);
        ev(tNotice, w => { const T = w.player; if (T.k >= j - 1 || !M[j] || !M[j].stop) return;
          w.decision = { t0: w.t, timeout: 40, text: _t('Điều độ đề nghị: cho {0} (tàu nhanh phía sau) vượt tại {1}. Chấp nhận giữ tàu thêm 90 s?', p.label, M[j].name),
            a: { label: _t('Chấp nhận (Y)'), fn: w2 => { const dep = (M[j].dep != null ? M[j].dep : M[j].arr) + 90; T.holds[j] = Math.max(T.holds[j] || 0, dep); w2.netScore += 3; w2.say('stop', _t('Đã chấp nhận: giữ tại {0} tới {1}. +3 điểm phối hợp.', M[j].name, fmtT(dep))); } },
            b: { label: _t('Từ chối (N)'), fn: w2 => { w2.netScore -= 3; w2.say('warn', _t('Đã từ chối: {0} có thể bị trễ phía sau. −3 điểm phối hợp.', p.label)); } } };
          w.say('warn', w.decision.text + _t('  [Y] chấp nhận · [N] từ chối (40 s).')); });
      } else if (kind === 'planned') {
        if (stopsIdx.length < 2) continue; const jEnd = stopsIdx[Math.floor(stopsIdx.length * 0.5) + Math.floor(rnd() * Math.floor(stopsIdx.length * 0.5))]; if (jEnd === undefined || jEnd >= M.length - 1) continue; const tNotice = Math.max(0, (M[jEnd - 1].arr || 0) - 900);
        ev(tNotice, w => { const T = w.player; if (T.k >= jEnd - 1) return; M.length = jEnd + 1; M[jEnd].stop = true; M[jEnd].dep = null; fillPlan(M); w.trip.truncated = true; w.say('warn', _t('KẾ HOẠCH NGỪNG CHẠY (計画運休): do thời tiết xấu, chuyến này KẾT THÚC tại {0}. Nhấn Y để nhắc lại lệnh.', M[jEnd].name), { ack: true }); });
      }
    }
    // đường đơn (mini-Shinkansen): thêm các lần dừng tránh tàu ngược chiều ở ga (kể cả ga không có lịch dừng: 運転停車 [N: Wikipedia JP Akita Shinkansen])
    if (W.line.single && W.line.single.length && !W.oppCat) {      // có danh mục tàu thật (W.oppCat) thì việc tránh tàu ngược chiều do NatCat.singleStep quyết định theo lịch thật, không sinh ngẫu nhiên nữa
      const L = W.line, inSingle = km => L.single.some(([a, b]) => km > a && km < b);
      const cand = M.map((m, k) => k).filter(k => k > 0 && k < M.length - 1 && !usedJ.has(k) && inSingle(L.stations[M[k].i].km) && !(W.player.cp && M[k].i === W.player.cp[0]));
      const singleKm = L.single.reduce((a, [x, y]) => a + Math.max(0, Math.min(y, L.kmEnd) - x), 0), n = cand.length ? clamp(Math.round(span / 1000 / 45 * (0.7 + rnd() * 0.6)), 1, 4) : 0;
      for (let q = 0; q < n && cand.length; q++) {
        const j = cand.splice(Math.floor(rnd() * cand.length), 1)[0], dwell = 70 + Math.floor(rnd() * 5) * 25, tNotice = Math.max(0, (M[j].arr != null ? M[j].arr : (M[j].pt || 0)) - 700 - rnd() * 300);
        ev(tNotice, w => { const T = w.player; if (T.k >= j - 1 || !M[j] || M[j].xwait) return; M[j].xwait = dwell;
          if (!M[j].stop && M[j].pt != null) { M[j].stop = true; M[j].arr = M[j].pt; M[j].dep = M[j].pt + dwell; fillPlan(M); }
          else T.holds[j] = Math.max(T.holds[j] || 0, (M[j].dep != null ? M[j].dep : (M[j].arr || 0)) + dwell);
          T.orderAt = w.t; w.say('warn', _t('Điều độ: tuyến đường đơn, DỪNG TRÁNH tàu ngược chiều tại {0} (~{1} s). Dừng đúng vạch, chờ tàu ngược chiều vào ga rồi mới chạy tiếp.', M[j].name, dwell)); });
      }
    }
    W.opposing = []; if (!W.oppCat) for (let t = 100 + rnd() * 120; t < planT + 900; t += 90 + rnd() * 140) W.opposing.push(Math.round(t));      // có danh mục tàu thật (W.oppCat) thì tàu ngược chiều lấy từ lịch, không sinh ngẫu nhiên
    W.events.sort((a, b) => a.at - b.at);
  }


  // Tạo sự kiện có chủ đích (dùng cho bài hướng dẫn và kiểm thử). kind: rain | workers | hold | overtake | eqk | wire | fire | sick | leadstop
  function inject(W, kind, o) {
    o = o || {}; const T = W.player, M = T.M, sgn = M[M.length - 1].s >= M[0].s ? 1 : -1;
    if (kind === 'rain') { const s0 = Math.min(T.x + sgn * (o.ahead || 1500), T.x + sgn * ((o.ahead || 1500) + 9000)), s1 = Math.max(T.x + sgn * (o.ahead || 1500), T.x + sgn * ((o.ahead || 1500) + 9000)); W.zones.push({ s0, s1, v: 70 / 3.6, tA: W.t, tB: W.t + 900, kind: 'rain', label: _t('mưa ≥ 50 mm/h') }); W.say('warn', _t('Mưa 50 mm/h: chạy chậm 70 km/h trong vùng mưa. Nhấn Y để nhắc lại lệnh.'), { ack: true }); }
    else if (kind === 'workers') { const s = T.x + sgn * (o.ahead || 6000), s0 = Math.min(s, s + sgn * 3000), s1 = Math.max(s, s + sgn * 3000); W.workers.push({ s0, s1, checked: false, hornOK: false }); W.zones.push({ s0, s1, v: 230 / 3.6, tA: W.t, tB: W.t + 1500, kind: 'order', label: _t('nhân viên làm việc') }); W.say('warn', _t('Điều độ: có nhân viên làm việc cạnh đường phía trước. BẤM CÒI (H) khi tới gần. Nhấn Y để nhắc lại lệnh.'), { ack: true }); }
    else if (kind === 'hold') { const j = Math.min(M.length - 1, nextTarget(T)); const rel = W.t + (o.sec || 90) + 60; T.holds[j] = rel; W.say('warn', _t('Điều độ: giữ tàu tại {0} thêm {1} s. Nhấn Y để nhắc lại lệnh.', M[j].name, o.sec || 90), { ack: true }); }
    else if (kind === 'overtake') { W.decision = { t0: W.t, timeout: 40, text: _t('Điều độ đề nghị: cho tàu nhanh phía sau vượt. Chấp nhận giữ thêm 90 s?'), a: { label: _t('Chấp nhận (Y)'), fn: w2 => { w2.netScore += 3; w2.say('stop', _t('Đã chấp nhận. +3 điểm phối hợp.')); } }, b: { label: _t('Từ chối (N)'), fn: w2 => { w2.netScore -= 3; w2.say('warn', _t('Đã từ chối. −3 điểm phối hợp.')); } } }; W.say('warn', W.decision.text + _t('  [Y] chấp nhận · [N] từ chối (40 s).')); }
    else if (kind === 'eqk') { W.eqkAt = W.t; W.eqkActive = true; W.eqkRelease = W.t + (o.sec || 300); for (const X of allTrains(W)) X.cut = true; W.say('bad', _t('CẢNH BÁO ĐỘNG ĐẤT: cắt điện, tàu phanh khẩn cấp. Giữ nguyên. Trưởng tàu sẽ phát thanh trấn an hành khách.')); }
    else if (kind === 'wire') { const s = T.x + sgn * 12000; W.wires.push({ s, tA: W.t, tB: W.t + 1800 }); W.zones.push({ s0: s - 1500, s1: s + 1500, v: 0, tA: W.t, tB: W.t + 1800, kind: 'wire', hold: true, label: _t('dây điện hỏng') }); startHold(W, s + 1500, 1800, 'wire'); W.say('bad', _t('SỰ CỐ DÂY ĐIỆN: DỪNG chạy, về ga gần nhất, chờ khôi phục. Nhấn Y để nhắc lại lệnh.'), { ack: true }); }
    else if (kind === 'fire') { W.fireActive = true; W.fireEnd = W.t + 900; startHold(W, 1e12, 900, 'fire'); W.faults.push({ car: 6, kind: 'fire', text: _t('Toa 6: báo cháy/khói'), level: 'bad', t: W.t }); W.say('bad', _t('BÁO CHÁY toa 6: nếu trong hầm thì KHÔNG dừng, ra khỏi hầm rồi dừng ở ga gần nhất. Báo điều độ (Y).'), { ack: true }); }
    else if (kind === 'atcfault') { const ah = o.ahead || 5000, s = T.x + sgn * ah, dur = o.sec || 90, tB = W.t + ah / 55 + dur; W.zones.push({ s0: Math.min(s, s + sgn * 1500), s1: Math.max(s, s + sgn * 1500), v: 0, tA: W.t, tB, kind: 'atcfault', label: _t('ATC: tín hiệu 0') }); W.say('bad', _t('ATC báo TÍN HIỆU 0 phía trước ({0} mất mã hoặc tính lỗi: nguyên tắc fail-safe, không có tín hiệu thì coi là dừng). Dừng trước vùng và chờ điều độ (~{1} s), hoặc bấm A chuyển cần ATC sang CHẠY CHẬM để chạy qua vùng ≤ 30 km/h. Nhấn Y để nhắc lại lệnh.', ATCN[W.line.meta.atc] || 'ATC', Math.round(dur)), { ack: true }); }
    else if (kind === 'leadstop' && W.lead) { W.leadHoldUntil = W.t + (o.sec || 300); W.leadStopAt = W.t; W.say('warn', _t('Điều độ: tàu phía trước dừng khẩn. ATC sẽ giữ khoảng cách.')); }
    return true;
  }

  // ---- Chế độ điều độ: mạng lưới nhiều tàu tự chạy, người chơi ra lệnh ---------------------
  function createNetwork(lineId, dir, opts) {
    opts = opts || {}; const W = baseWorld(lineId, dir, opts.diff, opts.seed, opts.weather), L = W.line, rnd = rng((opts.seed || 1) * 31 + 7);
    const t0 = opts.t0 != null ? opts.t0 : 8 * 3600, span = opts.span || 5400;
    const cat = catalogOf(L, dir).filter(r => { const f = r.s[0], l = r.s[r.s.length - 1], tf = f[2] != null ? f[2] : f[1], tl = l[1] != null ? l[1] : l[2]; return tl > t0 && tf < t0 + span && tf > t0 - 1800; });
    W.net = { trains: [], t0, span, recs: cat, catchUp: false, delayLog: [], conflicts: 0 }; W.isNet = true; W.running = true;
    for (const rec of cat) {
      const seq = trainSeq(rec), M = fillPlan(seq.map(e => ({ name: _s(L.stations[e.i]), rom: L.stations[e.i].en, jp: L.stations[e.i].jp, i: e.i, s: sOfKm(L.stations[e.i].km, dir, L.kmEnd), stop: e.stop, loop: stationLoop(L, e.i, dir), sig: !!L.stations[e.i].sig, arr: e.arr != null ? e.arr - t0 : null, dep: e.dep != null ? e.dep - t0 : null })));
      M[0].arr = null; M[M.length - 1].dep = null;
      const T = newTrain(M, W, { lead: true, veh: rec.v, label: _tl(rec.t, rec.n), load: 0.4 + rnd() * 0.6, id: rec.t + rec.n, cp: rec.cp }); T.rec = rec; T.cls = rec.t; W.net.trains.push(T);
    }
    // sự kiện ngẫu nhiên cho mạng: thời tiết, tàu hỏng/bệnh nhân, động đất
    const ev = (at, fn) => W.events.push({ at, fire: fn, done: false });
    const n = W.diff.events[0] + 1 + Math.floor(rnd() * 2);
    const midS = () => { const a = sOfKm(L.stations[0].km, dir, L.kmEnd), b = sOfKm(L.stations[L.stations.length - 1].km, dir, L.kmEnd); const trs = W.net.trains.filter(T => T.phase === 'run'); const T = trs[Math.floor(rnd() * trs.length)]; return T ? T.x : (a + b) / 2; };
    for (let i = 0; i < n; i++) {
      const at = 300 + rnd() * (span - 1200), k = Math.floor(rnd() * 4);
      if (k === 0) ev(at, w => { const c = midS() + 15000 * (rnd() - 0.2), hw = 25000, d = 900 + rnd() * 900; w.zones.push({ s0: c - hw, s1: c + hw, v: 70 / 3.6, tA: w.t, tB: w.t + d, kind: 'rain', label: _t('mưa ≥ 50 mm/h') }); w.say('warn', _t('Mưa lớn: toàn vùng chạy chậm 70 km/h.')); });
      else if (k === 1) ev(at, w => { const trs = w.net.trains.filter(T => T.phase === 'run'); if (!trs.length) return; const T = trs[Math.floor(rnd() * trs.length)], d = 240 + rnd() * 420; T.cut = true; T.stuckUntil = w.t + d; w.say('bad', _t('{0} dừng khẩn giữa đường (hành khách bệnh/thiết bị), ~{1}.', T.label, fmtT(d))); });
      else if (k === 2) ev(at, w => { const trs = w.net.trains.filter(T => T.phase === 'run' || T.phase === 'dwell'); if (!trs.length) return; const T = trs[Math.floor(rnd() * trs.length)], d = 180 + rnd() * 240; T.holds[T.k] = Math.max(T.holds[T.k] || 0, w.t + d); if (T.phase === 'dwell') w.say('warn', _t('{0} bị giữ tại {1} ~{2} (sự cố cửa).', T.label, T.M[T.k].name, fmtT(d))); else T.holds[Math.min(T.M.length - 1, nextTarget(T))] = w.t + d + 60; });
      else ev(at, w => { const c = midS(); w.zones.push({ s0: c - 12000, s1: c + 12000, v: 0, tA: w.t, tB: w.t + 900, kind: 'wind', hold: true, label: _t('gió ≥ 30 m/s') }); startHold(w, c + 12000, 900, 'wind'); w.say('bad', _t('Gió mạnh ≥ 30 m/s: các tàu trong vùng phải dừng ở ga gần nhất (~15 phút).')); });
    }
    W.events.sort((a, b) => a.at - b.at); W.t = Math.min(-5, ...W.net.trains.map(T => (T.M[0].dep || 0) - 5));
    // chạy trước tới t = 0 (không bắn sự kiện)
    const saved = W.events; W.events = []; while (W.t < 0) netTick(W, 0.2, true); W.events = saved; W.t = 0;
    return W;
  }
  function netTick(W, dt, quiet) {
    W.t += dt; if (!quiet) fire(W);
    for (const T of W.net.trains) {
      if (T.stuckUntil && W.t >= T.stuckUntil) { T.cut = false; T.stuckUntil = null; }
      if (T.waitFor && T.waitFor.train.phase === 'end') T.waitFor = null;
      autoDepart(T); const c = autopilot(T); step(T, dt, c === undefined ? {} : { cmd: c });
    }
    if (!quiet || true) { if (Math.floor(W.t / 15) !== Math.floor((W.t - dt) / 15)) for (const T of W.net.trains) if (T.started && T.phase !== 'end') (T.hist = T.hist || []).push([W.t, kmOfS(T.x, W.dir, W.line.kmEnd)]); }
    if (W.eqkActive && W.t >= W.eqkRelease) { W.eqkActive = false; for (const X of allTrains(W)) X.cut = false; }
  }
  // lệnh của điều độ viên
  const D_ = {
    hold(W, T, j, sec) { if (!T || j <= T.k || j > T.M.length - 1 || !T.M[j].stop) return false; const base = T.M[j].dep != null ? T.M[j].dep : (T.M[j].arr || 0); T.holds[j] = Math.max(T.holds[j] || 0, base + sec, W.t + sec); W.say('stop', _t('Lệnh: giữ {0} tại {1} thêm {2} s.', T.label, T.M[j].name, sec)); W.cmds = (W.cmds || 0) + 1; return true; },
    release(W, T, j) { if (!T || T.holds[j] == null) return false; delete T.holds[j]; if (T.waitFor) T.waitFor = null; W.say('stop', _t('Lệnh: thả {0} tại {1}.', T.label, T.M[j] ? T.M[j].name : '?')); W.cmds = (W.cmds || 0) + 1; return true; },
    skip(W, T, j) { if (!T || j <= T.k || j >= T.M.length - 1 || !T.M[j].stop) return false; if (T.phase === 'run' && stationDiverts(W.line, T.M[j].i, W.dir, W) && T.M[j].s - T.x < G.turnoutIn + 300) { W.say('warn', _t('Không thể cho {0} thông qua {1}: tàu đã gần/ vào ghi sang đường sân ga.', T.label, T.M[j].name)); return false; } T.M[j].stop = false; fillPlan(T.M); W.say('stop', _t('Lệnh: {0} THÔNG QUA {1}.', T.label, T.M[j].name)); W.cmds = (W.cmds || 0) + 1; return true; },
    overtake(W, slow, fast, j) { if (!slow || !fast || j <= slow.k || !slow.M[j].stop) return false; slow.waitFor = { train: fast, s: slow.M[j].s }; slow.holds[j] = Math.max(slow.holds[j] || 0, 0); W.say('stop', _t('Lệnh: {0} chờ tại {1} cho {2} vượt.', slow.label, slow.M[j].name, fast.label)); W.cmds = (W.cmds || 0) + 1; return true; }
  };
  function netScore(W) {
    const trs = W.net.trains, rows = [];
    let totalMin = 0, late5 = 0, n = 0, maxD = 0, blocked = 0;
    for (const T of trs) { const last = T.results[T.results.length - 1]; if (!last) continue; const dl = Math.max(0, last.delay / 60); const wgt = T.cls === 'Nozomi' ? 1.3 : T.cls === 'Hikari' ? 1.0 : 0.8; totalMin += dl * wgt; n++; if (dl > 5) late5++; maxD = Math.max(maxD, dl); blocked += T.blockedT || 0; rows.push([T.label, T.phase === 'end' ? _t('đã tới ga cuối') : _t('đang chạy'), Math.round(dl * 10) / 10]); }
    n = Math.max(1, n);
    const avg = totalMin / n, score = Math.max(0, Math.round(100 - avg * 8 - late5 * 3 - maxD * 1.2 - blocked / 600 - (W.cmds || 0) * 0.3));
    return { score, avg: Math.round(avg * 10) / 10, late5, maxD: Math.round(maxD * 10) / 10, blocked: Math.round(blocked), n, rows, cmds: W.cmds || 0 };
  }

  function score(T, W) {
    if (W.mission) return missionScore(T, W);
    const D = W.diff, out = []; let tot = 0, n = 0;
    T.results.forEach(r => {
      if (r.overrun) { out.push([r.station, _t('CHẠY QUÁ GA'), 0, 0]); n++; return; }
      const ae = Math.abs(r.err), k = D.tolK, acc = ae <= 0.5 * k ? 100 : ae <= 1 * k ? 90 : ae <= 2 * k ? 75 : ae <= 5 * k ? 50 : ae <= 15 * k ? 30 : 10;
      const ex = Math.min(r.excused || 0, Math.max(0, r.delay)), late = r.delay - ex,      // phần được miễn không vượt quá độ trễ thực (chờ nhường tàu ngược chiều xong, tàu chạy bù: không bị coi là tới sớm)
         pun = late <= 15 && late >= -30 ? 100 : late > 15 ? Math.max(20, 100 - (late - 15) * 0.5 * D.timeK) : Math.max(60, 100 + (late + 30) * 0.2);
      out.push([r.station + (r.extra ? _t(' (dừng thêm)') : ''), _t('lệch {0}{1} m · {2} {3} s', r.err >= 0 ? '+' : '', r.err.toFixed(2), r.delay >= 0 ? _t('trễ') : _t('sớm'), Math.abs(r.delay).toFixed(0)) + (ex > 5 ? _t(' (miễn {0} s do sự kiện)', ex.toFixed(0)) : ''), acc, Math.round(pun)]);
      tot += acc + pun; n++;
    });
    n = Math.max(1, n);
    const comfort = Math.max(0, 100 - T.comfort * D.comfortK), atcPen = T.atcCount * 8, earlyPen = Math.min(30, T.earlyDep * 0.3);
    const ackPen = Math.min(20, W.ackPen), hornPen = Math.min(20, T.hornPen), wiperPen = Math.min(10, Math.round(T.wiperBad / 20)), lampPen = Math.min(10, Math.round((T.lampBad || 0) / 30)), warnPen = Math.min(25, Math.round((T.warnBad || 0) / 2)), atcOffPen = Math.min(30, Math.round((T.atcOffBad || 0) / 8) + (T.atcCuts || 0) * 3), dmPen = Math.min(DM.penMax, (T.dmEb || 0) * DM.pen);
    const colPen = T.collision ? 100 : 0, anxPen = T.panic ? 10 : 0,      // trưởng tàu tự phát thanh trấn an nên chỉ còn phạt khi hành khách đã hoảng loạn (hầu như không xảy ra)
       firePen = T.fireTunnel ? 15 : 0, deadPen = Math.min(20, (T.deadViol || 0) * 6), xingPen = Math.min(40, (T.xingHit || 0) * 25), netBonus = clamp(W.netScore || 0, -9, 9);
    const final = Math.max(0, Math.min(100, Math.round(tot / (2 * n) * 0.7 + comfort * 0.3 - atcPen - earlyPen - ackPen - hornPen - wiperPen - lampPen - atcOffPen - dmPen - warnPen - anxPen - firePen - deadPen - xingPen - colPen + netBonus)));
    return { out, comfort: Math.round(comfort), atcPen, earlyPen: Math.round(earlyPen), ackPen, hornPen, wiperPen, lampPen, atcOffPen, dmPen, warnPen, anxPen, firePen, deadPen, xingPen, netBonus, final, kwh: Math.round(T.kwh), regen: Math.round(T.regen), btMax: T.btMax || 0 };
  }

  // ---- Tên tuyến theo từng chuyến (2/12/2026, người dùng đề xuất): "Tokaido – Sanyo – Kyushu" và "Tohoku – Hokkaido" chia theo hai ga đầu cuối của chuyến [I]
  //      tsk: Tokyo–Hakata... = Tokaido-Sanyo; chỉ tới Shin-Osaka = Tokaido; Shin-Osaka–Hakata = Sanyo; Shin-Osaka–Kagoshima-Chuo = Sanyo-Kyushu; mọi chuyến Tsubame / từ Hakata trở xuống = Kyushu
  //      toh: tới Shin-Aomori = Tohoku; qua Shin-Aomori = Tohoku - Hokkaido; chỉ từ Shin-Aomori = Hokkaido. Các tuyến khác giữ tên cũ.
  const SVC = { tk: ['Tokaido Shinkansen', '東海道'], ts: ['Tokaido-Sanyo Shinkansen', '東海道・山陽'], sy: ['Sanyo Shinkansen', '山陽'], sk: ['Sanyo-Kyushu Shinkansen', '山陽・九州'], ky: ['Kyushu Shinkansen', '九州'],
    th: ['Tohoku - Hokkaido Shinkansen', '東北・北海道'], to: ['Tohoku Shinkansen', '東北'], hk: ['Hokkaido Shinkansen', '北海道'] };
  function svcKey(L, rec) {
    if (!L || !rec || (L.id !== 'tsk' && L.id !== 'toh')) return null;
    const ix = L._svcIx || (L._svcIx = (() => { const f = n => L.stations.findIndex(s => s.en === n); return L.id === 'tsk' ? { a: f('Shin-Osaka'), b: f('Hakata') } : { a: f('Shin-Aomori') }; })());
    const st = rec.s.filter(e => !e[3]).map(e => e[0]); if (!st.length) return null; const lo = Math.min(...st), hi = Math.max(...st);
    if (L.id === 'tsk') { if (rec.t === 'Tsubame' || lo >= ix.b) return 'ky'; if (lo >= ix.a) return hi > ix.b ? 'sk' : 'sy'; if (hi <= ix.a) return 'tk'; return hi > ix.b ? null : 'ts'; }
    return lo >= ix.a ? 'hk' : hi > ix.a ? 'th' : 'to';
  }
  // { key, en, pa (chữ Nhật dùng trong PA, thiếu chữ 新幹線), ja }: key rỗng = tuyến không chia, dùng tên cũ của tuyến
  function svcOf(L, rec) {
    const k = svcKey(L, rec); if (k) return { key: k, en: SVC[k][0], pa: SVC[k][1], ja: SVC[k][1] + '新幹線' };
    const pa = (L && L.meta && L.meta.pa) || ''; return { key: '', en: L ? L.name : '', pa, ja: pa ? pa + '新幹線' : (L ? L.name : '') };
  }
  // ---- Công ty JR quản lý đoạn tuyến tại km [I]: cùng ranh giới với biển tên ga (stnroof.js companyOf); dùng cho lời cảm ơn cuối chuyến ----
  const CORP = { e: ['JR East', 'JR東日本'], c: ['JR Central', 'JR東海'], w: ['JR West', 'JR西日本'], k: ['JR Kyushu', 'JR九州'], h: ['JR Hokkaido', 'JR北海道'] };
  function corpAt(L, km) { const id = L && L.id; return id === 'tsk' ? (km <= 515.5 ? 'c' : km >= 1069 ? 'k' : 'w') : id === 'toh' ? (km > 680 ? 'h' : 'e') : id === 'hok' ? (km > 282 ? 'w' : 'e') : id === 'nks' ? 'k' : 'e'; }
  // công ty đọc PA cuối chuyến: theo đoạn đường tàu chạy tới ga cuối [I]. Ga cuối lùi 1 km về phía ga đầu nên ga nằm ở ranh giới hai công ty
  //      thuộc về bên tàu đi tới: Tokyo → Shin-Osaka = JR Central, nhưng chạy tiếp qua Shin-Osaka (tới Hakata...) thì chuyển sang JR West
  function corpOfTrip(L, rec) {
    if (!L || !rec || !rec.s.length) return 'e'; const a = L.stations[rec.s[0][0]], b = L.stations[rec.s[rec.s.length - 1][0]]; if (!a || !b) return 'e';
    return corpAt(L, b.km + (b.km >= a.km ? -1 : 1));
  }
  // công ty đọc PA đầu chuyến và PA giữa đường (A1/PA3): theo đoạn đường tàu chạy tiếp từ ga idx (ga xuất phát hoặc ga vừa rời), lùi 1 km về phía ga cuối
  //      nên ga ở ranh giới (Shin-Osaka, Hakata) tính theo bên tàu đi tới [I]
  function corpFrom(L, idx, rec) {
    if (!L || !rec || !rec.s.length) return 'e'; const a = L.stations[idx], b = L.stations[rec.s[rec.s.length - 1][0]]; if (!a || !b) return 'e';
    return corpAt(L, a.km + (b.km >= a.km ? 1 : -1));
  }
  const svcIsJa = () => !!(root.I18N && root.I18N.lang === 'ja');
  const svcName = (L, rec) => { const s = svcOf(L, rec); return svcIsJa() ? s.ja : s.en; };      // tên hiển thị theo ngôn ngữ đang dùng (góc trên bên trái, PA, bảng giờ tàu)
  const svcTitle = k => svcIsJa() ? SVC[k][1] + '新幹線' : SVC[k][0];      // tên theo mã (ô chọn tuyến "Kyushu Shinkansen")
  const api = { tunnelAt, tunnelKindAt, tunnelForestAt, tunnelConcreteAt, tunnelSpans, tunnelWallAt, inspectStart: (L, dir) => lastTermArr(L, dir), inspectEarliest, inspectPlan, INSPECT_HEADWAY, stationWall, footbridgeN, miniStation, svcKey, svcOf, svcName, svcTitle, CORP, corpAt, corpOfTrip, corpFrom, omiPicks, toggleReverse, swSync, swFlip, swIdx, swWait, fkOf, fkLanes, fkFollows, fkOwnOpp, trunkLanes, runJn, runCfg, runLane, runStep, leadDelta, runBefore, branchDeltas, branchLane0, ownPair, supportAt, supportColumns, supportPlan, wireAt, slabAt, fenceAt, FENCE_H, FENCE_OFF, FENCE_XGAP, mapX, joinState, joinBlock, joinGate, joinGeom, coupleOf, onShared, labelAt, vehAt, dupHidden, hudLabel, miniPairOf, injectQuake, logosOf, LOGO_OF, passersAt, passDur, oppThruDur, oppThruZ, refreshOpposing, ATCN, INSPECT, SENSORS, makeMission, toggleMeasure, markDefect, measureQ, oppKey, trunkOff, xbOf, xbLanes, xbBprof, XB_ZB1, tAtKm, shareInfo, pickForeign, COUPLE_GAP, singleW, singleEff, oppHidden: (W, T) => singleEff(W, T.x) > 0.25, G, VEH, DIFF, WEATHER, LINE_META, NOTCH_MIN, NOTCH_MAX, notchName, rng, sOfKm, kmOfS, lineOf, biomeAt, gradeAt, gradeKm, inTunnel, structAt, curveAt, lampOn, needsLight, cycleLamp, toggleATC, atcMove, atcGo, ATC_NAMES, turnoutZones, divertsAt, sharesPlatformLane, switchPoints, stationDiverts, trainSeq, timeAt, makeTrip, fillPlan, catalogOf, pickLead, passers,
    createWorld, spawnAt, fgnEvent, createNetwork, inject, netTick, netScore, dispatch: D_, tick, step, allowedSpeed, plannedTime, autopilot, autoDepart, captainDoor, autoExtras, nextTarget, score, fmtT, allTrains, massOf, resistOf, tractiveOf,
    setPower, setBrake, dmTouch, dmAck, coast, toggleCS, adjustCS, toggleWiper, honk, confirmATC, requestClose, ackOldest, announcePA, answerDecision, departBlock, departNow, handleCmd };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
