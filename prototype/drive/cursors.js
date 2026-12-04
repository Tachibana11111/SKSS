// Con trỏ chuột tùy biến (bộ "Đầu tàu"): CSS cursor: url(data:image/svg+xml,…) + đổi theo vùng.
// Mũi tên là đoàn tàu N700 nhìn ngang nghiêng 55° (mũi tàu = điểm chạm), cỡ 40 px; các con trỏ còn lại cùng tông xanh.
// Chọn qua mockup docs/data/haisen/cursor_mockup.html. Mọi cursor đều có từ khóa dự phòng nên URL hỏng vẫn dùng được.
// Dùng các biến toàn cục của index.html lúc có sự kiện chuột (cv, btns, ui, NatMap, devOK, cvXY); mất biến nào thì bỏ qua vùng đó.
(function (root) {
  'use strict';
  const SIZE = 40, TILT = 55, F = '#f4f8fb', I = '#0b2a4a', A = '#0d8f9f', K = SIZE / 32;
  const HAND = 'M11 4.5a1.8 1.8 0 0 1 3.6 0V12l.9-.2a1.7 1.7 0 0 1 2 1.2 1.7 1.7 0 0 1 2.2 1.1 1.7 1.7 0 0 1 2 1.6V22c0 3-2 5-5 5h-3c-2 0-3.5-1-4.6-2.6L7 18.5a1.7 1.7 0 0 1 2.7-2L11 17.8Z';

  function glyph(kind) {
    switch (kind) {
      case 'arrow': {
        // xoay quanh (16,16) rồi tịnh tiến sao cho hình nằm gọn khung (cách mép 1,5); điểm chạm = mũi tàu
        const th = TILT * Math.PI / 180, cs = Math.cos(th), sn = Math.sin(th);
        const rot = (x, y) => [16 + (x - 16) * cs - (y - 16) * sn, 16 + (x - 16) * sn + (y - 16) * cs];
        const pts = [[1.5, 17.5], [13, 11.2], [28.5, 11.2], [31, 13.7], [31, 21], [9, 21], [12, 22.5], [24, 22.5]].map(p => rot(p[0], p[1]));
        const tx = 1.5 - Math.min(...pts.map(p => p[0])), ty = 1.5 - Math.min(...pts.map(p => p[1]));
        return { hx: pts[0][0] + tx, hy: pts[0][1] + ty, body:
          `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${TILT} 16 16)" stroke-linejoin="round">` +
          `<path d="M1.5 17.5C4 14.5 8 12 13 11.2L28.5 11.2Q31 11.2 31 13.7V19Q31 21 29 21H9C5 21 2.7 19.5 1.5 17.5Z" fill="${F}" stroke="${I}" stroke-width="1.3"/>` +
          `<path d="M13 11.2V16H5.6C7.5 13.5 10 12 13 11.2Z" fill="${I}"/>` +
          `<path d="M15 13h3v2.2h-3zM19.5 13h3v2.2h-3zM24 13h3v2.2h-3z" fill="${I}"/>` +
          `<path d="M3.5 18.2H31V19.8H5Z" fill="${A}"/>` +
          `<path d="M12 21v1.5M24 21v1.5" stroke="${I}" stroke-width="2.2" stroke-linecap="round"/></g>` };
      }
      case 'pointer': return { hx: 12, hy: 3, body:
        `<path d="${HAND}" fill="${F}" stroke="${I}" stroke-width="1.4" stroke-linejoin="round"/><path d="M9 21.5h14" stroke="${A}" stroke-width="2.2"/><path d="M13 14v5M16.5 14.5v4.5M20 15.5v3.5" stroke="${I}" stroke-width=".9" stroke-linecap="round"/>` };
      case 'grab': return { hx: 16, hy: 16, body:
        `<path d="M9 14V9.5a1.6 1.6 0 0 1 3.2 0V13M12.2 12V7.5a1.6 1.6 0 0 1 3.2 0V12.5M15.4 12V8a1.6 1.6 0 0 1 3.2 0v4.5M18.6 12.5v-2a1.6 1.6 0 0 1 3.2 0V19c0 4-2.5 7-6.5 7h-1.5c-2.5 0-4-1-5.3-3l-3-4.5a1.6 1.6 0 0 1 2.5-2L9 17Z" fill="${F}" stroke="${I}" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 21h11" stroke="${A}" stroke-width="2.2"/>` };
      case 'grabbing': return { hx: 16, hy: 16, body:
        `<path d="M8.5 14.5a1.8 1.8 0 0 1 3.2-1.1 1.8 1.8 0 0 1 3.3-.8 1.8 1.8 0 0 1 3.2-.1 1.8 1.8 0 0 1 3.4 1V20c0 3.8-2.6 6-6 6h-1.5c-2.5 0-4-1-5.2-3l-1.8-3a1.6 1.6 0 0 1 2.6-1.8Z" fill="${F}" stroke="${I}" stroke-width="1.4" stroke-linejoin="round"/><path d="M10 21h11" stroke="${A}" stroke-width="2.2"/>` };
      case 'cross': return { hx: 16, hy: 16, body:
        `<circle cx="16" cy="16" r="9" fill="none" stroke="#fff" stroke-width="4"/><circle cx="16" cy="16" r="9" fill="none" stroke="${I}" stroke-width="1.6"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7" stroke="#fff" stroke-width="4"/><path d="M16 3v7M16 22v7M3 16h7M22 16h7" stroke="${I}" stroke-width="1.6"/><circle cx="16" cy="16" r="2.2" fill="${A}"/>` };
      case 'wait': return { hx: 16, hy: 16, body:
        `<circle cx="16" cy="16" r="10" fill="${F}" stroke="${I}" stroke-width="1.4"/><path d="M16 8v8h-5" fill="none" stroke="${A}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 6.5v2M16 23.5v2M6.5 16h2M23.5 16h2" stroke="${I}" stroke-width="1.2"/>` };
      case 'no': return { hx: 16, hy: 16, body:
        `<circle cx="16" cy="16" r="10" fill="${F}" stroke="${I}" stroke-width="1.4"/><path d="M9 23L23 9" stroke="#d33" stroke-width="2.6" stroke-linecap="round"/>` };
    }
    return null;
  }

  const KINDS = { arrow: 'auto', pointer: 'pointer', grab: 'grab', grabbing: 'grabbing', cross: 'crosshair', wait: 'wait', no: 'not-allowed' };
  const CACHE = {};
  // chuỗi giá trị cursor: url("…") x y (không kèm từ khóa dự phòng)
  function url(kind) {
    if (CACHE[kind]) return CACHE[kind];
    const g = glyph(kind); if (!g) return null;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 32 32">${g.body}</svg>`;
    return (CACHE[kind] = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(g.hx * K)} ${Math.round(g.hy * K)}`);
  }
  // giá trị cursor đầy đủ (có từ khóa dự phòng): dùng cho el.style.cursor
  const css = kind => (url(kind) || '') + ', ' + (KINDS[kind] || 'auto');

  // ---- cài vào trang: biến CSS + quy tắc chung cho phần tử HTML ----
  function install() {
    if (typeof document === 'undefined' || !document.head || document.getElementById('cursors-css')) return;
    const de = document.documentElement.style;
    for (const k of Object.keys(KINDS)) de.setProperty('--c-' + k, url(k));
    const st = document.createElement('style'); st.id = 'cursors-css';
    st.textContent =
      'html{cursor:var(--c-arrow),auto}' +
      'button,select,label,summary,a[href],input[type=checkbox],input[type=radio],input[type=range],[role=button],#picker .it{cursor:var(--c-pointer),pointer}' +
      'button:disabled,[disabled],#picker .it.dis,.dis{cursor:var(--c-no),not-allowed}' +
      'input[type=text],input[type=search],input[type=number],textarea{cursor:text}';
    document.head.appendChild(st);
  }

  // ---- đổi theo vùng trên canvas chính (#c): nút vẽ trong canvas, bản đồ toàn quốc (kéo / đặt tàu ma ở chế độ nhà phát triển) ----
  function wire() {
    if (typeof document === 'undefined') return;
    const cv = document.getElementById('c'); if (!cv) return;
    let last = '';
    const set = kind => { if (kind !== last) { last = kind; cv.style.cursor = css(kind); } };
    function pick(e) {
      try {
        const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height;
        if (typeof ui !== 'undefined' && ui.nat && typeof NatMap !== 'undefined' && NatMap.V && NatMap.V.rect) {
          const q = NatMap.V.rect;
          if (x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]) {
            let over = false; if (typeof btns !== 'undefined') for (const b of btns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { over = true; break; }
            if (!over) { if (NatMap.V.drag && NatMap.V.drag.moved) return 'grabbing'; return (typeof devOK === 'function' && devOK()) ? 'cross' : 'grab'; }
          }
        }
        if (typeof btns !== 'undefined') for (const b of btns) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return 'pointer';
      } catch (err) { /* thiếu biến toàn cục: dùng mũi tên */ }
      return 'arrow';
    }
    cv.addEventListener('mousemove', e => set(pick(e)));
    cv.addEventListener('mousedown', e => { if (e.button === 0) set(pick(e) === 'grab' ? 'grabbing' : pick(e)); });
    cv.addEventListener('mouseup', e => set(pick(e)));
    cv.addEventListener('mouseleave', () => { last = ''; cv.style.cursor = ''; });
    set('arrow');
  }

  const API = { url, css, install, wire, SIZE, TILT };
  root.Cursors = API;
  if (typeof document !== 'undefined') {
    install();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  }
})(typeof window !== 'undefined' ? window : globalThis);
