// Bầu trời dùng chung cho buồng lái (cabview.js backdrop) và cửa sổ hành khách (winview.js).
// Gồm: gradient 3 màu theo mốc giờ, quầng cam chân trời quanh hướng mặt trời, hai lớp mây trôi (ảnh dựng sẵn, cuộn theo phương vị),
// mặt trời có quầng, mặt trăng có pha, sao lấp lánh, dải ngân hà mờ. Chỉ là lớp vẽ nền: không đụng tới sim, bố trí ga hay đường ray.
// Mọi con số màu/giờ là [I] (dựng từ mockup prototype/drive/_sky_mock.html, chưa đối chiếu ảnh thật). Phương vị mặt trời là xấp xỉ:
// phía nam lúc 12:00, quay 15°/giờ, độ cao tối đa 58° (không tính mùa và vĩ độ).
// Phương vị nhìn: cabview = hướng chạy của tàu (layout.js bearingAt); winview = hướng chạy ∓ 90° (cửa sổ trái/phải), có đảo trục khi vẽ cửa sổ phải.
(function (root) {
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix = (A, B, t) => [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)];
  const rgb = (c, a) => a === undefined ? 'rgb(' + Math.round(clamp(c[0], 0, 255)) + ',' + Math.round(clamp(c[1], 0, 255)) + ',' + Math.round(clamp(c[2], 0, 255)) + ')' : 'rgba(' + Math.round(clamp(c[0], 0, 255)) + ',' + Math.round(clamp(c[1], 0, 255)) + ',' + Math.round(clamp(c[2], 0, 255)) + ',' + a + ')';
  const hs = (n, s) => { const x = Math.sin(n * 127.1 + (s || 0) * 311.7) * 43758.5453; return x - Math.floor(x); };
  const wrap = a => (((a + 180) % 360) + 360) % 360 - 180;

  // [giờ, đỉnh, giữa, chân trời]
  const KF = [
    [0, [4, 8, 22], [8, 14, 34], [16, 26, 52]], [4.4, [6, 11, 30], [18, 26, 56], [36, 46, 82]],
    [5.5, [30, 40, 84], [110, 90, 130], [240, 150, 110]], [6.3, [70, 120, 190], [170, 170, 200], [250, 190, 140]],
    [8, [86, 150, 220], [150, 195, 235], [205, 225, 242]], [12, [60, 128, 210], [130, 182, 232], [196, 222, 244]],
    [16, [70, 134, 210], [140, 186, 232], [205, 224, 242]], [17.3, [80, 120, 190], [200, 170, 170], [250, 200, 140]],
    [18, [60, 70, 140], [200, 110, 120], [255, 140, 80]], [18.8, [30, 36, 86], [110, 70, 110], [220, 100, 80]],
    [19.8, [10, 16, 42], [24, 30, 66], [60, 50, 90]], [21.5, [4, 8, 22], [8, 14, 34], [16, 26, 52]], [24, [4, 8, 22], [8, 14, 34], [16, 26, 52]]];
  function skyAt(h) {
    h = ((h % 24) + 24) % 24; let i = 0; while (i < KF.length - 2 && KF[i + 1][0] <= h) i++;
    const a = KF[i], b = KF[i + 1], t = sm(a[0], b[0], h);
    return { top: mix(a[1], b[1], t), mid: mix(a[2], b[2], t), hor: mix(a[3], b[3], t) };
  }
  const wxOf = (rain, snow) => rain ? 0.9 : snow ? 0.7 : 0;
  function grade(c, wxv, rain, snow) { const L = (c[0] + c[1] + c[2]) / 3, g = mix(c, [L, L, L * 1.04], 0.75 * wxv), m = rain ? 0.7 : snow ? 1.12 : 1; return [g[0] * m, g[1] * m, g[2] * m]; }
  // màu chân trời chưa pha thời tiết, dùng cho sương mù kéo xuống mặt đất xa
  function horStr(hour) { return rgb(skyAt(hour).hor); }

  // ---- mây: ảnh dựng sẵn 360° = TWD px (8 px/độ), cuộn ngang theo phương vị
  const TWO = 2880, TWD = 1440, PXD = TWD / 360, TH = 130, tiles = new Map();      // ảnh mây độ phân giải một nửa (mây mềm nên không lộ); toạ độ dựng đám mây giữ hệ 2880 × 260
  // lớp mây đã ghép và tô màu, giữ lại theo cỡ khung: dựng ở nửa độ phân giải, làm mới ~15 lần/giây (mây trôi rất chậm), dựng lại ngay khi hướng nhìn/giờ/thời tiết đổi
  const CLOUD_K = 0.5, CLOUD_MS = 66, bufs = new Map();
  let spShade = null, spLight = null;
  function sprites() {
    if (spShade) return;
    const mk = (r0, r1, c0, c1, c2) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, c0); if (c1) q.addColorStop(0.6, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return c; };
    spShade = mk(0, 1, 'rgba(120,130,150,.75)', null, 'rgba(120,130,150,0)');
    spLight = mk(0, 1, 'rgba(255,255,255,.95)', 'rgba(255,255,255,.55)', 'rgba(255,255,255,0)');
  }
  function genTile(layer, cover) {
    sprites();
    const c = document.createElement('canvas'); c.width = TWD; c.height = TH; const g = c.getContext('2d'); g.scale(0.5, 0.5);
    const N = layer ? 210 : 320, thin = !layer;
    for (let i = 0; i < N; i++) {
      if (hs(i, layer + 9) > cover) continue;
      const cx = hs(i, layer + 1) * TWO, cy = thin ? 30 + hs(i, layer + 2) * 100 : 70 + hs(i, layer + 2) * 150, np = thin ? 4 + (hs(i, 3) * 5 | 0) : 6 + (hs(i, 3) * 8 | 0), sz = thin ? 9 + hs(i, 4) * 14 : 22 + hs(i, 4) * 34, el = thin ? 3.2 : 1.7;
      for (let p = 0; p < np; p++) {
        const px = cx + (hs(i * 13 + p, 5) - 0.5) * sz * el * 3.2, py = cy + (hs(i * 13 + p, 6) - 0.5) * sz * (thin ? 0.6 : 1.1), r = sz * (0.55 + hs(i * 13 + p, 7) * 0.7);
        for (const o of [0, TWO, -TWO]) {
          const x = px + o; if (x < -r * el * 2 || x > TWO + r * el * 2) continue;
          g.drawImage(spShade, x - r * el, py + r * 0.28 - r, 2 * r * el, 2 * r);
          g.drawImage(spLight, x - r * 0.9 * el, py - r * 0.1 - r * 0.9, 1.8 * r * el, 1.8 * r);
        }
      }
    }
    return c;
  }
  function tileOf(layer, cover) {
    const k = layer + ':' + Math.round(cover * 10); let t = tiles.get(k);
    if (!t) { if (tiles.size >= 16) tiles.clear(); t = genTile(layer, Math.round(cover * 10) / 10); tiles.set(k, t); }
    return t;
  }

  // ---- ngân hà + mặt trăng
  const MW = []; for (let i = 0; i < 260; i++) { const az = -180 + hs(i, 41) * 360, gs = (hs(i, 42) + hs(i, 43) + hs(i, 44) - 1.5) * 14; MW.push([az, 38 + 28 * Math.sin(az / 57) + gs, hs(i, 45)]); }
  function moonPhase() { const d = Date.now() / 86400000 - 10957.76; return (((d / 29.53059) % 1) + 1) % 1; }
  function drawMoon(ctx, x, y, r, p, vis) {
    ctx.save(); ctx.globalAlpha = vis; let q = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 5); q.addColorStop(0, 'rgba(200,215,245,.35)'); q.addColorStop(1, 'rgba(200,215,245,0)'); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, y, r * 5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(60,68,92,.8)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    const pp = p > 0.5 ? 1 - p : p, k = Math.cos(2 * Math.PI * pp); ctx.translate(x, y); if (p > 0.5) ctx.scale(-1, 1);
    ctx.fillStyle = '#eef1f7'; ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false); ctx.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > 0); ctx.fill(); ctx.restore();
  }

  // o: { x, y, w (vùng tô: góc trái trên và bề rộng), top (mép trên phần nhìn thấy), hy (đường chân trời), cx (tâm khung), az (phương vị nhìn giữa khung, độ la bàn),
  //      ppd (px mỗi độ), flip (đảo trục ngang: cửa sổ bên phải), hour, day, night, dusk, rain, snow, seed, now (ms) }
  function draw(ctx, o) {
    const hour = o.hour, day = o.day, night = o.night, dusk = o.dusk, rain = !!o.rain, snow = !!o.snow, wxv = wxOf(rain, snow), now = o.now || 0;
    const sk = skyAt(hour), hy = o.hy, H0 = Math.max(40, hy - o.top), bottom = hy + 8;
    const sAlt = 58 * Math.sin(Math.PI * (hour - 6) / 12), sAz = 180 + (hour - 12) * 15;
    const sunCol = mix([255, 140, 70], [255, 246, 222], sm(0, 26, sAlt)), sunStr = sm(-4, 6, sAlt) * (1 - wxv * 0.9);
    const cover = rain ? 0.95 : snow ? 0.9 : 0.15 + 0.3 * hs((o.seed | 0) % 9973, 7);
    ctx.save();
    if (o.flip) { ctx.translate(2 * o.cx, 0); ctx.scale(-1, 1); }
    const sx = a => o.cx + wrap(a - o.az) * o.ppd, sy = a => hy - clamp(a, -10, 70) / 62 * H0, scl = clamp(o.ppd / 5.7, 0.8, 2.2);
    // nền 3 màu
    { const g = ctx.createLinearGradient(0, o.top, 0, hy + 4); g.addColorStop(0, rgb(grade(sk.top, wxv, rain, snow))); g.addColorStop(0.58, rgb(grade(sk.mid, wxv, rain, snow))); g.addColorStop(1, rgb(grade(sk.hor, wxv, rain, snow)));
      ctx.fillStyle = g; ctx.fillRect(o.x, o.y, o.w, bottom - o.y); }
    // quầng chân trời quanh hướng mặt trời
    if (sAlt > -6 && sAlt < 22 && sunStr > 0.02) { const x = sx(sAz); ctx.save(); ctx.translate(0, hy); ctx.scale(1, 0.34); const R = 420 * scl, q = ctx.createRadialGradient(x, 0, 0, x, 0, R); q.addColorStop(0, rgb(sunCol, 0.75 * sunStr)); q.addColorStop(0.45, rgb(sunCol, 0.28 * sunStr)); q.addColorStop(1, rgb(sunCol, 0)); ctx.fillStyle = q; ctx.fillRect(o.x, -H0 / 0.34 - 60, o.w, H0 / 0.34 + 90); ctx.restore(); }
    // sao + ngân hà
    const clear = clamp(1 - wxv * 1.1 - cover * 0.55, 0, 1), sa = clamp((night - 0.5) * 2, 0, 1) * clear, moonP = moonPhase(), lit = (1 - Math.cos(2 * Math.PI * moonP)) / 2, wash = 1 - 0.55 * lit;
    if (sa > 0.01) {
      const t = now / 1000, inX = x => x >= o.x && x <= o.x + o.w;
      if (sa * wash > 0.3) { ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(170,185,255,' + (0.05 * sa * wash) + ')'; ctx.lineWidth = 60 * Math.min(scl, 1.3); ctx.beginPath(); let first = true, lastx = -1e9;
        for (let az = -180; az <= 180; az += 5) { const x = sx(az + hour * 3), y = sy(38 + 28 * Math.sin(az / 57)); if (Math.abs(x - lastx) > o.w) first = true; if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); lastx = x; } ctx.stroke(); ctx.restore();
        ctx.fillStyle = 'rgba(210,220,255,' + (0.3 * sa * wash) + ')'; ctx.beginPath(); for (const m of MW) { const x = sx(m[0] + hour * 3), y = sy(m[1]); if (inX(x) && y <= hy) ctx.rect(x, y, 1.4, 1.4); } ctx.fill(); }
      // 4 nhóm độ sáng, mỗi nhóm nhấp nháy theo pha riêng; sao lớn có cánh sáng chữ thập
      const bk = [[], [], [], []], big = [];
      for (let i = 0; i < 240; i++) { const x = sx(hs(i, 51) * 360 - 180 + hour * 3), y = sy(8 + hs(i, 52) * 70); if (!inX(x) || y > hy - 4) continue; if (hs(i, 54) > 0.93) big.push(x, y); else bk[i & 3].push(x, y); }
      for (let k = 0; k < 4; k++) { ctx.fillStyle = 'rgba(255,255,255,' + ((0.55 + 0.12 * k) * sa * wash * (0.65 + 0.35 * Math.sin(t * (2 + k * 0.9) + k * 1.7))) + ')'; ctx.beginPath(); const L = bk[k]; for (let j = 0; j < L.length; j += 2) ctx.rect(L[j], L[j + 1], 1.7, 1.7); ctx.fill(); }
      if (big.length) { ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * sa * wash * (0.7 + 0.3 * Math.sin(t * 3))) + ')'; ctx.beginPath(); for (let j = 0; j < big.length; j += 2) { const x = big[j], y = big[j + 1]; ctx.rect(x, y, 2.8, 2.8); ctx.rect(x - 2, y + 1, 6.8, 0.8); ctx.rect(x + 1, y - 2, 0.8, 6.8); } ctx.fill(); }
    }
    // mặt trăng
    { const mAlt = -sAlt, mv = sm(-4, 6, mAlt) * (1 - wxv * 0.85) * (1 - cover * 0.5); if (mv > 0.01 && night > 0.3) drawMoon(ctx, sx(sAz + 180), sy(mAlt), 14 * Math.min(scl, 1.5), moonP, mv * night); }
    // mặt trời
    if (sAlt > -8) { const x = sx(sAz), y = sy(sAlt), low = 1 - sm(0, 26, sAlt), R = (110 + low * 120) * scl, q = ctx.createRadialGradient(x, y, 0, x, y, R);
      q.addColorStop(0, rgb(sunCol, 0.9 * sunStr)); q.addColorStop(0.18, rgb(sunCol, 0.45 * sunStr)); q.addColorStop(1, rgb(sunCol, 0)); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.fillStyle = rgb(mix(sunCol, [255, 255, 255], 0.55), Math.min(1, sunStr * 1.2)); ctx.beginPath(); ctx.arc(x, y, (11 + low * 7) * Math.min(scl, 1.5), 0, 7); ctx.fill(); }
    // mây (hai lớp), cần document để dựng ảnh mây; không có thì bỏ qua
    if (typeof document !== 'undefined' && document.createElement && cover > 0.02) {
      warm();
      const tw = Math.ceil(o.w), th = Math.ceil(bottom - o.y);
      const bk = tw + 'x' + th; let b = bufs.get(bk);
      if (!b) { if (bufs.size >= 4) bufs.clear(); const cv = document.createElement('canvas'); cv.width = Math.ceil(tw * CLOUD_K); cv.height = Math.ceil(th * CLOUD_K); b = { cv, key: '', at: 0 }; bufs.set(bk, b); }
      // khoá gồm cả hướng nhìn (làm tròn tới 1 px) để mây không trễ khi vào cua
      const key = [Math.round(o.az * o.ppd), Math.round(o.ppd * 10), Math.round(o.cx - o.x), Math.round(hy - o.y), Math.round(o.top - o.y), Math.round(hour * 60), rain ? 1 : 0, snow ? 1 : 0, Math.round(cover * 100)].join();
      if (b.key !== key || Math.abs(o.now - b.at) >= CLOUD_MS) {
        b.key = key; b.at = o.now;
        const tg = b.cv.getContext('2d'); const sc = o.ppd / PXD, srcW = tw / sc, a0 = o.az + (o.x - o.cx) / o.ppd;
        tg.save(); tg.scale(CLOUD_K, CLOUD_K);
        tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, tw, th);
        for (let L = 0; L < 2; L++) {
          const kk = L ? 0.7 : 0.6, ht = TH * sc * kk, y0 = (hy - o.y) - (L ? ht * 0.9 : H0 * 0.8 + 20 * sc * kk), drift = now / 1000 * (L ? 1.1 : 0.5);
          const tile = tileOf(L, cover), sx0 = ((((a0 - drift) * PXD) % TWD) + TWD) % TWD, first = Math.min(srcW, TWD - sx0);
          tg.globalAlpha = L ? 0.95 : 0.85;
          tg.drawImage(tile, sx0, 0, first, TH, 0, y0, first * sc, ht);
          if (srcW > first) tg.drawImage(tile, 0, 0, srcW - first, TH, first * sc, y0, (srcW - first) * sc, ht);
        }
        tg.globalAlpha = 1;
        // tô màu một lần cho cả hai lớp: theo giờ, thời tiết, đáy mây tối hơn, viền ám màu mặt trời/mặt trăng, mờ dần ở chân trời
        let cl = mix([30, 36, 58], [255, 255, 255], day); cl = mix(cl, [255, 170, 130], clamp(dusk, 0, 1) * 0.75);
        const gy = (cl[0] + cl[1] + cl[2]) / 3; cl = mix(cl, [gy * 0.62, gy * 0.66, gy * 0.72], rain ? 0.8 : wxv * 0.45);
        tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = rgb(cl); tg.fillRect(0, 0, tw, th);
        const cy0 = (o.top - o.y) + H0 * 0.1; let q = tg.createLinearGradient(0, cy0, 0, hy - o.y); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, rgb(mix(cl, [20, 26, 48], 0.55), 0.4)); tg.fillStyle = q; tg.fillRect(0, 0, tw, th);
        if (sAlt > -8 && sunStr > 0.02) { const gx = sx(sAz) - o.x, gyy = sy(sAlt) - o.y, R = (260 + (1 - sm(0, 26, sAlt)) * 140) * scl; q = tg.createRadialGradient(gx, gyy, 0, gx, gyy, R); q.addColorStop(0, rgb(sunCol, 0.95 * sunStr)); q.addColorStop(0.5, rgb(sunCol, 0.4 * sunStr)); q.addColorStop(1, rgb(sunCol, 0)); tg.fillStyle = q; tg.fillRect(0, 0, tw, th); }
        if (-sAlt > -6 && night > 0.5) { const gx = sx(sAz + 180) - o.x, gyy = sy(-sAlt) - o.y; q = tg.createRadialGradient(gx, gyy, 0, gx, gyy, 170 * scl); q.addColorStop(0, 'rgba(190,205,235,.6)'); q.addColorStop(1, 'rgba(190,205,235,0)'); tg.fillStyle = q; tg.fillRect(0, 0, tw, th); }
        tg.globalCompositeOperation = 'destination-out'; const fy = (o.top - o.y) + H0 * 0.55, q2 = tg.createLinearGradient(0, fy, 0, hy - o.y + 6); q2.addColorStop(0, 'rgba(0,0,0,0)'); q2.addColorStop(1, 'rgba(0,0,0,.96)'); tg.fillStyle = q2; tg.fillRect(0, 0, tw, th);
        tg.restore();
      }
      ctx.drawImage(b.cv, 0, 0, tw * CLOUD_K, th * CLOUD_K, o.x, o.y, tw, th);
    }
    // mây đen báo mưa ở chân trời (vùng mưa còn phía trước, chưa vào): khối mây đe, màn mưa, chớp xa không tiếng
    if (o.storm && o.storm.k > 0.02) {
      const st = o.storm, x = sx(st.az), k = st.k, hb = H0 * (0.25 + 0.5 * k), wd = st.wid * o.ppd, y = hy - 3;
      if (x > o.x - wd && x < o.x + o.w + wd) {
        const col = mix([58, 66, 88], [22, 26, 40], 0.5 * (1 - day)), hc = grade(sk.hor, wxv, rain, snow);
        let q = ctx.createLinearGradient(0, y - hb, 0, y + 4); q.addColorStop(0, rgb(col, 0)); q.addColorStop(1, rgb(mix(col, hc, 0.25), 0.5 * k));
        ctx.fillStyle = q; ctx.beginPath(); ctx.moveTo(x - wd * 0.4, y - hb * 0.8); ctx.lineTo(x + wd * 0.4, y - hb * 0.8); ctx.lineTo(x + wd * 0.5, y + 4); ctx.lineTo(x - wd * 0.5, y + 4); ctx.fill();
        ctx.strokeStyle = rgb(col, 0.25 * k); ctx.lineWidth = 1; ctx.beginPath();
        for (let i = 0; i < 40; i++) { const px = x + (hs(i, 61) - 0.5) * wd * 0.9, y0 = y - hb * 0.7 + hs(i, 63) * hb * 0.2; ctx.moveTo(px, y0); ctx.lineTo(px - 3, y0 + hb * 0.4 + hs(i, 62) * hb * 0.3); } ctx.stroke();
        for (let i = 0; i < 22; i++) { const px = x + (hs(i, 64) - 0.5) * wd, py = y - hb * 0.45 - hs(i, 65) * hb * 0.55 * (1 - Math.abs(px - x) / (wd * 0.6)), r = (26 + hs(i, 66) * 30) * Math.min(scl, 1.6); if (py > y) continue;
          ctx.save(); ctx.translate(px, py); ctx.scale(1.6, 0.8); q = ctx.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, rgb(col, 0.95 * k)); q.addColorStop(1, rgb(col, 0)); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.restore(); }
        if (k > 0.5) { const tt = Math.floor(now / 6500), ph = now % 6500; if (hs(tt, 5) > 0.5 && ph < 260) { const a = (ph < 60 ? ph / 60 : 1 - (ph - 60) / 200) * 0.55, fx = x + (hs(tt, 6) - 0.5) * wd * 0.5; q = ctx.createRadialGradient(fx, y - hb * 0.5, 0, fx, y - hb * 0.5, wd * 0.35); q.addColorStop(0, 'rgba(225,232,255,' + a + ')'); q.addColorStop(1, 'rgba(225,232,255,0)'); ctx.fillStyle = q; ctx.fillRect(fx - wd * 0.35, y - hb * 1.2, wd * 0.7, hb * 1.3); } }
      }
    }
    ctx.restore();
  }
  // vùng mưa còn phía trước (đã bật trong W.zones, hoặc đã lên kế hoạch trong 8 phút tới): {az, k (độ dày 0..1), wid (độ rộng góc)} hoặc null. brg(s) = hướng đường tại s.
  function storm(W, T, brg) {
    if (!W || !W.zones || !T) return null;
    let best = null;
    for (const z of W.zones) if (z.kind === 'rain' && W.t >= z.tA && W.t <= z.tB && z.s0 > T.x) { const d = z.s0 - T.x; if (d < 40000 && (!best || d < best.d)) best = { d, s: z.s0, f: 1 }; }
    for (const h of W.hazPlan || []) if (h.kind === 'rain' && h.at > W.t && h.at - W.t < 480 && h.s != null && h.r != null) { const s0 = h.s - (h.r - 25) * 1000, d = s0 - T.x; if (d > 0 && d < 40000 && (!best || d < best.d)) best = { d, s: s0, f: 1 - (h.at - W.t) / 480 }; }
    if (!best) return null;
    const lat = (hs(Math.round(best.s / 1000), 3) - 0.5) * 50;
    return { az: brg(best.s) + lat, k: clamp((1 - best.d / 40000) * 1.1 + 0.15, 0.2, 1) * best.f, wid: clamp(70 * (1 - best.d / 50000) + 12, 12, 70) };
  }
  // sương thung lũng buổi sáng sớm (và chút buổi tối, dày hơn khi mưa); k = hệ số theo địa hình: núi 1, đồng 0.7, đô thị 0.3
  // o: { x, w, top, hy, cx, az, ppd, hour, day, rain, k, now }
  function fog(ctx, o) {
    const h = o.hour, env = sm(3.8, 5.6, h) * (1 - sm(8, 10.8, h)) + 0.18 * (sm(16, 18, h) * (1 - sm(19, 21, h))), str = clamp((env + (o.rain ? 0.35 : 0)) * (o.k === undefined ? 1 : o.k), 0, 1);
    if (str < 0.02) return;
    const hc = mix(skyAt(h).hor, [236, 240, 248], 0.55), fc = [hc[0] * (0.3 + 0.7 * o.day), hc[1] * (0.3 + 0.7 * o.day), hc[2] * (0.3 + 0.7 * o.day)], H0 = Math.max(40, o.hy - o.top), hh = clamp(H0 * 0.3, 20, 56), t = (o.now || 0) / 1000;
    const base = 'rgba(' + Math.round(fc[0]) + ',' + Math.round(fc[1]) + ',' + Math.round(fc[2]) + ',';
    ctx.save();
    for (let sh = 0; sh < 2; sh++) {
      const ys = o.hy + (sh ? 6 : -3), a = (sh ? 0.5 : 0.7) * str, hs2 = sh ? hh * 0.8 : hh, g = ctx.createLinearGradient(0, ys - hs2 * 0.6, 0, ys + hs2 * 0.4);
      g.addColorStop(0, base + '0)'); g.addColorStop(0.6, base + a + ')'); g.addColorStop(1, base + a * 0.9 + ')'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(o.x, ys + hs2);
      for (let x = o.x; x <= o.x + o.w + 8; x += 8) { const u = x + t * (8 + sh * 5) + o.az * o.ppd * 0.5; ctx.lineTo(x, ys - hs2 * 0.5 + 7 * Math.sin(u / 60 + sh) + 5 * Math.sin(u / 23 + sh * 2)); }
      ctx.lineTo(o.x + o.w, ys + hs2); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // ======== Ánh sáng lên cảnh vật (nhóm 3): mọi hàm dưới đây chỉ là lớp vẽ chồng, không đổi dữ liệu cảnh; tắt/bật riêng từng mục qua Sky.opt (đo hiệu năng) ========
  const OPT = { grade: true, face: true, rim: true, shadow: true, rays: true, glare: true, rail: true };
  const coverOf = o => o.rain ? 0.95 : o.snow ? 0.9 : 0.15 + 0.3 * hs((o.seed | 0) % 9973, 7);
  // light(o): hướng và cường độ nắng so với hướng nhìn. d = phương vị mặt trời − hướng nhìn (độ, + là bên phải); fl = ánh sáng mặt trước (+1 mặt trời sau lưng người nhìn, −1 ngược sáng);
  // dir = nắng trực tiếp (0 ban đêm, giảm khi mây dày/mưa); mx, mz = bóng đổ mỗi mét cao: ngang (+ sang phải màn hình, đã tính đảo trục) và dọc theo hướng nhìn (+ ra xa)
  function light(o) {
    if (o._L) return o._L;
    const hour = o.hour, wxv = wxOf(!!o.rain, !!o.snow), sAlt = 58 * Math.sin(Math.PI * (hour - 6) / 12), sAz = 180 + (hour - 12) * 15, cover = coverOf(o);
    const dir = sm(-2, 8, sAlt) * (1 - wxv * 0.9) * (1 - cover * 0.5), d = wrap(sAz - o.az), r = d * Math.PI / 180, sn = Math.sin(r), cs = Math.cos(r), low = 1 - sm(0, 26, sAlt);
    const Lg = clamp(1 / Math.tan(clamp(sAlt, 2, 80) * Math.PI / 180), 0.3, 3.2), fp = o.flip ? -1 : 1;
    return (o._L = { sAlt, sAz, cover, wxv, dir, d, sn, cs, fl: -cs, low, Lg, sunCol: mix([255, 140, 70], [255, 246, 222], sm(0, 26, sAlt)), mx: -sn * Lg * fp, mz: -cs * Lg, sx: o.cx + d * o.ppd * fp });
  }
  const withFlip = (ctx, o, fn) => { if (!o.flip) { fn(); return; } ctx.save(); ctx.translate(2 * o.cx, 0); ctx.scale(-1, 1); fn(); ctx.restore(); };
  const sunY = (o, alt) => o.hy - clamp(alt, -10, 70) / 62 * Math.max(40, o.hy - o.top);
  // 15 + 16 + 18 + 20 + 21 gộp thành vài lượt chồng lên toàn cảnh (đo ghép cặp: mỗi lượt pha trộn toàn khung tốn khoảng 1–2 ms khi vẽ bằng phần mềm, nên gộp tối đa):
  //  (1) "multiply": màu môi trường (ấm lúc bình minh/hoàng hôn, lạnh về đêm) × tối đi khi ngược sáng, một gradient dọc;
  //  (2) "lighter": nắng mặt trước + nắng bên cạnh, một gradient ngang duy nhất, chỉ phủ phần dưới đường chân trời;
  //  (3) "lighter": tia nắng xuyên mây và chói nắng lên kính, chỉ vẽ khi mặt trời thấp và nằm trong tầm nhìn.
  // o: { x, w, top, hy, y1 (đáy vùng vẽ), cx, az, ppd, flip, hour, day, night, dusk, rain, snow, seed, now }
  function compose(ctx, o) {
    const doG = OPT.grade, doF = OPT.face && !o.indoor, doR = OPT.rays && !o.indoor, doL = OPT.glare && !o.indoor;      // trong ga mai kin: khong nang mat truoc / tia nang / choi
    if (!(doG || doF || doR || doL)) return;
    const L = light(o), H0 = Math.max(40, o.hy - o.top), y1 = o.y1 === undefined ? o.hy + 400 : o.y1, x = o.x, w = o.w, hb = o.hy + 4, yM = o.hy - H0 * 0.3;
    if (y1 - yM < 8 || w < 8) return;
    // (1) nhân màu
    let A = [1, 1, 1];
    if (doG) { const dusk = clamp(o.dusk, 0, 1) * (1 - L.wxv) * 0.8; A = mix(A, [0.84, 0.9, 1], o.night * 0.8); A = mix(A, [1, 0.7, 0.48], dusk); }
    if (doF && L.dir > 0.04 && L.sAlt > 0 && L.fl < -0.1 && 0.22 * -L.fl * L.dir > 0.045) { const m = 1 - 0.22 * -L.fl * L.dir; A = [A[0] * m, A[1] * m, A[2] * m]; }
    const needMul = A[0] < 0.985 || A[1] < 0.985 || A[2] < 0.985;
    // (2) nắng mặt trước (đều) + nắng bên (đậm về phía mặt trời)
    const k = L.dir * (0.35 + 0.65 * L.low), aF = doF && L.sAlt > 0 ? 0.12 * Math.max(L.fl, 0) * k : 0, aS = doF && L.sAlt > 0 ? 0.1 * Math.abs(L.sn) * k : 0, needAdd = aF + aS > 0.04;      // dưới ngưỡng thì hiệu ứng quá nhỏ so với chi phí một lượt pha trộn toàn khung
    // (3) tia nắng, chói kính
    const t = (o.now || 0) / 1000, sx = o.cx + L.d * o.ppd, sy = sunY(o, L.sAlt);
    const rayOn = doR && L.sAlt >= 1 && L.sAlt <= 30 && L.dir >= 0.1 && L.cover >= 0.2 && L.wxv <= 0.75 && sx > x - 300 && sx < x + w + 300;
    const glOn = doL && L.sAlt >= 2 && L.sAlt <= 35 && L.dir >= 0.15 && sx > x - 80 && sx < x + w + 80;
    if (!needMul && !needAdd && !rayOn && !glOn) return;
    withFlip(ctx, o, () => {
      ctx.save();
      if (needMul) { ctx.globalCompositeOperation = 'multiply'; const g = ctx.createLinearGradient(0, yM, 0, hb); g.addColorStop(0, 'rgb(255,255,255)'); g.addColorStop(1, rgb([A[0] * 255, A[1] * 255, A[2] * 255])); ctx.fillStyle = g; ctx.fillRect(x, yM, w, y1 - yM); }
      if (needAdd || rayOn || glOn) ctx.globalCompositeOperation = 'lighter';
      if (needAdd) { const g = ctx.createLinearGradient(x, 0, x + w, 0), aL = aF + (L.sn < 0 ? aS : 0), aR = aF + (L.sn > 0 ? aS : 0); g.addColorStop(0, rgb(L.sunCol, aL)); g.addColorStop(1, rgb(L.sunCol, aR)); ctx.fillStyle = g; ctx.fillRect(x, hb, w, y1 - hb); }
      if (rayOn) { const H = y1 - sy;
        for (let i = 0; i < 6; i++) { const a = Math.PI / 2 + (hs(i, 71) - 0.5) * 1.5, sp = 0.03 + hs(i, 72) * 0.04, len = H * 0.8, al = (0.07 + 0.08 * hs(i, 73)) * L.dir * L.cover * (0.6 + 0.4 * Math.sin(t * 0.6 + i * 2));
          const q = ctx.createLinearGradient(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len); q.addColorStop(0, rgb(L.sunCol, al)); q.addColorStop(1, rgb(L.sunCol, 0)); ctx.fillStyle = q;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - sp) * len, sy + Math.sin(a - sp) * len); ctx.lineTo(sx + Math.cos(a + sp) * len, sy + Math.sin(a + sp) * len); ctx.fill(); } }
      if (glOn) { const kk = L.dir * (0.4 + 0.6 * L.low) * sm(2, 8, L.sAlt), R = clamp(o.ppd / 5.7, 0.8, 2.2) * 260, cy = o.hy - H0 * 0.4;
        let q = ctx.createRadialGradient(sx, sy, 0, sx, sy, R); q.addColorStop(0, rgb(L.sunCol, 0.3 * kk)); q.addColorStop(1, rgb(L.sunCol, 0)); ctx.fillStyle = q; ctx.fillRect(sx - R, sy - R, 2 * R, 2 * R);
        for (const [tt, rr] of [[0.45, 26], [0.8, 14]]) { const gx = sx + (o.cx - sx) * tt, gy = sy + (cy - sy) * tt; q = ctx.createRadialGradient(gx, gy, 0, gx, gy, rr); q.addColorStop(0, rgb(L.sunCol, 0.1 * kk)); q.addColorStop(1, rgb(L.sunCol, 0)); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(gx, gy, rr, 0, 7); ctx.fill(); } }
      ctx.restore();
    });
  }
  // 17: viền sáng dọc đường núi, đậm nhất về phía mặt trời (ngược sáng); pts = [x0, y0, x1, y1, ...] theo toạ độ màn hình của khung đã vẽ
  function rim(ctx, o, pts) {
    if (!OPT.rim || !pts || pts.length < 4) return; const L = light(o);
    if (L.dir < 0.08 || L.sAlt > 45 || L.sAlt < -1 || L.cs < -0.25) return;
    const R = 40 * o.ppd, k = L.dir * (0.5 + 0.5 * L.low);
    withFlip(ctx, o, () => { ctx.save(); const sx = o.cx + L.d * o.ppd, g = ctx.createLinearGradient(sx - R, 0, sx + R, 0); g.addColorStop(0, rgb(L.sunCol, 0)); g.addColorStop(0.5, rgb(L.sunCol, 0.7 * k)); g.addColorStop(1, rgb(L.sunCol, 0));
      ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.stroke(); ctx.restore(); });
  }
  // 22: độ bóng của thanh ray khi nhìn về phía mặt trời thấp (0..1)
  function railGlint(o) { if (!OPT.rail) return 0; const L = light(o); return L.sAlt <= 0 ? 0 : clamp(L.dir * Math.pow(Math.max(0, L.cs), 3) * (0.3 + 0.7 * L.low), 0, 1); }
  // 19: bóng đổ: null khi không có nắng trực tiếp; { a (độ đậm), mx, mz } = bóng đổ mỗi mét cao theo ngang màn hình và theo chiều sâu (xem light)
  function shadow(o) { if (!OPT.shadow) return null; const L = light(o); if (L.dir < 0.08 || L.sAlt < 2) return null; return { a: 0.3 * L.dir, mx: L.mx, mz: L.mz, Lg: L.Lg }; }
  // màu của một bề mặt mặt trước (nhà gần trong winview): c = [r,g,b] → [r,g,b] đã cộng ánh nắng nếu quay về phía mặt trời, tối đi nếu ngược sáng
  function face(o, c) { if (!OPT.face) return c; const L = light(o); if (L.dir < 0.04 || L.sAlt <= 0) return c; const f = L.fl * L.dir * (0.4 + 0.6 * L.low); if (f > 0) { const m = 1 + 0.25 * f, s = 0.22 * f * 255; return [c[0] * m + L.sunCol[0] / 255 * s, c[1] * m + L.sunCol[1] / 255 * s * 0.9, c[2] * m + L.sunCol[2] / 255 * s * 0.75]; } const m = 1 + 0.3 * f; return [c[0] * m, c[1] * m, c[2] * m]; }
  // ======== Đèn pha: chỉ dùng để hắt sáng lên giá đỡ dây điện (2/12/2026) [I] ========
  // Hai dải gradient cũ của cabview vẫn là phần chiếu sáng mặt đường; các thử nghiệm làm lại cả mặt đường, nền, quầng sáng đều bị người dùng chê (giả hơn bản cũ) nên đã gỡ.
  // lampI(X, Y, z, wk): cường độ chùm tại điểm cách trục chùm X mét (ngang), cao Y mét trên ray, cách đầu tàu z mét; loe ngang theo khoảng cách, giới hạn góc đứng, tắt dần theo khoảng cách và mưa/tuyết.
  const LAMP = { power: 1.9, spread: 0.55, LH: 1.1, gain: 4.5 }, VISL = { clear: 1e9, rain: 700, snow: 420 };
  function lampI(X, Y, z, wk) {
    if (z < 3) return 0;
    const sx = (2.2 + 0.085 * z) * LAMP.spread, ev = (Math.atan2(Y - LAMP.LH, z) + 0.03) / 0.11, rg = 110 * Math.sqrt(LAMP.power);
    return LAMP.power * Math.exp(-0.5 * (X / sx) * (X / sx)) * Math.exp(-0.5 * ev * ev) / (1 + (z / rg) * (z / rg)) * sm(3, 14, z) * Math.exp(-z / ((VISL[wk] || 1e9) * 1.5)) * 1.1;
  }
  // lampShade(fill, I, G): nhân màu 'rgb(r,g,b)' hoặc 'rgba(r,g,b,a)' lên (1 + G·(1 − e^(−1,1 I))) lần, thiên ấm nhẹ, giữ độ trong suốt; I nhỏ thì trả đúng chuỗi cũ
  const _rgbCache = new Map();
  function lampShade(fill, I, G) {
    const k = 1 - Math.exp(-1.1 * I); if (k < 0.012) return fill;
    let n = _rgbCache.get(fill); if (!n) { n = fill.match(/[\d.]+/g).map(Number); if (_rgbCache.size > 400) _rgbCache.clear(); _rgbCache.set(fill, n); }
    const m = 1 + G * k, r = Math.round(Math.min(255, n[0] * m * 1.08)), g = Math.round(Math.min(255, n[1] * m * 0.97)), b = Math.round(Math.min(255, n[2] * m * 0.78));
    return n.length > 3 ? 'rgba(' + r + ',' + g + ',' + b + ',' + n[3] + ')' : 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  // dựng sẵn ảnh mây dày (mưa/tuyết) khi rảnh để lúc đổi thời tiết không bị khựng
  let warmed = false;
  function warm() { if (warmed || typeof setTimeout === 'undefined') return; warmed = true; const q = [[0, 0.95], [1, 0.95], [0, 0.9], [1, 0.9]]; const step = () => { const j = q.shift(); if (!j) return; try { tileOf(j[0], j[1]); } catch (e) { return; } setTimeout(step, 600); }; setTimeout(step, 2500); }
  root.Sky = { lamp: { cfg: LAMP, I: lampI, shade: lampShade }, opt: OPT, light, compose, rim, railGlint, shadow, face, draw, storm, fog, horStr, skyAt, _tiles: tiles };
})(typeof window !== 'undefined' ? window : globalThis);
