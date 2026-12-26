// Lời phát thanh trên tàu (PA) — bản cập nhật theo bộ câu lọc từ denden-lab (docs/data/pa_denden/pa_de_xuat_4_doan.md).
// Thuần chữ: nhận ngữ cảnh (ctx) và trả về mảng bước {pa:{ja,vi}} | {gap:ms} cho GameAudio.chain; không đụng tới giọng đọc, melody hay thời gian.
// Nhãn: [N] câu có nguồn (denden-lab, chỉ dùng cá nhân) · [I] câu soạn thêm / suy ra (xem docs/15) · [K] bảng toa tự do theo mác tàu do người dùng cung cấp.
(function (root) {
  'use strict';
  const FW = n => String(n).replace(/\d/g, d => String.fromCharCode(0xFF10 + +d));      // số toàn chiều rộng (GameAudio.yomi đổi sang kana trước khi đọc)
  const SEN = 350;      // ngắt giữa hai câu trong cùng một đoạn PA (ms); khoảng ngắt mặc định giữa hai đoạn là 1000

  // ---- toa tự do theo mác tàu [K]: số toa → danh sách toa tự do; không có trong bảng = không đọc câu này ----
  const FREE = {
    Nozomi: { 16: [1, 2] }, Hikari: { 16: [1, 2], 8: [1, 2, 3] }, Mizuho: { 8: [1, 2, 3] }, Kodama: { 16: [1, 2], 8: [1, 2, 3] }, Sakura: { 8: [1, 2, 3] }, Tsubame: { 8: [1, 2, 3] },
    Kamome: { 6: [4, 5, 6] },
    Hayabusa: { 10: [] }, Hayate: { 10: [] }, Yamabiko: { 10: [1, 2, 3, 4, 5] }, Nasuno: { 10: [1, 2, 3, 4, 5, 6, 7, 8] },
    Komachi: { 7: [] }, Tsubasa: { 7: [] },
    Toki: { 12: [1, 2, 3, 4, 5] }, Tanigawa: { 12: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    Kagayaki: { 12: [] }, Hakutaka: { 12: [1, 2, 3, 4] }, Asama: { 12: [1, 2, 3, 4, 5] }
  };
  function freeCars(type, cars) { const m = FREE[type]; if (!m) return null; if (m[cars]) return m[cars]; const ks = Object.keys(m); return ks.length === 1 ? m[ks[0]] : null; }
  // câu toa tự do (lõi, không kèm tên tàu): ≤ 3 toa liệt kê từng toa, ≥ 4 toa "từ … đến …" [I]
  function freeCore(list) {
    if (!list) return null;
    if (!list.length) return { ja: '全車指定席で、自由席はございません。', vi: _t('Tất cả toa đều ghế chỉ định, không có toa tự do.') };
    if (list.length <= 3) return { ja: '自由席は、' + list.map(n => FW(n) + '号車').join('、') + 'です。', vi: _t('Toa tự do (không đặt chỗ): {0}.', list.join(', ')) };
    return { ja: '自由席は、' + FW(list[0]) + '号車から' + FW(list[list.length - 1]) + '号車です。', vi: _t('Toa tự do (không đặt chỗ): từ toa {0} đến toa {1}.', list[0], list[list.length - 1]) };
  }

  // ---- ngữ cảnh ----
  // nameJ: tên ga đọc; ctx.M: các ga của chuyến; ctx.k: ga hiện tại (đang đỗ / vừa rời); ctx.coupled: null | { down, toh: {typeJ, n, cars, destJ, destVi, next?: {jp, vi, fin}}, mini: {...}, splitI, partnerIsToh } ; ctx.split: ga ghép/tách sắp tới (chỉ số M) hoặc -1
  const nameJ = (ctx, k) => ctx.M[k].jp || ctx.M[k].name, nameV = (ctx, k) => ctx.M[k].rom || ctx.M[k].name;
  const isStop = m => m && m.stop && !m.sig;
  function stopsAfter(ctx, from) { const out = []; for (let k = from + 1; k < ctx.last; k++) if (isStop(ctx.M[k])) out.push(k); return out; }      // các ga dừng GIỮA đường (không gồm ga cuối)
  function nextStopIdx(ctx, from) { for (let k = from + 1; k <= ctx.last; k++) if (isStop(ctx.M[k]) || k === ctx.last) return k; return -1; }

  // ---- các câu thành phần ----
  const greet = ctx => ({ pa: { ja: '本日も' + ctx.corpHere.ja + 'をご利用くださいまして、ありがとうございます。', vi: _t('Cảm ơn quý khách đã sử dụng {0}.', ctx.corpHere.name) } });      // công ty theo đoạn tàu đang chạy: ga xuất phát (A1) hoặc ga vừa rời (PA3)
  function trainId(ctx) {
    const c = ctx.coupled, ty = ctx.typeJ, n = ctx.no, dj = nameJ(ctx, ctx.last), dv = nameV(ctx, ctx.last);
    if (c && c.down) return { pa: { ja: 'この電車は' + c.toh.svcJ + '、' + c.toh.typeJ + c.toh.n + '号、' + c.toh.destJ + 'ゆきと' + c.mini.svcJ + '、' + c.mini.typeJ + c.mini.n + '号、' + c.mini.destJ + 'ゆきです。', vi: _t('Đây là {0}, {1} số {2} đi {3} ghép với {4}, {5} số {6} đi {7}.', c.toh.svcName, c.toh.name, c.toh.n, c.toh.destVi, c.mini.svcName, c.mini.name, c.mini.n, c.mini.destVi) } };
    if (c) return { pa: { ja: 'この電車は' + c.toh.svcJ + '、' + c.toh.typeJ + c.toh.n + '号と' + c.mini.typeJ + c.mini.n + '号、' + dj + 'ゆきです。', vi: _t('Đây là {0}, {1} số {2} và {3} số {4}, đi {5}.', c.toh.svcName, c.toh.name, c.toh.n, c.mini.name, c.mini.n, dv) } };
    return { pa: { ja: 'この電車は' + ctx.svc.pa + '新幹線、' + ty + n + '号、' + dj + 'ゆきです。', vi: _t('Đây là {0}, {1} số {2} đi {3}.', ctx.svc.name, ctx.typeName, n, dv) } };
  }
  function stopsLine(ctx, from) {
    const ks = stopsAfter(ctx, from); if (!ks.length) return null;
    return { pa: { ja: '途中の停車駅は、' + ks.map(k => nameJ(ctx, k)).join('、') + 'です。', vi: _t('Các ga dừng dọc đường: {0}.', ks.map(k => nameV(ctx, k)).join(', ')) } };
  }
  function freeLines(ctx) {
    const c = ctx.coupled;
    if (c) {
      const a = freeCore(freeCars(c.toh.type, c.toh.cars)), b = freeCore(freeCars(c.mini.type, c.mini.cars));
      if (a && b) { if (a.ja === b.ja) return [{ pa: a }]; return [{ pa: { ja: c.toh.typeJ + c.toh.n + '号は、' + a.ja, vi: c.toh.name + ' ' + c.toh.n + ': ' + a.vi } }, { pa: { ja: c.mini.typeJ + c.mini.n + '号は、' + b.ja, vi: c.mini.name + ' ' + c.mini.n + ': ' + b.vi } }]; }
      const one = a || b; return one ? [{ pa: one }] : [];
    }
    const f = freeCore(freeCars(ctx.type, ctx.cars)); return f ? [{ pa: f }] : [];
  }
  function formation(ctx) {      // chỉ khi đang ghép, chiều xuống
    const c = ctx.coupled; if (!c || !c.down) return null;
    const a = c.toh.cars, b = c.mini.cars;
    return { pa: { ja: 'この電車は、' + FW(1) + '号車から' + FW(a) + '号車が、' + c.toh.typeJ + c.toh.n + '号、' + c.toh.destJ + 'ゆき、' + FW(a + 1) + '号車から' + FW(a + b) + '号車までが、' + c.mini.typeJ + c.mini.n + '号、' + c.mini.destJ + 'ゆきです。', vi: _t('Toa {0}–{1}: {2} số {3} đi {4}; toa {5}–{6}: {7} số {8} đi {9}.', 1, a, c.toh.name, c.toh.n, c.toh.destVi, a + 1, a + b, c.mini.name, c.mini.n, c.mini.destVi) } };
  }
  function formationBefore(ctx) {      // trước khi tới ga: số toa từng tàu (2 câu)
    const c = ctx.coupled; if (!c || !c.down) return [];
    const a = c.toh.cars, b = c.mini.cars;
    return [{ pa: { ja: c.toh.typeJ + c.toh.n + '号、' + c.toh.destJ + 'ゆきは、' + FW(1) + '号車から' + FW(a) + '号車です。', vi: _t('{0} số {1} đi {2}: toa {3}–{4}.', c.toh.name, c.toh.n, c.toh.destVi, 1, a) } },
      { pa: { ja: c.mini.typeJ + c.mini.n + '号、' + c.mini.destJ + 'ゆきは、' + FW(a + 1) + '号車から' + FW(a + b) + '号車です。', vi: _t('{0} số {1} đi {2}: toa {3}–{4}.', c.mini.name, c.mini.n, c.mini.destVi, a + 1, a + b) } }];
  }
  // lời nhắc trong tàu (nhóm "hướng dẫn trong tàu"): giống nhau ở mọi tuyến [N]
  const GUIDE = [
    '続いて、車内のご案内をいたします。',
    'この電車は、全席禁煙となっております。',
    '携帯電話をご使用の際は、周りのお客様のご迷惑となりませんよう、デッキをご利用ください。',
    'お客様にお願いいたします。',
    '駅および車内への危険物の持ち込みは、禁止されております。',
    '不審なものや行為にお気づきの場合は、乗務員または駅係員までお知らせください。',
    'また客室の自動ドア付近に、SOSボタンを設置しております。',
    '緊急事態にはSOSボタンを押して、乗務員にお知らせください。'
  ];
  const guide = () => [_t('Tiếp theo là hướng dẫn trong tàu.'), _t('Toàn bộ chỗ ngồi trên tàu cấm hút thuốc.'), _t('Muốn dùng điện thoại thì ra khu vực cửa (deck), đừng làm phiền người xung quanh.'), _t('Có vài điều xin quý khách lưu ý.'), _t('Cấm mang vật nguy hiểm vào ga và lên tàu.'), _t('Thấy vật hay hành vi đáng ngờ thì báo nhân viên tàu hoặc nhân viên ga.'), _t('Gần cửa tự động của toa có nút SOS.'), _t('Khi khẩn cấp hãy bấm nút SOS để báo nhân viên.')].map((vi, i) => ({ pa: { ja: GUIDE[i], vi } }));
  const join = (arr) => { const out = []; arr.filter(Boolean).forEach((s, i) => { if (i) out.push({ gap: SEN }); out.push(s); }); return out; };

  // ---- PA 1 (sau khi rời ga đầu) và PA 3 (sau khi rời ga giữa đường): giống nhau, danh sách ga dừng ngắn dần ----
  // from: chỉ số ga vừa rời (PA 1: ga đầu = 0). Trả về null nếu không có gì để phát (PA 3 ở ga ngay trước ga cuối).
  function fullGuide(ctx, from) {
    if (from > 0 && !stopsAfter(ctx, from).length) return null;      // ga ngay trước ga cuối: không phát PA 3
    return join([greet(ctx), trainId(ctx), stopsLine(ctx, from)].concat(freeLines(ctx), [formation(ctx)], guide()));
  }
  const pa1 = ctx => fullGuide(ctx, 0), pa3 = ctx => fullGuide(ctx, ctx.k);

  // ---- PA 2 (sắp tới ga) và PA 4 (sắp tới ga cuối): j = ga sắp tới ----
  function approach(ctx, j) {
    const fin = j === ctx.last, gj = nameJ(ctx, j), gv = nameV(ctx, j), st = [];
    st.push({ pa: { ja: fin ? 'まもなく終点、' + gj + 'です。' : 'まもなく' + gj + 'です。', vi: fin ? _t('Sắp tới ga cuối {0}.', gv) : _t('Sắp tới ga {0}.', gv) } });
    const tr = (ctx.transfers || {})[ctx.M[j].jp] || [], rail = tr.filter(x => x !== '路線バス');
    if (rail.length) st.push({ pa: { ja: rail.join('、') + 'はお乗り換えです。', vi: _t('Quý khách có thể đổi tàu tại {0}: {1}.', gv, rail.map(ctx.railName).join(', ')) } });
    else if (tr.length) st.push({ pa: { ja: '路線バスはお乗り換えです。', vi: _t('Tại ga {0} có xe buýt kết nối.', gv) } });
    const sd = ctx.doorSide && ctx.doorSide(j); if (sd) st.push({ pa: { ja: 'お出口は、' + sd.ja + 'です。', vi: _t('Cửa mở bên {0}.', sd.vi) } });
    if (ctx.lineId === 'aki' && ctx.M[j].jp === '大曲') st.push({ pa: { ja: '大曲から、電車の進行方向が変わります。', vi: _t('Từ ga Omagari, tàu đổi hướng chạy.') } });      // [N] (Komachi), dùng cho cả hai hướng [I]
    st.push({ pa: { ja: 'お降りのお客様は、お忘れ物のないようお支度ください。', vi: _t('Khách xuống tàu hãy chuẩn bị, đừng để quên đồ.') } });
    const c = ctx.coupled, splitHere = c && c.down && ctx.splitI !== undefined && ctx.M[j].i === ctx.splitI;
    if (fin) st.push({ pa: { ja: '本日も' + ctx.corp.ja + 'をご利用くださいまして、ありがとうございました。', vi: _t('Cảm ơn quý khách đã sử dụng {0}.', ctx.corp.name) } });
    else if (splitHere && c.toh.next && c.mini.next) {      // ga tách đoàn: câu ga kế riêng từng tàu THAY câu ga kế thường
      const one = (x, first) => { const t = first ? gj + 'を出ますと、' : ''; return x.next.fin ? { ja: t + x.typeJ + x.n + '号は終点、' + x.next.jp + 'です。', vi: _t('{0} số {1} đến ga cuối {2}.', x.name, x.n, x.next.vi) } : { ja: t + x.typeJ + x.n + '号は' + x.next.jp + 'に停まります。', vi: _t('{0} số {1} dừng ở {2}.', x.name, x.n, x.next.vi) }; };
      st.push({ pa: one(c.toh, true) }, { pa: one(c.mini, false) });
    } else {
      const nj = nextStopIdx(ctx, j);
      if (nj >= 0) st.push({ pa: nj === ctx.last ? { ja: gj + 'を出ますと、次は終点、' + nameJ(ctx, nj) + 'です。', vi: _t('Sau khi rời {0}, ga kế là ga cuối {1}.', gv, nameV(ctx, nj)) } : { ja: gj + 'を出ますと、次は' + nameJ(ctx, nj) + 'に停まります。', vi: _t('Sau khi rời {0}, ga dừng kế tiếp là {1}.', gv, nameV(ctx, nj)) } });
    }
    if (!fin && c && c.down) { st.push(...formationBefore(ctx)); }
    if (!fin && splitHere) st.push({ pa: { ja: gj + 'で切り離しとなりますので、お間違えのないようご乗車ください。', vi: _t('Tàu sẽ tách đoàn ở {0}, xin đừng lên nhầm toa.', gv) } });
    if (!fin && ctx.joinHere && ctx.joinHere(j)) { const p = ctx.joinHere(j); st.push({ pa: { ja: gj + 'で' + p.typeJ + p.n + '号と連結をいたします。', vi: _t('Tàu sẽ ghép đoàn với {0} số {1} ở {2}.', p.name, p.n, gv) } }); }
    return join(st);
  }
  root.PAText = { FREE, freeCars, freeCore, freeLines, FW, pa1, pa3, approach, fullGuide, stopsAfter, nextStopIdx, trainId, greet, GUIDE_JA: GUIDE };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PAText;
})(typeof window !== 'undefined' ? window : globalThis);
