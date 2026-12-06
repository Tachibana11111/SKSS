// Bản thử Three.js: cảnh 3D dọc tuyến thật (đường cong, kết cấu, vùng đô thị/núi, ga) dựng theo từng đoạn quanh tàu.
// Chỉ đọc dữ liệu tuyến của game (Sim.lineOf): không đụng tới mô phỏng. Tàu chạy tự do theo phím, không có ATC/biểu đồ.
// Kỹ thuật: hình khối đơn giản gộp thành một lưới cho mỗi đoạn 300 m (màu theo đỉnh, không texture), núi xa dựng theo khối 5 km, sương mù, sinh/hủy đoạn quanh tàu.
// Nhãn: dữ liệu đường cong / kết cấu / vùng đô thị-núi / vị trí ga lấy từ game [D]; độ dốc, vùng biển, dáng núi, nhà cửa là suy ra/ngẫu nhiên [I].
import * as THREE from '../drive/vendor/three.module.min.js';

const Q = new URLSearchParams(location.search), LINE = Q.get('line') || 'tsk', KM0 = +(Q.get('km') || 0);
const L = Sim.lineOf(LINE), STRUCT = L.struct || [], CURVES = L.curves || [], BIO = L.meta.biomes || [];
const CH = 300, LOOK = 3200, BACK = 500, DS = 5, GAUGE = 2.15, FAR_BLK = 5000, FAR_LOOK = 14000;      // chiều dài đoạn, tầm nhìn trước/sau (m), bước lấy mẫu đường (m), nửa khoảng cách hai đường, khối núi xa
const KM_END = L.kmEnd;
const SEA = LINE === 'tsk' ? [[76, 94], [140, 153], [248.5, 257.5]] : [];      // đoạn nhìn thấy biển ở phía trái (Sagami, Suruga, Hamana/Enshu) [I]

// ---------- tiện ích ----------
const rngOf = seed => { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const col = h => new THREE.Color(h), mix = (a, b, t) => a.clone().lerp(b, t);
const kindAt = (km, arr, d) => { for (const [a, b, k] of arr) if (km >= a && km < b) return k; return d; };
const structAt = km => kindAt(km, STRUCT, 'g'), biomeAt = km => kindAt(km, BIO, 'rural');
const curveAt = km => { for (const [a, b, R, sg] of CURVES) if (km >= a && km < b) return { R, sg }; return null; };
const gradeAt = km => Math.sin(km * 0.37 + 1.1) * 4 + Math.sin(km * 0.91 + 0.4) * 2;      // ‰ (bản thử)
const inSea = km => SEA.some(([a, b]) => km >= a && km < b);
const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };

// ---------- đường ray: tích phân hướng và độ cao theo quãng đường s (m) ----------
const path = { x: [0], y: [0], z: [0], th: [0] };
const kmOf = s => KM0 + s / 1000;
function extendPath(sMax) {
  while (path.x.length * DS <= sMax) {
    const i = path.x.length - 1, km = kmOf(i * DS), c = curveAt(km);
    const th = path.th[i] + (c ? (DS / c.R) * c.sg : 0), g = gradeAt(km) / 1000;
    path.th.push(th); path.x.push(path.x[i] + Math.sin(th) * DS); path.z.push(path.z[i] + Math.cos(th) * DS); path.y.push(path.y[i] + g * DS);
  }
}
function at(s) { s = Math.max(0, s); const f = s / DS, i = Math.floor(f), t = f - i; extendPath(s + DS * 3); const m = a => a[i] + (a[i + 1] - a[i]) * t; return { x: m(path.x), y: m(path.y), z: m(path.z), th: m(path.th) }; }
const fwd = th => [Math.sin(th), Math.cos(th)], side = th => [Math.cos(th), -Math.sin(th)];      // side "+": bên TRÁI khi nhìn theo hướng chạy (camera nhìn +z thì +x nằm bên trái)

// ---------- bộ dựng lưới (màu theo đỉnh, không chỉ số: phẳng) ----------
const SUN = new THREE.Vector3(-0.5, 1, 0.35).normalize();
class Mesh3 {
  constructor() { this.p = []; this.c = []; }
  triC(a, b, c, ka, kb, kc) { this.p.push(...a, ...b, ...c); this.c.push(ka.r, ka.g, ka.b, kb.r, kb.g, kb.b, kc.r, kc.g, kc.b); }
  tri(a, b, c, k) { this.triC(a, b, c, k, k, k); }
  quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
  quadC(a, b, c, d, ka, kb, kc, kd) { this.triC(a, b, c, ka, kb, kc); this.triC(a, c, d, ka, kc, kd); }
  box(cx, cy, cz, w, h, d, th, k) {      // hộp xoay quanh trục đứng theo hướng th; cy là đáy. Mặt bên tối dần xuống chân (giả đổ bóng)
    const f = fwd(th), s = side(th), pts = (dx, dy, dz) => [cx + s[0] * dx + f[0] * dz, cy + dy, cz + s[1] * dx + f[1] * dz], hw = w / 2, hd = d / 2;
    const v = [pts(-hw, 0, -hd), pts(hw, 0, -hd), pts(hw, 0, hd), pts(-hw, 0, hd), pts(-hw, h, -hd), pts(hw, h, -hd), pts(hw, h, hd), pts(-hw, h, hd)];
    const sd = (m) => [k.clone().multiplyScalar(m * 0.72), k.clone().multiplyScalar(m)];      // [chân, đỉnh]
    this.quad(v[4], v[7], v[6], v[5], k.clone().multiplyScalar(1.08)); this.quad(v[0], v[1], v[2], v[3], k.clone().multiplyScalar(0.4));
    for (const [a, b, c, d, m] of [[0, 4, 5, 1, 0.9], [2, 6, 7, 3, 0.9], [1, 5, 6, 2, 0.75], [3, 7, 4, 0, 0.75]]) { const [lo, hi] = sd(m); this.quadC(v[a], v[b], v[c], v[d], lo, hi, hi, lo); }
  }
  roof(cx, cy, cz, w, d, h, th, k) {      // mái hai dốc (nhà dân)
    const f = fwd(th), s = side(th), P = (dx, dy, dz) => [cx + s[0] * dx + f[0] * dz, cy + dy, cz + s[1] * dx + f[1] * dz], hw = w / 2 + 0.4, hd = d / 2 + 0.4;
    const a = P(-hw, 0, -hd), b = P(hw, 0, -hd), c = P(hw, 0, hd), dd = P(-hw, 0, hd), r0 = P(0, h, -hd), r1 = P(0, h, hd);
    this.quad(a, dd, r1, r0, k.clone().multiplyScalar(0.95)); this.quad(b, r0, r1, c, k.clone().multiplyScalar(0.7)); this.tri(a, r0, b, k.clone().multiplyScalar(0.8)); this.tri(dd, c, r1, k.clone().multiplyScalar(0.8));
  }
  cone(cx, cy, cz, r, h, k) { const n = 6; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; this.tri([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r], [cx + Math.cos(b) * r, cy, cz + Math.sin(b) * r], [cx, cy + h, cz], k.clone().multiplyScalar(0.78 + 0.22 * Math.cos(a))); } }
  build(shadeSun) {
    if (shadeSun) for (let i = 0; i < this.p.length; i += 9) {      // bake ánh sáng theo pháp tuyến (cho vật liệu không chiếu sáng)
      const A = new THREE.Vector3(this.p[i], this.p[i + 1], this.p[i + 2]), B = new THREE.Vector3(this.p[i + 3], this.p[i + 4], this.p[i + 5]), Cc = new THREE.Vector3(this.p[i + 6], this.p[i + 7], this.p[i + 8]);
      const n = B.sub(A).cross(Cc.sub(A)).normalize(); if (n.y < 0) n.negate(); const f = 0.62 + 0.5 * Math.max(0, n.dot(SUN)); for (let j = 0; j < 9; j++) this.c[i + j] *= f;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.computeVertexNormals(); return g;
  }
}
const MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
const MAT_FAR = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide });
const C = {
  grass: col(0x79a84e), dirt: col(0x9b8a68), city: col(0xa9aaa5), ballast: col(0x938f86), slab: col(0xbcb9b0), rail: col(0x4a4f56), mast: col(0x8d979e), conc: col(0xb2b0a8), tunnel: col(0x6a6c70),
  rock: col(0x5f7f4b), forest: col(0x4f7442), water: col(0x4c86b3), sand: col(0xd4c79a), roof: col(0xdfe1e4), tree: col(0x2f6e37), tree2: col(0x4b8a3c), trunk: col(0x5b4630), field: col(0xc3ba5c), paddy: col(0x86b650), yellow: col(0xe8c93a), wire: col(0x2d3238),
  white: col(0xffffff), blue: col(0x1d4ea6), glass: col(0x2a3a4d)
};
const BLD = [0xe6e2d6, 0xcdd2d6, 0xbab6ad, 0xf0ebdd, 0xb2bcc6, 0xd9d2c3, 0xa8b2a6].map(col), ROOFS = [0x8e4b3c, 0x4c5963, 0x6a5a4c, 0x7d3d34].map(col);

// ---------- một đoạn 300 m ----------
function buildChunk(ci) {
  const s0 = ci * CH, M = new Mesh3(), rnd = rngOf(ci + 17 + KM0 * 7), pts = [];
  for (let s = s0; s <= s0 + CH + 0.001; s += DS) pts.push(at(s));
  const kmMid = kmOf(s0 + CH / 2), st = structAt(kmMid), bio = biomeAt(kmMid), tunnel = st === 't', via = st === 'v', bridge = st === 'b', sea = inSea(kmMid);
  const gnd = p => p.y - (via ? 12 : bridge ? 8 : 1.4);
  const noise = (a, d) => Math.sin(a * 0.013 + d * 0.021) * Math.sin(a * 0.007 - d * 0.017 + 2);
  const hill = bio === 'mountain' ? 1 : tunnel ? 0.6 : 0;
  const lat = [7, 14, 40, 120, 300, 700];
  const ground = (j, i, sg) => {
    const k = (s0 + i * DS), v = 0.9 + 0.2 * hash(Math.floor(k / 40) + j * 7, sg + 3);
    if (j < 1) return mix(C.dirt, C.ballast, 0.4);
    if (sea && sg > 0 && j >= 2) return j > 3 ? C.sand : mix(C.sand, C.grass, 0.4);
    if (tunnel || bio === 'mountain') return mix(C.rock, C.forest, hash(Math.floor(k / 90), j)).multiplyScalar(v);
    if (bio === 'urban') return mix(C.city, C.grass, j > 3 ? 0.5 : 0.1).multiplyScalar(v);
    const t = (Math.floor(k / 55) + j + (sg > 0 ? 1 : 0)) % 3; return (t === 0 ? C.field : t === 1 ? C.paddy : C.grass).clone().multiplyScalar(v);
  };
  const ribbon = () => {
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < lat.length - 1; j++) for (const sg of [1, -1]) {
      const a = pts[i], b = pts[i + 1], sa = side(a.th), sb = side(b.th), d0 = lat[j], d1 = lat[j + 1];
      const hf = (p, d, s) => {
        let h = gnd(p);
        if (tunnel) h = p.y + 9 * Math.max(0, 1 - d / 55) + (d > 55 ? Math.max(0, 40 * noise(s, d)) * (d / 400) : 0) - (d > 150 ? 4 : 0);
        else if (d > 60 && hill && !(sea && sg > 0)) h += (d - 60) * 0.18 * hill * (0.5 + 0.5 * noise(s, d)) + 8 * Math.abs(noise(s * 1.7, d)) * hill;
        else if (!via && !bridge) h += 0.4 * noise(s, d);
        if (sea && sg > 0 && d > 50) h -= Math.min(1, (d - 50) / 160) * 26;      // bờ biển dốc xuống mặt biển
        return h;
      };
      const P = (p, sd, d, ss) => [p.x + sd[0] * d * sg, hf(p, d, ss), p.z + sd[1] * d * sg], kk = ground(j, i, sg);
      const A = P(a, sa, d0, s0 + i * DS), B = P(a, sa, d1, s0 + i * DS), Cc = P(b, sb, d1, s0 + (i + 1) * DS), D = P(b, sb, d0, s0 + (i + 1) * DS);
      sg > 0 ? M.quad(A, B, Cc, D, kk) : M.quad(A, D, Cc, B, kk);
    }
  };
  ribbon();
  if (sea) for (let i = 0; i < pts.length - 1; i += 4) { const a = pts[i], b = pts[Math.min(i + 4, pts.length - 1)], sa = side(a.th), sb = side(b.th), y = a.y - 27; M.quad([a.x + sa[0] * 210, y, a.z + sa[1] * 210], [a.x + sa[0] * 9000, y, a.z + sa[1] * 9000], [b.x + sb[0] * 9000, y, b.z + sb[1] * 9000], [b.x + sb[0] * 210, y, b.z + sb[1] * 210], C.water); }
  if (bridge) for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], sa = side(a.th), sb = side(b.th); M.quad([a.x + sa[0] * 130, a.y - 9.2, a.z + sa[1] * 130], [a.x - sa[0] * 130, a.y - 9.2, a.z - sa[1] * 130], [b.x - sb[0] * 130, b.y - 9.2, b.z - sb[1] * 130], [b.x + sb[0] * 130, b.y - 9.2, b.z + sb[1] * 130], C.water); }
  // đường: nền đá, tấm bê tông, ray, dây điện
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], sa = side(a.th), sb = side(b.th), w = 7, y0 = a.y - 0.25, y1 = b.y - 0.25;
    M.quad([a.x + sa[0] * w, y0, a.z + sa[1] * w], [a.x - sa[0] * w, y0, a.z - sa[1] * w], [b.x - sb[0] * w, y1, b.z - sb[1] * w], [b.x + sb[0] * w, y1, b.z + sb[1] * w], C.ballast);
    for (const tr of [-GAUGE, GAUGE]) {
      const lw = 1.5; M.quad([a.x + sa[0] * (tr + lw), y0 + 0.02, a.z + sa[1] * (tr + lw)], [a.x + sa[0] * (tr - lw), y0 + 0.02, a.z + sa[1] * (tr - lw)], [b.x + sb[0] * (tr - lw), y1 + 0.02, b.z + sb[1] * (tr - lw)], [b.x + sb[0] * (tr + lw), y1 + 0.02, b.z + sb[1] * (tr + lw)], C.slab);
      for (const rr of [-0.72, 0.72]) M.box((a.x + b.x) / 2 + sa[0] * (tr + rr), a.y - 0.2, (a.z + b.z) / 2 + sa[1] * (tr + rr), 0.08, 0.2, DS + 0.1, a.th, C.rail);
      const wy = 5.4; M.quad([a.x + sa[0] * (tr + 0.02), a.y + wy, a.z + sa[1] * (tr + 0.02)], [a.x + sa[0] * (tr - 0.02), a.y + wy, a.z + sa[1] * (tr - 0.02)], [b.x + sb[0] * (tr - 0.02), b.y + wy, b.z + sb[1] * (tr - 0.02)], [b.x + sb[0] * (tr + 0.02), b.y + wy, b.z + sb[1] * (tr + 0.02)], C.wire);      // dây dẫn điện
    }
    if (via || bridge) M.box(a.x, a.y - 1.4, a.z, 12, 1.2, DS + 0.1, a.th, C.conc);      // sàn cầu cạn
  }
  for (let s = Math.ceil(s0 / 50) * 50; s < s0 + CH; s += 50) {      // trụ điện + xà ngang
    const p = at(s), sd = side(p.th); for (const sg of [-1, 1]) { M.box(p.x + sd[0] * 4.6 * sg, p.y - 0.2, p.z + sd[1] * 4.6 * sg, 0.35, 8.2, 0.35, p.th, C.mast); M.box(p.x + sd[0] * 2.3 * sg, p.y + 5.9, p.z + sd[1] * 2.3 * sg, 4.8, 0.2, 0.2, p.th, C.mast); }
    if (via) for (const sg of [-1, 1]) M.box(p.x + sd[0] * 3.2 * sg, p.y - 12, p.z + sd[1] * 3.2 * sg, 1.4, 10.8, 1.4, p.th, C.conc);
  }
  // hầm: tường, mái; cửa hầm hai đầu
  if (tunnel) for (let i = 0; i < pts.length - 1; i++) { const a = pts[i]; for (const sg of [-1, 1]) { const sd = side(a.th); M.box(a.x + sd[0] * 5.2 * sg, a.y - 0.2, a.z + sd[1] * 5.2 * sg, 0.6, 7.2, DS + 0.1, a.th, C.tunnel); } M.box(a.x, a.y + 7, a.z, 11, 0.6, DS + 0.1, a.th, C.tunnel); }
  // nhà, cây theo vùng
  const nB = tunnel ? 0 : bio === 'urban' ? 80 : bio === 'mountain' ? 8 : 26, nT = tunnel ? 0 : bio === 'mountain' ? 110 : bio === 'urban' ? 20 : 45;
  for (let n = 0; n < nB; n++) {
    const s = s0 + rnd() * CH, p = at(s), sd = side(p.th), sg = rnd() < 0.5 ? -1 : 1; if (sea && sg > 0) continue;
    const d = (bio === 'urban' ? 16 : 22) + rnd() * (bio === 'urban' ? 140 : 170), y0 = gnd(p), x = p.x + sd[0] * d * sg, z = p.z + sd[1] * d * sg;
    if (bio === 'urban') { const h = 8 + rnd() ** 2.2 * 90, w = 10 + rnd() * 22, dd = 10 + rnd() * 22, k = BLD[(rnd() * BLD.length) | 0]; M.box(x, y0, z, w, h, dd, p.th + (rnd() - 0.5) * 0.3, k); if (rnd() < 0.5) M.box(x, y0 + h, z, w * 0.5, 2.5, dd * 0.5, p.th, C.mast); }
    else { const w = 7 + rnd() * 6, dd = 8 + rnd() * 6, h = 3.5 + rnd() * 2.5, th = p.th + (rnd() - 0.5) * 0.5; M.box(x, y0, z, w, h, dd, th, BLD[(rnd() * BLD.length) | 0]); M.roof(x, y0 + h, z, w, dd, 2.4 + rnd() * 1.2, th, ROOFS[(rnd() * ROOFS.length) | 0]); }
  }
  for (let n = 0; n < nT; n++) {
    const s = s0 + rnd() * CH, p = at(s), sd = side(p.th), sg = rnd() < 0.5 ? -1 : 1; if (sea && sg > 0) continue;
    const d = 10 + rnd() * (bio === 'mountain' ? 260 : 120), x = p.x + sd[0] * d * sg, z = p.z + sd[1] * d * sg, gy = gnd(p) + (bio === 'mountain' && d > 60 ? (d - 60) * 0.18 * 0.5 : 0), t = rnd();
    M.box(x, gy, z, 0.5, 2.5, 0.5, 0, C.trunk); M.cone(x, gy + 2, z, 2.2 + rnd() * 1.6, 6 + rnd() * 4, t < 0.5 ? C.tree : C.tree2);
  }
  // ga: sân ga hai bên, vạch vàng, mái, nhà ga
  for (const stn of L.stations) {
    const ss = (stn.km - KM0) * 1000; if (ss < s0 || ss >= s0 + CH) continue;
    for (const sg of [-1, 1]) for (let o = -200; o <= 200; o += 12) {
      const p = at(ss + o), sd = side(p.th); M.box(p.x + sd[0] * 9 * sg, p.y - 1.1, p.z + sd[1] * 9 * sg, 8, 1.2, 12.1, p.th, C.conc); M.box(p.x + sd[0] * 5.2 * sg, p.y + 0.09, p.z + sd[1] * 5.2 * sg, 0.5, 0.02, 12.1, p.th, C.yellow);
      if (o % 24 === 0) M.box(p.x + sd[0] * 12.6 * sg, p.y, p.z + sd[1] * 12.6 * sg, 0.5, 5.2, 0.5, p.th, C.mast);
    }
    for (let o = -150; o <= 150; o += 12) { const p = at(ss + o); M.box(p.x, p.y + 5.2, p.z, 24, 0.5, 12.2, p.th, C.roof); }
    { const p = at(ss), sd = side(p.th); M.box(p.x + sd[0] * 40, p.y - 1.4, p.z + sd[1] * 40, 40, 22, 60, p.th, BLD[2]); M.box(p.x + sd[0] * 40, p.y + 20.6, p.z + sd[1] * 40, 36, 1.4, 52, p.th, C.glass); }
  }
  return new THREE.Mesh(M.build(), MAT);
}

// ---------- núi xa: khối 5 km, hai lớp (gần xanh, xa xanh nhạt hơn) ----------
function buildFar(bi) {
  const M = new Mesh3(), sa0 = bi * FAR_BLK, SK = col(0xaecbe6), step = 250;
  const bio = biomeAt(kmOf(sa0 + FAR_BLK / 2)), amp = bio === 'mountain' ? 1 : bio === 'urban' ? 0.3 : 0.6, seaB = inSea(kmOf(sa0 + FAR_BLK / 2));
  for (const sg of [-1, 1]) for (const [layer, dist, base, haze] of [[0, 4200, 420, 0.28], [1, 8200, 900, 0.55], [2, 13000, 1500, 0.78]]) {
    if (seaB && sg > 0) continue;
    const colr = mix(col(layer === 0 ? 0x5e7f54 : layer === 1 ? 0x59765f : 0x56706a), SK, haze);
    let prev = null;
    for (let s = sa0; s <= sa0 + FAR_BLK + 0.01; s += step) {
      const p = at(s), sd = side(p.th), n = hash(Math.floor(s / step), layer * 5 + sg + 11), n2 = hash(Math.floor(s / 700), layer + 4);
      const h = base * amp * (0.35 + 0.65 * n2) * (0.6 + 0.4 * n) + 30, off = dist + 700 * hash(Math.floor(s / step), layer + 40);
      const cur = [[p.x + sd[0] * (off - 1800) * sg, p.y - 40, p.z + sd[1] * (off - 1800) * sg], [p.x + sd[0] * off * sg, p.y + h, p.z + sd[1] * off * sg], [p.x + sd[0] * (off + 2200) * sg, p.y - 40, p.z + sd[1] * (off + 2200) * sg]];
      if (prev) for (let k = 0; k < 2; k++) { const A = prev[k], B = prev[k + 1], D = cur[k], Cc = cur[k + 1], cc = colr.clone().multiplyScalar(k === 0 ? 1.05 : 0.88); M.quad(A, B, Cc, D, cc); }
      prev = cur;
    }
  }
  return new THREE.Mesh(M.build(true), MAT_FAR);
}

// ---------- tàu ngược chiều (đường bên cạnh) ----------
const CAR_L = 25, CAR_GAP = 0.6, NCAR = 16;
function carGeo(head) {
  const M = new Mesh3(); M.box(0, 0.6, 0, 3.4, 3.4, CAR_L, 0, C.white); M.box(0, 1.25, 0, 3.46, 0.42, CAR_L + 0.02, 0, C.blue); M.box(0, 2.0, 0, 3.47, 0.95, CAR_L - 1.2, 0, C.glass); M.box(0, 0.1, 0, 2.6, 0.7, CAR_L - 3, 0, C.rail); M.box(0, 4.0, 0, 2.2, 0.35, CAR_L - 6, 0, C.mast);
  if (head) { M.box(0, 0.6, CAR_L / 2 + 2, 3.2, 3.0, 4, 0, C.white); M.box(0, 0.6, CAR_L / 2 + 5, 2.7, 2.4, 3, 0, C.white); M.box(0, 0.7, CAR_L / 2 + 7.6, 1.9, 1.7, 2.4, 0, C.white); M.box(0, 1.9, CAR_L / 2 + 7.6, 1.8, 0.7, 2.45, 0, C.glass); }
  return M.build();
}
const GEO_MID = carGeo(false), GEO_HEAD = carGeo(true);
function makeTrain() { const g = new THREE.Group(); for (let k = 0; k < NCAR; k++) { const m = new THREE.Mesh(k === 0 ? GEO_HEAD : GEO_MID, MAT); m.matrixAutoUpdate = true; g.add(m); } return g; }

// ---------- cảnh, trời, ánh sáng ----------
const R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.appendChild(R.domElement);
const scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xbcd6ee, 1000, 7800);
const hemi = new THREE.HemisphereLight(0xdfeaf5, 0x8a936f, 1.15), sun = new THREE.DirectionalLight(0xfff2d8, 1.35); sun.position.copy(SUN); scene.add(hemi, sun);
const cam = new THREE.PerspectiveCamera(62, 1, 1.0, 40000); scene.add(cam);
const SKYV = { day: { top: 0x3f7fd0, mid: 0x86b8e8, hor: 0xcfe3f3, fog: 0xc3dbef, sun: 0xfff2d8, hemi: 0xdfeaf5, far: 0xffffff }, dusk: { top: 0x28345f, mid: 0xc9708a, hor: 0xffc58a, fog: 0xe8b890, sun: 0xffb070, hemi: 0xe8c2a8, far: 0xf2b8a0 } };
const skyGeo = new THREE.SphereGeometry(30000, 24, 16), skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(skyGeo.attributes.position.count * 3), 3)); const sky = new THREE.Mesh(skyGeo, skyMat); sky.renderOrder = -2; sky.frustumCulled = false; scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(900, 24), new THREE.MeshBasicMaterial({ color: 0xfffbe6, fog: false, depthWrite: false })); sunDisc.renderOrder = -1; scene.add(sunDisc);
let skyMode = 'day';
function setSky(mode) {
  skyMode = mode; const k = SKYV[mode], pos = skyGeo.attributes.position, c = skyGeo.attributes.color, top = col(k.top), mid = col(k.mid), hor = col(k.hor);
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 30000, t = Math.max(0, y), cc = t < 0.25 ? mix(hor, mid, t / 0.25) : mix(mid, top, Math.min(1, (t - 0.25) / 0.6)); if (y < 0) cc.copy(hor); c.setXYZ(i, cc.r, cc.g, cc.b); }
  c.needsUpdate = true; scene.fog.color.set(k.fog); sun.color.set(k.sun); hemi.color.set(k.hemi); sunDisc.material.color.set(mode === 'day' ? 0xfffbe6 : 0xffd9a0); MAT_FAR.color.set(k.far);
}
setSky('day');

// ---------- vòng lặp ----------
const chunks = new Map(), fars = new Map(); let s = 0, v = 0, target = 250 / 3.6, fps = 60, tPrev = performance.now(), train = null, trainS = 0, nextTrain = 6;
const hud = document.getElementById('hud');
addEventListener('keydown', e => { const k = e.key; if (k === 'ArrowUp' || k === 'w') target = Math.min(360 / 3.6, target + 20 / 3.6); else if (k === 'ArrowDown' || k === 's') target = Math.max(0, target - 20 / 3.6); else if (/^[0-9]$/.test(k)) target = (+k * 40) / 3.6; else if (k === 't' || k === 'T') setSky(skyMode === 'day' ? 'dusk' : 'day'); });
function resize() { R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();
function manage() {
  const c0 = Math.floor((s - BACK) / CH), c1 = Math.floor((s + LOOK) / CH); let built = 0;
  for (let ci = Math.max(0, c0); ci <= c1 && built < 2; ci++) if (!chunks.has(ci)) { const m = buildChunk(ci); chunks.set(ci, m); scene.add(m); built++; }
  for (const [ci, m] of chunks) if (ci < c0 - 1 || ci > c1 + 2) { scene.remove(m); m.geometry.dispose(); chunks.delete(ci); }
  const f0 = Math.floor((s - 2500) / FAR_BLK), f1 = Math.floor((s + FAR_LOOK) / FAR_BLK); let fb = 0;
  for (let bi = Math.max(0, f0); bi <= f1 && fb < 1; bi++) if (!fars.has(bi)) { const m = buildFar(bi); fars.set(bi, m); scene.add(m); fb++; }
  for (const [bi, m] of fars) if (bi < f0 - 1 || bi > f1 + 1) { scene.remove(m); m.geometry.dispose(); fars.delete(bi); }
}
function updateTrain(dt) {
  nextTrain -= dt; if (!train && nextTrain <= 0) { train = makeTrain(); scene.add(train); trainS = s + 3800; nextTrain = 25 + Math.random() * 25; }
  if (!train) return; trainS -= 78 * dt;      // ~280 km/h ngược chiều
  for (let k = 0; k < NCAR; k++) { const sc = trainS + k * (CAR_L + CAR_GAP + (k === 0 ? 0 : 0)), p = at(sc), sd = side(p.th), m = train.children[k]; m.position.set(p.x - sd[0] * GAUGE, p.y - 0.2, p.z - sd[1] * GAUGE); m.rotation.y = p.th + Math.PI; }
  if (trainS + NCAR * (CAR_L + CAR_GAP) < s - 300) { scene.remove(train); train = null; }
}
function frame(now) {
  const dt = Math.min(0.1, (now - tPrev) / 1000); tPrev = now; fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  v += (target - v) * Math.min(1, dt * 0.6); s += v * dt; if (kmOf(s) > KM_END) s = 0;
  manage(); updateTrain(dt);
  const p = at(s), q = at(s + 25), sd = side(p.th); cam.position.set(p.x + sd[0] * GAUGE, p.y + 3.0, p.z + sd[1] * GAUGE); cam.lookAt(q.x + sd[0] * GAUGE, q.y + 2.6, q.z + sd[1] * GAUGE);
  sky.position.copy(cam.position); sunDisc.position.copy(cam.position).addScaledVector(SUN, 24000); sunDisc.lookAt(cam.position);
  R.render(scene, cam);
  const km = kmOf(s), st = structAt(km), c = curveAt(km); hud.textContent = `${LINE} km ${km.toFixed(2)} · ${(v * 3.6) | 0} km/h · ${st === 't' ? 'hầm' : st === 'v' ? 'cầu cạn' : st === 'b' ? 'cầu' : 'mặt đất'} · ${biomeAt(km)}${inSea(km) ? ' · biển' : ''}${c ? ' · cong R' + c.R : ''}\n${fps.toFixed(0)} fps · ${R.info.render.calls} draw calls · ${(R.info.render.triangles / 1000).toFixed(0)}k tam giác · ${chunks.size}+${fars.size} đoạn\n↑/↓ hoặc W/S: ±20 km/h · phím 0–9: đặt tốc độ · T: ngày/hoàng hôn`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__dbg = (o) => { if (o && o.trainAhead !== undefined && train) trainS = s + o.trainAhead; if (o && o.skip) s += o.skip; if (o && o.spawn) nextTrain = 0; return { s, trainS, train: !!train, v }; };      // chỉ để kiểm tra thủ công
