// Sinh docs/data/haisen/intro_routes.js cho mockup intro (kiểu I: các tuyến nở từ Tokyo đúng toạ độ).
// Nguồn: prototype/drive/data-lines.js (toạ độ ga thật) và japanmap.js (viền 47 tỉnh, geoBoundaries). Chạy: node tools/haisen_intro_routes.js
// Mỗi đoạn tuyến (SEGS) lấy y hệt natmap.js: cùng màu, cùng khoảng ga. D = khoảng cách theo km từ Tokyo (Nishi-Kyushu cộng thêm km của Takeo-Onsen trên tuyến chính).
const fs = require('fs'), path = require('path');
global.window = global; global.document = {};
const DRIVE = path.join(__dirname, '..', 'prototype', 'drive');
require(path.join(DRIVE, 'data-lines.js')); require(path.join(DRIVE, 'japanmap.js'));
const LN = global.LINES;
const SEGS = [
  { key: 'tohoku', name: 'Tohoku', line: 'toh', a: 0, b: 22, col: '#41934c' }, { key: 'hokkaido', name: 'Hokkaido', line: 'toh', a: 22, b: 25, col: '#9ACD32' },
  { key: 'joetsu', name: 'Joetsu', line: 'jts', a: 2, b: 11, col: '#f58d79' }, { key: 'hokuriku', name: 'Hokuriku', line: 'hok', a: 5, b: 23, col: '#800080' },
  { key: 'yamagata', name: 'Yamagata', line: 'yam', a: 8, b: 999, col: '#f36221' }, { key: 'akita', name: 'Akita', line: 'aki', a: 17, b: 999, col: '#ED4399' },
  { key: 'tokaido', name: 'Tokaido', line: 'tsk', a: 0, b: 16, col: '#1153af' }, { key: 'sanyo', name: "San'yo", line: 'tsk', a: 16, b: 34, col: '#24197c' },
  { key: 'kyushu', name: 'Kyushu', line: 'tsk', a: 34, b: 45, col: '#FF69B4' }, { key: 'nishikyushu', name: 'Nishi-Kyushu', line: 'nks', a: 0, b: 4, col: '#E50012' }];
const MEDIUM = ['Tokyo', 'Omiya', 'Takasaki', 'Fukushima', 'Morioka', 'Shin-Osaka', 'Hakata', 'Shin-Aomori', 'Nagoya', 'Niigata', 'Kanazawa'];
// Tokyo là gốc km cho mọi tuyến trừ Nishi-Kyushu (gốc là Takeo-Onsen): cộng km của Takeo-Onsen trên tuyến Tokaido-Sanyo-Kyushu
const n0 = LN.nks.stations[0], takeo = LN.tsk.stations.reduce((b, s) => Math.hypot(s.lat - n0.lat, s.lon - n0.lon) < Math.hypot(b.lat - n0.lat, b.lon - n0.lon) ? s : b); const nksOff = takeo.km - n0.km;      // ga đầu Nishi-Kyushu trùng ga Takeo-Onsen của tuyến chính
const routes = [];
for (const sg of SEGS) {
  const L = LN[sg.line]; if (!L) continue; const pts = [];
  for (let i = sg.a; i <= sg.b && i < L.stations.length; i++) { const s = L.stations[i]; pts.push([+s.lon.toFixed(4), +s.lat.toFixed(4), +((s.km + (sg.line === 'nks' ? nksOff : 0))).toFixed(1), s.en, MEDIUM.includes(s.en) ? 1 : 0]); }
  routes.push({ key: sg.key, name: sg.name, col: sg.col, pts });
}
// viền Nhật: rút gọn Douglas-Peucker (0,012°), bỏ vòng nhỏ
function dp(p, e) { if (p.length < 3) return p; let mx = 0, mi = 0; const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  for (let i = 1; i < p.length - 1; i++) { let d; if (!L2) d = Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); else { const t = Math.max(0, Math.min(1, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dy) / L2)); d = Math.hypot(p[i][0] - a[0] - t * dx, p[i][1] - a[1] - t * dy); } if (d > mx) { mx = d; mi = i; } }
  return mx > e ? dp(p.slice(0, mi + 1), e).slice(0, -1).concat(dp(p.slice(mi), e)) : [a, b]; }
const rings = [];
for (const pref of global.JPMAP) for (const r of pref.r) { const pts = []; for (let i = 0; i + 1 < r.length; i += 2) pts.push([r[i] / 1000, r[i + 1] / 1000]); const q = dp(pts, 0.012); if (q.length >= 4) rings.push(q.map(p => [+p[0].toFixed(3), +p[1].toFixed(3)])); }
const out = '// Sinh tự động bởi tools/haisen_intro_routes.js từ data-lines.js và japanmap.js (toạ độ ga thật; viền geoBoundaries ODbL). Dùng cho intro_mockup.html kiểu I.\nwindow.INTRO_ROUTES = ' + JSON.stringify({ routes, rings, max: Math.max(...routes.flatMap(r => r.pts.map(p => p[2]))) }) + ';\n';
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'data', 'haisen', 'intro_routes.js'), out);
console.log('ok', routes.map(r => r.key + ':' + r.pts.length + ' D=' + r.pts[0][2] + '→' + r.pts[r.pts.length - 1][2]).join(' | '), '| rings', rings.length, '| bytes', out.length);
