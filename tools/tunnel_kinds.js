// Phân loại cửa hầm theo mật độ nhà OSM (15–16/12/2026) -> prototype/drive/tunnel-kinds.js
// Chạy: node tools/tunnel_kinds.js   (cần dữ liệu OSM biên dịch ở prototype/drive/world/, đã .gitignore: chỉ chạy được trên máy gốc)
// Loại: 'd' nắp hầm phẳng có nhà/đường trên nắp (hầm ngắn, rừng thưa), 'u' đô thị (mặt toà nhà ở cửa hầm, đèn trần), 'h' đồi có nhà (đồi thấp, nhà OSM mọc trên đồi), 'm' núi/ruộng (như cũ).
// Quy tắc [I]: dens = nhà/km trong ±150 m quanh trục tàu suốt chiều dài hầm; portal = nhà/km quanh hai cửa (±300 m); dày = max ≥ 100.
//   biome game đô thị (đầu/cuối hầm): dày -> 'u'; max < 60, hoặc hầm dài ≥ 2 km mà nhà trong hầm < 60/km -> 'm' (hầm núi bị gán đô thị); còn lại 'u'.   biome khác: dày -> 'h' (nhưng hầm ≥ 2 km mà rừng ≥ 80 % -> 'm'); hầm 'u' dài ≥ 2 km -> 'm', không thì 'm'. fo = tỷ lệ rừng quanh hầm: quyết định độ cao đồi và độ rậm cây.
// Chỉ ghi các hầm KHÁC mặc định cũ (đô thị theo biome = 'u', còn lại 'm').
const fs = require('fs'), path = require('path');
global.window = global; global.localStorage = { getItem: () => null, setItem() { }, removeItem() { } };
const D = path.join(__dirname, '..', 'prototype', 'drive') + path.sep;
require(D + 'data-lines.js'); require(D + 'i18n.js'); const Sim = require(D + 'sim.js'); global.Sim = Sim; require(D + 'world.js');
const LINES = ['tsk', 'toh', 'jts', 'hok', 'nks', 'yam', 'aki'], out = {}, stat = {};
for (const id of LINES) { const dir = D + 'world/' + id; if (!fs.existsSync(dir)) continue; for (const f of fs.readdirSync(dir)) { try { require(dir + '/' + f); } catch (e) { } } }
for (const id of LINES) {
  const L = Sim.lineOf(id), arr = [];
  for (const q of L.struct.filter(q => q[2] === 't')) {
    const a = q[0] * 1000, b = q[1] * 1000, len = b - a; if (len < 60) continue;
    let n = 0, np = 0; World.collect(id, 'down', L.kmEnd, a, b, -150, 150, 0, () => { n++; });
    for (const [x0, x1] of [[a - 300, a + 300], [b - 300, b + 300]]) World.collect(id, 'down', L.kmEnd, x0, x1, -150, 150, 0, () => { np++; });
    const dens = n / (len / 1000), portal = np / 1.2, mx = Math.max(dens, portal), dense = mx >= 100;
    const gu = Sim.biomeAt(L, q[0] - 0.03) === 'urban' || Sim.biomeAt(L, q[1] + 0.03) === 'urban', old = gu ? 'u' : 'm';
    let nf = 0, nt = 0; for (let x = a; x <= b; x += 20) for (let d = -200; d <= 200; d += 20) { const c = World.landAt(id, x, d); if (c) { nt++; if ('fseo'.includes(String.fromCharCode(c))) nf++; } }
    const fo = nt >= 8 ? +(nf / nt).toFixed(2) : 0.5;      // tỷ lệ rừng (f/s/e/o) trong ±200 m quanh hầm theo lớp phủ đất OSM; thiếu dữ liệu: 0,5
    let kind = gu ? (dense ? 'u' : mx < 60 || (len >= 2000 && dens < 60) ? 'm' : 'u') : (dense ? 'h' : 'm');
    // nắp hầm phẳng ('d', cut-and-cover): hầm ngắn có nhà hoặc đường bộ (không cầu) ngay trên nắp (|d| < 8 / 12 m), rừng thưa (< 40 %): nắp thấp, nhà/đường nằm trên mặt phẳng
    let above = 0, roads = 0; World.collect(id, 'down', L.kmEnd, a, b, -8, 8, 0, () => { above++; });
    for (const c of World.chunks(id, a, b)) for (const r of c.d.r) { if (r.br) continue; for (let i = 0; i < r.s.length; i++) { const sx = c.s0 + r.s[i]; if (sx >= a && sx <= b && Math.abs(r.d[i]) < 12) { roads++; break; } } }
    // kè bê tông chống sạt mái dốc ở cửa hầm: hai bên cửa đều là đồi rừng (≥ 60 % rừng trong 150 m trước cửa, d từ 20 đến 100 m mỗi bên); cửa ra thẳng đồng bằng thì không
    const ring = (x0, x1) => { let n1 = 0, nt1 = 0; for (const sg of [-1, 1]) { let ns = 0, nts = 0; for (let x = x0; x <= x1; x += 20) for (let d = 20; d <= 100; d += 20) { const c = World.landAt(id, x, sg * d); if (c) { nts++; if ('fseo'.includes(String.fromCharCode(c))) ns++; } } n1 += ns >= 0.6 * nts && nts >= 5 ? 1 : 0; nt1 += nts; } return n1 === 2 ? 1 : 0; };
    const pa = ring(a - 150, a), pb = ring(b, b + 150);
    if (kind === 'h' && len >= 2000 && fo >= 0.8) kind = 'm';
    if (kind === 'u' && len >= 2000) kind = 'm';      // hầm đô thị thật ngắn (Ueno ~1,5 km); hầm dài ≥ 2 km chui qua núi dù hai đầu ở khu đông dân (六甲 16 km, 己斐, 高塚山, 須磨, 東山)      // hầm dài dưới rừng dày là núi thật dù hai cửa có nhà (泉越, 蒲原, 音羽山, 府中…)
    if ((kind === 'h' || kind === 'm') && len < 700 && (above >= 1 || roads >= 1) && fo < 0.4) kind = 'd';
    (stat[id] = stat[id] || {})[kind + (kind === old ? '' : '*')] = ((stat[id] || {})[kind + (kind === old ? '' : '*')] || 0) + 1;
    if (kind !== old || pa || pb) arr.push([+q[0].toFixed(3), +q[1].toFixed(3), kind, q[3] || '', fo, pa, pb]);
  }
  if (arr.length) out[id] = arr;
}
const body = '// Sinh bởi tools/tunnel_kinds.js (mật độ nhà OSM quanh từng hầm); không sửa tay. Loại hầm KHÁC mặc định theo biome: [km đầu, km cuối, loại, tên, tỷ lệ rừng 0–1, kè bê tông cửa đầu 0/1, kè bê tông cửa cuối 0/1]; u đô thị · h đồi có nhà · m núi/ruộng.\nwindow.TUNNEL_KIND = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(D + 'tunnel-kinds.js', body); console.log(JSON.stringify(stat)); for (const id in out) console.log(id, out[id].length, out[id].slice(0, 3).map(r => r.join(' ')).join(' | '));
