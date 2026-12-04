// Intro trước menu chính: bản đồ Nhật 3D nổi, vẽ lần lượt từng tuyến Shinkansen theo năm khai thác, logo động hiện dần rồi morph về đúng chỗ ở menu chính.
// Mockup: docs/data/haisen/intro_mockup.html. Dữ liệu lấy thẳng từ LINES (toạ độ ga thật, data-lines.js), JPMAP (viền 47 tỉnh, japanmap.js) và JPMAP_NT (Lãnh thổ phương Bắc, japanmap_nt.js): không có tệp dữ liệu riêng.
// Đảo: giữ MỌI vòng viền nằm trong khung nhìn (kể cả đảo rất nhỏ, thu bằng hình lục giác nhỏ khi nét viền rút gọn làm mất), thêm Lãnh thổ phương Bắc (Kunashiri, Etorofu, Shikotan, Habomai)
// và Takeshima (không có trong dữ liệu 47 tỉnh nên vẽ chấm tại toạ độ gần đúng [K]). Đảo nằm hoàn toàn ngoài khung (Okinawa trở xuống phía nam, Ogasawara, Minamitorishima, Senkaku) bị bỏ, không có ô phụ.
// Bảo toàn menu chính: intro chỉ phủ một lớp #intro lên trên và thêm lớp body.introOn (ẩn logo thật cho tới khi morph xong); các nút, ghi công và làn tàu trượt vào bằng Web Animations
// (transform/opacity, fill 'backwards') nên KHÔNG để lại bất cứ kiểu nội tuyến hay thay đổi bố cục nào sau khi kết thúc. Bỏ qua: bấm hoặc phím bất kỳ; ?nointro tắt hẳn; chuyển ngôn ngữ (tải lại trang) cũng bỏ qua.
// Năm khai thác: Tokaido, San'yo, Tohoku, Joetsu, Hokuriku, Kyushu, Hokkaido, Nishi-Kyushu theo docs/01 [N]; Yamagata 1992 và Akita 1997 là kiến thức nền [K].
(function (root) {
  'use strict';
  const SEGS = [
    { key: 'tohoku', line: 'toh', a: 0, b: 22, col: '#41934c', n: 'Tohoku' }, { key: 'hokkaido', line: 'toh', a: 22, b: 25, col: '#9ACD32', n: 'Hokkaido' },
    { key: 'joetsu', line: 'jts', a: 2, b: 11, col: '#f58d79', n: 'Joetsu' }, { key: 'hokuriku', line: 'hok', a: 5, b: 23, col: '#800080', n: 'Hokuriku' },
    { key: 'yamagata', line: 'yam', a: 8, b: 999, col: '#f36221', n: 'Yamagata' }, { key: 'akita', line: 'aki', a: 17, b: 999, col: '#ED4399', n: 'Akita' },
    { key: 'tokaido', line: 'tsk', a: 0, b: 16, col: '#1153af', n: 'Tokaido' }, { key: 'sanyo', line: 'tsk', a: 16, b: 34, col: '#24197c', n: "San'yo" },
    { key: 'kyushu', line: 'tsk', a: 34, b: 45, col: '#FF69B4', n: 'Kyushu' }, { key: 'nishikyushu', line: 'nks', a: 0, b: 4, col: '#E50012', n: 'Nishi-Kyushu' }];
  const JA = { tohoku: '東北', hokkaido: '北海道', joetsu: '上越', hokuriku: '北陸', yamagata: '山形', akita: '秋田', tokaido: '東海道', sanyo: '山陽', kyushu: '九州', nishikyushu: '西九州' };
  const ORDER = [['tokaido', '1964'], ['sanyo', '1972–75'], ['tohoku', '1982'], ['joetsu', '1982'], ['yamagata', '1992'], ['akita', '1997'], ['hokuriku', '1997'], ['kyushu', '2004'], ['hokkaido', '2016'], ['nishikyushu', '2022']];
  const MEDIUM = ['Tokyo', 'Omiya', 'Takasaki', 'Fukushima', 'Morioka', 'Shin-Osaka', 'Hakata', 'Shin-Aomori', 'Nagoya', 'Niigata', 'Kanazawa'];
  const CW = 1920, CH = 1080, KX = Math.cos(36.5 * Math.PI / 180), HT = 24, DIST = 2600;
  const RATE = 700, MINDUR = 680, GAP = 320, START = 1500, RISE = 1600;
  // đảo nhỏ không có trong dữ liệu tỉnh: [lon, lat, bán kính độ] (vị trí gần đúng [K]; vẽ phóng nhẹ cho thấy được)
  const EXTRA = [[131.8669, 37.2414, .03], [131.8697, 37.2393, .03]];      // Takeshima (Nishijima, Higashijima)
  const MAIN = { cx: 136.4, cy: 37.0, sc: 98, ox: CW / 2, oy: CH * .52, main: true }, VIEWS = [MAIN], CUT_LAT = 30.4;      // vòng viền có tâm nằm dưới vĩ độ này đã khuất hẳn khỏi khung nên bỏ
  let S = null;      // trạng thái: { el, ... } khi intro đang chạy

  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

  // ---------- dữ liệu ----------
  function simplify(p, e) {      // Douglas–Peucker (lặp, không đệ quy)
    const n = p.length, keep = new Uint8Array(n), st = [[0, n - 1]]; keep[0] = keep[n - 1] = 1;
    while (st.length) { const [a, b] = st.pop(); if (b - a < 2) continue; const ax = p[a][0], ay = p[a][1], dx = p[b][0] - ax, dy = p[b][1] - ay, L2 = dx * dx + dy * dy; let mx = 0, mi = -1;
      for (let i = a + 1; i < b; i++) { let d; if (!L2) d = Math.hypot(p[i][0] - ax, p[i][1] - ay); else { const t = Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - ay) * dy) / L2)); d = Math.hypot(p[i][0] - ax - t * dx, p[i][1] - ay - t * dy); } if (d > mx) { mx = d; mi = i; } }
      if (mx > e && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    return p.filter((_, i) => keep[i]);
  }
  const hex = (lon, lat, r) => { const q = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; q.push([lon + Math.cos(a) * r / KX, lat + Math.sin(a) * r]); } q.push(q[0]); return q; };
  function buildData() {
    const LN = root.LINES, MAP = root.JPMAP; if (!LN || !MAP || !LN.tsk || !LN.nks) return null;
    const n0 = LN.nks.stations[0], takeo = LN.tsk.stations.reduce((b, s) => Math.hypot(s.lat - n0.lat, s.lon - n0.lon) < Math.hypot(b.lat - n0.lat, b.lon - n0.lon) ? s : b), nksOff = takeo.km - n0.km;      // gốc km của Nishi-Kyushu = ga Takeo-Onsen trên tuyến chính
    const routes = ORDER.map(([key, yr]) => { const sg = SEGS.find(x => x.key === key), L = LN[sg.line]; if (!L) return null; const pts = [];
      for (let i = sg.a; i <= sg.b && i < L.stations.length; i++) { const s = L.stations[i]; pts.push({ lon: s.lon, lat: s.lat, D: s.km + (sg.line === 'nks' ? nksOff : 0), st: s, big: MEDIUM.includes(s.en) }); }
      if (pts.length < 2) return null; pts[0].big = pts[pts.length - 1].big = true;      // ga đầu và ga cuối của mọi tuyến đều có nhãn
      return { key, yr, col: sg.col, name: sg.n, pts }; }).filter(Boolean);
    // mọi vòng viền: 47 tỉnh + Lãnh thổ phương Bắc + đảo bổ sung; đảo nhỏ KHÔNG bị bỏ (dung sai rút gọn theo cỡ đảo, đảo cực nhỏ thành lục giác)
    const raw = [], addRing = flat => { const q = []; for (let i = 0; i + 1 < flat.length; i += 2) q.push([flat[i] / 1000, flat[i + 1] / 1000]); if (q.length >= 3) raw.push(q); };
    for (const pref of MAP) for (const r of pref.r) addRing(r);
    for (const pref of (root.JPMAP_NT || [])) addRing(Array.isArray(pref.r[0]) ? pref.r[0] : pref.r);
    for (const [lon, lat, r] of EXTRA) raw.push(hex(lon, lat, r));
    for (const v of VIEWS) v.rings = [];
    let nIsl = 0;
    for (const q0 of raw) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of q0) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      const ext = Math.max(x1 - x0, y1 - y0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, view = MAIN; if (cy < CUT_LAT) continue;
      const minR = Math.max(0.014, 2 / view.sc);      // đảo bé nhất vẫn thấy được (khoảng 2 px) ở tỉ lệ của khung đó
      let q = ext < Math.max(0.025, minR * 1.8) ? hex(cx, cy, Math.max(ext / 2, minR)) : simplify(q0, Math.min(0.012, ext * 0.08)); if (q.length < 4) q = hex(cx, cy, Math.max(ext / 2, minR));
      const nn = q.length, u = new Float32Array(nn), v = new Float32Array(nn); for (let i = 0; i < nn; i++) { u[i] = (q[i][0] - view.cx) * KX * view.sc; v[i] = (view.cy - q[i][1]) * view.sc; }
      view.rings.push({ n: nn, u, v, x0: new Float32Array(nn), y0: new Float32Array(nn), x1: new Float32Array(nn), y1: new Float32Array(nn) }); nIsl++;
    }
    return { routes, nRings: nIsl };
  }

  // ---------- CSS ----------
  const CSS = `
  #intro{position:fixed;inset:0;z-index:90;touch-action:none;cursor:var(--c-arrow),auto;-webkit-tap-highlight-color:transparent}      /* con trỏ tàu của cursors.js ngay từ đầu intro (trước là bàn tay mặc định) */
  #intro .ibg{position:absolute;inset:0;background:#05080c}
  #intro canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
  body.introOn #m-home .logo b{visibility:hidden}
  #intro .ilg{display:block;position:absolute;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent);mask-image:linear-gradient(90deg,transparent,#000 10%,#000 90%,transparent);background:radial-gradient(ellipse at 50% 50%,rgba(8,12,18,.6),rgba(8,12,18,0) 72%);transform-origin:50% 50%;will-change:transform,opacity}
  #intro .ilg svg{position:relative;z-index:2;display:block;width:100%;height:100%;overflow:visible} #intro .ilg text{font-weight:900;font-family:'Segoe UI Black','Arial Black','Yu Gothic','Meiryo',sans-serif;stroke-linejoin:round;fill:none}
  #intro .ilg .lgi{transform:skewX(-12deg);transform-origin:50% 60%} #intro .ilg .lgd{stroke:#2b3f55;stroke-width:1.4}
  #intro .ilg .lgw{stroke:#8fd0ff;stroke-width:1.8;stroke-dasharray:900;stroke-dashoffset:900;animation:lgdraw 2.8s ease-out forwards}
  #intro .ilg .lgf{stroke:none;opacity:0;animation:lgfill 1.6s ease-out 1.4s forwards}
  #intro .ilg .lgbar{position:absolute;left:14%;right:14%;bottom:8px;height:4px;transform:skewX(-30deg);background:linear-gradient(90deg,transparent,#1e6fd0 25%,#1e6fd0 75%,#fff);overflow:hidden;z-index:2}
  #intro .ilg .lgbar:after{content:"";position:absolute;top:0;bottom:0;width:22%;background:linear-gradient(90deg,transparent,#fff,transparent);animation:lgbl 1.8s linear infinite}
  #intro .ilg .lgw2{position:absolute;z-index:1;border-radius:2px;opacity:0;animation:lgwind linear infinite}`;

  // ---------- chạy ----------
  function shouldRun() {
    try { if (/[?&]nointro\b/.test(location.search)) return false; if (sessionStorage.getItem('mScr')) return false; } catch (e) { }
    if (root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return !!(root.LINES && root.JPMAP);
  }
  function prepare(force) {      // gọi khi tải tệp: phủ lớp tối ngay để menu không nháy ra trước intro. force: xem lại theo yêu cầu (bỏ qua ?nointro, mScr và chế độ giảm chuyển động)
    if (S || typeof document === 'undefined' || !document.body || (force ? !(root.LINES && root.JPMAP) : !shouldRun())) return;
    const st = document.createElement('style'); st.id = 'intro-css'; st.textContent = CSS; document.head.appendChild(st);
    const el = document.createElement('div'); el.id = 'intro'; el.innerHTML = '<div class="ibg"></div><canvas></canvas>'; document.body.appendChild(el); document.body.classList.add('introOn');
    S = { el, st, started: false, landed: false, raf: 0, timers: [] };
    S.watchdog = setTimeout(() => { if (!S.started) abort(); }, 8000);      // an toàn: nếu go() không được gọi thì gỡ lớp phủ
  }
  function abort() { if (!S) return; clearTimeout(S.watchdog); cancelAnimationFrame(S.raf); S.timers.forEach(clearTimeout); removeEventListener('keydown', S.onKey, true); document.body.classList.remove('introOn'); S.el.remove(); S.st.remove(); S = null; }

  function go() {
    if (!S || S.started) return; S.started = true; clearTimeout(S.watchdog);
    let D; try { D = buildData(); } catch (e) { D = null; } if (!D || !D.routes.length) { abort(); return; }
    const el = S.el, cv = $('canvas'), vw = innerWidth, vh = innerHeight, bs = Math.min(root.devicePixelRatio || 1, 1.25, 1600 / vw), U = Math.min(vw / CW, vh / CH);
    function $(s) { return el.querySelector(s); }
    cv.width = Math.round(vw * bs); cv.height = Math.round(vh * bs); const c = cv.getContext('2d'), mc = document.createElement('canvas'); mc.width = cv.width; mc.height = cv.height; const m = mc.getContext('2d');
    const tf = ctx => ctx.setTransform(bs * U, 0, 0, bs * U, bs * (vw - CW * U) / 2, bs * (vh - CH * U) / 2);
    const ja = root.I18N && root.I18N.lang === 'ja', stn = s => (root._s ? root._s(s) : s.en), nm = r => ja && JA[r.key] || r.name;      // tên ga không kèm hiragana
    // camera 3D: yaw (lắc nhẹ, chỉ khung chính), tilt (nghiêng), phối cảnh nhẹ; z = độ cao so với đáy khối
    let sT = 0, cT = 1, sY = 0, cY = 1, zoom = 1;
    const setCam = (y, t, z) => { sT = Math.sin(t); cT = Math.cos(t); sY = Math.sin(y); cY = Math.cos(y); zoom = z; };
    const P = (lon, lat, z) => { const u = (lon - MAIN.cx) * KX * MAIN.sc, v = (MAIN.cy - lat) * MAIN.sc, u2 = u * cY - v * sY, v2 = u * sY + v * cY, d = v2 * sT + z * cT, k = DIST / (DIST - d) * zoom; return [CW / 2 + u2 * k, MAIN.oy + (v2 * cT - z * sT) * k]; };
    function projectRings(view, ht) { const yc = view.main ? cY : 1, ys = view.main ? sY : 0, zm = view.main ? zoom : 1;
      for (const r of view.rings) for (let i = 0; i < r.n; i++) { const u2 = r.u[i] * yc - r.v[i] * ys, v2 = r.u[i] * ys + r.v[i] * yc, k0 = DIST / (DIST - v2 * sT) * zm, k1 = DIST / (DIST - (v2 * sT + ht * cT)) * zm; r.x0[i] = view.ox + u2 * k0; r.y0[i] = view.oy + v2 * cT * k0; r.x1[i] = view.ox + u2 * k1; r.y1[i] = view.oy + (v2 * cT - ht * sT) * k1; } }
    function layerPath(g, rings, f) { g.beginPath(); for (const r of rings) { for (let i = 0; i < r.n; i++) { const x = r.x0[i] + (r.x1[i] - r.x0[i]) * f, y = r.y0[i] + (r.y1[i] - r.y0[i]) * f; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); } }
    const cols = [[10, 22, 36], [26, 48, 72]];
    function drawView(view, ht) {      // một khối nổi (khung chính hoặc ô phụ)
      projectRings(view, ht);
      if (view.main) { const sg = m.createRadialGradient(CW / 2, CH * .74, 60, CW / 2, CH * .74, 760); sg.addColorStop(0, 'rgba(0,0,0,.5)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); m.save(); m.translate(0, CH * .74); m.scale(1, .42); m.translate(0, -CH * .74); m.fillStyle = sg; m.fillRect(0, CH * .1, CW, CH * 1.2); m.restore(); }
      for (let i = 0; i <= 4; i++) { const f = i / 4; layerPath(m, view.rings, f); m.fillStyle = `rgb(${cols[0].map((b, k) => Math.round(b + (cols[1][k] - b) * f)).join(',')})`; m.fill(); }
      layerPath(m, view.rings, 1); m.strokeStyle = 'rgba(96,150,205,.55)'; m.lineWidth = view.main ? 1.4 : 1; m.lineJoin = 'round'; m.stroke();
    }
    function drawMap(ht) { tf(m); m.save(); m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, mc.width, mc.height); m.restore(); tf(m); for (const v of VIEWS) drawView(v, ht); }      // vẽ ra canvas phụ, chỉ vẽ lại mỗi 4 khung (camera lắc rất chậm)
    // thời gian biểu: mỗi tuyến vẽ trọn rồi tới tuyến kế
    const tr = D.routes.map(r => { const L = r.pts[r.pts.length - 1].D - r.pts[0].D; return { r, dur: Math.max(MINDUR, L / RATE * 1000), nm: nm(r) }; });
    let acc = START; for (const q of tr) { q.t0 = acc; acc += q.dur + GAP; } const tEnd = acc, tLogo = tEnd + 500, tLand = tLogo + 3600;
    const stat = (q, t) => { const pp = q.r.pts, D0 = pp[0].D, p = Math.min(1, (t - q.t0) / q.dur); return { p, Dw: D0 + ease(p) * (pp[pp.length - 1].D - D0) }; };
    // ---- bố trí nhãn ga: chọn MỘT LẦN ở góc nhìn chuẩn vị trí ít chạm nhất (đường tuyến, cột và chấm ga, nhãn khác, bảng năm, chú thích, mép khung); lúc chạy chỉ cộng vector đã chọn
    // nên nhãn không nhảy chỗ khi camera lắc. Đo chữ bằng đúng phông và đúng ngôn ngữ đang dùng (tên Nhật dài/ngắn khác tên Latin).
    const LBL = new Map();
    function placeLabels() {
      setCam(0, .92, 1.06); const zt = HT + 3, FONT = 'bold 26px system-ui, "Yu Gothic", sans-serif'; c.save(); c.font = FONT;
      const obs = [], dots = [], names = new Map();      // obs: mẫu điểm dọc đường tuyến và cột ga; dots: chấm ga (hình chữ nhật nhỏ)
      for (const q of tr) { const pp = q.r.pts, xy = pp.map(s0 => P(s0.lon, s0.lat, zt));
        for (let i = 0; i + 1 < xy.length; i++) { const dx = xy[i + 1][0] - xy[i][0], dy = xy[i + 1][1] - xy[i][1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5)); for (let k = 0; k <= n; k++) obs.push([xy[i][0] + dx * k / n, xy[i][1] + dy * k / n, 5]); }      // 5 = nửa bề rộng nét + vầng sáng
        pp.forEach((s0, i) => { const b = P(s0.lon, s0.lat, zt + (s0.big ? 26 : 12)), a = xy[i]; for (let k = 0; k <= 4; k++) obs.push([a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4, 2]); dots.push([b[0], b[1], s0.big ? 10 : 6]); if (s0.big && !names.has(s0.st.en)) names.set(s0.st.en, { s0, b, text: stn(s0.st), w: c.measureText(stn(s0.st)).width }); }); }
      const fixed = [[60, 60, 580, 250], [CW - 372, CH - 70 - (tr.length - 1) * 40 - 26, CW - 6, CH - 20]];      // bảng năm (trên trái), chú thích (dưới phải)
      const placed = [], H2 = 17, order = [...names.values()];
      const hits = (r, list, wt) => { let n = 0; for (const o of list) { const rad = o[2]; if (o[0] >= r[0] - rad && o[0] <= r[2] + rad && o[1] >= r[1] - rad && o[1] <= r[3] + rad) n++; } return n * wt; };
      const inter = (a, b) => a[0] < b[2] + 2 && a[2] > b[0] - 2 && a[1] < b[3] + 2 && a[3] > b[1] - 2;
      // ứng viên (anchor căn trái/phải/giữa, dịch x, dịch y); chi phí nhỏ cho thứ tự ưa thích
      const C = []; for (const far of [0, 1, 2, 3]) { const d = far * 16, f = far * 1.5; C.push(['l', 14 + d, -8, f], ['r', -14 - d, -8, .3 + f], ['l', 10 + d, -30 - d, .5 + f], ['r', -10 - d, -30 - d, .6 + f], ['c', 0, -32 - d, .8 + f], ['l', 10 + d, 28 + d, 1 + f], ['r', -10 - d, 28 + d, 1.1 + f], ['c', 0, 36 + d, 1.3 + f]); }      // xa dần: càng xa càng bị trừ điểm, và nhãn xa có đường nối mảnh về ga
      // ga khó (nhiều thứ xung quanh) đặt trước: xếp theo số vật cản trong bán kính 70 px, giảm dần
      order.forEach(o => { o.crowd = obs.filter(p => Math.hypot(p[0] - o.b[0], p[1] - o.b[1]) < 70).length; }); order.sort((a, b) => b.crowd - a.crowd);
      for (const o of order) { let best = null;
        for (const [al, ox, oy, pref] of C) { const x = o.b[0] + ox, yc = o.b[1] + oy, x0 = al === 'l' ? x : al === 'r' ? x - o.w : x - o.w / 2, r = [x0, yc - H2, x0 + o.w, yc + H2];
          let sc = pref + hits(r, obs, 3) + hits(r, dots, 25); for (const f of fixed) if (inter(r, f)) sc += 600; for (const pr of placed) if (inter(r, pr.r)) sc += 1500;
          if (r[0] < 12 || r[2] > CW - 12 || r[1] < 12 || r[3] > CH - 12) sc += 900; if (!best || sc < best.sc) best = { sc, al, ox, oy, r }; }
        best.hitLine = hits(best.r, obs, 1); best.hitDot = hits(best.r, dots, 1); best.name = o.text; placed.push(best);      // hitLine/hitDot/name chỉ để kiểm tra (S.dbg.labels)
         LBL.set(o.s0.st.en, { al: best.al, ox: best.ox, oy: best.oy }); }
      LBL._report = placed.map(b => b.name + ' dòng:' + b.hitLine + ' chấm:' + b.hitDot + ' ' + b.al + (b.ox | 0) + ',' + (b.oy | 0));
      c.restore();
    }
    placeLabels();
    let dim = 0, dimFrom = null, nf = 0, lg = null; const T0 = performance.now(); S.T0 = T0;
    const real = document.querySelector('#m-home .logo b');

    function frame() {
      if (!S || S.landed) return; const t = performance.now() - T0, rise = ease(t / RISE);
      setCam(Math.sin(t / 1000 * .55) * .085 * rise, .42 + .5 * rise, (.86 + .14 * rise) + Math.min(.06, t / 90000));
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); tf(c);
      const g = c.createRadialGradient(CW / 2, CH * .66, 80, CW / 2, CH * .66, 900); g.addColorStop(0, 'rgba(24,52,88,.45)'); g.addColorStop(1, 'rgba(5,8,12,0)'); c.fillStyle = g; c.fillRect(-CW, -CH, CW * 3, CH * 3);
      const ht = HT * rise, mapA = 1 - dim * .55, lineA = 1 - dim * .6;
      if (rise < 1 || nf % 4 === 0) drawMap(ht); nf++; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = mapA * rise; c.drawImage(mc, 0, 0); c.restore();
      const zt = ht + 3; c.lineCap = 'round'; c.lineJoin = 'round';
      for (const q of tr) { if (t < q.t0) continue; const { p, Dw } = stat(q, t), pp = q.r.pts, pts = []; let tip = null;
        for (let i = 0; i < pp.length; i++) { const a = P(pp[i].lon, pp[i].lat, zt); if (pp[i].D > Dw) { if (i > 0) { const b = pts[pts.length - 1], f = (Dw - pp[i - 1].D) / (pp[i].D - pp[i - 1].D); tip = [b[0] + (a[0] - b[0]) * f, b[1] + (a[1] - b[1]) * f]; pts.push(tip); } break; } pts.push(a); }
        c.beginPath(); pts.forEach((a, i) => i ? c.lineTo(a[0], a[1]) : c.moveTo(a[0], a[1])); c.strokeStyle = q.r.col; c.globalAlpha = lineA * .28; c.lineWidth = 17; c.stroke(); c.globalAlpha = lineA; c.lineWidth = 6.5; c.stroke();
        if (tip && p < 1) { c.fillStyle = '#fff'; c.beginPath(); c.arc(tip[0], tip[1], 8, 0, 7); c.fill(); } c.globalAlpha = 1; }
      c.font = 'bold 26px system-ui, "Yu Gothic", sans-serif'; c.textBaseline = 'middle'; const seen = new Set();
      for (const q of tr) { if (t < q.t0) continue; const { p, Dw } = stat(q, t);
        for (const s0 of q.r.pts) { if (s0.D > Dw) continue; const age = p >= 1 ? 1 : Math.min(1, (Dw - s0.D) / 45), a = P(s0.lon, s0.lat, zt), b = P(s0.lon, s0.lat, zt + (s0.big ? 26 : 12) * age);
          c.globalAlpha = lineA; c.strokeStyle = 'rgba(210,228,248,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(b[0], b[1], s0.big ? 8 : 4.2, 0, 7); c.fill();
          if (s0.big && dim < .1 && !seen.has(s0.st.en)) { seen.add(s0.st.en); const L = LBL.get(s0.st.en) || { al: 'l', ox: 14, oy: -8 }, tx = stn(s0.st); c.textAlign = L.al === 'l' ? 'left' : L.al === 'r' ? 'right' : 'center'; if (Math.abs(L.ox) > 34 || Math.abs(L.oy) > 42) { c.strokeStyle = `rgba(210,228,248,${.5 * age})`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(b[0] + L.ox, b[1] + L.oy + (L.al === 'c' ? (L.oy < 0 ? 14 : -14) : 0)); c.stroke(); }      // đường nối cho nhãn đặt xa ga
          c.lineJoin = 'round'; c.lineWidth = 6; c.strokeStyle = `rgba(5,9,15,${.85 * age})`; c.strokeText(tx, b[0] + L.ox, b[1] + L.oy); c.fillStyle = `rgba(228,240,252,${age})`; c.fillText(tx, b[0] + L.ox, b[1] + L.oy); c.textAlign = 'left'; } c.globalAlpha = 1; } }
      { const a = P(139.76667, 35.68111, zt), b = P(139.76667, 35.68111, zt + 26), pulse = (t / 900) % 1; c.globalAlpha = lineA * (1 - pulse) * .6; c.strokeStyle = '#ffd24a'; c.lineWidth = 3; c.beginPath(); c.ellipse(a[0], a[1], 10 + pulse * 52, (10 + pulse * 52) * (cT * .9), 0, 0, 7); c.stroke(); c.globalAlpha = lineA; c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(b[0], b[1], 10, 0, 7); c.fill(); c.globalAlpha = 1; }
      { let q = null; for (const x of tr) if (t >= x.t0) q = x; if (q && dim < 1) { const k = ease((t - q.t0) / 380), oy = (1 - k) * 22; c.globalAlpha = 1 - dim; c.fillStyle = 'rgba(8,14,22,.55)'; c.fillRect(60, 60, 520, 190);
          c.save(); c.beginPath(); c.rect(60, 60, 520, 190); c.clip(); c.globalAlpha = (1 - dim) * k; c.fillStyle = '#ffd24a'; c.font = '900 110px "Segoe UI Black", system-ui, sans-serif'; c.fillText(q.r.yr, 80, 146 + oy); c.fillStyle = q.r.col; c.fillRect(80, 214 + oy, 12, 28); c.fillStyle = '#e8f1fb'; c.font = 'bold 34px system-ui, "Yu Gothic", sans-serif'; c.fillText(q.nm, 104, 228 + oy); c.restore(); c.globalAlpha = 1; } }
      { const y0 = CH - 70 - (tr.length - 1) * 40; c.font = 'bold 26px system-ui, "Yu Gothic", sans-serif'; tr.forEach((q, i) => { if (t < q.t0) return; const y = y0 + i * 40; c.globalAlpha = (1 - dim) * Math.min(1, (t - q.t0) / 400); c.fillStyle = q.r.col; c.fillRect(CW - 360, y - 16, 22, 22); c.fillStyle = '#cfe0f2'; c.fillText(q.r.yr + '  ' + q.nm, CW - 328, y - 4); }); c.globalAlpha = 1; }      // chú thích: góc dưới phải (vùng biển trống, không che bản đồ); mỗi tuyến một ô cố định nên không nhảy chỗ
      if (t > tEnd + 300 && dimFrom === null) dimFrom = t; if (dimFrom !== null) dim = ease((t - dimFrom) / 900);
      S.raf = requestAnimationFrame(frame);
    }
    // logo: bản sao nội dung logo thật của menu (cùng chữ theo ngôn ngữ, cùng vệt gió), hiện dần ở giữa màn hình
    function showLogo() { if (lg || !real) return; lg = document.createElement('div'); lg.className = 'ilg'; const w = Math.min(CW * U * .5, vw * .9); lg.innerHTML = real.innerHTML; lg.style.width = w + 'px'; lg.style.height = (w / 4.13) + 'px'; lg.style.left = (vw / 2 - w / 2) + 'px'; lg.style.top = (vh / 2 - w / 8.26) + 'px'; lg._w = w; lg.style.opacity = 0; el.appendChild(lg); lg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 2200, easing: 'ease-in', fill: 'forwards' }); }
    // hạ cánh: morph logo về chỗ logo thật, lớp phủ mờ đi để lộ nền menu; nút/ghi công/làn tàu trượt vào bằng Web Animations (không để lại kiểu nội tuyến)
    function land(fast) {
      if (!S || S.landed) return; S.landed = true; cancelAnimationFrame(S.raf); S.timers.forEach(clearTimeout); removeEventListener('keydown', S.onKey, true); el.style.pointerEvents = 'none';
      const dur = fast ? 450 : 1100, base = fast ? 80 : 450; if (!lg) showLogo(); lg.getAnimations().forEach(a => a.finish());
      const tr0 = real ? real.getBoundingClientRect() : { left: vw / 2 - 150, top: vh / 2 - 40, width: 300 }, tw = tr0.width || 300, th = tr0.height || tw / 4.13;
      const dx = tr0.left + tw / 2 - (vw / 2), dy = tr0.top + th / 2 - (vh / 2), s = tw / lg._w, fin = () => { document.body.classList.remove('introOn'); S && S.el.remove(); if (S) S.st.remove(); S = null; };
      const morph = lg.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: dur, easing: 'cubic-bezier(.65,0,.2,1)', fill: 'forwards' });
      [$('.ibg'), cv].map(e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * .8, delay: dur * .1, easing: 'ease-in', fill: 'forwards' }));
      const enter = (e, from, o) => { if (e) e.animate([Object.assign({ opacity: 0 }, from), { opacity: 1, transform: 'none' }], Object.assign({ duration: fast ? 260 : 520, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }, o)); };
      document.querySelectorAll('#m-home .cen button').forEach((b, i) => enter(b, { transform: 'translateX(-52px)' }, { delay: base + i * (fast ? 40 : 90) }));      // 4 nút
      enter(document.querySelector('#m-home .wm > p'), { transform: 'translateX(-52px)' }, { delay: base + 4 * (fast ? 40 : 90) });      // ghi công tài nguyên
      enter(document.querySelector('#m-home .logo .jr'), { transform: 'translateX(60vw)' }, { delay: base + (fast ? 40 : 120), duration: fast ? 420 : 1300 });      // làn tàu ngang
      morph.onfinish = fin; morph.oncancel = fin;
    }
    S.onKey = e => { e.preventDefault(); e.stopPropagation(); land(true); };
    addEventListener('keydown', S.onKey, true); el.addEventListener('pointerdown', () => land(true));
    S.timers.push(setTimeout(showLogo, tLogo), setTimeout(() => land(false), tLand));
    S.raf = requestAnimationFrame(frame); S.dbg = { nRings: D.nRings, labels: LBL._report };
  }

  // nút "Xem lại intro" ở menu chính (cạnh Ghi công tài nguyên): chỉ chạy khi đang ở màn hình chính và không có intro nào đang chạy
  function replay() { const h = document.getElementById('m-home'); if (S || !h || !h.classList.contains('on')) return; prepare(true); go(); }
  root.Intro = { prepare, go, abort, replay, _S: () => S };
  prepare();
  { const b = typeof document !== 'undefined' && document.getElementById('mIntro'); if (b) b.addEventListener('click', replay); }
})(typeof window !== 'undefined' ? window : globalThis);
