// Bố cục TOÀN MÀN HÌNH 16:9 (canvas 1920×1080): buồng lái phủ kín làm khung chính; bảng điều khiển ở đáy (cần kéo, đồng hồ phụ, đồng hồ tốc độ, nút + TIMS, cần phanh);
// điện đàm trên trái;  bản đồ toàn quốc và bản đồ nhỏ nằm trong bảng điều khiển, bấm vào để hoán đổi làm khung chính (Tab xoay vòng); H = chế độ tập trung; O = ẩn/hiện điện đàm; F11 = toàn màn hình.
// File này dùng các hàm/biến toàn cục của index.html (ctx, txt, panel, button, lamp, btns, doAct, W, T, SPR, FR, TP, AUD, radio, wrapText, hhmm, fmt, Tutorial...).
const ui = { main: 'cab', focus: false, radio: true, cur: 'classic' };
const FW = 1920, FH = 1080, TOPH = 58, DASH_Y = 676;
const LOGOS = {}; function logoImg(k) { if (!LOGOS[k]) { const im = new Image(); im.src = 'assets/lineicons/' + k + '.svg'; LOGOS[k] = im; } return LOGOS[k]; }      // logo tuyến (HUD): tải khi cần
const MAIN_R = [0, TOPH, FW, DASH_Y - TOPH];
const SLOT_NAT = [1566, 74, 336, 212];                  // ô bản đồ toàn quốc bám theo tàu ta: chế độ tập trung (không có bảng điều khiển) đặt ở góc trên phải
const SLOT_NATP = [1468, DASH_Y + 14 + 12, 432, 232];     // ô bản đồ toàn quốc trong bảng điều khiển (chỗ camera đuôi tàu cũ, đã bỏ)
const SLOT_DASH = [1160, DASH_Y + 22, 284, 284];          // khung phụ trong bảng điều khiển (trái đồng hồ tốc độ)

// chọn kích thước canvas theo chế độ: lái tàu và hướng dẫn luôn dùng bố cục toàn màn hình 1920×1080 (bố cục cổ điển đã bỏ), chế độ điều độ dùng canvas nhỏ 1780×900
function syncLayout() {
  const want = (mode === 'drive' || mode === 'tutorial') ? 'full' : 'classic';      // lái tàu và hướng dẫn luôn dùng bố cục toàn màn hình; 'classic' chỉ là kích thước canvas nhỏ của chế độ điều độ
  if (want === ui.cur) return; ui.cur = want;
  if (want === 'full') { W_ = FW; H_ = FH; } else { W_ = 1780; H_ = 900; }
  cv.width = Math.round(W_ * QS); cv.height = Math.round(H_ * QS);
  document.body.classList.toggle('fullui', want === 'full');
}
function toggleFullscreen() { try { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); } catch (e) { } }
document.addEventListener('fullscreenchange', () => document.body.classList.toggle('isfull', !!document.fullscreenElement));
const VIEWS = ['cab', 'top', 'winL', 'winR'], VNAME = { front: _t('BUỒNG LÁI'), cab: _t('BUỒNG LÁI'), top: _t('BẢN ĐỒ NHỎ'), winL: _t('CỬA SỔ TRÁI'), winR: _t('CỬA SỔ PHẢI') };
function cycleMain() { ui.main = VIEWS[(VIEWS.indexOf(ui.main) + 1) % VIEWS.length]; }

// vẽ một góc nhìn vào hình chữ nhật (x,y,w,h)
function drawViewIn(kind, x, y, w, h, g) {
  g = g || ctx; if (kind === 'side') kind = 'cab';      // bản lưu cũ có thể còn khung 2D đã bỏ: dùng buồng lái
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  if (kind === 'cab' || kind === 'front') CabView.draw(g, x, y, w, h, W, T, { sprites: SPR, fronts: FR, aud: AUD, tile: g !== ctx });      // front: ô cố định
  else if (kind === 'nat') NatMap.drawMini(g, x, y, w, h, mapW(), mapT(), { focus: foreignOn() ? { W, T } : null, txt: g === ctx ? txt : (t, tx, ty, col, f, al) => { g.fillStyle = col || '#e8eef5'; g.font = f || '14px system-ui'; g.textAlign = al || 'left'; g.fillText(t, tx, ty); }, button });
  else if (kind === 'top') { TopView.draw(g, x, y, w, h, W, T, { sprites: SPR, tops: TP, aud: AUD }); }
  else if (kind === 'winL' || kind === 'winR') {
    // cửa sổ hành khách là góc nhìn nặng nhất: khi làm khung chính chỉ dựng lại cảnh 30 lần/giây vào canvas đệm rồi dán lại mỗi khung (nhịp còn lại rẻ)
    if (g === ctx && w > 1000) { const wc = WINC[kind] || (WINC[kind] = { cv: document.createElement('canvas'), t: -1e9 }), now = performance.now();
      if (wc.cv.width !== w || wc.cv.height !== h) { wc.cv.width = w; wc.cv.height = h; wc.t = -1e9; }
      if (now - wc.t >= 30 || wc.k !== kind) { const g2 = wc.cv.getContext('2d'); g2.clearRect(0, 0, w, h); WinView.draw(g2, 0, 0, w, h, W, T, { sprites: SPR, aud: AUD }, kind === 'winL' ? 1 : -1); wc.t = now; wc.k = kind; }
      g.drawImage(wc.cv, x, y); }
    else WinView.draw(g, x, y, w, h, W, T, { sprites: SPR, aud: AUD }, kind === 'winL' ? 1 : -1); }
  g.restore();
}

// khung phụ (bản đồ nhỏ, bản đồ toàn quốc): vẽ vào canvas đệm và chỉ làm mới ~11 lần/giây rồi dán lại mỗi khung; canvas chạy bằng CPU (không có tăng tốc phần cứng) nên mỗi lần vẽ lại đều tốn thật
const TILE = {}, WINC = {}; let tileSlots = 1;      // mỗi khung chỉ làm mới tối đa 1 ô phụ nặng (buồng lái, cửa sổ, bản đồ toàn quốc): các ô tới hạn cùng lúc thì lần lượt, không dồn một khung gây khựng
function tileView(id, kind, x, y, w, h) {
  const now = performance.now(), pw_ = Math.max(1, Math.round(w * QS)), ph_ = Math.max(1, Math.round(h * QS)); let c = TILE[id];
  if (!c) c = TILE[id] = { cv: document.createElement('canvas'), t: -1e9, kind: '', q: 0 };
  if (c.cv.width !== pw_ || c.cv.height !== ph_) { c.cv.width = pw_; c.cv.height = ph_; c.t = -1e9; }
  const heavy = kind === 'cab' || kind === 'front' || kind === 'winL' || kind === 'winR' || kind === 'nat', redo = c.kind !== kind || c.nat !== ui.nat;
  if (redo || (now - c.t > (heavy ? 250 : 90) && (!heavy || tileSlots > 0))) { if (heavy && !redo) tileSlots--; const g = c.cv.getContext('2d'); g.setTransform(QS, 0, 0, QS, 0, 0); g.clearRect(0, 0, w, h); drawViewIn(kind, 0, 0, w, h, g); c.t = now; c.kind = kind; c.nat = ui.nat; }
  ctx.drawImage(c.cv, x, y, w, h);
}

// đồng hồ tròn nhỏ
function miniGauge(mx, my, r, v, lo, hi, label, unit, col, ticks, below) {
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, f = t => a0 + (a1 - a0) * (Math.max(lo, Math.min(hi, t)) - lo) / (hi - lo);
  ctx.lineWidth = 7; ctx.strokeStyle = '#243447'; ctx.beginPath(); ctx.arc(mx, my, r, a0, a1); ctx.stroke(); ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(mx, my, r, f(Math.min(0, hi)), f(v)); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.strokeStyle = '#6a8098'; for (const t of ticks) { const a = f(t); ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * (r + 6), my + Math.sin(a) * (r + 6)); ctx.lineTo(mx + Math.cos(a) * (r + 10), my + Math.sin(a) * (r + 10)); ctx.stroke(); }
  const a = f(v); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * r * 0.3, my + Math.sin(a) * r * 0.3); ctx.lineTo(mx + Math.cos(a) * (r - 4), my + Math.sin(a) * (r - 4)); ctx.stroke(); ctx.lineCap = 'butt';
  const halo = (t, x, y, f) => { ctx.font = f; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(16,24,34,.92)'; ctx.strokeText(String(t), x, y); };
  if (below) { halo(unit, mx, my + r * 0.66, 'bold 13px system-ui'); txt(unit, mx, my + r * 0.66, '#e8eef5', 'bold 13px system-ui', 'center'); txt(label, mx, my + r + 23, '#9fb4c9', '13px system-ui', 'center'); }
  else { ctx.textAlign = 'center'; halo(unit, mx, my + r * 0.62, 'bold 14px system-ui'); txt(unit, mx, my + r * 0.62, '#e8eef5', 'bold 14px system-ui', 'center'); txt(label, mx + r + 22, my + 5, '#8aa0b5', '14px system-ui'); }
}

// đồng hồ tốc độ lớn (cùng logic với đồng hồ cũ, bán kính rr)
function bigDial(cx, cy, rr, blink) {
  const s = rr / 105, vmax = 340, ang = v => Math.PI * 0.8 + (Math.PI * 1.4) * Math.min(v, vmax) / vmax, kmh = T.v * 3.6, atcK = T.allowed * 3.6;
  ctx.lineWidth = 14 * s; ctx.strokeStyle = '#243447'; ctx.beginPath(); ctx.arc(cx, cy, rr, ang(0), ang(vmax)); ctx.stroke();
  ctx.strokeStyle = '#7a2d2d'; ctx.beginPath(); ctx.arc(cx, cy, rr, ang(Math.min(atcK, vmax)), ang(vmax)); ctx.stroke();
  ctx.strokeStyle = '#2f7a55'; ctx.beginPath(); ctx.arc(cx, cy, rr, ang(0), ang(Math.min(atcK, vmax))); ctx.stroke();
  if (T.cs) { const a = ang(T.csSet * 3.6); ctx.strokeStyle = '#3ad6e6'; ctx.lineWidth = 3 * s; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (rr - 20 * s), cy + Math.sin(a) * (rr - 20 * s)); ctx.lineTo(cx + Math.cos(a) * (rr + 12 * s), cy + Math.sin(a) * (rr + 12 * s)); ctx.stroke(); }
  ctx.lineWidth = 2 * s; ctx.strokeStyle = '#8aa0b5';
  for (let v = 0; v <= vmax; v += 20) { const a = ang(v); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (rr - 12 * s), cy + Math.sin(a) * (rr - 12 * s)); ctx.lineTo(cx + Math.cos(a) * (rr - 20 * s), cy + Math.sin(a) * (rr - 20 * s)); ctx.stroke();
  }
  // kim vẽ trước số: số mốc và số tốc độ nằm đè lên kim (có viền tối) nên luôn đọc được; kim bắt đầu cách tâm 50 px để không cắt số tốc độ lớn
  { const a = ang(kmh); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 50 * s, cy + Math.sin(a) * 50 * s); ctx.lineTo(cx + Math.cos(a) * (rr - 16 * s), cy + Math.sin(a) * (rr - 16 * s)); ctx.stroke(); ctx.lineCap = 'butt'; }
  const halo = (t, x, y, f) => { ctx.font = f; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 4 * s; ctx.strokeStyle = 'rgba(16,24,34,.92)'; ctx.strokeText(String(t), x, y); };
  for (let v = 0; v <= vmax; v += 40) { const a = ang(v), x = cx + Math.cos(a) * (rr - 36 * s), y = cy + Math.sin(a) * (rr - 36 * s) + 5 * s, f = Math.round(11 * s) + 'px system-ui'; halo(v, x, y, f); txt(v, x, y, '#8aa0b5', f, 'center'); }
  { const f = 'bold ' + Math.round(38 * s) + 'px system-ui'; halo(Math.round(kmh), cx, cy + 22 * s, f); }
  txt(Math.round(kmh), cx, cy + 22 * s, T.rev ? '#ff8a8a' : '#fff', 'bold ' + Math.round(38 * s) + 'px system-ui', 'center'); txt(T.rev ? _t('LÙI') + ' · km/h' : 'km/h', cx, cy + 42 * s, T.rev ? '#ff6464' : '#8aa0b5', Math.round(12 * s) + 'px system-ui', 'center');
  txt(T.atcOn === false ? (T.ghost ? _t('ATC TẮT') : _t('ATC CẮT')) : T.atcMode === 2 ? (T.atcWarn ? _t('VƯỢT GIỚI HẠN') : _t('ATC CHỈ BÁO')) : T.atcMode === 1 ? 'ATC 30' : 'ATC ' + (Math.floor(atcK / 5) * 5), cx, cy + 62 * s, T.atcOn === false ? (T.ghost ? '#8aa0b5' : blink ? '#ff3b3b' : '#a02020') : T.atcWarn ? (blink ? '#ff3b3b' : '#ffc247') : T.atc ? '#ff6464' : T.atcMode === 2 ? '#d9b32a' : T.atcMode === 1 ? '#e08a2f' : '#4cd68a', 'bold ' + Math.round(18 * s) + 'px system-ui', 'center'); txt(Sim.ATCN[W.line.meta.atc] || '', cx, cy + 77 * s, '#6f8399', Math.round(10 * s) + 'px system-ui', 'center');
  { const lt = T.atc ? _t('ATC ĐANG PHANH · ') + (WHY[T.why] || '') : (T.phase === 'run' ? _t('giới hạn bởi: ') + (WHY[T.why] || '') : ''), lf = Math.round(13 * s); ctx.font = lf + 'px system-ui';
    if (lt) { const ls = wrapText(lt, rr * 2); if (ls.length > 2) { ls.length = 2; ls[1] = ls[1].replace(/.$/, '…'); } ls.forEach((l, q) => txt(l, cx, cy + 97 * s + q * (lf + 3), T.atc ? '#ff6464' : '#9fb4c9', lf + 'px system-ui', 'center')); } }      // tối đa 2 dòng trong bề rộng đồng hồ, không đè sang đồng hồ nhỏ
  if (T.cs) { const cf = 'bold ' + Math.round(12 * s) + 'px system-ui'; txt(_t('Tốc độ đều').toUpperCase(), cx, cy - 28 * s, '#3ad6e6', cf, 'center'); txt(Math.round(T.csSet * 3.6) + ' km/h', cx, cy - 13 * s, '#3ad6e6', cf, 'center'); }      // hai dòng, căn giữa, sát phía trên số tốc độ hiện tại
  if (T.cut) { ctx.fillStyle = 'rgba(154,90,214,.88)'; ctx.fillRect(cx - 130 * s, cy - 6 * s, 260 * s, 24 * s); txt(_t('MẤT ĐIỆN – PHANH KHẨN'), cx, cy + 11 * s, '#fff', 'bold ' + Math.round(13 * s) + 'px system-ui', 'center'); }
}

// một cần (ga hoặc phanh): danh sách nấc, bấm được. Cần phanh: EB trên cùng … N dưới cùng (W/S); cần ga: N trên cùng … P13 dưới cùng (mũi tên lên giảm, xuống tăng). Cần ga bị NGẮT (đã phanh khi đang kéo) hiện sọc vàng ở nấc cũ
function lever(x, y, w, h, kind) {
  panel(x, y, w, h); txt(kind === 'pw' ? _t('CẦN GA') : _t('CẦN PHANH'), x + w / 2, y + 22, '#fff', 'bold 14px system-ui', 'center');
  const cutNow = kind === 'pw' && T.pwCut && T.pw > 0; ctx.font = '11px system-ui'; const hl = wrapText(kind === 'pw' ? _t('phím ↑ / ↓') : _t('phím W / S'), w - 12); if (cutNow) hl.push(...wrapText(_t('ga bị ngắt: về N'), w - 12)); const ebNow = kind !== 'pw' && !!T.ebLatch && T.v > 0.05; if (ebNow) hl.push(...wrapText(_t('EB khoá tới khi dừng hẳn'), w - 12));      // gợi ý tự xuống dòng để cần hẹp vẫn vừa chữ cả ba ngôn ngữ
  const items = kind === 'pw' ? Array.from({ length: 14 }, (_, i) => i) : [8, 7, 6, 5, 4, 3, 2, 1, 0], top = y + 36, bot = y + h - 12 - hl.length * 14 - 8, ch = (bot - top) / items.length;
  items.forEach((n, i) => { const yy = top + i * ch, on = kind === 'pw' ? n === T.pw : n === T.bk, cutHere = cutNow && n === T.pw;
    const nf = cutHere ? '#3a3320' : on ? (kind === 'pw' ? (n > 0 ? '#4aa3ff' : '#4cd68a') : (n === 8 ? '#ff5a5a' : n > 0 ? '#ff8a4a' : '#4cd68a')) : '#243447'; UISkin.notch(ctx, x + 8, yy + 1, w - 16, ch - 2, nf, nf === '#243447');
    if (cutHere) { ctx.save(); ctx.beginPath(); ctx.rect(x + 8, yy + 1, w - 16, ch - 2); ctx.clip(); ctx.strokeStyle = '#ffc247'; ctx.lineWidth = 2; for (let k = -20; k < w; k += 9) { ctx.beginPath(); ctx.moveTo(x + 8 + k, yy + ch); ctx.lineTo(x + 8 + k + ch, yy); ctx.stroke(); } ctx.restore(); }
    const lab = kind === 'pw' ? (n === 0 ? 'N' : 'P' + n) : (n === 8 ? 'EB' : n === 0 ? 'N' : 'B' + n);
    txt(lab + (cutHere ? ' · ' + _t('NGẮT') : ''), x + w / 2, yy + ch / 2 + 5, cutHere ? '#ffe08a' : on ? '#0b0f14' : '#8aa0b5', (on || cutHere ? 'bold ' : '') + '13px system-ui', 'center'); btns.push({ x: x + 8, y: yy, w: w - 16, h: ch, fn: () => doAct(kind === 'pw' ? 'setpw' : 'setbk', n) }); });
  hl.forEach((ln, i) => txt(ln, x + w / 2, y + h - 12 - (hl.length - 1 - i) * 14, (cutNow || ebNow) && i >= hl.length - 1 ? '#ffc247' : '#7a8ea5', '11px system-ui', 'center'));
}

function drawRadioFull(x, y, w, h) {
  ctx.fillStyle = 'rgba(10,14,20,.66)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.strokeStyle = 'rgba(80,100,125,.6)'; ctx.lineWidth = 1; ctx.stroke();
  txt(_t('ĐIỆN ĐÀM  (O: ẩn)'), x + 12, y + 21, '#fff', 'bold 15px system-ui');
  const C = { info: '#9fc3ff', warn: '#ffc247', bad: '#ff7a7a', stop: '#4cd68a', pa: '#b8c4d4' }, VT = y + 34, VB = y + h - 8, viewH = VB - VT, LW = w;
  ctx.font = '15px system-ui'; const rr = []; let total = 0;
  for (let i = W.msgs.length - 1; i >= Math.max(0, W.msgs.length - 200); i--) { const m = W.msgs[i], lines = wrapText(fmt(m.t) + '  ' + (m.ack && !m.done ? _t('[CHỜ NHẮC LẠI] ') : '') + m.text, LW - 40), hh = lines.length * 19 + 10; rr.push({ m, lines, y: total, h: hh }); total += hh; }
  if (radio.w !== W) { radio.w = W; radio.scroll = 0; radio.total = 0; }
  const maxScroll = Math.max(0, total - viewH); if (radio.scroll > 0 && total > radio.total) radio.scroll += total - radio.total;
  radio.total = total; radio.scroll = Math.max(0, Math.min(maxScroll, radio.scroll)); radio.max = maxScroll; radio.viewH = viewH; radio.top = VT; radio.x0 = x; radio.x1 = x + w;
  ctx.save(); ctx.beginPath(); ctx.rect(x, VT, w, viewH); ctx.clip();
  for (const r of rr) { const y0 = VT + r.y - radio.scroll; if (y0 + r.h < VT || y0 > VB) continue; r.lines.forEach((l, q) => txt(l, x + 12, y0 + 14 + q * 19, C[r.m.kind] || '#c8d4e2', '15px system-ui')); ctx.fillStyle = 'rgba(80,100,125,.4)'; ctx.fillRect(x + 12, y0 + r.h - 4, w - 36, 1); }
  ctx.restore(); radio.bar = null;
  if (maxScroll > 0) { const th = Math.max(30, viewH * viewH / total), ty = VT + (viewH - th) * radio.scroll / maxScroll; radio.bar = { x: x + w - 14, y: ty, w: 8, h: th };
    ctx.fillStyle = 'rgba(36,52,71,.8)'; ctx.beginPath(); ctx.roundRect(x + w - 14, VT, 8, viewH, 4); ctx.fill(); ctx.fillStyle = radio.drag ? '#6fb0ff' : '#4a6a8f'; ctx.beginPath(); ctx.roundRect(x + w - 14, ty, 8, th, 4); ctx.fill(); }
}

function drawTopBar(blink) {
  ctx.fillStyle = '#0b1117'; ctx.fillRect(0, 0, FW, TOPH); ctx.fillStyle = '#243447'; ctx.fillRect(0, TOPH - 1, FW, 1);
  const pt = Sim.plannedTime(T), delay = W.t - pt, M = T.M;
  // logo tuyến bên trái hai dòng chữ (cao 44 px phủ cả hai dòng; đoàn ghép: hai logo; tàu kiểm tra: không có); cả hai dòng dời sang phải theo số logo
  let lgx = 16; for (const k of Sim.logosOf(W, T)) { const im = logoImg(k); if (im.complete) { try { ctx.drawImage(im, lgx, 7, 44, 44); } catch (e) { } } lgx += 50; }
  txt(Sim.hudLabel(W, T) + ' · ' + _vn(T.veh.name) + ' · ' + hhmm(W.trip.t0 + W.t), lgx, 24, '#fff', 'bold 17px system-ui');
  txt(Sim.svcName(W.line, W.trip && W.trip.rec) + ' · ' + Sim.DIFF[W.diffKey].name + ' · ' + Sim.WEATHER[W.weatherKind] + (replaying ? _t(' · XEM LẠI') : '') + (paused ? _t(' · TẠM DỪNG') : ''), lgx, 45, '#8aa0b5', '12px system-ui');
  // thanh hành trình (mockup docs/mockups/route_strip.html, 24/11/2026): hai đầu mút cố định là ga đầu và ga cuối của chuyến (đổi khi kết thúc sớm), con trỏ tròn đứng giữa; ga dừng/thông qua và sự kiện trôi qua con trỏ theo khoảng cách thật,
  // tầm nhìn nửa thanh ±25 km. Tàu đứng ở ga đầu: đầu mút trái ngay dưới con trỏ (thanh chỉ còn nửa phải); chạy thì đầu mút lùi sang trái tới chỗ cố định. Ga cuối: đầu mút phải tiến về con trỏ khi tàu tới gần, xoá phần đường sau nó.
  const x0 = 595, x1 = 1320, xc =(x0 + x1) / 2, ly = 49, NFS = 22, SPAN = 25000, kx = (x1 - x0) / 2 / SPAN, X = s => xc + (s - T.x) * kx, lastI = M.length - 1;
  const xo = Math.max(x0, X(M[0].s)), xd = Math.min(x1, X(M[lastI].s)), j = Sim.nextTarget(T);
  ctx.strokeStyle = '#3b516a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xo, ly); ctx.lineTo(xd, ly); ctx.stroke();
  // sự kiện nhuộm màu thẳng lên đoạn đường bị ảnh hưởng (sự cố toàn chuyến vẽ trước, dưới các sự kiện theo đoạn)
  const zs = W.zones.filter(z => W.t >= z.tA && W.t <= z.tB).sort((p, q) => (q.kind === 'fault') - (p.kind === 'fault'));
  ctx.lineCap = 'butt'; ctx.lineWidth = 5;
  for (const z of zs) { const lo = Math.max(xo, Math.min(X(z.s0), X(z.s1))), hi = Math.min(xd, Math.max(X(z.s0), X(z.s1))); if (hi <= lo) continue; ctx.strokeStyle = z.hold ? 'rgba(138,150,166,.6)' : (ZC[z.kind] || '#e08a2f'); ctx.beginPath(); ctx.moveTo(lo, ly); ctx.lineTo(hi, ly); ctx.stroke(); }
  // ga trung gian: chấm trôi qua con trỏ, không đè lên hai đầu mút; chỉ ga dừng có tên (phía trên chấm)
  const labs = [];      // tên ga: tất cả phía TRÊN thanh, căn giữa chấm, cỡ lớn nhất có thể (không tăng chiều cao dải đen); nhãn chồng nhau thì bỏ nhãn kém ưu tiên: đầu mút > ga kế > ga gần con trỏ
  M.forEach((m, i) => { if (i === 0 || i === lastI) return; const px = X(m.s); if (px < xo + 9 || px > xd - 9) return; ctx.fillStyle = i === j && T.phase === 'run' ? '#ffd24a' : m.stop ? (i <= T.k ? '#4cd68a' : '#e8eef5') : '#5a6f86'; ctx.beginPath(); ctx.arc(px, ly, m.stop ? 5 : 3, 0, 7); ctx.fill();
    if (m.stop) labs.push({ x: px, t: m.name, pr: i === j && T.phase === 'run' ? 1 : 2, end: false}); });
  // hai đầu mút (chấm ga dừng viền tối, tên đậm phía dưới)
  for (const [ex, mi] of [[xo, 0], [xd, lastI]]) { const m = M[mi]; const done = mi === 0 ? (T.k > 0 || T.phase === 'run') : T.phase === 'end'; ctx.fillStyle = mi === j && T.phase === 'run' ? '#ffd24a' : done ? '#4cd68a' : '#e8eef5'; ctx.beginPath(); ctx.arc(ex, ly, 6, 0, 7); ctx.fill(); ctx.strokeStyle = '#0b1117'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(ex, ly, 6, 0, 7); ctx.stroke(); labs.push({ x: ex, t: m.name, pr: 0, end: true }); }
  labs.sort((p, q) => p.pr - q.pr || Math.abs(p.x - xc) - Math.abs(q.x - xc)); const placed = [];
  for (const l of labs) { const f = (l.end ? 'bold ' : '') + NFS + 'px system-ui'; ctx.font = f; const w = ctx.measureText(l.t).width, a = Math.max(4, Math.min(l.x - w / 2, FW - 4 - w)); if (placed.some(q => a < q[1] + 10 && a + w > q[0] - 10)) continue; placed.push([a, a + w]); txt(l.t, a, ly - 11, '#e8eef5', f, 'left'); }
  // con trỏ: chấm tròn cỡ chấm ga dừng, đứng giữa
  ctx.fillStyle = '#4aa3ff'; ctx.beginPath(); ctx.arc(xc, ly, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(xc, ly, 5, 0, 7); ctx.stroke();

  // nút nhỏ: điện đàm, HUD, toàn màn hình
  // các ô vuông biểu tượng cạnh nhau, dồn sát mép phải: âm thanh, tua, điện đàm (O), toàn màn hình (F11), tạm dừng (Esc)
  const SZ = 44, GAP = 6, nIcons = 4 + (tutLessonActive || !tuaOK() ? 0 : 1), bx0 = FW - 16 - nIcons * SZ - (nIcons - 1) * GAP, by0 = 7;      // hướng dẫn: chỉ điện đàm, toàn màn hình, tạm dừng
  let ix = bx0; const nextX = () => { const x = ix; ix += SZ + GAP; return x; };
  // nút âm thanh: bấm 1 lần xổ thanh âm lượng (kèm nút bật/tắt ù cabin), bấm lần 2 tắt tiếng (loa gạch chéo, nút đỏ), bấm tiếp để bật lại
  const sx = nextX(); iconBtn(sx, by0, SZ, 'sound', !!ui.sndOpen, _t('Âm'), () => { if (!$('snd').checked) { soundSet(true); ui.sndOpen = false; } else if (ui.sndOpen) { soundSet(false); ui.sndOpen = false; } else ui.sndOpen = true; }); btns[btns.length - 1].keep = true;
  volRect = null; if (ui.sndOpen) { const pw = 330, ph = 62, px = sx + SZ - pw, py = by0 + SZ + 8, vol = +$('vol').value, on = $('snd').checked;
    panel(px, py, pw, ph, 'rgba(14,20,28,.96)'); ctx.strokeStyle = '#3b516a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 8); ctx.stroke();
    button(px + 10, py + 12, 86, 38, _t('ù cabin (J)'), () => { cabinSet(!AUD.cabin); }, !!AUD.cabin, '#2a8f5a', 12); btns[btns.length - 1].keep = true; btns.unshift(btns.pop());      // các nút của bảng âm thanh được ưu tiên bấm trước các nút nằm dưới
    const x0 = px + 116, x1 = px + pw - 36, ty = py + 34; volRect = [x0 - 10, py + 10, x1 - x0 + 20, 42];
    ctx.fillStyle = '#243447'; ctx.beginPath(); ctx.roundRect(x0, ty - 4, x1 - x0, 8, 4); ctx.fill(); ctx.fillStyle = on ? '#4aa3ff' : '#6b7684'; ctx.beginPath(); ctx.roundRect(x0, ty - 4, (x1 - x0) * vol / 100, 8, 4); ctx.fill();
    ctx.fillStyle = on ? '#fff' : '#9aa6b2'; ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * vol / 100, ty, 9, 0, 7); ctx.fill(); txt(_t('Âm lượng'), x0, py + 20, '#9fb4c9', '11px system-ui'); txt(vol + '%', x1 + 6, ty + 5, '#e8eef5', 'bold 12px system-ui');
    btns.unshift({ x: volRect[0], y: volRect[1], w: volRect[2], h: volRect[3], fn: () => setVolFromX(clk[0]), keep: true }); }
  if (!tutLessonActive && tuaOK()) iconBtn(nextX(), by0, SZ, 'speed', scale > 1, '', () => { scale = scale === 1 ? 4 : scale === 4 ? 16 : 1; });      // nút tua: bấm để đổi ×1 → ×4 → ×16 → ×1
  iconBtn(nextX(), by0, SZ, 'radio', ui.radio, 'O', () => { ui.radio = !ui.radio; });
  iconBtn(nextX(), by0, SZ, 'full', !!document.fullscreenElement, 'F11', toggleFullscreen);
  iconBtn(nextX(), by0, SZ, 'pause', paused, 'P', () => { paused = !paused; });
}

// cần ATC 4 nấc nằm ngang (mockup docs/mockups/atc_switch.html): tít bên PHẢI = BẬT; trái → phải: CẮT · CHẠY CHẬM 30 · CHỈ BÁO · BẬT. Bấm vào một nấc: đi MỘT nấc về phía đó; phím A hạ nấc, D tăng nấc (xuống CẮT phải xác nhận, tay nắm nhấp nháy đỏ 4 s)
const ATC_COL = ['#c0392b', '#e08a2f', '#d9b32a', '#1f9d63'];
function atcLever(x0, y0, w0, h0, blink) {
  const m = T.atcMode === undefined ? 3 : T.atcMode, gh = !!T.ghost, arm = m === 1 && W.t - T.atcArm <= 4, hot = arm && blink && !gh, col = gh && m === 0 ? '#6f8399' : ATC_COL[m], nar = w0 < 200;
  const nm = [_t('CẮT'), _t('CHẠY CHẬM 30'), _t('CHỈ BÁO'), _t('BẬT')];
  UISkin.well(ctx, x0, y0, w0, h0, 10); ctx.strokeStyle = arm ? (hot ? '#ffd0c8' : '#ff7a6a') : col; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x0, y0, w0, h0, 10); ctx.stroke();
  txt(_t('CẦN ATC'), x0 + 10, y0 + 16, '#9fb4c9', 'bold 11px system-ui'); txt(nar ? 'A · D' : _t('A: hạ nấc · D: tăng nấc'), x0 + w0 - 10, y0 + 16, '#7f93a9', '11px system-ui', 'right');
  const pad = nar ? 16 : 22, step = (w0 - 2 * pad) / 3, nx = i => x0 + pad + i * step, ty = y0 + 34;
  ctx.strokeStyle = '#2a3b4f'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(nx(0), ty); ctx.lineTo(nx(3), ty); ctx.stroke(); ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(nx(3), ty); ctx.lineTo(nx(m), ty); ctx.stroke(); ctx.lineCap = 'butt';
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i === m ? col : '#3b516a'; ctx.beginPath(); ctx.arc(nx(i), ty, 4, 0, 7); ctx.fill(); ctx.fillStyle = ATC_COL[i]; ctx.fillRect(nx(i) - 1, ty - 10, 2, 4); }
  ctx.fillStyle = hot ? '#ff3b3b' : col; ctx.beginPath(); ctx.roundRect(nx(m) - 12, ty - 12, 24, 24, 6); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(nx(m) - 1.5, ty - 7, 3, 14);
  if (!nar) for (let i = 0; i < 4; i++) { let f = 10; ctx.font = 'bold ' + f + 'px system-ui'; while (f > 7 && ctx.measureText(nm[i]).width > step - 2) { f--; ctx.font = 'bold ' + f + 'px system-ui'; } txt(nm[i], nx(i), y0 + h0 - 8, i === m ? '#fff' : '#8aa0b5', 'bold ' + f + 'px system-ui', 'center'); }
  else txt(arm ? _t('BẤM LẠI ĐỂ CẮT') : nm[m], x0 + w0 / 2, y0 + h0 - 8, '#fff', 'bold 11px system-ui', 'center');
  for (let i = 0; i < 4; i++) btns.push({ x: i === 0 ? x0 : nx(i) - step / 2, y: y0, w: i === 0 || i === 3 ? step / 2 + pad : step, h: h0, fn: () => doAct('atcgo', i) });
}

// nút lớn dưới đồng hồ tốc độ (Tốc độ đều, Chạy lùi): sáng khi bật
function wideBtn(x, y, w, h, label, key, on, col, fn) {
  UISkin.btn(ctx, x, y, w, h, 10, on, col);
  let fs = 17; ctx.font = 'bold ' + fs + 'px system-ui'; while (fs > 11 && ctx.measureText(label).width > w - 12) { fs--; ctx.font = 'bold ' + fs + 'px system-ui'; }
  txt(label, x + w / 2, y + h / 2 + 1, on ? '#fff' : '#c7d5e4', 'bold ' + fs + 'px system-ui', 'center'); txt(key, x + w / 2, y + h / 2 + 22, on ? 'rgba(255,255,255,.85)' : '#7f93a9', '12px system-ui', 'center'); btns.push({ x, y, w, h, fn });
}

// ô vuông chỉ có biểu tượng (vẽ bằng nét, không dùng emoji để khỏi lệch giữa các máy)
function iconBtn(x, y, sz, kind, on, key, fn) {
  const muted = kind === 'sound' && !$('snd').checked;      // nút âm thanh: đỏ khi tắt tiếng
  UISkin.btn(ctx, x, y, sz, sz, 8, muted || on, muted ? '#b3342b' : '#2a6fd6');
  const cx = x + sz / 2, cy = y + sz / 2 - 2; ctx.strokeStyle = on || muted ? '#fff' : '#9fb4c9'; ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'radio') { ctx.beginPath(); ctx.roundRect(cx - 12, cy - 10, 24, 17, 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 5, cy + 7); ctx.lineTo(cx - 8, cy + 13); ctx.lineTo(cx + 1, cy + 7); ctx.stroke(); for (const dy of [-4, 1]) { ctx.beginPath(); ctx.moveTo(cx - 7, cy + dy); ctx.lineTo(cx + 7, cy + dy); ctx.stroke(); } }
  else if (kind === 'hud') { ctx.beginPath(); ctx.roundRect(cx - 13, cy - 10, 26, 20, 3); ctx.stroke(); ctx.fillRect(cx - 9, cy - 6, 10, 4); ctx.fillRect(cx - 9, cy + 1, 18, 3); }
  else if (kind === 'sound') { ctx.beginPath(); ctx.moveTo(cx - 12, cy - 4); ctx.lineTo(cx - 6, cy - 4); ctx.lineTo(cx + 1, cy - 11); ctx.lineTo(cx + 1, cy + 11); ctx.lineTo(cx - 6, cy + 4); ctx.lineTo(cx - 12, cy + 4); ctx.closePath(); ctx.fill();
    if (muted) { ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 13, cy - 13); ctx.lineTo(cx + 13, cy + 13); ctx.stroke(); } else { ctx.beginPath(); ctx.arc(cx + 2, cy, 7, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 2, cy, 12, -0.9, 0.9); ctx.stroke(); } }
  else if (kind === 'speed') { txt(_t('×') + scale, cx, cy + 8, on ? '#fff' : '#cfe0f0', 'bold ' + (scale >= 10 ? 19 : 24) + 'px system-ui', 'center'); }
  else if (kind === 'pause') { if (on) { ctx.beginPath(); ctx.moveTo(cx - 7, cy - 11); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx - 7, cy + 11); ctx.closePath(); ctx.fill(); } else { ctx.fillRect(cx - 9, cy - 11, 6, 22); ctx.fillRect(cx + 3, cy - 11, 6, 22); } }
  else { for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(cx + sx * 4, cy + sy * 12); ctx.lineTo(cx + sx * 12, cy + sy * 12); ctx.lineTo(cx + sx * 12, cy + sy * 4); ctx.stroke(); } }
  ctx.lineCap = 'butt'; txt(key, cx, y + sz - 3, on ? '#dbe9ff' : '#7a8ea5', 'bold 9px system-ui', 'center'); btns.push({ x, y, w: sz, h: sz, fn });
}

// ô nút vuông: biểu tượng vẽ bằng nét, nhãn ngắn, phím tắt; sáng khi đang bật
function tileBtn(x, y, s, icon, label, key, on, color, fn) {
  UISkin.btn(ctx, x, y, s, s, 10, on, color);
  const cx = x + s / 2, cy = y + s / 2 - 8, c = on ? '#fff' : '#b6c6d8'; ctx.strokeStyle = c; ctx.fillStyle = c; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ln = (a, b, d, e) => { ctx.beginPath(); ctx.moveTo(cx + a, cy + b); ctx.lineTo(cx + d, cy + e); ctx.stroke(); };
  if (icon === 'door') { ctx.beginPath(); ctx.roundRect(cx - 11, cy - 15, 22, 30, 2); ctx.stroke(); ln(-3, -15, -3, 15); ctx.beginPath(); ctx.arc(cx + 5, cy, 1.8, 0, 7); ctx.fill(); }
  else if (icon === 'cruise') { ctx.beginPath(); ctx.arc(cx, cy + 4, 15, Math.PI * 0.85, Math.PI * 2.15); ctx.stroke(); ln(0, 4, 8, -6); ctx.beginPath(); ctx.arc(cx, cy + 4, 2.4, 0, 7); ctx.fill(); ln(-14, 17, 14, 17); }
  else if (icon === 'wiper') { ctx.beginPath(); ctx.arc(cx - 2, cy + 14, 26, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ln(-2, 14, 11, -9); ln(-2, 14, -10, -9); }
  else if (icon === 'lamp') { ctx.beginPath(); ctx.moveTo(cx - 6, cy - 11); ctx.lineTo(cx + 3, cy - 11); ctx.quadraticCurveTo(cx + 10, cy, cx + 3, cy + 11); ctx.lineTo(cx - 6, cy + 11); ctx.closePath(); ctx.stroke(); for (const dy of [-9, 0, 9]) ln(8, dy, 18, dy * 1.4); }
  else if (icon === 'ack') { ctx.beginPath(); ctx.roundRect(cx - 15, cy - 13, 30, 22, 5); ctx.stroke(); ln(-6, 9, -9, 16); ln(-8, -2, -2, 3); ln(-2, 3, 8, -7); }
  else if (icon === 'rev') { ctx.beginPath(); ctx.roundRect(cx - 15, cy - 13, 30, 26, 5); ctx.stroke(); ln(9, 0, -9, 0); ln(-9, 0, -3, -6); ln(-9, 0, -3, 6); txt('R', cx + 7, cy - 4, c, 'bold 11px system-ui', 'center'); }
  else if (icon === 'pa') { ctx.beginPath(); ctx.moveTo(cx - 14, cy - 5); ctx.lineTo(cx - 5, cy - 5); ctx.lineTo(cx + 9, cy - 14); ctx.lineTo(cx + 9, cy + 14); ctx.lineTo(cx - 5, cy + 5); ctx.lineTo(cx - 14, cy + 5); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(cx + 11, cy, 8, -0.9, 0.9); ctx.stroke(); }
  else if (icon === 'auto') { ctx.beginPath(); ctx.arc(cx, cy, 14, 0.4, Math.PI * 1.4); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, 14, Math.PI * 1.4 + 0.4, Math.PI * 2.4); ctx.stroke(); ln(10, -9, 15, -14); ln(10, -9, 17, -7); ln(-10, 9, -15, 14); ln(-10, 9, -17, 7); }
  else if (icon === 'eb') { const r = 15; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; ctx.lineTo(cx + Math.cos(a) * r * 1.08, cy + Math.sin(a) * r * 1.08); } ctx.closePath(); ctx.stroke(); txt('EB', cx, cy + 5, c, 'bold 13px system-ui', 'center'); }
  else if (icon === 'coast') { ctx.beginPath(); ctx.roundRect(cx - 14, cy - 14, 28, 28, 4); ctx.stroke(); txt('N', cx, cy + 8, c, 'bold 20px system-ui', 'center'); }
  else if (icon === 'horn') { ctx.beginPath(); ctx.roundRect(cx - 15, cy - 5, 9, 10, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx - 6, cy - 5); ctx.lineTo(cx + 8, cy - 14); ctx.lineTo(cx + 8, cy + 14); ctx.lineTo(cx - 6, cy + 5); ctx.closePath(); ctx.stroke(); ln(13, -6, 17, -9); ln(13, 0, 18, 0); ln(13, 6, 17, 9); }
  ctx.lineCap = 'butt'; let lfs = 12; ctx.font = 'bold 12px system-ui'; while (lfs > 9 && ctx.measureText(label).width > s - 6) { lfs--; ctx.font = 'bold ' + lfs + 'px system-ui'; } txt(label, x + s / 2, y + s - 9, on ? '#fff' : '#c0d0e0', 'bold ' + lfs + 'px system-ui', 'center'); txt(key, x + s - 6, y + 13, on ? 'rgba(255,255,255,.8)' : '#7f93a9', '10px system-ui', 'right'); btns.push({ x, y, w: s, h: s, fn });
}


// ---- bảng KIỂM TRA riêng cho 923 Doctor Yellow / E926 East i (chế độ nhiệm vụ): đo, đồ thị từng cảm biến, độ phủ, đánh dấu lỗi, giờ chuyến khách đầu ngày
function drawMissionPanel(x, y, w, h) {
  const Ms = W.mission, S = Sim, kmh = T.v * 3.6, band = S.INSPECT[Ms.veh].band, now = performance.now(), keys = Ms.keys;
  ctx.fillStyle = 'rgba(8,12,18,.84)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.strokeStyle = '#3b516a'; ctx.lineWidth = 1.5; ctx.stroke();
  txt(_t('KIỂM TRA · ') + _vn(S.INSPECT[Ms.veh].name) + (Ms.count > 1 ? _t(' · chặng {0}/{1}', Ms.leg + 1, Ms.count) : ''), x + 14, y + 24, '#ffd24a', 'bold 15px system-ui');
  button(x + w - 118, y + 8, 106, 26, _t('Đánh dấu (K)'), () => doAct('mark'), now - (Ms.markedAt || 0) < 400, '#c9a227');
  // thanh tốc độ với dải đo hợp lệ
  const bx = x + 14, by = y + 46, bw = w - 28, vmax = 300, px = v => bx + bw * Math.min(v, vmax) / vmax; ctx.fillStyle = '#1b2530'; ctx.fillRect(bx, by, bw, 10);
  ctx.fillStyle = 'rgba(76,214,138,.55)'; ctx.fillRect(px(band[0]), by, px(band[1]) - px(band[0]), 10); ctx.fillStyle = '#fff'; ctx.fillRect(px(kmh) - 2, by - 3, 4, 16);
  const inBand = kmh >= band[0] && kmh <= band[1] + 1; txt(_t('{0} km/h · dải đo {1}–{2}', Math.round(kmh), band[0], band[1]), bx, by + 28, !Ms.measure ? '#8aa0b5' : inBand ? '#4cd68a' : '#ffc247', '12px system-ui'); txt(Math.abs(T.a) < 0.25 ? _t('êm') : _t('giật: phép đo giảm'), bx + bw, by + 28, Math.abs(T.a) < 0.25 ? '#4cd68a' : '#ffc247', '12px system-ui', 'right');
  // đồ thị từng cảm biến: 1,5 km gần nhất, gờ ở chỗ lỗi
  // nhiều hơn 5 cảm biến (East i có 8): chia đôi, nửa đầu ở bảng này, nửa sau ở bảng thứ hai bên phải màn hình (cột giữa là hộp HUD và ô lệch giờ)
  const gy0 = y + 88, rh = 52, nL = keys.length > 5 ? Math.ceil(keys.length / 2) : keys.length;
  const sensorRow = (k, i, x, w, gy0) => { const gw = w - 28 - 118, sn = S.SENSORS[k], yy = gy0 + i * rh, a = Ms.rec[k], q = S.measureQ(T, k), cell = Math.max(0, Math.min(Ms.n - 1, Math.floor((T.x - Ms.s0) / 100))), cov = Ms.cov[k].reduce((p, c) => p + c, 0) / Math.max(1, Ms.n);
    txt(sn.name, x + 28, yy + 12,q > 0.3 ? '#fff' : '#7a8ea5', 'bold 12px system-ui'); ctx.fillStyle = q > 0.3 ? '#4cd68a' : '#3b4a5c'; ctx.beginPath(); ctx.arc(x + 20, yy + 8, 4, 0, 7); ctx.fill();      // chấm trạng thái nằm bên trái tên (tên mỗi ngôn ngữ dài khác nhau nên không đặt bên phải)
    const gx = x + 14, gy = yy + 18, gh = 28; ctx.fillStyle = '#10161e'; ctx.fillRect(gx, gy, gw, gh); ctx.strokeStyle = '#243447'; ctx.beginPath(); ctx.moveTo(gx, gy + gh / 2); ctx.lineTo(gx + gw, gy + gh / 2); ctx.stroke();
    const sA = T.x - 1500, last = a.length ? a[a.length - 1] : null; ctx.strokeStyle = q > 0.3 ? '#4aa3ff' : '#4a5a6c'; ctx.lineWidth = 1.3; ctx.beginPath(); let pen = false;
    for (const p of a) { if (p.s < sA) continue; const X = gx + (p.s - sA) / 1500 * gw; if (p.v == null) { pen = false; continue; } const Y = gy + gh / 2 - Math.max(-1, Math.min(1, p.v / (sn.amp * 2))) * gh / 2; if (!pen) { ctx.moveTo(X, Y); pen = true; } else ctx.lineTo(X, Y); } ctx.stroke();
    for (const d of Ms.defects) { if (!d.marked || d.s < sA || d.s > T.x) continue; const X = gx + (d.s - sA) / 1500 * gw; ctx.fillStyle = '#ffd24a'; ctx.fillRect(X - 1, gy, 2, gh); }
    const cur = last && last.v != null && T.x - last.s < 30 ? last.v : null; txt(cur == null ? '—' : (cur >= 0 ? '+' : '') + cur.toFixed(sn.unit === 'm/s²' ? 2 : 1) + ' ' + sn.unit, x + w - 14, yy + 12, cur != null && Math.abs(cur) > sn.amp * 0.9 ? '#ff7a7a' : '#c8d4e2', '12px system-ui', 'right');
    txt(_t('phủ ') + Math.round(cov * 100) + '%', x + w - 14, yy + 34, '#7a8ea5', '11px system-ui', 'right'); ctx.fillStyle = '#1b2530'; ctx.fillRect(x + w - 104, yy + 38, 90, 5); ctx.fillStyle = '#4cd68a'; ctx.fillRect(x + w - 104, yy + 38, 90 * Math.min(1, cov), 5); };
  keys.slice(0, nL).forEach((k, i) => sensorRow(k, i, x, w, gy0));
  if (keys.length > nL) { const x2 = FW - 16 - 496, w2 = 496, n2 = keys.length - nL, h2 = 22 + n2 * rh + 12;      // bảng thứ hai: các cảm biến còn lại
    ctx.fillStyle = 'rgba(8,12,18,.84)'; ctx.beginPath(); ctx.roundRect(x2, y, w2, h2, 10); ctx.fill(); ctx.strokeStyle = '#3b516a'; ctx.lineWidth = 1.5; ctx.stroke();
    keys.slice(nL).forEach((k, i) => sensorRow(k, i, x2, w2, y + 14)); }
  // bản ghi toàn tuyến: độ phủ trung bình từng ô 100 m, ghim vàng = lỗi đã đánh dấu, vạch trắng = vị trí tàu
  const ry = gy0 + nL * rh + 6, rw = w - 28; ctx.fillStyle = '#10161e'; ctx.fillRect(x + 14, ry, rw, 18);
  for (let px_ = 0; px_ < rw; px_++) { const c0 = Math.floor(px_ / rw * Ms.n), c1 = Math.max(c0 + 1, Math.floor((px_ + 1) / rw * Ms.n)); let s = 0, m = 0; for (let c = c0; c < c1 && c < Ms.n; c++) { for (const k of keys) s += Ms.cov[k][c]; m += keys.length; } s = m ? s / m : 0; if (s > 0.02) { ctx.fillStyle = `rgba(76,214,138,${0.25 + 0.75 * s})`; ctx.fillRect(x + 14 + px_, ry, 1, 18); } }      // mỗi cột điểm ảnh lấy trung bình các ô 100 m rơi vào cột đó (tuyến dài hơn số điểm ảnh)
  for (const d of Ms.defects) if (d.marked) { ctx.fillStyle = '#ffd24a'; ctx.fillRect(x + 14 + (d.s - Ms.s0) / (Ms.s1 - Ms.s0) * rw - 1, ry - 3, 3, 24); }
  ctx.fillStyle = '#fff'; ctx.fillRect(x + 14 + Math.max(0, Math.min(1, (T.x - Ms.s0) / (Ms.s1 - Ms.s0))) * rw - 1, ry - 4, 3, 26);
  const seen = Ms.defects.filter(d => d.seen).length, marked = Ms.defects.filter(d => d.marked).length;
  txt(_t('Phát hiện {0} · đã đánh dấu {1} · đánh dấu sai {2}', seen, marked, Ms.falseMarks), x + 14, ry + 38, '#c8d4e2', '12px system-ui');
  if (Ms.flash && W.t - Ms.flash.t < 10) txt('▲ ' + Ms.flash.text + _t(' — bấm K để đánh dấu'), x + 14, ry + 56, Math.floor(now / 250) % 2 ? '#ffd24a' : '#ffb347', 'bold 12px system-ui');
  const nf = Ms.nextFirst; if (nf) { const m = nf.margin, tt = Math.max(0, m); txt(_t('Chuyến khách đầu ngày qua ') + nf.name + ': ' + (m >= 0 ? _t('còn ') + Math.floor(tt / 3600) + 'h' + String(Math.floor(tt % 3600 / 60)).padStart(2, '0') + 'm' : _t('ĐÃ QUÁ GIỜ')), x + 14, ry + 76, m < 0 ? '#ff5a5a' : m < 600 ? '#ff9a4a' : m < 1800 ? '#ffc247' : '#8aa0b5', 'bold 12px system-ui'); }
}

function drawFull() {
  const PY = DASH_Y + 14, PH = FH - PY - 14;
  btns = []; curOX = 0; tileSlots = 1; ctx.clearRect(0, 0, FW, FH); ctx.fillStyle = '#0b0f14'; ctx.fillRect(0, 0, FW, FH);
  if (!W) { txt(_t('Mở menu chính để chọn chuyến, hoặc vào Học lái.'), FW / 2, FH / 2, '#8aa0b5', '24px system-ui', 'center'); return; }
  // tên hầm hiển thị: tiếng Nhật giữ chữ Hán; tiếng Anh/Việt "Hakkoda (八甲田)", "Shiroishi No. 2 (第2白石)"; hầm chưa có romaji (cách đọc chưa chắc) hiện chữ Hán
  const tunnelLabel = nm => { if (window.I18N && window.I18N.lang === 'ja') return nm; const m = /^第(\d+)(.+)$/.exec(nm), base = (m ? m[2] : nm).replace(/[（(].*$/, ''), rom = window.TUNNEL_ROM && window.TUNNEL_ROM[base]; return rom ? rom + (m ? ' No. ' + m[1] : '') + ' (' + (m ? '第' + m[1] : '') + base + ')' : nm; };      // 上野(上野地下駅): bỏ phần trong ngoặc khi tra romaji
  const blink = Math.floor(performance.now() / 400) % 2 === 0, M = T.M, j = T.phase === 'dwell' ? T.k : Sim.nextTarget(T), d = M[j].s - T.x, pend = W.pending.filter(m => !m.done).length;
  // ---- khung chính + hai khung phụ: khung thứ nhất nằm trong bảng điều khiển (bên trái đồng hồ tốc độ), khung thứ hai ở góc trên phải
  drawViewIn(ui.main, MAIN_R[0], MAIN_R[1], MAIN_R[2], MAIN_R[3]);
  const others = VIEWS.filter(v => v !== ui.main), tileTag = (t, x, y, w) => { let fs = 14; ctx.font = fs + 'px system-ui'; while (fs > 10 && ctx.measureText(t).width > w - 20) { fs--; ctx.font = fs + 'px system-ui'; } const tw = Math.min(w, Math.ceil(ctx.measureText(t).width) + 20); ctx.fillStyle = 'rgba(0,0,0,.62)'; ctx.fillRect(x, y, tw, 26); txt(t, x + 10, y + 18, '#dcebf8', fs + 'px system-ui'); },      // nhãn hướng dẫn trên các ô phụ: chữ to hơn, rộng theo độ dài chữ của từng ngôn ngữ (thu nhỏ chữ nếu ô quá hẹp)
    slotLabel = (v, x, y, w) => { if (v === 'top' || v === 'winL' || v === 'winR') return; tileTag(VNAME[v] + _t(' · bấm để phóng to'), x, y, w); };
  // ô góc trên phải: bản đồ toàn quốc bám theo tàu ta; khi bản đồ toàn quốc đang là khung chính thì ô này hiện góc nhìn lái tàu hiện tại; bấm hoặc phím D để hoán đổi
  const drawNatTile = () => { const [x, y, w, h] = ui.focus ? SLOT_NAT : SLOT_NATP; if (ui.focus) panel(x - 4, y - 4, w + 8, h + 8, 'rgba(8,12,18,.85)'); tileView('nat', ui.nat ? ui.main : 'nat', x, y, w, h); tileTag((ui.nat ? VNAME[ui.main] : _t('BẢN ĐỒ TOÀN QUỐC')) + _t(' · bấm hoặc M để hoán đổi'), x, y, w); btns.push({ x, y, w, h, fn: () => { ui.nat = !ui.nat; } }); };
  if (!ui.nat && ui.focus) drawNatTile();
  // ---- điện đàm
  if (!ui.focus && ui.radio) drawRadioFull(16, 72, 496, 340);
  if (W.mission && !ui.focus && !ui.radio) { const nk = W.mission.keys.length, nL = nk > 5 ? Math.ceil(nk / 2) : nk; drawMissionPanel(16, 72, 520, 450 + (nL - 5) * 52); }      // bảng cao theo số hàng cảm biến của nửa trái
  // ---- hộp HUD giữa phía trên
  { const lines = [], cols = []; let barFrac = null;
    const nm = M[j].name;
    if (T.phase === 'run') { lines.push(nm + '  ·  ' + (d >= 0 ? _t('còn ') + (d >= 1000 ? (d / 1000).toFixed(2) + ' km' : Math.round(d) + ' m') + _t(' tới vạch') : _t('QUÁ VẠCH ') + (-d).toFixed(1) + ' m')); cols.push(Math.abs(d) < 60 ? '#fff' : '#dbe6f2'); barFrac = clamp01(1 - d / 1500);
      { const ps = M.find((m, q) => q !== j && !m.stop && (x => x > -500 && x < T.veh.len + 100)(T.x - (m.sOrig !== undefined ? m.sOrig : m.s))); if (ps) { lines.push(_t('Đang thông qua ga {0}', ps.name)); cols.push('#ffd88a'); } }      // đầu tàu cách ga thông qua < 500 m trước đến hết thân tàu qua ga
      { const tn = Sim.tunnelAt(W, T.x, T.veh.len); if (tn && tn.name) { const ln = tn.len >= 1000 ? (tn.len / 1000).toFixed(1) + ' km' : Math.round(tn.len) + ' m'; lines.push(_t('Đang thông qua hầm {0} (dài {1})', tunnelLabel(tn.name), ln)); cols.push('#9fc3ff'); } }      // có phần thân tàu trong một hầm có tên (kể cả hầm rất ngắn; hầm chưa có tên thì không hiện): tên hầm (tên Nhật theo bảng 西川紀明) và chiều dài
      if (W.diff.hint >= 1 && d > 0 && d < 9000) { const left = d - T.v * T.v / (2 * 0.55); lines.push(left > 30 ? _t('Gợi ý: bắt đầu phanh sau ~') + Math.round(left) + ' m' + (W.diff.hint >= 2 && T.v > 1 ? _t(' · nấc cần B') + Math.max(1, Math.min(7, Math.ceil(T.v * T.v / (2 * Math.max(d, 1)) / 0.75 * 7))) : '') : _t('Gợi ý: PHANH ngay')); cols.push(left > 30 ? '#9fc3ff' : '#ff8a4a'); }
      const tz = Sim.turnoutZones(T).find(z => z.s1 > T.x); if (tz) { lines.push(T.x < tz.s0 ? _t('Ghi {0} km/h sau {1} m', Math.round(tz.v * 3.6), Math.round(tz.s0 - T.x)) : _t('Đang qua ghi · ≤ ') + Math.round(tz.v * 3.6) + ' km/h'); cols.push('#ffc247'); } }
    else if (T.phase === 'dwell') { const e = -d; lines.push(nm + _t('  ·  LỆCH VẠCH ') + (e >= 0 ? '+' : '') + e.toFixed(2) + ' m'); cols.push('#fff');
      const mk = M[T.k], dep = mk.dep != null ? mk.dep : 0, hold = T.holds[T.k]; if (!W.mission && !W.ghost) { lines.push(_t('Cửa: ') + (T.door === 'open' ? _t('MỞ (đỗ ') + Math.round(T.dwellT) + ' s)' : T.door === 'opening' ? _t('ĐANG MỞ') : T.door === 'closing' ? _t('ĐANG ĐÓNG') : _t('ĐÃ ĐÓNG → kéo cần')) + _t(' · KH đi ') + hhmm(W.trip.t0 + dep) + (hold && hold > dep ? _t(' (giữ tới ') + hhmm(W.trip.t0 + hold) + ')' : '')); cols.push(T.door === 'closed' ? '#4cd68a' : '#ffc247'); }
      const nx = Sim.passersAt(W, T.k).filter(p => p.t - W.t > -8).sort((a, b) => a.t - b.t)[0]; if (nx) { const dt = nx.t - W.t; lines.push(dt > 4.5 ? nx.label + _t(' thông qua đường thông qua sau ') + Math.round(dt) + ' s' : nx.label + _t(' ĐANG THÔNG QUA')); cols.push('#ffd88a'); } }
    if (!W.ghost) { const delay = W.t - Sim.plannedTime(T), hw = 560, hx = (FW - hw) / 2 + hw + 12, hy = TOPH + 14, col = Math.abs(delay) <= 15 ? '#4cd68a' : delay > 0 ? '#ff6464' : '#ffc247';      // lệch giờ: ngay bên phải hộp "còn xx km tới vạch"
      ctx.fillStyle = 'rgba(8,12,18,.62)'; ctx.beginPath(); ctx.roundRect(hx, hy, 150, 48, 8); ctx.fill();
      txt((delay >= 0 ? '+' : '') + Math.round(delay) + ' s' + (T.started ? '' : _t(' (chưa chạy)')), hx + 12, hy + 26, col, 'bold 18px system-ui'); txt(_t('lệch kế hoạch'), hx + 12, hy + 41, '#7a8ea5', '10px system-ui'); }
    if (lines.length && !tutLessonActive) { const hw = 560, hx = (FW - hw) / 2, hy = TOPH + 14, hh = lines.length * 22 + 14; ctx.fillStyle = 'rgba(8,12,18,.62)'; ctx.beginPath(); ctx.roundRect(hx, hy, hw, hh, 8); ctx.fill();
      lines.forEach((l, i) => txt(l, hx + 14, hy + 24 + i * 22, cols[i], (i === 0 ? 'bold 16px' : '13px') + ' system-ui'));
      if (barFrac !== null) { ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(hx + hw - 84, hy + 12, 70, 6); ctx.fillStyle = '#4aa3ff'; ctx.fillRect(hx + hw - 84, hy + 12, 70 * barFrac, 6); } } }
  // ---- bảng điều khiển phía dưới
  { const g = ctx.createLinearGradient(0, DASH_Y, 0, FH); g.addColorStop(0, '#0d1319'); g.addColorStop(1, '#070a0e'); ctx.fillStyle = g; ctx.fillRect(0, DASH_Y, FW, FH - DASH_Y); ctx.fillStyle = '#2a3b4f'; ctx.fillRect(0, DASH_Y, FW, 3); }
  const GX = ui.focus ? 0 : 468;        // nút điều khiển nằm sát mép trái (rộng 460 + khe 8); chế độ tập trung không có khối này nên các khối khác về sát trái
  lever(12 + GX, PY, 119, PH, 'bk'); lever(557 + GX, PY, 119, PH, 'pw');      // cần phanh bên trái, cần ga bên phải
  // bảng trái: khung phụ (bản đồ nhỏ) + công tắc ATC ngay dưới
  const showView = id => ui.main === id ? 'front' : id;      // ô cố định: ô nào đang là khung chính thì hiện lại buồng lái phía trước
  const pickView = id => { ui.main = ui.main === id ? 'cab' : id; };
  if (!ui.focus) { panel(1152, PY, 300, PH); const [x, y, w, h] = SLOT_DASH, v = showView('top'); tileView('dash', v, x, y, w, h); slotLabel(v, x, y, w); btns.push({ x, y, w, h, fn: () => pickView('top') }); atcLever(1160, PY + 300, 284, 66, blink);
    panel(1460, PY, 448, PH); drawNatTile(); [['winL', 1468, PY + 252, 212, 112], ['winR', 1688, PY + 252, 212, 112]].forEach(([id, xx, yy, ww, hh], i) => { const v2 = showView(id); tileView('cam' + i, v2, xx, yy, ww, hh); slotLabel(v2, xx, yy, ww); btns.push({ x: xx, y: yy, w: ww, h: hh, fn: () => pickView(id) }); }); }
  // đồng hồ tốc độ (lệch trái); bốn đồng hồ nhỏ xếp dọc bên phải; Tốc độ đều / Chạy lùi ngay dưới đồng hồ (rộng bằng đồng hồ). Mockup: docs/mockups/cab_panel.html
  panel(139 + GX, PY, 410, PH); bigDial(283 + GX, PY + 150, 125, blink);
  { const by = PY + 300, bh = 66, bw = ui.focus ? 119 : 121, bx = ui.focus ? 155 + GX + 129 : 283 + GX - 125;      // chế độ tập trung: nút ATC chiếm đầu hàng, hai nút này nằm kế bên
    wideBtn(bx, by, bw, bh, _t('Tốc độ đều'), 'C', T.cs, '#2a8fa0', () => doAct('cs')); wideBtn(bx + bw + 8, by, bw, bh, _t('Chạy lùi'), 'B', !!T.rev, '#d64a4a', () => doAct('rev')); }
  if (!ui.focus) { const Ft = T.f >= 0 ? T.f * Sim.tractiveOf(T, T.v) : 0, amps = T.f >= 0 ? Ft * T.v / 25000 : -(Math.min(1.4, -T.f) / 1.4) * Math.min(500, T.v * 3.6 * 2.2), bar = (T.f < 0 ? Math.min(1.4, -T.f) / 1.4 : 0) * 5, tc = Math.min(1, Math.max(0, T.bt)) * 600, gx = 484 + GX, gy = i => PY + 40 + i * 94;
    miniGauge(gx, gy(0), 28, amps, -500, 900, _t('Dòng kéo'), Math.round(amps) + ' A', amps < 0 ? '#4cd68a' : '#4aa3ff', [-500, 0, 400, 900], true);
    miniGauge(gx, gy(1), 28, bar, 0, 5, _t('Áp phanh'), bar.toFixed(1) + ' bar', bar > 3.5 ? '#ff8a4a' : '#ffc247', [0, 2.5, 5], true);
    miniGauge(gx, gy(2), 28, T.a, -1.2, 0.8, _t('Gia tốc'), (T.a >= 0 ? '+' : '') + T.a.toFixed(2), T.a < -0.05 ? '#ff8a4a' : '#4aa3ff', [-1, -0.5, 0, 0.5], true);
    miniGauge(gx, gy(3), 28, tc, 0, 600, _t('Nhiệt phanh'), Math.round(tc) + ' °C', T.bt > 0.8 ? '#ff5a5a' : T.bt > 0.5 ? '#ffc247' : '#4cd68a', [0, 300, 600], true); }      // nhiệt phanh: thang quy đổi 0–1 → 0–600 °C
  else atcLever(155 + GX, PY + 300, 120, 66, blink);
  // hàng nút điều khiển (5 nút) + TIMS hai dòng (số toa ghi trong ô) + tải khách, điện, độ êm
  if (!ui.focus) { const PX = 12, PW = 460; panel(PX, PY, PW, PH); txt(_t('NÚT ĐIỀU KHIỂN'), PX + PW / 2, PY + 22, '#fff', 'bold 14px system-ui', 'center');
    const lampLab = { auto: _t('Tự động'), on: _t('Bật'), off: _t('Tắt') }[T.lamp], tl = [
      ['wiper', _t('Gạt mưa'), 'V', () => doAct('wiper'), T.wiper, '#2a6fd6'], ['lamp', _t('Đèn: ') + lampLab, 'L', () => doAct('lamp'), T.lamp !== 'auto', '#c9a227'],
      ['horn', _t('Còi'), 'H', () => doAct('horn'), T.horn > 0, '#c9a227'], ['ack', _t('Nhắc lệnh'), 'Y', () => doAct('ack'), pend > 0 && blink, '#c9a227'], ['auto', _t('Tự lái'), 'T', () => doAct('auto'), auto, '#2a6fd6']], TS = 82, TG = 6;
    (tutLessonActive ? tl.filter(t => t[0] !== 'auto') : tl.filter(t => t[0] !== 'auto' || autoOK())).forEach((t, i) => tileBtn(PX + 12 + i * (TS + TG), PY + 36, TS, t[0], t[1], t[2], t[4], t[5], t[3]));
    const ty = PY + 36 + TS + 12; ctx.fillStyle = '#243447'; ctx.fillRect(PX + 12, ty - 6, PW - 24, 1); txt(_t('TIMS (trạng thái xe)'), PX + 12, ty + 14, '#9fb4c9', 'bold 13px system-ui');
    const faultCars = new Set(W.faults.map(f => f.car)), nc = T.veh.cars, per = 9, cw = (PW - 24) / per, chh = 34;
    for (let c = 1; c <= nc; c++) { const r = Math.floor((c - 1) / per), x = PX + 12 + ((c - 1) % per) * cw, y = ty + 24 + r * (chh + 6), bad = faultCars.has(c), yel = !bad && T.phase === 'dwell' && T.door !== 'closed';      // vàng (chữ đen): cửa mở/đang đóng; xanh hoặc đỏ (chữ trắng): đã đóng / toa lỗi
      ctx.fillStyle = bad ? '#d94a4a' : yel ? '#ffc247' : '#2f9a60'; ctx.beginPath(); ctx.roundRect(x, y, cw - 4, chh, 4); ctx.fill(); txt(c, x + (cw - 4) / 2, y + chh / 2 + 6, yel ? '#101010' : '#fff', 'bold 17px system-ui', 'center'); }
    const mass = Sim.massOf(T), rows = (W.mission || T.noPax ? [] : [[_t('Tải khách'), Math.round(T.load * 100) + '% (' + Math.round(mass / 1000) + ' t)']]).concat([[_t('Điện'), Math.round(T.kwh) + _t(' kWh (hoàn ') + Math.round(T.regen) + ')'], [_t('Độ êm'), _t('{0}/100 · ATC phanh {1} lần', Math.max(0, Math.round(100 - T.comfort * W.diff.comfortK)), T.atcCount)]]), yy0 = ty + 24 + 2 * (chh + 6) + 8;
    rows.forEach((r, i) => { txt(r[0], PX + 12, yy0 + i * 28 + 18, '#9fb4c9', '17px system-ui'); txt(r[1], PX + PW - 12, yy0 + i * 28 + 18, '#dbe6f2', '17px system-ui', 'right'); }); }
  // đang ở buồng lái tàu khác (chế độ tự do): các bộ điều khiển bị khoá, làm mờ để nhận ra
  if (foreignOn()) { ctx.fillStyle = 'rgba(8,12,18,.5)'; ctx.fillRect(12 + GX, PY, 119, PH); ctx.fillRect(557 + GX, PY, 119, PH);
    if (!ui.focus) { ctx.fillRect(12, PY + 30, 460, 94); ctx.fillRect(1160, PY + 300, 284, 66); } else ctx.fillRect(155 + GX, PY + 300, 120, 66);
    ctx.fillRect(ui.focus ? 155 + GX + 129 : 158 + GX, PY + 300, 250, 66);
    const bt = _t('ĐANG Ở BUỒNG LÁI {0} · tự lái cố định, không điều khiển được', W.trip.label), bl = _t('Quay về tàu của bạn'); ctx.font = 'bold 13px system-ui'; const tw0 = ctx.measureText(bt).width, bw = Math.ceil(ctx.measureText(bl).width) + 52, tw = Math.min(FW - 40, tw0 + bw + 40), bx0 = (FW - tw) / 2, by0 = DASH_Y - 38;
    ctx.fillStyle = 'rgba(8,12,18,.86)'; ctx.beginPath(); ctx.roundRect(bx0, by0, tw, 32, 6); ctx.fill(); ctx.strokeStyle = '#4aa3ff'; ctx.lineWidth = 1; ctx.stroke(); txt(bt, bx0 + 14, by0 + 21, '#cfe6ff', 'bold 13px system-ui'); button(bx0 + tw - bw - 4, by0 + 4, bw, 24, bl, backHome, true, '#2a8f5a', 12, 'back', true); }
  // ---- lớp phủ: quyết định điều độ, hướng dẫn, chưa chạy, kết thúc, cảnh báo viền
  if (W.decision) { const dd = W.decision, left = Math.max(0, dd.timeout - (W.t - dd.t0)); ctx.fillStyle = 'rgba(40,30,8,.96)'; ctx.strokeStyle = '#ffc247'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(560, 210, 800, 70, 10); ctx.fill(); ctx.stroke();
    txt(dd.text, 576, 234, '#ffe9b0', 'bold 14px system-ui'); txt(_t('Còn ') + Math.ceil(left) + ' s', 1340, 234, '#ffc247', 'bold 13px system-ui', 'right'); button(576, 248, 170, 24, dd.a.label, () => doAct('ack'), true, '#2a8f5a'); button(756, 248, 170, 24, dd.b.label, () => doAct('no'), true, '#8f3a3a'); }
  if (tutLessonActive) { const ty = (ui.radio && !ui.focus ? 72 + 340 : 72) + 12; Tutorial.draw(ctx, 16, ty, 496, W, T, Math.min(DASH_Y - 12 - ty, 300)); }      // ô hướng dẫn: ngay dưới khung điện đàm (cùng bề rộng), cách điện đàm và bảng điều khiển 12 px
  if (T.finished && tutLessonActive) { cutBtnsUnder(700, 250, 520, 190); drawTutEnd(); }
  else if (T.finished) { const es = endShow();      // đứng yên ở ga cuối 3 s rồi mờ dần sang bảng điểm
    if (es.show) { if (endCockpitOK()) { cutBtnsUnder(0, 0, FW, FH); endPage === 0 ? drawEndCockpit() : drawEndSummary(); } else { cutBtnsUnder(410, 166, 1100, 788); ctx.save(); ctx.translate(400, 60); curOX = 400; curOY = 60; drawEnd(); ctx.restore(); curOX = 0; curOY = 0; } }
    if (es.a > 0) { ctx.fillStyle = 'rgba(5,8,12,' + es.a.toFixed(3) + ')'; ctx.fillRect(0, 0, FW, FH); } }
  if (T.dm && T.dm.stage >= 1 && !T.ghost) { const urgent = T.dm.stage === 2; if (!urgent || blink) { ctx.strokeStyle = urgent ? 'rgba(255,60,60,.9)' : 'rgba(255,194,71,.85)'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, FW - 8, FH - 8); } ctx.fillStyle = urgent ? 'rgba(150,20,20,.92)' : 'rgba(80,60,10,.92)'; ctx.beginPath(); ctx.roundRect(FW / 2 - 260, 96, 520, 34, 8); ctx.fill(); txt(urgent ? _t('BẤM Y ĐỂ XÁC NHẬN · tự vào EB sau {0} s', Math.max(0, Math.ceil(10 - T.dm.t))) : _t('Xác nhận lái tàu: bấm Y'), FW / 2, 118, '#fff', 'bold 16px system-ui', 'center'); }
  if (T.atcWarn && blink && !T.ghost) { ctx.strokeStyle = 'rgba(255,194,71,.85)'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, FW - 8, FH - 8); } else if (T.atcOn === false && blink && !T.ghost) { ctx.strokeStyle = 'rgba(255,60,60,.85)'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, FW - 8, FH - 8); } else if (T.cut) { ctx.strokeStyle = 'rgba(154,90,214,.8)'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, FW - 8, FH - 8); }
  if (ui.nat) { btns = btns.filter(b => !(b.x + b.w / 2 > MAIN_R[0] && b.x + b.w / 2 < MAIN_R[0] + MAIN_R[2] && b.y + b.h / 2 > MAIN_R[1] && b.y + b.h / 2 < MAIN_R[1] + MAIN_R[3]));      // bản đồ toàn quốc phủ kín khung chính, che cả các lớp phủ và nút bên dưới
   ctx.save(); ctx.beginPath(); ctx.rect(MAIN_R[0], MAIN_R[1], MAIN_R[2], MAIN_R[3]); ctx.clip(); NatMap.draw(ctx, MAIN_R[0], MAIN_R[1], MAIN_R[2], MAIN_R[3], mapW(), mapT(), { txt, button, checkin: t => checkinTrain(t), pick: mapPick, enter: cabOK() ? t => enterCab(t) : null, devGo: devOK() ? c => devTeleport(c) : null, back: foreignOn() ? backHome : null, close: () => { ui.nat = false; }, save: v => { try { Store.setting('natLight', v ? 1 : 0); } catch (e) { } } }); ctx.restore(); drawCabTip(); if (ui.focus) drawNatTile(); }
  drawTopBar(blink);
}
// màn kết thúc rút gọn của hướng dẫn: chỉ kết quả và hai nút (chạy lại bài / bài kế)
// gợi ý một lần khi mở bản đồ toàn quốc ở chế độ tự do: cách ngó buồng lái tàu khác (ẩn khi bấm "Đã hiểu" hoặc sau lần vào buồng lái đầu tiên; nhớ trong hồ sơ)
function drawCabTip() {
  if (!(recipe && recipe.free) || foreignOn() || Store.setting('tipCab')) return;
  const bw = 820, tx = _t('Mẹo: bấm một tàu trên bản đồ rồi chọn "Vào buồng lái" để ngó buồng lái tàu đó. Muốn về tàu của mình, bấm nút "Quay về tàu của bạn" phía trên bảng điều khiển hoặc bấm tàu của bạn trên bản đồ.'), bt = _t('Đã hiểu');
  ctx.save(); ctx.font = '16px system-ui'; const lines = Tutorial.wrapLines(ctx, tx, bw - 190), bh = Math.max(56, lines.length * 22 + 24), x = (FW - bw) / 2, y = DASH_Y - bh - 14;
  ctx.fillStyle = 'rgba(14,22,34,.94)'; ctx.strokeStyle = '#4aa3ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8eef5'; ctx.textAlign = 'left'; lines.forEach((l, i) => ctx.fillText(l, x + 16, y + 28 + i * 22)); ctx.restore();
  button(x + bw - 150, y + (bh - 34) / 2, 134, 34, bt, () => { try { Store.setting('tipCab', 1); } catch (e) { } }, true, '#2a6fd6', 13, null, true);      // gợi ý nằm trên bản đồ toàn quốc: không có đèn nhỏ
}
// màn kết thúc phủ lên buồng lái: bỏ các vùng bấm của buồng lái nằm dưới hộp, nếu không bấm vào nút tổng kết có thể trúng nút phía sau (vùng bấm được duyệt theo thứ tự đăng ký)
function cutBtnsUnder(x, y, w, h) { btns = btns.filter(b => !(b.x < x + w && b.x + b.w > x && b.y < y + h && b.y + b.h > y)); }
function drawTutEnd() {
  const sc = Sim.score(T, W), x = (FW - 520) / 2, y = 250, S = Tutorial.S, L = Tutorial.LESSONS[S.lesson], nxt = S.lesson + 1 < Tutorial.LESSONS.length ? S.lesson + 1 : -1;
  ctx.fillStyle = 'rgba(8,12,18,.94)'; ctx.strokeStyle = T.failed ? '#ff6464' : '#4cd68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(x, y, 520, 190, 12); ctx.fill(); ctx.stroke();
  txt(T.failed ? (T.collision ? _t('VA CHẠM: kết thúc chuyến') : _t('Chuyến không đạt')) : _t('Xong {0}', L.title), x + 260, y + 40, '#fff', 'bold 20px system-ui', 'center');
  txt(_t('Điểm chuyến ') + sc.final + _t(' · thời gian chạy ') + fmt(endT != null ? endT : W.t), x + 260, y + 68, '#9fb4c9', '14px system-ui', 'center');
  button(x + 40, y + 110, 200, 40, _t('Làm lại bài (R)'), () => startLesson(S.lesson), true, '#2a6fd6');
  if (nxt >= 0) button(x + 280, y + 110, 200, 40, _t('Bài kế tiếp →'), () => startLesson(nxt), true, '#2a8f5a'); }

const clamp01 = x => Math.max(0, Math.min(1, x));
