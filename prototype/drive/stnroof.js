// Mái ga, cột dầm, thanh chéo và giá điện kiểu mới trong ga (13/12/2026) [I: người dùng chốt qua mockup docs/mockups/gia_dien_mat_cat.html + mai_ga_3d.html]
// Dùng chung cho cabview.js (khung buồng lái). Cơ chế: cột dầm cứ 5 m một khung (hai cột + dầm ngang), mái phẳng + mái chéo (tấm lợp); mái KÍN (ga có cờ "mái ga phủ kín đường ray" trong ga-co-mai.txt)
// cho mái chéo chạy dọc thanh chéo tới đỉnh chung (hoặc tới tường rìa ở đường rìa); cứ 50 m một mối nối mang thanh chéo + giá điện (bộ 3 dây của game giữ nguyên, đường rìa đơn dùng khung ống, tay đòn đơn cắm riêng ở một số mã).
// Tường rìa có cửa sổ ở ga có cờ "tường rào rìa". Ga mái kín: không mưa, không tuyết, không nắng xuyên thẳng từ mái (cabview kiểm bằng StnRoof.closedAt).
(function (root) {
  'use strict';
  const ROOF = new Set(["Awara-Onsen", "Chikugo-Funagoya", "Echigo-Yuzawa", "Echizen-Takefu", "Fukui", "Hachinohe", "Hakata", "Hiroshima", "Ichinoseki", "Iiyama", "Isahaya", "Iwate-Numakunai", "Joetsu-Myoko", "Jomo-Kogen", "Kagaonsen", "Kanazawa", "Kikonai", "Kitakami", "Komatsu", "Kumamoto", "Kurobe-Unazuki-Onsen", "Mizusawa-Esashi", "Morioka", "Nagano", "Nagaoka", "Nagasaki", "Niigata", "Ninohe", "Okutsugaru-Imabetsu", "Omiya", "Osawa", "Sendai", "Shichinohe-Towada", "Shin-Aomori", "Shin-Hakodate-Hokuto", "Shin-Hanamaki", "Shin-Kobe", "Shin-Minamata", "Shin-Omura", "Shin-Omuta", "Shin-Takaoka", "Shin-Tamana", "Shin-Tosu", "Shin-Yatsushiro", "Shinagawa", "Shinjo", "Takeo-Onsen", "Toge", "Toyama", "Tsubame-Sanjo", "Tsuruga", "Urasa", "Ureshino-Onsen"]), WIN = new Set(["Asa", "Atami", "Awara-Onsen", "Chikugo-Funagoya", "Echigo-Yuzawa", "Echizen-Takefu", "Fukui", "Fukuyama", "Furukawa", "Hachinohe", "Hakata", "Hamamatsu", "Himeji", "Hiroshima", "Honjo-Waseda", "Ichinoseki", "Iiyama", "Iwate-Numakunai", "Izumi", "Joetsu-Myoko", "Jomo-Kogen", "Kagaonsen", "Kagoshima-Chuo", "Kakegawa", "Kanazawa", "Kikonai", "Kitakami", "Kokura", "Komatsu", "Koriyama", "Kumagaya", "Kumamoto", "Kurikoma-Kogen", "Kurobe-Unazuki-Onsen", "Kurume", "Kyoto", "Maibara", "Mihara", "Mikawa-Anjo", "Mizusawa-Esashi", "Morioka", "Nagaoka", "Nagasaki", "Nagoya", "Nasushiobara", "Niigata", "Ninohe", "Nishi-Akashi", "Odawara", "Okayama", "Omiya", "Sakudaira", "Sendai", "Sendai@tsk", "Shin-Aomori", "Shin-Fuji", "Shin-Hakodate-Hokuto", "Shin-Hanamaki", "Shin-Iwakuni", "Shin-Kobe", "Shin-Kurashiki", "Shin-Minamata", "Shin-Omura", "Shin-Omuta", "Shin-Shimonoseki", "Shin-Shirakawa", "Shin-Takaoka", "Shin-Tamana", "Shin-Tosu", "Shin-Yamaguchi", "Shin-Yatsushiro", "Shinagawa", "Shiroishi-Zao", "Shizuoka", "Takasaki", "Tokuyama", "Toyama", "Toyohashi", "Tsubame-Sanjo", "Tsuruga", "Ueda", "Urasa", "Ureshino-Onsen", "Utsunomiya"]);
  const REVC = ['2-2-0','2-2-1y','2-2-0y','2-2-0e','2-2-1s','2-2-1n','2-2-1k','2-2-0w','5-8-0s','3-4-1t','3-4-1o','1-2-0','1-2-0t','1-2-1o','1-2-1s','1-2-1n','1-2-1w','2-3-0c','2-3-0m','2-3-1m','2-3-0','2-3-0n','2-3-0k','2-3-1d','2-3-1h','2-3-1t','2-2-1g','2-4-0t','3-5-0h','2-2-1i','2-2-1o','2-2-0a','2-2-0f','1-3-1k','2-3-0a','2-3-0b','2-2-1','3-3-0y','2-4-0','2-4-0s','1-2-1m','3-4-0','2-4-1y','2-3-1q','2-3-1','2-3-1p','2-3-1c','2-4-1g','2-4-1f','2-4-1k','2-4-1'], TWOC = ['2-3-0a','2-3-0b','2-2-1','2-3-1q','2-3-1','2-3-1p','2-3-1c','2-4-1g','2-4-1f','2-4-1k','2-4-1'], MIXC = ['1-2-1n','1-2-1w','1-3-1k','1-2-1m'], XC = ['2-4-1y'], CANTC = ['1-2-0','1-2-0t','1-2-1o','1-2-1s'], SKIPC = ['0-2-0j','0-2-1n','0-2-1s'], DONEC = ['1-1-0m','1-1-0'];
  const has = (code, L) => L.includes(code);
  const key = (L, stn) => stn.en === 'Sendai' && L.id === 'tsk' ? 'Sendai@tsk' : stn.en;
  function flags(L, stn) { const k = key(L, stn); return { roof: ROOF.has(k), win: WIN.has(k) }; }
  const BY = 5.4, PH = 1.25;
  // một cột chữ Y thay hai cột ở sân ga đảo (hai bên đều là ray) và ở MỌI sân ga của ga không có tường bao (đoạn mini Yamagata, Akita); ga có tường thì sân một bên ray giữ hai cột (29/12/2026) [I: người dùng chốt qua mockup docs/mockups/chan_dam_y.html: tay thẳng, thân 0,4 m, chẻ ở 4,6 m]
  const YC = { w: 0.4, fork: 4.6 };
  // biển treo giữa sân ga đặt lọt giữa hai khung cột (khung neo mỗi 5 m theo toạ độ tuyệt đối): z (m trước camera) gần nhất ở chính giữa một nhịp
  const signZ = (Tx, z) => Math.floor((Tx + z) / 5) * 5 + 2.5 - Tx;
  function twoAssign(tr, plats) {      // hai sân ga liền kề có từ 3 đường ở giữa: sân ga đứng trước trong dữ liệu nhận cặp gần nó nhất, sân ga kia nhận phần còn lại (cặp, hoặc một đường lẻ dùng giá đôi một bên)
    const adjT = e => tr.some(t => Math.abs(Math.abs(t - e) - 1.75) < 0.1), pls = plats.map((p, idx) => ({ lo: Math.min(p.xa, p.xb), hi: Math.max(p.xa, p.xb), idx })).sort((u, v) => u.lo - v.lo), m = new Map();
    for (let i = 0; i + 1 < pls.length; i++) { const A = pls[i], B = pls[i + 1], mid = tr.filter(t => t > A.hi && t < B.lo).sort((u, v) => u - v); if (mid.length < 3 || !adjT(A.hi) || !adjT(B.lo)) continue;
      const xR = mid.reduce((u, v) => u + v, 0) / mid.length, pr = (xs, dir) => xs.length > 1 ? { xs, xm: (xs[0] + xs[1]) / 2, xR, g: i } : { xs, xm: xs[0] + dir * 2.15, xR, g: i };
      if (A.idx < B.idx) { m.set(A.hi, pr(mid.slice(0, 2), 1)); m.set(B.lo, pr(mid.slice(2), -1)); } else { m.set(B.lo, pr(mid.slice(-2), -1)); m.set(A.hi, pr(mid.slice(0, mid.length - 2), 1)); } }
    return m; }
  function cantArms(tx, plats, mixLike) { tx = tx.slice().sort((u, v) => u - v); if (!mixLike) { const a = tx[0], b = tx[tx.length - 1]; return [[a - 3.9, a], [b + 3.9, b]]; }
    const pe = plats.flatMap(p => [p.xa, p.xb]), cen = (plats[0].xa + plats[0].xb) / 2, arms = []; for (const t of tx) { if (pe.some(e => Math.abs(Math.abs(t - e) - 1.75) < 0.1)) continue; arms.push([t + (cen > t ? -3.9 : 3.9), t]); } return arms; }
  const _pl = new WeakMap();
  // phân tích bố cục một ga (st = Layout.station): cột, mái, thanh chéo, cặp đường, đường rìa đơn, tay đòn
  function plan(st) {
    if (_pl.has(st)) return _pl.get(st); const code = st.code || '', tx = []; for (const t of st.tracks) if (!t.virt && !tx.some(x => Math.abs(x - t.x) < 0.01)) tx.push(t.x);
    const A = { code, pls: [], pairs: [], singles: [], cants: [], TRg: {}, tx, rev: false, cantC: false, done: false, skip: false, xmin: 0, xmax: 0, gab: false, RIDGE: 7.6 };
    _pl.set(st, A); const plats = st.plats; if (!plats.length || has(code, SKIPC) || !tx.length) { A.skip = true; return A; }
    const mix = has(code, MIXC), isx = has(code, XC), two = has(code, TWOC); A.cantC = has(code, CANTC); A.done = has(code, DONEC); A.rev = has(code, REVC); A.gab = st.tracks.filter(t => !t.virt).length <= 2 && !A.cantC; A.RIDGE = A.gab ? 7.8 : 7.6;
    const ext = [...plats.flatMap(p => [p.xa, p.xb]), ...tx]; A.xmin = Math.min(...ext); A.xmax = Math.max(...ext);
    const adjT = e => tx.some(t => Math.abs(Math.abs(t - e) - 1.75) < 0.1), twoMap = two ? twoAssign(tx, plats) : null, elig = t => plats.some(p => [p.xa, p.xb].some(q => Math.abs(Math.abs(t - q) - 1.75) < 0.1));
    const pairOf = (e, dir) => { if (twoMap && twoMap.has(e)) return twoMap.get(e); const tr = tx.filter(t => (t - e) * dir > 0 && (!isx || elig(t))).sort((u, v) => Math.abs(u - e) - Math.abs(v - e)), t0 = tr[0], t1 = mix ? undefined : tr.find(t => t !== t0 && Math.abs(t - t0) < 6.5); return t1 !== undefined ? { xs: [t0, t1].sort((u, v) => u - v), xm: (t0 + t1) / 2 } : { xs: [t0], xm: t0 + dir * 2.15 }; };
    const chosenS = new Map(); plats.forEach((p, pi) => { const lo = Math.min(p.xa, p.xb), hi = Math.max(p.xa, p.xb), eg = []; if (adjT(lo)) eg.push({ e: lo, out: -1 }); if (adjT(hi)) eg.push({ e: hi, out: 1 });
      for (const E of eg) { const pr = pairOf(E.e, E.out); if (pr.xs.length < 2) { const t0 = pr.xs[0], cur = chosenS.get(t0); if (!cur || (code === '3-3-0y' ? (eg.length === 1 && cur.isl) : (eg.length === 2 && !cur.isl))) chosenS.set(t0, { pi, e: E.e, isl: eg.length === 2 }); } } });
    if (twoMap) for (const p of plats) { const lo = Math.min(p.xa, p.xb), hi = Math.max(p.xa, p.xb), inset = Math.max(0.6, (hi - lo) * 0.25); for (const [e, inn] of [[lo, 1], [hi, -1]]) { if (!adjT(e)) continue; const pr = twoMap.get(e); if (!pr) continue; const cn = e + inn * inset; A.TRg[pr.g] = Math.max(A.TRg[pr.g] || 7.6, BY + (7.6 - BY) * Math.abs(pr.xR - cn) / Math.abs(pr.xm - cn)); } }
    const pairs = new Map();
    plats.forEach((p, pi) => { const lo = Math.min(p.xa, p.xb), hi = Math.max(p.xa, p.xb), w = hi - lo, inset = Math.max(0.6, w * 0.25), edges = []; if (adjT(lo)) edges.push({ e: lo, inn: 1, out: -1 }); if (adjT(hi)) edges.push({ e: hi, inn: -1, out: 1 });
      for (const E of edges) { E.cn = E.e + E.inn * inset; E.pr = pairOf(E.e, E.out); E.tw = !!(twoMap && twoMap.has(E.e)); E.single = E.pr.xs.length < 2 && !E.tw;
        if (E.single) { E.t0 = E.pr.xs[0]; E.xend = E.t0; E.yend = 6.4; E.ye = BY + (E.yend - BY) * Math.abs(E.e - E.cn) / Math.abs(E.xend - E.cn); const ch = chosenS.get(E.t0); E.keep = !!(ch && ch.pi === pi && ch.e === E.e); if (E.keep) A.singles.push(E); }
        else { pairs.set(E.pr.xm, E.pr); if (E.tw) { E.pr.cn = E.cn; E.ye = BY + (A.TRg[E.pr.g] - BY) * Math.abs(E.e - E.cn) / Math.abs(E.pr.xR - E.cn); } else E.ye = BY + (A.RIDGE - BY) * Math.abs(E.e - E.cn) / Math.abs(E.pr.xm - E.cn); } }
      const cols = edges.map(E => E.cn); let f0, f1; if (edges.length === 1) { const E = edges[0], far = E.inn === 1 ? hi : lo; cols.push(far - E.inn * 0.3); f0 = Math.min(far, E.cn); f1 = Math.max(far, E.cn); } else { f0 = Math.min(...cols); f1 = Math.max(...cols); }
      A.pls.push({ lo, hi, edges, cols, f0, f1 }); });
    A.pairs = [...pairs.values()];
    if (A.cantC) A.cants = cantArms(tx, plats, false); else if (mix || isx) A.cants = cantArms(tx, plats, true);
    A.members = A.rev && !A.cantC;      // thanh chéo + giá điện mới (đã rà); ga "xong" (1-1-0, 1-1-0m) chỉ đổi mái và cột dầm, giữ tay đòn cũ của game
    return A; }
  // mép ngoài của ga: sân ga một bên (tường sát rìa sân ga, nối vuông góc với trần phẳng) hoặc đường rìa (tường ở ngoài đường rìa; nâng tới khi gặp mái chéo của đường rìa)
  function sideOf(A, sg) { const tmax = Math.max(...A.tx), tmin = Math.min(...A.tx), T = sg > 0 ? tmax : tmin, Pp = sg > 0 ? A.xmaxP : A.xminP; return { rim: (T - Pp) * sg > 0, T, Pp }; }
  function wallTop(A, sg, x) {      // độ cao đỉnh tường tại x khi mái kín
    const T = sg > 0 ? Math.max(...A.tx) : Math.min(...A.tx), pe = A.pls.flatMap(P => [P.lo, P.hi]), Pp = sg > 0 ? Math.max(...pe) : Math.min(...pe), rim = (T - Pp) * sg > 0;
    if (!rim) return BY;
    for (const P of A.pls) for (const E of P.edges) if (E.out === sg && E.single && Math.abs(E.t0 - T) < 1e-6) return E.yend + (E.yend - BY) / Math.abs(E.xend - E.cn) * Math.max(0, Math.abs(x - E.t0));
    return BY; }
  // ---- vẽ ----
  const clampN = (x, a, b) => Math.min(b, Math.max(a, x));
  // env: { ctx, P, quad, sink, mixc, Tx, ZN, ZF, c, day, wx, night, stL, SHW, S }
  // cột dầm trong rào (13/12/2026) [I: người dùng chốt qua mockup docs/mockups/cot_dam_trong_rao.html]: sân ga có đúng một cạnh sát ray và cạnh kia là mép ngoài cùng của ga CÓ tường rào thì cột xa ray đứng sát mặt trong tường (tường cách mép sân 0,9 m = 0,4 lề + 0,5; cột rộng 0,3 m), sơn cùng màu tường; mái phẳng kéo tới cột đó.
  function outerCol(A, Pl, fl) {
    if (!fl.hasWall || Pl.edges.length !== 1) return Pl; const E = Pl.edges[0], sgw = E.inn, far = sgw > 0 ? Pl.hi : Pl.lo, T = sgw > 0 ? Math.max(...A.tx) : Math.min(...A.tx), ext = sgw > 0 ? A.xmaxP : A.xminP;
    if ((far - T) * sgw <= 0.05 || Math.abs(far - ext) > 0.02) return Pl;      // phải là mép ngoài cùng của ga, ngoài mọi đường
    const xc = far + sgw * 0.75; return Object.assign({}, Pl, { cols: [E.cn, xc], f0: Math.min(E.cn, xc), f1: Math.max(E.cn, xc), wallX: xc }); }
  // cầu bộ hành đoạn mini (30/12/2026) [I: người dùng chốt qua mockup docs/mockups/ga_cau_bo_hanh_3d.html]: cầu bọc kín có cửa sổ, mỗi sân có thang xuống cả hai chiều; mái ga phủ liền, khoét lỗ cho thang, không cột, không biển tên ga và không giá điện trong vùng cầu
  // ga tiêu chuẩn (29/12/2026) [I: người dùng chốt qua mockup docs/mockups/ga_tieu_chuan_3d.html]: mỗi sân hai cửa hầm đi xuống, quay mặt vào nhau; at = khoảng cách sau vạch dừng (m), cửa thứ hai mở về phía tàu tới
  const PIT = { hw: 1.4, iw: 1.2, h: 1.3, at: [[273.6, 282], [133, 141.4]] };
  // cột của từng sân (để gắn nút dừng khẩn lên đúng cột): y = cột chữ Y (sân đảo, và mọi sân ở ga không tường)
  function colsAt(st, hasWall) { const A = plan(st); if (A.skip || !A.pls.length) return []; const pe = A.pls.flatMap(z => [z.lo, z.hi]); A.xminP = Math.min(...pe); A.xmaxP = Math.max(...pe);
    return A.pls.map(P0 => { const Pl = outerCol(A, P0, { hasWall }); return { lo: Pl.lo, hi: Pl.hi, cols: Pl.cols, wallX: Pl.wallX, y: Pl.edges.length === 2 || !hasWall, xc: (Math.min(...Pl.cols) + Math.max(...Pl.cols)) / 2 }; }); }
  const FBR = { bd: 3.2, y0: 7.9, yd: 8.15, hw: 1.0, off: 1.45 }; FBR.run = (FBR.yd - PH) / 0.55; FBR.half = FBR.bd / 2 + FBR.run;
  // tim thang trên từng sân của st.plats: sân dùng cột chữ Y thì lệch 1,45 m khỏi tim cột (về phía giữa ga), sân hai cột thì ở giữa sân
  function stairX(st, hasWall) {
    const A = plan(st), mids = st.plats.map(p => (p.xa + p.xb) / 2), mid = (Math.min(...mids) + Math.max(...mids)) / 2;
    const pe = A.pls.flatMap(z => [z.lo, z.hi]); A.xminP = Math.min(...pe); A.xmaxP = Math.max(...pe);
    return st.plats.map(p => { const lo = Math.min(p.xa, p.xb), hi = Math.max(p.xa, p.xb), c = (lo + hi) / 2, P0 = A.pls.find(z => Math.abs(z.lo - lo) < 0.02 && Math.abs(z.hi - hi) < 0.02); if (!P0) return c;
      const Pl = outerCol(A, P0, { hasWall }); if (!(Pl.edges.length === 2 || !hasWall)) return c; const cx = (Math.min(...Pl.cols) + Math.max(...Pl.cols)) / 2; return cx + (mid >= cx ? 1 : -1) * FBR.off; });
  }
  // vùng cầu đặt tại zc (m trước camera) và các lỗ khoét mái cho thang; mái kín cao hơn nên lỗ dài hơn
  function bridgeZone(st, zc, hasWall, closed) {
    const A = plan(st), t0 = 0.22, t1 = Math.min(0.98, ((closed ? (A.RIDGE || 7.8) + 0.3 : 5.55) - PH) / (FBR.yd - PH)), zN = zc - FBR.half, zF = zc + FBR.half, xs = stairX(st, hasWall), holes = [];
    for (const x of xs) { const x0 = x - FBR.hw - 0.12, x1 = x + FBR.hw + 0.12; holes.push({ x0, x1, za: zN + FBR.run * t0, zb: zN + FBR.run * t1 }, { x0, x1, za: zF - FBR.run * t1, zb: zF - FBR.run * t0 }); }
    return { za: zN, zb: zF, zc, xs, holes };
  }
  // đoạn thẳng (x1,y1)-(x2,y2) sau khi bỏ các khoảng x bị khoét
  function cutX(x1, y1, x2, y2, hs) {
    const lo = Math.min(x1, x2), hi = Math.max(x1, x2), yAt = x => Math.abs(x2 - x1) < 1e-6 ? y1 : y1 + (y2 - y1) * (x - x1) / (x2 - x1); let iv = [[lo, hi]];
    for (const h of hs) iv = iv.flatMap(([a, b]) => h.x1 <= a || h.x0 >= b ? [[a, b]] : [[a, h.x0], [h.x1, b]].filter(q => q[1] - q[0] > 0.01));
    return iv.map(([a, b]) => [a, yAt(a), b, yAt(b)]);
  }
  function drawRoof(env, q, fl) {
    const A = plan(q.st); if (A.skip || !A.pls.length) return; const { ctx, P, quad, sink, mixc, Tx, ZN, ZF } = env, closed = fl.roof, st = q.st;
    const za = Math.max(q.d - st.pb, 0.8), zb = Math.min(q.d + st.pf, ZF); if (zb <= za) return; const k = env.day * (1 - env.wx * 0.3), stL = Math.max(env.stL(q), closed ? 0.28 : 0);
    const lerpA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), under = mixc(lerpA([18, 22, 30], [76, 82, 98], stL * 0.9), [62, 72, 88], k), rib = mixc(lerpA([46, 52, 64], [104, 112, 128], stL * 0.85), [82, 92, 108], k), col = mixc(lerpA([34, 40, 50], [96, 104, 118], stL * 0.85), [122, 132, 146], k), tubeC = mixc([110, 116, 124], [252, 254, 255], stL);
    const sL = env.stL(q), wallC = mixc([22 + 62 * sL * 0.85, 26 + 64 * sL * 0.85, 30 + 70 * sL * 0.85], [170, 174, 174], env.day * (1 - env.wx * 0.3)); const pe = A.pls.flatMap(P => [P.lo, P.hi]); A.xminP = Math.min(...pe); A.xmaxP = Math.max(...pe);
    const wallOn = env.wall, WX = 0.5;      // tường quanh ga (S.stationWall): mái kín ở đường rìa kéo ra tới tường
    const sideX = sg => (sg > 0 ? A.xmaxP : A.xminP);
    const PLs = A.pls.map(Pl => outerCol(A, Pl, fl));      // sân ga một bên ray, một bên sát tường rào: cột xa ray dời vào sát mặt trong tường (cột dầm trong rào)
    const edgeList = []; for (const Pl of PLs) for (const E of Pl.edges) { let pts;
      if (closed) { pts = [[E.cn, BY], E.tw ? [E.pr.xR, A.TRg[E.pr.g]] : E.single ? [E.xend, E.yend] : [E.pr.xm, A.RIDGE]]; if (E.single && wallOn) { const sg = E.out, T = sg > 0 ? Math.max(...A.tx) : Math.min(...A.tx); if (Math.abs(E.t0 - T) < 1e-6 && (T - (sg > 0 ? A.xmaxP : A.xminP)) * sg > 0) { const xw = T + sg * 2.6; pts.push([xw, wallTop(A, sg, xw)]); } } }
      else pts = [[E.cn, BY], [E.e, E.ye]];
      edgeList.push({ Pl, E, pts }); }
    const plate = (pts, a, b, fill) => { for (let i = 0; i + 1 < pts.length; i++) quad(P(pts[i][0], pts[i][1], a), P(pts[i + 1][0], pts[i + 1][1], a), P(pts[i + 1][0], pts[i + 1][1], b), P(pts[i][0], pts[i][1], b), fill); };
    const zones = fl.zones || [], holes = zones.flatMap(z => z.holes), inZ = z => zones.some(Z => z > Z.za - 2 && z < Z.zb + 2);
    const cuts = [za, zb]; for (let a = za + 30; a < zb; a += 30) cuts.push(a);      // ranh các tấm mái: mỗi 30 m, thêm ở mép lỗ và mỗi 4 m trong vùng cầu (để thang xen đúng trước/sau mái)
    for (const h of holes) cuts.push(h.za, h.zb); for (const Z of zones) for (let a = Z.za; a <= Z.zb; a += 4) cuts.push(a);
    const cs = [...new Set(cuts.filter(z => z >= za && z <= zb))].sort((u, v) => u - v);
    for (let ci = 0; ci + 1 < cs.length; ci++) { const a = cs[ci], b = cs[ci + 1], a0 = Math.max(a, ZN); if (b <= ZN || b - a < 0.01) continue;
      const hs = holes.filter(h => (a + b) / 2 > h.za && (a + b) / 2 < h.zb), b1 = zones.length && inZ((a + b) / 2) ? b + 0.02 : b + 0.4;
      sink.push({ z: b, fn: () => {
        const strip = (x1, y1, x2, y2, fill) => { for (const [xa, ya, xb, yb] of cutX(x1, y1, x2, y2, hs)) quad(P(xa, ya, a0), P(xb, yb, a0), P(xb, yb, b1), P(xa, ya, b1), fill); };
        for (const Pl of PLs) {
          strip(Pl.f0, BY, Pl.f1, BY, under);      // mái phẳng (trần)
          for (const it of edgeList) if (it.Pl === Pl) for (let k = 0; k + 1 < it.pts.length; k++) strip(it.pts[k][0], it.pts[k][1], it.pts[k + 1][0], it.pts[k + 1][1], under); }
        // đèn huỳnh quang dưới hai đầu mái phẳng + quầng sáng trên sân ga
        for (const Pl of PLs) { const ti = Pl.edges.length === 1 ? 1.2 : 0.35;
          for (const xt of [Pl.f0 + ti, Pl.f1 - ti]) { if (hs.some(h => xt > h.x0 - 0.15 && xt < h.x1 + 0.15)) continue;
            quad(P(xt - 0.13, BY - 0.03, a0), P(xt + 0.13, BY - 0.03, a0), P(xt + 0.13, BY - 0.03, b1), P(xt - 0.13, BY - 0.03, b1), tubeC);
            if (stL > 0.03) { quad(P(xt - 0.5, BY - 0.04, a0), P(xt + 0.5, BY - 0.04, a0), P(xt + 0.5, BY - 0.04, b1), P(xt - 0.5, BY - 0.04, b1), 'rgba(240,247,255,' + (0.22 * stL).toFixed(3) + ')');
              for (const [hw, al] of [[2.6, 0.04], [1.8, 0.04], [1.1, 0.045], [0.55, 0.045]]) { const xa2 = Math.max(xt - hw, Pl.lo), xb2 = Math.min(xt + hw, Pl.hi); if (xb2 > xa2) quad(P(xa2, PH + 0.02, a0), P(xb2, PH + 0.02, a0), P(xb2, PH + 0.02, b1), P(xa2, PH + 0.02, b1), 'rgba(240,247,255,' + (al * stL).toFixed(3) + ')'); } } } } } }); }
    // cột dầm: mỗi 5 m một khung neo theo toạ độ tuyệt đối (không trượt theo tàu); chỉ vẽ chi tiết trong 420 m trước mặt
    const frames = []; for (let kk = Math.ceil((Tx + Math.max(za, ZN)) / 5), z = kk * 5 - Tx; z < Math.min(zb, 420); kk++, z = kk * 5 - Tx) if (!inZ(z)) frames.push(z);
    for (const Z of zones) for (const z of [Z.za - 0.15, Z.zb + 0.15]) if (z > Math.max(za, ZN) && z < Math.min(zb, 420)) frames.push(z);      // khung cuối của mái ngay hai chân thang (thang đặt lệch bên nên không bị cột chắn)
    for (const zq of frames) {
      sink.push({ z: zq, fn: () => { const s = env.c.f / zq, isY = Pl => Pl.edges.length === 2 || fl.hasWall === false;      // cột chữ Y: sân ga đảo, và mọi sân ga ở ga không có tường (đoạn mini)
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 0.3 * s); ctx.beginPath();
        for (const Pl of PLs) { for (const x of Pl.cols) { if (x === Pl.wallX || isY(Pl)) continue; const a = P(x, PH, zq), b = P(x, BY, zq); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } const a = P(Math.min(...Pl.cols), BY, zq), b = P(Math.max(...Pl.cols), BY, zq); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
        ctx.stroke();
        const pitted = Pl => (fl.pits || []).some(h => h.x > Pl.lo && h.x < Pl.hi && zq > h.z0 - 0.7 && zq < h.z1 + 0.7);
        for (const Pl of PLs) if (isY(Pl) && !pitted(Pl)) { const xc = (Math.min(...Pl.cols) + Math.max(...Pl.cols)) / 2, seg = (x0, y0, x1, y1, w) => { const a = P(x0, y0, zq), b = P(x1, y1, zq); ctx.lineWidth = Math.max(1, w * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
          seg(xc, PH, xc, PH + 0.18, YC.w + 0.28); seg(xc, PH, xc, YC.fork, YC.w); for (const x of Pl.cols) seg(xc, YC.fork - 0.05, x, BY - 0.05, 0.24); }      // đế, thân, hai tay thẳng
        if (PLs.some(Pl => Pl.wallX !== undefined)) { ctx.strokeStyle = wallC; ctx.lineWidth = Math.max(1, 0.3 * s); ctx.beginPath(); for (const Pl of PLs) if (Pl.wallX !== undefined) { const a = P(Pl.wallX, PH, zq), b = P(Pl.wallX, BY, zq); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke(); } ctx.strokeStyle = rib; ctx.lineWidth = Math.max(1, 0.07 * s); ctx.beginPath(); for (const it of edgeList) for (let i = 0; i + 1 < it.pts.length; i++) { const a = P(it.pts[i][0], it.pts[i][1] - 0.02, zq), b = P(it.pts[i + 1][0], it.pts[i + 1][1] - 0.02, zq); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } ctx.stroke(); } }); }
  }
  // một mối nối 50 m: thanh chéo + bộ treo (đường đôi / giá đôi một bên), khung ống (đường rìa đơn), tay đòn đơn cắm riêng; qSt = ga chứa mối nối. col/insc: màu thép / sứ.
  function drawSupport(env, q, zq, col, insc) {
    const A = plan(q.st); if (A.skip || !(A.members || A.cants.length)) return false; const { ctx, P } = env, s = env.c.f / zq, stS = Math.max(env.stL(q), flags(env.L, env.L.stations[q.m.i]).roof ? 0.28 : 0), kS = env.day * (1 - env.wx * 0.3); col = env.mixc([34, 40, 50].map((v, i) => v + ([96, 104, 118][i] - v) * stS * 0.85), [122, 132, 146], kS); if (s <= 2.2) return true;
    const seg = (x0, y0, x1, y1, w) => { const a = P(x0, y0, zq), b = P(x1, y1, zq); ctx.lineWidth = Math.max(1, w * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }, yC = 5.2;
    ctx.strokeStyle = col; ctx.fillStyle = col;
    if (A.members) {
      for (const Pl of A.pls) for (const E of Pl.edges) if (!E.single || E.keep) seg(E.cn, BY - 0.1, E.tw ? E.pr.xR : E.single ? E.xend : E.pr.xm, (E.tw ? A.TRg[E.pr.g] : E.single ? E.yend : A.RIDGE) - 0.1, 0.2);      // thanh chéo
      for (const pr of A.pairs) { const tw = pr.xR !== undefined, one = pr.xs.length < 2, xm = pr.xm, xa = pr.xs[0], xb = one ? xa : pr.xs[1], e = one ? 1.8 : Math.abs(xb - xa) / 2 - 0.35, hiY = tw ? BY + (A.TRg[pr.g] - BY) * Math.abs(xm - pr.cn) / Math.abs(pr.xR - pr.cn) : A.RIDGE, loY = tw ? hiY - 1.3 : (A.gab ? 6.8 : 6.3), barY = 6.1, yS = 6.6;
        { const a = P(xm - 0.6, hiY, zq), b = P(xm + 0.6, loY, zq); ctx.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])); }
        seg(xm, loY, xm, yC, 0.2); seg(xm - 0.1, yS, xm - 0.9, yS, 0.08); ctx.strokeStyle = insc; for (let q2 = 0; q2 < 4; q2++) seg(xm - 0.2 - q2 * 0.16, yS - 0.14, xm - 0.2 - q2 * 0.16, yS + 0.14, 0.07); ctx.strokeStyle = col;
        for (const x of (one ? [xa] : [xa, xb])) { const sd = x < xm ? -1 : 1; seg(xm, barY, xm + sd * e, barY, 0.1); seg(xm, yC, xm + sd * e, barY, 0.07); const a = P(xm + sd * e, barY, zq), k2 = P(x, barY + 0.1, zq), d = P(x, yC, zq); ctx.lineWidth = Math.max(1, 0.06 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(k2[0], k2[1], d[0], d[1]); ctx.stroke(); } }
      for (const E of A.singles) { const sd = E.out, xM = E.xend, yM = E.yend, W = 1.4, H = 0.9, R = 0.6, yB = yM - H;      // khung ống đường rìa đơn
        seg(xM, yM, xM, yB, 0.12); ctx.strokeStyle = insc; for (let q2 = 0; q2 < 4; q2++) seg(xM - 0.25, yM - 0.15 - q2 * 0.2, xM + 0.25, yM - 0.15 - q2 * 0.2, 0.06); ctx.strokeStyle = col;
        seg(xM, yM, xM + sd * (W - R), yM, 0.1); { const a = P(xM + sd * (W - R), yM, zq), k2 = P(xM + sd * W, yM, zq), d = P(xM + sd * W, yM - R, zq); ctx.lineWidth = Math.max(1, 0.1 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(k2[0], k2[1], d[0], d[1]); ctx.stroke(); }
        seg(xM + sd * W, yM - R, xM + sd * W, yB, 0.1); seg(xM + sd * W, yB, xM, yB, 0.1); ctx.strokeStyle = '#c4584a'; seg(xM + sd * 0.5, yB, xM, yC, 0.08); ctx.strokeStyle = col; } }
    for (const [px, lx] of A.cants) { const yA = 5.9, yU = 8.0, Lh = Math.abs(lx - px), ux = px + (lx - px) / 3; seg(px, 0, px, 8.5, 0.3); seg(px, yU, ux, yU, 0.1);
      ctx.strokeStyle = insc; { const n = 4; for (let q2 = 0; q2 < n; q2++) { const y = yU - 0.04 - 0.52 * q2 / (n - 1); seg(ux - 0.14, y, ux + 0.14, y, 0.06); } seg(ux, yU, ux, yU - 0.6, 0.03); } ctx.strokeStyle = col;
      seg(px, yA, lx, yA, 0.16); seg(px, yA - 0.9, px + (lx > px ? 1 : -1) * Lh * 0.78, yA, 0.08); seg(lx, yA, lx, yC, 0.06); }
    return true; }
  // thông số tường rìa của ga tại một mô-đun: h = đỉnh tường (mái kín: nối vuông góc với trần phẳng hoặc nâng tới mái chéo đường rìa); win = có cửa sổ
  function wallSpec(L, stn, st, e) {
    const A = plan(st); if (A.skip || !A.pls.length) return null; const fl = flags(L, stn), mid = (A.xmin + A.xmax) / 2, sg = e > mid ? 1 : -1; const pe = A.pls.flatMap(P => [P.lo, P.hi]), T = sg > 0 ? Math.max(...A.tx) : Math.min(...A.tx), Pp = sg > 0 ? Math.max(...pe) : Math.min(...pe); return { closed: fl.roof, win: fl.win, h: fl.roof ? wallTop(A, sg, e) : null, sg, rim: (T - Pp) * sg > 0 }; }
  // camera đang ở trong ga mái kín (không mưa, tuyết, nắng xuyên mái)?
  function closedAt(L, sts, zc) { for (const q of sts) { if (!(zc >= q.d - q.st.pb + 8 && zc <= q.d + q.st.pf - 4)) continue; const A = plan(q.st); if (A.skip) continue; if (flags(L, L.stations[q.m.i]).roof) return q; } return null; }

  // ---- biển tên ga (13/12/2026): hộp đèn hai mặt treo SONG SONG đường ray giữa sân ga của ta, đáy cao 3,8 m, dài 4 m, cao 1,25 m, hai ty mảnh vuông treo từ mái (5,4 m); thân hộp đen kín (không hở giữa hai mặt). Mặt biển như mockup docs/mockups/bien_ten_ga.html [I]
  const SG = { y0: 3.8, len: 4.0, hgt: 1.25, th: 0.1 }, LOGO = {}, LOGOF = { e: 'jr_east.png', c: 'jr_central.png', w: 'jr_west.png', k: 'jr_kyushu.png', h: 'jr_hokkaido.png' }, _tex = new Map();
  const logoOf = k => { if (typeof Image === 'undefined') return null; if (!LOGO[k]) { const im = new Image(); im.src = 'assets/' + LOGOF[k]; LOGO[k] = im; } return LOGO[k]; };
  function companyOf(L, stn) { const id = L.id, km = stn.km; if (id === 'tsk') return km <= 515.5 ? 'c' : km >= 1069 ? 'k' : 'w'; if (id === 'toh') return km > 680 ? 'h' : 'e'; if (id === 'hok') return km > 282 ? 'w' : 'e'; if (id === 'nks') return 'k'; return 'e'; }
  function lineColorOf(L, stn) { const id = L.id, km = stn.km; if (id === 'tsk') return km <= 515.5 ? '#e8501d' : km >= 1069 ? '#d4302b' : '#0c6ab5'; return { toh: '#2da25a', jts: '#e8962b', hok: '#1b5fa6', yam: '#7fb800', aki: '#d6336c', nks: '#d4302b' }[id] || '#2da25a'; }
  function signTexture(L, i, li, ri) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null; const stn = L.stations[i], key = L.id + ':' + i + ':' + li + ':' + ri; if (_tex.has(key)) return _tex.get(key);
    const comp = companyOf(L, stn), line = lineColorOf(L, stn), im = logoOf(comp), ready = !im || (im.complete && im.naturalWidth > 0), H = 170, W = Math.round(H * SG.len / SG.hgt), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); if (!g) return null;
    const kana = root.STATION_KANA && root.STATION_KANA[stn.jp] || '', nb = k => { const o = L.stations[k]; return o ? [root.STATION_KANA && root.STATION_KANA[o.jp] || '', o.en] : null; }, left = nb(li), right = nb(ri);
    g.fillStyle = '#14181c'; g.fillRect(0, 0, W, H); const gr = g.createLinearGradient(0, 3, 0, H - 3); gr.addColorStop(0, '#fbfcfe'); gr.addColorStop(1, '#e9eef4'); g.fillStyle = gr; g.fillRect(3, 3, W - 6, H - 6);
    if (im && ready) { const lh = H * 0.3, lw = lh * im.naturalWidth / im.naturalHeight; g.drawImage(im, 14, 10, lw, lh); }
    g.fillStyle = '#14181c'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const cx = W / 2;
    g.font = '700 ' + Math.round(H * 0.27) + 'px "Yu Mincho","Hiragino Mincho ProN","MS Mincho",serif'; g.fillText(stn.jp.split('').join(stn.jp.length < 4 ? ' ' : ''), cx, H * 0.32);
    if (kana) { g.font = '500 ' + Math.round(H * 0.11) + 'px "Yu Gothic","Meiryo",sans-serif'; g.fillText(kana, cx, H * 0.465); }
    g.font = '500 ' + Math.round(H * 0.1) + 'px Arial,sans-serif'; g.fillText(stn.en, cx, H * 0.605);
    const by = H * 0.655, bh = H * 0.048, yc = by + bh / 2, AL = bh * 6.2, TH = 36 * Math.PI / 180, MG = Math.round(H * 0.17), x0 = left ? MG + AL : MG, x1 = right ? W - MG - AL : W - MG;
    g.fillStyle = line; g.fillRect(x0 - 1.5, by, x1 - x0 + 3, bh);
    const hook = (x, d) => { g.save(); g.strokeStyle = line; g.lineWidth = bh; g.lineJoin = 'miter'; g.miterLimit = 14; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x - d * AL * Math.cos(TH), yc - AL * Math.sin(TH)); g.lineTo(x, yc); g.lineTo(x - d * AL, yc); g.stroke(); g.restore(); };
    if (left) hook(MG, -1); if (right) hook(W - MG, 1);
    g.fillStyle = '#14181c'; if (left) { g.textAlign = 'left'; g.font = '600 ' + Math.round(H * 0.1) + 'px "Yu Gothic",sans-serif'; g.fillText(left[0], 22, H * 0.835); g.font = '400 ' + Math.round(H * 0.075) + 'px Arial,sans-serif'; g.fillText(left[1], 22, H * 0.925); }
    if (right) { g.textAlign = 'right'; g.font = '600 ' + Math.round(H * 0.1) + 'px "Yu Gothic",sans-serif'; g.fillText(right[0], W - 22, H * 0.835); g.font = '400 ' + Math.round(H * 0.075) + 'px Arial,sans-serif'; g.fillText(right[1], W - 22, H * 0.925); }
    if (ready) _tex.set(key, c); return c; }
  // mỗi sân ga một biển, các biển ở CÙNG vị trí dọc đường (đối xứng giữa các sân ga)
  function drawSign(env, q, zc) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function' || typeof env.ctx.transform !== 'function' || typeof env.ctx.drawImage !== 'function') return;
    const pls = q.st.plats && q.st.plats.length ? q.st.plats : q.st.plat ? [q.st.plat] : []; for (const pl of pls) drawSignOn(env, q, zc, pl); }
  function drawSignOn(env, q, zc, pl) {
    const { ctx, P, quad, ZN } = env;
    const L = env.L, i = q.m.i, st = q.st, xc = (pl.xa + pl.xb) / 2, sg = P(xc, 2, zc)[0] < env.c.cx ? 1 : -1, ahead = env.dir === 'down' ? i + 1 : i - 1, behind = env.dir === 'down' ? i - 1 : i + 1, li = sg > 0 ? behind : ahead, ri = sg > 0 ? ahead : behind;      // sg theo vị trí TRÊN MÀN HÌNH (sân ga ở bên trái màn hình thì sg = 1), không theo dấu xc vì toạ độ ga tính từ đường của ta chứ không từ camera; bên trái màn hình: đầu gần là bên trái của mặt biển, đầu xa (phía trước) là bên phải
    const tex = signTexture(L, i, li, ri); if (!tex) return; const a = zc - SG.len / 2, b = zc + SG.len / 2; if (a < ZN + 0.3) return;
    const y0 = SG.y0, y1 = y0 + SG.hgt, xf = xc - sg * SG.th / 2, xk = xc + sg * SG.th / 2, blk = '#14181c', w = 0.022;
    for (const zr of [a + 0.5, b - 0.5]) quad(P(xc - w, y1, zr), P(xc + w, y1, zr), P(xc + w, 5.4, zr), P(xc - w, 5.4, zr), blk);      // hai ty treo mảnh, vuông
    quad(P(xk, y0, a), P(xf, y0, a), P(xf, y1, a), P(xk, y1, a), blk); quad(P(xk, y0, b), P(xf, y0, b), P(xf, y1, b), P(xk, y1, b), blk); quad(P(xf, y0, a), P(xk, y0, a), P(xk, y0, b), P(xf, y0, b), blk); quad(P(xf, y1, a), P(xk, y1, a), P(xk, y1, b), P(xf, y1, b), blk);      // hai đầu, đáy, nóc: bịt kín khe giữa hai mặt
    const zl = sg > 0 ? a : b, zr = sg > 0 ? b : a, TL = P(xf, y1, zl), TR = P(xf, y1, zr), BL = P(xf, y0, zl), BR = P(xf, y0, zr), wpx = Math.hypot(TR[0] - TL[0], TR[1] - TL[1]);
    if (wpx < 2 || wpx > 6000) return; const N = Math.max(4, Math.min(32, Math.round(wpx / 10))), tw = tex.width / N;
    for (let k = 0; k < N; k++) { const u0 = k / N, u1 = (k + 1) / N, lp = (p, r, u) => [p[0] + (r[0] - p[0]) * u, p[1] + (r[1] - p[1]) * u], t0 = lp(TL, TR, u0), t1 = lp(TL, TR, u1), b0 = lp(BL, BR, u0);
      ctx.save(); ctx.transform((t1[0] - t0[0]) / tw, (t1[1] - t0[1]) / tw, (b0[0] - t0[0]) / tex.height, (b0[1] - t0[1]) / tex.height, t0[0], t0[1]); ctx.drawImage(tex, k * tw, 0, tw + 1, tex.height, 0, 0, tw + 1, tex.height); ctx.restore(); }
    if (env.night > 0.3 && typeof ctx.createRadialGradient === 'function') { const c0 = [(TL[0] + BR[0]) / 2, (TL[1] + BR[1]) / 2], r = Math.max(24, wpx * 0.8), gg = ctx.createRadialGradient(c0[0], c0[1], 0, c0[0], c0[1], r); gg.addColorStop(0, 'rgba(255,252,240,' + (0.16 * Math.min(1, env.night)).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(255,252,240,0)'); ctx.fillStyle = gg; ctx.fillRect(c0[0] - r, c0[1] - r, 2 * r, 2 * r); } }
  root.StnRoof = { PIT, colsAt, lineColorOf, FBR, stairX, bridgeZone, cutX, YC, signZ, flags, plan, outerCol, drawRoof, drawSupport, wallSpec, wallTop, closedAt, drawSign, SG };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.StnRoof;
})(typeof window !== 'undefined' ? window : globalThis);
