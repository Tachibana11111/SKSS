// Hướng dẫn từng bước: 3 bài lái (cơ bản + dừng ga, thiết bị, sự cố) chạy trên mô phỏng thật với sự kiện được "tiêm" đúng lúc.
(function (root) {
  const pickTrain = (a, b) => {                                  // chuyến Nozomi chiều xuống có dừng ở cả hai ga
    const L = root.Sim.lineOf('tsk');
    return L.trains.find(t => t.d === 'down' && t.t === 'Nozomi' && t.s.some(e => e[0] === a && !e[3]) && t.s.some(e => e[0] === b && !e[3])) ||
           L.trains.find(t => t.d === 'down' && t.s.some(e => e[0] === a && !e[3]) && t.s.some(e => e[0] === b && !e[3]));
  };
  const dist = (W, T) => { const j = root.Sim.nextTarget(T); return T.M[j].s - T.x; };
  const LESSONS = [
    { id: 'basic', title: _t('Bài 1 · Khởi hành, lái, dừng đúng vạch'), line: 'tsk', from: 15, to: 16, diff: 'easy', weather: 'clear', seed: 11,
      steps: [
        { text: _t('Trưởng tàu sẽ tự đóng cửa sau khoảng 10 giây. Chờ các toa trong bảng TIMS chuyển sang màu xanh.'), hint: 'TIMS', check: (W, T) => T.door === 'closed' },
        { text: _t('Các toa đã xanh. Cần phanh đang ở B7: nhấn S nhiều lần để hạ về N, rồi nhấn ↓ để kéo cần ga. Tàu sẽ khởi hành.'), hint: 'S, ↓', check: (W, T) => T.phase === 'run' },
        { text: _t('Nhấn ↓ thêm cho tới nấc P10 trở lên. Vòng xanh trên đồng hồ là tốc độ ATC cho phép: đừng vượt.'), hint: '↓', check: (W, T) => T.pw >= 10 },
        { text: _t('Chờ tốc độ vượt 120 km/h (tàu nặng ~700 tấn nên tăng tốc khá chậm).'), hint: _t('đồng hồ'), check: (W, T) => T.v * 3.6 >= 120 },
        { text: _t('Nhấn ↑ nhiều lần để đưa cần ga về N: tàu chạy đà (không kéo, không phanh).'), hint: '↑', check: (W, T) => T.pw === 0 && T.bk === 0 },
        { text: _t('Phanh nhẹ: nhấn W hai lần (B2), rồi nhấn S hai lần để nhả. Phải nhả phanh về N thì mới kéo được lại.'), hint: 'W S', init: st => { st.hit = false; }, check: (W, T, st) => { if (T.bk >= 2) st.hit = true; return st.hit && T.bk === 0; } },
        { text: _t('Kéo lại cho tốc độ gần 200 km/h (↓), rồi nhấn C để bật chạy tốc độ không đổi (tàu tự giữ tốc độ).'), hint: '↓, C', check: (W, T) => T.cs },
        { text: _t('Tắt chế độ đó bằng cách đạp phanh nhẹ: nhấn W (B1), rồi nhả S.'), hint: 'W S', init: st => { st.hit = false; }, check: (W, T, st) => { if (T.bk >= 1) st.hit = true; return !T.cs && st.hit && T.bk === 0; } },
        { text: _t('Sắp tới Shin-Osaka. Nhìn dòng "Gợi ý" và thanh khoảng cách: về N (↑) rồi bắt đầu phanh dần bằng W (B3–B5) khi tới điểm gợi ý.'), hint: 'W', check: (W, T) => T.phase === 'run' && dist(W, T) < 1500 },
        { text: _t('Dừng đúng vị trí, mục tiêu ±2 m (xem số mét còn lại ở bảng giữa phía trên). Ở cuối chỉ dùng nấc thấp (B1–B2). Nếu lệch nhiều, nhấn R để thử lại.'), hint: 'W S', check: (W, T) => T.results.length >= 1 && Math.abs(T.results[T.results.length - 1].err) <= 5, note: (W, T) => T.results.length ? (Math.abs(T.results[T.results.length - 1].err) <= 2 ? _t('Rất tốt!') : _t('Hơi lệch, nhấn R để thử lại cho ±2 m.')) : '' }
      ] },
    { id: 'gear', title: _t('Bài 2 · Thiết bị: mưa, nhắc lệnh, cảnh báo đường'), line: 'tsk', from: 12, to: 16, diff: 'normal', weather: 'clear', seed: 12,
      steps: [
        { text: _t('Chờ trưởng tàu đóng cửa, hạ phanh về N (S) rồi khởi hành (↓). Chạy tới khoảng 200 km/h.'), hint: 'S, ↓', check: (W, T) => T.v * 3.6 >= 200 },
        { text: _t('Điều độ báo MƯA. Khi nghe tin, nhấn Y để nhắc lại lệnh (nếu không sẽ bị trừ điểm).'), hint: 'Y', onEnter: (W, T) => root.Sim.inject(W, 'rain', { ahead: 9000 }), check: (W, T) => (W.ackCount || 0) >= 1 },
        { text: _t('Bật gạt mưa (V) trước khi vào vùng mưa.'), hint: 'V', check: (W, T) => T.wiper },
        { text: _t('Vào vùng mưa: ATC giảm xuống 70 km/h, hãy giảm tốc kịp (phanh W, rồi đưa cần ga về N bằng ↑). Chạy qua vùng mưa.'), hint: 'W ↑', init: st => { st.in = false; }, check: (W, T, st) => { if (W.rainHere) st.in = true; return st.in && !W.rainHere; } },
        { text: _t('Ra khỏi vùng mưa: tắt gạt mưa (V), kéo lại tốc độ.'), hint: 'V', check: (W, T) => !T.wiper && !W.rainHere },
        { text: _t('Điều độ báo NHÂN VIÊN LÀM VIỆC cạnh đường: giữ tốc độ ≤ 230 km/h khi qua khu đó (xem thanh cam trên bản đồ). Tàu tự bấm còi báo hiệu.'), hint: '', onEnter: (W, T) => root.Sim.inject(W, 'workers', { ahead: 6000 }), check: (W, T) => W.workers.length && W.workers[0].checked && W.workers[0].hornOK, fail: (W, T) => W.workers.length && W.workers[0].checked && !W.workers[0].hornOK },
        { text: _t('Điều độ GIỮ tàu thêm ở ga tới. Nhấn Y xác nhận, dừng đúng vạch và chờ tới khi được thả.'), hint: 'Y', onEnter: (W, T) => root.Sim.inject(W, 'hold', { sec: 90 }), check: (W, T) => (W.ackCount || 0) >= 2 },
        { text: _t('Chạy tiếp, dừng ở các ga, hoàn thành chuyến.'), hint: '', check: (W, T) => T.finished }
      ] },
    { id: 'crisis', title: _t('Bài 3 · Sự cố: động đất, quyết định, cháy'), line: 'tsk', from: 12, to: 16, diff: 'normal', weather: 'clear', seed: 13,
      steps: [
        { text: _t('Chờ trưởng tàu đóng cửa, hạ phanh về N (S), khởi hành (↓), chạy tới khoảng 200 km/h.'), hint: 'S, ↓', check: (W, T) => T.v * 3.6 >= 200 },
        { text: _t('Điều độ đề nghị CHO TÀU NHANH VƯỢT: Y (chấp nhận, giữ tàu thêm) hay N (từ chối). Tự chọn.'), hint: 'Y / N', onEnter: (W, T) => root.Sim.inject(W, 'overtake'), check: (W, T) => !W.decision && (W.decisions || 0) >= 1 },
        { text: _t('ĐỘNG ĐẤT! Điện bị cắt: cần ga tự về N, cần phanh tự lên EB và tàu phanh khẩn cấp. Chờ tàu dừng hẳn (trưởng tàu trấn an hành khách).'), hint: '', onEnter: (W, T) => root.Sim.inject(W, 'eqk', { sec: 240 }), check: (W, T) => W.eqkActive && T.v < 0.3 },
        { text: _t('Chờ kiểm tra xong (nhấn 3 để tua ×16). Sau đó hạ phanh về N (S), kéo ga lại: tàu được chạy với tốc độ ≤ 70 km/h trong 12 km.'), hint: '3', check: (W, T) => !W.eqkActive && !T.cut },
        { text: _t('Báo CHÁY ở toa 6: ngoài hầm thì dừng ở ga gần nhất (không phanh gấp giữa đường). Nhấn Y báo điều độ, rồi tiếp tục.'), hint: 'Y', onEnter: (W, T) => root.Sim.inject(W, 'fire'), check: (W, T) => (W.ackCount || 0) >= 1 },
        { text: _t('Dừng ở ga, chờ khi điều độ thả tàu, rồi hoàn thành chuyến.'), hint: '', check: (W, T) => T.finished }
      ] },
    { id: 'power', title: _t('Bài 4 · Cần ATC 4 nấc, tàu đứng phía trước'), line: 'tsk', from: 12, to: 16, diff: 'normal', weather: 'clear', seed: 14, lead: true,
      steps: [
        { text: _t('Chờ trưởng tàu đóng cửa, hạ phanh về N (S), khởi hành (↓), chạy tới khoảng 150 km/h.'), hint: 'S, ↓', check: (W, T) => T.v * 3.6 >= 150 },
        { text: _t('Cần ATC có 4 nấc, tít bên phải là BẬT (ATC tự phanh khi vượt). Nhấn A hai lần để hạ xuống CHẠY CHẬM: trần tốc độ 30 km/h, hãy giảm tốc cho kịp.'), hint: 'A A', check: (W, T) => T.atcMode === 1 },
        { text: _t('Nhấn D hai lần để đưa cần ATC về BẬT. (Nấc CHỈ BÁO chỉ kêu chuông, không tự phanh; nấc CẮT ngoài cùng bên trái chỉ dùng khi có lệnh điều độ.)'), hint: 'D D', check: (W, T) => T.atcMode === 3 },
        { text: _t('Phía trước có tàu ĐỨNG trên đường chính. Điện đàm sẽ báo khoảng cách. Giảm tốc và dừng lại phía sau nó, cách ít nhất vài trăm mét. Va chạm là kết thúc chuyến (điểm 0).'), hint: 'W', onEnter: (W, T) => { if (W.lead) { W.lead.x = T.x + 3500; W.lead.v = 0; W.leadHoldUntil = 1e9; W.lead.cut = true; } }, check: (W, T) => !W.lead || (T.v < 0.5 && W.lead.x - W.lead.veh.len - T.x > 50), fail: (W, T) => T.collision },
      ] },
  ];
  const S = { lesson: -1, step: 0, st: {}, enteredAt: 0, passedAt: -1, done: {}, banner: '' };
  function cfg(i) {
    const L = LESSONS[i], rec = pickTrain(L.from, L.to); if (!rec) return null;
    S.lesson = i; S.step = 0; S.st = {}; S.passedAt = -1; S.banner = '';
    return { lineId: L.line, rec, from: L.from, to: L.to, diff: L.diff, weather: L.weather, seed: L.seed, events: false, lead: !!L.lead, title: L.title };
  }
  function active() { return S.lesson >= 0 && S.lesson < LESSONS.length; }
  function enter(W, T) { const st = LESSONS[S.lesson].steps[S.step]; S.st = {}; if (st.init) st.init(S.st); if (st.onEnter) st.onEnter(W, T); S.enteredAt = W.t; S.entered = true; }
  function update(W, T, now) {
    if (!active()) return;
    const L = LESSONS[S.lesson]; if (S.step >= L.steps.length) return;
    if (!S.entered) enter(W, T);
    const st = L.steps[S.step];
    if (S.passedAt >= 0) { if (now - S.passedAt > 900) { S.passedAt = -1; S.step++; S.entered = false; if (S.step >= L.steps.length) { S.done[L.id] = true; S.banner = _t('Hoàn thành ') + L.title + '!'; const all = LESSONS.every(l => S.done[l.id]); if (root.Store) root.Store.get().tutorial = Object.assign(root.Store.get().tutorial || {}, S.done), root.Store.save(); S.allDone = all; } } return; }
    if (st.fail && st.fail(W, T, S.st)) { S.banner = _t('Chưa đúng: K bỏ qua, R làm lại bài'); }
    if (st.check(W, T, S.st)) { S.passedAt = now; S.banner = ''; }
  }
  function skip(W, T) { if (!active()) return; const L = LESSONS[S.lesson]; if (S.step < L.steps.length) { S.step++; S.entered = false; S.passedAt = -1; S.banner = ''; if (S.step >= L.steps.length) S.done[L.id] = true; } }
  // ngắt dòng theo bề rộng: chữ La-tinh theo từ, chữ Nhật/Hán theo từng ký tự (không có dấu cách); từ dài quá bề rộng thì cắt theo ký tự.
  // Cấm tắc (kinsoku): dấu câu / ngoặc đóng không đứng đầu dòng (kéo chữ liền trước xuống theo), ngoặc mở không đứng cuối dòng.
  function wrapLines(ctx, text, maxW) {
    const toks = String(text).match(/[\u3000-\u9FFF\uFF00-\uFFEF]|[^\s\u3000-\u9FFF\uFF00-\uFFEF]+|\s+/g) || [], out = []; let line = '';
    const fit = t => ctx.measureText(t).width <= maxW;
    for (const tk of toks) {
      if (/^\s+$/.test(tk)) { if (line) line += ' '; continue; }
      if (fit(line + tk)) { line += tk; continue; }
      let carry = '';      // phần cuối dòng hiện tại phải xuống cùng chữ mới
      { const last = /(?:[\u3000-\u9FFF\uFF00-\uFFEF]|[^\s\u3000-\u9FFF\uFF00-\uFFEF]+)\s*$/, take = () => { const m = last.exec(line); if (!m || !line.slice(0, m.index).trim()) return false; carry = m[0] + carry; line = line.slice(0, m.index); return true; };
        if (/^[、。，．・：；！？）」』】〕％ー:;!?)%]/.test(tk)) take(); while (/[（「『【〔(]\s*$/.test(line) && take()); }
      if (line.trim()) { out.push(line.trimEnd()); line = ''; }
      if (fit(carry + tk)) { line = carry + tk; continue; }
      if (carry) line = carry;
      for (const ch of tk) { if (fit(line + ch)) line += ch; else { out.push(line); line = ch; } }
    }
    if (line.trim()) out.push(line.trimEnd()); return out;
  }
  // ô hướng dẫn (viền vàng): đặt dưới bản đồ nhìn từ trên; ph = chiều cao ô; chữ thân bài tự chọn cỡ lớn nhất vừa ô, dòng dài thì xuống dòng (cả ba ngôn ngữ)
  function draw(ctx, px, py, pw, W, T, ph) {
    if (!active()) return; const L = LESSONS[S.lesson], n = L.steps.length, done = S.step >= n, h = ph || 112, pad = 14, mw = pw - 2 * pad;
    ctx.save(); ctx.fillStyle = 'rgba(14,22,34,.92)'; ctx.strokeStyle = '#ffc247'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(px, py, pw, h, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffc247'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'left'; const cnt = done ? _t('XONG') : _t('bước ') + (S.step + 1) + '/' + n, cw = ctx.measureText(cnt).width;
    let title = L.title; while (title.length > 3 && ctx.measureText(title).width > mw - cw - 12) title = title.slice(0, -2); if (title !== L.title) title += '…';
    ctx.fillText(title, px + pad, py + 26); ctx.textAlign = 'right'; ctx.fillText(cnt, px + pw - pad, py + 26); ctx.textAlign = 'left';
    const text = done ? (S.banner || _t('Bài đã xong. Bấm P rồi chọn Về menu chính → Học lái để chọn bài khác, hoặc nhấn R để làm lại.')) : L.steps[S.step].text;
    const nt = !done && L.steps[S.step].note && L.steps[S.step].note(W, T), hint = !done && L.steps[S.step].hint ? _t('Phím: ') + L.steps[S.step].hint + _t(' · K = bỏ qua bước') : '';
    ctx.font = '13px system-ui'; const hintL = hint ? wrapLines(ctx, hint, mw) : [];
    const statusTxt = S.passedAt >= 0 ? _t('✓ Đúng rồi!') : (S.banner && !done ? S.banner : (nt || '')), statusFont = S.passedAt >= 0 ? 'bold 17px system-ui' : '14px system-ui';
    ctx.font = statusFont; const statusL = statusTxt ? wrapLines(ctx, statusTxt, mw) : [];
    const footH = hintL.length * 17 + statusL.length * 20 + (hintL.length || statusL.length ? 10 : 0), top = py + 40, bodyH = h - 40 - footH - 8;
    let fs = 20, lines = []; for (; fs >= 13; fs--) { ctx.font = fs + 'px system-ui'; lines = wrapLines(ctx, text, mw); if (lines.length * Math.round(fs * 1.3) <= bodyH) break; }
    ctx.fillStyle = '#e8eef5'; ctx.font = fs + 'px system-ui'; const lh = Math.round(fs * 1.3); lines.forEach((l, i) => ctx.fillText(l, px + pad, top + fs + i * lh));
    let y = py + h - 8 - hintL.length * 17 - statusL.length * 20 + 14;      // dòng trạng thái (đúng rồi / chưa đúng / ghi chú) rồi tới dòng phím
    ctx.font = statusFont; ctx.fillStyle = S.passedAt >= 0 ? '#4cd68a' : (S.banner && !done ? '#ff9a7a' : '#4cd68a'); for (const l of statusL) { ctx.fillText(l, px + pad, y); y += 20; }
    ctx.font = '13px system-ui'; ctx.fillStyle = '#8fa3b8'; y += 3; for (const l of hintL) { ctx.fillText(l, px + pad, y); y += 17; }
    ctx.restore();
  }
  root.Tutorial = { LESSONS, S, cfg, update, draw, skip, active, wrapLines };
})(typeof window !== 'undefined' ? window : globalThis);
