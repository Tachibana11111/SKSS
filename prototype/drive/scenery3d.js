// Cảnh vật xung quanh bằng Three.js: mặt đất, đồi, biển, núi xa, nhà, cây dựng theo từng đoạn 300 m quanh tàu và vẽ vào khung buồng lái (cabview.js) làm nền.
// Hạ tầng (ray, ga, trụ điện, tàu, tín hiệu, hầm) vẫn do cabview.js vẽ đè lên. Luôn bật khi trình duyệt có WebGL (không còn ô chọn cảnh vật); không có WebGL hoặc nạp lỗi thì cabview vẽ cảnh 2D.
// Khớp phối cảnh với cabview: cùng tiêu cự/chân trời/độ cao camera (proj), độ lệch ngang theo đường cong và cao độ tuyến lấy từ bảng của cabview, áp trong bộ đổ bóng đỉnh (x += off(z), y -= độ cao tuyến).
// Chỉ nạp three.module.min.js khi trình duyệt có WebGL. Nhãn: dáng địa hình, nhà, cây là ngẫu nhiên theo vùng [I]; biển (Tokaido) là danh sách tay [I]; vùng đô thị/núi, kết cấu lấy từ dữ liệu tuyến [D].
(function (root) {
  'use strict';
  const S3 = { ready: false, failed: false, loading: false, err: null };
  const CH = 300, LOOK = 3300, BACK = 400, FAR_BLK = 5000, FAR_AHEAD = 14000, TAB = 262, CAMH = 2.8, ZF = 2600, STEP = 10;
  const SEA = { tsk: [[76, 94], [140, 153], [248.5, 257.5]] };
  let MATBS = [], T = null, R = null, scene = null, cam = null, hemi = null, sun = null, MAT = null, MATF = null, M3 = null, SUNV = null;
  const U = { uOff: { value: new Float32Array(TAB) }, uEl: { value: new Float32Array(TAB) }, uShiftX: { value: 0 }, uSnow: { value: 0 }, uZMin: { value: -1e9 }, uLamp: { value: 0 }, uLampVis: { value: 1e9 } };
  const chunks = new Map(), fars = new Map(); let key = '', stationS = [], job = null;      // job: đoạn 300 m đang dựng dở {ci, it}
  const BUILD_MS = 4, NEAR_M = 900;      // ngân sách dựng đoạn mỗi khung hình; đoạn đang dựng mà còn cách đầu tàu dưới NEAR_M thì dựng nốt ngay
  const vn = (a, b, k) => { const x = a / k, y = b / k, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; };      // nhiễu giá trị mượt
  const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const rngOf = seed => { let s = (seed * 2654435761) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
  const enabled = () => root.SCENERY !== '2d' && typeof root.WebGLRenderingContext !== 'undefined';      // luôn bật khi trình duyệt có WebGL (không còn ô chọn 2D/3D); không WebGL (kiểm thử trong Node) hoặc lỗi nạp thì rơi về cảnh 2D cũ
  S3.errN = 0; S3.retryAt = 0;
  S3.active = () => enabled() && S3.ready && !S3.failed && performance.now() >= S3.retryAt;      // lỗi lẻ: tạm về 2D rồi thử lại, không tắt hẳn cả phiên
  S3.want = () => { if (S3.ready && !S3.failed && S3.retryAt && performance.now() >= S3.retryAt) S3.retryAt = 0;
     if (enabled() && !S3.ready && !S3.failed && !S3.loading) load(); return S3.active(); };

  function load() {
    S3.loading = true;
    import('./vendor/three.module.min.js').then(m => { T = m; init(); S3.ready = true; S3.loading = false; }).catch(e => { S3.failed = true; S3.err = String(e); S3.loading = false; try { console.warn('Scenery3D: không nạp được Three.js', e); } catch (x) { } });
  }
  const patch = (mat, shade) => {      // đổ bóng đỉnh: x += off(z) − lane + camX, y −= độ cao tuyến (cùng bảng với cabview); snow: pha trắng
    mat.onBeforeCompile = sh => {
      sh.uniforms.uOff = U.uOff; sh.uniforms.uEl = U.uEl; sh.uniforms.uShiftX = U.uShiftX; sh.uniforms.uSnow = U.uSnow; sh.uniforms.uZMin = U.uZMin; sh.uniforms.uLamp = U.uLamp; sh.uniforms.uLampVis = U.uLampVis;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uOff[' + TAB + '];\nuniform float uEl[' + TAB + '];\nuniform float uShiftX;\nvarying float vWz;\nvarying vec3 vLp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float zr = (modelMatrix * vec4(position, 1.0)).z; vWz = zr; float fi = clamp(zr / ' + STEP + '.0, 0.0, ' + (TAB - 3) + '.0); int i0 = int(floor(fi)); float ff = fi - float(i0); transformed.x += mix(uOff[i0], uOff[i0 + 1], ff) + uShiftX; transformed.y *= ' + (shade === 'b' || shade === 'r' ? '1.0' : '(1.0 - smoothstep(2200.0, 3300.0, zr))') + '; ' + (shade === 'r' ? '' : 'transformed.y -= mix(uEl[i0], uEl[i0 + 1], ff);') + ' vLp = vec3(transformed.x, transformed.y, zr); }');      // đồi/nhà/cây hạ dần về mặt đất ở cuối tầm vẽ (3,3 km): sườn đồi luôn chạm đất, không có mép lơ lửng
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;\nuniform float uZMin;\nuniform float uLamp;\nuniform float uLampVis;\nvarying float vWz;\nvarying vec3 vLp;\nfloat lampI(vec3 p) { float z = p.z; if (z < 3.0) return 0.0; float sx = (2.2 + 0.085 * z) * 0.9, ev = (atan(p.y - 1.1, z) + 0.03) / 0.16; return exp(-0.5 * p.x * p.x / (sx * sx)) * exp(-0.5 * ev * ev) / (1.0 + z * z / 22500.0) * smoothstep(3.0, 14.0, z) * exp(-z / (uLampVis * 1.5)); }').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vWz < uZMin) discard;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.93, 0.97), uSnow);');
      if (shade !== 'b') sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'if (uLamp > 0.001) outgoingLight += diffuseColor.rgb * vec3(1.0, 0.93, 0.74) * (lampI(vLp) * uLamp * 3.2);\n#include <opaque_fragment>');
    };
    mat.customProgramCacheKey = () => 's3d' + shade;
  };

  // 5 kiểu mặt tiền (ô hoạ tiết 256×256 = lưới 8×8 ô 32 px; bản màu + bản phát sáng ban đêm). Điểm (0,0) của UV luôn là tường trơn (dùng cho mái, hộp phụ).
  function winTex(v, emis) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), rn = rngOf(900 + v * 37);
    g.fillStyle = emis ? '#000' : '#fff'; g.fillRect(0, 0, 256, 256);
    const glass = t => 'rgb(' + Math.round(46 + 40 * t) + ',' + Math.round(60 + 40 * t) + ',' + Math.round(82 + 36 * t) + ')', warm = (a, b) => { const k = 0.45 + 0.55 * a * a, cool = b > 0.82; return 'rgb(' + Math.round((cool ? 205 : 255) * k) + ',' + Math.round((cool ? 225 : 205) * k) + ',' + Math.round((cool ? 255 : 120 + 40 * b) * k) + ')'; };      // ô sáng có độ sáng lệch nhau; ~1/6 là đèn trắng lạnh (văn phòng), còn lại vàng ấm
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const x = c * 32, y = r * 32, lit = rn() < (v === 4 ? 0.2 : v === 3 ? 0.3 : 0.27), a = rn(), b = rn(), win = (X, Y, W, Hh) => { g.fillStyle = emis ? (lit ? warm(a, b) : '#000') : glass(a); if (!emis || lit) { g.fillRect(X, Y, W, Hh); } };
      if (v === 0) { win(x + 8, y + 9, 16, 17); if (!emis) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + 8, y + 9, 16, 4); g.fillStyle = 'rgba(0,0,0,0.14)'; g.fillRect(x, y + 27, 32, 2); } }
      else if (v === 1) { win(x, y + 6, 32, 14); if (!emis) { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x, y + 21, 32, 2); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, y + 6, 32, 3); } }
      else if (v === 2) { if (rn() < 0.85) { win(x + 5, y + 10, 8, 13); win(x + 19, y + 10, 8, 13); } if (!emis) { g.fillStyle = 'rgba(70,90,70,0.55)'; g.fillRect(x + 3, y + 10, 2, 13); g.fillRect(x + 13, y + 10, 2, 13); g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x + 4, y + 24, 10, 2); g.fillRect(x + 18, y + 24, 10, 2); } }
      else if (v === 3) { win(x + 3, y + 3, 29, 29); if (!emis) { g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x + 3, y + 3, 29, 9); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 17, y + 3, 1, 29); } }
      else { if (rn() < 0.45) win(x + 9, y + 11, 14, 11); }
    }
    const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; return tx;
  }
  function init() {
    R = new T.WebGLRenderer({ alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); R.setClearColor(0x000000, 0); R.setPixelRatio(1);
    R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); S3.retryAt = performance.now() + 1e9; }); R.domElement.addEventListener('webglcontextrestored', () => { S3.reinit = true; S3.retryAt = performance.now() + 300; });      // GPU khôi phục: không tin trạng thái cũ, dựng lại toàn bộ (renderer, vật liệu, texture) ở khung kế tiếp
    scene = new T.Scene(); scene.fog = new T.Fog(0xbcd6ee, 900, 7600); cam = new T.PerspectiveCamera(60, 1, 1, 40000); cam.rotation.y = Math.PI; cam.position.set(0, CAMH, 0); cam.rotation.order = 'YXZ'; cam.updateMatrixWorld(true);
    hemi = new T.HemisphereLight(0xdfeaf5, 0x8a936f, 1.15); sun = new T.DirectionalLight(0xfff2d8, 1.35); SUNV = new T.Vector3(-0.5, 1, 0.35).normalize(); sun.position.copy(SUNV); scene.add(hemi, sun);
    MAT = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }); patch(MAT, 'a');
    MATF = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }); patch(MATF, 'b');
    for (let v = 0; v < 5; v++) { const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, map: winTex(v, false), emissive: 0xffffff, emissiveMap: winTex(v, true) }); m.emissive.setRGB(0, 0, 0); patch(m, 'c'); MATBS.push(m); }
    class Mesh3 {
      constructor() { this.p = []; this.c = []; this.u = []; }
      triC(a, b, c, ka, kb, kc, ua, ub, uc) { this.p.push(...a, ...b, ...c); this.c.push(ka.r, ka.g, ka.b, kb.r, kb.g, kb.b, kc.r, kc.g, kc.b); if (ua) this.u.push(...ua, ...ub, ...uc); else this.u.push(0.003, 0.003, 0.003, 0.003, 0.003, 0.003); }
      tri(a, b, c, k) { this.triC(a, b, c, k, k, k); }
      quad(a, b, c, d, k) { this.tri(a, b, c, k); this.tri(a, c, d, k); }
      quadC(a, b, c, d, ka, kb, kc, kd) { this.triC(a, b, c, ka, kb, kc); this.triC(a, c, d, ka, kc, kd); }
      box(cx, cy, cz, w, h, d, th, k) {
        const f = [Math.sin(th), Math.cos(th)], s = [Math.cos(th), -Math.sin(th)], pts = (dx, dy, dz) => [cx + s[0] * dx + f[0] * dz, cy + dy, cz + s[1] * dx + f[1] * dz], hw = w / 2, hd = d / 2;
        const v = [pts(-hw, 0, -hd), pts(hw, 0, -hd), pts(hw, 0, hd), pts(-hw, 0, hd), pts(-hw, h, -hd), pts(hw, h, -hd), pts(hw, h, hd), pts(-hw, h, hd)];
        this.quad(v[4], v[7], v[6], v[5], k.clone().multiplyScalar(1.08)); this.quad(v[0], v[1], v[2], v[3], k.clone().multiplyScalar(0.4));
        for (const [a, b, c, d, m] of [[0, 4, 5, 1, 0.9], [2, 6, 7, 3, 0.9], [1, 5, 6, 2, 0.75], [3, 7, 4, 0, 0.75]]) this.quadC(v[a], v[b], v[c], v[d], k.clone().multiplyScalar(m * 0.72), k.clone().multiplyScalar(m), k.clone().multiplyScalar(m), k.clone().multiplyScalar(m * 0.72));
      }
      roof(cx, cy, cz, w, d, h, th, k) {
        const f = [Math.sin(th), Math.cos(th)], s = [Math.cos(th), -Math.sin(th)], P = (dx, dy, dz) => [cx + s[0] * dx + f[0] * dz, cy + dy, cz + s[1] * dx + f[1] * dz], hw = w / 2 + 0.4, hd = d / 2 + 0.4;
        const a = P(-hw, 0, -hd), b = P(hw, 0, -hd), c = P(hw, 0, hd), dd = P(-hw, 0, hd), r0 = P(0, h, -hd), r1 = P(0, h, hd);
        this.quad(a, dd, r1, r0, k.clone().multiplyScalar(0.95)); this.quad(b, r0, r1, c, k.clone().multiplyScalar(0.7)); this.tri(a, r0, b, k.clone().multiplyScalar(0.8)); this.tri(dd, c, r1, k.clone().multiplyScalar(0.8));
      }
      quadUV(a, b, c, d, k, ua, ub, uc, ud) { this.triC(a, b, c, k, k, k, ua, ub, uc); this.triC(a, c, d, k, k, k, ua, uc, ud); }
      wbox(cx, y0, cz, w, h, d, k, uo) {      // nhà có cửa sổ: chỉ dựng mặt gần camera, mặt hướng đường và mái; UV theo mét (một ô hoạ tiết = 8 cửa × 8 tầng)
        const hw = w / 2, hd = d / 2, x0 = cx - hw, x1 = cx + hw, z0 = cz - hd, z1 = cz + hd, y1 = y0 + h, inX = cx > 0 ? x0 : x1, uw = w / 24, ud = d / 24, vh = h / 25.6, u0 = uo[0], v0 = uo[1], kc = m => k.clone().multiplyScalar(m);
        this.quadUV([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], kc(0.92), [u0, v0], [u0 + uw, v0], [u0 + uw, v0 + vh], [u0, v0 + vh]);
        this.quadUV([inX, y0, z0], [inX, y0, z1], [inX, y1, z1], [inX, y1, z0], kc(0.8), [u0, v0], [u0 + ud, v0], [u0 + ud, v0 + vh], [u0, v0 + vh]);
        this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], kc(1.08));
      }
      cone(cx, cy, cz, r, h, k) { const n = 5; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; this.tri([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r], [cx + Math.cos(b) * r, cy, cz + Math.sin(b) * r], [cx, cy + h, cz], k.clone().multiplyScalar(0.78 + 0.22 * Math.cos(a))); } }
      build(bake) {
        if (bake) for (let i = 0; i < this.p.length; i += 9) {
          const A = new T.Vector3(this.p[i], this.p[i + 1], this.p[i + 2]), B = new T.Vector3(this.p[i + 3], this.p[i + 4], this.p[i + 5]), Cc = new T.Vector3(this.p[i + 6], this.p[i + 7], this.p[i + 8]);
          const n = B.sub(A).cross(Cc.sub(A)).normalize(); if (n.y < 0) n.negate(); const f = 0.62 + 0.5 * Math.max(0, n.dot(SUNV)); for (let j = 0; j < 9; j++) this.c[i + j] *= f;
        }
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return g;
      }
    }
    M3 = Mesh3;
  }
  const col = h => new T.Color(h), mix = (a, b, t) => a.clone().lerp(b, t), ssm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let C = null;
  const palette = () => C || (C = { grass: col(0x79a84e), dirt: col(0x9b8a68), city: col(0xa9aaa5), rock: col(0x5f7f4b), forest: col(0x4f7442), water: col(0x4c86b3), sand: col(0xd4c79a), tree: col(0x2f6e37), tree2: col(0x4b8a3c), trunk: col(0x5b4630), field: col(0xc3ba5c), paddy: col(0x86b650), mast: col(0x8d979e),
    stone: col(0x8b8478), conc: col(0xa6a9a4), concBeam: col(0xd0d1cd), concFill: col(0x8e928c), conifer: col(0x2d5a3a), conifer2: col(0x3b6b3c),
    BLD: [0xe6e2d6, 0xcdd2d6, 0xbab6ad, 0xf0ebdd, 0xb2bcc6, 0xd9d2c3, 0xa8b2a6].map(col), ROOFS: [0x8e4b3c, 0x4c5963, 0x6a5a4c, 0x7d3d34, 0x5b6b73, 0x3f4a55, 0xa0654a, 0x6e7468, 0x8a8f94].map(col),
    WALLS: [[236, 230, 216], [222, 216, 202], [208, 203, 194], [243, 241, 235], [199, 208, 198], [224, 208, 186], [214, 196, 176]].map(a => new T.Color(a[0] / 255, a[1] / 255, a[2] / 255)),
    CLS: { f: col(0x41703d), g: col(0x86b552), o: col(0x6f9c48), h: col(0xb3b0a2), c: col(0xa7a8a8), i: col(0x9a9fa4), e: col(0x8da07a), p: col(0x7fba56), w: col(0x4c86b3), m: col(0x6d9a6a), s: col(0x7d8f55), r: col(0x8d8a82), y: col(0xd4c79a) } });

  // ---------- núi quanh đoạn hầm: mỗi hầm một "quần thể núi" ngẫu nhiên theo vị trí (đỉnh, sống núi), cao theo chiều dài hầm [I] ----------
  let tuns = [], hillG = new Map(), lineKey = '';
  function runsIn(ctx, sA, sB) {
    const { L, S, dir } = ctx, km = s => S.kmOfS(s, dir, L.kmEnd), isT = s => s >= 0 && S.structAt(L, km(s)) === 't', out = [];
    for (let s = Math.max(0, sA); s <= sB; s += 10) if (isT(s)) {      // bước 10 m: hầm 20 m không bị lọt
      let r = tuns.find(q => s >= q.a - 1 && s <= q.b + 1);
      if (!r) {
        let a = s, b = s, n = 0; while (a > 20 && isT(a - 20) && n++ < 2500) a -= 20; n = 0; while (isT(b + 20) && n++ < 2500) b += 20;
        let lo = a - 20, hi = a; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; isT(m) ? hi = m : lo = m; } a = hi; lo = b; hi = b + 20; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; isT(m) ? lo = m : hi = m; } b = lo;
        const len = b - a, kd = S.tunnelKindAt && S.tunnelKindAt(L, km(a + Math.min(len / 2, 150)), true), urban = kd ? kd === 'u' : S.biomeAt(L, km(a - 30)) === 'urban' || S.biomeAt(L, km(b + 30)) === 'urban', deck = kd === 'd', hill = kd === 'h' || deck, fo = hill ? S.tunnelForestAt(L, km(a + Math.min(len / 2, 150))) : 0, wallS = !urban && !deck && (S.tunnelWallAt(L, km(a)) || S.tunnelWallAt(L, km(b))), ca = !urban && S.tunnelConcreteAt(L, km(a)), cb = !urban && S.tunnelConcreteAt(L, km(b));      // deck: nắp hầm phẳng thấp (nhà, đường trên nắp); ca/cb: kè bê tông mái dốc ở cửa vào/ra      // loại hầm theo mật độ nhà OSM (tunnel-kinds.js): 'h' = đồi thấp có nhà
        r = { a, b, len, urban, hill, deck, fo, ca, cb, skip: urban || len < 20 };      // hầm ngắn (20–60 m, kiểu 第1根柄見) cũng có mô đất/đồi, không để cửa đứng trơ trên đất bằng
        if (!r.skip) {
          const rn = rngOf(Math.floor(a) + 7), Hm = deck ? 5.5 : wallS ? Math.max(36, hill ? Math.min(75, 12 + 45 * fo + 0.006 * len) : len < 300 ? 25 + 0.2 * len : Math.min(380, 70 + 0.06 * len)) : hill ? Math.min(75, 12 + 45 * fo + 0.006 * len) : len < 300 ? 25 + 0.2 * len : Math.min(380, 70 + 0.06 * len), W = 300 + rn() * 260; r.Hm = Hm; r.rw = 230 + rn() * 150; r.peaks = [];
          const np = Math.min(11, 3 + Math.floor(len / 900));
          for (let i = 0; i < np; i++) { const rr = 200 + rn() * 420; r.peaks.push({ s: a + len * (0.03 + 0.94 * rn()), x: (rn() - 0.5) * W * 0.55, r: rr, h: Hm * (0.4 + 0.6 * rn()) }); }
          r.peaks.push({ s: a - 150 * rn(), x: (rn() < 0.5 ? -1 : 1) * (80 + rn() * 140), r: 260 + rn() * 200, h: Hm * 0.35 }, { s: b + 150 * rn(), x: (rn() < 0.5 ? -1 : 1) * (80 + rn() * 140), r: 260 + rn() * 200, h: Hm * 0.35 });
        }
        tuns.push(r);
      }
      if (!r.skip && !out.includes(r)) out.push(r);
    }
    return out;
  }
  function mtnH(tl, s, x) {
    let h = 0; const ax = Math.abs(x);
    for (const t of tl) {
      if (s < t.a - 900 || s > t.b + 900) continue;
      const sIn = s < t.a ? s - t.a : s > t.b ? t.b - s : Math.min(s - t.a, t.b - s), env = sIn >= 0 ? Math.max(ssm(0, Math.min(450, t.len * 0.45), sIn), 0.5 * Math.sqrt(Math.min(1, sIn / 50))) : 0;      // sườn dựng nhanh ngay sau cửa (cửa hầm nằm ở chân sườn núi, tường chắn tựa vào sườn)
      let hh = t.Hm * 0.78 * Math.pow(env, 0.9) * Math.exp(-((ax / t.rw) ** 2));
      hh = Math.max(hh, t.Hm * 0.2 * (sIn < 0 ? ssm(-260, 0, sIn) : 1) * Math.exp(-((ax / (t.rw * 1.7)) ** 2)));
      for (const p of t.peaks) { const q = Math.hypot((s - p.s) / p.r, (x - p.x) / (p.r * 0.8)); if (q < 1) hh = Math.max(hh, p.h * Math.pow(1 - q * q, 1.4)); }
      hh *= 0.82 + 0.36 * (1 - Math.abs(Math.sin(s * 0.013 + x * 0.019) * Math.cos(s * 0.021 - x * 0.011))); hh += 2.5 * Math.sin(s * 0.07 + x * 0.05) * Math.min(1, hh / 30);
      if (sIn < 0) hh = Math.min(hh, Math.max(0, ax - 9) * 1.1);      // trước cửa hầm: đường cắt hẹp qua sườn núi, vách dốc ~48° (không khoét thung lũng rộng) else hh = Math.max(hh, Math.min(12 + 0.35 * ax, 40) * (1 - ssm(60, 260, ax)));
      if (hh > h) h = hh;
    }
    return h;
  }

  // ---------- một đoạn 300 m (toạ độ cabview: x ngang, + là bên TRÁI; z về phía trước; y cao so với mặt đất tại đó) ----------
  // Có dữ liệu OSM (world.js): đất theo lớp phủ đất thật, nhà đúng chỗ thật (kèm cửa sổ), cây theo rừng/công viên/ruộng [D]. Không có: dựng ngẫu nhiên theo vùng đô thị/núi của tuyến [I].
  const CLSTREE = { f: 0.95, s: 0.7, p: 0.5, e: 0.5, o: 0.6, g: 0.12, a: 0.1, m: 0.2 };
  // generator: nhường (yield) giữa các phần để một đoạn được dựng trải ra nhiều khung hình, khỏi khựng
  function* buildChunk(ci, ctx) {
    const { L, S, dir, lineId, WD, wdOn, dO } = ctx, P = palette(), M = new M3(), BV = [0, 1, 2, 3, 4].map(() => new M3()), rnd = rngOf(ci + 31), s0 = ci * CH, kmOf = s => S.kmOfS(s, dir, L.kmEnd);
    const kmMid = kmOf(s0 + CH / 2), st = S.structAt(L, kmMid), bio = S.biomeAt(L, kmMid), tunnel = st === 't', via = st === 'v', bridge = st === 'b';
    const seaR = (SEA[lineId] || []).some(([a, b]) => kmMid >= a && kmMid < b), seaSg = dir === 'down' ? 1 : -1;
    const tl = runsIn(ctx, s0 - 1600, s0 + CH + 1600), mtn = tl.length > 0, tlM = tl.filter(t => !t.hill), mtnReal = tlM.length > 0, tlH = tl.filter(t => t.hill), hillOnly = mtn && !mtnReal, HmMax = mtn ? Math.max(...tl.map(t => t.hill ? 300 : t.Hm)) : 1;      // 'hill' = đồi thấp có nhà (tunnel-kinds.js): nhà OSM mọc trên đồi, rừng thưa, không phủ đá
    yield;
    const noise = (a, d) => Math.sin(a * 0.013 + d * 0.021) * Math.sin(a * 0.007 - d * 0.017 + 2);
    const near = (s, d) => d < 45 && stationS.some(q => Math.abs(q - s) < 600);      // quanh ga: chừa hành lang (hạ tầng ga do cabview vẽ)
    const clsAt = (s, x) => wdOn ? String.fromCharCode(WD.landG(lineId, dir, L.kmEnd, s, x, dO) || 0) : '\0';
    const stC = new Map(), stOf = s => { const q = Math.round(s / 10); let v = stC.get(q); if (v === undefined) { v = S.structAt(L, kmOf(q * 10)); stC.set(q, v); } return v; };
    // các đại lượng theo s phải LIÊN TỤC giữa các đoạn 300 m (nếu tính theo từng đoạn thì địa hình bị cắt thành vách ở ranh giới đoạn)
    const hillF = s => { const k = Math.floor(s / 100), f = s / 100 - k, g = i => { let v = hillG.get(lineKey + i); if (v === undefined) { v = 0; for (let j = -3; j <= 3; j++) v += S.biomeAt(L, kmOf(Math.max(0, (i + j) * 100))) === 'mountain' ? 1 : 0; v /= 7; hillG.set(lineKey + i, v); } return v; }; return g(k) * (1 - f) + g(k + 1) * f; };
    const seaF = s => { let m = 0; for (const [a, b] of SEA[lineId] || []) { const km = kmOf(s); m = Math.max(m, ssm(0, 0.3, Math.min(km - a, b - km))); } return m; };
    const H = (s, x) => { const d = Math.abs(x); let h = 0, sk = stOf(s); if (sk !== 'v' && sk !== 'b') h += 0.4 * noise(s, x); 
      if (mtn) h += mtnH(tl, s, x); else if (d > 60) h += hillF(s) * ((d - 60) * 0.18 * (0.5 + 0.5 * noise(s, x + 300)) + 8 * Math.abs(noise(s * 1.7, x)));
      if (x * seaSg > 0 && d > 50) h -= Math.min(1, (d - 50) / 160) * 26 * seaF(s); return h; };
    const concAt = (s, x, y, m) => {      // điểm trên mái dốc đào quanh cửa hầm có kè bê tông (m: nới biên, dùng để chừa chỗ cho cây)
      if (y < 0.8 - m || Math.abs(x) > 95) return false;
      for (const q of tl) { const nA = q.ca && s < q.a + m && s > q.a - 130 - m, nB = q.cb && s > q.b - m && s < q.b + 130 + m; if ((nA || nB) && y >= (Math.abs(x) - 9) * 1.1 - 1.4 - 1.1 * m && y <= 32) return true; }
      return false;
    };
    const base = (s, x, cls, y) => {      // màu đất tại một điểm
      const v = y > 3 ? 0.9 + 0.2 * (0.6 * vn(s, x, 70) + 0.4 * vn(s + 500, x, 23)) : 0.92 + 0.16 * hash(Math.floor(s / 25), Math.floor(x / 25));
      let k = P.CLS[cls];
      if (cls === 'a') k = hash(Math.floor(s / 45), Math.floor(x / 45)) < 0.5 ? P.field : P.paddy;
      else if (!k) { const d = Math.abs(x); if (d < 12) k = mix(P.dirt, P.grass, 0.3); else if (seaR && x * seaSg > 0 && d > 90) k = d > 200 ? P.sand : mix(P.sand, P.grass, 0.4); else if (bio === 'urban') k = mix(P.city, P.grass, d > 120 ? 0.5 : 0.1); else if (bio === 'mountain') k = mix(P.rock, P.forest, hash(Math.floor(s / 90), Math.floor(d / 60))); else k = (hash(Math.floor(s / 55), Math.floor(x / 55)) < 0.33 ? P.field : hash(Math.floor(s / 55) + 3, Math.floor(x / 55)) < 0.5 ? P.paddy : P.grass); }
      k = k.clone();
      if (concAt(s, x, y, 0)) return P.conc.clone().multiplyScalar(v);      // kè bê tông chống sạt (nền xám; khung ô nổi ở lưới riêng bên dưới)
      if (mtn && y > 3) { const tt = y / HmMax, g1 = mix(P.grass, P.forest, ssm(0, 0.25, tt)), mc = mix(g1, P.stone, ssm(0.5, 0.85, tt + 0.25 * (vn(s, x, 90) - 0.5))); k.lerp(mc, ssm(0.5, 9, y)); }
      return k.multiplyScalar(v);
    };
    const lat = mtn ? [10, 14, 22, 36, 56, 84, 120, 170, 240, 330, 450, 620, 900] : [12, 20, 45, 120, 300, 700];
    for (const sg of [1, -1]) for (let j = 0; j < lat.length - 1; j++) {
      const dz = j < 3 ? 5 : 10, n = CH / dz, d0 = lat[j], d1 = lat[j + 1], row = (z, d) => { const s = s0 + z, x = sg * d; let cls = clsAt(s, x); if (cls === '\0' && wdOn) for (const m of [1.5, 2.2, 3.2, 5]) { const c2 = clsAt(s, x * m); if (c2 !== '\0') { cls = c2; break; } }      // chỗ gần đường không có dữ liệu lớp phủ: mượn lớp của vùng xa hơn (khỏi thành dải màu riêng)
      let y = H(s, x); if (cls === 'w' && y < 6) y -= 0.7; return { p: [x, y, z], k: base(s, x, cls, y) }; };
      let a0 = row(0, d0), b0 = row(0, d1);
      for (let i = 0; i < n; i++) { const z1 = (i + 1) * dz, a1 = row(z1, d0), b1 = row(z1, d1); const skm = stOf(s0 + z1 - dz / 2); if (d1 <= 14 && (skm === 'v' || skm === 'b')) { a0 = a1; b0 = b1; continue; }      // dải sát cầu cạn / cầu: bỏ (cabview vẽ mặt cầu)
        sg > 0 ? M.quadC(a0.p, b0.p, b1.p, a1.p, a0.k, b0.k, b1.k, a1.k) : M.quadC(a0.p, a1.p, b1.p, b0.p, a0.k, a1.k, b1.k, b0.k); a0 = a1; b0 = b1; }
      yield;
    }
    for (const sg of [1, -1]) {      // vành ngoài: kéo mép đất (cách đường 700–900 m) thoải dần ra 3,5 km, khỏi thành mảnh đồi lơ lửng có đáy phẳng
      const dA = lat[lat.length - 1], dz = 20, col = (s, x, y) => base(s, x, '\0', y);
      for (const [d0, d1, f0, f1] of [[dA, 1500, 1, 0.35], [1500, 3500, 0.35, 0]]) { let a0 = null, b0 = null;
        for (let i = 0; i <= CH / dz; i++) { const z = i * dz, s = s0 + z, yA = H(s, sg * dA), a = { p: [sg * d0, yA * f0, z], k: col(s, sg * d0, yA * f0) }, b = { p: [sg * d1, yA * f1, z], k: col(s, sg * d1, yA * f1) };
          if (a0) sg > 0 ? M.quadC(a0.p, b0.p, b.p, a.p, a0.k, b0.k, b.k, a.k) : M.quadC(a0.p, a.p, b.p, b0.p, a0.k, a.k, b.k, b0.k); a0 = a; b0 = b; } }
    }
    yield;
    if (mtn) for (let i = 0; i < CH / 5; i++) {      // dải giữa (|x| < 10) phía trên hầm: không có thì núi bị xẻ một khe thẳng đứng
      const za = i * 5, zb = za + 5, P4 = [[-10, za], [10, za], [10, zb], [-10, zb]].map(([x, z]) => ({ p: [x, H(s0 + z, x), z], k: base(s0 + z, x, '\0', H(s0 + z, x)) }));
      if (Math.max(...P4.map(v => v.p[1])) > 3) M.quadC(P4[0].p, P4[1].p, P4[2].p, P4[3].p, P4[0].k, P4[1].k, P4[2].k, P4[3].k);
    }
    if (seaR) for (let i = 0; i < CH / 5; i += 5) { const za = i * 5, zb = Math.min(CH, za + 25), x0 = 210 * seaSg, x1 = 9000 * seaSg, y = -27; M.quad([x0, y, za], [x1, y, za], [x1, y, zb], [x0, y, zb], P.water); }
    yield;
    // ---- kè bê tông khung ô (法枠): lưới ô 4 m nổi 0,2 m trên mái dốc đào quanh cửa hầm; dầm sáng bao quanh ô nền sẫm
    for (const q of tl) for (const [on, s1, s2] of [[q.ca, q.a - 130, q.a], [q.cb, q.b, q.b + 130]]) if (on) {
      const sa = Math.max(s1, s0), sb = Math.min(s2, s0 + CH); if (sb - sa < 4) continue;
      for (let s = Math.ceil(sa / 4) * 4; s + 4 <= sb + 0.01; s += 4) for (const sg of [-1, 1]) { if (sg < 0 && s % 32 === 0) yield; for (let ax = 9; ax < 95; ax += 3) {
        const cs = [[s, sg * ax], [s + 4, sg * ax], [s + 4, sg * (ax + 3)], [s, sg * (ax + 3)]].map(([ss, xx]) => [xx, H(ss, xx), ss - s0]);
        if (cs.some(v => v[1] < 0.9 || v[1] > 32 || v[1] < (Math.abs(v[0]) - 9) * 1.1 - 1.4)) continue;
        const up = cs.map(v => [v[0], v[1] + 0.2, v[2]]), cx = up.reduce((a, v) => a + v[0], 0) / 4, cy = up.reduce((a, v) => a + v[1], 0) / 4, cz = up.reduce((a, v) => a + v[2], 0) / 4;
        M.quad(up[0], up[1], up[2], up[3], P.concBeam);
        const inn = up.map(v => [v[0] + (cx - v[0]) * 0.17, v[1] + (cy - v[1]) * 0.17 + 0.05, v[2] + (cz - v[2]) * 0.17]);
        M.quad(inn[0], inn[1], inn[2], inn[3], P.concFill.clone().multiplyScalar(0.92 + 0.12 * hash(Math.floor(s / 4), Math.floor(ax / 3) + sg * 40)));
      } }
    }
    yield;
    // ---- nhà
    const house = (x, z, w, d, h, ty, lev, tone, uo) => {
      const hs = [H(s0 + z - d / 2, x - w / 2), H(s0 + z - d / 2, x + w / 2), H(s0 + z + d / 2, x - w / 2), H(s0 + z + d / 2, x + w / 2), H(s0 + z, x)]; if (Math.max(...hs) - Math.min(...hs) > (tlH.length && mtnH(tlH, s0 + z, x) > 3 ? 5 : 2.2) || (mtnReal && mtnH(tlM, s0 + z, x) > 3)) return;      // chân nhà dốc quá: bỏ (khỏi lơ lửng)
      const y0 = Math.min(...hs) - 0.3, flat = ty === 1 || ty === 2 || ty === 3 || ty === 4 || lev >= 3 || h > 12;
      const wall = ty === 1 ? (tone < 0.4 ? new T.Color(0.74, 0.78, 0.82) : new T.Color(0.89, 0.87, 0.83)) : ty === 2 ? new T.Color(0.66, 0.675, 0.67) : ty === 3 ? new T.Color(0.59, 0.62, 0.59) : ty === 4 ? new T.Color(0.93, 0.9, 0.86) : P.WALLS[Math.floor(tone * 997) % P.WALLS.length];
      const rr = hash(tone * 977, x * 0.37 + z * 0.11), vv = ty === 0 && !(lev >= 3) ? (rr < 0.75 ? 2 : 0) : ty === 1 ? [0, 3, 1][Math.floor(rr * 3)] : ty === 2 ? (rr < 0.6 ? 1 : 3) : ty === 3 ? 4 : ty === 4 ? 4 : [0, 1, 3][Math.floor(rr * 3)], B = BV[vv];
      const wc = wall.clone().multiplyScalar(0.9 + 0.2 * hash(tone * 311, z)); B.wbox(x, y0, z, w, h, d, wc, uo);
      if (flat) { if (h > 14 && tone > 0.45) B.box(x + (tone - 0.7) * w * 0.3, y0 + h, z, w * (0.25 + 0.3 * tone), 1.6 + 2.2 * tone, d * (0.25 + 0.3 * (1 - tone)), 0, P.mast); }
      else { const pitch = Math.min(w, d) * (0.14 + 0.2 * hash(tone * 61, 7)) + 0.8, along = w > d ? 1 : hash(tone * 13, 3) < 0.5 ? 0 : 1, rc = P.ROOFS[Math.floor(tone * 1531) % P.ROOFS.length].clone().multiplyScalar(0.85 + 0.3 * hash(tone * 19, 2));
        if (ty === 4 || ty === 0 && hash(tone * 29, 1) < 0.2) B.box(x, y0 + h, z, w + 0.8, 0.5, d + 0.8, 0, rc); else if (along) B.roof(x, y0 + h, z, d, w, pitch, Math.PI / 2, rc); else B.roof(x, y0 + h, z, w, d, pitch, 0, rc); }
    };
    {
      const mtnAt = (s, x) => mtnReal && mtnH(tlM, s, x) > 8;
      if (tunnel && !tlH.length) { } else if (wdOn) {
        const items = []; WD.collect(lineId, dir, L.kmEnd, s0, s0 + CH, -330, 330, dO, (sg, e, bw, ds, hh, ty, lev, tone) => { if ((Math.abs(e) - bw / 2 >= 9 && Math.abs(e) >= 13 || tlH.length && H(sg, e) > (tlH.some(t => t.deck) ? 2 : 6)) && items.length < 520) items.push([sg, e, bw, ds, hh, ty, lev, tone]); });
        yield; let nh = 0;
        for (const [sg, e, bw, ds, hh, ty, lev, tone] of items) { if (++nh % 40 === 0) yield; if (Math.abs(e) > 200 && hh < 9) continue; if (near(sg, Math.abs(e)) || mtnAt(sg, e)) continue; if (seaR && e * seaSg > 0 && Math.abs(e) > 50) continue;
          house(e, sg - s0, Math.max(3, bw), Math.max(3, ds), hh, ty, lev, tone, [Math.floor(hash(sg, e) * 8) / 8, Math.floor(hash(e, sg) * 8) / 8]); }
      } else {
        const nB = bio === 'urban' ? 70 : bio === 'mountain' ? 8 : 24;
        for (let n = 0; n < nB; n++) { if (n % 20 === 19) yield; const z = rnd() * CH, sg = rnd() < 0.5 ? -1 : 1, d = (bio === 'urban' ? 24 : 28) + rnd() * (bio === 'urban' ? 140 : 170), x = d * sg; if (near(s0 + z, d) || (seaR && sg === seaSg) || mtnAt(s0 + z, x)) continue;
          const urb = bio === 'urban'; house(x, z, urb ? 10 + rnd() * 22 : 7 + rnd() * 6, urb ? 10 + rnd() * 22 : 8 + rnd() * 6, urb ? 8 + rnd() ** 2.2 * 90 : 3.5 + rnd() * 2.5, 0, urb ? 5 : 2, rnd(), [Math.floor(rnd() * 8) / 8, Math.floor(rnd() * 8) / 8]); }
      }
      // ---- cây: theo lớp phủ đất thật (rừng, công viên, vườn, ruộng); vùng núi hầm: rừng thông phủ sườn, thưa dần lên đỉnh
      const nT = tunnel && !mtn ? 0 : mtnReal ? 560 : hillOnly ? 300 : bio === 'mountain' ? 320 : bio === 'urban' ? 70 : 220;
      for (let n = 0; n < nT; n++) {
        if (n % 50 === 0) yield;
        const z = rnd() * CH, sg = rnd() < 0.5 ? -1 : 1, d = mtnReal ? 12 + rnd() ** 1.5 * 470 : 14 + rnd() ** 1.6 * 300, x = d * sg, s = s0 + z, r = rnd(), r2 = rnd(); if (near(s, d) || (seaR && sg === seaSg)) continue;
        const cls = clsAt(s, x), y = H(s, x); if ('whci'.includes(cls) && cls !== '\0') continue; if (concAt(s, x, y, 4)) continue;
        let ok; if (mtnReal && y > 6) ok = r < 0.9 * (1 - ssm(0.55, 0.85, y / HmMax)); else ok = r < (wdOn && cls !== '\0' ? (CLSTREE[cls] || 0.03) : bio === 'mountain' ? 0.5 : bio === 'urban' ? 0.2 : 0.3); if (!ok) continue;
        const big = mtnReal && y > 6, con = big ? r2 < 0.8 : (cls === 'f' || bio === 'mountain') ? r2 < 0.5 : false, sz = 0.8 + rnd() * 0.7;
        if (big || con) M.cone(x, y - 0.4, z, (2.4 + rnd() * 1.6) * sz, (8 + rnd() * 8) * sz, con || big ? (rnd() < 0.5 ? P.conifer : P.conifer2) : P.tree);
        else { M.box(x, y, z, 0.5, 2.5, 0.5, 0, P.trunk); M.cone(x, y + 2, z, (2.2 + rnd() * 1.6) * sz, (6 + rnd() * 4) * sz, rnd() < 0.5 ? P.tree : P.tree2); }
      }
    }
    // ---- đường bộ (OSM, không cầu) trên nắp hầm / đồi quanh hầm 'h', 'd': dải xám bám mặt đất (cả đường chạy dọc lẫn cắt ngang nắp hầm)
    if (wdOn && tlH.length && WD.chunks) {
      const RW = { 2: 4, 3: 5.5, 4: 7, 5: 9, 6: 12 }, up = dir === 'up', Lm = L.kmEnd * 1000, rc = col(0x6c6e70), dd = dO || 0; let nq = 0;
      for (const c of WD.chunks(lineId, up ? Lm - (s0 + CH + 60) : s0 - 60, up ? Lm - s0 + 60 : s0 + CH + 60)) for (const R of c.d.r) {
        if (R.br || R.cl < 2 || R.cl > 6 || nq > 900) continue; const w = RW[R.cl] / 2; let pv = null;
        for (let i = 0; i < R.s.length; i++) { const sd = c.s0 + R.s[i], sg = up ? Lm - sd : sd, e = up ? dd - R.d[i] : R.d[i] - dd, cur = [e, sg - s0];
          if (pv && Math.abs(e) < 110 && cur[1] > -30 && cur[1] < CH + 30 && tlH.some(t => sg > t.a - 150 && sg < t.b + 150)) {
            const dx = cur[0] - pv[0], dz = cur[1] - pv[1], ln = Math.hypot(dx, dz) || 1, nx = -dz / ln * w, nz = dx / ln * w, n = Math.max(1, Math.ceil(ln / 12));
            for (let j = 0; j < n; j++) { const f0 = j / n, f1 = (j + 1) / n, x0 = pv[0] + dx * f0, z0 = pv[1] + dz * f0, x1 = pv[0] + dx * f1, z1 = pv[1] + dz * f1;
              const y0 = H(s0 + z0, x0) + 0.12, y1 = H(s0 + z1, x1) + 0.12; if (y0 < 0.9 && y1 < 0.9 && Math.abs(x0) < 14) continue; M.quad([x0 - nx, y0, z0 - nz], [x0 + nx, y0, z0 + nz], [x1 + nx, y1, z1 + nz], [x1 - nx, y1, z1 - nz], rc); nq++; } }
          pv = cur; }
      }
    }
    yield;
    // ---- mặt toà nhà ở cửa hầm đô thị (thay mặt 2D cũ nhảy cao thấp): dãy hộp 12 m rộng, dựng ngay tại mặt cửa hầm, có cửa sổ
    for (const r of tuns) if (r.urban && r.a >= s0 && r.a < s0 + CH) {
      const rn = rngOf(Math.floor(r.a) + 3), z = r.a - s0;
      for (let xa = -78; xa < 78; xa += 12) { const hh = (xa + 12 > -6 && xa < 6) ? 20 + rn() * 8 : 9 + rn() * 26, wl = P.WALLS[Math.floor(rn() * P.WALLS.length)];
        const B = BV[[0, 1, 3][Math.floor(rn() * 3)]]; B.wbox(xa + 6, 0, z + 10, 12, hh, 20, wl, [Math.floor(rn() * 8) / 8, Math.floor(rn() * 8) / 8]); if (rn() < 0.4) B.box(xa + 6, hh, z + 10, 5, 2.6, 8, 0, P.mast); }
    }
    const g = new T.Group(); g.userData.s0 = s0;
    for (const [mesh, mat] of [[M, MAT], ...BV.map((q, i) => [q, MATBS[i]])]) if (mesh.p.length) { const m = new T.Mesh(mesh.build(false), mat); m.frustumCulled = false; g.add(m); yield; }
    return g;
  }
  // ---------- núi xa: khối 5 km, ba lớp ----------
  function buildFar(bi, ctx) {
    const { L, S, dir, lineId } = ctx, M = new M3(), sa0 = bi * FAR_BLK, SK = col(0xaecbe6), step = 250, kmOf = s => S.kmOfS(s, dir, L.kmEnd);
    const bio = S.biomeAt(L, kmOf(sa0 + FAR_BLK / 2)), amp = bio === 'mountain' ? 1 : bio === 'urban' ? 0.3 : 0.6, seaB = (SEA[lineId] || []).some(([a, b]) => kmOf(sa0 + FAR_BLK / 2) >= a && kmOf(sa0 + FAR_BLK / 2) < b), seaSg = dir === 'down' ? 1 : -1;
    for (const sg of [-1, 1]) for (const [layer, dist, base, haze] of [[0, 4200, 420, 0.28], [1, 8200, 900, 0.55], [2, 13000, 1500, 0.78]]) {
      if (seaB && sg === seaSg) continue; const colr = mix(col(layer === 0 ? 0x5e7f54 : layer === 1 ? 0x59765f : 0x56706a), SK, haze); let prev = null;
      for (let z = 0; z <= FAR_BLK + 0.01; z += step) {
        const s = sa0 + z, n = hash(Math.floor(s / step), layer * 5 + sg + 11), n2 = hash(Math.floor(s / 700), layer + 4 + sg * 17.3) * 0.7 + 0.3 * hash(Math.floor(s / 1900), layer + sg * 9.1), h = base * amp * (0.35 + 0.65 * n2) * (0.6 + 0.4 * n) + 30, off = dist + 700 * hash(Math.floor(s / step), layer + 40);
        const cur = [[(off - 1800) * sg, -300, z + (sa0 - bi * FAR_BLK)], [off * sg, h, z], [(off + 2200) * sg, -300, z]];      // chân núi sâu 300 m: tàu trên cầu cạn nhìn xuống không thấy đáy núi lơ lửng cur[0][2] = z; cur[2][2] = z;
        if (prev) for (let k = 0; k < 2; k++) M.quad(prev[k], prev[k + 1], cur[k + 1], cur[k], colr.clone().multiplyScalar(k === 0 ? 1.05 : 0.88));
        prev = cur;
      }
    }
    const m = new T.Mesh(M.build(true), MATF); m.frustumCulled = false; m.userData.s0 = sa0; return m;
  }

  // ---------- vẽ vào khung buồng lái ----------
  // o: { px, py, pw, ph, c (camera cabview: cx, hy, f, camX, pitch, lane, off), el(z), Tx (vị trí tàu, m), L, S, dir, lineId, day, night, dusk, wx, inSnow, fogZ, hor: [r,g,b] }
  const disp = g => g.traverse(q => { if (q.geometry) q.geometry.dispose(); });
  S3.draw = (ctx, o) => {
    if (S3.reinit && S3.ready && performance.now() >= S3.retryAt) {      // sau mất ngữ cảnh WebGL: bỏ hết (không dispose, vì đồ cũ thuộc ngữ cảnh đã chết nên chỉ sinh cảnh báo) rồi dựng lại từ đầu
      S3.reinit = false; try { R.dispose(); } catch (e) { } chunks.clear(); fars.clear(); job = null; tuns = []; hillG.clear(); key = ''; MATBS = [];
      try { init(); } catch (e) { S3.err = String(e && e.stack || e); S3.failed = true; return false; } }
    if (!S3.active()) return false;
    try {
      const k = o.lineId + ':' + o.dir; if (k !== key) { for (const m of chunks.values()) { scene.remove(m); disp(m); } for (const m of fars.values()) { scene.remove(m); m.geometry.dispose(); } chunks.clear(); fars.clear(); job = null; tuns = []; hillG.clear(); lineKey = k + ':'; key = k; stationS = o.L.stations.map(s => o.S.sOfKm(s.km, o.dir, o.L.kmEnd)); }
      const sc = Math.min(2, Math.max(1, (ctx.getTransform ? ctx.getTransform().a : 1) || 1)), w = Math.max(2, Math.round(o.pw * sc)), h = Math.max(2, Math.round(o.ph * sc));
      if (R.domElement.width !== w || R.domElement.height !== h) R.setSize(w, h, false);
      const c = o.c;
      for (let i = 0; i < TAB; i++) { const z = Math.min(i * STEP, ZF); U.uOff.value[i] = c.off ? c.off(z) : 0; U.uEl.value[i] = o.el(z); }
      U.uShiftX.value = -c.lane + c.camX; U.uSnow.value = o.inSnow ? 0.75 : 0; U.uLamp.value = o.lamp || 0; U.uLampVis.value = o.lampVis || 1e9; U.uZMin.value = o.zClip == null ? -1e9 : o.zClip + 10.5;      // nhìn ra cửa hầm: bỏ cả mặt vách đất ở đầu hầm (cao tới vài chục mét, ô lưới 5–10 m) kẻo nó che kín khung cửa
      { const nt = 0.62 * Math.max(0, Math.min(1, (o.night - 0.15) / 0.6)) * (1 - o.wx * 0.4); for (const m of MATBS) m.emissive.setRGB(nt, 0.84 * nt, 0.55 * nt); }
      const cxp = c.cx - o.px, cyp = c.hy + c.pitch - o.py, f = c.f, N = 1, F = 40000, e = cam.projectionMatrix.elements;
      cam.projectionMatrix.set(2 * f / o.pw, 0, -(2 * cxp / o.pw - 1), 0, 0, 2 * f / o.ph, -(1 - 2 * cyp / o.ph), 0, 0, 0, -(F + N) / (F - N), -2 * F * N / (F - N), 0, 0, -1, 0); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      // ánh sáng và sương theo giờ / thời tiết của cabview
      const d = o.day, wx = o.wx, dusk = Math.min(1, o.dusk || 0);
      hemi.intensity = 0.28 + 0.9 * d * (1 - wx * 0.35); sun.intensity = 0.05 + 1.3 * d * (1 - wx * 0.7); hemi.color.setRGB(0.25 + 0.6 * d, 0.3 + 0.62 * d, 0.45 + 0.5 * d); hemi.groundColor.setRGB(0.2 + 0.35 * d, 0.22 + 0.38 * d, 0.2 + 0.28 * d);
      sun.color.setRGB(1, 0.95 - 0.25 * dusk, 0.85 - 0.45 * dusk);
      const hr = o.hor; scene.fog.color.setRGB(hr[0] / 255, hr[1] / 255, hr[2] / 255); scene.fog.near = o.fogZ * 0.28; scene.fog.far = o.fogZ * 2.2;
      MATF.color.setRGB(0.4 + 0.6 * d, 0.42 + 0.58 * d, 0.55 + 0.45 * d);
      // quản lý đoạn
      const c0 = Math.floor((o.Tx - BACK) / CH), c1 = Math.floor((o.Tx + LOOK) / CH);
      // tìm đoạn còn thiếu kế tiếp (đủ dữ liệu OSM mới dựng); ctx chụp lại vì một đoạn dựng kéo dài qua vài khung
      const next = () => { for (let ci = Math.max(0, c0); ci <= c1; ci++) if (!chunks.has(ci) && (!o.wdOn || o.WD.loaded(o.lineId, o.dir, o.L.kmEnd, ci * CH, ci * CH + CH))) return { ci, it: buildChunk(ci, { L: o.L, S: o.S, dir: o.dir, lineId: o.lineId, WD: o.WD, wdOn: o.wdOn, dO: o.dO }) }; return null; };
      const step = () => { const r = job.it.next(); if (!r.done) return false; chunks.set(job.ci, r.value); scene.add(r.value); job = null; return true; };
      if (chunks.size === 0) { job = null; for (let built = 0; built < 12 && (job = next()); built++) while (!step()); }      // vào tuyến: dựng ngay một loạt (nhảy chỗ thì không: dữ liệu OSM chỗ mới có thể chưa nạp kịp, để đi lối từng đoạn)
      else {
        if (job && (job.ci < c0 - 1 || job.ci > c1 + 2 || chunks.has(job.ci))) job = null;
        const t0 = performance.now(); if (!job) job = next();
        if (job) { const near = job.ci * CH + CH > o.Tx && job.ci * CH - o.Tx < NEAR_M; while (!step() && (near || performance.now() - t0 < BUILD_MS)); }      // tối đa một đoạn xong mỗi khung
      }
      for (const [ci, m] of chunks) if (ci < c0 - 1 || ci > c1 + 2) { scene.remove(m); disp(m); chunks.delete(ci); }
      const f0 = Math.floor((o.Tx - 2500) / FAR_BLK), f1 = Math.floor((o.Tx + FAR_AHEAD) / FAR_BLK); let fb = 0, fcap = fars.size === 0 ? 5 : 1;
      for (let bi = Math.max(0, f0); bi <= f1 && fb < fcap; bi++) if (!fars.has(bi)) { const m = buildFar(bi, o); fars.set(bi, m); scene.add(m); fb++; }
      for (const [bi, m] of fars) if (bi < f0 - 1 || bi > f1 + 1) { scene.remove(m); m.geometry.dispose(); fars.delete(bi); }
      for (const m of chunks.values()) m.position.z = m.userData.s0 - o.Tx; for (const [bi, m] of fars) m.position.z = bi * FAR_BLK - o.Tx;
      // o.clip (khung bao lỗ cửa hầm, toạ độ canvas): chỉ tô điểm ảnh trong khung đó rồi dán đúng phần đó, khỏi tô cả khung nhìn khi chỉ thấy qua cửa hầm
      let sx = 0, sy = 0, sw = w, sh = h; if (o.clip) { const kx = w / o.pw, ky = h / o.ph; sx = Math.max(0, Math.floor((o.clip.x - o.px) * kx)); sy = Math.max(0, Math.floor((o.clip.y - o.py) * ky)); sw = Math.min(w, Math.ceil((o.clip.x + o.clip.w - o.px) * kx)) - sx; sh = Math.min(h, Math.ceil((o.clip.y + o.clip.h - o.py) * ky)) - sy; }
      if (sw > 0 && sh > 0) { if (o.clip) { R.setScissor(sx, h - sy - sh, sw, sh); R.setScissorTest(true); } try { R.render(scene, cam); } finally { R.setScissorTest(false); } ctx.drawImage(R.domElement, sx, sy, sw, sh, o.px + sx * o.pw / w, o.py + sy * o.ph / h, sw * o.pw / w, sh * o.ph / h); }
      // chỉ đường cong rõ mới có chuyện ray lọt ra sau vật gần hơn
      return true;
    } catch (err) {      // dựng hỏng một khung: bỏ hết đoạn đã dựng, về 2D 2 giây rồi thử lại (tối đa 6 lần mới bỏ hẳn)
      job = null; S3.err = String(err && err.stack || err); S3.errN++; try { console.warn('Scenery3D lỗi, tạm về cảnh 2D:', err); } catch (x) { }
      if (S3.errN >= 6) S3.failed = true; else { S3.retryAt = performance.now() + 2000; key = ''; }
      return false; }
  };
  S3.hasFacade = s => tuns.some(r => r.urban && Math.abs(r.a - s) < 15 && chunks.has(Math.floor(r.a / CH)));
  S3.canvas = () => R && R.domElement;      // chỉ để kiểm tra thủ công (xem riêng lớp 3D)
  S3.stats = () => R ? { calls: R.info.render.calls, tris: R.info.render.triangles, chunks: chunks.size, fars: fars.size } : null;
  root.Scenery3D = S3;
})(typeof window !== 'undefined' ? window : globalThis);
