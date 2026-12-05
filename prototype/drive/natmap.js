// Bản đồ toàn quốc (phím D hoặc nút trên bản đồ nhỏ): nền 47 tỉnh (japanmap.js), 10 tuyến Shinkansen theo màu Wikipedia, ga theo toạ độ thật,
// mọi đoàn tàu chạy theo lịch thật (cùng danh mục tàu với giao diện lái: LINES[...].trains) và tàu của người chơi (vị trí thật từ mô phỏng).
// Đường giữa hai ga vẽ thẳng theo toạ độ ga [I] (không phải hình học đường ray thật). Chưa có thời tiết/thiên tai (giai đoạn 3).
(function (root) {
  // màu: Wikipedia, Module:Adjacent stations/JR_* (tra 28/10/2026) [N]; Nishi-Kyushu không có màu riêng nên lấy màu hệ thống JR Kyushu [I]
  const SEGJA = { tohoku: '東北', hokkaido: '北海道', joetsu: '上越', hokuriku: '北陸', yamagata: '山形', akita: '秋田', tokaido: '東海道', sanyo: '山陽', kyushu: '九州', nishikyushu: '西九州' };      // tên đoạn tuyến ở chú giải khi dùng tiếng Nhật
  const SEGS = [
    { key: 'tohoku', name: 'Tohoku', line: 'toh', a: 0, b: 22, col: '#41934c' }, { key: 'hokkaido', name: 'Hokkaido', line: 'toh', a: 22, b: 25, col: '#9ACD32' },
    { key: 'joetsu', name: 'Joetsu', line: 'jts', a: 2, b: 11, col: '#f58d79' }, { key: 'hokuriku', name: 'Hokuriku', line: 'hok', a: 5, b: 23, col: '#800080' },
    { key: 'yamagata', name: 'Yamagata', line: 'yam', a: 8, b: 999, col: '#f36221' }, { key: 'akita', name: 'Akita', line: 'aki', a: 17, b: 999, col: '#ED4399' },
    { key: 'tokaido', name: 'Tokaido', line: 'tsk', a: 0, b: 16, col: '#1153af' }, { key: 'sanyo', name: "San'yo", line: 'tsk', a: 16, b: 34, col: '#24197c' },
    { key: 'kyushu', name: 'Kyushu', line: 'tsk', a: 34, b: 45, col: '#FF69B4' }, { key: 'nishikyushu', name: 'Nishi-Kyushu', line: 'nks', a: 0, b: 4, col: '#E50012' }];
  const SHARED = { jts: [[0, 2, 'tohoku']], hok: [[0, 2, 'tohoku'], [2, 5, 'joetsu']], yam: [[0, 8, 'tohoku']], aki: [[0, 17, 'tohoku']] };      // đoạn đi chung: lấy màu tuyến cha
  const MEDIUM = ['Omiya', 'Takasaki', 'Fukushima', 'Morioka', 'Shin-Osaka', 'Hakata', 'Shin-Aomori'];
  const KX = Math.cos(36.5 * Math.PI / 180), BYKEY = {}; for (const s of SEGS) BYKEY[s.key] = s;
  const V = { cx: 138.5, cy: 37.4, s: 44, light: false, sel: null, drag: null, rect: [0, 0, 1, 1], ready: false };
  let ST = null, CAT = null;
  const NC = () => root.NatCat;

  function build() {
    const LN = root.LINES; if (!LN || !NC()) return false;
    ST = {}; CAT = NC().build(LN);
    for (const sg of SEGS) { const L = LN[sg.line]; if (!L) continue; for (let i = sg.a; i <= sg.b && i < L.stations.length; i++) { const s = L.stations[i]; if (!ST[s.jp]) ST[s.jp] = { en: s.en, jp: s.jp, lat: s.lat, lon: s.lon, col: sg.col, big: s.en === 'Tokyo', mid: MEDIUM.includes(s.en) }; } }
    return true;
  }
  const colAt = (line, i) => { for (const [a, b, k] of SHARED[line] || []) if (i >= a && i < b) return BYKEY[k].col; for (const sg of SEGS) if (sg.line === line && i >= sg.a && i <= sg.b) return sg.col; return '#9fb3c8'; };
  const wx = lon => lon * KX, P = (lon, lat, r) => [r[0] + r[2] / 2 + (wx(lon) - wx(V.cx)) * V.s, r[1] + r[3] / 2 + (V.cy - lat) * V.s];
  const hhmm = t => { t = Math.round(t); const h = Math.floor(t / 3600) % 24, m = Math.floor(t % 3600 / 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; };
  const atKm = (L, km) => NC().atKm(L, km);
  // độ trễ hiển thị: độ trễ thật tăng theo bậc 0,4 s nên vị trí theo lịch giật lùi từng đoạn; ở đây độ trễ chỉ được tăng tối đa 0,9 s mỗi giây (tàu không bao giờ lùi), giảm thì theo ngay
  const DSH = new Map();
  // đang bị giữ (động đất, thời tiết): độ trễ hiển thị tăng đúng 1 s/s nên tàu đứng yên hẳn (0,9 sẽ để nó trườn 10% tốc độ)
  function shownDelay(key, now, dl, held) { let e = DSH.get(key); if (!e || now < e.t || now - e.t > 30) e = { v: dl, t: now }; else e = { v: dl > e.v ? Math.min(dl, e.v + (now - e.t) * (held ? 1 : 0.9)) : dl, t: now }; DSH.set(key, e); return e.v; }
  // thời tiết của bản đồ tàu ta áp lên đoạn đường của tàu này: các ô mưa của kế hoạch chuyến (hazPlan) đổi thành vùng chạy chậm 70 km/h trên tuyến này (gạt mưa, hiệu ứng mưa như tàu ta)
  function syncWeather(W, Wh) {
    if (W._wxT !== undefined && W.t - W._wxT < 5 && W.t >= W._wxT) return; W._wxT = W.t; W.weatherKind = Wh.weatherKind || W.weatherKind;
    const H = Wh.haz, LN = root.LINES, L = LN[W.lineId], M = W.player.M; if (!H || !L) return;
    const done = W._wxDone || (W._wxDone = new Set()), off = Wh.trip.t0 - W.trip.t0, Sim = root.Sim;
    H.cells.forEach((cl, i) => {
      if (done.has(i) || cl.kind !== 'rain' || cl.stop || cl.t0 < -1e8 || cl.t1 > 1e8) return; const tA = cl.t0 + off, tB = cl.t1 + off; if (tB < W.t || tA > W.t + 1800) return; done.add(i);
      let lo = null, hi = null; for (let s = M[0].s; s <= M[M.length - 1].s; s += 2000) { const km = Sim.kmOfS(s, W.dir, W.line.kmEnd), a = atKm(L, Math.max(L.stations[0].km, Math.min(L.stations[L.stations.length - 1].km, km))); if (NC().hav(a.lat, a.lon, cl.lat, cl.lon) < cl.r) { if (lo === null) lo = s; hi = s; } }
      if (lo !== null) W.zones.push({ s0: lo - 1000, s1: hi + 1000, v: 70 / 3.6, tA: Math.max(tA, W.t), tB, kind: 'rain', label: _t('mưa ≥ 50 mm/h') }); });
  }
  // tàu đang được ta ngồi buồng lái (Sim.spawnAt; W.fgn = { c }, W.home = thế giới của tàu ta): chạy thật bằng mô phỏng, cùng luật ATC như tàu của ta (giới hạn tuyến, vùng mưa, ghi rẽ, tàu phía trước ở vị trí thật qua bản đồ của tàu ta — NatCat.updateObstacle);
  // bản sao trong danh mục bị kéo khớp tàu thật (NatCat.alignFgn). Ở đây chỉ còn việc đồng bộ thời tiết và dừng tàu khi bản đồ của tàu ta đang giữ nó (động đất, mưa gió lớn)
  function follow(W) {
    const F = W.fgn, T = W.player, Wh = W.home && W.home.W; if (!F || !T || !Wh || T.finished || !NC()) return;
    NC().step(Wh); syncWeather(W, Wh);
    const d = NC().delayOf(Wh, F.c.key); if (d && d.hold > 0) { T.mapCap = 0; T.mapWhy = d.why === 'eqk' || d.why === 'rain' || d.why === 'wind' || d.why === 'snow' ? d.why : 'stop'; } else { T.mapCap = undefined; T.mapWhy = undefined; }
  }
  // lý do giữ/làm chậm đoàn (d.why) → chữ hiện trên tooltip
  const whyTxt = w => ({ eqk: _t('động đất'), rain: _t('mưa'), snow: _t('tuyết'), wind: _t('gió'), hold: _t('lệnh điều độ'), addstop: _t('dừng thêm theo lệnh điều độ'), sick: _t('hành khách bệnh'), doorfault: _t('cửa lỗi'), overtake: _t('nhường tàu vượt'), planned: _t('điều chỉnh lịch'), fault: _t('hỏng thiết bị'), xingcar: _t('xe kẹt ở đường ngang'), wire: _t('đứt dây điện'), fire: _t('cháy/khói trên tàu'), single: _t('đường đơn'), slow: _t('chạy chậm theo lệnh'), workers: _t('nhân viên làm việc') })[w] || _t('thời tiết');
  function gather(W, T) {
    const LN = root.LINES, now = W.trip.t0 + W.t, out = [], me = W.trip.rec;
    for (const c of CAT) { if (c.rec === me || (W.mission && me && c.rec.v === me.v) || (c.line === W.lineId && me && c.rec.t === me.t && c.rec.n === me.n && c.rec.d === me.d)) continue;
      const d = NC().delayOf(W, c.key), s = NC().stateOf(LN, c, now - shownDelay(c.key, now, d ? d.delay : 0, !!(d && d.hold > 0)), d && d.skip); if (!s) continue;
      if (root.Sim.dupHidden(c.rec, s.km)) continue;      // Komachi/Tsubasa đang đi chung với Tohoku: chỉ vẽ một đoàn (chuyến Tohoku mang tên cả hai)
      { const cm = me && root.Sim.coupleOf(me); if (cm && cm.partner === c.rec && T && T.veh && T.veh.parts && root.Sim.onShared(cm, s.km)) continue; }      // đối tác của tàu mình đang ghép chung: đã gộp vào tam giác của ta
      const held = !!(d && d.hold > 0); if (held) { s.moving = false; s.kmh = 0; } else if (d && d.rate > 0.02 && s.kmh) s.kmh *= (1 - d.rate);      // tốc độ thực: giảm dần khi bị chậm/chặn giãn cách
      const Ld = W.lead, lr = W.leadRef; let s0km = null;
      if (Ld && lr && Ld.phase !== 'end' && c.rec.t === lr.t && c.rec.n === lr.n && c.rec.d === lr.d && LN[W.lineId]) {      // tàu đi trước của ta: vẽ đúng vị trí thật trong mô phỏng thay vì theo lịch, để không bị ta vượt mặt
        const L2 = LN[W.lineId], km2 = root.Sim.kmOfS(Ld.x, W.dir, W.line.kmEnd), a2 = atKm(L2, Math.max(L2.stations[0].km, Math.min(L2.stations[L2.stations.length - 1].km, km2))), sg2 = W.dir === 'down' ? 1 : -1; s0km = s.km;
        s.lon = a2.lon; s.lat = a2.lat; s.idx = a2.idx; s.dx = a2.dx * sg2; s.dy = a2.dy * sg2; s.moving = Ld.v > 0.5; s.kmh = Ld.v * 3.6; s.km = km2; s.dwell = Ld.phase === 'dwell' ? 'stop' : undefined; if (!s.dwell && s.k === undefined) s.k = 0; }
      let isFgn = false;      // tàu ta đang ngồi buồng lái (thế giới riêng W.fgnW): vẽ ở vị trí thật của nó, không phải vị trí bản sao
      { const Wf = W.fgnW; if (Wf && Wf.player && c.rec === Wf.trip.rec && LN[Wf.lineId]) { const Tf = Wf.player, L2 = LN[Wf.lineId], km2 = root.Sim.kmOfS(root.Sim.mapX(Tf), Wf.dir, Wf.line.kmEnd), a2 = atKm(L2, Math.max(L2.stations[0].km, Math.min(L2.stations[L2.stations.length - 1].km, km2))), sg2 = Wf.dir === 'down' ? 1 : -1, mi = Tf.M[Math.min(Tf.k, Tf.M.length - 1)], si = c.stops.findIndex(e => mi && e.i === mi.i);
          s.lon = a2.lon; s.lat = a2.lat; s.idx = a2.idx; s.dx = a2.dx * sg2; s.dy = a2.dy * sg2; s.moving = Tf.v > 0.5; s.kmh = Tf.v * 3.6; s.km = km2; s0km = null; if (si >= 0) s.k = si; s.dwell = Tf.phase === 'dwell' ? 'stop' : undefined; if (!s.dwell && s.k === undefined) s.k = 0; isFgn = true; } }
      out.push({ c, s, s0km, d, held: held && !isFgn, fgn: isFgn, col: colAt(c.line, s.idx), label: root.Sim.labelAt(c.rec, s.km) }); }
    const L = LN[W.lineId]; if (L && T) { const km = root.Sim.kmOfS(root.Sim.mapX(T), W.dir, W.line.kmEnd), a = atKm(L, Math.max(L.stations[0].km, Math.min(L.stations[L.stations.length - 1].km, km))), sg = W.dir === 'down' ? 1 : -1;
      out.push({ me: true, s: { lon: a.lon, lat: a.lat, idx: a.idx, dx: a.dx * sg, dy: a.dy * sg, moving: T.v > 0.5, kmh: T.v * 3.6, km }, col: colAt(W.lineId, a.idx), label: (T ? root.Sim.hudLabel(W, T) : W.trip.label) || _t('Tàu của bạn'), line: W.lineId, brand: W.trip && W.trip.rec ? W.trip.rec.t : null }); }
    return out;
  }
  function stationRows(en, W, T) {
    const now = W.trip.t0 + W.t, rows = [], me = W.trip.rec, fmtKm = v => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' km';
    for (const c of CAT) { if (c.rec === me || (W.mission && me && c.rec.v === me.v)) continue;      // lái tàu kiểm tra: đoàn cùng loại là chính ta, không hiện lần nữa
      const L = root.LINES[c.line], j = L.stations.findIndex(s => s.jp === en); if (j < 0) continue; const km = L.stations[j].km, S = c.stops; let ev = null; if (root.Sim.dupHidden(c.rec, km) || (me && root.Sim.ownPair(me, c.rec, km))) continue;
      for (let k = 0; k < S.length && !ev; k++) {
        if (S[k].i === j) ev = { stop: true, arr: c.ta(S[k]), dep: c.td(S[k]), first: k === 0, last: k === S.length - 1 };
        else if (k < S.length - 1) { const k0 = L.stations[S[k].i].km, k1 = L.stations[S[k + 1].i].km; if (km > Math.min(k0, k1) && km < Math.max(k0, k1)) { const f = (km - k0) / (k1 - k0), t = c.td(S[k]) + (c.ta(S[k + 1]) - c.td(S[k])) * f; ev = { stop: false, arr: t, dep: t }; } }
      }
      if (!ev || now < ev.arr - 1800 || now > ev.dep + 300) continue;
      const dly = NC().delayOf(W, c.key); if (dly) { ev.arr += dly.delay; ev.dep += dly.delay; } if (!ev || now < ev.arr - 1800 || now > ev.dep + 300) continue;
      const stt = (dly && dly.hold > 0 ? _t('[DỪNG do ') + (dly.why === 'eqk' ? _t('động đất') : _t('thời tiết')) + '] ' : dly && dly.delay > 90 ? _t('[trễ {0} ph] ', Math.round(dly.delay / 60)) : '') + (!ev.stop ? _t('thông qua ') + hhmm(ev.arr) : now < ev.arr ? (ev.first ? _t('chờ xuất phát ') + hhmm(ev.dep) : _t('sắp tới, ETA ') + hhmm(ev.arr)) : now <= ev.dep ? (ev.last ? _t('vừa đến, đang đỗ') : _t('đang đỗ, đi ') + hhmm(ev.dep)) : _t('vừa rời ') + hhmm(ev.dep));
      const sNow = NC().stateOf(root.LINES, c, now - (dly ? dly.delay : 0)), dist = sNow ? Math.abs(sNow.km - km) : null;      // khoảng cách thật từ tàu tới ga (km đường), cả hai chiều
      rows.push([ev.arr, root.Sim.labelAt(c.rec, km) + ' (' + (c.rec.d === 'down' ? _t('xuống') : _t('lên')) + ') · ' + stt + (dist == null ? '' : dist < 0.05 ? _t(' · tại ga') : _t(' · cách ') + fmtKm(dist)), colAt(c.line, j)]);
    }
    { const L = root.LINES[W.lineId], j = L && T ? L.stations.findIndex(s => s.jp === en) : -1; if (j >= 0) { const kmP = root.Sim.kmOfS(root.Sim.mapX(T), W.dir, W.line.kmEnd), dist = Math.abs(kmP - L.stations[j].km); if (dist < 60) rows.push([now - 1e6, _t('TÀU CỦA BẠN · ') + (dist < 0.05 ? _t('tại ga') : _t('cách ') + fmtKm(dist)), '#ffffff']); } }
    rows.sort((x, y) => x[0] - y[0]); return rows;
  }

  function draw(ctx, x, y, w, h, W, T, o) {
    if (!ST && !build()) { ctx.fillStyle = '#0b0f14'; ctx.fillRect(x, y, w, h); return; }
    const r = V.rect = [x, y, w, h], dk = !V.light, txt0 = o.txt, btn0 = o.button, mini = !!o.mini, U = mini ? 1 : 1.35;      // U: hệ số phóng chữ và phần tử (bản đồ lớn dễ đọc hơn; ô nhỏ giữ nguyên)
    const txt = U === 1 ? txt0 : (t, tx, ty, col, f, al) => txt0(t, tx, ty, col, f ? f.replace(/(\d+)px/, (m, n) => Math.round(n * U) + 'px') : f, al), btn = (bx0, by0, bw0, bh0, lab, fn, on, col, fs, icon) => btn0(bx0, by0, Math.round(bw0 * U), Math.round(bh0 * U), lab, fn, on, col, Math.round((fs || 12) * U), icon, true);
    NC().step(W); const H = W.haz || { cells: [], quakes: [] }, wt = W.t, kmPx = V.s / 111;
    if (!V.fit) { V.fit = true; V.s = h / 15.5; V.cx = 137.6; V.cy = 38.0; }
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    // nền đất liền (≈ 8.700 điểm, chiếm ~85% thời gian vẽ bản đồ): chỉ vẽ lại khi bản đồ dời/phóng/đổi nền; còn lại dán từ canvas đệm
    const land = (c, rr) => {
    c.fillStyle = dk ? '#0d1a28' : '#cfe3f3'; c.fillRect(rr[0], rr[1], rr[2], rr[3]);
    const M = root.JPMAP; if (M) {
      c.beginPath(); for (const p of M) for (const ring of p.r) { for (let i = 0; i < ring.length; i += 2) { const q = P(ring[i] / 1000, ring[i + 1] / 1000, rr); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); }
      c.fillStyle = dk ? '#1c2b3b' : '#f3f0e6'; c.fill('evenodd'); c.strokeStyle = dk ? '#2c3f54' : '#c9c4b4'; c.lineWidth = 0.8; c.stroke();
    }
    const NT = root.JPMAP_NT; if (NT) {      // Lãnh thổ phương Bắc (Nhật coi là của mình, Nga quản lý): tô nhạt hơn, viền nét đứt
      c.beginPath(); for (const p of NT) { const ring = p.r; for (let i = 0; i < ring.length; i += 2) { const q = P(ring[i] / 1000, ring[i + 1] / 1000, rr); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); }
      c.fillStyle = dk ? 'rgba(28,43,59,.55)' : 'rgba(243,240,230,.6)'; c.fill(); c.save(); c.setLineDash([3, 2]); c.strokeStyle = dk ? '#4d647c' : '#a59f8c'; c.lineWidth = 0.9; c.stroke(); c.restore();
    }
    };
    const SC = typeof QS === 'number' ? QS : 1, lk = [x, y, w, h, V.cx.toFixed(5), V.cy.toFixed(5), V.s.toFixed(3), dk ? 1 : 0, SC].join('|'), LCs = V._land || (V._land = {}), LC = LCs[mini ? 1 : 0] || (LCs[mini ? 1 : 0] = {});
    if (typeof document !== 'undefined' && document.createElement && document.createElement.call) {
      if (LC.key !== lk) { if (!LC.cv) LC.cv = document.createElement('canvas'); const pw = Math.max(1, Math.round(w * SC)), ph = Math.max(1, Math.round(h * SC)); if (LC.cv.width !== pw || LC.cv.height !== ph) { LC.cv.width = pw; LC.cv.height = ph; } const g = LC.cv.getContext('2d'); g.setTransform(SC, 0, 0, SC, 0, 0); g.clearRect(0, 0, w, h); land(g, [0, 0, w, h]); LC.key = lk; }
      ctx.drawImage(LC.cv, x, y, w, h);
    } else land(ctx, r);
    for (const cl of H.cells) { if (wt < cl.t0 || wt > cl.t1) continue; const q = P(cl.lon, cl.lat, r), rad = cl.r * kmPx; if (q[0] + rad < x || q[0] - rad > x + w || q[1] + rad < y || q[1] - rad > y + h) continue;
      const col = cl.kind === 'rain' ? '59,130,246' : cl.kind === 'snow' ? '226,238,255' : '170,180,190'; ctx.fillStyle = 'rgba(' + col + ',.2)'; ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(' + col + ',.6)'; ctx.lineWidth = 1; ctx.setLineDash(cl.kind === 'wind' ? [5, 4] : []); ctx.stroke(); ctx.setLineDash([]); txt(cl.kind === 'rain' ? _t('mưa lớn') : cl.kind === 'snow' ? _t('tuyết') : _t('gió mạnh'), q[0], q[1] + 4, dk ? 'rgba(220,235,255,.9)' : 'rgba(20,40,80,.9)', '11px system-ui', 'center'); }
    const z = Math.min(1.8, Math.max(0.8, Math.sqrt(V.s / 44)));
    for (const sg of SEGS) { const L = root.LINES[sg.line]; if (!L) continue; ctx.beginPath(); for (let i = sg.a; i <= sg.b && i < L.stations.length; i++) { if (i > sg.a && root.Layout && L.meta && L.meta.refugeInfo) for (const w of L.meta.refugeInfo) if (w.km > L.stations[i - 1].km && w.km < L.stations[i].km) { const qw = P(w.lon, w.lat, r); ctx.lineTo(qw[0], qw[1]); } const q = P(L.stations[i].lon, L.stations[i].lat, r); i === sg.a ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); }
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = dk ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.4)'; ctx.lineWidth = 5.4 * z * (U > 1 ? 1.2 : 1); ctx.stroke(); ctx.strokeStyle = sg.col; ctx.lineWidth = 3.2 * z * (U > 1 ? 1.2 : 1); ctx.stroke(); }
    // ga: Tokyo to (pha màu cả 10 tuyến), ga rẽ nhánh/đổi tuyến vừa, còn lại nhỏ
    const names = Object.keys(ST), lab = V.s > 120;
    for (const en of names) { const s = ST[en], q = P(s.lon, s.lat, r); if (q[0] < x - 20 || q[0] > x + w + 20 || q[1] < y - 20 || q[1] > y + h + 20) continue;
      const rad = (s.big ? 8 : s.mid ? 5.2 : 3.2) * z * (U > 1 ? 1.3 : 1);
      if (s.big) { const n = SEGS.length; for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.arc(q[0], q[1], rad, k / n * 6.2832 - 1.5708, (k + 1) / n * 6.2832 - 1.5708); ctx.closePath(); ctx.fillStyle = SEGS[k].col; ctx.fill(); } ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 7); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 7); ctx.fillStyle = s.col; ctx.fill(); ctx.strokeStyle = dk ? '#fff' : '#223'; ctx.lineWidth = 1.2; ctx.stroke(); }
      if (V.sel && V.sel.jp === s.jp) { ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.arc(q[0], q[1], rad + 4, 0, 7); ctx.stroke(); }
      if (s.big || s.mid || lab || (V.sel && V.sel.jp === s.jp)) {
        const col = dk ? '#e8eef5' : '#1b2633', kana = I18N.lang === 'ja' && root.STATION_KANA && root.STATION_KANA[s.jp];
        if (kana) txt(kana, q[0] + rad + 4, q[1] + 3 - (s.big ? 13 : 11) * U, col, '7px system-ui');      // furigana phía trên chữ kanji
        txt(_s(s), q[0] + rad + 4, q[1] + 4, col, (s.big ? 'bold 13px' : '11px') + ' system-ui'); } }
    // điểm cứu hộ (定点) trong hầm Seikan (cực bắc Honshu: mũi Tappi, cực nam Hokkaido: mũi Yoshioka): hình thoi xanh, nhãn khi phóng to
    { const seen = new Set(); for (const sg of SEGS) { const L = root.LINES[sg.line]; if (!L || !L.meta || !L.meta.refugeInfo || seen.has(sg.line)) continue; seen.add(sg.line);
      for (const rf of L.meta.refugeInfo) { const q = P(rf.lon, rf.lat, r); if (q[0] < x - 20 || q[0] > x + w + 20 || q[1] < y - 20 || q[1] > y + h + 20) continue; const rad = 3.6 * z * (U > 1 ? 1.3 : 1);
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#4cd68a'; ctx.strokeStyle = dk ? '#fff' : '#223'; ctx.lineWidth = 1.2; ctx.fillRect(-rad, -rad, rad * 2, rad * 2); ctx.strokeRect(-rad, -rad, rad * 2, rad * 2); ctx.restore();
        if (lab) { const nm = root.Layout.refugeName(rf), cl = dk ? '#9ff0c0' : '#145a35'; if (nm.kana) txt(nm.kana, q[0] + rad + 6, q[1] - 7 * U, cl, '7px system-ui'); txt(nm.name, q[0] + rad + 6, q[1] + 4, cl, '11px system-ui'); } } } }
    // tàu: tam giác chỉ hướng
    const tr = gather(W, T), hits = []; V.trains = hits; V.all = tr;      // V.all: mọi đoàn đang có trên bản đồ (kể cả ngoài khung nhìn) cho ô tìm tàu
    for (const t of tr) { const q = P(t.s.lon, t.s.lat, r); if (q[0] < x - 20 || q[0] > x + w + 20 || q[1] < y - 20 || q[1] > y + h + 20) continue; const ang = Math.atan2(t.s.dy, t.s.dx), sz = (t.me ? 8.5 : 5.2) * z * (U > 1 ? 1.3 : 1);
      if (t.held) { ctx.strokeStyle = 'rgba(255,80,60,.9)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(q[0], q[1], 9 * z, 0, 7); ctx.stroke(); }
      const shk = t.d && wt - (t.d.shake - W.trip.t0 * 0 ) < 6 && t.d.shake > -1e8 && wt >= t.d.shake ? (Math.random() - 0.5) * 4 : 0; q[0] += shk; q[1] += shk;
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.8, sz * 0.7); ctx.lineTo(-sz * 0.8, -sz * 0.7); ctx.closePath(); ctx.fillStyle = t.s.dwell || !t.s.moving && !t.me ? (dk ? '#8896a6' : '#6b7886') : t.col; ctx.fill(); ctx.strokeStyle = t.me ? '#fff' : dk ? 'rgba(255,255,255,.85)' : 'rgba(20,30,40,.85)'; ctx.lineWidth = t.me ? 2.2 : 1; ctx.stroke(); ctx.restore();
      if (t.me || t.fgn) { const k = 1 + 0.25 * Math.sin(performance.now() / 300); ctx.strokeStyle = t.fgn ? 'rgba(74,163,255,.95)' : 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(q[0], q[1], 15 * z * k, 0, 7); ctx.stroke(); }
      hits.push({ x: q[0], y: q[1], t }); }
    for (const qk of H.quakes) { const age = wt - qk.t; if (age < 0 || age > 420) continue; const q = P(qk.lon, qk.lat, r), fade = Math.max(0, Math.min(1, (420 - age) / 120)), rp = NC().VP * age * kmPx, rs = NC().VS * age * kmPx;
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,210,74,' + 0.85 * fade + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], rp, 0, 7); ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(255,70,50,' + 0.9 * fade + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], rs, 0, 7); ctx.stroke();
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(q[0] - 7, q[1] - 7); ctx.lineTo(q[0] + 7, q[1] + 7); ctx.moveTo(q[0] + 7, q[1] - 7); ctx.lineTo(q[0] - 7, q[1] + 7); ctx.stroke();
      txt(_t('ĐỘNG ĐẤT M') + qk.mag.toFixed(1) + _t(' · sâu ') + Math.round(qk.depth) + ' km · shindo ~' + Math.max(1, Math.round(NC().shindoAt(qk, 0))), q[0] + 12, q[1] - 10, dk ? '#ff8a7a' : '#a01808', 'bold 12px system-ui');
      txt(_t('sóng P (vàng, đi trước) · sóng S (đỏ, theo sau)'), q[0] + 12, q[1] + 6, dk ? '#e8d27a' : '#665500', '10px system-ui'); }
    if (!mini) {
    // chú giải và nút
    const bwU = Math.round(120 * U), bx = x + w - 390 - bwU, lx = x + 14, rowH = Math.round(17 * U); let ly = y + h - 14 - SEGS.length * rowH; ctx.fillStyle = dk ? 'rgba(8,12,18,.78)' : 'rgba(255,255,255,.82)'; ctx.fillRect(lx - 8, ly - 20 * U, Math.round(150 * U), SEGS.length * rowH + 26 * U);
    if (o.pick) { const sw = 150, sh = 28, gy = Math.round(6 * U), y2 = ly - Math.round(20 * U) - Math.round(sh * U) - gy, y1 = y2 - Math.round(sh * U) - gy;      // hai ô chọn có tìm kiếm (ga, tàu) rộng bằng ô chú giải, nằm ngay trên nó
      btn(lx - 8, y1, sw, sh, _t('Tìm ga…'), () => o.pick('station', { x: lx - 8, y: y1, w: Math.round(sw * U), h: Math.round(sh * U) }), true, '#2a6fd6', 12, 'search');
      btn(lx - 8, y2, sw, sh, _t('Tìm tàu…'), () => o.pick('train', { x: lx - 8, y: y2, w: Math.round(sw * U), h: Math.round(sh * U) }), true, '#2a6fd6', 12, 'search'); }
    txt(_t('Tuyến'), lx, ly - 4, dk ? '#8aa0b5' : '#445', 'bold 11px system-ui'); for (const sg of SEGS) { ctx.fillStyle = sg.col; ctx.fillRect(lx, ly + 6 * U, 22 * U, 5 * U); txt(I18N.lang === 'ja' && SEGJA[sg.key] || sg.name, lx + 30 * U, ly + 12 * U, dk ? '#e8eef5' : '#1b2633', '11px system-ui'); ly += rowH; }
    // ba nút vuông ở góc trên phải: định vị tàu của tôi · nền sáng/tối · đóng (D); biểu tượng vẽ bằng nét
    const sq = 32, ss = Math.round(sq * U), ex = x + w - ss - 10, ey = y + 10, ic = (px, py, col, fn) => {
      ctx.save(); ctx.translate(px + ss / 2, py + ss / 2); ctx.scale(U, U); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round'; fn(0, 0); ctx.restore(); };
    btn(ex, ey, sq, sq, '', () => { o.close(); }, true, '#7a2d2d', 13);
    ic(ex, ey, '#fff', (cx, cy) => { ctx.beginPath(); ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7); ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7); ctx.stroke(); });
    const lx2 = ex - ss - 8; btn(lx2, ey, sq, sq, '', () => { V.light = !V.light; o.save && o.save(V.light); }, false, null, 13);
    ic(lx2, ey, '#dbe6f2', (cx, cy) => { ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, 9, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); ctx.fill(); });
    const px2 = lx2 - ss - 8; btn(px2, ey, sq, sq, '', () => { const me = tr.find(t => t.me); if (me) { V.cx = me.s.lon; V.cy = me.s.lat; V.s = Math.max(V.s, 160); } }, true, '#2a8f5a', 13);
    ic(px2, ey, '#fff', (cx, cy) => { ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.stroke(); ctx.beginPath(); for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { ctx.moveTo(cx + dx * 9, cy + dy * 9); ctx.lineTo(cx + dx * 13, cy + dy * 13); } ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, 2, 0, 7); ctx.fill(); });
    txt(_t('BẢN ĐỒ TOÀN QUỐC · ') + hhmm(W.trip.t0 + W.t) + _t(' · con lăn: zoom · kéo: di chuyển · bấm ga/tàu: chi tiết'), x + 14, y + 22, dk ? '#cfe0f0' : '#1b2633', 'bold 13px system-ui');
    // thẻ chi tiết
    if (V.sel && V.sel.dev) {      // thẻ xác nhận dịch chuyển (chế độ nhà phát triển): tàu ma sẽ xuất hiện ở điểm này, tốc độ 0
      const S0 = V.sel, cd = S0.cands[S0.ci % S0.cands.length], Lx = root.LINES[cd.line], fz = n => Math.round(n * U), mw = (str, f) => { ctx.font = f; return ctx.measureText(str).width; };
      const nearI = Lx.stations.reduce((b, s, i) => Math.abs(s.km - cd.km) < Math.abs(Lx.stations[b].km - cd.km) ? i : b, 0), nd = Math.abs(Lx.stations[nearI].km - cd.km), lnm = typeof _ln === 'function' ? _ln(Lx) : (Lx.name || cd.line);
      const title = _t('Dịch chuyển tới vị trí này?'), rows = [[lnm + ' · km ' + cd.km.toFixed(1), '#4aa3ff'], [(nd < 0.1 ? _t('tại ga ') + _sk(Lx.stations[nearI]) : _t('gần ga ') + _sk(Lx.stations[nearI]) + _t(' (cách ') + nd.toFixed(1) + ' km)'), '#8aa0b5']];
      const labs = [[_t('Chiều xuống'), () => { if (o.devGo) o.devGo({ line: cd.line, km: cd.km, dir: 'down' }); }, '#2a6fd6', 'train'], [_t('Chiều lên'), () => { if (o.devGo) o.devGo({ line: cd.line, km: cd.km, dir: 'up' }); }, '#2a6fd6', 'train']];
      if (S0.cands.length > 1) labs.push([_t('Đổi tuyến'), () => { S0.ci = (S0.ci + 1) % S0.cands.length; }, '#7a5aa8']);
      labs.push([_t('Hủy'), () => { V.sel = null; }, '#8a3a3a']);
      const bws = labs.map(l => Math.max(76, Math.ceil(mw(l[0], fz(12) + 'px system-ui') / U) + 26)), btnW = bws.reduce((a, b) => a + b, 0) + 8 * (labs.length - 1);
      const cw = Math.round(Math.max(fz(280), Math.min(Math.max(mw(title, 'bold ' + fz(15) + 'px system-ui') + 24, ...rows.map(q => mw(q[0], fz(12) + 'px system-ui') + fz(26) + 14), btnW * U + 24), fz(640)))), rh = Math.round(18 * U), ch = Math.round(40 * U) + rows.length * rh + Math.round(40 * U), ax = [S0.lon, S0.lat];
      const q0 = P(ax[0], ax[1], r); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q0[0], q0[1], 8 * U, 0, 7); ctx.moveTo(q0[0] - 13 * U, q0[1]); ctx.lineTo(q0[0] + 13 * U, q0[1]); ctx.moveTo(q0[0], q0[1] - 13 * U); ctx.lineTo(q0[0], q0[1] + 13 * U); ctx.stroke();
      let cx = q0[0] + 18, cy = q0[1] + 18; if (cx + cw > x + w - 8) cx = q0[0] - 18 - cw; if (cy + ch > y + h - 8) cy = y + h - 8 - ch; cx = Math.max(x + 8, cx); cy = Math.max(y + 8, cy);
      ctx.fillStyle = dk ? 'rgba(8,12,18,.92)' : 'rgba(255,255,255,.94)'; ctx.fillRect(cx, cy, cw, ch); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1; ctx.strokeRect(cx, cy, cw, ch);
      txt(title, cx + 12, cy + 22 * U, dk ? '#fff' : '#111', 'bold 15px system-ui'); rows.forEach((q, i) => { ctx.fillStyle = q[1]; ctx.fillRect(cx + 12, cy + 33 * U + i * rh, 8 * U, 8 * U); txt(q[0], cx + 26 * U, cy + 41 * U + i * rh, dk ? '#e8eef5' : '#1b2633', '12px system-ui'); });
      let bx = cx + 12; labs.forEach((l, i) => { btn(bx / 1 - 0, cy + ch - Math.round(34 * U), bws[i], 26, l[0], l[1], true, l[2], 12, l[3]); bx += Math.round((bws[i] + 8) * U); });
    }
    const selT = V.sel && V.sel.tk ? tr.find(t => (t.me ? 'me' : t.c.key) === V.sel.tk) : null; if (V.sel && V.sel.tk && !selT) V.sel = null;
    if (V.sel && !V.sel.dev) {
      const rows = []; let title = '', sub = '';
      if (V.sel.en) { title = I18N.lang === 'ja' ? (V.sel.jp || V.sel.en) + (root.STATION_KANA && root.STATION_KANA[V.sel.jp] ? '(' + root.STATION_KANA[V.sel.jp] + ')' : '') : V.sel.en + ' ' + (V.sel.jp || ''); const rr = stationRows(V.sel.jp, W, T); sub = rr.length ? _t('Tàu quanh giờ hiện tại:') : _t('Không có tàu nào trong 30 phút tới.'); for (const q of rr.slice(0, 12)) rows.push([q[1], q[2]]); }
      else if (selT) { const t = selT, L = t.me ? root.LINES[t.line] : root.LINES[t.c.line]; title = t.label; const st = t.s;
        if (t.me) { sub = _t('TÀU CỦA BẠN · ') + Math.round(st.kmh) + ' km/h'; rows.push(['km ' + st.km.toFixed(1) + ' / ' + L.stations[L.stations.length - 1].km.toFixed(0), t.col]); { const jN = root.Sim.nextTarget(T), mN = T.M[jN]; if (mN && T.phase !== 'dwell') { const rem = Math.max(0, (mN.s - T.x) / 1000); rows.push([_t('tới ') + mN.name + (mN.arr != null ? _t(' lúc ') + hhmm(W.trip.t0 + mN.arr) : '') + _t(' · còn ') + (rem < 10 ? rem.toFixed(1) : Math.round(rem)) + ' km', t.col]); } } }
        else { if (t.fgn) rows.push([_t('BẠN ĐANG Ở BUỒNG LÁI TÀU NÀY'), '#4aa3ff']); if (t.held) rows.push([_t('ĐANG DỪNG do ') + whyTxt(t.d.why) + _t(' (còn ~{0} phút)', Math.max(1, Math.round(t.d.hold / 60))), '#ff6b5a']); else if (t.d && t.d.delay > 90) rows.push([_t('trễ ~{0} phút', Math.round(t.d.delay / 60)) + (t.d.why ? ' (' + whyTxt(t.d.why) + ')' : ''), '#ffb84a']); const S = t.c.stops, a = _sk(L.stations[S[0].i]), b = _sk(L.stations[S[S.length - 1].i]), nxt = S[Math.min(S.length - 1, st.dwell === 'wait' || st.dwell === 'stop' ? (st.k || 0) : st.nk !== undefined ? st.nk : (st.k || 0) + 1)];
          sub = root.Sim.vehAt(t.c.rec, st.km) + ' · ' + a + ' → ' + b + (() => { const ci = root.Sim.coupleOf(t.c.rec); if (!ci || !root.Sim.onShared(ci, st.km)) return ''; const L2 = root.LINES[ci.role === 'toh' ? ci.line : t.c.line], r2 = ci.partner, q = r2.s.filter(e => !e[3]), Lp = ci.role === 'toh' ? root.LINES[ci.line] : root.LINES.toh; return ' + ' + _sk(Lp.stations[q[q.length - 1][0]]); })(); rows.push([st.dwell === 'wait' ? _t('chờ xuất phát tại ') + a : st.dwell === 'end' ? _t('đã tới ') + b : st.dwell ? _t('đang đỗ tại ') + _sk(L.stations[S[st.k].i]) : (st.kmh < 2 ? _t('đang dừng chờ giãn cách an toàn') : _t('đang chạy ~') + Math.round(st.kmh) + ' km/h'), t.col]); if (!st.dwell && nxt) { const remK = Math.abs(L.stations[nxt.i].km - (t.s0km != null ? t.s0km : st.km)); rows.push([_t('tới ') + _sk(L.stations[nxt.i]) + _t(' lúc ') + hhmm(t.c.ta(nxt) + (t.d ? t.d.delay : 0)) + _t(' · còn ') + (remK < 10 ? remK.toFixed(1) : Math.round(remK)) + ' km', t.col]); } } }
      if (selT) { const LNs = root.LINES, rf = o2 => NC().refOf(LNs, o2.me || o2.s0km != null ? W.lineId : o2.c.line, o2.s.km), dirOf = o2 => o2.me ? W.dir : o2.c.rec.d, keyOf = o2 => rf(o2).g + dirOf(o2), sg = dirOf(selT) === 'down' ? 1 : -1, grp = tr.filter(o2 => o2 !== selT && keyOf(o2) === keyOf(selT)), k0 = rf(selT).k; let ah = null, bh = null;
        for (const o2 of grp) { const dd = sg * (rf(o2).k - k0); if (dd > 0 && (!ah || dd < ah.d)) ah = { o: o2, d: dd }; else if (dd <= 0 && (!bh || dd > bh.d)) bh = { o: o2, d: dd }; }
        const fk = v => (v < 10 ? v.toFixed(1) : Math.round(v)) + ' km'; rows.push([ah ? _t('Tàu phía trước: ') + ah.o.label + ' · ' + fk(ah.d) : _t('Không có tàu phía trước (cùng chiều, cùng tuyến)'), ah ? ah.o.col : '#8896a6']); rows.push([bh ? _t('Tàu phía sau: ') + bh.o.label + ' · ' + fk(-bh.d) : _t('Không có tàu phía sau (cùng chiều, cùng tuyến)'), bh ? bh.o.col : '#8896a6']); }
      const fz = n => Math.round(n * U), mw = (str, f) => { ctx.font = f; return ctx.measureText(str).width; };
      const lbCk = _t('Check-in địa điểm'), lbEn = _t('Vào buồng lái'), lbBk = _t('Quay về tàu của bạn'), bwOf = lab => Math.max(110, Math.ceil(mw(lab, fz(12) + 'px system-ui') / U) + 54);      // độ rộng nút theo chữ (đủ cả 3 ngôn ngữ), đơn vị chưa nhân U
      const showBk = !!(selT && selT.me && o.back), showCk = !showBk && !!(selT && o.checkin), showEn = showCk && !!o.enter && !selT.me && !selT.fgn && !(selT.s && selT.s.dwell === 'end'), wCk = bwOf(lbCk), wEn = bwOf(lbEn), wBk = bwOf(lbBk);
      const btnRow = showBk ? wBk : showCk ? wCk + (showEn ? 8 + wEn : 0) : 0;
      let need = Math.max(mw(title, 'bold ' + fz(15) + 'px system-ui') + 24, mw(sub, fz(12) + 'px system-ui') + 24, ...rows.map(q => mw(q[0], fz(12) + 'px system-ui') + fz(26) + 14), (btnRow ? btnRow * U + 24 : 0));
      const cw = Math.round(Math.max(fz(280), Math.min(need, fz(640)))), rh = Math.round(18 * U), ch = Math.round(54 * U) + rows.length * rh + (rows.length ? 6 : 0) + (btnRow ? Math.round(34 * U) : 0), ax = V.sel.en ? P(V.sel.lon, V.sel.lat, r) : (() => { const hh = (V.trains || []).find(h => h.t === selT); return hh ? [hh.x, hh.y] : [x + 30, y + 60]; })(); let cx = ax[0] + 16, cy = ax[1] + 16; if (cx + cw > x + w - 8) cx = ax[0] - 16 - cw; if (cy + ch > y + h - 8) cy = y + h - 8 - ch; cx = Math.max(x + 8, cx); cy = Math.max(y + 8, cy); ctx.fillStyle = dk ? 'rgba(8,12,18,.9)' : 'rgba(255,255,255,.92)'; ctx.fillRect(cx, cy, cw, ch); ctx.strokeStyle = '#4aa3ff'; ctx.lineWidth = 1; ctx.strokeRect(cx, cy, cw, ch);
      const bc = selT && !V.sel.en && root.TRAIN_COL && root.TRAIN_COL[selT.me ? (W.trip.rec && W.trip.rec.t) : selT.c.rec.t], tcol = bc ? (dk ? bc : 'rgb(' + [1, 3, 5].map(k => Math.round(parseInt(bc.slice(k, k + 2), 16) * .55)).join(',') + ')') : (dk ? '#fff' : '#111');      // tên chuyến nhuộm màu mác tàu (nền sáng: sẫm đi cho đọc được); các dòng chữ nhỏ bên dưới giữ nguyên
      txt(title, cx + 12, cy + 22 * U, tcol, 'bold 15px system-ui'); txt(sub, cx + 12, cy + 42 * U, dk ? '#8aa0b5' : '#445', '12px system-ui'); rows.forEach((q, i) => { ctx.fillStyle = q[1]; ctx.fillRect(cx + 12, cy + 55 * U + i * rh, 8 * U, 8 * U); txt(q[0], cx + 26 * U, cy + 63 * U + i * rh, dk ? '#e8eef5' : '#1b2633', '12px system-ui'); });
      if (showBk) btn(cx + 12, cy + ch - Math.round(32 * U), wBk, 26, lbBk, () => o.back(), true, '#2a8f5a', 12, 'back');
      else if (showCk) { btn(cx + 12, cy + ch - Math.round(32 * U), wCk, 26, lbCk, () => o.checkin(selT), true, '#2a8f5a', 12, 'pin');
        if (showEn) btn(cx + 12 + Math.round((wCk + 8) * U), cy + ch - Math.round(32 * U), wEn, 26, lbEn, () => o.enter(selT), true, '#2a6fd6', 12, 'train'); }      // chụp cảnh buồng lái phía trước của đoàn này ngay lúc bấm (xem tạm, không lưu)
    }
    }
    ctx.restore();
  }
  // ô nhỏ cạnh khung 2D: bản đồ toàn quốc bám theo tam giác của ta (không nút, không thẻ chi tiết)
  function drawMini(ctx, x, y, w, h, W, T, o) {
    if (!ST && !build()) return; const L = root.LINES[W.lineId]; if (!L) return;
    const sv = { cx: V.cx, cy: V.cy, s: V.s, rect: V.rect, sel: V.sel, trains: V.trains, fit: V.fit, drag: V.drag }, fW = o.focus ? o.focus.W : W, fT = o.focus ? o.focus.T : T, fL = root.LINES[fW.lineId] || L, km = root.Sim.kmOfS(fT.x, fW.dir, fW.line.kmEnd), a = NC().atKm(fL, Math.max(fL.stations[0].km, Math.min(fL.stations[fL.stations.length - 1].km, km)));
    V.cx = a.lon; V.cy = a.lat; V.s = h / 0.55;      // ~60 km theo chiều cao ô: chỉ quan tâm tàu của ta và tàu gặp trên đường; muốn xem rộng thì hoán đổi (D) V.sel = null; V.fit = true;
    try { draw(ctx, x, y, w, h, W, T, Object.assign({}, o, { mini: true })); } finally { Object.assign(V, sv); }
  }
  // tương tác: kéo, zoom, bấm
  const inRect = (px, py) => { const r = V.rect; return px >= r[0] && px <= r[0] + r[2] && py >= r[1] && py <= r[1] + r[3]; };
  function wheel(px, py, dy) { if (!inRect(px, py)) return false; const r = V.rect, f = Math.exp(-dy * 0.0016), s2 = Math.max(18, Math.min(120000, V.s * f)), wxm = wx(V.cx) + (px - r[0] - r[2] / 2) / V.s, lat = V.cy - (py - r[1] - r[3] / 2) / V.s;
    V.s = s2; V.cx = (wxm - (px - r[0] - r[2] / 2) / V.s) / KX; V.cy = lat + (py - r[1] - r[3] / 2) / V.s; return true; }
  function down(px, py) { if (!inRect(px, py)) return false; V.drag = { x: px, y: py, cx: V.cx, cy: V.cy, moved: false }; return true; }
  function move(px, py) { const d = V.drag; if (!d) return; const dx = px - d.x, dy = py - d.y; if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true; V.cx = d.cx - dx / V.s / KX; V.cy = d.cy + dy / V.s; }
  function up() { const d = V.drag; V.drag = null; return d && d.moved; }
  // chế độ nhà phát triển: các tuyến nằm gần một toạ độ (kinh/vĩ độ) trong tol "px" ở tỉ lệ s (px / độ vĩ), gần nhất trước; mỗi mục {line, km, d (px)}; tuyến đi chung đường (Tohoku/Yamagata/Akita...) cùng hiện ra để chọn
  function nearLines(lon, lat, s, tol) {
    const out = [], LNS = root.LINES || {};
    for (const id of Object.keys(LNS)) { const L = LNS[id], k0 = L.stations[0].km, k1 = L.stations[L.stations.length - 1].km, f = km => { const a = atKm(L, km); return Math.hypot((a.lon - lon) * KX, a.lat - lat) * s; };
      let bk = k0, bd = Infinity; for (let km = k0; km <= k1 + 1e-9; km += 0.4) { const d = f(km); if (d < bd) { bd = d; bk = km; } }
      for (let km = Math.max(k0, bk - 0.4); km <= Math.min(k1, bk + 0.4) + 1e-9; km += 0.02) { const d = f(km); if (d < bd) { bd = d; bk = km; } }
      if (bd <= tol) out.push({ line: id, km: Math.round(bk * 100) / 100, d: bd }); }
    out.sort((a, b) => a.d - b.d); return out.filter(c => c.d <= out[0].d + 3);
  }
  function click(px, py, dev) {
    if (!inRect(px, py)) return false; let best = null, bd = 100;      // ga (bán kính ~10 px) ưu tiên hơn tàu đang đỗ ở đó; tàu tìm trong 14 px
    for (const en of Object.keys(ST || {})) { const s = ST[en], q = P(s.lon, s.lat, V.rect), d = (q[0] - px) ** 2 + (q[1] - py) ** 2; if (d < bd) { bd = d; best = s; } }
    if (!best) { bd = 196; for (const h of V.trains || []) { const d = (h.x - px) ** 2 + (h.y - py) ** 2; if (d < bd) { bd = d; best = { tk: h.t.me ? 'me' : h.t.c.key }; } } }
    if (!best && dev) { const r = V.rect, lon = (wx(V.cx) + (px - r[0] - r[2] / 2) / V.s) / KX, lat = V.cy - (py - r[1] - r[3] / 2) / V.s, c = nearLines(lon, lat, V.s, 16); V.sel = c.length ? { dev: true, lon, lat, cands: c, ci: 0 } : null; return true; }      // bấm vào chỗ trống gần một tuyến: thẻ xác nhận dịch chuyển
    V.sel = best; return true;
  }
  // danh sách cho ô tìm kiếm trên bản đồ: tất cả ga (theo tên đang dùng) / tất cả đoàn đang có trên bản đồ; chọn thì dời bản đồ tới đó và mở thẻ chi tiết
  function searchItems(kind) {
    if (!ST && !build()) return [];
    if (kind === 'station') return Object.keys(ST).map(jp => { const s = ST[jp], kana = root.STATION_KANA && root.STATION_KANA[jp] || ''; return { key: jp, label: _sk(s), rom: I18N.romKey(s) }; }).sort((a, b) => a.label.localeCompare(b.label, I18N.locale || undefined));
    return (V.all || []).map(t => ({ key: t.me ? 'me' : t.c.key, label: (t.label || '?') + (t.me ? ' ★' : ''), brand: t.c ? t.c.rec.t : t.brand, rom: (t.label || '') + '|' + I18N.romaji(t.label || '') + '|' + (t.c ? t.c.rec.t + ' ' + t.c.rec.n + '|' + (root.LINES[t.c.line].name || '') : '') })).sort((a, b) => a.label.localeCompare(b.label, I18N.locale || undefined, { numeric: true }));
  }
  function focus(kind, key) {
    if (kind === 'station') { const s = ST && ST[key]; if (!s) return; V.sel = s; V.cx = s.lon; V.cy = s.lat; }
    else { const t = (V.all || []).find(x => (x.me ? 'me' : x.c.key) === key); if (!t) return; V.sel = { tk: key }; V.cx = t.s.lon; V.cy = t.s.lat; }
    V.s = 120000; V.fit = true;      // phóng to hết cỡ tới điểm tìm thấy
  }
  root.NatMap = { V, nearLines, shownDelay, follow, searchItems, focus, stationRows, stations: () => ST, draw, drawMini, wheel, down, move, up, click, setLight: v => { V.light = !!v; }, playerCol: (W, T) => { const L = root.LINES && root.LINES[W.lineId]; if (!L) return null; const km = root.Sim.kmOfS(root.Sim.mapX(T), W.dir, W.line.kmEnd); return colAt(W.lineId, atKm(L, Math.max(L.stations[0].km, Math.min(L.stations[L.stations.length - 1].km, km))).idx); }, colors: () => SEGS.map(s => [s.key, s.name, s.col]), colAt, SEGS };
})(typeof window !== 'undefined' ? window : globalThis);
