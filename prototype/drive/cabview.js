// Khung nhìn thẳng phía trước từ buồng lái (giả 3D, phối cảnh một điểm tụ). Dùng ảnh mặt trước thật của từng dòng tàu (rail.kychung.com) cho tàu phía trước,
// tàu ngược chiều; tàu vượt dùng dải ảnh nhìn ngang chiếu phối cảnh. Mọi thứ khác (ray, sân ga, trụ điện, nhà cửa, cây, người, biển) vẽ bằng code [I].
// Toạ độ mô hình: Z = khoảng cách phía trước (m, theo chiều chạy), X = ngang (m), Y = cao (m). Nhật chạy bên TRÁI: proj() lật X (MIR=-1) nên X dương hiện bên trái màn hình.
// Đường thông qua của ta ở X=0, đường thông qua ngược chiều ở X=-4,3 (ADJ); bố trí từng ga (số đường, sân đảo/hai bên) lấy từ layout.js; đường cong và cao độ (nền/cầu cạn/cầu/hầm) từ dữ liệu tuyến.
(function (root) {
  // wiper pair (mockup docs/mockups/wiper_pair.html): two short arms, pivots at BOTH sides of the glass bottom, turning in opposite directions; each carries a vertical blade at its tip.
  // arm L = 0.639 of glass height, swing +-61 deg (+ = folded inward: both blades parallel at the centre with a 2g gap; - = fully spread), blade 0.633 of height, g = 0.0139 of height; pivot offset P = L*sin(61) + g
  function wiperPose(pw, ph, now) { const A = 61 * Math.PI / 180, L = ph * 0.639, g = ph * 0.0139, P = L * Math.sin(A) + g, th = A * Math.cos(now / 333), cx = pw / 2, ey = ph - L * Math.cos(th); return { B: ph * 0.633, bl: [{ px: cx - P, ex: cx - P + L * Math.sin(th), ey }, { px: cx + P, ex: cx + P - L * Math.sin(th), ey }] }; }
  const POLE_SP = 50, CAMH = 2.8, GAUGE = 1.435, MIR = -1, ADJ = -4.3, ADJ0 = -4.3, PEDGE = 1.75, PH = 1.25, ZN = 3.5, ZF = 2600, STEP = 10;
  const clamp = (a, lo, hi) => Math.max(lo, Math.min(hi, a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15); return (n >>> 0) / 4294967296; };
  const mixc = (c1, c2, t) => 'rgb(' + [0, 1, 2].map(i => Math.round(lerp(c1[i], c2[i], t))).join(',') + ')';
  const SMAP = { N700: 'n700', N700S: 'n700s', 'N700-8': 'n7008', S800: 's800', E5: 'e5', E7: 'e7', H5: 'h5', E6: 'e6', E8: 'e8', T4: 't4', E926: 'e926', E2: 'e2', 'E5+E6': 'e5', 'E5+E8': 'e5', 'E6+E5': 'e6', 'E8+E5': 'e8', 'N700S-6': 'kamome' };
  const stCache = {};
  // vị trí hai đèn (đèn pha / đèn đuôi) trên ảnh mặt trước từng mẫu tàu: [x trái, x phải, y] theo tỉ lệ rộng/cao ảnh; đo bằng mắt từ front_*.png [I]; s800 và t4 đo từ ảnh phóng to
  const LAMPS = { e2: [0.38, 0.62, 0.22], e5: [0.42, 0.58, 0.21], h5: [0.42, 0.58, 0.21], e6: [0.22, 0.78, 0.45], e7: [0.19, 0.80, 0.53], e8: [0.10, 0.88, 0.35], e926: [0.30, 0.72, 0.53], n700: [0.17, 0.82, 0.61], n7008: [0.17, 0.82, 0.61], n700s: [0.18, 0.81, 0.60], kamome: [0.18, 0.81, 0.60], s800: [0.32, 0.68, 0.46], t4: [0.36, 0.62, 0.40] };

  // chiếu điểm (X,Y,Z) lên màn hình; c = {cx, hy, f, camX, pitch, lane, off(Z)}
  function proj(c, X, Y, Z) { return [c.cx + c.f * (MIR * (X - (c.lane || 0) + (c.off ? c.off(Z) : 0)) - c.camX) / Z, c.hy + c.pitch + c.f * (CAMH - Y) / Z]; }

  // mô tả một ô phong cảnh (xác định theo vị trí thế giới): dùng cả cho vẽ lẫn kiểm thử
  function cellObject(seed, biome, side) {
    const r1 = hash(seed * 7919 + side * 31 + 5), r2 = hash(seed * 104729 + side * 17 + 9), r3 = hash(seed * 15485863 + side * 7 + 3), r4 = hash(seed * 32452843 + side + 11);
    if (biome === 'urban') { if (r1 > 0.72) return null; return { kind: 'building', lat: 12 + r2 * 55, w: 10 + r3 * 24, d: 12 + r4 * 18, h: 8 + r1 * 60 / 0.72 * (0.3 + r2 * 0.7), tone: r3 }; }
    if (biome === 'mountain') { if (r1 > 0.85) return null; return { kind: 'tree', lat: 7 + r2 * 60, h: 8 + r3 * 14, w: 4 + r4 * 5, tone: r4, conifer: true }; }
    if (r1 < 0.30) return { kind: 'tree', lat: 6 + r2 * 45, h: 5 + r3 * 7, w: 3 + r4 * 4, tone: r4, conifer: r3 > 0.7 };
    if (r1 < 0.37) return { kind: 'house', lat: 10 + r2 * 40, w: 7 + r3 * 5, d: 8 + r4 * 4, h: 5 + r2 * 3, tone: r3 };
    if (r1 < 0.62) return { kind: 'field', lat: 5 + r2 * 30, w: 18 + r3 * 40, d: 20 + r4 * 40, tone: r4 };
    return null;
  }
  function personColor(i) { return ['#3b4a5e', '#5a3b4a', '#2f5a48', '#6a6a2f', '#4a4a6a', '#6a4a3a'][i % 6]; }

  // ---- hình dáng mũi tàu từ ảnh nhìn ngang (đầu tàu ở bên phải ảnh, đuôi ở bên trái). h[x]: chiều cao phần ảnh có màu ở cột x (0 = cột trong suốt); trả { head, tail } với { NL: độ dài mũi (m), r[i]: tỉ lệ chiều cao đường nét mũi tại i/NOSE_N độ dài mũi tính từ đầu mũi (r[0] ở đầu mũi, r[NOSE_N] = 1) }
  // vị trí ngang (tâm) của mặt trước để MÉP GẦN camera của nó trùng mặt phẳng thân xb (ảnh nhìn ngang vẽ ở xb): nửa bề rộng mặt trước = 1,7 m × fw; tính theo xb nên đúng ở mọi làn (không phụ thuộc khoảng cách tới camera)
  const faceX = (xb, lane, fw) => xb - (lane > xb ? 1 : -1) * 1.7 * fw;
  const NOSE_N = 10, NOSE_ROWS = 96, NOSE_DEPTH = 1;      // số mẫu hồ sơ mũi; số dải ngang của mặt trước; hệ số độ sâu: 1 = dải ở đúng độ sâu của đường nét mũi trong ảnh nhìn ngang (khác 1 thì mặt trước lệch khỏi thân, hở một khe tối)
  function noseFromHeights(h, lenM, Hfull) {
    let x0 = 0, x1 = h.length - 1; while (x0 < x1 && !(h[x0] > 0)) x0++; while (x1 > x0 && !(h[x1] > 0)) x1--; if (x1 - x0 < 16) return null; const mid = []; for (let x = x0 + Math.floor((x1 - x0) * 0.12); x <= x1 - Math.floor((x1 - x0) * 0.12); x += 3) if (h[x] > 0) mid.push(h[x]); if (mid.length < 4) return null; mid.sort((p, q) => p - q); const mx = mid[mid.length >> 1]; if (!(mx > 0)) return null;      // chiều cao chuẩn = trung vị chiều cao thân (không lấy điểm cao nhất vì cần lấy điện và hộp thiết bị trên mái làm mũi dài giả)
    const span = x1 - x0 + 1, mPerPx = lenM / span, one = (from, dir) => { let k = 0; while (k < span * 0.25 && h[from + dir * k] / mx < 0.97) k++; const NL = clamp(k * mPerPx, 2, Math.min(0.25 * lenM, 18)), r = new Float32Array(NOSE_N + 1); for (let i = 0; i <= NOSE_N; i++) { const kk = Math.min(span - 1, Math.round(NL / mPerPx * i / NOSE_N)); r[i] = clamp(h[from + dir * kk] / mx, 0.3, 1); } r[NOSE_N] = 1; return { NL, r }; };
    return { head: one(x1, -1), tail: one(x0, 1), bodyR: Hfull > 0 ? Math.min(1, mx / Hfull) : 0 };      // bodyR: chiều cao thân (trung vị) trên chiều cao cả ảnh; ảnh có ụ/cần lấy điện trên mái thì thân thật thấp hơn ảnh
  }
  const motionMem = new WeakMap(), DRAIN = 1.17, SLAB_LEN = 4.9;      // motionMem: track metres moved per drawn frame (per canvas), for the sleeper/clip blur
  const noseCache = new WeakMap();
  function noseOf(sp, lenM) {      // đọc kênh trong suốt của ảnh nhìn ngang một lần cho mỗi ảnh; không đọc được (không có DOM, ảnh bị chặn) thì null và vẽ tấm phẳng như cũ
    if (!sp || !sp.ready || !sp.img || !sp.meta || !(lenM > 0)) return null; if (noseCache.has(sp)) return noseCache.get(sp); let res = null;
    try { const m = sp.meta, W2 = Math.min(m.width, 6000), H2 = Math.max(8, Math.round(m.height * W2 / m.width)), cv2 = document.createElement('canvas'); cv2.width = W2; cv2.height = H2; const g = cv2.getContext('2d', { willReadFrequently: true }); g.drawImage(sp.img, 0, 0, m.width, m.height, 0, 0, W2, H2); const d = g.getImageData(0, 0, W2, H2).data, hh = new Float32Array(W2);
      for (let x = 0; x < W2; x++) { let y0 = -1; for (let y = 0; y < H2; y++) if (d[(y * W2 + x) * 4 + 3] > 60) { y0 = y; break; } hh[x] = y0 < 0 ? 0 : H2 - y0; }      // chiều cao tính từ đáy ảnh tới đường nét trên
      res = noseFromHeights(hh, lenM, H2); } catch (e) { res = null; }
    noseCache.set(sp, res); return res;
  }
  function draw(ctx, px, py, pw, ph, W, T, R) {
    const now = performance.now(), v = T.v, items = [];
    const L = W.line, S = root.Sim, M = T.M, LAY = root.Layout;
    // camera sau: toạ độ phản chiếu nên vùng toả đường của ga (trước vạch 1150 m, sau vạch 630 m) và ghi chữ X đảo phía; spread phải tính trong hệ toạ độ gốc
    const ADJ = ADJ0;
    const Lm2 = L.kmEnd * 1000; let physLoZ = -440 - T.x, physHiZ = Lm2 + 15 - T.x; const spreadF = LAY.spread, trackWF = (t, a, b) => LAY.trackW(t, a, b), XA = 1300, XB = 720; let FA = 1150, FB = 630;
    const detWF = (st, a, b) => LAY.detourX(st, a, b);      // đoạn vòng của đường chính (Sendai chiều xuống)
    const oppDetWF = (st, a, b) => LAY.oppDetourX(st, a, b);      // làn ngược chiều đi vòng (Sendai, chiều lên)
    const onDet = q => q.st.detour && !(q.stopHere && !q.m.mainStop && !q.st.ours.main);      // tàu chạy trên đường chính (thông qua hoặc đỗ ở đường chính) phải đi vòng; đỗ ở đường ngoài thì không
    const hour = ((W.trip.t0 + W.t) % 86400 + 86400) % 86400 / 3600;
    const day = smooth(5.3, 7.3, hour) * (1 - smooth(16.8, 19.0, hour)), night = 1 - day, dusk = Math.max(0, 1 - Math.abs(hour - 6.3) / 1.2) + Math.max(0, 1 - Math.abs(hour - 17.8) / 1.3);
    const inSnow = W.zones.some(z => z.kind === 'snow' && W.t >= z.tA && W.t <= z.tB && T.x >= z.s0 - 3000 && T.x < z.s1), rain = W.rainHere;
    const windy = W.zones.some(z => z.kind === 'wind' && W.t >= z.tA && W.t <= z.tB && T.x >= z.s0 - 25000 && T.x < z.s1 + 5000);
    const wx = rain ? 0.55 : inSnow ? 0.4 : 0, fogZ = rain ? 700 : inSnow ? 900 : 3500;
    const dirS = W.dir === 'up' ? -1 : 1;
    let sh = 0; if (W.eqkAt !== undefined && W.eqkActive) sh = 5 * Math.exp(-(W.t - W.eqkAt) / 40) + 0.8; if (W.shakeAt !== undefined && W.t - W.shakeAt < 4) sh = Math.max(sh, (W.shakeAmp || 4) * Math.exp(-(W.t - W.shakeAt) / 1.2));
    const sway = 0.1 * Math.sin(T.x / 90) * Math.min(1, v / 70) + (sh > 0.1 ? (Math.random() - 0.5) * sh * 0.05 : 0);
    const bob = Math.min(1, v / 80) * (Math.sin(now / 90) * 0.4) + (sh > 0.1 ? (Math.random() - 0.5) * sh * 2 : 0);
    const fovD = 45 + 22 * Math.min(1, Math.max(0, (v * 3.6 - 40) / 280)), c = { cx: px + pw / 2, hy: py + ph * 0.69, f: ph * (16 / 9) / (2 * Math.tan(fovD * Math.PI / 360)), camX: sway, pitch: bob - T.grade * 0.4, lane: 0, off: null };

    // ---- hình học phía trước: đường cong (độ lệch ngang theo khoảng cách) và cao độ tuyến so với mặt đất
    const latT = LAY.lateralTable(L, S, W.dir, T.x, ZF, STEP), elvT = LAY.elevTable(L, S, W.dir, T.x, ZF, STEP);
    const tab = (a, z) => { const f = Math.max(0, z) / STEP, i = Math.min(a.length - 2, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
    c.off = z => tab(latT, z); const elAt = z => tab(elvT, z);
    // ngã rẽ Yamagata ở Fukushima (junction fk, docs/14 §8e): hai đường rìa của ga kéo dài sang đông, ngã rẽ cách ga ~1,0 km; fkFollow: tuyến Yamagata đi theo hai đường rìa đó
    const fkQ = S.fkOf(W, T.x), fkOn = fkQ >= 0, fkL = z => S.fkLanes(W, T.x + z), fkFollow = S.fkFollows(W, T.x), fkZJ = fkOn ? S.sOfKm(L.meta.junctions[fkQ].km, W.dir, L.kmEnd) - T.x : 0, fkOm = fkOn, shr = z => !fkOm || (W.dir === 'down' ? z <= fkZJ : z >= fkZJ);      // fkOm: ngã rẽ có ga rìa (Omiya, Fukushima); shr: phía bốn đường còn song song (tới chỗ ray bắt đầu uốn cong): dùng giá lưới và cổng chung; qua đó mỗi tuyến một cổng riêng
    if (S.runCfg(W) || fkFollow) { const off0 = c.off; c.off = z => off0(z) + S.runStep(W, T.x + z); }      // ngã rẽ Akita chiều lên: vật thể trước ngã rẽ (khung đường mini) lệch ADJ so với khung đường chính Tohoku
    // nút giao Takasaki (junction xb, docs/16): đường Hokuriku lên đi theo đường nhánh dưới của ga rồi chui dưới cầu cạn Joetsu; đường của tuyến kia lệch cao độ so với đường ta theo dữ liệu cầu/nền của hai tuyến
    const XBK0 = 109.52, xbQ = S.xbOf(W), xbOn = xbQ >= 0, xbL = z => S.xbLanes(W, T.x + z), xbReal = W.dir;
    const xbZJ = xbOn ? S.sOfKm(L.meta.junctions[xbQ].km, W.dir, L.kmEnd) - T.x : 0, xbZC = xbOn ? S.sOfKm(XBK0, W.dir, L.kmEnd) - T.x : 0, xbTail = z => xbOn && (W.dir === 'down' ? z > xbZC : z < xbZC);      // xbZJ: vị trí ngã rẽ; xbZC: từ đây ra phía đông đường nhánh dưới do nút giao vẽ (không phải đường ga)
    let elvO = null; if (xbOn) { const Lo = S.lineOf(W.lineId === 'jts' ? 'hok' : 'jts'); elvO = LAY.elevTable(Lo, S, W.dir, S.sOfKm(S.kmOfS(T.x, W.dir, L.kmEnd), W.dir, Lo.kmEnd), ZF, STEP); }
    // đường Hokuriku lên (B): từ cầu cạn ga (9 m) hạ dần (~23‰) trong 300 m để chui dưới cầu Joetsu, rồi giữ ở mặt đất (2 m) tới khi đường xuống hạ kịp; Hokuriku xuống (A) còn trên cầu cạn tới mép cầu (struct hok)
    const elvT0 = elvT.slice(), xbBprof = z => LAY.ELEV.v - (LAY.ELEV.v - LAY.ELEV.g) * smooth(0, 1, (xbL(z).u + 200) / 300);
    // một mặt phẳng: đường Hokuriku lên cắt đồng mức qua hai đường chính Joetsu (không cầu cạn, không hạ độ cao)      // ta chạy trên B nên cao độ của ta hạ sớm hơn A
    let xbRedeck = null;      // vẽ lại mặt cầu cạn của ta đè lên các đường nằm dưới cầu (Hokuriku nhìn từ Joetsu)
    const dEl = () => 0;      // cao độ ray đường của tuyến KIA so với đường ta cùng km (m; dương = cao hơn)
    const elHok = z => W.lineId === 'jts' ? (elvO ? tab(elvO, z) : 0) : tab(elvT0, z), yB = () => 0;      // yB: ray đường B so với mặt ray của ta
    // lực ly tâm khi vào cong: camera dịch ngang nhẹ ra phía ngoài (độ cong làm mượt trên ±90 m nên vào/ra cong không bị giật). Không còn xoay cả khung hình (ctx.rotate khiến mọi nét vẽ ở đoạn cong chậm hẳn trên máy yếu)
    { const kapS = LAY.curvatureSmooth(L, S, W.dir, T.x, 90); c.camX -= clamp(kapS * v * v / 9.8 * 0.6, -0.35, 0.35); }

    // ---- các ga trong tầm nhìn: bố trí đường, vị trí đường dừng của ta
    const target = S.nextTarget(T), tIdx = T.phase === 'dwell' ? T.k : target;
    const sts = [];
    M.forEach((m0, i) => { const gs = m0.sOrig !== undefined ? m0.sOrig : m0.s, m = gs === m0.s ? m0 : Object.assign({}, m0, { s: gs }), d = gs - T.x, dm = m0.s - T.x; if (d < -(xbOn && L.stations[m0.i].lay === LAY.TKS ? 3300 : LAY.isFk(L.stations[m0.i].lay) ? 2300 : L.stations[m0.i].lay === LAY.OMA ? 3000 : 1000) || d > 3600) return;      // d: hình học ga (sân ga, toả đường) theo vị trí GỐC; dm: vạch dừng thật của tàu (có thể lùi lại khi chờ ghép)      // giữ ga tới 1 km phía sau để ghi chữ X lúc rời ga không biến mất sớm
       const key = W.lineId + ':' + m.i + ':' + W.dir + (W.termPick && W.termPick[m.i] !== undefined ? ':t' + W.termPick[m.i] : ''); const st = stCache[key] || (stCache[key] = LAY.station(L.stations[m.i].lay || '2-2-0', W.dir, LAY.pickOf(L.stations[m.i], m.i, W))); sts.push({ m, i, d, dm, st, stopHere: !!(m.stop || T.forced === i || (i === T.k && T.phase !== 'end')),   // ga vừa dừng (kể cả dừng khẩn không có lịch) vẫn giữ đường sân ga cho tới khi tàu rời hẳn
         isT: i === tIdx }); });
    for (const q of sts) if (q.stopHere && !q.m.mainStop && !(fkFollow && LAY.isFk(q.st.code))) { const o = q.st.ours, w = LAY.laneW(o, T.x, q.m.s, fkFollow); if (o.chain || (o.own ? w > 0 : true)) c.lane += LAY.laneOf(o, T.x, q.m.s, w, spreadF(T.x, q.m.s, q.st.code, W.dir), XA, XB); }      // đường của ta thuộc nhóm đường chính ngược chiều (ga cuối): đi qua ghi chữ X
    for (const q of sts) if (onDet(q)) c.lane += detWF(q.st, T.x, q.m.s);
    c.lane += S.runLane(W, T.x);      // ngã rẽ Akita chiều lên: tàu mini chạy làn ngược chiều (đường chính xuống) tới ghi chéo 's' của Morioka
    if (xbOn && W.lineId === 'hok' && xbReal === 'up') {
      if (S.kmOfS(T.x, W.dir, L.kmEnd) >= XBK0) { if (xbL(0).u < 3000) c.lane = xbL(0).B + S.runLane(W, T.x); }      // + runLane: khung Omiya (fkStep) dich moi vat +a0 phia Hokuriku nen camera cung phai +a0; chỉ ghi đè quanh ngã rẽ và ga Takasaki (tới 3 km phía tây ngã rẽ); xa hơn giữ làn đường dừng của ga đang tới
      else { const qT = sts.find(q => q.st.code === LAY.TKS && !(q.stopHere && !q.m.mainStop)), o = qT && qT.st.tracks.find(t => t.tks === 5); if (o) { const w = trackWF(o, T.x, qT.m.s); c.lane += LAY.laneOf(o, T.x, qT.m.s, w, spreadF(T.x, qT.m.s, qT.st.code, W.dir), XA, XB); } }
    }
    const hasSingle = !!(L.single && L.single.length);
    const oppAt0 = z => { let x = ADJ; for (const q of sts) x += (q.st.opp - ADJ) * spreadF(T.x + z, q.m.s, q.st.code, W.dir); return hasSingle ? x * (1 - S.singleEff(W, T.x + z)) : x; };      // làn ngược chiều chưa tính đoạn vòng
    // ---- Omagari (switchback): mạng đường riêng (Layout.om*), toạ độ tương đối so với đường của ta; khung ĐẾN (A) chắn cuối phía trước, khung ĐI (B) chắn cuối sau lưng
    const omQ = LAY.OMA && W.sw ? sts.find(q => q.st.code === LAY.OMA) : null, omOn = !!omQ, omW = omOn ? W.sw : null, omPk = omOn ? { i: LAY.omPkCode(omW.ph, omW.lane) } : null;
    const omBase = omOn ? omW.sM - T.x : 0, omUz = z => omW.ph === 'A' ? LAY.OMU.buf - (z - omBase) : (z - omBase) + omW.ub, omZu = u => omW.ph === 'A' ? omBase + LAY.OMU.buf - u : omBase + u - omW.ub;      // u: khoảng cách tới chắn cuối theo đường (m); z: độ sâu trước camera
    if (omOn) { if (omW.ph === 'A') { physHiZ = Math.min(physHiZ, omZu(0)); FA = 560; FB = 80; } else { physLoZ = Math.max(physLoZ, omZu(0)); FA = omW.ub + 40; FB = 400; } }      // FA/FB: cửa sổ hạ tầng ga (cổng dây điện, tường, vùng ga) khớp với đoạn ga thật (hết ở ghi gộp), không kéo dài hạ tầng đôi ra đoạn đường đơn
    const omPW = z => omOn ? LAY.smooth(omBase - omQ.st.pb - 60, omBase - omQ.st.pb, z) * (1 - LAY.smooth(omBase + omQ.st.pf, omBase + omQ.st.pf + 60, z)) : 0, spQ = (q, z) => omOn && q === omQ ? omPW(z) : LAY.spreadC(T.x + z, q.m.s, q.st.code, W.dir);      // bề rộng nền theo sân ga chỉ trong phạm vi sân ga thật của Omagari
    const omOppT = z => LAY.omRelOther(W.dir, omPk, Math.max(0, omUz(z))), omOpp = z => { const t = omOppT(z); return Math.max(-9.5, Math.min(9.5, t)) * (1 - LAY.smooth(9.5, 20, Math.abs(t))); };      // once the other line is far (> 20 m) the corridor (slab, fence, gantry) shrinks back to our own track; the far line gets its own gantries below      // omOppT: vị trí thật của làn kia (ray, dây điện); omOpp: kẹp ±9,5 m cho bề rộng nền, hàng rào, cổng đỡ dây (không kéo giãn khi hai đường tách hẳn)
    const omZr = (u0, u1) => { const a = omZu(u0), b = omZu(u1); return a < b ? [a, b] : [b, a]; };
    const oppAtX = z => { let x = oppAt0(z); for (const q of sts) if (q.st.oppDet) x += oppDetWF(q.st, T.x + z, q.m.s); return x; };
    const fkSide = z => fkFollow && (W.dir === 'down' ? z > fkZJ : z < fkZJ);      // phía đường Yamagata của ngã rẽ Fukushima (khung đường của ta); phía kia là khung đường chính Tohoku
    const oppAt = omOn ? omOpp : fkFollow ? (z => fkSide(z) ? oppAtX(z) + (S.fkOwnOpp(W, T.x + z) - ADJ) * (hasSingle ? 1 - S.singleEff(W, T.x + z) : 1) : oppAtX(z)) : oppAtX;   // đoạn đường đơn: đường ngược chiều nhập vào đường ta   // đường thông qua ngược chiều (nơi tàu ngược chiều chạy)
    const mainX = z => { let x = 0; for (const q of sts) if (q.st.detour) x += detWF(q.st, T.x + z, q.m.s); return x; };      // làn đường chính của ta (0, trừ đoạn vòng Sendai)
    const camX = z => c.lane - (c.off ? c.off(Math.max(0, z)) : 0);      // X của camera trong khung vật thể tại độ sâu z (proj: X − lane + off): khung đường Akita/Yamagata có off ≠ 0 nên so với c.lane trực tiếp là sai
    const fxOpp = z => { const xo = oppAt(Math.max(0, z)); return xo + (camX(z) > xo ? 1.85 : -1.85); };      // mép gần camera của tàu ngược chiều (thân vẽ nhìn ngang) theo vị trí đường ngược chiều thật tại z, không cố định ADJ nên không lệch khỏi đường ray gần ga
    const inWideZone = z => sts.some(q => LAY.SUPW.has(q.st.code) && LAY.spread(T.x + z, q.m.s, q.st.code, W.dir) > 0.004);      // Shin-Osaka: đoạn hai đường chính giãn/co ngoài vùng ga: giá lưới (gable → truss), không dùng tay đòn đơn dài
    const onPlat = z => sts.some(q => z > q.d - q.st.pb - 15 && z < q.d + q.st.pf + 15), inStationZone = (za, zb) => { const qs = sts.filter(q => zb > q.d - (FA + 50) && za < q.d + (FB + 20)); return qs.length ? { st: { extent: [Math.min(...qs.map(q => q.st.extent[0])), Math.max(...qs.map(q => q.st.extent[1]))] } } : null; };   // hợp các ga trong tầm (ga vừa qua và ga sắp tới)

    const inTun = S.inTunnel(W, T.x);
    ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    ctx.save();
    const P = (X, Y, Z) => proj(c, X, Y, Z), PG = (X, Y, Z) => proj(c, X, Y - elAt(Z), Z);     // PG: vật nằm trên mặt đất (thấp hơn mặt ray khi tuyến đi trên cao)
    // bỏ hình không nhìn thấy (30/12/2026): nhỏ dưới ~4 px² hoặc nằm hẳn ngoài khung (chừa 300 px cho khung nghiêng theo đường cong); card đồ hoạ yếu tốn theo SỐ hình nhiều hơn số điểm ảnh
    const qL = px - 300, qR = px + pw + 300, qB = py + ph + 300;
    const quad = (a, b, d, e, fill) => { if (Math.abs((d[0] - a[0]) * (e[1] - b[1]) - (d[1] - a[1]) * (e[0] - b[0])) < 8 || (a[0] < qL && b[0] < qL && d[0] < qL && e[0] < qL) || (a[0] > qR && b[0] > qR && d[0] > qR && e[0] > qR) || (a[1] > qB && b[1] > qB && d[1] > qB && e[1] > qB)) return; ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(e[0], e[1]); ctx.closePath(); ctx.fill(); };
    // lưới điểm lấy mẫu chung theo khoảng cách: mọi dải/tường dùng cùng điểm nên khớp nhau kể cả ở đường cong gấp (không lệch hàng mét như khi mỗi dải tự chia)
    // lưới mịn để đường cong của ghi (dịch ngang vài mét trên 60–150 m) không bị thành các đoạn thẳng nối nhau
    const zgrid = []; { let z = ZN; while (z < ZF) { zgrid.push(z); z += z < 60 ? 4 : z < 200 ? 8 : z < 600 ? 14 : z < 1400 ? 30 : 80; } zgrid.push(ZF); }
    const zsteps = (z0, z1) => { if (z1 <= z0) return [z0]; const a = [z0]; for (const g of zgrid) if (g > z0 + 0.5 && g < z1 - 0.5) a.push(g); a.push(z1); return a; };
    // dải nằm ngang theo chiều dài (bám đường cong): xa(z), xb(z) là X hai mép tại khoảng cách z; Y cố định
    // wall segments fixed to the track (6 m, 24 m beyond 200 m), so their edges move past instead of hanging at a set distance ahead of the train
    const wsteps = (lo, hi) => { const a = [lo]; for (const [S_, from, to] of [[6, lo, Math.min(hi, 200)], [24, Math.max(lo, 200), hi]]) for (let k = Math.ceil((T.x + from) / S_), z = k * S_ - T.x; z < to; k++, z = k * S_ - T.x) if (z > a[a.length - 1] + 0.05) a.push(z); a.push(hi); return a; };
    const strip = (xa, xb, Y0, z0, z1, fill) => { const zs = zsteps(Math.max(z0, zMin), Math.min(z1, zLim)); if (zs.length < 2) return; const Y = typeof Y0 === 'function' ? Y0 : () => Y0; ctx.fillStyle = fill; ctx.beginPath(); zs.forEach((z, k) => { const p = P(xa(z), Y(z), z); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); for (let k = zs.length - 1; k >= 0; k--) { const p = P(xb(zs[k]), Y(zs[k]), zs[k]); ctx.lineTo(p[0], p[1]); } ctx.closePath(); ctx.fill(); };
    // tường đứng dọc theo chiều dài ở X(z), từ Y0 đến Y1
    const wall = (xf, Y0f, Y1f, z0, z1, fill) => { const zs = zsteps(Math.max(z0, zMin), Math.min(z1, zLim)); if (zs.length < 2) return; const Y0 = typeof Y0f === 'function' ? Y0f : () => Y0f, Y1 = typeof Y1f === 'function' ? Y1f : () => Y1f; ctx.fillStyle = fill; ctx.beginPath(); zs.forEach((z, k) => { const p = P(xf(z), Y1(z), z); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); for (let k = zs.length - 1; k >= 0; k--) { const p = P(xf(zs[k]), Y0(zs[k]), zs[k]); ctx.lineTo(p[0], p[1]); } ctx.closePath(); ctx.fill(); };
    const fadeA = Z => clamp(1.15 - Z / fogZ, 0.12, 1);
    const km = z => S.kmOfS(T.x + z, W.dir, L.kmEnd), biomeAt = z => S.biomeAt(L, km(z)), kindAt = z => S.tunnelKindAt(L, km(z));
    // cảnh thật OpenStreetMap (world.js) nếu đã có dữ liệu tại đây: toà nhà đúng vị trí, rừng/ruộng/nước theo lớp phủ đất; không thì phong cảnh sinh ngẫu nhiên theo vùng
    const WD = root.World, wdOurs = W.dir === 'up' ? -4.3 : 0, wdOn = !!(WD && WD.has(W.lineId, W.dir, L.kmEnd, T.x));
    const landCls = (z, e) => { const sd = WD.toSD(W.dir, L.kmEnd, T.x, z, e, wdOurs); return WD.landAt(W.lineId, sd[0], sd[1]); };
    const CLS_TREE = 'fsep', CLS_FIELD = 'a', CLS_NONE = 'hcizwmr';
    const rgbOf = s => s.match(/\d+/g).map(Number);

    // trạng thái hầm: zExit = khoảng cách tới cửa ra khi đang ở trong hầm; zLim = chân trời vẽ hiện tại (trong hầm cắt ở cửa ra, phần ngoài hầm vẽ riêng trong khung cửa ra)
    let zExit = null; for (const [k0, k1] of S.tunnelSpans(L)) { const a = S.sOfKm(k0, W.dir, L.kmEnd), b = S.sOfKm(k1, W.dir, L.kmEnd), lo = Math.min(a, b), hi = Math.max(a, b); if (T.x >= lo && T.x <= hi) zExit = hi - T.x; }
    let zLim = zExit !== null ? zExit : ZF, zMin = ZN, sink = null;
    // cửa hầm sắp tới (khi đang ở ngoài hầm): cắt mọi thứ ở mặt cửa hầm; phần bên trong hầm vẽ riêng qua khung cửa
    let entryZ = null, entryEnd = ZF; if (zExit === null) for (const [k0, k1] of S.tunnelSpans(L)) { const a = S.sOfKm(k0, W.dir, L.kmEnd), b = S.sOfKm(k1, W.dir, L.kmEnd), z = Math.min(a, b) - T.x; if (z > ZN && z < ZF && (entryZ === null || z < entryZ)) { entryZ = z; entryEnd = Math.max(a, b) - T.x; } }
    if (entryZ !== null) zLim = entryZ;
    let entry2 = null, entry2End = ZF; if (zExit !== null) for (const [k0, k1] of S.tunnelSpans(L)) { const a = S.sOfKm(k0, W.dir, L.kmEnd), b = S.sOfKm(k1, W.dir, L.kmEnd), z = Math.min(a, b) - T.x; if (z > zExit + 0.5 && z < ZF && (entry2 === null || z < entry2)) { entry2 = z; entry2End = Math.max(a, b) - T.x; } }      // dang o trong ham: cua ham ke tiep (hai ham lien nhau) hien ra trong khung cua ra
    const top = mixc([6, 12, 24], [92, 160, 224], day), hor = root.Sky ? root.Sky.horStr(hour) : mixc([14, 24, 42], [183, 214, 240], day);
    let gb = biomeAt(60);
    if (wdOn) { const cl = [landCls(60, 40), landCls(60, -40), landCls(150, 60)].map(x => String.fromCharCode(x || 0)); const ct = k => cl.filter(x => k.includes(x) && x !== '\0').length; if (ct('hci') >= 2) gb = 'urban'; else if (ct('fsepw') >= 2) gb = 'mountain'; else if (ct('aog') >= 1) gb = 'field'; }
    const gcol0 = inSnow ? [214, 222, 232] : gb === 'urban' ? [58, 62, 66] : gb === 'mountain' ? [34, 62, 40] : [64, 96, 52];
    // nền đất cố định màu xi măng / đá dăm đúng trong đoạn hàng rào của ga (từ đầu rào tới cuối rào, cùng hằng số FA/FB với tường rào; chuyển êm 60 m nằm bên trong đoạn rào), không đổi theo quần xã xung quanh
    let gwS = 0; for (const q of sts) gwS = Math.max(gwS, LAY.smooth(q.d - FA, q.d - FA + 60, 0) * (1 - LAY.smooth(q.d + FB - 60, q.d + FB, 0)));
    const gcol = gwS > 0 ? [0, 1, 2].map(k => gcol0[k] + ([inSnow ? 214 : 82, inSnow ? 222 : 84, inSnow ? 232 : 84][k] - gcol0[k]) * gwS) : gcol0;
    // ---- nền: bầu trời, núi, mặt đất, sương mù (dùng cho phong cảnh thường và cho phần nhìn ra ngoài qua cửa hầm)
    const closedQ = root.StnRoof && zExit === null ? root.StnRoof.closedAt(L, sts, 0) : null;      // camera dang trong ga mai kin: khong mua, tuyet, nang xuyen mai
    const skyO = root.Sky ? { x: px - 60, y: py - 60, w: pw + 120, top: py, y1: py + ph + 60, hy: c.hy, cx: c.cx, az: LAY.bearingAt(L, S, W.dir, T.x), ppd: c.f * Math.PI / 180, flip: false, hour, day, night, dusk, rain: !!rain, snow: !!inSnow, indoor: !!closedQ, seed: W.trip.t0, now, storm: root.Sky.storm(W, T, s2 => LAY.bearingAt(L, S, W.dir, s2)) } : null, SHW = skyO && !closedQ ? root.Sky.shadow(skyO) : null;      // một bộ tham số bầu trời/ánh sáng cho cả khung hình (Sky.draw, grade, rays, glare, rim, shadow)
    const S3on = !!root.Scenery3D && root.Scenery3D.want();      // cảnh vật xung quanh bằng Three.js: thay núi xa, mặt đất, dải OSM và nhà/cây; hạ tầng vẫn do đây vẽ
    let s3Clip = null;
    const backdrop = () => {
    if (root.Sky) root.Sky.draw(ctx, skyO);
    else {
    const g = ctx.createLinearGradient(0, py - 40, 0, c.hy + 4); g.addColorStop(0, mixc(rgbOf(top), [70, 78, 90], wx)); g.addColorStop(1, mixc(rgbOf(hor), [110, 118, 128], wx));
    ctx.fillStyle = g; ctx.fillRect(px - 60, py - 60, pw + 120, ph + 120);
    if (dusk > 0.05 && wx < 0.3) { ctx.fillStyle = 'rgba(255,140,60,' + Math.min(0.35, dusk * 0.3) + ')'; ctx.fillRect(px - 60, c.hy - 60, pw + 120, 70); }
    if (night > 0.4 && wx < 0.5) { ctx.fillStyle = 'rgba(255,255,255,' + (0.7 * (night - 0.4)) + ')'; for (let i = 0; i < 40; i++) ctx.fillRect(px + hash(i * 17) * pw, py + hash(i * 31 + 7) * (c.hy - py - 8), 1.2, 1.2); }
    }
    // núi xa (đường chân trời) theo cảnh quan phía trước
    const bFar = biomeAt(4000), hillH = bFar === 'mountain' ? 34 : bFar === 'urban' ? 8 : 14;
    if (!S3on) {      // núi xa 2D (khi dùng cảnh Three.js thì để Three.js vẽ)
    ctx.fillStyle = mixc([24, 36, 54], [76, 104, 124], day * (1 - wx * 0.5)); const rp = []; ctx.beginPath(); ctx.moveTo(px - 60, c.hy + 4);
    for (let x = px - 60; x <= px + pw + 68; x += 6) { const sx = x + T.x * 0.002 * dirS; const hh = hillH * (0.5 + 0.5 * Math.sin(sx / 47) * Math.sin(sx / 113 + 1.3)) + hillH * 0.25 * Math.sin(sx / 19); const yy = c.hy + 4 - Math.max(2, hh); ctx.lineTo(x, yy); rp.push(x, yy); }
    ctx.lineTo(px + pw + 68, c.hy + 4); ctx.closePath(); ctx.fill(); if (root.Sky) root.Sky.rim(ctx, skyO, rp);
    }

    // ---- mặt đất
    const gg = ctx.createLinearGradient(0, c.hy, 0, py + ph); gg.addColorStop(0, mixc([14, 20, 27], rgbOf(mixc([gcol[0] * 0.8, gcol[1] * 0.85, gcol[2] * 0.9], gcol, 0)), day * (1 - wx * 0.35)) ); gg.addColorStop(1, mixc([8, 12, 16], gcol, day * (1 - wx * 0.3)));
    ctx.fillStyle = gg; ctx.fillRect(px - 60, c.hy + 3, pw + 120, py + ph - c.hy + 60);
    if (S3on) root.Scenery3D.draw(ctx, { lamp: S.lampOn(W, T) ? Math.min(1, Math.max(0.55, night * (1 - wx * 0.2), zExit !== null ? 0.9 : 0)) : 0, lampVis: inSnow ? 420 : rain ? 700 : 1e9, px, py, pw, ph, c, el: elAt, Tx: T.x, L, S, dir: W.dir, lineId: W.lineId, day, night, dusk, wx, inSnow: !!inSnow, fogZ, hor: rgbOf(hor), zClip: zExit, clip: s3Clip, WD, wdOn, dO: wdOurs });
    // sương mù/thời tiết kéo màu đường chân trời xuống mặt đất xa
    if (!S3on) { const fg = ctx.createLinearGradient(0, c.hy, 0, c.hy + 60); fg.addColorStop(0, mixc(rgbOf(hor), [110, 118, 128], wx)); fg.addColorStop(1, 'rgba(0,0,0,0)'); ctx.globalAlpha = 0.55; ctx.fillStyle = fg; ctx.fillRect(px - 60, c.hy + 2, pw + 120, 60); ctx.globalAlpha = 1; }
    if (root.Sky && !S3on) root.Sky.fog(ctx, { x: px - 60, w: pw + 120, top: py, hy: c.hy, cx: c.cx, az: LAY.bearingAt(L, S, W.dir, T.x), ppd: c.f * Math.PI / 180, hour, day, rain: !!rain, k: bFar === 'mountain' ? 1 : bFar === 'urban' ? 0.3 : 0.7, now });

    };
    // mặt cầu rộng thêm để chứa đường nhánh / đường chính của tuyến cha khi còn sát đường ta (< 28 m), thu lại êm khi chúng tách xa
    const jw = o => Math.max(0, Math.min(1, (28 - Math.abs(o)) / 6));
    const xr = z => { const base = Math.max(0, oppAt(z)) + 2.9; let x = base; for (const q of sts) { x = Math.max(x, lerp(base, q.st.extent[1] + 0.4, spQ(q, z))); for (const t of q.st.tracks) if (!t.main && !(t.tks === 5 && xbTail(z)) && !(omOn && q === omQ) && !(t.fkr && !t.omr && fkOn && !shr(z))) { const w = trackWF(t, T.x + z, q.m.s); if (w > 0.002) x = Math.max(x, LAY.trackX(t, T.x + z, q.m.s) + 2.9); } } if (xbOn && xbTail(z)) { const bb = xbL(z).B; if (bb > 0.3) x = Math.max(x, lerp(base, bb + 2.9, jw(bb))); } const tl = xbOn ? [] : S.trunkLanes(W, T.x + z), o = tl.length ? Math.max(...tl) : 0; if (o > 0.3) x = Math.max(x, lerp(base, o + 2.9, jw(o))); return x; };      // theo vị trí thật của từng đường tuyến kia (branchDeltas), không giả định cặp đường ở o và o + ADJ
    const xl = z => { const base = Math.min(0, oppAt(z)) - 2.9; let x = base; for (const q of sts) { x = Math.min(x, lerp(base, q.st.extent[0] - 0.4, spQ(q, z))); for (const t of q.st.tracks) if (!t.main && !(t.tks === 5 && xbTail(z)) && !(omOn && q === omQ) && !(t.fkr && !t.omr && fkOn && !shr(z))) { const w = trackWF(t, T.x + z, q.m.s); if (w > 0.002) x = Math.min(x, LAY.trackX(t, T.x + z, q.m.s) - 2.9); } } if (xbOn && xbTail(z)) { const bb = xbL(z).B; if (bb < -0.3) x = Math.min(x, lerp(base, bb - 2.9, jw(bb))); } const tl = xbOn ? [] : S.trunkLanes(W, T.x + z), o = tl.length ? Math.min(...tl) : 0; if (o < -0.3) x = Math.min(x, lerp(base, o - 2.9, jw(o))); return x; };
    if (R && R.dumpCor) R.dumpCor({ xl, xr, oppAt, sts, spQ });      // kiểm tra thủ công: lấy hàm mép hành lang
    if (zExit === null) backdrop();
    // ---- dải tranh phong cảnh OSM hai bên (strips.js): thay các khối nhà 3D rời rạc; chỉ vẽ khi đã có dữ liệu và không ở trong hầm
    const useStrips = wdOn && !!root.Strips;
    if (zExit === null && useStrips && !S3on) root.Strips.draw(ctx, { WD, lid: W.lineId, dir: W.dir, kmEnd: L.kmEnd, dO: wdOurs, Tx: T.x, c, el: elAt, CAMH, MIR, f: c.f, px, pw, zStart: 4, zEnd: 3000, lite: !!R.tile, tile: !!R.tile, edge: (side, z) => side > 0 ? Math.max(xr(z), 0) : Math.max(-xl(z), 0),
      tunnel: z => S.structAt(L, km(z)) === 't', alpha: z => fadeA(z), t: day * (1 - wx * 0.4) });

    // ---- cầu (sông bên dưới) và cầu cạn: bản mặt cầu bê tông rộng ra theo sân ga, lan can và gờ bệ
    if (zExit === null) {
      let deckPoly = null; const runs = []; let prev = null; for (let z = 0; z <= ZF; z += 20) { const k = S.structAt(L, km(z)); if (k === prev) runs[runs.length - 1][1] = z + 20; else { runs.push([z, z + 20, k]); prev = k; } }
      const colTop = mixc([22, 26, 32], [150, 156, 160], day * (1 - wx * 0.35)), colSide = mixc([14, 16, 20], [104, 110, 116], day * (1 - wx * 0.35)), colDeck = mixc([20, 24, 28], [112, 116, 118], day * (1 - wx * 0.35));
      // thick concrete parapet on viaducts outside stations (26/12): 2 m (1/5 of a 10 m pole), inner face where the station walls are (1 m outside the poles); the deck widens to carry it
      const WZ = sts.map(q => S.stationWall(L, L.stations[q.m.i]) ? [q.d - FA, q.d + FB] : [q.d - q.st.pb, q.d + q.st.pf]), WIN = 1.0 + S.FENCE_OFF, WTH = 0.5, WH = 2.0;
      const walled = z => !omOn && !WZ.some(([a, b]) => z > a && z < b), ext = z => walled(z) && 'vb'.includes(S.structAt(L, km(z))) ? WIN + WTH : 0;
      const parapet = (a, b) => { const lo = Math.max(a, ZN, physLoZ), hi = Math.min(b, ZF, physHiZ); if (hi <= lo) return; const zs = wsteps(lo, hi), dk = day * (1 - wx * 0.3);
        for (let i = 0; i + 1 < zs.length; i++) { const u = zs[i], v2 = zs[i + 1], zm = (u + v2) / 2; if (v2 <= u) continue; const k = Math.floor((T.x + zm) / 6);      // k: 6 m panel number, fixed to the track
          items.push({ z: zm, fn: () => { for (const side of [1, -1]) { const e = z => side > 0 ? xr(z) + WIN : xl(z) - WIN, ea = e(u), eb = e(v2), th = side * WTH, wI = lampSky ? lampSky.I(((ea + eb) / 2 - lampAx(zm)) * 0.55, WH * 0.5, zm, lampWk) * lampLvl * (side > 0 ? 1 : 0.6) : 0, seed = k * 31 + (side > 0 ? 0 : 977), tone = (hash(seed) - 0.5) * 12;
            const face = mixc([22, 26, 30], [106 + tone, 108 + tone, 106 + tone], dk), cap = mixc([30, 34, 40], [140 + tone, 142 + tone, 140 + tone], dk);
            quad(P(ea, 0, u), P(eb, 0, v2), P(eb, WH, v2), P(ea, WH, u), wI > 0.01 ? lampSky.shade(face, wI, 4) : face); quad(P(ea, WH, u), P(eb, WH, v2), P(eb + th, WH, v2), P(ea + th, WH, u), wI > 0.01 ? lampSky.shade(cap, wI, 4) : cap);
            if (u > lo && u < 220) { const j = u + 0.12, ej = e(j); quad(P(ea, 0, u), P(ej, 0, j), P(ej, WH, j), P(ea, WH, u), 'rgba(0,0,0,.4)'); quad(P(ea, WH, u), P(ej, WH, j), P(ej + th, WH, j), P(ea + th, WH, u), 'rgba(0,0,0,.3)'); }      // joint between panels
            if (zm < 130) for (let n = 0; n < 3; n++) { const h = m => hash(seed + n * 7 + m * 131), za = k * 6 - T.x + h(1) * 5.3, zb2 = za + 0.06 + h(2) * 0.3; if (za < u || zb2 > v2) continue; const bot = WH - 0.35 - h(3) * 1.6, x0 = e(za), x1 = e(zb2);      // rain streaks running down from the top
              quad(P(x0, bot + 0.25 * h(5), za + (zb2 - za) * 0.35), P(x1, bot, za + (zb2 - za) * 0.6), P(x1, WH, zb2), P(x0, WH, za), 'rgba(0,0,0,' + (0.07 + h(4) * 0.13).toFixed(2) + ')'); } } } }); } };
      // river below only where OpenStreetMap has water under the track; the 'b' stretches of the structure data are placed at random [I] and are not a sign of water. Drawn before every deck so the decks paint over it
      if (wdOn) { const wet = z => [-25, 0, 25].filter(e => landCls(z, e) === 119).length >= 2, col = mixc([10, 22, 34], [66, 104, 132], day * (1 - wx * 0.4));      // 119 = 'w'
        let a = null; for (let k = Math.ceil(T.x / 20), z = k * 20 - T.x; ; k++, z = k * 20 - T.x) { const on = z < ZF && wet(z + 10) && S.structAt(L, km(z + 10)) !== 't'; if (on && a === null) a = z; else if (!on && a !== null) { strip(() => -70, () => 70, q => 0.05 - elAt(q), a, z, col); a = null; } if (z >= ZF) break; } }
      for (const [za, zb, k] of runs) {
        if (k === 'v' || k === 'b') { const cuts = [za, ...WZ.flat().filter(z => z > za && z < zb).sort((a, b) => a - b), zb], parts2 = [];
          for (let i = 0; i + 1 < cuts.length; i++) { const a = cuts[i], b = cuts[i + 1]; if (b > a) parts2.push([a, b, walled((a + b) / 2)]); }
          for (const [a, b, out] of parts2) { const e = out ? WIN + WTH : 0, xlo = z => xl(z) - e, xro = z => xr(z) + e; strip(xlo, xro, -0.02, a, b, colDeck); for (const xf of [xro, xlo]) { if (!out) wall(xf, 0, 1.0, a, b, colTop); wall(xf, -1.4, 0, a, b, colSide); } if (out) parapet(a, b); }
          const zmid = (za + zb) / 2, urban = wdOn ? [landCls(zmid, 40), landCls(zmid, -40)].some(v => 'hci'.includes(String.fromCharCode(v || 0)) && v) : biomeAt(zmid) === 'urban';
          { const pc = mixc([16, 18, 22], [118, 122, 124], day * (1 - wx * 0.35)), pc2 = mixc([12, 14, 18], [88, 92, 96], day * (1 - wx * 0.35)); for (let kk = Math.ceil((T.x + Math.max(za, ZN + 2)) / 30), zp = kk * 30 - T.x; zp < Math.min(zb, 900); kk++, zp = kk * 30 - T.x) { const zq = zp; items.push({ z: zq, fn: () => { const xa = Math.min(xl(zq), xr(zq)), xb = Math.max(xl(zq), xr(zq)), hw = 0.7, hd = 1.2, yb = -elAt(zq), yt = -2.6;      // hai tru duoi hai mep mat cau + xa mu (dam ngang) duoi mat cau, moi 30 m; chi ve phan nam ngoai hinh chieu mat cau (khong nhin xuyen mat cau) nen thay duoc o doan cong
            if (!deckPoly) { const Lp = [], Rp = []; for (let zz = ZN + 0.5; zz <= 1300; zz += zz < 200 ? 6 : 24) { Lp.push(P(xl(zz) - ext(zz), -0.02, zz)); Rp.push(P(xr(zz) + ext(zz), -0.02, zz)); } deckPoly = Lp.concat(Rp.reverse()); }
            ctx.save(); ctx.beginPath(); ctx.rect(px - 20, py - 20, pw + 40, ph + 40); ctx.moveTo(deckPoly[0][0], deckPoly[0][1]); for (const pt of deckPoly) ctx.lineTo(pt[0], pt[1]); ctx.closePath(); ctx.clip('evenodd');
            for (const cx of [xa + 1.6, xb - 1.6]) { quad(P(cx - hw, yb, zq - hd), P(cx + hw, yb, zq - hd), P(cx + hw, yt, zq - hd), P(cx - hw, yt, zq - hd), pc); quad(P(cx - hw, yb, zq - hd), P(cx - hw, yb, zq + hd), P(cx - hw, yt, zq + hd), P(cx - hw, yt, zq - hd), pc2); quad(P(cx + hw, yb, zq - hd), P(cx + hw, yb, zq + hd), P(cx + hw, yt, zq + hd), P(cx + hw, yt, zq - hd), pc2); }
            quad(P(xa, yt, zq - hd), P(xb, yt, zq - hd), P(xb, -1.4, zq - hd), P(xa, -1.4, zq - hd), pc); ctx.restore(); } }); } }
          if (k === 'v' && urban) for (const [a, b, out] of parts2) for (const xf of out ? [z => xr(z) + WIN, z => xl(z) - WIN] : [xr, xl]) wall(xf, out ? WH : 1.0, 3.4, a, b, day > 0.4 ? 'rgba(190,212,226,.20)' : 'rgba(80,110,140,.2)');      // tấm chắn ồn trong suốt trên cầu cạn khu dân cư
        }
      }
      if (fkOn && !fkFollow) {      // Fukushima: hai đường A, B tách khỏi hành lang cầu cạn đường chính thì có mặt cầu + lan can riêng (như cầu cạn đường chính); đoạn còn nằm trong hành lang dùng chung mặt cầu của hành lang
        const gapAt = z => Math.abs(fkL(z).A - fkL(z).B), outC = (f, z) => f(z) - 3.2 > xr(z) + 0.3 || f(z) + 3.2 < xl(z) - 0.3;
        for (const [za, zb, k] of runs) if (k === 'v' || k === 'b') { const lo = Math.max(za, W.dir === 'down' ? fkZJ : -1e9, ZN), hi = Math.min(zb, W.dir === 'down' ? 1e9 : fkZJ, ZF); if (hi <= lo) continue;
          for (const key of ['A', 'B']) { const f = z => fkL(z)[key], g = z => fkL(z)[key === 'A' ? 'B' : 'A']; let seg = null;
            for (let z = lo; z <= hi + 10; z += 10) { const zz = Math.min(z, hi), o = outC(f, zz) && z <= hi; if (o && seg === null) seg = zz; if ((!o || z >= hi) && seg !== null) { const s0 = seg, s1 = Math.min(zz, hi); seg = null; if (s1 > s0) {
                strip(q => f(q) - 2.9, q => f(q) + 2.9, -0.02, s0, s1, colDeck);
                for (const sd of [1, -1]) { const inner = Math.sign(g(s0) - f(s0)) === sd; const x = q => f(q) + sd * 2.9; if (inner) { let zc = s1; for (let q = s0; q <= s1; q += 10) if (Math.abs(f(q) - g(q)) < 8) { zc = q; break; } if (zc > s0 + 1) { wall(x, 0, 1.0, s0, zc, colTop); wall(x, -1.4, 0, s0, zc, colSide); } } else { wall(x, 0, 1.0, s0, s1, colTop); wall(x, -1.4, 0, s0, s1, colSide); } } } } if (z >= hi) break; } } }
      }
      if (xbOn && W.lineId === 'jts') xbRedeck = () => { for (const [za, zb, k] of runs) if (k === 'v') { const xlo = z => xl(z) - ext(z), xro = z => xr(z) + ext(z), low = z => ext(z) ? 0 : 1.0; strip(xlo, xro, -0.02, za, zb, colDeck); for (const [xf, xo] of [[xr, xro], [xl, xlo]]) { wall(xf, 0, low, za, zb, colTop); wall(xo, -1.4, 0, za, zb, colSide); } } };
    }

    // ---- cầu cạn Joetsu phía trên đường Hokuriku (nhìn từ Hokuriku): một mặt cầu rộng phủ cả hai đường chính Joetsu (docs/16), cao hơn đường ta dEl(z) m; trụ cầu 30 m một cái, bỏ trụ nào nằm sát đường Hokuriku (không đụng cột dầm)
    if (false) {
      const Lj = S.lineOf('jts'), vOk = z => (W.dir === 'down' ? z > xbZJ : z < xbZJ) && S.structAt(Lj, S.kmOfS(T.x + z, W.dir, L.kmEnd)) === 'v', kk = day * (1 - wx * 0.35), cTop = mixc([22, 26, 32], [150, 156, 160], kk), cSide = mixc([14, 16, 20], [104, 110, 116], kk), cUnder = mixc([10, 12, 16], [74, 78, 82], kk), cPier = mixc([18, 20, 24], [128, 130, 128], kk);
      const edge = sg => z => { const l = xbL(z); return sg > 0 ? Math.max(l.jD, l.jU) + 2.9 : Math.min(l.jD, l.jU) - 2.9; };
      const runs = []; for (let z = ZN; z <= ZF; z += 20) { if (vOk(z)) { if (runs.length && runs[runs.length - 1][1] >= z - 0.1) runs[runs.length - 1][1] = z + 20; else runs.push([z, z + 20]); } }
      for (const [za, zb] of runs) { const eL = edge(1), eR = edge(-1);
        strip(eR, eL, z => dEl(z) - 1.4, za, zb, cUnder); strip(eR, eL, z => dEl(z) - 0.02, za, zb, cTop);
        for (const ef of [eL, eR]) { wall(ef, z => dEl(z) - 1.4, z => dEl(z), za, zb, cSide); wall(ef, z => dEl(z), z => dEl(z) + 1.0, za, zb, cTop); } }
      for (let k = Math.ceil((T.x + ZN) / 30), z = k * 30 - T.x; z < ZF; k++, z = k * 30 - T.x) { if (z < ZN || !vOk(z)) continue; const l = xbL(z), ya = -elAt(z), yt = dEl(z) - 1.4;
        for (const x of [edge(1)(z) - 1.6, edge(-1)(z) + 1.6]) { if ([l.A, l.B].some(h => Math.abs(h - x) < 5.2)) continue; items.push({ z, fn: () => { quad(P(x - 0.9, ya, z), P(x + 0.9, ya, z), P(x + 0.9, yt, z), P(x - 0.9, yt, z), cPier); } }); } }
    }
    // ---- đường ray và đá dăm (theo đường cong); các đường của ga toả ra từ đường chính
    const snowTr = inSnow && zExit === null, ballast = snowTr ? mixc([78, 84, 98], [238, 243, 250], day) : mixc([20, 24, 28], [88, 88, 84], day * (1 - wx * 0.3));      // trời tuyết: đá dăm phủ tuyết mỏng, chỉ còn thanh ray đen lộ ra
    const rg = skyO ? root.Sky.railGlint(skyO) : 0, railC = rg > 0.02 ? 'rgba(' + [208, 216, 226].map((v, i) => Math.round(v + ([255, 214, 160][i] - v) * rg)).join(',') + ',.92)' : 'rgba(208,216,226,.9)';      // ray ánh lên màu nắng khi nhìn về phía mặt trời thấp
    // tấm bê tông nằm DƯỚI lớp đá dăm, rộng từ chân hàng rào trái tới chân hàng rào phải (S.slabAt: nền đất, ngoài vùng ga); lớp đá dăm có tà vẹt vẽ đè lên như ở ga và cầu, không đổi
    const slabAtZ = z => S.slabAt(L, km(z), !!inStationZone(z, z)), slabCol = mixc([40, 44, 48], [142, 142, 136], day * (1 - wx * 0.3)), FOFF = 1.0 + S.FENCE_OFF;
    const slabBase = (z0, z1) => {
      z0 = Math.max(z0, zMin); z1 = Math.min(z1, zLim); if (z1 <= z0 || zExit !== null) return; const col = snowTr ? mixc([70, 78, 90], [226, 232, 240], day) : slabCol;
      let a = z0, cur = slabAtZ(a);
      for (let z = (Math.floor(z0 / 20) + 1) * 20; ; z += 20) { const end = z >= z1, zz = end ? z1 : z, sl = end ? cur : slabAtZ(zz);
        if (end || sl !== cur) { if (cur) strip(q => xl(q) - FOFF, q => xr(q) + FOFF, 0, a, zz, col); a = zz; cur = sl; }
        if (end) break; }
    };
    // ---- mặt đường (mẫu B + D, docs/data/track_texture_candidates.html): đoạn nền đất = đá dăm + tà vẹt bê tông dự ứng lực (dài 2,4 m, cách 0,6 m, kẹp ray); đoạn cầu cạn / cầu / hầm = tấm bê tông (rộng 2,34 m, dài 4,9 m, khe ngang, kẹp ray cách 0,625 m) trên bệ bê tông
    const slabRuns = []; { let a = null; for (let z = Math.max(0, zMin); z <= ZF + 20; z += 20) { const k = S.structAt(L, km(z)), is = k === 'b' || k === 't' || k === 'v'; if (is && a === null) a = z; else if (!is && a !== null) { slabRuns.push([a, z]); a = null; } } if (a !== null) slabRuns.push([a, ZF + 20]); }
    const inSlab = z => { for (const r of slabRuns) if (z >= r[0] && z < r[1]) return true; return false; };
    const splitSlab = (z0, z1) => { const bal = [], sl = []; let c = z0; for (const [a, b] of slabRuns) { if (b <= z0 || a >= z1) continue; const lo = Math.max(a, z0), hi = Math.min(b, z1); if (lo > c) bal.push([c, lo]); sl.push([lo, hi]); c = hi; } if (c < z1) bal.push([c, z1]); return { bal, sl }; };
    const dk = day * (1 - wx * 0.3), sleeperC = snowTr ? 'rgba(' + (day > 0.5 ? '226,232,240' : '92,100,116') + ',.92)' : mixc([46, 48, 52], [150, 148, 142], dk).replace('rgb', 'rgba').replace(')', ',.96)'), clipC = snowTr ? 'rgba(60,66,78,.8)' : 'rgba(14,14,16,.7)';
    const deckC = snowTr ? mixc([62, 70, 82], [214, 220, 230], day) : mixc([26, 28, 32], [67, 67, 65], dk), panelC = snowTr ? mixc([74, 82, 94], [232, 237, 244], day) : mixc([44, 46, 50], [101, 101, 97], dk);
    // slab sections (26/12): darker concrete, rusty rail body, darker shiny head; ground sections keep railC
    const slabHead = rg > 0.02 ? 'rgba(' + [156, 162, 170].map((v, i) => Math.round(v + ([255, 214, 160][i] - v) * rg)).join(',') + ',.92)' : 'rgba(156,162,170,.92)', rustC = mixc([52, 44, 40], [84, 66, 54], day);
    // how sharp a repeating detail of period p may be drawn: 1 = fully, 0 = blurred into a flat band (avoids the wagon-wheel effect)
    let mv = motionMem.get(ctx);
    if (!mv || mv.T !== T || now - mv.now > 400) mv = { T, x: T.x, now, d: v / 60 }; else { const st = Math.abs(T.x - mv.x); mv.d = st > 200 ? v / 60 : mv.d + (st - mv.d) * 0.25; mv.x = T.x; mv.now = now; }
    motionMem.set(ctx, mv);
    const sharp = p => Math.max(0, Math.min(1, (0.5 - mv.d / p) / 0.2)), rnd = n => { const q = Math.sin(n * 127.1 + 311.7) * 43758.5453; return q - Math.floor(q); };
    const ballastStrip = (xf, z0, z1, alpha, yf, pass) => {      // pass 0: đá dăm và nền bê tông; pass 1: tấm bê tông + khe (vẽ SAU nền của mọi đường để các đường cắt nhau không bị nền tối đè lên tấm sáng của đường kia)
      z0 = Math.max(z0, zMin); z1 = Math.min(z1, zLim); if (z1 <= z0) return; const al = alpha == null ? 1 : alpha, bc = ballast.replace('rgb', 'rgba').replace(')', ',' + al + ')'), sp = splitSlab(z0, z1);
      if (pass !== 1) for (const [a, b] of sp.bal) strip(z => xf(z) - 2.1, z => xf(z) + 2.1, yf || 0, a, b, bc);
      for (const [a, b] of sp.sl) { if (pass !== 1) strip(z => xf(z) - 2.1, z => xf(z) + 2.1, yf || 0, a, b, deckC.replace('rgb', 'rgba').replace(')', ',' + al + ')')); if (pass === 0) continue; strip(z => xf(z) - 1.17, z => xf(z) + 1.17, yf ? z => yf(z) + 0.05 : 0.05, a, b, panelC.replace('rgb', 'rgba').replace(')', ',' + al + ')'));
        for (let k = Math.ceil((T.x + a) / 4.9), z = k * 4.9 - T.x; z < Math.min(b, 90); k++, z = k * 4.9 - T.x) { const X = xf(z), yo = (yf ? yf(z) : 0) + 0.05, p = P(X - 1.17, yo, z), q = P(X + 1.17, yo, z), d = P(X + 1.17, yo, z + 0.08), e = P(X - 1.17, yo, z + 0.08); if (d[1] - q[1] < 0.3 && z > 30) continue; quad(p, q, d, e, snowTr ? 'rgba(90,98,112,.55)' : 'rgba(0,0,0,.4)'); } }      // khe giữa hai tấm (cứ 4,9 m)
    };
    const railStrip = (xf, z0, z1, sleepers, yf) => {
      z0 = Math.max(z0, zMin); z1 = Math.min(z1, zLim); if (z1 <= z0) return;
      if (sleepers) { const ga = ctx.globalAlpha, aS = sharp(0.6), aC = sharp(0.625); ctx.globalAlpha = ga * aS;
        if (aS > 0) for (let k = Math.ceil((T.x + z0) / 0.6), z = k * 0.6 - T.x; z < Math.min(z1, 90); k++, z = k * 0.6 - T.x) { if (inSlab(z)) continue; const X = xf(z), yo = yf ? yf(z) : 0, p = P(X - 1.2, yo, z), q = P(X + 1.2, yo, z), d = P(X + 1.2, yo, z + 0.2), e = P(X - 1.2, yo, z + 0.2); if (q[1] - d[1] < 0.35 && z > 25) continue; quad(p, q, d, e, sleeperC);
          if (z < 28) for (const sx of [-GAUGE / 2, GAUGE / 2]) { const c0 = P(X + sx - 0.11, yo + 0.04, z + 0.03), c1 = P(X + sx + 0.11, yo + 0.04, z + 0.03), c2 = P(X + sx + 0.11, yo + 0.04, z + 0.17), c3 = P(X + sx - 0.11, yo + 0.04, z + 0.17); quad(c0, c1, c2, c3, clipC); } }
        ctx.globalAlpha = ga * aC;
        if (slabRuns.length && aC > 0) for (let k = Math.ceil((T.x + z0) / 0.625), z = k * 0.625 - T.x; z < Math.min(z1, 28); k++, z = k * 0.625 - T.x) { if (!inSlab(z)) continue; const X = xf(z), yo = (yf ? yf(z) : 0) + 0.06; for (const sx of [-GAUGE / 2, GAUGE / 2]) { const c0 = P(X + sx - 0.12, yo, z), c1 = P(X + sx + 0.12, yo, z), c2 = P(X + sx + 0.12, yo, z + 0.16), c3 = P(X + sx - 0.12, yo, z + 0.16); quad(c0, c1, c2, c3, clipC); } } ctx.globalAlpha = ga; }      // tà vẹt PC cách 0,6 m (nền đất) / kẹp ray trên tấm bê tông cách 0,625 m
      const up = d => yf ? z => yf(z) + d : d, rail = (sx, hw, y, a, b, col) => strip(z => xf(z) + sx - hw, z => xf(z) + sx + hw, up(y), a, b, col);
      const sp = snowTr ? { bal: [[z0, z1]], sl: [] } : splitSlab(z0, z1);
      for (const sx of [-GAUGE / 2, GAUGE / 2]) { for (const [a, b] of sp.bal) rail(sx, 0.075, 0.15, a, b, snowTr ? 'rgba(14,16,20,.97)' : railC); for (const [a, b] of sp.sl) { rail(sx, 0.075, 0.15, a, b, rustC); rail(sx, 0.033, 0.152, a, b, slabHead); } }
    };
    // drawn between the road surface and the rails: blurred sleeper/clip bands, then random darker/lighter patches, then drain covers (slab only, outside stations)
    const trackDetail = list => {
      const aS = sharp(0.6), aC = sharp(0.625), sl = rgbOf(snowTr ? (day > 0.5 ? 'rgb(226,232,240)' : 'rgb(92,100,116)') : mixc([46, 48, 52], [150, 148, 142], dk)), bandC = mixc(rgbOf(ballast), sl, 1 / 3).replace('rgb', 'rgba').replace(')', ',' + (1 - aS).toFixed(3) + ')');
      const spans = list.map(([xf, z0, z1, , yf]) => ({ xf, yf, lo: Math.max(z0, zMin, physLoZ), hi: Math.min(z1, zLim, physHiZ) })).filter(o => o.hi > o.lo);
      for (const o of spans) { const sp = splitSlab(o.lo, o.hi), up = d => o.yf ? z => o.yf(z) + d : d, band = (dx, hw, y, a, b, col) => { if (b > a) strip(z => o.xf(z) + dx - hw, z => o.xf(z) + dx + hw, up(y), a, b, col); };
        if (aS < 1) for (const [a, b] of sp.bal) { band(0, 1.2, 0.012, a, Math.min(b, 90), bandC); for (const sx of [-GAUGE / 2, GAUGE / 2]) band(sx, 0.11, 0.04, a, Math.min(b, 28), 'rgba(14,14,16,' + ((1 - aS) * 0.17).toFixed(3) + ')'); }
        if (aC < 1) for (const [a, b] of sp.sl) for (const sx of [-GAUGE / 2, GAUGE / 2]) band(sx, 0.12, 0.06, a, Math.min(b, 28), 'rgba(14,14,16,' + ((1 - aC) * 0.18).toFixed(3) + ')'); }
      // patches: 5 per 6 m per track, fixed to the track; batched into one path per tone and distance band
      const CELL = 6, FAR = 220, light = 0.6 + 0.4 * day, batch = new Map();
      for (const o of spans) { const seed = o.xf === oppAt ? 500 : 0, end = Math.min(o.hi, FAR);
        for (let k = Math.floor((T.x + o.lo) / CELL); k * CELL - T.x < end; k++) for (let j = 0; j < 5; j++) {
          const h = i => rnd(k * 13 + j * 101 + seed + i * 7.3), z = k * CELL + h(1) * CELL - T.x, len = 1 + h(2) * 2.5;
          if (z < o.lo || z + len > end) continue;
          const slab = inSlab(z), half = slab ? 1.05 : 1.9, w = 0.25 + h(3) * 0.65, mx = o.xf(z) + (h(4) * 2 - 1) * (half - w / 2), dark = h(5) < 0.55, far = z < 140 ? 1 : z < 180 ? 0.75 : 0.25, Y = (o.yf ? o.yf(z) : 0) + (slab ? 0.055 : 0.01);
          const al = (slab ? 0.09 : 0.19) * far * light, col = dark ? 'rgba(0,0,0,' + al.toFixed(3) + ')' : 'rgba(255,255,255,' + (al * 0.55).toFixed(3) + ')';
          let q = batch.get(col); if (!q) batch.set(col, q = []); q.push([P(mx - w * 0.2, Y, z), P(mx + w * 0.35, Y, z + len * 0.15), P(mx + w / 2, Y, z + len * 0.8), P(mx - w / 2, Y, z + len)]); } }
      const fillQuads = (quads, col) => { ctx.fillStyle = col; ctx.beginPath(); for (const q of quads) { ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); } ctx.fill(); };
      for (const [col, quads] of batch) fillQuads(quads, col);
      // drain covers: one per slab, centred between the rails; skipped where another track passes closer than 2.3 m (turnouts)
      const used = new Map(), frames = [], holes = [], hf = DRAIN / 2, ins = DRAIN * 0.12;
      for (const o of spans) for (let k = Math.ceil((T.x + o.lo + hf - SLAB_LEN / 2) / SLAB_LEN); ; k++) { const zc = k * SLAB_LEN + SLAB_LEN / 2 - T.x; if (zc + hf > Math.min(o.hi, FAR)) break;
        if (!inSlab(zc) || inStationZone(zc, zc)) continue; const X = o.xf(zc), Y = (o.yf ? o.yf(zc) : 0) + 0.056; let near = used.get(k); if (!near) used.set(k, near = []); if (near.some(u => Math.abs(u - X) < 2.3)) continue; near.push(X);
        const box = (h, a, b, y) => [P(X - h, y, a), P(X + h, y, a), P(X + h, y, b), P(X - h, y, b)], f = box(hf, zc - hf, zc + hf, Y); if (f[0][1] - f[3][1] < 0.6) continue;
        frames.push(f); holes.push(box(hf - ins, zc - hf + ins, zc + hf - ins, Y + 0.001)); }
      if (frames.length) { fillQuads(frames, snowTr ? mixc([92, 100, 112], [212, 218, 228], day) : mixc([40, 42, 46], [140, 140, 134], dk)); fillQuads(holes, mixc([10, 11, 13], [34, 34, 32], day)); }
    };
    const drawTracks = (zFrom) => {
      const ours0 = () => 0, zf = zFrom || ZN, parts = [[ours0, zf, ZF, 1], [oppAt, zf, ZF, zExit === null ? 0.95 : 1]], low = [], lowTo = (xbOn && W.lineId === 'jts' && zExit === null) ? low : parts;
      if (fkFollow) { const a1 = zExit === null ? 0.95 : 1; parts.splice(0, 2, [ours0, zf, fkZJ, 1], [ours0, fkZJ, ZF, 1], [oppAt, zf, fkZJ, a1], [oppAt, fkZJ, ZF, a1]); }      // Yamagata: đổi khung tại ngã rẽ (ray của ta bên đường Yamagata bị đẩy +15 m so với bên đường chính): cắt tại ngã rẽ để không có đoạn ray nhảy ngang
      if (xbOn && W.lineId === 'hok') { const role = xbReal === 'up' ? ours0 : oppAt; for (const p of parts) { if (p[0] !== role) continue; if (W.dir === 'down') p[2] = Math.min(p[2], xbZJ); else p[1] = Math.max(p[1], xbZJ); } }      // Hokuriku: sau ngã rẽ đường chính Joetsu (đường ngược chiều của đường chính xuống / đường chính của chiều lên) không còn là đường của ta; thay bằng đường Hokuriku lên (vẽ riêng)
      for (const jc of L.meta.junctions || []) { const sj = S.sOfKm(jc.km, W.dir, L.kmEnd) - T.x; let a = W.dir === 'down' ? sj : sj - 3200, b = W.dir === 'down' ? sj + 3200 : sj;
        if (jc.run) { if (W.dir === 'down') a += 0.5; else b -= 0.5; }      // cờ run: đầu đoạn nằm đúng ngã rẽ thì chưa được cộng độ lệch khung (runStep) nên giật ngang 4,3 m; lùi vào 0,5 m
        if (b > zf && a < ZF) { const cl = trunkClip(sj, a, b, zf); if (!cl) continue; [a, b] = cl; }      // trong hầm: đường của nhánh kia bị khối đá che cho tới chỗ hai vỏ hầm nhập
        if (b > zf && a < ZF) { if (jc.xb && W.lineId === 'jts') lowTo.push([z => xbL(z).A, Math.max(zf, a), Math.min(ZF, b), 0.95, dEl]); else if (jc.fk && !fkFollow) { for (const k of ['A', 'B']) parts.push([z => fkL(z)[k], Math.max(zf, a), Math.min(ZF, b), 0.95, null]); } else parts.push(...S.branchDeltas(W, jc).map(dl => [z => S.trunkOff(W, T.x + z) + dl, Math.max(zf, a), Math.min(ZF, b), 0.95, jc.xb ? dEl : null])); } }       // đường chính của tuyến cha (Tohoku / Joetsu); nút giao Takasaki: Hokuriku xuống (A) rời đường chính, Hokuriku lên (B) vẽ riêng bên dưới
      if (xbOn) lowTo.push([z => xbL(z).B, W.dir === 'down' ? Math.max(zf, xbZC) : zf, W.dir === 'down' ? ZF : Math.min(ZF, xbZC), 0.95, yB]);      // đường nhánh dưới kéo dài = Hokuriku lên: phẳng bên phải đôi đường Joetsu rồi sang trái chui dưới cầu và hội tụ với Hokuriku xuống
      { const cutsM = [], cutsO = []; for (const q of sts) { const dt = q.st.detour, od = q.st.oppDet; if (dt) cutsM.push([q.d + dt.z0, q.d + dt.zEnd]); if (od) cutsO.push([q.d + od.zA, q.d + od.zB]); }      // Sendai: đoạn đường chính (chiều xuống: của ta; chiều lên: làn ngược chiều) giữa chỗ rẽ vào đường ngoài và chỗ trả về không có ray
        if (cutsM.length || cutsO.length) { const cutOf = (m0, cuts) => { let segs = [[m0[1], m0[2]]]; for (const [ca, cb] of cuts) segs = segs.flatMap(([x, y]) => (cb <= x || ca >= y) ? [[x, y]] : [[x, Math.min(y, ca)], [Math.max(x, cb), y]].filter(g => g[1] > g[0])); return segs.map(([x, y]) => [m0[0], x, y, m0[3]].concat(m0.slice(4))); }; const ps = parts.slice(); parts.length = 0; for (const p of ps) parts.push(...(p[0] === ours0 ? cutOf(p, cutsM) : p[0] === oppAt ? cutOf(p, cutsO) : [p])); } }      // cắt theo VAI TRÒ của từng đoạn (làn của ta / làn ngược chiều): ở khung Yamagata sau ngã rẽ parts có 4 đoạn nên cách cũ (parts[0], parts[1]) cắt nhầm đường của ta
      { const rc = S.runCfg(W); if (rc) { const zj = rc.sj - T.x, pre = (a, b) => [a, Math.min(b, zj - 0.5)], post = (a, b) => [Math.max(a, zj), b], np = [];      // ngã rẽ Akita chiều lên: đường mini (trước ngã rẽ) nhập vào đường chính XUỐNG; đường chính lên và xuống của Tohoku (khung T) chỉ có từ ngã rẽ trở đi; làn thứ hai của đường mini trước ngã rẽ không có
        for (const p of parts) { if (p[0] === ours0) { for (const f of [pre, post]) { const [a, b] = f(p[1], p[2]); if (b > a) np.push([p[0], a, b].concat(p.slice(3))); } } else np.push(p); } parts.length = 0; parts.push(...np); } }
      const dblSpans = (z0, z1, zj) => { const out = []; let st = null; for (let z = Math.floor(z0 / 25) * 25; z <= z1 + 25; z += 25) { const mini = W.dir === 'down' ? z > zj : z < zj, ok = mini && Math.abs(z - zj) > 350 && S.singleEff(W, T.x + z) < 0.999; if (ok && st === null) st = Math.max(z, z0); if ((!ok || z > z1) && st !== null) { const e = Math.min(z, z1); if (e > st) out.push([st, e]); st = null; } } return out; };      // đoạn đường đôi ở phía mini (Akita: Omagari – Akita km 586–600): làn ngược chiều vẫn có ray, chỉ bỏ 350 m đầu sau ngã rẽ và đoạn đường đơn
      { const rj = S.runJn(W); if (rj) { const zj = rj.sj - T.x, np = [];      // ngã rẽ Akita (mọi chiều, cả camera sau): làn ngược chiều của đường mini chỉ có tới ngã rẽ, không tách thành đường thứ hai rẽ theo nhánh
        for (const p of parts) { if (p[0] === oppAt) { const [a, b] = W.dir === 'down' ? [p[1], Math.min(p[2], zj)] : [Math.max(p[1], zj), p[2]]; if (b > a) np.push([p[0], a, b].concat(p.slice(3))); for (const [a2, b2] of dblSpans(p[1], p[2], zj)) np.push([p[0], a2, b2].concat(p.slice(3))); } else np.push(p); } parts.length = 0; parts.push(...np); } }
      for (const q of sts) for (const lk of LAY.linksOf(q.st, false)) { if (!lk.det) continue; const zc = q.d + lk.z; if (zc + lk.len < zf || zc > ZF) continue; const lx = t => t.main ? (t === q.st.oppT ? oppAt0 : () => 0) : z => LAY.trackX(t, T.x + z, q.m.s), fa = lx(lk.a), fb = lx(lk.b), sm = u => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); }; parts.push([z => lerp(fa(z), fb(z), sm((z - zc) / lk.len)), Math.max(zf, zc), zc + lk.len, 0.95]); }      // ghi nối của đoạn vòng Sendai: có đá dăm và tà vẹt như đường ga
      for (const q of sts) for (const t of q.st.tracks) { if (t.main || t.in0 === undefined) continue; let za = q.d - t.in0, zb = q.d + t.out0 + (t.len2 || t.len); if (xbOn && t.tks === 5) { if (W.dir === 'down') zb = Math.min(zb, xbZC); else za = Math.max(za, xbZC); } if (fkOn && t.fkr) { if (W.dir === 'down') zb = t.omr ? fkZJ : Math.min(zb, fkZJ); else za = t.omr ? fkZJ : Math.max(za, fkZJ); } if (zb < ZN || za > ZF) continue; parts.push([z => LAY.trackX(t, T.x + z, q.m.s), Math.max(zf, za), zb, 0.95]); }      // mỗi đường ga chỉ tồn tại giữa điểm tách và điểm nhập (hình chữ Y)
      if (omOn) { parts.length = 0; const mer = LAY.OMU.merge[1], spl = LAY.OMU.split[0], en = LAY.OMU.end, ez = omZr(0, en), a0 = Math.max(zf, ez[0]), b0 = Math.min(ZF, ez[1]);
        if (b0 > a0) parts.push([ours0, a0, b0, 1]);
        for (const [u0, u1] of [[0, mer], [spl, LAY.OMU.endOpp]]) { const r = omZr(u0, u1), a = Math.max(zf, r[0]), b = Math.min(ZF, r[1]); if (b > a) parts.push([omOppT, a, b, 0.95]); }
        { const r = omZr(LAY.OMU.xo[0], LAY.OMU.xo[1]), a = Math.max(zf, r[0]), b = Math.min(ZF, r[1]); if (b > a) parts.push([z => LAY.omRelTrack(W.dir, omPk, 'X', omUz(z)), a, b, 0.95]); } }      // Omagari: đường của ta, làn còn lại (hai đường ga / đường kia của cặp song song), ghi chéo
      slabBase(Math.max(zf, physLoZ), Math.min(ZF, physHiZ));
      if (low.length) { for (const [xf, z0, z1, a, yf] of low) ballastStrip(xf, Math.max(z0, physLoZ), Math.min(z1, physHiZ), a, yf); trackDetail(low); for (const [xf, z0, z1, , yf] of low) railStrip(xf, Math.max(z0, physLoZ), Math.min(z1, physHiZ), true, yf); if (xbRedeck) xbRedeck(); }      // Joetsu: đường Hokuriku (thấp hơn) vẽ trước rồi mặt cầu cạn đè lên: đi dưới cầu thì bị che
      for (const pass of [0, 1]) for (const [xf, z0, z1, a, yf] of parts) ballastStrip(xf, Math.max(z0, physLoZ), Math.min(z1, physHiZ), a, yf, pass);
       // đá dăm trước: đường nhánh không còn đè lên ray đường chính; đường ray dừng ở chắn cuối đường
      trackDetail(parts);
      for (const [xf, z0, z1, , yf] of parts) railStrip(xf, Math.max(z0, physLoZ), Math.min(z1, physHiZ), true, yf);
      // ghi chữ X (hai ghi bắt chéo) nối đường ta và đường ngược chiều ở hai đầu mỗi ga
      for (const q of sts) for (const xv of LAY.xovers(L.stations[q.m.i], W.dir, false)) { const zc = q.d + xv.z; if (fkFollow && q.st.code === LAY.FUK && !xv.g && fkSide(zc + 75)) continue; if (zc + 150 < zf || zc > ZF) continue; const sm = u => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); }, xt = q.st.oppDet && q.st.oppDet.loop ? z => oppAt(z) - LAY.oppDetourX(q.st, T.x + z, q.m.s) * (1 - q.st.oppDet.k(z - q.d)) : oppAt, a = [z => lerp(0, xt(z), sm((z - zc) / 150)), z => lerp(xt(z), 0, sm((z - zc) / 150))];
        for (const k of LAY.xoLines(xv)) railStrip(a[k], Math.max(zc, physLoZ), Math.min(zc + 150, physHiZ), false); }
      // ghi nối đường nhánh dưới với đường chính lên (Takasaki, 3 ghi trong hình): mỗi ghi là một đường chéo ngắn giữa hai làn
      for (const q of sts) for (const lk of LAY.linksOf(q.st, false)) { if (lk.det) continue; const zc = q.d + lk.z; if (zc + lk.len < zf || zc > ZF) continue; const lx = t => t.main ? (t === q.st.oppT ? oppAt : () => 0) : z => LAY.trackX(t, T.x + z, q.m.s), fa = lx(lk.a), fb = lx(lk.b), sm = u => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t); };
        railStrip(z => lerp(fa(z), fb(z), sm((z - zc) / lk.len)), Math.max(zc, physLoZ), Math.min(zc + lk.len, physHiZ), false); }
      // chắn cuối đường (giảm chấn) và tường chắn ở hai đầu tuyến (ga cuối): mọi đường ray đều kết thúc ở đây
      if (zExit === null) for (const zb of [physLoZ, physHiZ]) if (zb > ZN + 2 && zb < ZF) {
        const near = sts.filter(q => Math.abs(q.d - zb) < 1600), xs = [0, oppAt(zb)]; for (const q of near) for (const t of q.st.tracks) if (!t.main) xs.push(LAY.trackX(t, T.x + zb, q.m.s));
        const uniq = []; for (const x of xs) if (!uniq.some(u => Math.abs(u - x) < 1.2)) uniq.push(x);
        items.push({ z: zb, fn: () => { const steel = mixc([40, 30, 28], [150, 50, 40], day * (1 - wx * 0.3)), post = mixc([26, 28, 32], [96, 100, 104], day * (1 - wx * 0.3)), cb = mixc([22, 26, 30], [170, 174, 174], day * (1 - wx * 0.3));
          const xl0 = Math.min(...uniq) - 3.2, xr0 = Math.max(...uniq) + 3.2; quad(P(xl0, 0, zb + 4), P(xr0, 0, zb + 4), P(xr0, 4.6, zb + 4), P(xl0, 4.6, zb + 4), cb); quad(P(xl0, 4.6, zb + 4), P(xr0, 4.6, zb + 4), P(xr0, 4.9, zb + 4), P(xl0, 4.9, zb + 4), mixc([30, 34, 40], [206, 210, 210], day));
          for (const x of uniq) { quad(P(x - 1.1, 0.6, zb), P(x + 1.1, 0.6, zb), P(x + 1.1, 1.25, zb), P(x - 1.1, 1.25, zb), steel); quad(P(x - 1.05, 0, zb), P(x - 0.8, 0, zb), P(x - 0.8, 0.6, zb), P(x - 1.05, 0.6, zb), post); quad(P(x + 0.8, 0, zb), P(x + 1.05, 0, zb), P(x + 1.05, 0.6, zb), P(x + 0.8, 0.6, zb), post); quad(P(x - 1.1, 1.0, zb - 0.01), P(x + 1.1, 1.0, zb - 0.01), P(x + 1.1, 1.1, zb - 0.01), P(x - 1.1, 1.1, zb - 0.01), '#e8c93a'); } } });
      }
    };
    // khung cửa ra hầm: hầm thường là vòm; ga ngầm (Tokyo, Ueno của Tohoku) mở rộng bằng cả bề ngang sân ga
    // vỏ hầm hẹp ôm sát các đường ray: biên trái/phải = đường ngoài cùng (đường ngược chiều, đường ga, đường chính tuyến cha ở đoạn rẽ nhánh) ± chừa 2,7 m; rộng ra/hẹp lại theo ghi
    const TRUNK_SEP = 5.4;
    // trong hầm, đường/dây/cổng của nhánh kia bị khối đá che: chỉ còn đoạn hai đường đã sát nhau (độ lệch < TRUNK_SEP); trả null nếu không còn gì
    const trunkClip = (sj, a, b, zf) => { if (!(zExit !== null || S.inTunnel(W, T.x + sj))) return [a, b]; let lo = Infinity, hi = -Infinity; for (let z = Math.max(a, zf - 40); z <= Math.min(b, ZF); z += 15) if (Math.abs(S.trunkOff(W, T.x + z)) < TRUNK_SEP) { if (z < lo) lo = z; hi = z; } return lo === Infinity ? null : [Math.max(a, lo - 15), Math.min(b, hi + 15)]; };
    const spanMemo = new Map(), tunSpan = z => { const key = Math.round(z * 2); let r = spanMemo.get(key); if (r) return r; let lo = 0, hi = 0; const add = x => { if (x < lo) lo = x; if (x > hi) hi = x; }; add(oppAt(z));
      for (const jc of L.meta.junctions || []) { const sj = S.sOfKm(jc.km, W.dir, L.kmEnd) - T.x, a = W.dir === 'down' ? sj : sj - 3200, b = W.dir === 'down' ? sj + 3200 : sj; if (z >= a && z <= b) { const o = S.trunkOff(W, T.x + z); if (Math.abs(o) < TRUNK_SEP) for (const dl of S.branchDeltas(W, jc)) add(o + dl); } }      // hai vỏ hầm riêng (hướng A): vỏ của nhánh kia chỉ nhập vào khi hai đường đã sát nhau; khối đá giữa che đường của nhánh kia
      for (const q of sts) for (const t of q.st.tracks) { if (t.main || t.in0 === undefined) continue; const za = q.d - t.in0, zb = q.d + t.out0 + t.len; if (z >= za && z <= zb) add(LAY.trackX(t, T.x + z, q.m.s)); }
      r = [lo - 2.7, hi + 2.7]; spanMemo.set(key, r); return r; };
    const openingPoly = () => { if (zExit === null || zExit <= ZN) return null; const z = zExit, near = sts.filter(q => Math.abs(q.d - z) < 150 && q.st.extent), wide = near.length ? [Math.min(...near.map(q => q.st.extent[0])) - 0.8, Math.max(...near.map(q => q.st.extent[1])) + 0.8] : null, pts = [];
      if (!wide && S.tunnelWallAt(L, km(z))) { const [x0, x1] = tunSpan(z), xc = (x0 + x1) / 2, a0 = Math.asin(-3 / 5.5); for (let i = 0; i <= 28; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 28; pts.push(P(xc + Math.cos(a) * 5.5, 3 + Math.sin(a) * 5.5, z)); } }      // cua ra tron nhu cua vao (tuong chan + cua tron)
      else { const [x0, x1] = wide || tunSpan(z), h = wide ? 8.0 : 6.6, r = wide ? 1.4 : 1.6; pts.push(P(x1, 0, z)); for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 * i / 6; pts.push(P(x1 - r + Math.cos(a) * r, h - r + Math.sin(a) * r, z)); } for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + Math.PI / 2 * i / 6; pts.push(P(x0 + r + Math.cos(a) * r, h - r + Math.sin(a) * r, z)); } pts.push(P(x0, 0, z)); }
      return pts; };
    const polyPath = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
    const outItems = [];
    if (zExit !== null) {
      const op = openingPoly();
      // exit still far (> 2.6 km): the hole is a few px wide, so fill it flat instead of drawing sky + 3D scenery; nearer: render 3D only inside the hole's bounding box
      if (op) { ctx.save(); polyPath(op); ctx.clip();
        if (zExit > 2600) { ctx.fillStyle = mixc(rgbOf(hor), [110, 118, 128], wx); ctx.fill(); }
        else { const xs = op.map(p => p[0]), ys = op.map(p => p[1]), bx = Math.min(...xs) - 2, by = Math.min(...ys) - 2; s3Clip = { x: bx, y: by, w: Math.max(...xs) + 2 - bx, h: Math.max(...ys) + 2 - by }; backdrop(); s3Clip = null; }
        zLim = ZF; drawTracks(zExit); outItems.length = 0; zLim = zExit; ctx.restore(); }
    }
    if (zExit !== null) {   // lòng hầm: tường tối có khoét lỗ ở cửa ra (nhìn thấy phong cảnh bên ngoài), đèn trần (chỉ ở hầm đô thị và quanh ga ngầm; hầm vùng đồi núi không có đèn)
      const tw = ctx.createLinearGradient(0, py, 0, py + ph); tw.addColorStop(0, '#2a3038'); tw.addColorStop(0.5, '#0c0f13'); tw.addColorStop(1, '#1a1f26'); ctx.fillStyle = tw;
      const op = openingPoly(); ctx.beginPath(); ctx.rect(px - 60, py - 60, pw + 120, ph + 120); if (op) op.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.fill('evenodd');
      // vỏ hầm: hai vách thẳng đứng, vát góc, trần; chia theo khoảng cách để xa thì tối dần
      { const zE = Math.min(zExit, 900), xl = z => tunSpan(z)[0], xr = z => tunSpan(z)[1], lit = 0.5 + 0.5 * Math.max(night, 0.4), hasL = z => kindAt(z) === 'u' || sts.some(q => Math.abs(z - q.d) < 600),
          circ = !sts.some(q => Math.abs(q.d - zExit) < 150) && S.tunnelWallAt(L, km(zExit)), a0c = Math.asin(-3 / 5.5),      // circ: long ham mat cat tron R 5,5 m (cung kieu cua tron), thay hop chu nhat
          tube = (za, zb, g) => { const zs = [za, zb]; for (let k = zs.length - 2; k >= 0; k--) { const z0 = zs[k], z1 = zs[k + 1], s0_ = tunSpan(z0), s1_ = tunSpan(z1), c0 = (s0_[0] + s0_[1]) / 2, c1 = (s1_[0] + s1_[1]) / 2;
            for (let j = 0; j < 12; j++) { const aa = a0c + (Math.PI - 2 * a0c) * j / 12, ab = a0c + (Math.PI - 2 * a0c) * (j + 1) / 12, lv = Math.round(g - 4 + 12 * Math.abs(Math.cos((aa + ab) / 2)));
              quad(P(c0 + Math.cos(aa) * 5.5, 3 + Math.sin(aa) * 5.5, z0), P(c0 + Math.cos(ab) * 5.5, 3 + Math.sin(ab) * 5.5, z0), P(c1 + Math.cos(ab) * 5.5, 3 + Math.sin(ab) * 5.5, z1), P(c1 + Math.cos(aa) * 5.5, 3 + Math.sin(aa) * 5.5, z1), 'rgb(' + lv + ',' + (lv + 3) + ',' + (lv + 7) + ')'); } } };
        // brightness falls off smoothly with distance (headlight and cab light); segments are fixed to the tunnel, drawn far to near
        const fall = z => { const t = [[0, 1], [40, 0.86], [120, 0.6], [300, 0.42], [600, 0.34]]; for (let i = 1; i < t.length; i++) if (z <= t[i][0]) return lerp(t[i - 1][1], t[i][1], (z - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return 0.34; };
        const z0T = Math.max(ZN, zMin), segs = zE > z0T ? wsteps(z0T, zE) : [];
        for (let i = segs.length - 2; i >= 0; i--) { const a = segs[i], e = segs[i + 1]; if (e <= a) continue; const g = Math.round(60 * fall((a + e) / 2) * lit);
          if (circ) tube(a, e, g); else { wall(xl, 0, 4.8, a, e, 'rgb(' + (g + 6) + ',' + (g + 9) + ',' + (g + 13) + ')'); wall(xr, 0, 4.8, a, e, 'rgb(' + (g + 6) + ',' + (g + 9) + ',' + (g + 13) + ')');
          strip(z => xl(z), z => xl(z) + 1.5, 6.3, a, e, 'rgb(' + (g + 2) + ',' + (g + 4) + ',' + (g + 7) + ')'); strip(z => xr(z) - 1.5, z => xr(z), 6.3, a, e, 'rgb(' + (g + 2) + ',' + (g + 4) + ',' + (g + 7) + ')');
          strip(z => xl(z) + 1.5, z => xr(z) - 1.5, 6.3, a, e, 'rgb(' + (g - 4) + ',' + (g - 2) + ',' + (g + 1) + ')'); }}
        // water stains on both walls (random, so they cannot alias) and a lining joint every 12 m
        const onWall = (z, side, q) => { const s_ = tunSpan(z); if (!circ) return P(side ? s_[1] - 0.02 : s_[0] + 0.02, q * 5, z); const an = a0c + q * 1.25, a2 = side ? an : Math.PI - an; return P((s_[0] + s_[1]) / 2 + Math.cos(a2) * 5.48, 3 + Math.sin(a2) * 5.48, z); };
        for (let k = Math.ceil((T.x + z0T) / 6), z = k * 6 - T.x; z < Math.min(zE, 160); k++, z = k * 6 - T.x) for (const side of [0, 1]) for (let n = 0; n < 2; n++) { const h = m => hash(k * 53 + side * 977 + n * 11 + m * 131), za = z + h(1) * 4, zb2 = za + 0.6 + h(2) * 2.6; if (zb2 > zE) continue;
          const q0 = h(3) * 0.75, q1 = q0 + 0.06 + h(4) * 0.22, al = fall(za); const dq = q1 - q0, zz = f => za + (zb2 - za) * f, pts = [onWall(zz(0), side, q0 + dq * 0.5), onWall(zz(0.22), side, q0), onWall(zz(0.6), side, q0 + dq * 0.25 * h(6)), onWall(zz(1), side, q0 + dq * 0.6), onWall(zz(0.72), side, q1), onWall(zz(0.3), side, q1 - dq * 0.3 * h(7))];
          ctx.fillStyle = h(5) < 0.65 ? 'rgba(0,0,0,' + (0.2 * al).toFixed(2) + ')' : 'rgba(170,182,196,' + (0.09 * al).toFixed(2) + ')'; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
        const ring = z => { const s_ = tunSpan(z); if (circ) { const c0 = (s_[0] + s_[1]) / 2; return Array.from({ length: 13 }, (_, j) => { const an = a0c + (Math.PI - 2 * a0c) * j / 12; return P(c0 + Math.cos(an) * 5.49, 3 + Math.sin(an) * 5.49, z); }); } return [[s_[0], 0], [s_[0], 4.8], [s_[0] + 1.5, 6.3], [s_[1] - 1.5, 6.3], [s_[1], 4.8], [s_[1], 0]].map(([x, y]) => P(x, y, z)); };
        for (let k = Math.ceil((T.x + z0T) / 12), z = k * 12 - T.x; z < Math.min(zE, 420); k++, z = k * 12 - T.x) for (const [dz, col] of [[0, 'rgba(0,0,0,' + (0.55 * fall(z)).toFixed(2) + ')'], [0.3, 'rgba(160,172,188,' + (0.2 * fall(z)).toFixed(2) + ')']]) { const pts = ring(z + dz); ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.7, 0.16 * c.f / Math.max(z, 8)); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); }
        for (const side of [0, 1]) for (let k = Math.ceil((T.x + ZN) / 18), z = k * 18 - T.x; z < Math.min(420, zExit); k++, z = k * 18 - T.x) { if (!hasL(z)) continue; const X = side ? xr(z) - 0.15 : xl(z) + 0.15, a = P(X, 4.3, z), r = Math.max(1.2, 0.16 * c.f / z), gl = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], r * 5); gl.addColorStop(0, 'rgba(255,236,170,.95)'); gl.addColorStop(0.35, 'rgba(255,230,160,.35)'); gl.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = gl; ctx.fillRect(a[0] - r * 5, a[1] - r * 5, r * 10, r * 10); }
        // điểm cứu hộ (定点) trong hầm Seikan: hai sân ga hẹp sát hai vách (cũ là ga ngầm 竜飛/吉岡), đèn thoát hiểm xanh mỗi 12 m và biển tên treo ở hai đầu [I: dài 260 m, cao 1 m, rộng 1,3 m; độ dài thật không có nguồn]
        for (const rf of L.meta.refugeInfo || []) { const zc = S.sOfKm(rf.km, W.dir, L.kmEnd) - T.x, za = Math.max(zc - 130, ZN), ze = Math.min(zc + 130, zE); if (ze <= za) continue; const gg = Math.round(64 * lit);
          for (const sd of [0, 1]) { const ex = sd ? z => xr(z) - 1.3 : z => xl(z) + 1.3;
            strip(sd ? ex : xl, sd ? xr : ex, 1.0, za, ze, 'rgb(' + (gg + 34) + ',' + (gg + 38) + ',' + (gg + 42) + ')'); wall(ex, 0, 1.0, za, ze, 'rgb(' + (gg + 14) + ',' + (gg + 17) + ',' + (gg + 20) + ')');
            strip(sd ? (z => ex(z) - 0.12) : ex, sd ? ex : (z => ex(z) + 0.12), 1.001, za, ze, '#b89a2a'); }
          for (let k = Math.ceil((T.x + za) / 12), z = k * 12 - T.x; z < ze; k++, z = k * 12 - T.x) for (const sd of [0, 1]) items.push({ z, fn: () => { const X = sd ? xr(z) - 0.15 : xl(z) + 0.15, a = P(X, 2.7, z), r = Math.max(1.2, 0.15 * c.f / z), gl = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], r * 5); gl.addColorStop(0, 'rgba(120,255,170,.95)'); gl.addColorStop(0.35, 'rgba(70,230,130,.35)'); gl.addColorStop(1, 'rgba(70,230,130,0)'); ctx.fillStyle = gl; ctx.fillRect(a[0] - r * 5, a[1] - r * 5, r * 10, r * 10); } });
          for (const zb of [zc - 125, zc + 125]) if (zb > ZN + 2 && zb < zE) items.push({ z: zb, fn: () => { const x1 = xl(zb) + 0.15, a = P(x1, 3.7, zb), b = P(x1 + 2.5, 2.5, zb), w2 = Math.abs(b[0] - a[0]); if (w2 < 8) return; const hh = b[1] - a[1], x0 = Math.min(a[0], b[0]);
            ctx.fillStyle = '#0b7a45'; ctx.fillRect(x0, a[1], w2, hh); ctx.strokeStyle = '#d9f5e4'; ctx.lineWidth = Math.max(1, hh * 0.05); ctx.strokeRect(x0 + hh * 0.06, a[1] + hh * 0.06, w2 - hh * 0.12, hh * 0.88); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold ' + hh * 0.5 + 'px system-ui'; ctx.fillText(rf.jp, x0 + w2 / 2, a[1] + hh * 0.52); ctx.font = hh * 0.22 + 'px system-ui'; ctx.fillText(LAY.refugeName(rf).sub, x0 + w2 / 2, a[1] + hh * 0.84); } }); } }
    }
    drawTracks();
    // đèn pha: chỉ bật khi tối, trong hầm, hoặc mưa/tuyết lúc nhá nhem; ban ngày ngoài hầm thì tắt. Chùm sáng bám đường đang chạy (kể cả đường nhánh/đường cong)
    const lampOn = S.lampOn(W, T), lightLvl = lampOn ? Math.max(0.55, night * (1 - wx * 0.2), zExit !== null ? 0.9 : 0) : 0;
    const lampSky = lampOn && root.Sky && root.Sky.lamp ? root.Sky.lamp : null, lampWk = rain ? 'rain' : inSnow ? 'snow' : 'clear', lampLvl = Math.min(1, lightLvl), lampAx = z => c.lane - (c.off ? c.off(z) : 0);      // đèn pha chỉ hắt sáng lên giá đỡ dây điện (lampGrad); mặt đường vẫn là hai dải bên dưới
    // headlight on the road (26/12): brighten the colour already there (color-dodge) instead of painting cream over it, plus a glint on our rail heads; weaker where the road is drawn in day colours (tunnel by day)
    if (lampOn) { const lo = z => c.lane - (c.off ? c.off(z) : 0), sd = day * (1 - wx * 0.3);      // lo: beam centre in object coordinates (X - lane + off = 0)
      const src = (n, d) => n.map((x, i) => Math.round(lerp(x, d[i], sd))).join(','), s1 = src([166, 164, 153], [100, 99, 92]), s2 = src([80, 80, 74], [40, 40, 37]);
      const lin = stops => { const g = ctx.createLinearGradient(0, py + ph, 0, c.hy + 4); for (const [o, col, al] of stops) g.addColorStop(o, 'rgba(' + col + ',' + al * lightLvl + ')'); return g; };
      ctx.save(); ctx.globalCompositeOperation = 'color-dodge';
      strip(z => lo(z) - 3.4, z => lo(z) + 3.4, 0, ZN, 900, lin([[0, s1, 1], [0.45, s1, 0.6], [1, s1, 0]]));
      strip(z => lo(z) - 9, z => lo(z) + 9, 0.02, ZN, 260, lin([[0, s2, 0.7], [0.6, s2, 0]]));
      ctx.globalCompositeOperation = 'lighter';
      for (const sx of [-GAUGE / 2, GAUGE / 2]) strip(z => lo(z) + sx - 0.033, z => lo(z) + sx + 0.033, 0.153, ZN, 900, lin([[0, '255,244,220', 0.3], [0.85, '255,244,220', 0.16], [1, '255,244,220', 0]]));
      ctx.restore(); }

    // camera sau: đèn đuôi đỏ của chính đoàn tàu ta (luôn có, rõ hơn ở vùng tối): hai đèn đỏ nhỏ và vệt đỏ mờ trên đường ngay sau đuôi
    // ---- sân ga theo bố trí thật của từng ga (hàm: vẽ được cả bên ngoài lẫn nhìn qua cửa hầm vào ga ngầm)
    sink = items;
    // ---- tường bao quanh ga: hai bên phạm vi sân ga là tường bê tông + tấm chắn trong suốt cao (không còn hở ra ngoài), đoạn cổ ga (đường toả ra) là hàng rào thấp hơn;
    //      tường bám theo mép hành lang xr/xl (đã gồm các đường của ga đang toả ra), nên ga đỗ ở đường rìa nhánh cũng được bọc kín
    // lan can sau san ga (mini-Shinkansen khong co tuong rao): thanh tren cao 1,1 m + thanh giua 0,55 m + tru moi 6 m, bam mep ngoai cung cua ga + 1,4 m
    const railing = (q, z0, z1) => {
      const col = mixc([58, 66, 76], [160, 168, 178], day * (1 - wx * 0.3)), ta = Math.max(z0, 0.8), tb = Math.min(z1, ZF);
      for (const side of [1, -1]) {
        const fo = z => 0.5 + (1.0 + S.FENCE_OFF - 0.5) * (1 - LAY.smooth(q.d - FA, q.d - FA + 120, z) * (1 - LAY.smooth(q.d + FB - 120, q.d + FB, z))), e = z => side > 0 ? xr(z) + fo(z) : xl(z) - fo(z);      // bam mep nen ga (xr/xl), cung do lech voi hang rao thuong
        for (let a = q.d + Math.floor((ta - q.d) / 6) * 6; a < tb; a += 6) { const b = a + 6, a1 = Math.max(a, ZN), zm = (a + b) / 2; if (b <= a1) continue;      // tru neo theo ga (khong truot theo tau); thanh lan can cat o ZN: diem sau camera chieu lat thanh chu X
          sink.push({ z: Math.max(zm, ZN + 0.01), fn: () => { const ea = e(a1), eb = e(b), w = Math.max(1, 0.07 * c.f / a1); ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = w;
            for (const h of [1.1, 0.55]) { const pa = P(ea, h, a1), pb = P(eb, h, b); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke(); }
            if (a >= ZN) { const p0 = P(ea, 0, a), p1 = P(ea, 1.1, a); ctx.lineWidth = w * 1.4; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); } ctx.restore(); } }); } }
    };
    const SRwin = (spc, ea, eb, a, b, h, stl) => {      // cua so tren tuong ria (ga co co "tuong rao ria"): o kinh sang theo gio/den, vet nang xien qua cua so len san (chi ga mai kin, troi quang), den trong nha hat ra ngoai ban dem
      const y0 = Math.max(1.0, h * 0.3), y1 = h - 0.5; if (y1 - y0 < 0.5) return; const sg = spc.sg, yf = spc.rim ? 0 : PH, base = mixc([60, 84, 112], [104, 156, 198], day * (1 - wx * 0.3)), frm = mixc([22, 26, 32], [74, 82, 92], day * (1 - wx * 0.3)), od = Math.floor((T.x + a) / 12);
      for (let k = 0; k < 3; k++) { const za = a + 0.5 + k * 4, zb2 = za + 2; if (zb2 > b || za < ZN + 0.5) continue; const xa = ea + (eb - ea) * (za - a) / (b - a), xb = ea + (eb - ea) * (zb2 - a) / (b - a), hh = 0.7 + 0.3 * hash(od * 7 + k * 3 + (sg > 0 ? 0 : 5)), lit = Math.min(1, stl * hh);
        const pc = mixc([70, 95, 125], [255, 224, 165], lit), pcd = day > 0.25 ? mixc(base, [255, 224, 165], lit) : pc;
        quad(P(xa, y0, za), P(xa, y1, za), P(xb, y1, zb2), P(xb, y0, zb2), pcd.replace('rgb', 'rgba').replace(')', ',' + (0.04 + 0.62 * lit * (1 - 0.85 * day)).toFixed(2) + ')'));      // lo mo that: ban ngay gan nhu khong phu mau (chi nhin xuyen), ban dem anh den trong nha pha ra      // o cua so trong suot (nhin xuyen qua o mo tren tuong; tuong giua cac o la dac)
        if (SHW && SHW.a > 0.02 && spc.closed && wx < 0.2 && day > 0.15 && SHW.mx * sg > 0) { const f0 = y0 - yf, f1 = y1 - yf, d0 = Math.min(8, Math.abs(SHW.mx) * f0), d1 = Math.min(8, Math.abs(SHW.mx) * f1), z0s = SHW.mz * f0, z1s = SHW.mz * f1, al = (0.1 * day * Math.min(1, SHW.a * 2.5)).toFixed(3);
          if (za + Math.min(z0s, z1s) > ZN + 0.5) quad(P(xa - sg * d0, yf + 0.03, za + z0s), P(xa - sg * d1, yf + 0.03, za + z1s), P(xb - sg * d1, yf + 0.03, zb2 + z1s), P(xb - sg * d0, yf + 0.03, zb2 + z0s), 'rgba(255,240,205,' + al + ')'); }
        if (stl > 0.25 && day < 0.7) quad(P(xa, 0.03, za), P(xa + sg * 3.2, 0.03, za - 0.6), P(xb + sg * 3.2, 0.03, zb2 + 0.6), P(xb, 0.03, zb2), 'rgba(255,226,170,' + (0.055 * stl * (1 - 0.7 * day)).toFixed(3) + ')'); } };
    const enclose = (q, z0, z1) => {
      const stLq = S.structAt(L, km(q.d)) === 't' ? 1 : Math.min(1, Math.max(0, (night - 0.1) * 1.4) + wx * 0.3), concrete = mixc([22, 26, 30], [106, 108, 106], day * (1 - wx * 0.3)), concrete2 = mixc([18, 22, 26], [96, 98, 96], day * (1 - wx * 0.3)), cap = mixc([30, 34, 40], [140, 142, 140], day * (1 - wx * 0.3)),
        concreteI = mixc([22 + 62 * stLq * 0.85, 26 + 64 * stLq * 0.85, 30 + 70 * stLq * 0.85], [170, 174, 174], day * (1 - wx * 0.3)), concrete2I = mixc([18 + 52 * stLq * 0.85, 22 + 54 * stLq * 0.85, 26 + 60 * stLq * 0.85], [150, 154, 156], day * (1 - wx * 0.3)), capI = mixc([30 + 92 * stLq * 0.85, 34 + 94 * stLq * 0.85, 40 + 98 * stLq * 0.85], [206, 210, 210], day * (1 - wx * 0.3)),      // trong phạm vi sân ga, ban đêm tường được đèn ga rọi sáng (bê tông ≈ 84–100, gờ nắp ≈ 122) thay vì tối đen
        glass = mixc([34, 42, 52], [150, 172, 186], day * (1 - wx * 0.3));      // tam chan phia tren tuong: dac (khong nhin xuyen)
      const za = z0 - 25, zb = z1 + 25, ta = Math.max(q.d - FA, 0.8), tb = Math.min(q.d + FB, ZF);
      for (const side of [1, -1]) {
        const fo = z => 0.5 + (1.0 + S.FENCE_OFF - 0.5) * (1 - LAY.smooth(q.d - FA, q.d - FA + 120, z) * (1 - LAY.smooth(q.d + FB - 120, q.d + FB, z))), e = z => side > 0 ? xr(z) + fo(z) : xl(z) - fo(z), th = 0.3 * side;      // tường đứng yên theo toạ độ ga (không trượt theo đường toả ra), chỉ nhường chỗ cho đường thật
        const lo = Math.max(ta, 0.8); for (let a0 = q.d + Math.floor((lo - q.d) / 12) * 12; a0 < tb; a0 += 12) { const a = Math.max(a0, lo), b = Math.min(tb, a0 + 12), inSt = b > za && a < zb, spc = inSt && SR ? SR.wallSpec(L, L.stations[q.m.i], q.st, e((a + b) / 2)) : null, h = inSt ? (spc && spc.closed ? spc.h : 4.4) : 1.9, zm = (a + b) / 2, odd = Math.floor((T.x + a0) / 12) % 2;      // module 12 m neo theo ga (khong truot theo tau)
          sink.push({ z: Math.max(zm, ZN + 0.01), fn: () => { const ea = e(a), eb = e(b), wI = lampSky ? lampSky.I(((ea + eb) / 2 - lampAx(zm)) * 0.55, h * 0.5, zm, lampWk) * lampLvl * (side > 0 ? 1 : 0.6) : 0, cR = inSt ? concreteI : concrete, cR2 = inSt ? concrete2I : concrete2, capR = inSt ? capI : cap, gH = inSt ? 4 - 2.6 * stLq : 4, cc = wI > 0.01 ? lampSky.shade(odd ? cR : cR2, wI, gH) : (odd ? cR : cR2), cp = wI > 0.01 ? lampSky.shade(capR, wI, gH) : capR;      // tường cổ ga / ga hắt sáng theo chùm (bên gần tàu ta mạnh hơn)
            if (spc && spc.win && inSt && h - 0.5 - Math.max(1.0, h * 0.3) >= 0.5) { const wy0 = Math.max(1.0, h * 0.3), wy1 = h - 0.5, xz = z => ea + (eb - ea) * (z - a) / (b - a), sl = (z0w, z1w, y0w, y1w) => { if (z1w > z0w) quad(P(xz(z0w), y0w, z0w), P(xz(z0w), y1w, z0w), P(xz(z1w), y1w, z1w), P(xz(z1w), y0w, z1w), cc); };      // tuong dac, chua cac o mo cua so: dai duoi, dai tren va tru giua cac o
              sl(a, b, 0, wy0); sl(a, b, wy1, h); for (const [p0, p1] of [[0, 0.5], [2.5, 4.5], [6.5, 8.5], [10.5, 12]]) sl(Math.max(a, a + p0), Math.min(b, a + p1), wy0, wy1); }
            else quad(P(ea, 0, a), P(eb, 0, b), P(eb, h, b), P(ea, h, a), cc);
            quad(P(ea, h, a), P(eb, h, b), P(eb + th, h, b), P(ea + th, h, a), cp);
            if (inSt) { if (!(spc && spc.closed)) quad(P(ea, h, a), P(eb, h, b), P(eb, h + 2.2, b), P(ea, h + 2.2, a), glass); if (spc && spc.win) SRwin(spc, ea, eb, a, b, h, stLq); if (a === a0) { const pa = P(ea, 0, a), pb = P(ea, h + 2.2, a), w = Math.max(1, 0.18 * c.f / a); ctx.strokeStyle = 'rgba(70,80,92,.7)'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke(); } }
          } }); }
      }
    };
    // ---- cầu bộ hành ở ga đoạn mini (29/12/2026) [I: người dùng chốt qua mockup docs/mockups/ga_cau_bo_hanh_3d.html]: cầu bọc kín có cửa sổ, chỉ nối từ sân ga này sang sân ga kia, đáy 7,9 m (dây điện đi dưới gầm);
    // mỗi sân có thang bọc kín xuống cả hai chiều, chui qua lỗ khoét trên mái ga. Vùng cầu (giữa hai chân thang) không có cột đỡ mái, biển tên ga, giá điện. Vật cố định theo toạ độ ga.
    // số cầu theo cỡ ga: ≥ 3 sân ga: 3 lối (1/6, 1/2, 5/6 độ dài sân ga); 2 sân ga và ≥ 4 đường: 2 lối (1/4, 3/4); 2 sân ga ít đường: 1 lối giữa; ga 1 sân ga hoặc ga ngầm: không có
    const bridgeN = {}, bridgeCount = i => { const key = W.lineId + ':' + i; if (bridgeN[key] !== undefined) return bridgeN[key]; const stn = L.stations[i];
      let n = S.footbridgeN(L, stn); if (n && S.inTunnel({ line: L, dir: 'down' }, S.sOfKm(stn.km, 'down', L.kmEnd))) n = 0; return (bridgeN[key] = n); };
    const bridgeFr = n => n === 3 ? [1 / 6, 1 / 2, 5 / 6] : n === 2 ? [0.25, 0.75] : [0.5];
    const zoneMemo = new Map(), zonesOf = q => { let r = zoneMemo.get(q); if (r) return r; r = []; const SRb = root.StnRoof, n = SRb && zExit === null ? bridgeCount(q.m.i) : 0;
      if (n) { const stn = L.stations[q.m.i], hasWall = !!S.stationWall(L, stn), closed = SRb.flags(L, stn).roof; for (const f of bridgeFr(n)) r.push(SRb.bridgeZone(q.st, q.d - q.st.pb + 440 * f, hasWall, closed)); } zoneMemo.set(q, r); return r; };
    const inZone = (q, z) => zonesOf(q).some(Z => z > Z.za - 1 && z < Z.zb + 1), inBridge = z => sts.some(q => inZone(q, z)), onStair = (q, x, z) => zonesOf(q).some(Z => z > Z.za - 0.5 && z < Z.zb + 0.5 && Z.xs.some(xs => Math.abs(x - xs) < 1.25));
    const drawBridge = (q, Z) => {
      const F = root.StnRoof.FBR, zc = Z.zc, zn = zc - F.bd / 2, zf = zc + F.bd / 2; if (zc - F.half > 1600 || zc + F.half < ZN + 1 || zc < physLoZ || zc > physHiZ) return;
      const Y0 = F.y0, YD = F.yd, EV = YD + 2.45, W0 = YD + 0.95, W1 = YD + 1.85, HW = F.hw, k = day * (1 - wx * 0.3), lA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
      const sL = S.structAt(L, km(zc)) === 't' ? 1 : Math.min(1, Math.max(0, (night - 0.1) * 1.4) + wx * 0.3), sN = sL * 0.85, tone = (n0, n1, d) => mixc(lA(n0, n1, sN), d, k);
      const wallC = tone([58, 64, 74], [146, 150, 158], [206, 208, 204]), sideC = tone([46, 52, 62], [120, 126, 138], [176, 180, 184]), steel = tone([34, 40, 50], [96, 104, 118], [118, 128, 144]), roofC = tone([24, 30, 40], [66, 76, 94], [66, 76, 96]), floorC = tone([20, 24, 30], [70, 76, 88], [132, 136, 142]), dark = tone([10, 12, 16], [40, 44, 54], [62, 68, 78]);
      const glass = 'rgba(' + mixc(lA([30, 46, 70], [255, 232, 182], sL * 0.9), [120, 162, 196], k).slice(4, -1) + ',' + (0.55 + 0.2 * sL * (1 - k)).toFixed(2) + ')';      // ban đêm trong cầu có đèn: cửa sổ sáng ấm
      const hl = (base, x, y, z) => lampSky ? lampSky.shade(base, lampSky.I((x - lampAx(z)) * 0.55, y, z, lampWk) * lampLvl, 4 - 2.6 * sL) : base;
      const q4 = (a, b, d, e, fill) => quad(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(d[0], d[1], d[2]), P(e[0], e[1], e[2]), fill);
      const ln = (a, b, col, w) => { const p0 = P(a[0], a[1], a[2]), p1 = P(b[0], b[1], b[2]); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * c.f / Math.max(2, (a[2] + b[2]) / 2)); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); };
      const xsS = Z.xs.slice().sort((a, b) => a - b), XL = xsS[xsS.length - 1] + HW + 0.15, XR = xsS[0] - HW - 0.15;      // +x là bên trái
      // thân cầu
      if (zn > ZN + 0.6) sink.push({ z: zc, fn: () => {
        const solid = []; { let from = XR; for (const x of xsS) { if (x - HW > from + 0.05) solid.push([from, x - HW]); from = x + HW; } if (XL > from + 0.05) solid.push([from, XL]); }
        for (const x of xsS) for (const px of [x - 1.0, x + 1.0]) ln([px, PH, zc], [px, Y0, zc], hl(steel, px, 3, zc), 0.22);      // trụ đỡ trên sân ga
        const face = (z, tint) => { q4([XR, Y0, z], [XL, Y0, z], [XL, YD, z], [XR, YD, z], hl(floorC, 0, Y0, z));
          for (const [a, b] of solid) { q4([a, YD, z], [b, YD, z], [b, W0, z], [a, W0, z], hl(tint, (a + b) / 2, YD, z)); q4([a, W0, z], [b, W0, z], [b, W1, z], [a, W1, z], glass); q4([a, W1, z], [b, W1, z], [b, EV, z], [a, EV, z], tint);
            for (const y of [W0, W1]) ln([a, y, z], [b, y, z], steel, 0.09); const n = Math.max(1, Math.round((b - a) / 1.2)); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; ln([x, W0, z], [x, W1, z], steel, 0.09); } }
          for (const x of xsS) { q4([x - HW, YD + 2.2, z], [x + HW, YD + 2.2, z], [x + HW, EV, z], [x - HW, EV, z], tint); for (const px of [x - HW, x + HW]) ln([px, YD, z], [px, EV, z], steel, 0.14); } };
        face(zf, sideC);
        for (const x of [XR, XL]) { q4([x, YD, zn], [x, W0, zn], [x, W0, zf], [x, YD, zf], sideC); q4([x, W0, zn], [x, W1, zn], [x, W1, zf], [x, W0, zf], glass); q4([x, W1, zn], [x, EV, zn], [x, EV, zf], [x, W1, zf], sideC); q4([x, EV, zn], [x, 11.05, zc], [x, EV, zf], [x, EV, zn], sideC); }
        q4([XR, Y0, zn], [XL, Y0, zn], [XL, Y0, zf], [XR, Y0, zf], tone([14, 16, 20], [58, 64, 76], [92, 96, 102]));      // đáy cầu
        face(zn, wallC);
        for (const [zz, y] of [[zf + 0.3, EV + 0.1], [zn - 0.3, EV + 0.1]]) q4([XR - 0.25, y, zz], [XL + 0.25, y, zz], [XL + 0.25, 11.1, zc], [XR - 0.25, 11.1, zc], roofC);
        ln([XR - 0.25, EV + 0.1, zn - 0.3], [XL + 0.25, EV + 0.1, zn - 0.3], hl(steel, 0, EV, zn), 0.1);
      } });
      // thang: mỗi sân hai thang (về phía tàu tới và phía sau cầu), chia 6 đoạn để xen đúng trước / sau mái ga
      for (const xs of Z.xs) for (const d of [1, -1]) {
        const zs = zc - d * F.half, ze = zc - d * F.bd / 2, zAt = t => zs + (ze - zs) * t, yAt = t => PH + (YD - PH) * t;
        for (let j = 0; j < 6; j++) { let t0 = j / 6, t1 = (j + 1) / 6;
          const zLo = ZN + 0.4; if (Math.min(zAt(t0), zAt(t1)) < zLo) { const tc = (zLo - zs) / (ze - zs); if (d > 0) t0 = Math.max(t0, tc); else t1 = Math.min(t1, tc); if (t1 - t0 < 0.01) continue; }
          const za = zAt(t0), zb = zAt(t1), zm = (za + zb) / 2, zFar = Math.max(za, zb); let zs_ = yAt(t0) > 5.4 ? zFar + 6 : zm; if (d > 0) zs_ = Math.min(zs_, zc - 0.05);      // đoạn đã ở trên mái ga thì vẽ trước các tấm mái gần hơn (để mái che đúng)
          sink.push({ z: zs_, fn: () => {
            const at = (t, x, a) => [x, yAt(t) + a, zAt(t)], x0 = xs - HW - 0.04, x1 = xs + HW + 0.04, sides = [x0, x1].sort((u, v) => Math.abs(v - c.lane) - Math.abs(u - c.lane));
            if (t0 <= 0.5 && t1 > 0.5) for (const px of [xs - 0.75, xs + 0.75]) ln([px, PH, zAt(0.5)], [px, yAt(0.5) - 0.2, zAt(0.5)], steel, 0.22);
            q4(at(t0, x0, -0.2), at(t0, x1, -0.2), at(t1, x1, -0.2), at(t1, x0, -0.2), hl(tone([14, 16, 20], [70, 76, 90], [112, 116, 124]), xs, yAt(t0), zm));      // đáy thang
            for (const x of sides) { q4(at(t0, x, -0.2), at(t1, x, -0.2), at(t1, x, 0.95), at(t0, x, 0.95), hl(wallC, x, yAt(t0), zm)); q4(at(t0, x, 0.95), at(t1, x, 0.95), at(t1, x, 1.85), at(t0, x, 1.85), glass); q4(at(t0, x, 1.85), at(t1, x, 1.85), at(t1, x, 2.45), at(t0, x, 2.45), hl(sideC, x, yAt(t0) + 2, zm));
              for (const a of [0.95, 1.85]) ln(at(t0, x, a), at(t1, x, a), steel, 0.08); for (const t of [t0, (t0 + t1) / 2]) ln(at(t, x, 0.95), at(t, x, 1.85), steel, 0.08); }
            q4(at(t0, x0 - 0.16, 2.5), at(t0, x1 + 0.16, 2.5), at(t1, x1 + 0.16, 2.5), at(t1, x0 - 0.16, 2.5), roofC);      // mái thang
            if (t0 === 0 && d > 0) { ctx.save(); ctx.beginPath(); [at(0, x0, 0), at(0, x1, 0), at(0, x1, 2.25), at(0, x0, 2.25)].forEach((v, n) => { const q = P(v[0], v[1], v[2]); n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.clip(); q4(at(0, x0, 0), at(0, x1, 0), at(0, x1, 2.25), at(0, x0, 2.25), tone([44, 46, 52], [178, 166, 140], [150, 154, 160]));      // lối lên: lòng thang (không tô đen), thấy bậc đi lên
              for (let n = 11; n >= 0; n--) { const u = n * 0.024, u1 = u + 0.024, y = yAt(u1), edge = x => [x, y, zAt(u)], back = x => [x, y, zAt(u1)];
                q4([x0, yAt(u), zAt(u)], [x1, yAt(u), zAt(u)], edge(x1), edge(x0), tone([26, 28, 34], [112, 106, 94], [104, 108, 116])); q4(edge(x0), edge(x1), back(x1), back(x0), tone([50, 52, 58], [206, 196, 170], [190, 192, 194])); ln(edge(x0), edge(x1), tone([80, 70, 30], [226, 196, 80], [214, 186, 70]), 0.04); }      // mặt đứng, mặt bậc, mép bậc vàng
              for (const x of [x0 + 0.14, x1 - 0.14]) ln(at(0, x, 0.9), at(0.288, x, 0.9), hl(steel, x, 2, zs), 0.06); ctx.restore();
              for (const x of [x0, x1]) ln(at(0, x, -0.2), at(0, x, 2.45), hl(steel, x, 2, zs), 0.16); ln(at(0, x0, 2.3), at(0, x1, 2.3), hl(steel, xs, 3, zs), 0.2); }
          } });
        }
      }
    };
    const bridgesFor = q => { for (const Z of zonesOf(q)) drawBridge(q, Z); };
    // miệng hầm đi xuống ở ga tiêu chuẩn (không có ở đoạn mini và ga ngầm, nơi thang đi lên)
    const pitMemo = new Map(), pitsOf = q => { let r = pitMemo.get(q); if (r) return r; r = []; const PIT = root.StnRoof && root.StnRoof.PIT;
      if (PIT && zExit === null && !S.miniStation(L, L.stations[q.m.i]) && S.structAt(L, km(q.d)) !== 't') for (const p of q.st.plats) { if (p.xb - p.xa < 5.5) continue; PIT.at.forEach(([b0, b1], n) => { if (b1 < q.st.pb - 2) r.push({ p, x: (p.xa + p.xb) / 2, z0: q.d - b1, z1: q.d - b0, nearOpen: n === 1 }); }); }
      pitMemo.set(q, r); return r; };
    const inPit = (q, x, z) => pitsOf(q).some(h => Math.abs(x - h.x) < root.StnRoof.PIT.hw + 0.35 && z > h.z0 - 0.6 && z < h.z1 + 0.6);
    const SR = root.StnRoof || null, SRenv = SR ? { dir: W.dir, L, ctx, P, quad, get sink() { return sink; }, mixc, Tx: T.x, ZN, ZF, c, day, wx, night, wall: true, stL: qq => S.structAt(L, km(qq.d)) === 't' ? 1 : Math.min(1, Math.max(0, (night - 0.1) * 1.4) + wx * 0.3) } : null;
    const drawStations = () => {
    for (const q of sts) {
      const { m, i, d, st } = q;
      const sgR = 1;
      if (zExit === null) (S.stationWall(L, L.stations[m.i]) ? enclose : railing)(q, d - st.pb, d + st.pf);
      bridgesFor(q);
      if (zExit === null) for (const t of st.tracks) {        // ghi: thanh nối lưỡi ghi, hộp máy chuyển ghi và đèn báo ở chỗ đường ga rẽ khỏi đường chính
        if (t.main || t.in0 === undefined) continue; const zs = d - t.in0, sgn = t.x >= t.plain ? 1 : -1; if (zs < ZN + 1 || zs > 700) continue;
        sink.push({ z: zs, fn: () => { const xs = lerp(t.plain, t.x, 0.0), steel = mixc([40, 44, 50], [196, 202, 208], day * (1 - wx * 0.3)), box = mixc([20, 30, 24], [70, 98, 78], day * (1 - wx * 0.3));
          quad(P(xs - 1.05, 0.1, zs), P(xs + 1.05, 0.1, zs), P(xs + 1.05, 0.16, zs), P(xs - 1.05, 0.16, zs), steel);
          quad(P(xs + sgn * 1.7, 0, zs), P(xs + sgn * 2.4, 0, zs), P(xs + sgn * 2.4, 0.8, zs), P(xs + sgn * 1.7, 0.8, zs), box);
          const lp = P(xs + sgn * 2.05, 1.05, zs), s = c.f / zs; ctx.fillStyle = night > 0.3 ? '#9fe8a8' : '#58b86a'; ctx.beginPath(); ctx.arc(lp[0], lp[1], Math.max(1, 0.1 * s), 0, 7); ctx.fill(); } });
      }
      const PB = st.pb, z0 = Math.max(zMin, d - PB), z1 = d + st.pf; if (z1 <= zMin || z0 > ZF) continue;
      const dwellHere = T.phase === 'dwell' && T.k === i, openDoors = dwellHere && T.door === 'open';
      const lerpA = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), stL = S.structAt(L, km(d)) === 't' ? 1 : Math.min(1, Math.max(0, (night - 0.1) * 1.4) + wx * 0.3);      // mức sáng của đèn ga (dải huỳnh quang dưới mái): 0 ban ngày, lên dần lúc chạng vạng, 1 ban đêm và ở ga ngầm; trời xấu bật sớm hơn
      const topc = mixc(lerpA([40, 52, 68], [138, 146, 160], stL * 0.85), [146, 142, 134], day * (1 - wx * 0.3));
      if (SR) SR.drawRoof(SRenv, q, Object.assign({}, SR.flags(L, L.stations[m.i]), { hasWall: !!S.stationWall(L, L.stations[m.i]), zones: zonesOf(q), pits: pitsOf(q) }));      // mai + cot dam 5 m + den ga (mai kin neu ga co co)
      for (const p of st.plats) {
        const isOurs = q.stopHere && st.plat === p;
        // mặt trên, mặt đứng hai mép, vạch vàng an toàn ở mép kề đường
        // mặt trên, mặt đứng và vạch vàng vẽ theo từng đoạn 30 m vào danh sách xa → gần (như mái ga), để vật ở phía sau/phía dưới (cảnh, cột cầu) bị mặt sân ga che đúng, không nhìn xuyên qua
        for (let za = z0; za < z1; za += 30) { const zb = Math.min(z1, za + 30); sink.push({ z: zb, fn: () => {
          strip(() => p.xa, () => p.xb, PH, za, zb + 0.4, topc);
          for (const e of [p.xa, p.xb]) { const adj = st.tracks.some(t => Math.abs(Math.abs(t.x - e) - PEDGE) < 0.01); wall(() => e, 0, PH, za, zb + 0.4, '#3a4a5c'); if (adj) { const inward = e === p.xa ? 1 : -1; strip(() => e, () => e + inward * 0.55, PH, za, zb + 0.4, '#e8c93a'); strip(() => e + inward * 0.6, () => e + inward * 0.72, PH, za, zb + 0.4, '#d6b21e'); } } } }); }      // vạch trong liên tục (内方線) cạnh dải gạch cảnh báo
        // dau san ga: tam chan kin o dau gan (z0) va rao vuong goc voi duong ray o hai dau (tay vin ngang, thanh giua, cot dung moi 1,5 m)
        for (const ez of [d - PB, d + st.pf]) { if (ez < ZN + 0.5 || ez > ZF) continue; const near = ez === d - PB; sink.push({ z: ez - (near ? 0.01 : -0.01), fn: () => {
          if (near) quad(P(p.xa, 0, ez), P(p.xb, 0, ez), P(p.xb, PH, ez), P(p.xa, PH, ez), '#3a4a5c');
          const rc = mixc([40, 44, 50], [150, 152, 150], day * (1 - wx * 0.3)), hh = 1.1, e0 = near ? ez + 0.15 : ez - 0.15;
          for (const [y0, y1] of [[hh - 0.07, hh], [0.55, 0.61]]) quad(P(p.xa, PH + y0, e0), P(p.xb, PH + y0, e0), P(p.xb, PH + y1, e0), P(p.xa, PH + y1, e0), rc);
          const np = Math.max(2, Math.round((p.xb - p.xa) / 1.5)); for (let k = 0; k <= np; k++) { const px = p.xa + (p.xb - p.xa) * k / np; quad(P(px - 0.03, PH, e0), P(px + 0.03, PH, e0), P(px + 0.03, PH + hh, e0), P(px - 0.03, PH + hh, e0), rc); } } }); }
        // hành khách trên sân ga (vơi dần khi lên tàu)
        const gone = dwellHere && isOurs ? clamp((T.openT || 0) / 22, 0, 1) : 0, count = Math.round((isOurs ? 30 : q.stopHere ? 14 : 5) * (p.xb - p.xa) / 9 * clamp(0.5 + st.tracks.length * 0.28, 0.6, 2.4)), sd = Math.round(p.xa);       // ga lớn (nhiều đường) đông người hơn ga nhỏ
        for (let k = 0; k < count; k++) { if (hash(i * 977 + k * 13 + 5 + sd) < gone) continue; const zz = (d - PB + 20) + hash(i * 131 + k * 7 + 1 + sd) * (PB - 10), X = lerp(p.xa + 1.0, p.xb - 1.0, hash(i * 53 + k * 11 + 3 + sd)); if (zz < ZN || zz > 700) continue;
          if (onStair(q, X, zz) || inPit(q, X, zz)) continue;
          sink.push({ z: zz, fn: () => { const s = c.f / zz, a = P(X, PH, zz); ctx.fillStyle = personColor(k + i); ctx.fillRect(a[0] - 0.22 * s, a[1] - 1.45 * s, 0.44 * s, 0.75 * s); ctx.strokeStyle = '#1a2230'; ctx.lineWidth = Math.max(1, 0.1 * s); ctx.beginPath(); ctx.moveTo(a[0] - 0.1 * s, a[1] - 0.7 * s); ctx.lineTo(a[0] - 0.1 * s, a[1]); ctx.moveTo(a[0] + 0.1 * s, a[1] - 0.7 * s); ctx.lineTo(a[0] + 0.1 * s, a[1]); ctx.stroke(); ctx.fillStyle = '#d9b99b'; ctx.beginPath(); ctx.arc(a[0], a[1] - 1.58 * s, 0.12 * s, 0, 7); ctx.fill(); } }); }
        // ---- chi tiết sân ga: gạch nổi ở mép, đèn cột, ghế, máy bán hàng, cầu thang, số toa trên nền, đồng hồ (chỉ vẽ khi ở gần để nhẹ)
        { const adjs = [p.xa, p.xb].filter(e => st.tracks.some(t => Math.abs(Math.abs(t.x - e) - PEDGE) < 0.01)), xm = (p.xa + p.xb) / 2, wdt = p.xb - p.xa, zA = Math.max(z0, ZN), zB = Math.min(z1, 260), litA = night > 0.25 ? 1 : 0;
          const grey = mixc([40, 44, 50], [150, 152, 150], day * (1 - wx * 0.3)), dark = mixc([14, 16, 20], [60, 64, 70], day * (1 - wx * 0.3));
          for (const e of adjs) { const inward = e === p.xa ? 1 : -1;       // gạch cảnh báo nổi ở mép (hàng chấm) và số toa trên nền
            for (let zz = Math.ceil((zA - d) / 0.9) * 0.9 + d; zz < Math.min(zB, 70); zz += 0.9) { const zq = zz; sink.push({ z: zq, fn: () => { const a = P(e + inward * 0.12, PH, zq), b = P(e + inward * 0.5, PH, zq + 0.35); ctx.fillStyle = 'rgba(150,118,20,.75)'; ctx.fillRect(Math.min(a[0], b[0]), b[1], Math.max(1, Math.abs(b[0] - a[0])), Math.max(1, a[1] - b[1])); } }); }
            if (isOurs) for (let car = 1; car <= 16; car++) { const zz = q.d - sgR * ((car - 0.5) * 25) + 0; if (zz < ZN || zz > 150 || car * 25 > PB) continue; sink.push({ z: zz, fn: () => { const a = P(e + inward * 1.4, PH, zz), s = c.f / zz; if (s < 1.2) return; ctx.fillStyle = 'rgba(240,240,240,.85)'; ctx.font = 'bold ' + Math.min(26, 0.7 * s) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(car), a[0], a[1]); } }); } }
          { // ghế băng có lưng tựa (29/12/2026): đoạn mini ghế ba chỗ mỗi 15 m; ga tiêu chuẩn ghế năm chỗ mỗi 25 m. Sân đảo hai ghế quay lưng vào nhau, sân một bên sát mép ngoài nhìn ra ray; giữa hai khung cột, tránh thang và miệng hầm
            const mini = S.miniStation(L, L.stations[m.i]), zone0 = zonesOf(q)[0], xsP = zone0 ? zone0.xs[st.plats.indexOf(p)] : null, list = [], HL = mini ? 0.9 : 1.375;
            if (adjs.length >= 2) { if (mini) { const side = xsP === null || xsP >= xm ? -1 : 1, bx = xm + side * 1.45; list.push([bx - 0.28, -1], [bx + 0.28, 1]); } else list.push([xm - 0.3, -1], [xm + 0.3, 1]); }
            else if (adjs.length === 1) { const e = adjs[0], far = e === p.xa ? p.xb : p.xa, face = e > far ? 1 : -1; list.push([far + face * 0.6, face]); }
            list.sort((u, v) => Math.abs(v[0] - c.lane) - Math.abs(u[0] - c.lane));
            const seat = mixc(lerpA([18, 34, 60], [46, 96, 150], stL * 0.85), [52, 112, 176], day * (1 - wx * 0.3)), seat2 = mixc(lerpA([12, 24, 44], [34, 72, 116], stL * 0.85), [38, 84, 134], day * (1 - wx * 0.3)), arm = mixc(lerpA([50, 56, 64], [170, 178, 188], stL * 0.85), [186, 192, 198], day * (1 - wx * 0.3));
            const zsB = []; if (mini) for (let k = Math.ceil((T.x + zA - 2.5) / 15), zz = k * 15 + 2.5 - T.x; zz < Math.min(zB, 190); k++, zz = k * 15 + 2.5 - T.x) zsB.push(zz);
            else for (let bb = 7.5; bb < PB - 3; bb += 25) { const zz = SR ? SR.signZ(T.x, d - bb) : d - bb; if (zz > zA && zz < Math.min(zB, 250)) zsB.push(zz); }
            for (const zz of zsB) for (const [bx, face] of list) { if (zz - HL < ZN + 0.5 || onStair(q, bx, zz - HL) || onStair(q, bx, zz + HL) || inPit(q, bx, zz - HL) || inPit(q, bx, zz + HL)) continue;
              sink.push({ z: zz, fn: () => { const z0 = zz - HL, z1 = zz + HL, xB = bx - face * 0.27, xF = bx + face * 0.23, q4 = (a, b, c2, d2, fill) => quad(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(c2[0], c2[1], c2[2]), P(d2[0], d2[1], d2[2]), fill);
                for (const lz of mini ? [z1 - 0.15, z0 + 0.15] : [z1 - 0.2, zz, z0 + 0.2]) q4([bx - 0.18, PH, lz], [bx + 0.18, PH, lz], [bx + 0.18, PH + 0.42, lz], [bx - 0.18, PH + 0.42, lz], dark);
                q4([xB, PH + 0.55, z0], [xB, PH + 0.55, z1], [xB - face * 0.06, PH + 1.0, z1], [xB - face * 0.06, PH + 1.0, z0], seat);      // lưng tựa
                q4([xB, PH + 0.47, z0], [xF, PH + 0.47, z0], [xF, PH + 0.47, z1], [xB, PH + 0.47, z1], seat);      // mặt ghế
                q4([xF, PH + 0.4, z0], [xF, PH + 0.47, z0], [xF, PH + 0.47, z1], [xF, PH + 0.4, z1], seat2);
                q4([xB, PH + 0.4, z0], [xF, PH + 0.4, z0], [xF, PH + 0.47, z0], [xB, PH + 0.47, z0], seat2); q4([xB, PH + 0.47, z0], [xB + face * 0.07, PH + 0.47, z0], [xB + face * 0.01, PH + 1.0, z0], [xB - face * 0.06, PH + 1.0, z0], seat2);      // đầu hồi phía camera
                if (!mini && zz < 90) for (let n = 5; n >= 0; n--) { const az = z0 + n * 0.55; q4([xB, PH + 0.66, az], [xF, PH + 0.66, az], [xF, PH + 0.7, az], [xB, PH + 0.7, az], arm); }      // tay vịn chia năm chỗ
              } }); }
          }
          // ---- thiết bị an toàn và thông tin trên sân ga: VẬT CỐ ĐỊNH theo toạ độ ga, mọi vị trí tính bằng khoảng cách b (m) phía sau vạch dừng, camera tính z = dm − sgR·b (không kẹp theo camera nên không bị kéo lê)
          { const zAt = b => q.d - sgR * b, midC = (x0, x1) => (x0 + x1) / 2, fogK = day * (1 - wx * 0.3);
            const redC = mixc([90, 20, 20], [212, 44, 40], fogK), whiteC = mixc([120, 124, 130], [240, 240, 236], fogK), blueC = mixc([14, 36, 70], [24, 80, 150], fogK), signBg = mixc([8, 10, 14], [20, 24, 30], fogK), yellowC = mixc([120, 100, 20], [240, 200, 40], fogK), binC = mixc([22, 40, 30], [60, 110, 80], fogK);
            const tag = (xa, xb, y0, y1, z, bg, fg, text, minPx) => { const a = P(xa, y1, z), b = P(xb, y0, z), w2 = Math.abs(b[0] - a[0]), hh = b[1] - a[1]; if (w2 < (minPx || 6) || hh < 4) return; ctx.fillStyle = bg; ctx.fillRect(Math.min(a[0], b[0]), a[1], w2, hh); if (!text) return; ctx.fillStyle = fg; ctx.textAlign = 'center'; let fs = hh * 0.62; ctx.font = 'bold ' + fs + 'px system-ui'; const tw = ctx.measureText(text).width; if (tw > w2 * 0.92) { fs *= w2 * 0.92 / tw; ctx.font = 'bold ' + fs + 'px system-ui'; } ctx.fillText(text, (a[0] + b[0]) / 2, a[1] + hh * 0.5 + fs * 0.34); };
            const box = (x, y0, y1, hw, z, col) => quad(P(x - hw, y0, z), P(x + hw, y0, z), P(x + hw, y1, z), P(x - hw, y1, z), col);
            const live = b => { const zz = zAt(b); return b <= PB && zz > ZN + 0.5 && zz < 330 ? zz : null; };
            for (const e of adjs) { const inward = e === p.xa ? 1 : -1, ex = e + inward * 0.7;
              // vạch xếp hàng lên tàu trên sàn (hai vạch dọc mỗi cửa toa) và gạch dẫn đường: vạch trong liên tục (内方線) ở mép phía trong dải gạch nổi
              if (e === (isOurs ? adjs[0] : e)) for (let car = 0; car < 16; car++) for (const off of [3.5, 21.5]) { const zz = live(car * 25 + (25 - off)); if (zz === null || zz > 160) continue; sink.push({ z: zz, fn: () => { for (const xo of [1.25, 2.05]) { const a0 = P(e + inward * xo, PH, zz - 1.4), a1 = P(e + inward * (xo + 0.1), PH, zz - 1.4), b0 = P(e + inward * xo, PH, zz + 1.4), b1 = P(e + inward * (xo + 0.1), PH, zz + 1.4); quad(a0, a1, b1, b0, whiteC); } } }); }
            }
            // nút dừng khẩn gắn thẳng lên cột dầm (29/12/2026), mỗi 50 m [N: khoảng 50 m một nút ở ga Shinkansen Kyushu]; sân đảo hai mặt cột, sân một bên mặt nhìn ra ray; ở đoạn có miệng hầm thì gắn lên hai cột ôm tường
            { const hasW = !!S.stationWall(L, L.stations[m.i]), Cp = SR && SR.colsAt ? SR.colsAt(st, hasW).find(z => Math.abs(z.lo - Math.min(p.xa, p.xb)) < 0.02) : null;
              if (Cp) for (let k = 0; k < 9; k++) { const z0 = live(15 + 50 * k); if (z0 === null) continue; const zz = Math.round((T.x + z0) / 5) * 5 - T.x; if (zz <= ZN + 0.6 || inZone(q, zz)) continue;
                const pit = pitsOf(q).find(h => h.p === p && zz > h.z0 - 0.7 && zz < h.z1 + 0.7), mounts = [];
                if (Cp.y && adjs.length >= 2) { if (pit) mounts.push([pit.x - SR.PIT.hw - 0.26, -1], [pit.x + SR.PIT.hw + 0.26, 1]); else mounts.push([Cp.xc - 0.2, -1], [Cp.xc + 0.2, 1]); }
                else if (adjs.length) { const e = adjs[0], col = Cp.y ? Cp.xc : Cp.cols.reduce((u, v) => Math.abs(u - e) < Math.abs(v - e) ? u : v), tx = e < col ? -1 : 1; mounts.push([col + tx * (Cp.y ? 0.2 : 0.15), tx]); }
                for (const [x, sx] of mounts) sink.push({ z: zz, fn: () => { const x1 = x + sx * 0.16, zf = zz - 0.17, q4 = (a, b, c2, d2, fill) => quad(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(c2[0], c2[1], c2[2]), P(d2[0], d2[1], d2[2]), fill);
                  q4([x1, PH + 0.95, zf], [x1, PH + 0.95, zz + 0.17], [x1, PH + 1.45, zz + 0.17], [x1, PH + 1.45, zf], redC); q4([x1, PH + 1.08, zz - 0.1], [x1, PH + 1.08, zz + 0.1], [x1, PH + 1.32, zz + 0.1], [x1, PH + 1.32, zz - 0.1], whiteC);
                  q4([x, PH + 0.95, zf], [x1, PH + 0.95, zf], [x1, PH + 1.45, zf], [x, PH + 1.45, zf], redC); q4([x + sx * 0.03, PH + 1.08, zf], [x + sx * 0.13, PH + 1.08, zf], [x + sx * 0.13, PH + 1.32, zf], [x + sx * 0.03, PH + 1.32, zf], whiteC); } }); } }
            // miệng hầm đi xuống: tường đặc ba mặt, miệng quay về phía miệng kia, biển 出口 treo cao; neo theo toạ độ ga
            for (const h of pitsOf(q)) { if (h.p !== p || h.z1 <= ZN + 0.3 || h.z0 > 420) continue; const PIT = SR.PIT;
              sink.push({ z: Math.max(h.z0, ZN + 0.01), fn: () => { const za = Math.max(h.z0, ZN + 0.05), zb = h.z1, sd = h.x > c.lane ? 1 : -1, xn = h.x - sd * PIT.hw, xf = h.x + sd * PIT.hw, xni = h.x - sd * PIT.iw, xfi = h.x + sd * PIT.iw, top = PH + PIT.h;
                const q4 = (a, b, c2, d2, fill) => quad(P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(c2[0], c2[1], c2[2]), P(d2[0], d2[1], d2[2]), fill), tone = (nl, lit, dayc) => mixc(lerpA(nl, lit, stL * 0.85), dayc, day * (1 - wx * 0.3));
                const wallF = tone([34, 38, 44], [182, 182, 176], [204, 205, 200]), wallI = tone([20, 24, 30], [112, 114, 112], [122, 125, 126]), wallE = tone([14, 16, 22], [82, 84, 84], [88, 92, 96]), capC = tone([40, 46, 56], [120, 132, 148], [128, 138, 154]), colC = tone([34, 40, 50], [96, 104, 118], [122, 132, 146]);
                const pole = (x, z, y1, w, col2) => { if (z > ZN + 0.3) q4([x - w, PH, z], [x + w, PH, z], [x + w, y1, z], [x - w, y1, z], col2); };
                const posts = x => { if (adjs.length < 2) return; for (let k = Math.ceil((T.x + h.z0 - 0.7) / 5), z = k * 5 - T.x; z < h.z1 + 0.7; k++, z = k * 5 - T.x) pole(x, z, 5.4, 0.12, colC); };      // sân đảo: hai cột thẳng thay cột chữ Y
                posts(h.x + sd * (PIT.hw + 0.14));
                // lòng hầm nhìn qua lỗ trên mặt sân: vách xa, vách cuối và các bậc đi xuống
                ctx.save(); ctx.beginPath(); [[xni, za], [xfi, za], [xfi, zb], [xni, zb]].forEach(([x, z], n) => { const v = P(x, PH + 0.004, z); n ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]); }); ctx.closePath(); ctx.clip();
                q4([xni, PH, za], [xfi, PH, za], [xfi, PH, zb], [xni, PH, zb], tone([10, 12, 16], [40, 42, 46], [44, 48, 54]));
                const zIn = h.nearOpen ? h.z0 : h.z1, dir = h.nearOpen ? 1 : -1;
                for (let n = 13; n >= 0; n--) { const u0 = zIn + dir * n * 0.55, u1 = u0 + dir * 0.55, y = PH - (n + 1) * 0.3; if (Math.min(u0, u1) < ZN + 0.1) continue; q4([xni, y, u0], [xfi, y, u0], [xfi, y, u1], [xni, y, u1], tone([20, 22, 28], [112, 108, 98], [118, 122, 128])); q4([xni, y, u0], [xfi, y, u0], [xfi, y + 0.05, u0], [xni, y + 0.05, u0], tone([70, 60, 24], [220, 190, 76], [222, 192, 70])); }
                q4([xfi, PH - 3.2, za], [xfi, PH - 3.2, zb], [xfi, PH, zb], [xfi, PH, za], wallI);
                ctx.restore();
                q4([xfi, PH, za], [xfi, PH, zb], [xfi, top, zb], [xfi, top, za], wallI); q4([xfi, top, za], [xfi, top, zb], [xf, top, zb], [xf, top, za], capC);      // tường dài phía xa
                if (h.nearOpen) { q4([xn, PH, zb - 0.2], [xf, PH, zb - 0.2], [xf, top, zb - 0.2], [xn, top, zb - 0.2], wallE); q4([xn, top, zb - 0.2], [xf, top, zb - 0.2], [xf, top, zb], [xn, top, zb], capC); }
                q4([xn, PH, za], [xn, PH, zb], [xn, top, zb], [xn, top, za], wallF); q4([xn, top, za], [xn, top, zb], [xni, top, zb], [xni, top, za], capC);      // tường dài phía gần
                if (!h.nearOpen && h.z0 > ZN + 0.3) { q4([xn, PH, za], [xf, PH, za], [xf, top, za], [xn, top, za], wallF); q4([xn, top, za], [xf, top, za], [xf, top, za + 0.2], [xn, top, za + 0.2], capC); }      // tường bịt đầu phía tàu tới
                if (zIn > ZN + 0.3) for (const x of [xf, xn]) pole(x + (x === xf ? -sd : sd) * 0.1, zIn, PH + 1.5, 0.09, capC);
                posts(h.x - sd * (PIT.hw + 0.14));
              } });
              { const zs = h.nearOpen ? h.z0 - 0.3 : h.z1 + 0.3; if (zs > ZN + 0.5 && zs < 330) sink.push({ z: zs, fn: () => { for (const dx of [-0.55, 0.55]) box(h.x + dx, 5.05, 5.4, 0.025, zs, '#2c3d52'); tag(h.x - 0.75, h.x + 0.75, 4.32, 5.07, zs, yellowC, '#10151c', '出口', 5); } }); } }
            if (isOurs && adjs.length) { const e = adjs[0], inward = e === p.xa ? 1 : -1;
              // biển dừng của lái tàu (停止位置目標): treo dưới mái ở mép kề đường, ghi số toa của đoàn; một biển đúng vạch dừng
              { const zz = live(0); if (zz !== null) sink.push({ z: zz, fn: () => { box(e + inward * 0.5, 4.95, 5.2, 0.02, zz, '#2c3d52'); tag(e + inward * 0.5 - 0.7, e + inward * 0.5 + 0.7, 4.2, 4.95, zz, yellowC, '#10151c', String(T.veh.cars), 6); } }); }
              // biển số toa treo từ mái trước mỗi toa (1 → 16)
              for (let car = 1; car <= 16; car++) { const zz = live((car - 0.5) * 25); if (zz === null) continue; sink.push({ z: zz, fn: () => { box(e + inward * 1.2, 4.9, 5.2, 0.02, zz, '#2c3d52'); tag(e + inward * 1.2 - 0.55, e + inward * 1.2 + 0.55, 4.25, 4.9, zz, blueC, '#fff', String(car), 5); } }); }
            }
            // bảng giờ tàu đi (発車標): treo giữa sân ga, hai bảng; sân ga của ta ghi chuyến và giờ khởi hành kế hoạch, sân ga khác ghi đồng hồ
            for (const b of [110, 300]) { const z0 = live(b); if (z0 === null) continue; const zz = SR ? SR.signZ(T.x, z0) : z0; if (zz <= ZN + 0.5 || inZone(q, zz)) continue; sink.push({ z: zz, fn: () => { box(xm - 1.4, 5.0, 5.3, 0.02, zz, '#2c3d52'); box(xm + 1.4, 5.0, 5.3, 0.02, zz, '#2c3d52');
              const a = P(xm - 1.7, 5.0, zz), bb = P(xm + 1.7, 4.0, zz), w2 = Math.abs(bb[0] - a[0]), hh = bb[1] - a[1]; if (w2 < 14 || hh < 8) return; ctx.fillStyle = signBg; ctx.fillRect(Math.min(a[0], bb[0]), a[1], w2, hh); ctx.fillStyle = '#ffb347'; ctx.textAlign = 'center';
              const mk2 = T.M[Math.min(T.k, T.M.length - 1)], dep = mk2 && mk2.dep != null ? mk2.dep : 0, tt = ((W.trip.t0 + dep) % 86400 + 86400) % 86400, hm = String(Math.floor(tt / 3600)).padStart(2, '0') + ':' + String(Math.floor(tt % 3600 / 60)).padStart(2, '0'), last = T.M[T.M.length - 1];
              const l1 = isOurs ? W.trip.label : hhmm((((W.trip.t0 + W.t) % 86400) + 86400) % 86400), l2 = isOurs ? (last.jp || last.name) + '  ' + hm : ''; let fs = hh * 0.36; ctx.font = 'bold ' + fs + 'px system-ui'; const t1 = ctx.measureText(l1).width; if (t1 > w2 * 0.92) { fs *= w2 * 0.92 / t1; ctx.font = 'bold ' + fs + 'px system-ui'; } ctx.fillText(l1, (a[0] + bb[0]) / 2, a[1] + hh * 0.42);
              if (l2) { ctx.fillStyle = '#9fe8a8'; let f2 = hh * 0.34; ctx.font = 'bold ' + f2 + 'px system-ui'; const t2 = ctx.measureText(l2).width; if (t2 > w2 * 0.92) { f2 *= w2 * 0.92 / t2; ctx.font = 'bold ' + f2 + 'px system-ui'; } ctx.fillText(l2, (a[0] + bb[0]) / 2, a[1] + hh * 0.84); } } }); }
            // thùng rác (ở mép giữa sân ga, so le với ghế), loa phát thanh và camera giám sát gắn trên cột mái
            for (let k = 0; k < 7; k++) { const zz = live(37 + 60 * k); if (zz === null || zz > 260) continue; const bx = xm + (hash(k * 7 + sd) < 0.5 ? -1 : 1) * Math.min(wdt * 0.2, 1.4); if (onStair(q, bx, zz) || inPit(q, bx, zz)) continue; sink.push({ z: zz, fn: () => { box(bx, PH, PH + 0.85, 0.28, zz, binC); box(bx, PH + 0.85, PH + 0.95, 0.31, zz, '#2f3a34'); } }); }
            for (let k = 0; k < 14; k++) { const zz = live(15 + 30 * k); if (zz === null || inZone(q, zz)) continue; sink.push({ z: zz, fn: () => { box(xm, 4.6, 5.1, 0.3, zz - 0.4, '#3b4655'); if (k % 3 === 0) { box(xm, 5.15, 5.45, 0.18, zz - 0.3, '#1a1f26'); const lp = P(xm, 5.3, zz - 0.32), s = c.f / zz; ctx.fillStyle = '#6fb0ff'; ctx.beginPath(); ctx.arc(lp[0], lp[1], Math.max(0.8, 0.05 * s), 0, 7); ctx.fill(); } } }); }
          }
          if (isOurs) {                // biển số đường (番線) treo dưới mái và nhân viên sân ga (đồng phục xanh, găng trắng, giơ tay chỉ tay xác nhận khi tàu vào)
            const zb = SR ? SR.signZ(T.x, q.d - sgR * 230) : q.d - sgR * 230, nth = Math.max(1, st.stops.indexOf(st.ours) + 1) + (hash(i * 31) < 0.5 ? 0 : 1);
            if (zb > ZN + 2 && zb < 420 && !inZone(q, zb)) sink.push({ z: zb, fn: () => { const a = P(xm - 1.6, 4.9, zb), b = P(xm + 1.6, 4.0, zb), w2 = Math.abs(b[0] - a[0]); if (w2 < 6) return; const hh = b[1] - a[1]; ctx.fillStyle = '#103a6a'; ctx.fillRect(Math.min(a[0], b[0]), a[1], w2, hh); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold ' + hh * 0.6 + 'px system-ui'; ctx.fillText(nth + '番線', (a[0] + b[0]) / 2, a[1] + hh * 0.72); } });
            const zs = q.d - sgR * 10, zs2 = q.d - sgR * 180;
            for (const [zz, pt] of [[zs, 1], [zs2, 0]]) if (zz > ZN + 0.5 && zz < 320) { const ex = adjs[0] === undefined ? xm : adjs[0] + (adjs[0] === p.xa ? 1 : -1) * 1.1;
              sink.push({ z: zz, fn: () => { const s = c.f / zz, a = P(ex, PH, zz), arm = T.v > 0.5 || T.phase === 'run' ? 1 : 0; ctx.fillStyle = '#1b2f55'; ctx.fillRect(a[0] - 0.24 * s, a[1] - 1.45 * s, 0.48 * s, 0.78 * s); ctx.strokeStyle = '#141f38'; ctx.lineWidth = Math.max(1, 0.12 * s); ctx.beginPath(); ctx.moveTo(a[0] - 0.1 * s, a[1] - 0.7 * s); ctx.lineTo(a[0] - 0.1 * s, a[1]); ctx.moveTo(a[0] + 0.1 * s, a[1] - 0.7 * s); ctx.lineTo(a[0] + 0.1 * s, a[1]); ctx.stroke(); ctx.fillStyle = '#d9b99b'; ctx.beginPath(); ctx.arc(a[0], a[1] - 1.6 * s, 0.13 * s, 0, 7); ctx.fill(); ctx.fillStyle = '#f2f2f2'; ctx.fillRect(a[0] - 0.15 * s, a[1] - 1.78 * s, 0.3 * s, 0.1 * s);
                ctx.strokeStyle = '#1b2f55'; ctx.lineWidth = Math.max(1, 0.12 * s); ctx.beginPath(); ctx.moveTo(a[0] + 0.22 * s, a[1] - 1.35 * s); const ang = arm && pt ? (-0.9 + 0.12 * Math.sin(now / 250)) : 0.5; ctx.lineTo(a[0] + 0.22 * s + Math.sin(ang) * 0.6 * s, a[1] - 1.35 * s - Math.cos(ang) * 0.6 * s * (arm && pt ? 1 : -1)); ctx.stroke(); ctx.fillStyle = '#fff'; const gx = a[0] + 0.22 * s + Math.sin(ang) * 0.6 * s, gy = a[1] - 1.35 * s - Math.cos(ang) * 0.6 * s * (arm && pt ? 1 : -1); ctx.fillRect(gx - 0.07 * s, gy - 0.07 * s, 0.14 * s, 0.14 * s); } }); }
          }
          if (isOurs) for (const zq of [q.d - sgR * 60, q.d - sgR * 180, q.d - sgR * 300, q.d + sgR * 60].map(z => SR ? SR.signZ(T.x, z) : z).filter(z => !inZone(q, z))) if (zq > ZN + 0.5 && (q.d - zq) * sgR < PB && (zq - q.d) * sgR < st.pf - 3) sink.push({ z: zq, fn: () => { const x0 = xm - 0.2, b = P(x0, PH, zq), t = P(x0, 3.1, zq), s = c.f / zq; ctx.strokeStyle = dark; ctx.lineWidth = Math.max(1, 0.12 * s); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); const cx2 = t[0], cy2 = t[1] - 0.45 * s; ctx.fillStyle = '#f4f4ee'; ctx.beginPath(); ctx.arc(cx2, cy2, 0.42 * s, 0, 7); ctx.fill(); ctx.strokeStyle = '#222'; ctx.lineWidth = Math.max(1, 0.05 * s); ctx.beginPath(); ctx.arc(cx2, cy2, 0.42 * s, 0, 7); ctx.moveTo(cx2, cy2); ctx.lineTo(cx2 + 0.25 * s * Math.sin(now / 60000 * 6.283), cy2 - 0.25 * s * Math.cos(now / 60000 * 6.283)); ctx.stroke(); } });       // đồng hồ cột (cố định trên sân ga, không đi theo camera)
        }
      }
      // cửa chắn sân ga (29/12/2026) [I: chốt qua mockup ga_tieu_chuan_3d.html]: tường trắng dày, ĐẶC, cao 1,3 m ở mọi mép sân kề đường dừng; chỉ cánh trượt là kính. Cửa đơn ở đầu và đuôi đoàn, chỗ nối hai toa dùng chung một cửa rộng 8,5 m.
      // Tường chia đoạn 5 m, mỗi đoạn xếp lớp theo mép GẦN nhất: mọi vật phía sau tường ở độ sâu lớn hơn đã vẽ trước nên bị che đúng, không nhìn xuyên. Đoạn mini không có cửa chắn.
      if (zExit === null && !S.miniStation(L, L.stations[m.i])) {
        const FH = 1.3, Xe = st.plat ? st.ours.x + st.platSign * PEDGE : null, kd = day * (1 - wx * 0.3), open = openDoors ? clamp((T.openT || 0) / 1.2, 0, 1) : 0;
        const hex = SR && SR.lineColorOf ? SR.lineColorOf(L, L.stations[m.i]) : '#2f7fc0', rgb = [1, 3, 5].map(n => parseInt(hex.slice(n, n + 2), 16));
        const white = mixc(lerpA([62, 68, 78], [206, 212, 222], stL * 0.85), [232, 235, 238], kd), cap = mixc(lerpA([46, 52, 60], [164, 172, 184], stL * 0.85), [184, 190, 196], kd), base = mixc(lerpA([34, 38, 46], [118, 126, 138], stL * 0.85), [150, 158, 165], kd), stripe = mixc(lerpA(rgb.map(v => v * 0.25), rgb.map(v => v * 0.8), stL * 0.85), rgb, kd), glass = day > 0.4 ? 'rgba(125,185,228,.5)' : 'rgba(170,205,235,' + (0.2 + 0.2 * stL).toFixed(2) + ')';
        const opens = []; for (let k = 1; k <= 15; k++) opens.push([25 * k, 8.5]); opens.push([3.5, 1.9], [396.5, 1.9]);
        const ops = opens.filter(([bb, w]) => bb + w / 2 < st.pb - 0.6).sort((u, v) => u[0] - v[0]);
        const NEAR = zMin > ZN ? zMin : 0.8;      // tường kéo sát tới camera để phủ hết rìa màn hình (các vật khác cắt ở ZN)
        for (const p of st.plats) for (const e of [p.xa, p.xb]) { if (!st.tracks.some(t => !t.virt && Math.abs(Math.abs(t.x - e) - PEDGE) < 0.01)) continue;
          const inward = e === p.xa ? 1 : -1, x1 = e + inward * 0.15, x2 = e + inward * 0.47, nx = Math.abs(x1 - c.lane) < Math.abs(x2 - c.lane) ? x1 : x2, fx = nx === x1 ? x2 : x1, xm = e + inward * 0.31, mine = Xe !== null && !m.mainStop && Math.abs(e - Xe) < 0.01, u = mine ? open : 0;
          // thứ tự xếp lớp: sân ga nằm SAU tường (nhìn từ camera) thì tường xếp theo mép gần, vẽ sau mọi vật trên sân. Sân ga nằm GIỮA camera và tường (mép bên kia) thì tường phải vẽ trước cột, ghế, người trên sân
          // nhưng sau tường ga phía sau: xếp theo đúng độ sâu của tường, chia mảnh ngắn khi ở gần (mảnh dài ~18% khoảng cách)
          const behind = Math.abs((p.xa + p.xb) / 2 - c.lane) < Math.abs(e - c.lane), key = (za, zb) => Math.max(behind ? za + 0.15 * (zb - za) : za, ZN + 0.01);
          // gộp để nhẹ (30/12/2026): mỗi đoạn tường giữa hai cửa là một mảng, các hình cùng màu tô chung một lượt; càng xa càng bỏ chi tiết, ngoài FAR m coi như tường liền (cửa không còn phân biệt được)
          const FAR = 220, cut = d - st.pb + 0.6 < FAR ? FAR : Math.max(NEAR, d - st.pb + 0.6);
          const fill = (list, col) => { ctx.fillStyle = col; ctx.beginPath(); for (const v of list) v.forEach((pt, n) => { const q = P(pt[0], pt[1], pt[2]); n ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.fill(); };      // các hình không chồng nhau ngược chiều nên gộp một đường vẫn đúng
          const face = (x, y0, y1, za, zb) => [[x, y0, za], [x, y0, zb], [x, y1, zb], [x, y1, za]], wall1 = (za, zb, endCap) => { fill([face(nx, PH, PH + FH, za, zb)], white); if (za < 140) fill([face(nx, PH, PH + 0.16, za, zb)], base); fill([face(nx, PH + FH - 0.26, PH + FH - 0.16, za, zb)], stripe); fill([[[nx, PH + FH, za], [nx, PH + FH, zb], [fx, PH + FH, zb], [fx, PH + FH, za]]], cap);
            if (endCap && za < 90) fill([[[nx, PH, za], [fx, PH, za], [fx, PH + FH, za], [nx, PH + FH, za]]], base); };
          const run = (za, zb, endCap) => { if (!behind) { sink.push({ z: key(za, zb), fn: () => wall1(za, zb, endCap) }); return; }
            for (let a = za; a < zb - 0.05;) { const b = Math.min(zb, a + clamp(a * 0.18, 2, 40)), a1 = a, b1 = b < zb ? b + 0.05 : b, first = a === za; sink.push({ z: key(a1, b), fn: () => wall1(a1, b1, endCap && first) }); a = b; } };      // gối nhau 5 cm để không hở khe giữa các mảnh
          { const za = Math.max(cut, NEAR), zb = Math.min(d + st.pf - 0.6, 700); if (zb > za + 0.5) run(za, zb, false); }
          let from = -st.pf + 0.6; const segs = []; for (const [bb, w] of ops) { segs.push([from, bb - w / 2]); from = bb + w / 2; } segs.push([from, st.pb - 0.6]);
          for (const [b0, b1] of segs) { const s0 = d - b1, za = Math.max(s0, NEAR), zb = Math.min(d - b0, cut); if (zb <= za + 0.05) continue;
            run(za, zb, s0 > NEAR); }
          for (const [bb, w] of ops) { const s0 = d - bb - w / 2, s1 = d - bb + w / 2, mid = d - bb; if (s1 <= NEAR + 0.1 || s0 >= cut) continue;
            sink.push({ z: key(s0, s1), fn: () => { const glassQ = [], whiteQ = [], near = s0 < 120;
              for (const [pa0, pb] of [[mid + u * w / 2, s1], [s0, mid - u * w / 2]]) { const pa = Math.max(pa0, NEAR); if (pb - pa < 0.05) continue;      // cánh trượt vào trong tường
                glassQ.push(face(xm, PH + 0.3, PH + FH - 0.16, pa, pb)); whiteQ.push(face(xm, PH + FH - 0.16, PH + FH - 0.06, pa, pb));
                whiteQ.push(face(xm, PH + 0.06, PH + 0.3, pa, pb));      // thanh dưới luôn vẽ (cùng một lượt tô) để không hở chân cửa
                if (near) { const nm = Math.max(1, Math.round((pb - pa) / 1.4)); for (let i = 0; i <= nm; i++) { const z = pa + (pb - pa) * i / nm; whiteQ.push(face(xm, PH + 0.3, PH + FH - 0.16, Math.max(pa, z - 0.04), Math.min(pb, z + 0.04))); } } }
              const jz = s0 < 90 ? [s1, s0].filter(z => z - 0.07 > NEAR) : [];
              if (jz.includes(s1)) { fill([[[x1, PH, s1 - 0.07], [x2, PH, s1 - 0.07], [x2, PH + FH + 0.08, s1 - 0.07], [x1, PH + FH + 0.08, s1 - 0.07]]], base); fill([face(nx, PH, PH + FH + 0.08, s1 - 0.07, s1 + 0.07)], cap); }      // trụ xa trước, rồi cánh cửa, rồi trụ gần
              if (glassQ.length) fill(glassQ, glass); if (whiteQ.length) fill(whiteQ, white);
              if (jz.includes(s0)) { fill([[[x1, PH, s0 - 0.07], [x2, PH, s0 - 0.07], [x2, PH + FH + 0.08, s0 - 0.07], [x1, PH + FH + 0.08, s0 - 0.07]]], base); fill([face(nx, PH, PH + FH + 0.08, s0 - 0.07, s0 + 0.07)], cap); } } }); } }
      }
      // biển tên ga ở sân ga kề đường dừng của ta (vạch đích xanh và biển 300/200/100/50/25/10 m đã bỏ, 29/12/2026)
      if (st.plat && !m.mainStop) {
        if (q.stopHere || q.isT || (SR && SR.drawSign)) for (const zz of [q.d - sgR * 70, q.d - sgR * 170, q.d - sgR * 270, q.d + sgR * 30].map(z => SR ? SR.signZ(T.x, z) : z).filter(z => !inZone(q, z))) if (zz > ZN + 0.5 && (q.d - zz) * sgR < PB && (zz - q.d) * sgR < st.pf - 3) sink.push({ z: zz, fn: () => { if (SR && SR.drawSign) { SR.drawSign(SRenv, q, zz); return; } const xc = (st.plat.xa + st.plat.xb) / 2, a = P(xc + 3.4, 4.6, zz), b = P(xc - 3.4, 3.7, zz), x0 = Math.min(a[0], b[0]), ww = Math.abs(b[0] - a[0]); if (ww < 8) return; ctx.fillStyle = '#1f6f4a'; ctx.fillRect(x0, a[1], ww, b[1] - a[1]); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; const label = I18N.lang === 'ja' && m.jp ? m.jp + (root.STATION_KANA && root.STATION_KANA[m.jp] ? '【' + root.STATION_KANA[m.jp] + '】' : '') : (m.jp || '') + '  ' + m.name; let fs = Math.max(7, (b[1] - a[1]) * 0.42); ctx.font = 'bold ' + fs + 'px system-ui'; const tw = ctx.measureText(label).width; if (tw > ww * 0.92) { fs *= ww * 0.92 / tw; ctx.font = 'bold ' + fs + 'px system-ui'; } ctx.fillText(label, x0 + ww / 2, a[1] + (b[1] - a[1]) * 0.66); } });
      }
    }
    };
    drawStations();

    // ---- dây điện trên cao (mỗi đường) và trụ điện giữa hai đường chính
    // giá đỡ dây điện: kiểu theo kết cấu và bối cảnh (S.supportAt): cổng thép Vトラス (nền đắp), xà ống thép nhẹ (cầu cạn, cầu), xà かご (ga nhiều đường), cột bên + tay đòn xoay (đường đơn), giá treo trên trần (hầm); cột thép / bê tông / ống thép đổi theo đoạn. Không bao giờ có cột giữa hai đường (S.supportColumns): hai cột ở hai mép ngoài.
    const gantry = (zq, xa, xb, heads, noPair) => zq >= physLoZ && zq <= physHiZ && !inBridge(zq) && items.push({ z: zq, fn: () => { if (SR && !noPair && zExit === null && S.structAt(L, km(zq)) !== 't') { const qs = sts.find(q2 => zq >= q2.d - q2.st.pb + 2 && zq <= q2.d + q2.st.pf - 2); if (qs && SR.drawSupport(SRenv, qs, zq, mixc([24, 30, 38], [96, 108, 122], day * (1 - wx * 0.3)), mixc([18, 92, 76], [64, 186, 156], day * (1 - wx * 0.3)))) return; } const sg = !!(L.single && L.single.length) && S.singleEff(W, T.x + zq) > 0.6 && Math.max(...heads) - Math.min(...heads) < 2.5, sup = S.supportAt(L, W.lineId, km(zq), { single: sg, wide: Math.abs(xb - xa) > 18 || shr(zq) && heads.slice().sort((p, q) => p - q).reduce((n, h, i, a) => n + (i === 0 || h - a[i - 1] >= 2 ? 1 : 0), 0) >= 4 }), s = c.f / zq, dl = day * (1 - wx * 0.3), colB = mixc([24, 30, 38], [96, 108, 122], dl);
      const lampGrad = (base, Xrel, G) => { if (!lampSky) return base; const ys = [8, 6, 4, 2, 0.4], cs = ys.map(y => lampSky.shade(base, lampSky.I(Xrel, y, zq, lampWk) * lampLvl, G)); if (cs.every(v => v === base)) return base;
        const t0 = P(0, 8.2, zq)[1], t1 = P(0, 0, zq)[1]; if (!(t1 - t0 > 1)) return base; const g = ctx.createLinearGradient(0, t0, 0, t1); ys.forEach((y, i) => g.addColorStop(clamp((P(0, y, zq)[1] - t0) / (t1 - t0), 0, 1), cs[i])); return g; };      // cột và xà sáng theo độ cao: gần thì sáng phần thấp, xa thì sáng cả cột
      const col = lampGrad(colB, 0.5 * (xa + xb) - lampAx(zq), 2.4);
      const pcB = sup.pole === 'conc' ? mixc([62, 64, 62], [172, 172, 164], dl) : sup.pole === 'pipe' ? mixc([44, 50, 60], [138, 148, 158], dl) : colB, pc = lampGrad(pcB, Math.min(Math.abs(xa - lampAx(zq)), Math.abs(xb - lampAx(zq))), 2.4), pw = sup.pole === 'conc' ? 0.55 : sup.pole === 'pipe' ? 0.22 : 0.3;
      // Bo cuc giá đỡ mới (27/11/2026): S.supportPlan chon kieu theo so duong rieng biet: tay don tung duong (ngoai ga), hai thanh thep goc tu (duong doi trong ga), xa dan + bo treo doi (3 duong tro len), tran ham; cot luon nam ngoai hai mep hanh lang nen khong cam vao ray hay san ga
      const plan = S.supportPlan(heads, xa, xb, { kind: sup.kind, inSt: noPair ? false : !!inStationZone(zq, zq) || inWideZone(zq), throat: !noPair && !!inStationZone(zq, zq) && !onPlat(zq), noPair: !!noPair }), yC = 5.2, pipe = sup.kind === 'pipe', insc = mixc([18, 92, 76], [64, 186, 156], dl);
      if (SHW && plan.cols.length) { const hc = plan.type === 'cant' ? 10 : sup.kind === 'pipe' ? 8.5 : 7.8, pts = plan.cols.map(xc => { let f = 1; const dz = SHW.mz * hc; if (dz < 0 && zq + dz < ZN + 0.5) f = Math.max(0, (zq - ZN - 0.5) / -dz); return [xc, xc - SHW.mx * hc * f, zq + dz * f]; });      // bóng cột (và xà ngang nối hai cột) đổ xuống nền theo hướng nắng
        ctx.fillStyle = 'rgba(0,0,0,' + (SHW.a * Math.max(0, 1 - zq / 900)).toFixed(3) + ')'; for (const [xc, xe, ze] of pts) { const w = 0.3; const a0 = P(xc - w, 0, zq), b0 = P(xc + w, 0, zq), b1 = P(xe + w, 0, ze), a1 = P(xe - w, 0, ze); ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(a1[0], a1[1]); ctx.closePath(); ctx.fill(); }
        if (pts.length === 2) { const p0 = pts[0], p1 = pts[1], a0 = P(p0[1], 0, p0[2]), b0 = P(p1[1], 0, p1[2]); ctx.lineWidth = Math.max(0.8, 0.5 * c.f * CAMH / (Math.max(p0[2], 4) * Math.max(p0[2], 4))); ctx.strokeStyle = ctx.fillStyle; ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(b0[0], b0[1]); ctx.stroke(); } }
      const seg = (x0, y0, x1, y1, w) => { const a = P(x0, y0, zq), b = P(x1, y1, zq); ctx.lineWidth = Math.max(1, w * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
      const insV = (x, yTop, yBot) => { if (s <= 2.2 || yTop - yBot < 0.05) return; ctx.strokeStyle = insc; const n = Math.max(2, Math.round((yTop - yBot) / 0.14)); for (let q = 0; q < n; q++) { const y = yTop - 0.04 - (yTop - yBot - 0.08) * q / Math.max(1, n - 1); seg(x - 0.14, y, x + 0.14, y, 0.06); } seg(x, yTop, x, yBot, 0.03); ctx.strokeStyle = col; };      // chuoi su treo dung tu xa/tay don xuong day treo (6,6 m) ngay tren duong
      const insH = (x, y) => { if (s <= 2.2) return; ctx.strokeStyle = insc; for (let q = 0; q < 4; q++) seg(x - 0.2 - q * 0.16, y - 0.14, x - 0.2 - q * 0.16, y + 0.14, 0.07); ctx.strokeStyle = col; };      // chuoi su nam ngang canh tru cua bo treo doi
      const hang = (q, hiY, loY, barY, topAt, yShared) => { const xm = q.xm, e = Math.abs(q.xb - q.xa) / 2 - 0.35, okx = x => !q.real || q.real.includes(x);      // bo treo doi: hop xam o xa, tru, thanh ngang + hai thanh cheo chu V, hai moc rui xuong day dan dien (chi mot ben khi la lan le)
        ctx.strokeStyle = col; ctx.fillStyle = col; { const a = P(xm - 0.6, hiY, zq), b = P(xm + 0.6, loY, zq); ctx.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); }
        seg(xm, loY, xm, yC, 0.2); if (!q.real) { seg(xm - 0.1, yShared, xm - 0.9, yShared, 0.08); insH(xm, yShared); }      // day tren dung chung cua hai duong (3 day: 1 day tren + 2 day dan dien) noi vao dau tay ngang co su nam ngang
        for (const x of [q.xa, q.xb]) { if (!okx(x)) continue; const sd = x < xm ? -1 : 1; if (topAt && q.real) insV(x, topAt(x), 6.6); seg(xm, barY, xm + sd * e, barY, 0.1); seg(xm, yC, xm + sd * e, barY, 0.07);
          if (s > 2.2) { const a = P(xm + sd * e, barY, zq), k = P(x, barY + 0.1, zq), d = P(x, yC, zq); ctx.lineWidth = Math.max(1, 0.06 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(k[0], k[1], d[0], d[1]); ctx.stroke(); } } };
      const cant = (px, lx) => { const yA = 5.9, yU = 9.4, Lh = Math.abs(lx - px);      // 4/12/2026: tay tren cao 8,0 m (truoc 7,2 m), day treo ngoai ga 7,4 m (xem shareFrom); tay duoi 5,9 m giu nguyen      // tay don: tay tren manh DAI BANG MOT PHAN BA tay duoi, chuoi su o dau tay tren (cach cot mot phan ba tay duoi) noi voi day treo; tay duoi thon co thanh chong cheo va moc rui xuong day dan dien
        const ux = px + (lx - px) / 3; ctx.strokeStyle = col; seg(px, yU, ux, yU, 0.1); insV(ux, yU, yU - 0.6); seg(px, yA, lx, yA, 0.16); seg(px, yA - 0.9, px + (lx > px ? 1 : -1) * Lh * 0.78, yA, 0.08); seg(lx, yA, lx, yC, 0.06); };
      if (plan.type === 'tunnel') {      // ham: khong cot, khong xa: bo treo doi cam thang vao tran ham
        if (s > 2.2) { ctx.strokeStyle = col; for (const q of plan.posts) hang(q, 6.6, 6.2, 5.75, null, 6.1); for (const x of plan.drops) { seg(x - 0.3, 6.6, x + 0.3, 6.6, 0.09); seg(x, 6.6, x, yC, 0.1); } for (const x of plan.singles) { seg(x - 0.3, 6.6, x + 0.3, 6.6, 0.09); seg(x, 6.6, x, 5.3, 0.09); } } return; }
      const yb = 6.8, top = yb + 0.8, loB = sup.kind === 'cage' ? top - 1.3 : top - 0.8, hiB = top;      // 17/12/2026: khong con xa ong don ngang (kieu 'pipe' tren cau can): moi xa ngang deu la xa dan dan luoi (hai thanh chinh + giang zich zac)
      const colTop = plan.type === 'cant' ? 10 : plan.type === 'gable' ? 7.1 : top + 0.2;
      ctx.strokeStyle = pc; for (const x of plan.cols) seg(x, 0, x, colTop, pw);
      ctx.strokeStyle = col;
      if (plan.type === 'cant') { for (const [px, lx] of plan.arms) cant(px, lx); }
      else if (plan.type === 'gable') { const c0 = plan.cols[0], c1 = plan.cols[1], xm = (c0 + c1) / 2, yE = 7.0, h = (c1 - c0) / 2;      // hai thanh thep goc tu up nguoc nhu mai nha (khong phai mai che ga)
        seg(c0, yE, xm, 7.8, 0.22); seg(xm, 7.8, c1, yE, 0.22); if (s > 2.2) { seg(c0, yE - 0.13, xm, 7.67, 0.08); seg(xm, 7.67, c1, yE - 0.13, 0.08); seg(c0, yE - 0.7, c0 + h * 0.35, yE + 0.28, 0.08); seg(c1, yE - 0.7, c1 - h * 0.35, yE + 0.28, 0.08); }
        for (const q of plan.posts) hang(q, 7.8, 6.8, 6.1, x => 7.0 + 0.8 * (1 - Math.abs(x - xm) / h) - 0.13, 6.6); }
      else { const xa2 = plan.cols[0], xb2 = plan.cols[1], a1 = P(xa2, top, zq), b1 = P(xb2, top, zq);
        ctx.lineWidth = Math.max(1, (sup.kind === 'cage' ? 0.28 : 0.3) * s); ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]);
        { const a2 = P(xa2, loB, zq), b2 = P(xb2, loB, zq); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); } ctx.stroke();
        if (s > 3) { const n = Math.max(3, Math.round(Math.abs(xb2 - xa2) / 2.4)); ctx.lineWidth = Math.max(1, 0.07 * s); ctx.beginPath(); for (let q = 0; q <= n; q++) { const x = xa2 + (xb2 - xa2) * q / n, p = P(x, q % 2 ? top : loB, zq); q ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); }      // Vトラス / かご: giang zich zac giua hai thanh chinh
        for (const q of plan.posts) hang(q, hiB, loB, 6.1, () => loB, 6.6);
        if (s > 2.2) { ctx.strokeStyle = col; for (const x of plan.singles) { insV(x, loB, 6.6); seg(x, 6.6, x, 5.3, 0.05); } } }
      if (inSnow && plan.type !== 'cant') { const a1 = P(plan.cols[0], plan.type === 'gable' ? 7.9 : top + 0.2, zq), b1 = P(plan.cols[1], plan.type === 'gable' ? 7.9 : top + 0.2, zq); ctx.fillStyle = '#f2f6fb'; ctx.fillRect(Math.min(a1[0], b1[0]), a1[1] - 1, Math.abs(b1[0] - a1[0]), 2); } } });
    const headsAt = z => { const hs = [mainX(z), oppAt(z)]; for (const q of sts) for (const t of q.st.tracks) { if (t.main || t.virt || (t.tks === 5 && xbTail(z)) || (t.fkr && !t.omr && fkOn && !shr(z)) || (t.omr && fkOn ? (W.dir === 'down' ? (z < q.d - FA || z > fkZJ) : (z > q.d + FB || z < fkZJ)) : (z < q.d - FA || z > q.d + FB)) || (t.in0 !== undefined && !t.tks && !t.fkr && (z < q.d - t.in0 || z > q.d + t.out0 + (t.len2 || t.len)))) continue; const hx = LAY.trackX(t, T.x + z, q.m.s); if (hs.every(h => Math.abs(h - hx) > 0.6)) hs.push(hx); } if (fkOm && shr(z)) for (const x of S.trunkLanes(W, T.x + z)) if (!(x - 3.2 > xr(z) + 0.5 || x + 3.2 < xl(z) - 0.5) && hs.every(h => Math.abs(h - x) > 0.6)) hs.push(x); if (xbOn && xbTail(z)) { const bb = xbL(z).B; if (Math.abs(bb) < 9 && hs.every(h => Math.abs(h - bb) > 0.6)) hs.push(bb); } return hs; };      // Takasaki: đường Hokuriku lên (B) cũng có dây điện nên từ 3 đường trở lên dùng xà dàn chung (không còn tay đòn đơn)   // ngã rẽ Omiya: làn của tuyến kia còn trong hành lang (A, B của tuyến cha; hai đường chính Tohoku của tuyến con) dùng chung cổng với đường của ta      // cac duong co day dien o hanh lang tai z (dung chung cho cong do day va cach noi day)
    const planMemo = new Map(), planAt = z => { const key = Math.round(T.x + z); let r = planMemo.get(key); if (r === undefined) { const zz = key - T.x, hs = headsAt(zz);      // khoa theo vi tri tuyet doi (met): truoc day khoa theo z tuong doi nen diem lay mau truot theo tau, bo tri giá nhay moi khung hinh
       r = S.supportPlan(hs, xr(zz) + 1.0, xl(zz) - 1.0, { kind: S.structAt(L, km(zz)) === 't' ? 'tunnel' : 'x', inSt: !!inStationZone(zz, zz) || inWideZone(zz), throat: !!inStationZone(zz, zz) && !onPlat(zz) }); planMemo.set(key, r); } return r; };
    const shareFrom = (p, z, x) => { for (const q of p.posts) if (!q.real) { if (Math.abs(x - q.xa) < 1.2 || Math.abs(x - q.xb) < 1.2) return { x: q.xm - 0.9, y: S.structAt(L, km(z)) === 't' ? 6.1 : 6.6 }; } if (p.type === 'cant') for (const [px, lx] of p.arms) if (Math.abs(x - lx) < 1.2) return { x: px + (x - px) / 3, y: 8.8 }; return null; };      // tay don ngoai ga: day treo 7,4 m (cao hon day treo trong ga 6,6 m); day noi giua hai gia nen tu tu nang len / ha xuong khi ra / vao ga      // vi tri day treo (day tren) tai mot giá: dung chung o dau tay ngang canh tru (bo doi) hoac o dau tay tren (tay don); khong co thi nam ngay tren duong
    const lowHid = (xf, yo) => (xbOn && W.lineId === 'jts' && yo) ? z => yo(z) < -1.5 && S.structAt(L, km(z)) === 'v' && xf(z) > xl(z) - 0.3 && xf(z) < xr(z) + 0.3 : null;      // đường thấp hơn cầu và nằm dưới mặt cầu: bị che
    const wire = (xf, z0, z1, yo, hsf) => { const zs = zsteps(Math.max(z0, zMin, physLoZ), Math.min(z1, zLim, physHiZ)); if (zs.length < 2) return; const yy = z => yo ? yo(z) : 0, hid = lowHid(xf, yo); ctx.beginPath(); { let on0 = false; for (const z of zs) { if (hid && hid(z)) { on0 = false; continue; } const p = P(xf(z), 5.2 + yy(z), z); on0 ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); on0 = true; } } ctx.stroke();
      const offMemo = new Map(), offAt = k => { let r = offMemo.get(k); if (r === undefined) { const zk = k * POLE_SP - T.x; r = [0, 0]; if (hsf !== false) { const xk = xf(zk), hs = hsf ? hsf(zk) : null; if (hsf && !hs.length) { offMemo.set(k, r); return r; } const p = hs ? S.supportPlan(hs, Math.max(...hs) + 3.9, Math.min(...hs) - 3.9, { kind: 'x', inSt: false, noPair: true }) : planAt(zk), sh = shareFrom(p, zk, xk); if (sh) r = [sh.x - xk, sh.y - 6.6]; } offMemo.set(k, r); } return r; };      // day treo chi dich chuyen tai cac giá (moi 50 m) roi noi thang giua hai giá: khong rối o ghi/ngã rẽ
      const lw = ctx.lineWidth; ctx.lineWidth = Math.max(0.6, lw * 0.7); ctx.beginPath(); let on = false; for (const z of zs) { if (z > 900) break; if (hid && hid(z)) { on = false; continue; } const k0 = Math.floor((T.x + z) / POLE_SP), zk0 = k0 * POLE_SP - T.x, tk = (z - zk0) / POLE_SP, o0 = offAt(k0), o1 = offAt(k0 + 1), p = P(xf(z) + o0[0] + (o1[0] - o0[0]) * tk, 6.6 + o0[1] + (o1[1] - o0[1]) * tk + yy(z), z); on ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); on = true; } ctx.stroke();      // dây treo (messenger)
      ctx.lineWidth = lw; };      // moi duong chi 2 day: day dan dien (5,2 m) o duoi va day treo (6,6 m) o tren noi voi su cach dien cua gia do; khong ve them day phu (27/11/2026)      // dây phụ (compound nặng: Tokaido, Sanyo, Joetsu, Tohoku phía nam Morioka...)
    ctx.strokeStyle = 'rgba(40,52,66,.9)'; ctx.lineWidth = 1.2;
    { const clipU = (lo, hi) => W.dir === 'down' ? [lo, Math.min(hi, xbZJ)] : [Math.max(lo, xbZJ), hi], isH = xbOn && W.lineId === 'hok', w0 = isH && xbReal === 'up' ? clipU(ZN, ZF) : [ZN, ZF], w1 = isH && xbReal !== 'up' ? clipU(ZN, ZF) : [ZN, ZF];
      if (fkFollow) { for (const [a, b] of [[ZN, Math.min(ZF, fkZJ)], [Math.max(ZN, fkZJ), ZF]]) if (b > a) { wire(mainX, a, b); wire(oppAt, a, b); } } else if (omOn) { wire(mainX, w0[0], w0[1]); const r = omZr(0, LAY.OMU.endOpp); wire(omOppT, Math.max(w1[0], r[0]), Math.min(w1[1], r[1]), undefined, z => [omOppT(z)]); } else { wire(mainX, w0[0], w0[1]); wire(oppAt, w1[0], w1[1]); }
      if (xbOn) { const bz = W.dir === 'down' ? [Math.max(ZN, xbZC), ZF] : [ZN, Math.min(ZF, xbZC)], yo = yB; wire(z => xbL(z).B, bz[0], bz[1], yB, false);
        ctx.strokeStyle = 'rgba(214,222,232,.9)'; ctx.lineWidth = 1.5; for (const sx of [-0.72, 0.72]) { ctx.beginPath(); let brk = false; for (let z = Math.max(bz[0], ZN), f = true; z <= bz[1]; z += z < 400 ? 10 : 40, f = false) { const hd = lowHid(z2 => xbL(z2).B, yo); if (hd && hd(z)) { brk = true; continue; } const p = P(xbL(z).B + sx, 0.15 + (yo ? yo(z) : 0), z); (f || brk) ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); brk = false; } ctx.stroke(); }
        ctx.strokeStyle = 'rgba(40,52,66,.9)'; ctx.lineWidth = 1.2; } }
    for (const jc of L.meta.junctions || []) { const sj = S.sOfKm(jc.km, W.dir, L.kmEnd) - T.x, xbJ = !!jc.xb && W.lineId === 'jts', tx = xbJ ? z => xbL(z).A : z => S.trunkOff(W, T.x + z), yo = jc.xb ? dEl : null; let a = Math.max(ZN, W.dir === 'down' ? sj : sj - 3200), b = Math.min(ZF, W.dir === 'down' ? sj + 3200 : sj);
      if (jc.run) { if (W.dir === 'down') a = Math.max(a, sj + 0.5); else b = Math.min(b, sj - 0.5); }
      if (b > a) { const cl = trunkClip(sj, a, b, ZN); if (!cl) continue; [a, b] = [Math.max(a, cl[0]), Math.min(b, cl[1])]; }
      if (b > a && jc.fk && !fkFollow) { for (const k of ['A', 'B']) { const lf = z => fkL(z)[k]; wire(lf, a, b, null, z => { const l = fkL(z), outC = x => x - 3.2 > xr(z) + 0.5 || x + 3.2 < xl(z) - 0.5; return Math.abs(l.A - l.B) < 10 ? (outC(l.A) || outC(l.B) ? [l.A, l.B] : []) : (outC(l[k]) ? [l[k]] : []); }); ctx.strokeStyle = 'rgba(214,222,232,.9)'; ctx.lineWidth = 1.5;
          for (const sx of [-0.72, 0.72]) { ctx.beginPath(); for (let z = a, fst = true; z <= b; z += z < 400 ? 10 : 40, fst = false) { const p = P(lf(z) + sx, 0.15, z); fst ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke(); } ctx.strokeStyle = 'rgba(40,52,66,.9)'; ctx.lineWidth = 1.2; }
        for (let k = Math.ceil((T.x + a) / POLE_SP), z = k * POLE_SP - T.x; z < b; k++, z = k * POLE_SP - T.x) { const l = fkL(z), outC = x => x - 3.2 > xr(z) + 0.5 || x + 3.2 < xl(z) - 0.5, oA = outC(l.A), oB = outC(l.B);      // giá đỡ dây điện của A, B khi đã tách khỏi hành lang (cặp sát nhau dùng chung một cổng)
          if (Math.abs(l.A - l.B) < 10) { if (oA || oB) gantry(z, Math.max(l.A, l.B) + 3.9, Math.min(l.A, l.B) - 3.9, [l.A, l.B], true); } else { if (oA) gantry(z, l.A + 3.9, l.A - 3.9, [l.A]); if (oB) gantry(z, l.B + 3.9, l.B - 3.9, [l.B]); } } }      // ngã rẽ Yamagata (fk): hai đường rìa kéo dài A, B (dây điện và ray luôn thấy được dù ở xa)
      else if (b > a) { const dls = xbJ ? [0] : S.branchDeltas(W, jc); for (const dl of dls) wire(z => tx(z) + dl, a, b, yo, xbJ ? false : z => Math.abs(tx(z)) >= 20 ? dls.map(d2 => tx(z) + d2) : []); ctx.strokeStyle = 'rgba(214,222,232,.9)'; ctx.lineWidth = 1.5; for (const sx of xbJ ? [-0.72, 0.72] : dls.flatMap(dl => [dl - 0.72, dl + 0.72])) { ctx.beginPath(); let brk = false; for (let z = a, f = true; z <= b; z += z < 400 ? 10 : 40, f = false) { const hd = xbJ ? lowHid(tx, yo) : null; if (hd && hd(z)) { brk = true; continue; } const p = P(tx(z) + sx, 0.15 + (yo ? yo(z) : 0), z); (f || brk) ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); brk = false; } ctx.stroke(); }       // ray đường Tohoku luôn thấy được dù ở xa
        for (let k = Math.ceil((T.x + a) / POLE_SP), z = k * POLE_SP - T.x; z < b; k++, z = k * POLE_SP - T.x) if (!jc.xb && Math.abs(tx(z)) >= 20) gantry(z, tx(z) + dls[0] + 3.9, tx(z) + dls[dls.length - 1] - 3.9, dls.map(dl => tx(z) + dl), true); }       // cặp đường nhánh / đường chính đã tách xa: cổng riêng; còn sát nhau thì dùng chung cổng của hành lang
      ctx.strokeStyle = 'rgba(40,52,66,.9)'; ctx.lineWidth = 1.2; }
    for (const q of sts) for (const t of q.st.tracks) { if (t.main) continue; const rf = fkOn && t.fkr, ex = t.in0 !== undefined && !t.tks && !rf; wire(z => LAY.trackX(t, T.x + z, q.m.s), rf && W.dir === 'up' ? Math.min(q.d - FA, fkZJ) : ex ? Math.max(q.d - FA, q.d - t.in0) : q.d - FA, rf && W.dir === 'down' ? Math.max(q.d + FB, fkZJ) : ex ? Math.min(q.d + FB, q.d + t.out0 + (t.len2 || t.len)) : q.d + FB); }      // Fukushima: đường rìa kéo dài tới ngã rẽ nên dây điện cũng kéo dài
    for (const q of sts) for (const Z of zonesOf(q)) { const zb = Math.min(Z.zc, ZF); if (zb <= ZN + 1) continue;      // dây ở phía trước cầu (gần camera hơn) phải nổi trên cầu: vẽ lại đoạn đó ngay sau khi vẽ cầu
      items.push({ z: Z.zc - 0.02, fn: () => { const s0 = ctx.strokeStyle, w0 = ctx.lineWidth; ctx.strokeStyle = 'rgba(40,52,66,.9)'; ctx.lineWidth = 1.2; wire(mainX, ZN, zb); wire(oppAt, ZN, zb); for (const t of q.st.tracks) if (!t.main) wire(z => LAY.trackX(t, T.x + z, q.m.s), Math.max(ZN, q.d - FA), zb); ctx.strokeStyle = s0; ctx.lineWidth = w0; } }); }
    if (omOn) for (let k = Math.ceil((T.x + ZN) / POLE_SP), z = k * POLE_SP - T.x; z < Math.min(1600, zLim); k++, z = k * POLE_SP - T.x) { const t = omOppT(z), u = omUz(z); if (Math.abs(t) > 12 && u >= LAY.OMU.split[1] && u <= LAY.OMU.endOpp) gantry(z, t + 3.9, t - 3.9, [t]); }      // Omagari: the other line, far away, has its own support gantries (its wire used to hang in the air)
    for (let k = Math.ceil((T.x + ZN) / POLE_SP), z = k * POLE_SP - T.x; z < Math.min(1600, zLim); k++, z = k * POLE_SP - T.x) { if (fkOm && !shr(z)) { const own = [mainX(z), oppAt(z)], tl = S.trunkLanes(W, T.x + z).filter(x => !(x - 3.2 > xr(z) + 0.5 || x + 3.2 < xl(z) - 0.5)), hs = headsAt(z);
      if (tl.length) { const lo1 = Math.min(...own), hi1 = Math.max(...own), lo2 = Math.min(...tl), hi2 = Math.max(...tl), gapG = Math.max(lo1, lo2) - Math.min(hi1, hi2); if (gapG >= 7.9) { gantry(z, hi1 + 3.9, lo1 - 3.9, hs); gantry(z, hi2 + 3.9, lo2 - 3.9, tl, true); } else gantry(z, Math.max(hi1, hi2) + 3.9, Math.min(lo1, lo2) - 3.9, hs.concat(tl.filter(x => hs.every(h => Math.abs(h - x) > 0.6)))); continue; } }
      gantry(z, xr(z) + 1.0, xl(z) - 1.0, headsAt(z)); }       // heads include the station siding / branch tracks so their wires have a support beam (before: only the two main tracks, branch wire hung in the air)       // cổng đỡ dây điện dùng chung cho mọi tuyến: hai cột ở hai mép hành lang (đã gồm đường ga và nhánh còn sát) + xà ngang
    // ---- nền đất: hàng rào thép (cao ngang tàu) cách cột giá đỡ 1 m về phía ngoài; chỉ ở kết cấu nền đất, ngoài vùng ga, hở ở đường ngang (S.fenceAt); mắt lưới mờ để vẫn thấy cảnh phía sau
    if (zExit === null) {
      const FH = S.FENCE_H, xz = (W.xings || []).map(g => g.s - T.x), lo = Math.max(ZN, physLoZ), hi = Math.min(ZF, physHiZ), fcol = mixc([34, 44, 50], [150, 164, 170], day * (1 - wx * 0.3)), rg = (col, a) => col.replace('rgb', 'rgba').replace(')', ',' + a + ')'),
        fOk = z => S.fenceAt(L, km(z), !!inStationZone(z, z)) && !xz.some(q => Math.abs(q - z) < S.FENCE_XGAP), zs = zsteps(lo, hi);
      // Omagari: hàng rào ôm cả hai đường khi chúng còn gần nhau (≤ 24 m); khi tách xa hơn mỗi đường có hàng rào riêng (đường kia không đi xuyên rào)
      const omLim = z => omUz(z) <= LAY.OMU.endOpp, fenceLines = omOn ? [{ ef: z => Math.max(0, omOppT(z)) + 4.9, ok: z => Math.abs(omOppT(z)) <= 24 }, { ef: z => Math.min(0, omOppT(z)) - 4.9, ok: z => Math.abs(omOppT(z)) <= 24 },
        { ef: () => 4.9, ok: z => Math.abs(omOppT(z)) > 24 }, { ef: () => -4.9, ok: z => Math.abs(omOppT(z)) > 24 },
        { ef: z => omOppT(z) + 4.9, ok: z => Math.abs(omOppT(z)) > 24 && omLim(z) }, { ef: z => omOppT(z) - 4.9, ok: z => Math.abs(omOppT(z)) > 24 && omLim(z) }]
        : [{ ef: z => xr(z) + 1.0 + S.FENCE_OFF, ok: () => true }, { ef: z => xl(z) - 1.0 - S.FENCE_OFF, ok: () => true }];
      for (const fl of fenceLines) { const ef = fl.ef;
        for (let i = 0; i + 1 < zs.length; i++) { const a = zs[i], b = zs[i + 1], zm = (a + b) / 2; if (b <= a || !fOk(zm) || !fl.ok(zm)) continue;
          items.push({ z: zm, fn: () => { const al = fadeA(zm), ea = ef(a), eb = ef(b), p0 = P(ea, 0, a), p1 = P(eb, 0, b), p2 = P(eb, FH, b), p3 = P(ea, FH, a), w = Math.max(0.8, 0.06 * c.f / zm);
            quad(p0, p1, p2, p3, rg(fcol, (0.2 * al).toFixed(3))); ctx.strokeStyle = rg(fcol, (0.75 * al).toFixed(3)); ctx.lineWidth = w; ctx.beginPath();
            for (const y of [FH, FH * 0.5, 0.15]) { const u = P(ea, y, a), v = P(eb, y, b); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }
            if (a < 170) for (let k = Math.ceil((T.x + a) / 5), z = k * 5 - T.x; z < b; k++, z = k * 5 - T.x) { const e = ef(z), u = P(e, 0, z), v = P(e, FH, z); ctx.moveTo(u[0], u[1]); ctx.lineTo(v[0], v[1]); }
            ctx.stroke(); } }); } } }

    // ---- phong cảnh hai bên (không vẽ trong hầm); giữ hành lang đường sắt và sân ga
    if (!S3on) {
      const zMin = zExit === null ? 6 : zExit + 2, tgt = zExit === null ? items : outItems;
      const bands = [[10, 160, 16, 0], [160, 760, 38, 1], [760, 2400, 120, 2]];
      if (wdOn && !useStrips) {                // toà nhà thật 3D (chỉ khi không có dải tranh)
        let cnt = 0;                           // duyệt trực tiếp dữ liệu (không cấp phát, thứ tự cố định theo vị trí => không nhấp nháy)
        WD.forBuildings(W.lineId, W.dir, L.kmEnd, T.x, zMin, 2400, 420, wdOurs, (bz, be, bw, bdz, bh, bt, blev, btone) => {
          if (bz < zMin) return; if (bz > 2400 || cnt >= 420) return false;
          if (!(bz < 150 || (bz < 500 && bw * bdz > 80) || (bz < 1000 && (bh > 14 || bw * bdz > 500)) || bh > 28)) return; cnt++;
          const b = { z: bz, e: be, w: bw, dz: bdz, h: bh, t: bt, lev: blev, tone: btone };
          const qz = inStationZone(b.z, b.z + b.dz), ext = qz ? qz.st.extent : [Math.min(0, oppAt(b.z)), Math.max(0, oppAt(b.z))];
          if (b.e > 0 ? b.e - b.w / 2 < ext[1] + 8 : b.e + b.w / 2 > ext[0] - 8) return;
          const o = { kind: 'jp', t: b.t, lev: b.lev, w: Math.max(4, b.w), d: Math.max(4, b.dz), h: b.h, tone: b.tone, lat: 0 }, X = b.e, zz = b.z;
          tgt.push({ z: zz, fn: () => drawCell(ctx, c, o, X, zz, day, wx, night, inSnow, windy, now, fadeA, quad, PG) });
        });
      }
      if (wdOn && !useStrips) {                // cột điện và dây điện dọc phố 3D (chỉ khi không có dải tranh)
        const seen = new Set();
        for (const g of WD.poles(W.lineId, W.dir, L.kmEnd, T.x, Math.max(zMin, 4), 420, 150, wdOurs)) {
          if (g.z0 < zMin || g.z1 < zMin) continue; const qz = inStationZone(g.z0, g.z1), ext = qz ? qz.st.extent : [Math.min(0, oppAt(g.z0)), Math.max(0, oppAt(g.z0))];
          if (g.e0 > ext[0] - 6 && g.e0 < ext[1] + 6) continue;
          if (seen.has(g.id)) continue; seen.add(g.id);
          tgt.push({ z: Math.min(g.z0, g.z1), fn: () => { const A = fadeA(g.z0); ctx.globalAlpha = A; const b0 = P(g.e0, 0, g.z0), t0 = P(g.e0, 9, g.z0), t1 = P(g.e1, 9, g.z1); ctx.strokeStyle = night > 0.35 ? '#1c1c20' : '#5d5a55'; ctx.lineWidth = Math.max(1, 0.28 * c.f / g.z0); ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(t0[0], t0[1]); ctx.stroke();
            ctx.lineWidth = Math.max(0.6, 0.07 * c.f / g.z0); ctx.strokeStyle = night > 0.35 ? '#26262a' : '#4a4743'; for (const dy of [0, -0.7, -1.4]) { const q0 = P(g.e0, 9 + dy, g.z0), q1 = P(g.e1, 9 + dy, g.z1); ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.quadraticCurveTo((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2 + 3 * c.f / g.z0, q1[0], q1[1]); ctx.stroke(); } ctx.globalAlpha = 1; } });
        }
      }
      if (!useStrips) for (const [za, zb, step, bi] of bands) for (let ci = Math.floor((T.x + za) / step); ci * step - T.x < zb; ci++) {
        const z = ci * step - T.x; if (z < za * 0.9) continue; const bio = biomeAt(z);
        for (const side of [-1, 1]) { let o = cellObject(ci + bi * 100000, bio, side); if (wdOn) o = null; for (const bw of wdOn ? ['mountain', 'field'] : []) { const o2 = cellObject(ci + bi * 100000, bw, side); if (!o2 || o2.kind === 'building' || o2.kind === 'house') continue;      // có dữ liệu thật: cây ở rừng/công viên, ruộng và cây thưa ở đất nông nghiệp; nhà đã lấy từ toà nhà thật
            const zq = z + (hash(ci * 3 + side) - 0.5) * step * 0.6, ofs = o2.w / 2 + o2.lat * 0.5 + 8, Xq = (side > 0 ? 1 : -1) * (Math.abs(side > 0 ? Math.max(0, oppAt(zq)) : Math.min(0, oppAt(zq), ADJ)) + ofs + 12), cls = String.fromCharCode(landCls(zq, Xq) || 0);
            if (bw === 'mountain' ? CLS_TREE.includes(cls) : (o2.kind === 'field' ? cls === CLS_FIELD : (cls === CLS_FIELD || cls === 'g' || cls === 'o' || cls === '\0'))) { o = o2; break; } }
          if (!o) continue; const zz = z + (hash(ci * 3 + side) - 0.5) * step * 0.6; if (zz < zMin) continue; if (S.structAt(L, km(zz)) === 'b' || S.structAt(L, km(zz + (o.d || 0))) === 'b') continue;      // trên sông không có nhà, ruộng, cây
          const half = o.w / 2, qz = inStationZone(zz, zz + (o.d || 0)), ext = qz ? qz.st.extent : [Math.min(0, oppAt(zz)), Math.max(0, oppAt(zz))];
          const margin = qz ? (o.kind === 'building' ? 14 : 12) : (o.kind === 'building' ? 12 : o.kind === 'field' ? 14 : 8), off = half + o.lat * 0.5, X = side > 0 ? Math.max(ext[1], 0) + margin + off : Math.min(ext[0], ADJ) - margin - off;
          tgt.push({ z: zz, fn: () => drawCell(ctx, c, o, X, zz, day, wx, night, inSnow, windy, now, fadeA, quad, PG) }); } }
    }
    // ---- mốc km mỗi 1 km (cổng đỡ dây điện dùng chung cho cả tuyến nằm ở phần dây điện bên dưới)
    if (zExit === null) {
      const k0 = Math.ceil(Math.min(km(0), km(1500))), k1 = Math.floor(Math.max(km(0), km(1500)));
      for (let kk = k0; kk <= k1; kk++) { const zq = (S.sOfKm(kk, W.dir, L.kmEnd)) - T.x; if (zq < ZN + 5 || zq > 1500 || S.structAt(L, kk) === 't') continue;
        items.push({ z: zq, fn: () => { const X = xl(zq) - 0.9, b = P(X, 0, zq), t = P(X, 1.5, zq), s = c.f / zq; ctx.strokeStyle = '#6a7684'; ctx.lineWidth = Math.max(1, 0.1 * s); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); ctx.fillStyle = '#f4f4ee'; ctx.fillRect(t[0] - 0.4 * s, t[1] - 0.55 * s, 0.8 * s, 0.6 * s); if (s > 3) { ctx.fillStyle = '#10151c'; ctx.textAlign = 'center'; ctx.font = 'bold ' + Math.min(30, 0.36 * s) + 'px system-ui'; ctx.fillText(String(kk), t[0], t[1] - 0.15 * s); } } }); }
    }
    // ---- biển chạy chậm, công nhân, dây điện hỏng
    for (const zn of W.zones.concat(S.turnoutZones(T).map(z => ({ s0: z.s0, s1: z.s1, v: z.v, tA: -1e9, tB: 1e9 })))) {   // gồm biển tốc độ qua ghi vào/ra đường sân ga
      if (zn.hold || W.t > zn.tB || W.t < zn.tA - 1 || zn.v * 3.6 >= 284 || zn.s1 - zn.s0 > 5e8) continue;
      const num = Math.round(zn.v * 3.6 / 10) * 10;
      for (const [s, txt, col] of [[zn.s0, String(num), '#ffd23a']]) {      // chỉ biển số tốc độ ở đầu đoạn hạn chế; biển 解除 (hết hạn chế) đã bỏ trên toàn bản đồ (29/11/2026, theo yêu cầu: cắm giữa các đường ở nơi nhiều đường song song)
      const z = s - T.x; if (z < ZN || z > 1800) continue;
        items.push({ z, fn: () => { const X = 3.4, a = P(X, 3.3, z), b = P(X, 2.3, z), w = (b[1] - a[1]) * 1.25, bt = P(X, 0, z); ctx.strokeStyle = '#6b7f95'; ctx.lineWidth = Math.max(1, 0.1 * c.f / z); ctx.beginPath(); ctx.moveTo(bt[0], bt[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.fillStyle = col; ctx.fillRect(a[0] - w / 2, a[1], w, b[1] - a[1]); if (b[1] - a[1] > 7) { ctx.fillStyle = '#10151c'; ctx.textAlign = 'center'; ctx.font = 'bold ' + (b[1] - a[1]) * 0.62 + 'px system-ui'; ctx.fillText(txt, a[0], b[1] - (b[1] - a[1]) * 0.22); } } }); }
    }
    for (const d of W.dead || []) {       // biển báo đoạn cách điện: dự báo (vàng) trước 500 m, 惰行 (xanh) ở đầu đoạn, 力行 (trắng) sau đoạn
      for (const [s, txt, col] of [[d.s0 - 500, '予告', '#ffd23a'], [d.s0, '惰行', '#2fbf71'], [d.s1 + 30, '力行', '#e8eef5']]) { const z = s - T.x; if (z < ZN || z > 2200) continue;
        items.push({ z, fn: () => { const X = 3.4, a = P(X, 3.3, z), b = P(X, 2.3, z), w = (b[1] - a[1]) * 1.25, bt = P(X, 0, z); ctx.strokeStyle = '#6b7f95'; ctx.lineWidth = Math.max(1, 0.1 * c.f / z); ctx.beginPath(); ctx.moveTo(bt[0], bt[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.fillStyle = col; ctx.fillRect(a[0] - w / 2, a[1], w, b[1] - a[1]); if (b[1] - a[1] > 7) { ctx.fillStyle = '#10151c'; ctx.textAlign = 'center'; ctx.font = 'bold ' + (b[1] - a[1]) * 0.5 + 'px system-ui'; ctx.fillText(txt, a[0], b[1] - (b[1] - a[1]) * 0.27); } } }); }
    }
    const drawPost = (a, s, closing, flash) => {      // a = chân trụ trên màn hình, s = số pixel mỗi mét ở độ sâu đó; vẽ đối diện camera (hình chiếu thẳng) để thấy rõ biển và đèn
      const R = (x0, y0, x1, y1) => ctx.fillRect(a[0] + x0 * s, a[1] - y1 * s, (x1 - x0) * s, (y1 - y0) * s), H = 4.3, nStripe = 11, sh = H / nStripe;
      for (let i = 0; i < nStripe; i++) { ctx.fillStyle = i % 2 ? '#1b1b1b' : '#f0b81a'; R(-0.11, i * sh, 0.11, (i + 1) * sh); }      // thân trụ vàng - đen
      if (s < 5) { for (const lk of [0, 1]) { ctx.fillStyle = closing && (flash ^ lk) ? '#ff3a2a' : '#5a1818'; ctx.beginPath(); ctx.arc(a[0] + (lk ? 0.9 : -0.9) * s, a[1] - 3.75 * s, Math.max(1.2, 0.27 * s), 0, 7); ctx.fill(); } return; }      // ở xa chỉ cần trụ và hai đèn
      ctx.lineCap = 'butt'; ctx.lineWidth = 0.2 * s; for (const sg of [-1, 1]) { const x0 = -0.95 * s, y0 = sg * 0.35 * s; for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 1) / 6; ctx.strokeStyle = i % 2 ? '#16181b' : '#f0b81a'; ctx.beginPath(); ctx.moveTo(a[0] + x0 * (1 - 2 * t0), a[1] - 4.75 * s + y0 * (1 - 2 * t0)); ctx.lineTo(a[0] + x0 * (1 - 2 * t1), a[1] - 4.75 * s + y0 * (1 - 2 * t1)); ctx.stroke(); } }      // dấu X chéo vàng - đen trên đỉnh trụ
      ctx.fillStyle = '#16181b'; R(-1.0, 3.7, 1.0, 3.8);      // xà ngang
      for (const lk of [0, 1]) { const cx = a[0] + (lk ? 0.9 : -0.9) * s, cy = a[1] - 3.75 * s, lit = closing && (flash ^ lk);
        ctx.fillStyle = '#16181b'; ctx.beginPath(); ctx.arc(cx, cy, 0.4 * s, 0, 7); ctx.fill();      // vành đen quanh đèn
        if (lit) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 1.1 * s); g.addColorStop(0, 'rgba(255,60,40,.55)'); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 1.1 * s, cy - 1.1 * s, 2.2 * s, 2.2 * s); }
        ctx.fillStyle = lit ? '#ff3b25' : '#4a1414'; ctx.beginPath(); ctx.arc(cx, cy, 0.27 * s, 0, 7); ctx.fill(); if (lit) { ctx.fillStyle = '#ffb09a'; ctx.beginPath(); ctx.arc(cx - 0.07 * s, cy - 0.07 * s, 0.08 * s, 0, 7); ctx.fill(); } }
      ctx.fillStyle = '#16181b'; R(0.22, 2.2, 1.55, 3.0);      // hộp mũi tên (hướng xe cộ): mũi tên xám trên, mũi tên vàng nhấp nháy dưới
      ctx.fillStyle = '#9aa0a6'; R(0.4, 2.76, 1.3, 2.8); ctx.fillStyle = closing && flash ? '#ffc21a' : '#6b560f'; R(0.4, 2.38, 1.3, 2.42);
      const cx = a[0], cy = a[1] - 1.2 * s, r = 0.62 * s, o = Math.SQRT1_2;      // biển bát giác 踏切注意: nền đen, bốn hình thoi vàng
      ctx.fillStyle = '#16181b'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const ang = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(cx + Math.cos(ang) * r / Math.cos(Math.PI / 8) * 0.96, cy + Math.sin(ang) * r / Math.cos(Math.PI / 8) * 0.96); } ctx.closePath(); ctx.fill();
      const dm = 0.26 * s, kx = [[-1, -1, '踏'], [1, -1, '切'], [-1, 1, '注'], [1, 1, '意']];
      for (const [qx, qy, ch] of kx) { const px = cx + qx * 0.27 * s, py = cy + qy * 0.27 * s; ctx.fillStyle = '#f0b81a'; ctx.beginPath(); ctx.moveTo(px, py - dm); ctx.lineTo(px + dm, py); ctx.lineTo(px, py + dm); ctx.lineTo(px - dm, py); ctx.closePath(); ctx.fill();
        if (s > 14) { ctx.fillStyle = '#16181b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold ' + 0.27 * s + 'px system-ui'; ctx.fillText(ch, px, py + 0.01 * s); ctx.textBaseline = 'alphabetic'; } }
      if (s > 10) { ctx.fillStyle = '#16181b'; R(-0.5, 3.1, -0.12, 3.4); ctx.beginPath(); ctx.arc(a[0] - 0.55 * s, a[1] - 3.25 * s, 0.22 * s, 0, 7); ctx.fill(); }      // loa cảnh báo nhỏ
    };
    for (const g of W.xings || []) {       // đường ngang: mặt đường nhựa cắt qua ray, rào chắn hạ khi tàu tới gần, đèn đỏ nhấp nháy, xe kẹt và đèn tín hiệu đặc biệt (特殊信号発光機)
      const zc = g.s - T.x; if (zc < ZN - 6 || zc > 1800) continue; const closing = zc < 750 || g.blocked, flash = Math.floor(now / 450) % 2;
      items.push({ z: Math.max(zc, ZN + 0.5), fn: () => {
        strip(z => Math.min(oppAt(z), 0) - 3.6, z => Math.max(oppAt(z), 0) + 3.6, 0.03, zc - 3.2, zc + 3.2, mixc([22, 24, 28], [74, 76, 80], day * (1 - wx * 0.3)));
        railStrip(() => 0, zc - 3.2, zc + 3.2, false); if (Math.abs(oppAt(zc)) > 1) railStrip(oppAt, zc - 3.2, zc + 3.2, false);
        const xo = Math.min(oppAt(zc), 0) - 4.5, zz = Math.max(zc - 3.8, ZN + 0.2), sc = Math.max(1, c.f / Math.max(zz, 2));
        for (const Xp of [4.6, xo]) drawPost(P(Xp, 0, zz), sc, closing, flash);      // trụ đường ngang kiểu Nhật (踏切): trụ vàng-đen, xà ngang hai đèn đỏ tròn, hộp mũi tên, biển bát giác 踏切注意
        // thanh chắn: mỗi bên MỘT thanh, song song với ray (chạy dọc theo ray, chắn ngang lối vào đường bộ), vàng - đen; hạ ngang khi tàu tới (từ trụ gần tới đầu xa của đường bộ), dựng đứng khi chưa
        for (const Xp of [4.6, xo]) { const zA = Math.max(zc - 3.8, ZN + 0.2), zB = zc + 3.8, A = closing ? P(Xp, 1.1, zA) : P(Xp, 1.9, zA), B = closing ? P(Xp, 1.1, zB) : P(Xp, 3.9, zA), n = closing ? 8 : 4; ctx.lineWidth = Math.max(1.6, 0.18 * Math.max(1, c.f / Math.max(zA, 2)));
          for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; ctx.strokeStyle = i % 2 ? '#1c1c1c' : '#f2c21b'; ctx.beginPath(); ctx.moveTo(A[0] + (B[0] - A[0]) * t0, A[1] + (B[1] - A[1]) * t0); ctx.lineTo(A[0] + (B[0] - A[0]) * t1, A[1] + (B[1] - A[1]) * t1); ctx.stroke(); } }
        if (g.blocked) { const zq = Math.max(zc - 0.9, ZN + 0.3), a = P(-2.2, 0.25, zq), b = P(2.2, 0.25, zq), d = P(2.2, 1.5, zq), e = P(-2.2, 1.5, zq); quad(a, b, d, e, '#b3322d'); const w1 = P(-1.7, 0.95, zq), w2 = P(1.7, 0.95, zq), w3 = P(1.7, 1.4, zq), w4 = P(-1.7, 1.4, zq); quad(w1, w2, w3, w4, 'rgba(20,28,38,.85)'); }
      } });
      if (g.blocked && !g.hit) { const zl = g.s - 600 - T.x; if (zl > ZN && zl < 1800) items.push({ z: zl, fn: () => { const a = P(3.6, 0, zl), b = P(3.6, 4.2, zl), sc = Math.max(1, c.f / zl); ctx.strokeStyle = '#8c98a6'; ctx.lineWidth = Math.max(1, 0.15 * sc); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        ctx.fillStyle = flash ? 'rgba(255,40,30,1)' : 'rgba(120,20,20,1)'; ctx.beginPath(); ctx.arc(b[0], b[1], Math.max(2, 0.5 * sc), 0, 7); ctx.fill(); if (flash) { ctx.fillStyle = 'rgba(255,60,40,.25)'; ctx.beginPath(); ctx.arc(b[0], b[1], Math.max(6, 2.4 * sc), 0, 7); ctx.fill(); } } }); }
    }
    for (const wk of W.workers) { if (T.x > wk.s1 + 40) continue; for (let q = 0; q < 6; q++) { const z = wk.s0 + (wk.s1 - wk.s0) * (q / 5) - T.x; if (z < ZN || z > 1600) continue;
      items.push({ z, fn: () => { const X = 3.0 + (q % 2) * 0.9, s = Math.max(c.f / z, 5.5), a = P(X, 0, z); ctx.fillStyle = '#ff8c1a'; ctx.fillRect(a[0] - 0.24 * s, a[1] - 1.5 * s, 0.48 * s, 0.8 * s); ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(a[0], a[1] - 1.68 * s, 0.17 * s, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#d9b99b'; ctx.fillRect(a[0] - 0.1 * s, a[1] - 1.7 * s, 0.2 * s, 0.1 * s); ctx.strokeStyle = '#1a2230'; ctx.lineWidth = Math.max(1, 0.12 * s); ctx.beginPath(); ctx.moveTo(a[0] - 0.12 * s, a[1] - 0.7 * s); ctx.lineTo(a[0] - 0.12 * s, a[1]); ctx.moveTo(a[0] + 0.12 * s, a[1] - 0.7 * s); ctx.lineTo(a[0] + 0.12 * s, a[1]); ctx.stroke(); if (q === 0 && Math.floor(now / 350) % 2) { ctx.fillStyle = 'rgba(255,60,30,.9)'; ctx.beginPath(); ctx.arc(a[0] + 0.6 * s, a[1] - 1.2 * s, 0.16 * s, 0, 7); ctx.fill(); } } }); } }
    for (const wr of W.wires || []) { const z = wr.s - T.x; if (W.t > wr.tB || z < ZN || z > 2000) continue; items.push({ z, fn: () => { const a = P(0, 5.2, z - 40), b = P(0, 5.2, z + 40), m = P(0, 1.4, z); ctx.strokeStyle = '#8a98a8'; ctx.lineWidth = Math.max(1, 1.6 * c.f / z * 0.3); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1] + 0.8 * c.f / z, b[0], b[1]); ctx.stroke(); if (Math.floor(now / 120) % 3) { ctx.fillStyle = '#ffd24a'; for (let i = 0; i < 7; i++) ctx.fillRect(m[0] + (Math.random() - 0.5) * 4 * c.f / z, m[1] + (Math.random() - 0.5) * 3 * c.f / z, 2, 2); } } }); }
    // ---- tàu: phía trước (mặt tàu), ngược chiều, và tàu vượt (dải nhìn ngang chiếu phối cảnh)
    const iconFor = key => { const k = SMAP[key] || 'n700'; const f = R.fronts && (R.fronts[k] || R.fronts[k === 'kamome' ? 'n700s' : k === 'n7008' ? 'n700' : 'e5']); return f && f.ready ? { img: f.img, k, len: S.VEH[key] ? S.VEH[key].len : 0 } : null; };
    // mặt đầu / đuôi tàu ướm theo hình dáng mũi tàu của ảnh nhìn ngang (noseOf): thay vì một tấm phẳng cỡ đầy đủ ở đầu mũi (thò ra khỏi đường nét mũi thon), dựng NOSE_N lớp ảnh mặt trước dọc chiều dài mũi, mỗi lớp thu theo chiều cao đường nét mũi tại chỗ đó
    const noseRows = (ns, ic, X, z, nz, xb) => { const Hm0 = 3.4 * ic.img.height / ic.img.width, fh = nz && nz.bodyR > 0 ? clamp(3.7 * nz.bodyR / Hm0, 0.6, 1.1) : 1, fw = (1 + fh) / 2, Hm = Hm0 * fh, dxw = Math.abs(X - camX(z)) > 2.5 ? (camX(z) > X ? 1 : -1) * Math.max(0, 1.85 - 1.7 * fw) : 0, rows = [],      // thân 2D được vẽ cao 3,7 m × bodyR; mặt trước co cho khớp chiều cao (chiều rộng co nửa mức để khỏi méo)
       Nn = ns.r.length - 1, depthOf = yf => { if (yf <= ns.r[0]) return 0; for (let q = 1; q <= Nn; q++) if (ns.r[q] >= yf) { const t = (yf - ns.r[q - 1]) / ((ns.r[q] - ns.r[q - 1]) || 1); return ns.NL * (q - 1 + t) / Nn; } return ns.NL; };
      const Xc = xb != null ? faceX(xb, camX(z), fw) : X + dxw, pts = []; for (let jr = 0; jr < NOSE_ROWS; jr++) { const yt = 1 - jr / NOSE_ROWS, yb = 1 - (jr + 1) / NOSE_ROWS, zs = z + NOSE_DEPTH * depthOf((yt + yb) / 2); pts.push({ zs, wf: Math.max(3.4 * fw * c.f / zs, 9), pt: P(Xc, 0.1 + Hm * yt, zs), pb: P(Xc, 0.1 + Hm * yb, zs) }); }
      for (let jr = 0; jr < NOSE_ROWS; jr++) { const q = pts[jr], nx = pts[jr + 1], bot = Math.max(q.pb[1], nx ? nx.pt[1] : 0) + 0.8; rows.push({ sy: ic.img.height * jr / NOSE_ROWS, sh: ic.img.height / NOSE_ROWS, x: q.pb[0] - q.wf / 2, y: q.pt[1], w: q.wf, h: Math.max(1, bot - q.pt[1]), z: q.zs }); }      // dải trên (sâu hơn) kéo xuống phủ khe hở với dải dưới (các dải ở độ sâu khác nhau nên mép trên/dưới không khớp)
      const byIdx = rows.slice(); rows.sort((p, q) => q.z - p.z); rows.byIdx = byIdx; return rows; };
    const drawFront = (ic, X, z, alpha, mode, xb, inner) => { let w = Math.max(3.4 * c.f / z, 9), h = w * ic.img.height / ic.img.width, a = P(xb != null ? faceX(xb, camX(z), 1) : X, 0.1, z); ctx.globalAlpha = alpha == null ? 1 : alpha; ctx.imageSmoothingEnabled = true;
      const nz = 3.4 * c.f / z > 24 ? noseOf(R.sprites && R.sprites[ic.k], ic.len) : null, ns = nz && ((inner || mode) === 'tail' ? nz.tail : nz.head);
      if (inner && !ns) return;      // mặt ở chỗ nối giữa hai toa đầu của đoàn ghép: chỉ vẽ khi đủ gần để dựng được mũi vát, ở xa bỏ qua (không vẽ tấm phẳng)
      ctx.globalAlpha = alpha == null ? 1 : alpha; let lampAt = (fx, fy) => [a[0] - w / 2 + fx * w, a[1] - h + fy * h]; if (ns) { const rows = noseRows(ns, ic, X, z, nz, xb), bi = rows.byIdx; for (const q of rows) ctx.drawImage(ic.img, 0, q.sy, ic.img.width, q.sh, q.x, q.y, q.w, q.h); w = bi[NOSE_ROWS >> 1].w; lampAt = (fx, fy) => { const jr = Math.max(0, Math.min(NOSE_ROWS - 1, Math.floor(fy * NOSE_ROWS))), q = bi[jr]; return [q.x + fx * q.w, q.y + (fy * NOSE_ROWS - jr) * q.h]; }; }      // mặt trước cắt thành các dải ngang, dải càng cao càng lùi sâu vào thân theo đường nét mũi: mặt nghiêng ra sau như kính chắn gió, không còn tấm phẳng thò ra khỏi mũi; đèn đặt theo mặt phẳng ở đầu mũi
      else ctx.drawImage(ic.img, a[0] - w / 2, a[1] - h, w, h); ctx.globalAlpha = 1; if (mode && LAMPS[ic.k]) { const Lp = LAMPS[ic.k], dk = clamp(night * 0.9 + (zExit !== null ? 0.9 : 0) + wx * 0.5, 0, 1), r = Math.max(1.1, w * 0.032), lvl = mode === 'tail' ? 0.55 + 0.45 * dk : dk; if (lvl > 0.05) for (const fx of [Lp[0], Lp[1]]) { const pp = lampAt(fx, Lp[2]), lx = pp[0], ly = pp[1], gr = r * (mode === 'tail' ? 1.6 + 3.2 * dk : 3 + 4 * dk), g = ctx.createRadialGradient(lx, ly, 0, lx, ly, gr); const col = mode === 'tail' ? '255,40,30' : '255,244,200'; g.addColorStop(0, 'rgba(' + col + ',' + Math.min(1, 0.95 * lvl) + ')'); g.addColorStop(0.35, 'rgba(' + col + ',' + 0.45 * lvl + ')'); g.addColorStop(1, 'rgba(' + col + ',0)'); ctx.fillStyle = g; ctx.fillRect(lx - gr, ly - gr, gr * 2, gr * 2); } } };
    const Ld = W.lead;
    if (Ld && Ld.phase !== 'end') { const tail = Ld.x - Ld.veh.len - T.x, ic = iconFor(Ld.veh.key); if (tail > ZN && tail < 6000) { /* tàu phía trước đỗ ở đường dừng KHÁC của ta nếu ga có từ 2 đường dừng */ const qL = Ld.phase === 'dwell' ? sts.find(q => Math.abs(q.m.s - Ld.x) < 60) : null, other = qL && qL.st.tracks.find(t => t.own && !t.thr && t !== qL.st.ours && qL.st.stops.includes(t) && LAY.rimOK(W.lineId, t)), X = qL ? (other ? other : qL.st.ours).x : (Ld.fj !== undefined ? S.trunkOff(W, Ld.x - Ld.veh.len / 2, Ld.fj) + S.leadDelta(W) : 0) + mainX(tail);      items.push({ z: tail, fn: () => { if (ic) drawFront(ic, X, tail, fadeA(tail), 'tail'); else { const w = 3.4 * c.f / tail, a = P(X, 0.1, tail); ctx.fillStyle = '#d8dee6'; ctx.fillRect(a[0] - w / 2, a[1] - w * 1.1, w, w * 1.1); } if (Ld.phase === 'run') { const a = P(X, 1.1, tail), w = 3.4 * c.f / tail; ctx.fillStyle = 'rgba(255,40,30,.95)'; ctx.beginPath(); ctx.arc(a[0] - w * 0.3, a[1], Math.max(1, w * 0.04), 0, 7); ctx.arc(a[0] + w * 0.3, a[1], Math.max(1, w * 0.04), 0, 7); ctx.fill(); } } }); } }
    { const ob = W.obs; if (ob && ob.key && !ob.dw && S.VEH[ob.key]) { const ov = S.VEH[ob.key], tail = ob.x + ob.v * (W.t - ob.t) - ov.len - T.x, ic = iconFor(ov.parts ? ov.parts[ov.parts.length - 1] : ob.key); if (tail > ZN && tail < 6000) items.push({ z: tail, fn: () => { if (ic) drawFront(ic, mainX(tail), tail, fadeA(tail), 'tail'); else { const w = 3.4 * c.f / tail, a = P(mainX(tail), 0.1, tail); ctx.fillStyle = '#d8dee6'; ctx.fillRect(a[0] - w / 2, a[1] - w * 1.1, w, w * 1.1); } } }); } }      // tàu cùng chiều chạy/dừng phía trước (vật cản ATC): thấy đuôi nó
    const ricon = iconFor(W.line.meta.defVeh);
    // vẽ thân tàu bằng các lát ảnh nhìn ngang chiếu phối cảnh. sign=-1: thân kéo về phía sau mũi (tàu vượt); sign=+1: thân kéo ra xa mũi (tàu ngược chiều)
    const WL = root.WinLit, winLv = WL ? WL.level(night, zExit !== null, wx) : 0;      // ô cửa sổ tàu sáng đèn khi tối / trong hầm / mưa tuyết dày
    const glowAt = (X, Y, Z, rgb, r, al) => { if (Z < ZN || Z > 1500 || al < 0.03) return; const a = P(X, Y, Z), gr = Math.max(2.5, r * c.f / Z), g = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], gr); g.addColorStop(0, 'rgba(' + rgb + ',' + Math.min(1, al) + ')'); g.addColorStop(0.4, 'rgba(' + rgb + ',' + 0.4 * al + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)'); ctx.fillStyle = g; ctx.fillRect(a[0] - gr, a[1] - gr, gr * 2, gr * 2); };
    // trains may be drawn closer than ZN: at speed the field of view widens and a body cut at ZN stops short of the screen edge (face = lateral position of the near side)
    const trainNear = face => clamp(c.f * Math.max(0.5, Math.abs(face - camX(0))) / (pw / 2 + 60), 0.8, ZN);
    const slices = (sp, lenM, zRef, fxp0, sign) => {
      const fxp = typeof fxp0 === 'function' ? fxp0 : () => fxp0;      // vị trí ngang của thân tàu: số cố định, hoặc hàm theo z (tàu đang vào/ra đường ga qua ghi thì lệch ngang dần)
      if (!sp || !sp.ready) return; const m = sp.meta, xrel = Math.max(0.5, Math.abs(fxp(Math.max(zRef, 1)) - camX(zRef))), near = trainNear(fxp(ZN)), lo = sign < 0 ? Math.max(zRef - lenM, near) : Math.max(zRef, near), hi = sign < 0 ? zRef : zRef + lenM; if (hi <= lo) return;
      const tOf = z => sign < 0 ? (zRef - z) / lenM : (z - zRef) / lenM;           // 0 ở mũi tàu, 1 ở đuôi
      let z = lo, n = 0;
      while (z < hi && n++ < 700) {
        const dz = clamp(z * z * 3 / (c.f * xrel), z < ZN ? 0.01 : 0.04, 8), z2 = Math.min(hi, z + dz), zm = (z + z2) / 2, xa = P(fxp(z), 0, z)[0], xb = P(fxp(z2), 0, z2)[0];   // lát mảnh ≤ ~3 px nên thân tàu liền một khối, không bậc thang
        const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
        if (x1 > px - 40 && x0 < px + pw + 40) { const s0 = (1 - tOf(z)) * m.width, s1 = (1 - tOf(z2)) * m.width, sx = Math.min(s0, s1), sw = Math.max(0.5, Math.abs(s1 - s0)), hgt = c.f * 3.7 / zm, a0 = P(fxp(zm), 0.1, zm); ctx.fillStyle = 'rgba(30,35,42,.96)'; ctx.fillRect(x0, a0[1] - hgt * 0.27, x1 - x0 + 0.8, hgt * 0.25); ctx.drawImage(sp.img, sx, 0, Math.min(sw, m.width - sx), m.height, x0, a0[1] - hgt, x1 - x0 + 0.8, hgt);
          if (winLv > 0.06 && WL) { const ex = Math.min(sx + sw, m.width), ddx = (x1 - x0 + 0.8) / Math.max(0.5, Math.min(sw, m.width - sx)), top0 = a0[1] - hgt; WL.overlap(WL.get(sp), sx, ex, (wa, wb, ya, yb, id) => { const ax = Math.max(wa, sx), bx = Math.min(wb, ex); ctx.fillStyle = WL.fill(id, winLv); ctx.fillRect(x0 + (ax - sx) * ddx, top0 + ya / m.height * hgt, (bx - ax) * ddx + 0.5, (yb - ya) / m.height * hgt); }); } }      // gầm tàu đặc (tối): ảnh có khe hở giữa các bánh nên nếu không chèn thì thấy tà vẹt/ray của đường đó xuyen qua thân
        z = z2;
      }
    };
    if ((T.v > 20 || W.oppCat) && !omOn && !S.oppHidden(W, T)) for (const t0 of W.opposing || []) { const VR = 200, zN = (t0 - W.t) * VR, key = S.oppKey(W, T, t0), veh = S.VEH[key] || S.VEH.N700; if (zN > 900 || zN < -veh.len - 20) continue;
      const fxp = fxOpp(zN), oic = iconFor(veh.parts ? veh.parts[0] : key);
      items.push({ z: Math.max(zN, ZN + 1), fn: () => { if (zN > trainNear(fxp) && oic) drawFront(oic, oppAt(zN), zN, 1, 'head'); if (zN < 60) slicesVeh(veh, zN, fxp, 1); const u = 1 - Math.abs(zN) / 400; if (u > 0) { ctx.fillStyle = 'rgba(255,255,255,' + 0.1 * u + ')'; ctx.fillRect(px, py, pw, ph); } } }); }
    // tàu ngược chiều bị giữ (động đất, mưa gió) dừng giữa hai ga: đứng yên trên đường ngược chiều
    for (const h of W.heldOpp || []) { const veh = S.VEH[h.key] || S.VEH.N700, zNf = h.sC - veh.len / 2 - T.x, fxp = fxOpp(zNf);
      { if (zNf > 3000 || zNf < -veh.len - 20) continue; const oic = iconFor(veh.parts ? veh.parts[0] : h.key); items.push({ z: Math.max(zNf, ZN + 1), fn: () => { if (zNf > trainNear(fxp) && oic) drawFront(oic, oppAt(zNf), zNf, fadeA(zNf), 'head'); if (zNf < 60) slicesVeh(veh, zNf, fxp, 1, false); } }); }
       }
    function slicesVeh(veh, zRef, fxp, sign, mv) {      // đoàn ghép: vẽ lần lượt từng đoàn, đoàn sau cách đoàn trước một khe nối
      if (!veh.parts) { slices(R.sprites && R.sprites[SMAP[veh.key] || 'n700'], veh.len, zRef, fxp, sign); return; }
      { const fx = z => typeof fxp === 'function' ? fxp(z) : fxp; let o2 = 0;      // chỗ nối hai đoàn: mũi của đoàn phía xa (quay mặt về camera) lộ ra trong khe giữa hai thân; vẽ trước thân để thân đoàn gần phủ lên
        veh.parts.forEach((pk, i) => { const pv = S.VEH[pk]; if (i < veh.parts.length - 1) { const nk = veh.parts[i + 1], nv = S.VEH[nk];
            if (sign > 0) { const zt = zRef + o2 + pv.len + veh.gap; if (zt > ZN) { const ic2 = iconFor(nk); if (ic2) drawFront(ic2, fx(zt), zt, 1, undefined, fx(zt), 'head'); } }      // tàu hướng đầu về camera: đầu của đoàn sau hiện sau đuôi đoàn trước
            else { const zt = zRef - o2 - pv.len; if (zt > ZN) { const ic2 = iconFor(pk); if (ic2) drawFront(ic2, fx(zt), zt, 1, undefined, fx(zt), 'tail'); } } }      // tàu hướng đuôi về camera: đuôi của đoàn trước (xa) hiện sau đầu đoàn sau
          o2 += pv.len + veh.gap; }); }
      let off = 0; for (const pk of veh.parts) { const pv = S.VEH[pk]; slices(R.sprites && R.sprites[SMAP[pk] || 'n700'], pv.len, zRef + sign * -1 * 0 + (sign < 0 ? -off : off), fxp, sign); off += pv.len + veh.gap; }
      if (winLv > 0.08) { const zT = zRef + sign * veh.len, mvF = mv === false ? 0.45 : 1, fx = z => typeof fxp === 'function' ? fxp(z) : fxp; glowAt(fx(zRef), 1.1, zRef, '255,246,215', 1.3 + 1.2 * winLv, 0.9 * winLv * mvF); glowAt(fx(zT) - 0.4, 1.1, zT, '255,40,30', 0.6, 0.55 + 0.45 * winLv); glowAt(fx(zT) + 0.4, 1.1, zT, '255,40,30', 0.6, 0.55 + 0.45 * winLv); }      // đèn pha dịu ở đầu (tàu đang đứng chỉ còn đèn nhận dạng), hai đèn đuôi đỏ ở cuối
    }
    // đoàn Tohoku đang chờ ở sân ga (phía trước, cùng đường): thấy đuôi nó; phần đã tách ở lại thì nằm sau lưng
    for (const pk of W.parked || []) { const pv = S.VEH[pk.key], tail0 = pk.front - pv.len - T.x, tail = Math.max(tail0, 8); if (pk.kind !== 'wait' || tail0 < 0 || tail0 > 4000) continue;
      const qL = sts.find(q => Math.abs(q.m.s - pk.front) < 400), X = (pk.own ? c.lane - ((S.runCfg(W) || fkFollow) ? S.runStep(W, pk.front) : 0) : qL ? qL.st.ours.x : 0) + (pk.jn !== undefined ? S.trunkOff(W, pk.front - pv.len, pk.jn) + S.branchLane0(W, pk.jn) : 0), pic = iconFor(pk.key);
      items.push({ z: tail, fn: () => { if (pic) drawFront(pic, X, tail, fadeA(tail), 'tail'); else { const w = 3.4 * c.f / tail, a = P(X, 0.1, tail); ctx.fillStyle = '#d8dee6'; ctx.fillRect(a[0] - w / 2, a[1] - w * 1.1, w, w * 1.1); } } }); }
    for (const sb of W.stabled || []) { const veh = S.VEH[sb.key], hi = (omOn && omW.ph === 'B' ? 2 * omW.sM + LAY.OMU.buf + veh.len - omW.ub - sb.front : sb.front) - T.x, lo = hi - veh.len; if (lo > 1700 || hi < -20) continue; const qs = sts.find(q => q.i === sb.i), tk = omOn && qs && qs.st.code === LAY.OMA ? qs.st.tracks[1] : sb.track, X = qs && tk.in0 !== undefined ? (z => LAY.trackX(tk, T.x + z, qs.m.s)) : tk.x, headHi = (omOn && omW.ph === 'B' ? -sb.face : sb.face) === 1;      // đường ga nhánh: lệch ngang dần theo ghi (không đi thẳng vào đường dừng)       // tàu đỗ ở đường phụ của ga: đầu tàu (đoàn thứ nhất) ở đầu cao nếu quay theo chiều chạy, ở đầu thấp nếu quay ngược
      const fic = iconFor(veh.parts ? (headHi ? veh.parts[veh.parts.length - 1] : veh.parts[0]) : sb.key);      // đầu gần camera (thấp) của tàu đỗ: quay cùng chiều ta thì ta thấy ĐUÔI của nó, quay ngược chiều thì thấy ĐẦU; vẽ cả lúc đang vào ga / đang rời ga (sb.front di chuyển)
      items.push({ z: Math.max(lo, ZN + 1), fn: () => { if (lo > ZN && fic) { const Xv = typeof X === 'function' ? X(lo) : X; drawFront(fic, Xv, lo, 1, headHi ? 'tail' : 'head', Xv); } headHi ? slicesVeh(veh, hi, X, -1, false) : slicesVeh(veh, lo, X, 1, false); } }); }
    const pl = T.phase === 'dwell' && !omOn ? S.passersAt(W, T.k) : null;
    if (pl) for (const p of pl) { const pd = S.passDur(W, T.k, (S.VEH[p.v || W.line.meta.defVeh] || S.VEH.N700).len), u = (W.t - (p.t - pd / 2)) / pd; if (u > 0 && u < 1) { const key = p.v || (W.line.meta.defVeh), veh = S.VEH[key] || S.VEH.N700, sp = R.sprites && R.sprites[SMAP[key] || 'n700'], fxp = 0 + (camX(0) > 0 ? 1.85 : -1.85);
      const zFront = -veh.len + u * (veh.len + 520), fic = iconFor(veh.parts ? veh.parts[veh.parts.length - 1] : key), zT = zFront - veh.len;      // mặt đuôi: tàu đã vượt lên phía trước
      items.push({ z: Math.max(zFront, ZN + 2), fn: () => { slices(sp, veh.len, zFront, fxp, -1); if (zT > trainNear(fxp) && fic) drawFront(fic, 0, zT, 1, 'tail'); } }); } }

    // tàu ngược chiều chạy thông qua ga ta đang đỗ: lao qua đường thông qua phía ngược chiều 
    if (T.phase === 'dwell' && !omOn) for (const o of W.oppThru || []) { const key = o.v || W.line.meta.defVeh, veh = S.VEH[key] || S.VEH.N700, pd = S.oppThruDur(W, T.k, veh.len), u = (W.t - (o.t - pd / 2)) / pd; if (u <= 0 || u >= 1) continue;
      const qk = sts.find(q => q.m.i === T.M[T.k].i), thr = qk && qk.st.tracks.find(t => !t.own && (t.thr || t.main)); if (!thr) continue; const X = thr.x, fxp = X + (camX(0) > X ? 1.85 : -1.85), zF = S.oppThruZ(u, veh.len);
      { if (zF > 900 || zF < -veh.len - 20) continue; const oic = iconFor(veh.parts ? veh.parts[0] : key); items.push({ z: Math.max(zF, ZN + 1), fn: () => { if (zF > trainNear(fxp) && oic) drawFront(oic, X, zF, 1, 'head'); if (zF < 60) slicesVeh(veh, zF, fxp, 1); } }); }
       }
    // phong cảnh bên ngoài hầm, nhìn qua cửa ra (vẽ sau cùng nhưng chỉ trong khung cửa ra, đè lên tường hầm tối)
    if (zExit !== null && outItems.length) { const op = openingPoly(); if (op) { ctx.save(); polyPath(op); ctx.clip(); outItems.sort((a, b) => b.z - a.z); for (const it of outItems) it.fn(); ctx.restore(); } }
    // ---- vẽ các vật theo thứ tự xa → gần
    // den pha chieu len be mat dung (ke be tong, canh tuong cua ham): mau nen dam dan theo do cao nhu lampGrad cua cot dien; Xrel = cach truc chum (m), ytop = cao nhat cua be mat
    const lampWall = (base, Xrel, zz, ytop, G) => { if (!lampSky) return base; const ys = [ytop, ytop * 0.6, ytop * 0.3, 0.4], cs = ys.map(y => lampSky.shade(base, lampSky.I(Xrel, y, zz, lampWk) * lampLvl, G)); if (cs.every(v => v === base)) return base;
      const t0 = P(0, ytop, zz)[1], t1 = P(0, 0, zz)[1]; if (!(t1 - t0 > 1)) return base; const g = ctx.createLinearGradient(0, t0, 0, t1); ys.forEach((y, i) => g.addColorStop(clamp((P(0, y, zz)[1] - t0) / (t1 - t0), 0, 1), cs[i])); return g; };
    if (!S3on && entryZ !== null && kindAt(entryZ) !== 'u' && S.tunnelConcreteAt(L, km(entryZ))) {      // ke be tong khung o chong sat mai doc: hai mai doc dao truoc cua ham (130 m), cao dan 3 -> 22 m; ve tung doan 5 m, xa truoc
      const ent = entryZ, cF = mixc([38, 42, 46], [158, 161, 156], day * (1 - wx * 0.3)), cB = mixc([52, 56, 60], [208, 210, 206], day * (1 - wx * 0.3)), hAt = z => 3 + 19 * Math.pow(Math.max(0, 1 - (ent - z) / 130), 0.8);
      for (let z1 = Math.ceil(Math.max(ZN + 3, ent - 130) / 5) * 5 + 5; z1 <= ent + 0.01 && z1 < ZF; z1 += 5) { const z0 = z1 - 5, h0 = hAt(z0), h1 = hAt(z1);
        items.push({ z: z1, fn: () => { const lw = Math.max(0.8, 0.12 * c.f / z1); for (const sg of [-1, 1]) {
          const g0 = -elAt(z0), g1 = -elAt(z1), xo0 = 9 + (h0 - g0) / 1.1, xo1 = 9 + (h1 - g1) / 1.1, A = PG(sg * 9, 0, z0), B = PG(sg * 9, 0, z1), C = P(sg * xo1, h1, z1), D = P(sg * xo0, h0, z0);
          quad(A, B, C, D, lampWall(cF, sg * 9 * 0.6 - lampAx(z1), z1, h1, 6)); ctx.strokeStyle = cB; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(D[0], D[1]); ctx.moveTo(B[0], B[1]); ctx.lineTo(C[0], C[1]);
          for (const f of [0.25, 0.5, 0.75]) { const a = [A[0] + (D[0] - A[0]) * f, A[1] + (D[1] - A[1]) * f], b = [B[0] + (C[0] - B[0]) * f, B[1] + (C[1] - B[1]) * f]; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
          ctx.stroke(); } } }); } }
    items.sort((a, b) => b.z - a.z);
    if (zExit !== null && zExit > ZN) { const op = openingPoly(); if (op) { ctx.save(); polyPath(op); ctx.clip(); const zl0 = zLim; zLim = ZF; for (const it of items) { if (it.z > zExit && it.z <= ZF) it.fn(); } zLim = zl0; ctx.restore(); } }      // nhin ra cua ra: cot dien, day, cot moc... nam ngoai cua ham van ve (truoc day bi cat o zExit nen thieu nhieu thu)
    for (const it of items) { if (it.z < ZN || it.z > zLim) continue; it.fn(); }
    if (zExit === null && skyO) root.Sky.compose(ctx, skyO);      // nhóm 3: màu môi trường, nắng mặt trước / ngược sáng, tia nắng xuyên mây (chồng lên toàn cảnh, không đụng dữ liệu)

    // ---- cửa hầm phía trước: mặt cửa (toà nhà ở đô thị / sườn đồi), khung cửa chữ nhật hoặc vòm, nhìn thấy ray, đèn trần và sân ga ngầm bên trong
    if (entryZ !== null || entry2 !== null) {
      const inTun = entryZ === null, opX = inTun ? openingPoly() : null, ent = inTun ? entry2 : entryZ, entEnd = inTun ? entry2End : entryEnd;
      if (inTun) { if (opX) { ctx.save(); polyPath(opX); ctx.clip(); } }
      if (!inTun || opX) {
      const urbanEnt = kindAt(ent) === 'u', stIn = sts.filter(q => q.d > ent - 50 && q.d < ent + 700), wide = urbanEnt || stIn.length > 0, wallEnt = !urbanEnt && !stIn.length && S.tunnelWallAt(L, km(ent));      // wallEnt: cua ham nui ruong ru xa ga (tuong chan be tong dung + cua tron)
      const tsE = tunSpan(ent), ex0 = Math.min(Math.min(0, ADJ) - 3.6, tsE[0], ...stIn.map(q => q.st.extent[0] - 0.8)), ex1 = Math.max(Math.max(0, ADJ) + 3.6, tsE[1], ...stIn.map(q => q.st.extent[1] + 0.8)), xc0 = (ex0 + ex1) / 2, hw = (ex1 - ex0) / 2;      // tsE: moi duong con trong hanh lang tai cua ham (ga sat cua ham: ghi chua nhap het) cung phai nam trong khung cua
      const poly = [], hOpen = wide ? 8.0 : 7.4, rOpen = wide ? 1.4 : 1.8;      // cửa hầm: ô chữ nhật bo góc (không còn vòm tròn)
      for (const [x, y] of [[ex1, 0], [ex1, hOpen - rOpen]]) poly.push(P(x, y, ent)); for (let i = 1; i <= 6; i++) { const a = Math.PI / 2 * i / 6; poly.push(P(ex1 - rOpen + Math.cos(a) * rOpen, hOpen - rOpen + Math.sin(a) * rOpen, ent)); } for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + Math.PI / 2 * i / 6; poly.push(P(ex0 + rOpen + Math.cos(a) * rOpen, hOpen - rOpen + Math.sin(a) * rOpen, ent)); } poly.push(P(ex0, 0, ent));
      if (wallEnt) { poly.length = 0; const a0 = Math.asin(-3 / 5.5); for (let i = 0; i <= 28; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 28; poly.push(P(xc0 + Math.cos(a) * 5.5, 3 + Math.sin(a) * 5.5, ent)); } }      // cua tron R 5,5 m, tam cao 3 m tren mat ray (phan duoi mat ray bi nen che)
      // mặt cửa
      if (urbanEnt || stIn.length) {          // toà nhà bê tông nhiều tầng có cửa sổ, ban công, mái, biển hiệu; cửa hầm là ô chữ nhật ở tầng trệt
        const f3 = S3on && root.Scenery3D.hasFacade && root.Scenery3D.hasFacade(T.x + ent);      // mặt toà nhà đã dựng bằng 3D thì không vẽ bản 2D
        for (let xa = -78, ci = 0; xa < 78 && !f3; xa += 12, ci++) { const hh = (xa + 12 > ex0 - 6 && xa < ex1 + 6) ? 20 + hash(ci * 5 + 1) * 8 : 9 + hash(ci * 7 + Math.floor((T.x + ent) / 50)) * 26, tone = hash(ci * 11 + 3), bc = mixc([22 + tone * 14, 26 + tone * 12, 34 + tone * 10], [130 + tone * 40, 134 + tone * 34, 142 + tone * 30], day * (1 - wx * 0.35));
          const A = P(xa, 0, ent), B = P(xa + 12, 0, ent), C = P(xa + 12, hh, ent), Dp = P(xa, hh, ent); quad(A, B, C, Dp, bc);
          const edgeC = mixc([14, 16, 22], [96, 100, 110], day * (1 - wx * 0.35)); quad(P(xa, hh, ent), P(xa + 12, hh, ent), P(xa + 12, hh + 0.7, ent), P(xa, hh + 0.7, ent), edgeC);               // mái / gờ trên
          if (hash(ci * 13 + 5) < 0.4) quad(P(xa + 3, hh + 0.7, ent), P(xa + 8, hh + 0.7, ent), P(xa + 8, hh + 2.6, ent), P(xa + 3, hh + 2.6, ent), edgeC);                                    // bồn nước / cầu thang mái
          for (let wy = 3.4, row = 0; wy < hh - 1.6; wy += 3.3, row++) for (let wx_ = xa + 1.2; wx_ < xa + 11; wx_ += 3.4) { if (Math.abs(wx_ - xc0) < hw + 1 && wy < 8.6) continue; const lit = night > 0.35 ? hash(ci * 97 + row * 17 + Math.floor(wx_)) < 0.5 : false, wc = lit ? 'rgba(255,224,130,.92)' : mixc([16, 24, 38], [92, 126, 160], day * (1 - wx * 0.4));
            quad(P(wx_, wy, ent), P(wx_ + 2.0, wy, ent), P(wx_ + 2.0, wy + 1.7, ent), P(wx_, wy + 1.7, ent), wc); if (!lit && row % 2 === 0) quad(P(wx_ - 0.1, wy - 0.18, ent), P(wx_ + 2.1, wy - 0.18, ent), P(wx_ + 2.1, wy, ent), P(wx_ - 0.1, wy, ent), edgeC); }           // cửa sổ + bệ cửa
          if (hh > 16) for (let wy = 6.7; wy < hh - 2; wy += 6.6) quad(P(xa, wy, ent), P(xa + 12, wy, ent), P(xa + 12, wy + 0.3, ent), P(xa, wy + 0.3, ent), edgeC);                                 // dải ban công
        }
        // biển ga / khung viền quanh cửa
        quad(P(ex0 - 1.2, hOpen, ent), P(ex1 + 1.2, hOpen, ent), P(ex1 + 1.2, hOpen + 1.4, ent), P(ex0 - 1.2, hOpen + 1.4, ent), mixc([30, 40, 52], [150, 158, 170], day * (1 - wx * 0.3)));
      } else if (wallEnt) {          // tuong chan be tong dung rong 18 m cao 11,8 m, vanh cua be tong, canh tuong trai; mat truoc chia o bang khe noi
        const dk = day * (1 - wx * 0.3), wc = mixc([34, 36, 40], [182, 180, 172], dk), wl = mixc([26, 28, 32], [150, 148, 142], dk), wt = mixc([40, 42, 46], [206, 204, 196], dk), WL = xc0 - 9, WR = xc0 + 9, WH = 11.8;
        const Lw = bs => lampWall(bs, xc0 - lampAx(ent) + 6, ent, 3.5, 5), wcL = Lw(wc), wlL = Lw(wl), wtL = Lw(wt);      // den pha: mau tuong, vanh, dam doi theo do sang chum tai mat tuong (nhan mau, giu duoc o luoi), sang nhieu o thap, giam dan len cao nhu mat dat 3D
        if (!S3on) { const ht2 = P(xc0, 34, ent), hl2 = P(xc0 - 14, 0, ent), hr2 = P(xc0 + 14, 0, ent); ctx.fillStyle = mixc([14, 30, 20], [34, 70, 40], dk); ctx.beginPath(); ctx.ellipse(ht2[0], hl2[1], Math.abs(hr2[0] - hl2[0]) * 2.4, hl2[1] - ht2[1], 0, Math.PI, 0); ctx.closePath(); ctx.fill(); }
        quad(P(WL, 0, ent), P(WR, 0, ent), P(WR, WH, ent), P(WL, WH, ent), wcL);
        ctx.strokeStyle = wlL; ctx.lineWidth = Math.max(0.8, 0.07 * c.f / ent); ctx.beginPath();
        for (let i = 1; i < 6; i++) { const a = P(WL + 18 * i / 6, 0, ent), b = P(WL + 18 * i / 6, WH, ent); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        for (let j = 1; j < 4; j++) { const a = P(WL, WH * j / 4, ent), b = P(WR, WH * j / 4, ent); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke();
        quad(P(WL - 0.4, WH, ent), P(WR + 0.4, WH, ent), P(WR + 0.4, WH + 0.5, ent), P(WL - 0.4, WH + 0.5, ent), wtL);
        { const a0 = Math.asin(-3 / 6.05); ctx.fillStyle = wlL; ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = a0 + (Math.PI - 2 * a0) * i / 28, q = P(xc0 + Math.cos(a) * 6.05, 3 + Math.sin(a) * 6.05, ent); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.fill(); }      } else {                                      // sườn đồi: gò xanh quanh cửa vòm
        const khh = kindAt(ent) === 'h', kfo = khh ? S.tunnelForestAt(L, km(ent)) : 0.5, hc = mixc([14, 24, 18], [52 + (1 - kfo) * 40, 84 + (1 - kfo) * 16, 56 - (1 - kfo) * 8], day * (1 - wx * 0.3)), hl = P(xc0 - hw, 0, ent), hr = P(xc0 + hw, 0, ent), ht = P(xc0, khh ? 10 + 20 * kfo : 8.0, ent), ww = Math.abs(hr[0] - hl[0]), hhh = hl[1] - ht[1];
        if (!S3on) { ctx.fillStyle = hc; ctx.beginPath(); ctx.ellipse(ht[0], hl[1], ww * 2.4, hhh * 1.9, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); }
        if (!S3on && khh) {          // doi thap co nha (tunnel-kinds.js, nha tu OSM): nha mem tren do doi sau cua ham, ve tu xa den gan
          const rxm = 12 * hw, hsl = (dz, x) => Math.min(10 + 20 * kfo, 4 + 0.5 * dz) * Math.sqrt(Math.max(0, 1 - (x / rxm) * (x / rxm))), bl = [], rk = Math.floor((T.x + ent) / 10);
          if (wdOn) WD.collect(W.lineId, W.dir, L.kmEnd, T.x + ent + 6, T.x + ent + 220, -rxm * 0.95, rxm * 0.95, wdOurs, (sg, e, bw, ds, hh, ty, lev, tone) => { if (bl.length < 110) bl.push([sg - T.x, e, Math.max(4, Math.min(bw, 16)), Math.max(4, Math.min(ds, 16)), Math.min(hh, 9), tone]); });
          else for (let i = 0; i < 22; i++) bl.push([ent + 8 + hash(rk * 3 + i * 5) * 200, (hash(rk + i * 7) - 0.5) * 1.8 * rxm, 7 + hash(i + rk) * 6, 7 + hash(i * 3 + rk) * 5, 5 + hash(i * 11 + rk) * 3, hash(i * 13 + rk)]);
          bl.sort((p1, q1) => q1[0] - p1[0]);
          for (const [z, x, w, d, h, tone] of bl) { const y0 = hsl(z - ent, x) - 0.3; if (y0 < 2.5) continue; const zf = z - d / 2, rh = 1.6 + tone * 1.2;
            const wc = mixc([30 + tone * 14, 32 + tone * 12, 38 + tone * 10], [176 + tone * 50, 170 + tone * 44, 160 + tone * 40], day * (1 - wx * 0.3)), rc = mixc([14, 16, 20 + tone * 8], [70 + tone * 30, 66 + tone * 24, 74 + tone * 20], day * (1 - wx * 0.3));
            quad(P(x - w / 2, y0, zf), P(x + w / 2, y0, zf), P(x + w / 2, y0 + h, zf), P(x - w / 2, y0 + h, zf), wc);
            quad(P(x - w / 2 - 0.4, y0 + h, zf), P(x + w / 2 + 0.4, y0 + h, zf), P(x + 0.25, y0 + h + rh, zf), P(x - 0.25, y0 + h + rh, zf), rc);
            if (night > 0.35 && tone < 0.5) quad(P(x - w * 0.2, y0 + h * 0.35, zf), P(x + w * 0.2, y0 + h * 0.35, zf), P(x + w * 0.2, y0 + h * 0.7, zf), P(x - w * 0.2, y0 + h * 0.7, zf), 'rgba(255,224,130,.9)'); } }
        if (!S3on && S.tunnelConcreteAt(L, km(ent))) {          // ke be tong chong sat mai doc: hai canh tuong be tong khung o luoi o hai ben cua ham (hai ben cua la doi nui)
          const cc = mixc([40, 44, 48], [178, 180, 176], day * (1 - wx * 0.3)), cl = mixc([26, 30, 34], [136, 138, 136], day * (1 - wx * 0.3)), ht0 = hOpen + 3.2, ho = 4;
          for (const sg of [-1, 1]) { const xi = sg < 0 ? xc0 - hw - 1 : xc0 + hw + 1, xo = xi + sg * 15;
            quad(P(xi, 0, ent), P(xo, 0, ent), P(xo, ho, ent), P(xi, ht0, ent), lampWall(cc, (xi + sg * 3) * 0.6 - lampAx(ent), ent, ht0, 6));
            for (let r = 1; r <= 3; r++) { const f = r / 4; quad(P(xi, ht0 * f, ent), P(xo, ho * f, ent), P(xo, ho * f + 0.25, ent), P(xi, ht0 * f + 0.25, ent), cl); }
            for (let g = 1; g <= 3; g++) { const gx = g / 4, x0 = xi + sg * 15 * gx, y1 = ht0 + (ho - ht0) * gx; quad(P(x0, 0, ent), P(x0 + 0.25, 0, ent), P(x0 + 0.25, y1, ent), P(x0, y1, ent), cl); } } }
        { const hw2 = hw + 1.0, h2 = hOpen + 1.0, r2 = rOpen + 0.8; ctx.fillStyle = '#707a86'; ctx.beginPath(); const q0 = P(xc0 + hw2, 0, ent); ctx.moveTo(q0[0], q0[1]); const q1 = P(xc0 + hw2, h2 - r2, ent); ctx.lineTo(q1[0], q1[1]); for (let i = 1; i <= 6; i++) { const a = Math.PI / 2 * i / 6, q = P(xc0 + hw2 - r2 + Math.cos(a) * r2, h2 - r2 + Math.sin(a) * r2, ent); ctx.lineTo(q[0], q[1]); } for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + Math.PI / 2 * i / 6, q = P(xc0 - hw2 + r2 + Math.cos(a) * r2, h2 - r2 + Math.sin(a) * r2, ent); ctx.lineTo(q[0], q[1]); } const q2 = P(xc0 - hw2, 0, ent); ctx.lineTo(q2[0], q2[1]); ctx.closePath(); ctx.fill(); }
      }
      // bên trong cửa
      ctx.save(); ctx.beginPath(); poly.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.clip();
      const ig = ctx.createLinearGradient(0, py, 0, py + ph); ig.addColorStop(0, '#1c2128'); ig.addColorStop(0.5, '#0a0d11'); ig.addColorStop(1, '#161b22'); ctx.fillStyle = ig; ctx.fillRect(px - 60, py - 60, pw + 120, ph + 120);
      const zEndIn = Math.min(ZF, entEnd, ent + 900);
      if (!wallEnt) { zMin = ent; zLim = zEndIn; const xlE = z => tunSpan(z)[0], xrE = z => tunSpan(z)[1], litE = 0.5 + 0.5 * Math.max(night, 0.4);      // vach, tran lat cua long ham nhin tu ngoai vao (den tran khong con lo lung giua khoang den)
        for (const [b0, b1, f] of [[ent, ent + 40, 0.8], [ent + 40, ent + 120, 0.55], [ent + 120, ent + 300, 0.38], [ent + 300, zEndIn, 0.28]]) { const a = Math.max(b0, ent), e = Math.min(b1, zEndIn); if (e <= a) continue; const g = Math.round(60 * f * litE), cw = 'rgb(' + (g + 6) + ',' + (g + 9) + ',' + (g + 13) + ')', cs = 'rgb(' + (g + 2) + ',' + (g + 4) + ',' + (g + 7) + ')', cc = 'rgb(' + (g - 4) + ',' + (g - 2) + ',' + (g + 1) + ')';
          wall(xlE, 0, 4.8, a, e, cw); wall(xrE, 0, 4.8, a, e, cw); strip(z => xlE(z), z => xlE(z) + 1.5, 6.3, a, e, cs); strip(z => xrE(z) - 1.5, z => xrE(z), 6.3, a, e, cs); strip(z => xlE(z) + 1.5, z => xrE(z) - 1.5, 6.3, a, e, cc); } }
      for (const sgn of [-1, 1]) for (let k = Math.ceil((T.x + ent) / 18), z = k * 18 - T.x; z < Math.min(ent + 500, zEndIn); k++, z = k * 18 - T.x) { if (kindAt(z) !== 'u' && !sts.some(q => Math.abs(z - q.d) < 600)) continue; const ts_ = tunSpan(z), a = P(sgn < 0 ? ts_[0] + 0.15 : ts_[1] - 0.15, 4.3, z), r = Math.max(1.2, 0.16 * c.f / z), gl = ctx.createRadialGradient(a[0], a[1], 0, a[0], a[1], r * 4); gl.addColorStop(0, 'rgba(255,236,170,.9)'); gl.addColorStop(1, 'rgba(255,236,170,0)'); ctx.fillStyle = gl; ctx.fillRect(a[0] - r * 4, a[1] - r * 4, r * 8, r * 8); }
      zMin = ent; zLim = zEndIn; drawTracks(ent); ctx.strokeStyle = 'rgba(40,52,66,.9)'; ctx.lineWidth = 1.2; wire(() => 0, ent, zLim); wire(oppAt, ent, zLim);
      sink = []; if (stIn.length) drawStations(); sink.sort((a, b) => b.z - a.z); for (const it of sink) if (it.z >= zMin && it.z <= zLim) it.fn();      // chi ve ha tang ga khi ga nam TRONG ham (ga ngam): ga o ngoai ham thi tuong rao co ga khong duoc thoi vao long ham
      zMin = ZN; zLim = ZF; sink = items; ctx.restore();
      // viền khung cửa
      ctx.strokeStyle = mixc([40, 46, 56], [150, 156, 166], day * (1 - wx * 0.3)); ctx.lineWidth = Math.max(2, 0.45 * c.f / ent); ctx.beginPath(); poly.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke();      // đường hở: không vẽ thanh đáy (nó đè lên đường ray)
      }
      if (inTun && opX) ctx.restore();
    }
    ctx.restore();                                  // hết phần nghiêng theo đường cong

    // ---- hiệu ứng thời tiết, ban đêm, tốc độ
    if (night > 0.35 && zExit === null) { ctx.fillStyle = 'rgba(4,8,20,' + (0.42 * night * (1 - lightLvl * 0.15)) + ')'; ctx.fillRect(px, py, pw, ph); }
    const noW = zExit !== null;      // trong hầm: không mưa, tuyết, gió, sét
    if (!noW && !closedQ && (rain || (wx > 0 && !inSnow))) { ctx.fillStyle = 'rgba(120,135,150,.12)'; ctx.fillRect(px, py, pw, ph); }
    if (rain && !noW && !closedQ) { ctx.strokeStyle = 'rgba(190,210,245,.5)'; ctx.lineWidth = 1; const tt = now / 14; ctx.beginPath(); for (let q = 0; q < 110; q++) { const rx = px + ((q * 83 + tt * (1.5 + v / 40)) % pw), ry = py + ((q * 47 + tt * 9) % ph); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3 - v / 12, ry + 10 + v / 8); } ctx.stroke(); }
    if (inSnow && !noW && !closedQ) { ctx.fillStyle = 'rgba(245,250,255,.85)'; const tt = now / 25; ctx.beginPath(); for (let q = 0; q < 130; q++) { const rx = px + ((q * 61 + tt * (1.2 + (q % 3) * 0.5) + Math.sin(tt / 9 + q) * 8) % pw), ry = py + ((q * 37 + tt * (1.5 + (q % 4) * 0.6)) % ph); ctx.rect(rx, ry, 2 + (q % 3 === 0), 2 + (q % 3 === 0)); } ctx.fill(); }
    if (windy && !noW) { ctx.strokeStyle = 'rgba(210,225,240,.3)'; ctx.lineWidth = 1; const tt = now / 6; ctx.beginPath(); for (let q = 0; q < 12; q++) { const ry = py + 20 + (q * 31) % (ph * 0.55), rx = px + pw - ((q * 131 + tt * (2 + q % 3)) % (pw + 80)); ctx.moveTo(rx, ry); ctx.lineTo(rx + 40, ry + Math.sin(tt / 40 + q) * 2); } ctx.stroke(); }
    if (v > 60 && zExit === null) { ctx.strokeStyle = 'rgba(255,255,255,' + Math.min(0.12, (v - 60) / 400) + ')'; ctx.lineWidth = 1; ctx.beginPath(); for (let q = 0; q < 24; q++) { const ang = hash(q * 17) * Math.PI * 2, r0 = ph * (0.45 + 0.3 * ((now / 220 + q * 0.37) % 1)), r1 = r0 + 30; ctx.moveTo(c.cx + Math.cos(ang) * r0 * 1.6, c.hy + Math.sin(ang) * r0 * 0.5); ctx.lineTo(c.cx + Math.cos(ang) * r1 * 1.6, c.hy + Math.sin(ang) * r1 * 0.5); } ctx.stroke(); }
    if (!noW && R.aud && R.aud.lastThunder) { const dt = now - R.aud.lastThunder; const fl = (dt < 90 ? 1 : 0) + (dt > 220 && dt < 300 ? 0.7 : 0); if (fl > 0) { ctx.fillStyle = 'rgba(235,240,255,' + 0.55 * fl + ')'; ctx.fillRect(px, py, pw, ph); } }
    if (T.cut) { ctx.fillStyle = 'rgba(154,90,214,.18)'; ctx.fillRect(px, py, pw, ph); }
    // kính chắn gió: giọt nước, gạt mưa, mờ khi chưa bật gạt mưa
    // hạt mưa trên kính (trạng thái riêng cho kính trước / kính sau, toạ độ 0..1 của khung): mưa thì sinh thêm (kính trước dày hơn kính sau), hạt lớn chảy xuống chậm, hết mưa thì khô dần; cần gạt nước quét tới đâu hạt mưa ở đó biến mất
    { const GL = root._glass || (root._glass = [{ d: [], t: 0, ap: null }, { d: [], t: 0, ap: null }]), G = GL[0], dt = Math.max(0, Math.min(0.1, (now - G.t) / 1000)); G.t = now;
      if (rain && !noW && !closedQ) { const cap = 170, rate = 26 * dt; let n = Math.floor(rate) + (Math.random() < rate % 1 ? 1 : 0); while (n-- > 0 && G.d.length < cap) G.d.push({ u: Math.random(), v: Math.random() * 0.95, r: 1.4 + Math.random() * Math.random() * 3.6 }); }
      else if (!rain && !noW && dt > 0) { const k = dt * 0.06; G.d = G.d.filter(() => Math.random() > k); }
      for (const q of G.d) if (q.r > 2.8) q.v += dt * 0.012 * (q.r - 2.8);
      if (T.wiper) { const wp = wiperPose(pw, ph, now), pe = G.ap, zs = wp.bl.map((bk, i) => { const pv = pe && pe.bl[i], ok = pv && Math.abs(bk.ex - pv.ex) < pw * 0.4; return { x0: (ok ? Math.min(bk.ex, pv.ex) : bk.ex) - 3, x1: (ok ? Math.max(bk.ex, pv.ex) : bk.ex) + 3, y0: (ok ? Math.min(bk.ey, pv.ey) : bk.ey) - wp.B / 2, y1: (ok ? Math.max(bk.ey, pv.ey) : bk.ey) + wp.B / 2 }; }); G.ap = wp;
        if (G.d.length) G.d = G.d.filter(q => { const x = q.u * pw, y = q.v * ph; if (zs.some(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1)) return false; return q.v < 1.02; }); }
      else { G.ap = null; if (G.d.length && G.d.some(q => q.v >= 1.02)) G.d = G.d.filter(q => q.v < 1.02); }
      if (G.d.length) { const sc = clamp(pw / 1100, 0.45, 1.3); ctx.fillStyle = 'rgba(165,190,225,' + (0.13 * Math.min(1, G.d.length / 120)).toFixed(3) + ')'; ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(205,222,248,.32)'; ctx.beginPath(); for (const q of G.d) { const x = px + q.u * pw, y = py + q.v * ph, r = q.r * sc + 0.6; ctx.moveTo(x + r, y); ctx.ellipse(x, y, r, r * 1.15, 0, 0, 7); } ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); for (const q of G.d) { const r = q.r * sc + 0.6, hr = Math.max(0.6, r * 0.3), x = px + q.u * pw - r * 0.35, y = py + q.v * ph - r * 0.4; ctx.moveTo(x + hr, y); ctx.arc(x, y, hr, 0, 7); } ctx.fill(); } }
    if (T.wiper) { const wp = wiperPose(pw, ph, now); ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(15,18,24,.92)';
      for (const bk of wp.bl) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px + bk.px, py + ph); ctx.lineTo(px + bk.ex, py + bk.ey); ctx.stroke();      // short arm pivoting at the bottom
        ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(px + bk.ex, py + bk.ey - wp.B / 2); ctx.lineTo(px + bk.ex, py + bk.ey + wp.B / 2); ctx.stroke(); }      // vertical blade at the arm tip
      ctx.restore(); }      // vertical blade attached at the arm end
    // khung buồng lái (viền hai bên và phía trên; bảng điều khiển thật nằm ngay bên dưới nên không còn dải đen mờ ở đáy)
    ctx.fillStyle = '#05070a'; ctx.fillRect(px, py, 5, ph); ctx.fillRect(px + pw - 5, py, 5, ph); ctx.fillRect(px, py, pw, 3);
    { const swAt = W.cabSwitchAt, u = swAt !== undefined ? 1 - (W.t - swAt) / 1.8 : 0; if (u > 0 && u <= 1) { ctx.fillStyle = 'rgba(0,0,0,' + Math.min(1, u * 1.3) + ')'; ctx.fillRect(px, py, pw, ph); } }       // chuyển buồng lái sau khi ghép: màn đen mờ dần
    ctx.restore();
  }

  // ---- nhà cửa kiểu Nhật: nhà ở 2 tầng mái ngói thấp, chung cư (mansion) nhiều tầng có dải ban công, toà văn phòng nhỏ, nhà kho tôn, đền chùa
  const WALLS = [[236, 230, 216], [222, 216, 202], [208, 203, 194], [243, 241, 235], [199, 208, 198], [224, 208, 186], [214, 196, 176]];
  const ROOFS = [[72, 78, 88], [92, 88, 84], [62, 68, 84], [108, 76, 60], [76, 94, 100], [84, 66, 62]];
  function drawJP(ctx, c, o, X, z, day, wx, night, quad, P) {
    const t = day * (1 - wx * 0.4), M = (col, k) => { const dk = col.map(v => v * (k || 1)); return mixc(dk.map(v => v * 0.13), dk, t); };
    const tone = o.tone, ty = o.t || 0, lev = o.lev || (ty === 1 ? 4 : 2), mansion = (ty === 1 || ty === 0) && lev >= 3, w = o.w, d = o.d, x0 = X - w / 2, x1 = X + w / 2, za = z, zb = z + d, xin = X > 0 ? x0 : x1, near = z < 230;
    let wall = ty === 1 ? (tone < 0.4 ? [188, 198, 210] : [226, 222, 212]) : ty === 2 ? [168, 172, 170] : ty === 3 ? [150, 158, 150] : ty === 4 ? [236, 230, 220] : WALLS[Math.floor(tone * 997) % WALLS.length];
    const roof = ty === 4 ? [48, 52, 58] : ty === 3 ? [118, 128, 134] : ty === 2 ? [140, 146, 150] : ROOFS[Math.floor(tone * 1531) % ROOFS.length];
    const flat = mansion || ty === 1 || ty === 2, h = flat ? (ty === 2 ? Math.min(o.h, 9) : Math.max(o.h, 6)) : Math.max(5.2, Math.min(o.h, 7)), wallC = M(wall), sideC = M(wall, 0.82), topC = M(wall, 0.94);
    // thân nhà: mặt bên hướng đường ray, mặt trước, mặt trên (mái bằng) hoặc mái dốc
    quad(P(xin, 0, za), P(xin, 0, zb), P(xin, h, zb), P(xin, h, za), sideC);
    if (flat) {
      quad(P(x0, h, za), P(x1, h, za), P(x1, h, zb), P(x0, h, zb), M([150, 154, 156]));
      quad(P(x0, 0, za), P(x1, 0, za), P(x1, h, za), P(x0, h, za), wallC);
      if (lev >= 5) { const bx = X - w * 0.2, bw = w * 0.4, bz = za + d * 0.3, bd = d * 0.4; quad(P(bx, h, bz), P(bx + bw, h, bz), P(bx + bw, h + 2.6, bz), P(bx, h + 2.6, bz), M(wall, 0.9)); }       // phòng kỹ thuật trên mái
      if (near) {                          // dải ban công và cửa sổ theo tầng
        const fl = ty === 2 ? 1 : Math.min(lev, 12), fh = h / fl;
        for (let f = 0; f < fl; f++) { const y = f * fh;
          if (ty === 2 && f === 0) continue; quad(P(xin, y + fh * 0.18, za), P(xin, y + fh * 0.18, zb), P(xin, y + fh * 0.30, zb), P(xin, y + fh * 0.30, za), M(wall, 0.62));
          const y0 = y + fh * 0.42, y1 = y + fh * 0.82, glass = M(ty === 1 && tone < 0.4 ? [96, 126, 156] : [88, 104, 124]);
          quad(P(xin, y0, za + d * 0.06), P(xin, y0, zb - d * 0.06), P(xin, y1, zb - d * 0.06), P(xin, y1, za + d * 0.06), glass);
          quad(P(x0 + w * 0.1, y0, za), P(x1 - w * 0.1, y0, za), P(x1 - w * 0.1, y1, za), P(x0 + w * 0.1, y1, za), glass);
          if (night > 0.35 && Math.sin(f * 7.3 + tone * 31) > 0) { ctx.globalAlpha *= 0.6; quad(P(xin, y0, za + d * 0.3), P(xin, y0, za + d * 0.55), P(xin, y1, za + d * 0.55), P(xin, y1, za + d * 0.3), 'rgba(255,220,130,.9)'); ctx.globalAlpha /= 0.6; } }
      }
      if (ty === 1 && lev <= 4 && near) quad(P(x0, 0, za), P(x1, 0, za), P(x1, 2.6, za), P(x0, 2.6, za), M([tone > 0.5 ? 190 : 70, tone > 0.7 ? 60 : 110, tone > 0.3 ? 70 : 150]));      // biển hiệu tầng trệt
    } else {                               // nhà dốc mái: ngói xám / xanh / nâu, mái đầu hồi hoặc mái hông
      const rh = Math.max(0.9, Math.min(Math.min(w, d) * 0.3, ty === 4 ? 4 : 3.2)), oh = ty === 4 ? 1.3 : 0.45, ridgeZ = d >= w, roofC = M(roof), roofL = M(roof, 1.18), roofD = M(roof, 0.8);
      if (ridgeZ) {
        quad(P(x0 - oh, h - 0.15, za), P(X, h + rh, za), P(X, h + rh, zb), P(x0 - oh, h - 0.15, zb), X > 0 ? roofL : roofC);
        quad(P(x1 + oh, h - 0.15, za), P(X, h + rh, za), P(X, h + rh, zb), P(x1 + oh, h - 0.15, zb), X > 0 ? roofC : roofL);
        ctx.fillStyle = wallC; ctx.beginPath(); let p = P(x0, 0, za); ctx.moveTo(p[0], p[1]); for (const q of [P(x1, 0, za), P(x1, h, za), P(X, h + rh, za), P(x0, h, za)]) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill();
      } else {
        const zm = za + d / 2;
        quad(P(x0 - oh, h - 0.15, za - oh), P(x1 + oh, h - 0.15, za - oh), P(x1 + oh, h + rh, zm), P(x0 - oh, h + rh, zm), roofL);
        quad(P(x0 - oh, h + rh, zm), P(x1 + oh, h + rh, zm), P(x1 + oh, h - 0.15, zb + oh), P(x0 - oh, h - 0.15, zb + oh), roofD);
        quad(P(x0, 0, za), P(x1, 0, za), P(x1, h, za), P(x0, h, za), wallC);
        ctx.fillStyle = sideC; ctx.beginPath(); let p = P(xin, h, za); ctx.moveTo(p[0], p[1]); for (const q of [P(xin, h, zb), P(xin, h + rh, zm)]) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill();
      }
      if (near && ty !== 3) {               // cửa sổ tầng 1–2, ban công mảnh, cửa ra vào
        const glass = M([88, 104, 124]), fl = h > 6 ? 2 : 1;
        for (let f = 0; f < fl; f++) { const y0 = 0.9 + f * 2.7, y1 = y0 + 1.5; for (let k = 0; k < Math.max(1, Math.floor(d / 4)); k++) { const a = za + 1 + k * 4, b = a + 2.2; if (b > zb - 0.6) break; quad(P(xin, y0, a), P(xin, y0, b), P(xin, y1, b), P(xin, y1, a), glass);
            if (night > 0.35 && Math.sin(k * 5.1 + f * 3 + tone * 40) > 0.1) quad(P(xin, y0, a + 0.2), P(xin, y0, b - 0.2), P(xin, y1 - 0.2, b - 0.2), P(xin, y1 - 0.2, a + 0.2), 'rgba(255,214,120,.9)'); } }
        if (f1(w) > 0) for (let f = 0; f < fl; f++) { const y0 = 0.9 + f * 2.7; quad(P(x0 + w * 0.15, y0, za), P(x0 + w * 0.5, y0, za), P(x0 + w * 0.5, y0 + 1.5, za), P(x0 + w * 0.15, y0 + 1.5, za), glass); }
        if (h > 6) quad(P(xin, 3.3, za), P(xin, 3.3, zb), P(xin, 3.6, zb), P(xin, 3.6, za), M([96, 96, 96]));       // dải ban công tầng 2
      }
    }
  }
  const f1 = w => w > 6 ? 1 : 0;
  function drawCell(ctx, c, o, X, z, day, wx, night, inSnow, windy, now, fadeA, quad, P) {
    const A = fadeA(z); ctx.globalAlpha = A;
    if (o.kind === 'building') {
      const x0 = X - o.w / 2, x1 = X + o.w / 2, za = z, zb = z + o.d, body = mixc([22, 28, 40], [96, 108, 126], day * (1 - wx * 0.4));
      const near = [P(x0, 0, za), P(x1, 0, za), P(x1, o.h, za), P(x0, o.h, za)], far = [P(x0, 0, zb), P(x1, 0, zb), P(x1, o.h, zb), P(x0, o.h, zb)];
      const inner = X > 0 ? [P(x0, 0, za), P(x0, 0, zb), P(x0, o.h, zb), P(x0, o.h, za)] : [P(x1, 0, za), P(x1, 0, zb), P(x1, o.h, zb), P(x1, o.h, za)];
      quad(inner[0], inner[1], inner[2], inner[3], mixc([16, 20, 30], [78, 90, 108], day * (1 - wx * 0.4)));
      quad(near[0], near[1], near[2], near[3], body);
      quad(near[3], near[2], far[2], far[3], mixc([30, 38, 52], [120, 132, 150], day * (1 - wx * 0.4)));
      if (night > 0.35 || o.h > 30) { const lit = night > 0.35; const rows = Math.min(14, Math.floor(o.h / 3.2)), cols = Math.max(2, Math.floor(o.w / 4)); for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { if (hash(Math.floor(z) * 13 + r * 7 + q * 3 + (X | 0)) > (lit ? 0.45 : 0.9)) continue; const p = P(x0 + (q + 0.5) * o.w / cols, 2 + r * 3.2, za); const s = 1.1 * c.f / za; ctx.fillStyle = lit ? 'rgba(255,224,130,.9)' : 'rgba(40,60,90,.5)'; ctx.fillRect(p[0] - s / 2, p[1] - s / 2, s, s * 0.8); } }
    } else if (o.kind === 'jp' || o.kind === 'house') {
      drawJP(ctx, c, o.kind === 'house' ? Object.assign({ t: 0, lev: 2 }, o) : o, X, z, day, wx, night, quad, P);
    } else if (o.kind === 'house_old') {
      const x0 = X - o.w / 2, x1 = X + o.w / 2, near = [P(x0, 0, z), P(x1, 0, z), P(x1, o.h, z), P(x0, o.h, z)];
      quad(near[0], near[1], near[2], near[3], mixc([30, 30, 36], [170, 140, 120], day * (1 - wx * 0.4)));
      const rf = P(X, o.h + 2.5, z); ctx.fillStyle = mixc([20, 20, 28], [110, 60, 50], day * (1 - wx * 0.4)); ctx.beginPath(); ctx.moveTo(P(x0 - 0.5, o.h, z)[0], near[3][1]); ctx.lineTo(rf[0], rf[1]); ctx.lineTo(P(x1 + 0.5, o.h, z)[0], near[2][1]); ctx.closePath(); ctx.fill();
      if (night > 0.35) { const w = P(X, 2.0, z); ctx.fillStyle = 'rgba(255,220,120,.9)'; const s = 1.2 * c.f / z; ctx.fillRect(w[0] - s / 2, w[1] - s / 2, s, s * 0.8); }
    } else if (o.kind === 'tree') {
      const lean = windy ? Math.sin(now / 500 + z) * 0.28 + 0.2 : 0, tb = P(X, 0, z), tt = P(X, o.h, z), s = c.f / z; ctx.strokeStyle = '#3a2a1c'; ctx.lineWidth = Math.max(1, 0.4 * s); ctx.beginPath(); ctx.moveTo(tb[0], tb[1]); ctx.lineTo(tb[0] + lean * o.h * s * 0.5, tt[1] + o.h * s * 0.3); ctx.stroke();
      ctx.fillStyle = mixc([14, 36, 24], [40 + o.tone * 30, 100 + o.tone * 20, 56], day * (1 - wx * 0.3)); const cx_ = tb[0] + lean * o.h * s * 0.5;
      if (o.conifer) { ctx.beginPath(); ctx.moveTo(cx_, tt[1] - o.h * s * 0.15); ctx.lineTo(cx_ - o.w * s * 0.5, tb[1] - o.h * s * 0.25); ctx.lineTo(cx_ + o.w * s * 0.5, tb[1] - o.h * s * 0.25); ctx.closePath(); ctx.fill(); } else { ctx.beginPath(); ctx.arc(cx_, tt[1] + o.h * s * 0.25, o.w * s * 0.55, 0, 7); ctx.fill(); }
      if (inSnow) { ctx.fillStyle = 'rgba(240,246,255,.85)'; ctx.beginPath(); ctx.arc(cx_, tt[1] + o.h * s * 0.1, o.w * s * 0.3, Math.PI, 0); ctx.fill(); }
    } else if (o.kind === 'field') {
      const x0 = X - o.w / 2, x1 = X + o.w / 2; quad(P(x0, 0, z), P(x1, 0, z), P(x1, 0, z + o.d), P(x0, 0, z + o.d), mixc([18, 30, 18], [90 + o.tone * 50, 130 + o.tone * 30, 60], day * (1 - wx * 0.3)).replace('rgb', 'rgba').replace(')', ',.8)'));
    }
    ctx.globalAlpha = 1;
  }

  // Camera ở buồng lái CUỐI đoàn nhìn ngược về phía sau: dựng một "thế giới phản chiếu" (hướng chạy đảo, toạ độ s' = chiều dài tuyến − s) rồi vẽ bằng cùng hàm draw
  root.CabView = { faceX, noseFromHeights, draw, proj, cellObject, hash, CAMH, PEDGE, PH, ADJ };
})(typeof window !== 'undefined' ? window : globalThis);
