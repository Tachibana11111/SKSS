// Giao diện "Bảng điều khiển buồng lái" (theme C, chốt 4/12/2026; mockup docs/data/haisen/ui_inventory.html).
// CHỈ ĐỔI KIỂU DÁNG: nút nổi có đèn báo, ô chọn lõm, danh sách có đèn, công tắc tắt/bật. Không thêm, không bớt, không đổi chức năng nút nào.
// Hai phần: (1) UISkin.* = hàm vẽ cho canvas (index.html button/panel, fullui.js iconBtn/tileBtn/wideBtn/lever/atcLever); (2) CSS cho phần HTML (menu, tạm dừng, picker, modal).
(function (root) {
  'use strict';
  const hx = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mixTo = (c, t, k) => { const a = hx(c); if (!a) return c; return 'rgb(' + a.map(v => Math.round(v + (t - v) * k)).join(',') + ')'; };
  const lit = (c, k) => mixTo(c, 255, k), drk = (c, k) => mixTo(c, 0, k);
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

  // nút nổi: nền chuyển sắc, viền tối, vạch sáng trên + vạch bóng dưới. on + color: nền màu của chức năng; còn lại: xám kim loại
  function btn(ctx, x, y, w, h, r, on, color) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    if (on && hx(color)) { g.addColorStop(0, lit(color, 0.16)); g.addColorStop(1, drk(color, 0.3)); } else { g.addColorStop(0, '#2c3541'); g.addColorStop(1, '#1c232d'); }
    ctx.fillStyle = g; rr(ctx, x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = '#0b0e13'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
    ctx.lineCap = 'butt'; ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.beginPath(); ctx.moveTo(x + r, y + 1.5); ctx.lineTo(x + w - r, y + 1.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(x + r, y + h - 1.5); ctx.lineTo(x + w - r, y + h - 1.5); ctx.stroke();
  }
  // đèn báo tròn: tắt = lõm tối; sáng = màu của chức năng, có quầng
  function lamp(ctx, cx, cy, rad, on, color) {
    ctx.save();
    if (on && hx(color)) { ctx.shadowColor = color; ctx.shadowBlur = 8; ctx.fillStyle = lit(color, 0.55); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill(); }
    else { ctx.fillStyle = '#11161d'; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill(); ctx.strokeStyle = '#3a4656'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, rad - 0.5, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  // khung bảng: nền chuyển sắc, viền tối, vạch sáng trên
  function panel(ctx, x, y, w, h, r) {
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#1e2630'); g.addColorStop(1, '#161c24');
    ctx.fillStyle = g; rr(ctx, x, y, w, h, r); ctx.fill(); ctx.strokeStyle = '#07090c'; ctx.lineWidth = 1; rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(x + r, y + 1.5); ctx.lineTo(x + w - r, y + 1.5); ctx.stroke();
  }
  // một nấc của cần phanh/ga: tắt = rãnh lõm; sáng = màu phẳng của nấc (giữ nguyên màu cũ)
  function notch(ctx, x, y, w, h, fill, off) {
    if (off) { ctx.fillStyle = '#0d1218'; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x, y, w, 2); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(x, y + h - 1, w, 1); }
    else { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(x, y, w, 1); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y + h - 1, w, 1); }
  }
  // khung lõm (đồng hồ, cần ATC): nền tối có bóng trong
  function well(ctx, x, y, w, h, r) { ctx.fillStyle = '#0d1218'; rr(ctx, x, y, w, h, r); ctx.fill(); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x + r * 0.6, y + 1, w - r * 1.2, 2); }

  root.UISkin = { btn, lamp, panel, notch, well, lit, drk };

  // ---------- CSS cho phần HTML ----------
  if (typeof document === 'undefined' || !document.head) return;
  const css = `
  /* nút nổi có đèn báo (menu chính, thiết lập, tạm dừng, xác nhận, modal) */
  #menu button:not(.lk):not(.lcard), #modal .pbtn button { position: relative; color: #d7e0ea; font-weight: 600; border: 1px solid #0b0e13; border-radius: 8px;
    background: linear-gradient(180deg, #2c3541, #1c232d); box-shadow: inset 0 1px 0 rgba(255,255,255,.10), inset 0 -2px 0 rgba(0,0,0,.35), 0 2px 0 #090c10; text-align: left; padding-left: 32px; transition: background .08s, transform .08s; }
  #menu button:not(.lk):not(.lcard)::before, #modal .pbtn button::before { content: ""; position: absolute; left: 12px; top: 50%; width: 9px; height: 9px; margin-top: -4.5px; border-radius: 50%; background: #11161d; box-shadow: inset 0 0 0 1px #3a4656; transition: .12s; }
  #menu button:not(.lk):not(.lcard):hover, #modal .pbtn button:hover { background: linear-gradient(180deg, #36414f, #222b36); }
  #menu button:not(.lk):not(.lcard):hover::before, #modal .pbtn button:hover::before { background: #3f7be0; box-shadow: 0 0 8px #4aa3ff; }
  #menu button:not(.lk):not(.lcard):active, #modal .pbtn button:active { transform: translateY(2px); box-shadow: inset 0 2px 4px rgba(0,0,0,.5); }
  #menu button.go:not(.lk):not(.lcard), #modal .pbtn button.go { color: #eafff3; background: linear-gradient(180deg, #2f8b5c, #1c5d3c); border-color: #0b0e13; }
  #menu button.go:not(.lk):not(.lcard):hover, #modal .pbtn button.go:hover { background: linear-gradient(180deg, #38a06b, #226f48); }
  #menu button.go:not(.lk):not(.lcard)::before, #modal .pbtn button.go::before { background: #2fcf7a; box-shadow: 0 0 9px #2fcf7a; }
  #menu button.dn:not(.lk):not(.lcard), #modal .pbtn button.dn { color: #ffcfa0; background: linear-gradient(180deg, #2c3541, #1c232d); border-color: #0b0e13; }
  #menu button.dn:not(.lk):not(.lcard)::before, #modal .pbtn button.dn::before { background: #ffa63a; box-shadow: 0 0 8px #ffa63a; }
  #menu button:disabled { opacity: .45; cursor: not-allowed; } #menu button:disabled::before { background: #11161d; box-shadow: inset 0 0 0 1px #3a4656; }
  #menu #m-home .cen button, #menu #m-pause .box button { padding-left: 32px; }
  #menu .row2 button { padding: 0 8px 0 28px; white-space: nowrap; } #menu .row2 button::before { left: 11px; }      /* hộp xác nhận: hai nút chia đôi hàng, "Main menu" không được xuống dòng */
  #menu .btns button, #menu .bar button { padding-left: 26px; } #menu .btns button::before { left: 9px; width: 7px; height: 7px; margin-top: -3.5px; }
  #menu .lcard { background: linear-gradient(180deg, #1e2630, #161c24); border: 1px solid #07090c; box-shadow: inset 0 1px 0 rgba(255,255,255,.08); }
  #menu .lcard:hover { border-color: #2fcf7a; background: linear-gradient(180deg, #232d39, #1a212b); }
  /* ô chọn lõm, ô nhập lõm */
  #menu select, #menu input:not([type=checkbox]):not([type=range]), #picker input { background-color: #0d1218; color: #cfe2f5; border: 1px solid #07090c; border-radius: 6px; box-shadow: inset 0 2px 5px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.07); font-variant-numeric: tabular-nums; }
  #menu select { -webkit-appearance: none; appearance: none; padding-right: 28px;
    background-image: linear-gradient(45deg, transparent 50%, #6f879f 50%), linear-gradient(135deg, #6f879f 50%, transparent 50%); background-position: calc(100% - 15px) 55%, calc(100% - 10px) 55%; background-size: 5px 5px, 5px 5px; background-repeat: no-repeat; }
  #menu select:hover, #menu select:focus { outline: none; box-shadow: inset 0 2px 5px rgba(0,0,0,.6), 0 0 0 2px rgba(74,163,255,.4); }
  #menu select option { background: #151b23; color: #cfe2f5; }
  /* ô tích thành công tắc tắt/bật */
  #menu input[type=checkbox] { -webkit-appearance: none; appearance: none; width: 42px; height: 24px; border-radius: 12px; border: 1px solid #07090c; background: #0d1218; box-shadow: inset 0 2px 5px rgba(0,0,0,.6), 0 1px 0 rgba(255,255,255,.07); position: relative; flex: none; margin: 0; cursor: pointer; transition: background .15s; }
  #menu input[type=checkbox]::after { content: ""; position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: linear-gradient(180deg, #4a5666, #2c3541); box-shadow: 0 1px 2px rgba(0,0,0,.6); transition: left .15s, background .15s, box-shadow .15s; }
  #menu input[type=checkbox]:checked { background: #12301f; } #menu input[type=checkbox]:checked::after { left: 20px; background: linear-gradient(180deg, #3fe08c, #1f9d63); box-shadow: 0 0 8px #2fcf7a; }
  #menu input[type=range] { accent-color: #2fcf7a; }
  /* bảng tạm dừng và hộp xác nhận */
  #menu .box { background: linear-gradient(180deg, #1e2630, #161c24); border: 1px solid #07090c; border-radius: 12px; box-shadow: inset 0 1px 0 rgba(255,255,255,.08), 0 16px 40px rgba(0,0,0,.6); }
  #menu #m-pause .box h2, #menu #m-confirm .box h2 { display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 12px; letter-spacing: 3px; text-transform: uppercase; color: #ffa63a; }
  #menu #m-pause .box h2::before, #menu #m-confirm .box h2::before { content: ""; width: 9px; height: 9px; border-radius: 50%; background: #ffa63a; box-shadow: 0 0 8px #ffa63a; flex: none; }
  /* danh sách thả có tìm kiếm */
  #picker { background: #151b23; border: 1px solid #07090c; border-radius: 8px; box-shadow: inset 0 1px 0 rgba(255,255,255,.07), 0 14px 34px rgba(0,0,0,.65); }
  #picker .it { position: relative; padding: 7px 10px 7px 28px; color: #cfe2f5; }
  #picker .it::before { content: ""; position: absolute; left: 10px; top: 50%; width: 8px; height: 8px; margin-top: -4px; border-radius: 50%; background: #0d1218; box-shadow: inset 0 0 0 1px #2d3846; }
  #picker .it:hover, #picker .it.hl { background: #222c38; }
  #picker .it.cur { color: #d9ffe9; } #picker .it.cur::before { background: #2fcf7a; box-shadow: 0 0 7px #2fcf7a; }
  /* mục có màu (độ khó, tuyến, mác tàu): chữ nhuộm màu; mục đang chọn phát sáng và đèn cùng màu */
  #picker .it[style*="--ic"] { color: var(--ic); } #picker .it[style*="--ic"]::before { box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ic) 40%, #2d3846); }
  #picker .it[style*="--ic"].cur { text-shadow: 0 0 9px var(--ic); font-weight: 600; } #picker .it[style*="--ic"].cur::before { background: var(--ic); box-shadow: 0 0 8px var(--ic); }
  #picker .it.dis { color: #55626f; } #picker .it.dis::before { background: #3a2a1e; box-shadow: inset 0 0 0 1px #5a3a22; }
  #menu #langBtn { padding-left: 12px; } #menu #langBtn::before { display: none; }      /* nút ngôn ngữ đã có cờ nên không cần đèn */
  /* phím trong bảng phím tắt và gợi ý */
  #menu kbd, kbd { background: linear-gradient(180deg, #36414f, #222b36); border: 1px solid #0b0e13; border-bottom-width: 3px; border-radius: 6px; color: #d7e0ea; box-shadow: inset 0 1px 0 rgba(255,255,255,.12); }
  /* nút toàn màn hình trên máy cảm ứng */
  #fsBtn { background: linear-gradient(180deg, #2c3541, #1c232d); border: 1px solid #0b0e13; box-shadow: inset 0 1px 0 rgba(255,255,255,.10), 0 2px 0 #090c10; color: #d7e0ea; }
  `;
  const st = document.createElement('style'); st.id = 'uiskin-css'; st.textContent = css; document.head.appendChild(st);
})(typeof window !== 'undefined' ? window : globalThis);
