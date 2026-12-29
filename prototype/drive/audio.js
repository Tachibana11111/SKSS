// Âm thanh v2: tổng hợp bằng WebAudio + phát thanh bằng giọng nói của trình duyệt (SpeechSynthesis). Không dùng file âm thanh.
// Mọi âm đều là mô phỏng gần đúng [I], không phải ghi âm tàu thật (còi: không có bản ghi miễn phí đã kiểm chứng, xem docs/10). Lời phát thanh là mẫu tự soạn [I].
(function (root) {
  const JPN = ['東京', '品川', '新横浜', '小田原', '熱海', '三島', '新富士', '静岡', '掛川', '浜松', '豊橋', '三河安城', '名古屋', '岐阜羽島', '米原', '京都', '新大阪'];
  // tên tuyến đổi tàu: tiếng Anh theo TRANSFERS_EN; giao diện tiếng Việt dùng "Tuyến X" cho các tuyến tên '... Line'
  const railName = n => { const en = (root.TRANSFERS_EN || {})[n] || n; if (!root.I18N || root.I18N.lang !== 'vi') return en; return en === 'Subway' ? 'Tàu điện ngầm' : en.replace(/^(.*) Line$/, 'Tuyến $1'); };
  const VI = { Tokyo: 'Tokyo', Shinagawa: 'Shinagawa' };
  const TYPEJ = { Nozomi: 'のぞみ', Hikari: 'ひかり', Kodama: 'こだま', Mizuho: 'みずほ', Sakura: 'さくら', Tsubame: 'つばめ', Kamome: 'かもめ', Hayabusa: 'はやぶさ', Hayate: 'はやて', Yamabiko: 'やまびこ', Nasuno: 'なすの', Komachi: 'こまち', Tsubasa: 'つばさ', Toki: 'とき', Tanigawa: 'たにがわ', Asama: 'あさま', Hakutaka: 'はくたか', Kagayaki: 'かがやき', Tsurugi: 'つるぎ', 'Doctor Yellow': 'ドクターイエロー', 'East i': 'イーストアイ' };
  function GameAudio() {
    this.ctx = null; this.cabin = false; this.enabled = true; this.vol = 0.6; this.ready = false;
    this.prev = {}; this.msgCount = 0; this.lastConfirmBeep = 0; this.lastResults = 0; this.jobs = []; this.ann = {}; this.next = {};
  }
  // trình duyệt di động chỉ cho SpeechSynthesis nói sau một cử chỉ của người dùng: "mồi" bằng một câu im lặng ở lần chạm/bấm đầu tiên; danh sách giọng nạp muộn nên lắng nghe voiceschanged
  GameAudio.prototype.primeSpeech = function () {
    const ss = root.speechSynthesis; if (!ss || this.primed) return; this.primed = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; ss.speak(u); ss.onvoiceschanged = () => { }; ss.getVoices(); } catch (e) { }
  };
  GameAudio.prototype.unlock = function () {
    this.primeSpeech();
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.enabled ? this.vol : 0; this.master.connect(c.destination);
    this.loadMelody();
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = buf;
    const noise = () => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 1.5); return s; };
    const flt = (type, freq, q) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q; return f; };
    const mk = (n, filter, gain0) => { const g = c.createGain(); g.gain.value = gain0 || 0; n.connect(filter); filter.connect(g); g.connect(this.master); return { g, f: filter }; };
    this.rumble = mk(noise(), flt('lowpass', 200), 0);
    this.wind = mk(noise(), flt('bandpass', 1200, 0.7), 0);
    this.rain = mk(noise(), flt('highpass', 3500), 0);
    this.howl = mk(noise(), flt('bandpass', 550, 4), 0);
    this.squeal = mk(noise(), flt('bandpass', 3200, 12), 0);
    this.hiss = mk(noise(), flt('highpass', 4500), 0);
    this.quake = mk(noise(), flt('lowpass', 70), 0);
    // motor kéo
    this.motorO = c.createOscillator(); this.motorO.type = 'sawtooth'; this.motorO.frequency.value = 120;
    this.motorO2 = c.createOscillator(); this.motorO2.type = 'square'; this.motorO2.frequency.value = 240;
    const mf = flt('lowpass', 1800, 1), mg = c.createGain(); mg.gain.value = 0;
    this.motorO.connect(mf); this.motorO2.connect(mf); mf.connect(mg); mg.connect(this.master); this.motor = { g: mg, f: mf };
    this.motorO.start(); this.motorO2.start();
    // quạt gió/điều hoà: tiếng ù thấp liên tục
    // tiếng ù cabin máy bay thương mại (bật bằng phím J): chỉ nhiễu trầm đã lọc mạnh (một đường tiếng liên tục, không có âm ù trầm riêng); khi bật thì tiếng chạy/gió thô giảm bớt [I]
    this.cab = mk(noise(), flt('lowpass', 380, 0.6), 0);
    this.hvacO = c.createOscillator(); this.hvacO.type = 'sine'; this.hvacO.frequency.value = 118; const hg = c.createGain(); hg.gain.value = 0; this.hvacO.connect(hg); hg.connect(this.master); this.hvac = { g: hg }; this.hvacO.start();
    // bản ghi thật: Odawara (Internet Archive, public domain): nền ga 10–118 s; tàu qua/rời ga ở các đoạn CLIPS
    try { const mk2 = () => { const e = new Audio('assets/audio/odawara_leaving.mp3'); e.preload = 'metadata'; e.volume = 0; return e; }; this.amb = mk2(); this.clipEl = mk2(); this.ambOn = false; this.clipT = 0; } catch (e) { this.amb = null; }
    try { root.fetch('assets/audio/shinkansen_horn.mp3').then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(buf => { this.hornBuf = buf; }).catch(() => { this.hornBuf = null; }); } catch (e) { this.hornBuf = null; }      // còi: bản ghi do người dùng tải (chỉ dùng cá nhân); chưa tải xong/lỗi thì dùng bản tổng hợp bên dưới
    try { root.fetch('assets/audio/crossing_bell.mp3').then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(buf => { this.bellBuf = buf; }).catch(() => { this.bellBuf = null; }); } catch (e) { this.bellBuf = null; }      // chuông đường ngang: bản ghi do người dùng tải (chỉ dùng cá nhân); chưa tải xong/lỗi thì dùng tiếng tổng hợp
    this.ready = true;
    this.rt = { comp: 20 + Math.random() * 30, oppose: 90 + Math.random() * 120, thunder: 40 + Math.random() * 50, last: performance.now() };
  };
  // tua tới t giây nếu phần đó đã sẵn sàng (máy chủ không hỗ trợ Range thì phải chờ tải xong)
  function seekTo(e, t) { try { if (e.seekable && e.seekable.length && e.seekable.end(e.seekable.length - 1) >= t) { e.currentTime = t; return true; } } catch (x) { } return false; }
  const CLIPS = [[118.6, 127.8], [176.6, 186.0], [266.6, 275.8], [326.6, 337.4]];
  GameAudio.prototype.playClip = function (gain, i, maxDur) {
    const e = this.clipEl; if (!e || !this.enabled) return; const c = CLIPS[(i != null ? i : Math.floor(Math.random() * CLIPS.length)) % CLIPS.length];
    try { if (!seekTo(e, c[0])) return; e.volume = Math.max(0, Math.min(1, this.vol * (gain || 0.9))); const p = e.play(); if (p && p.catch) p.catch(() => {}); clearTimeout(this.clipT); this.clipT = setTimeout(() => { try { e.pause(); } catch (x) { } }, Math.min(c[1] - c[0], maxDur || 99) * 1000); } catch (x) { }
  };
  // nền ga: lặp đoạn 10–118 s khi tàu đang đỗ ở ga
  GameAudio.prototype.ambience = function (level) {
    const e = this.amb; if (!e) return; const target = this.enabled ? Math.max(0, Math.min(1, this.vol * level)) : 0;
    try {
      if (target > 0.005) { if (!this.ambOn) { if (seekTo(e, 10 + Math.random() * 60)) { const p = e.play(); if (p && p.catch) p.catch(() => {}); this.ambOn = true; } } else if (e.currentTime > 117.5 || e.currentTime < 9.5) seekTo(e, 10); }
      else if (this.ambOn && e.volume < 0.01) { e.pause(); this.ambOn = false; }
      e.volume = e.volume + (target - e.volume) * 0.08;
    } catch (x) { }
  };
  GameAudio.prototype.silence = function () { try { if (this.amb) { this.amb.volume = 0; this.amb.pause(); } if (this.clipEl) this.clipEl.pause(); this.ambOn = false; clearTimeout(this.clipT); } catch (x) { } };
  GameAudio.prototype.setVolume = function (v, on) { this.vol = v; this.enabled = on; if (this.master) this.master.gain.setTargetAtTime(on ? v : 0, this.ctx.currentTime, 0.05); if (!on && root.speechSynthesis) root.speechSynthesis.cancel(); };
  GameAudio.prototype.tone = function (freq, dur, type, gain, delay, freq2) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (freq2) o.frequency.linearRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.2, t + 0.012); g.gain.setValueAtTime(gain || 0.2, t + Math.max(0.013, dur - 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  };
  GameAudio.prototype.burst = function (dur, gain, freq, q, type, delay, sweepTo) {
    if (!this.ready) return; const c = this.ctx, t = c.currentTime + (delay || 0);
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq || 800, t); if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur); f.Q.value = q || 1; const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  };
  // ---- âm thanh cơ khí và sự kiện ----
  // qua ghi / ghi chữ X: chuỗi cú "cạch-cạch" ở khe ray, dồn dập hơn khi nhanh
  GameAudio.prototype.switchClatter = function (v) {
    const sp = Math.min(1, v / 80), gap = 0.085 - 0.04 * sp, n = 6;
    this.tone(62, 0.22, 'sine', 0.2 + 0.2 * sp); this.burst(0.07, 0.12 + 0.16 * sp, 220, 1.2, 'lowpass');
    for (let i = 0; i < n; i++) { const dl = 0.05 + i * gap; this.burst(0.045, 0.16 + 0.22 * sp, 330 + 140 * (i % 2), 2.4, 'bandpass', dl); this.tone(88 + 26 * (i % 2), 0.06, 'square', 0.05 + 0.09 * sp, dl); }
  };
  GameAudio.prototype.click = function (gain) { this.burst(0.03, gain || 0.18, 2800, 1.5, 'bandpass'); this.tone(180, 0.05, 'square', (gain || 0.18) * 0.4); };
  GameAudio.prototype.contactor = function () { this.click(0.22); this.burst(0.05, 0.2, 1800, 1, 'bandpass', 0.09); this.tone(120, 0.08, 'square', 0.1, 0.09); };
  GameAudio.prototype.airRelease = function (g) { this.burst(0.6, g || 0.18, 5200, 0.8, 'highpass'); };
  GameAudio.prototype.brakeApply = function () { this.burst(0.18, 0.12, 4200, 0.8, 'highpass'); this.tone(90, 0.12, 'sine', 0.1); };
  GameAudio.prototype.compressor = function () { for (let i = 0; i < 20; i++) this.burst(0.09, 0.1, 160, 1, 'lowpass', i * 0.2); };
  GameAudio.prototype.insulator = function () { this.tone(75, 0.3, 'sine', 0.22); this.burst(0.22, 0.2, 400, 1, 'lowpass'); };
  GameAudio.prototype.oppose = function (sp) { const g = 0.15 + 0.3 * sp; this.burst(0.9, g, 500, 0.8, 'bandpass', 0, 3200); this.burst(0.9, g, 3200, 0.8, 'bandpass', 0.55, 400); this.tone(50, 0.3, 'sine', 0.3 * sp, 0.45, 35); };
  // tàu ngược chiều vượt (khoảng 2,3 s sau lúc gọi): thường phát đoạn thu thật; chế độ ù cabin thì đoạn thu nhỏ còn 1/4 và thêm tiếng tổng hợp trầm (xung áp suất + thụp), như nghe trong thân tàu kín [I]
  GameAudio.prototype.opposePass = function (sp) { const g = 0.35 + 0.4 * sp; if (this.cabin) { this.playClip(g * 0.25, 0, 5.5); this.opposeCabin(sp, 2.1); } else this.playClip(g, 0, 5.5); };
  GameAudio.prototype.opposeCabin = function (sp, delay) { const d = delay || 0, g = 0.12 + 0.28 * sp; this.burst(0.6, g, 160, 0.7, 'lowpass', d, 320); this.burst(1.1, g * 0.8, 320, 0.7, 'lowpass', d + 0.2, 110); this.tone(46, 0.35, 'sine', 0.32 * sp, d + 0.15, 32); };
  GameAudio.prototype.thunder = function () { this.lastThunder = performance.now(); this.burst(2.4, 0.5, 130, 0.7, 'lowpass'); this.burst(1.2, 0.35, 90, 0.7, 'lowpass', 0.8); };
  // còi hơi (空気笛) của Shinkansen, tổng hợp [I]: hai cao độ hơi lệch nhau (hai còi cùng kêu) có thành phần hơi gió, vào nhanh, ngắt gọn; KHÔNG dùng còi điện/nhạc của tàu thường. Cao độ là ước lượng, chưa có số liệu kiểm chứng [?]
  GameAudio.prototype.bellSet = function (vol) {      // chuông đường ngang bằng bản ghi: lặp liên tục khi còn trong tầm, to dần khi lại gần; vol = 0 thì tắt
    if (vol > 0 && this.bellBuf) { const c = this.ctx; if (!this.bellSrc) { const src = c.createBufferSource(), g = c.createGain(); src.buffer = this.bellBuf; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(this.master); src.start(); this.bellSrc = src; this.bellG = g; } this.bellG.gain.setTargetAtTime(vol, c.currentTime, 0.1); }
    else if (this.bellSrc) { const src = this.bellSrc, g = this.bellG; this.bellSrc = null; this.bellG = null; try { g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); src.stop(this.ctx.currentTime + 0.4); } catch (e) { } }
  };
  GameAudio.prototype.horn = function () {
    if (!this.ready) return;
    if (this.hornBuf) { const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = this.hornBuf; g.gain.value = 0.8; src.connect(g); g.connect(this.master); src.start(); return; }      // bản ghi thật
    const c = this.ctx, t = c.currentTime, dur = 1.1, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(2400, t + 0.08); lp.frequency.linearRampToValueAtTime(1500, t + dur); lp.Q.value = 1.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.3, t + 0.05); g.gain.setValueAtTime(0.3, t + dur - 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const f of [392, 415, 784, 830, 1176]) { const o = c.createOscillator(), og = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.06); og.gain.value = f < 500 ? 0.5 : 0.18; o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + 0.05); }
    lp.connect(g); g.connect(this.master); this.burst(dur, 0.1, 1800, 0.7, 'bandpass');
  };
  GameAudio.prototype.doorChime = function () { this.tone(880, 0.28, 'sine', 0.18); this.tone(659, 0.4, 'sine', 0.18, 0.3); this.tone(880, 0.28, 'sine', 0.18, 0.9); this.tone(659, 0.4, 'sine', 0.18, 1.2); this.airRelease(0.1); };
  GameAudio.prototype.doorClosed = function () { this.burst(0.12, 0.35, 300, 2, 'lowpass'); this.tone(150, 0.12, 'sine', 0.2); this.airRelease(0.14); };
  GameAudio.prototype.doorOpen = function () { this.airRelease(0.16); this.burst(0.15, 0.3, 260, 2, 'lowpass', 0.5); this.tone(95, 1.6, 'sine', 0.05, 0.6); };
  GameAudio.prototype.platformBell = function () { for (let i = 0; i < 10; i++) this.tone(1900, 0.09, 'square', 0.05, i * 0.16); };
  GameAudio.prototype.buzzer = function () { this.tone(160, 0.5, 'sawtooth', 0.15); this.tone(155, 0.5, 'square', 0.08, 0.55); };
  // ---- tiếng chuông khi số ATC đổi (29/12/2026) [I: người dùng chọn phương án A trong mockup docs/mockups/am_thanh_atc.html]; phanh hộ và cảnh báo nấc CHỈ BÁO vẫn là atcAlarm ----
  const bellT = (a, freq, dur, gain, delay) => { if (!a.ready) return; const c = a.ctx, t = c.currentTime + (delay || 0);      // tiếng chuông: ngân rồi tắt dần, thêm hai bội âm cho ra chất kim loại
    for (const [m, k, len] of [[1, 1, 1], [2.76, 0.28, 0.45], [5.4, 0.1, 0.2]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = freq * m; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain * k, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * len); o.connect(g); g.connect(a.master); o.start(t); o.stop(t + dur * len + 0.05); } };
  GameAudio.ATC_SOUNDS = {
    line: a => bellT(a, 1568, 1.1, 0.22),                                                                    // giới hạn tuyến đổi: chuông đơn
    stop: a => { bellT(a, 988, 0.9, 0.24); bellT(a, 784, 1.2, 0.24, 0.32); },                                // giảm dần để dừng ga: ping-pong
    lead: a => { a.tone(660, 0.14, 'square', 0.08); a.tone(660, 0.14, 'square', 0.08, 0.22); },              // tàu phía trước: hai bíp trầm
    turnout: a => { a.tone(900, 0.05, 'triangle', 0.3); a.tone(900, 0.05, 'triangle', 0.3, 0.13); },         // ghi vào/ra đường ga: cốc cốc
    slow: a => { for (let i = 0; i < 2; i++) { a.tone(880, 0.16, 'triangle', 0.24, i * 0.4); a.tone(660, 0.18, 'triangle', 0.24, i * 0.4 + 0.18); } },      // chạy chậm: hai tông lặp
    emer: a => { for (let i = 0; i < 8; i++) a.tone(i % 2 ? 1000 : 1400, 0.09, 'square', 0.1, i * 0.1); },   // dừng khẩn: cao thấp dồn dập
    clear: a => { bellT(a, 784, 0.5, 0.14); bellT(a, 1047, 0.9, 0.14, 0.16); }                               // hết hạn chế: hai nốt nhẹ
  };
  // quyết định phát tiếng nào khi số ATC đổi. a = trạng thái giữ giữa các khung (a.v chưa có = vừa khởi tạo, không kêu); v = số đang hiện (bậc 5 km/h); why = lý do giới hạn; t = giờ mô phỏng (giây).
  // Một chu trình giảm (hoặc tăng) chỉ kêu ở bước đầu; chu trình kết thúc khi số đứng yên 6 s. Trong một lần tụt, mỗi lý do chỉ kêu một lần (trừ giới hạn tuyến: mỗi lần đổi đều kêu).
  GameAudio.atcStep = function (a, v, why, t) {
    const cls = why === 'line' || why === 'stop' || why === 'lead' || why === 'turnout' ? why : why === 'atcfault' || (why === 'eqk' && v === 0) ? 'emer' : 'slow';
    if (a.v === undefined) { a.v = v; a.ref = v; a.dir = 0; a.t = t; a.low = cls; a.heard = {}; a.last = {}; return null; }
    if (a.dir && t - a.t > 6) { a.dir = 0; a.ref = a.v; }
    if (v === a.v) { a.low = cls === 'line' && a.dir < 0 ? a.low : cls; return null; }
    const up = v > a.v, was = a.v, wasLow = a.low; a.v = v; a.t = t;
    const fire = k => { if (a.last[k] !== undefined && t - a.last[k] < 8) return null; a.last[k] = t; return k; };
    if (v === 0 && was > 0 && cls !== 'stop' && cls !== 'lead' && cls !== 'turnout') { a.dir = -1; a.ref = 0; return fire('emer'); }
    if (up) {
      if (v - a.ref < 10 && a.dir <= 0) return null;                    // dao động nhỏ (bám tàu trước): không tính
      if (cls !== 'line' && cls !== 'stop') { a.ref = v; a.heard = {}; a.dir = 0; return null; }      // số tăng nhưng vẫn đang bị hạn chế (còn trong ghi, tàu trước còn gần): chưa kêu, giữ lý do cũ để kêu khi hết hạn chế
      a.ref = v; a.heard = {}; const first = a.dir !== 1; a.dir = 1; a.low = cls;
      return first ? fire(wasLow !== 'line' && wasLow !== 'stop' ? 'clear' : 'line') : null;
    }
    a.ref = Math.min(a.ref, v); const first = a.dir !== -1; a.dir = -1; a.low = cls;
    if (!first) return null;
    if (cls !== 'line') { if (a.heard[cls]) return null; a.heard[cls] = 1; }
    return fire(cls);
  };
  GameAudio.prototype.atcChime = function (W, T, p, active) {
    if (T.phase !== 'run' || T.atcOn === false || T.atcMode === 1 || T.ghost) { p.atcSnd = null; return; }
    const a = p.atcSnd || (p.atcSnd = {}), k = GameAudio.atcStep(a, Math.floor(T.allowed * 3.6 / 5) * 5, T.why, W.t);      // cùng cách làm tròn với số trên bảng điều khiển
    if (k && active) GameAudio.ATC_SOUNDS[k](this);
  };
  GameAudio.prototype.atcAlarm = function () { for (let i = 0; i < 3; i++) this.tone(1200, 0.12, 'square', 0.1, i * 0.2); };
  GameAudio.prototype.eew = function () { for (let i = 0; i < 6; i++) { this.tone(932, 0.16, 'sine', 0.22, i * 0.34); this.tone(698, 0.16, 'sine', 0.22, i * 0.34 + 0.17); } };
  GameAudio.prototype.eb = function () { this.burst(1.2, 0.35, 6000, 0.8, 'highpass'); this.tone(900, 0.2, 'square', 0.12); this.tone(700, 0.2, 'square', 0.12, 0.25); };
  GameAudio.prototype.msg = function (kind) {
    if (kind === 'bad') { for (let i = 0; i < 3; i++) this.tone(520, 0.14, 'triangle', 0.2, i * 0.2); }
    else if (kind === 'warn') { this.tone(700, 0.12, 'triangle', 0.16); this.tone(880, 0.16, 'triangle', 0.16, 0.16); }
    else if (kind === 'stop') this.tone(784, 0.18, 'sine', 0.12);
    else if (kind === 'pa') { }
    else this.tone(600, 0.1, 'sine', 0.09);
  };
  GameAudio.prototype.arrive = function () { this.tone(988, 0.2, 'sine', 0.14); this.tone(784, 0.2, 'sine', 0.14, 0.22); this.tone(1175, 0.4, 'sine', 0.14, 0.44); this.airRelease(0.2); };
  GameAudio.prototype.chime = function () { [784, 988, 1175, 988].forEach((f, i) => this.tone(f, 0.32, 'sine', 0.12, i * 0.3)); };
  GameAudio.prototype.finish = function (good) { const n = good ? [523, 659, 784, 1047] : [440, 392, 349]; n.forEach((f, i) => this.tone(f, 0.28, 'sine', 0.16, i * 0.22)); };

  // ---- phát thanh trên tàu ----
  GameAudio.prototype.pick = function (lang) {
    const ss = root.speechSynthesis; if (!ss) return null; const vs = ss.getVoices() || [];
    return vs.find(v => v.lang && v.lang.toLowerCase().startsWith(lang) && /google|microsoft|natural|haruka|ichiro|kyoko|samantha|aria|zira/i.test(v.name)) || vs.find(v => v.lang && v.lang.toLowerCase().startsWith(lang)) || null;
  };
  // giọng đọc của máy hay đọc sai tên riêng viết bằng kanji (八戸 → "はこ"...): trước khi đọc, thay tên ga, tên tuyến đổi tàu và tên tuyến trong câu chào bằng cách đọc kana (stations-kana.js, [K]); phụ đề vẫn giữ kanji
  let yomiRe = null, yomiMap = null, yomiFor = null;
  GameAudio.yomi = function (text) {
    const K = root.STATION_KANA; if (!K) return text;
    if (yomiFor !== K) { yomiFor = K; yomiMap = Object.assign({}, root.TERM_KANA, K, root.RAIL_KANA); yomiRe = new RegExp(Object.keys(yomiMap).sort((p, q) => q.length - p.length).join('|'), 'g'); }      // dài trước ngắn (名鉄名古屋本線 trước 名古屋); tên chỉ có chữ Nhật/Latin, không có ký tự đặc biệt của biểu thức chính quy
    if (root.numKana) text = text.replace(/([０-９0-9]+)(号車|号|両)/g, (m, n, u) => root.numKana(parseInt(n.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)), 10)) + u);      // số toa, số hiệu chuyến: đọc thành hiragana (giờ phút giữ nguyên)
    return text.replace(yomiRe, n => yomiMap[n] || n);
  };
  // ---- bộ phát chuỗi thông báo: melody (file âm thanh), PA (giọng đọc), tiếng bíp 4 nốt (chỉ động đất lúc bắt đầu) nối tiếp nhau, giữa hai đoạn ngắt 2,5 giây (hoặc theo bước {gap}) ----
  // steps: {pa:{ja,vi}} | {mel:id, dep:true?} | {beep:true} | {gap:ms} (đổi khoảng ngắt trước bước kế tiếp); o.urgent: ngắt mọi thứ đang phát; o.ok(): hết hiệu lực (vd. đã qua ga) thì bỏ phần còn lại
  const GAPMS = 1000;
  GameAudio.prototype.chain = function (W, steps, o) {
    o = o || {}; if (!steps.length) return;
    if (!this.enabled || !root.speechSynthesis) { for (const s of steps) if (s.pa) this.log(W, s.pa); return; }      // tắt tiếng / không có giọng đọc: chỉ hiện phụ đề
    if (this.bgB) { const b = this.bgB; if (o.urgent) { b.jobs = []; b.v = null; b.nextGap = undefined; } b.jobs.push({ W, steps: steps.slice(), ok: o.ok, born: performance.now() }); return; }      // thế giới đang chạy nền (tàu khác đang được ngồi): chỉ xếp hàng, không phát tiếng
    if (o.urgent) this.cancelPlay();
    (this.jobs = this.jobs || []).push({ W, steps: steps.slice(), ok: o.ok, born: performance.now() }); this.pump();
  };
  GameAudio.prototype.say = function (W, a, urgent, chime) { this.chain(W, (chime ? [{ beep: true }] : []).concat([{ pa: a }]), { urgent }); };      // tương thích kiểu cũ
  GameAudio.prototype.log = function (W, a) { W.say('pa', 'PA: ' + a.ja + (I18N.lang === 'ja' ? '' : '  —  ' + a.vi)); };      // giao diện tiếng Nhật: chỉ một dòng phụ đề theo đúng giọng đọc (không lặp bản dịch)
  GameAudio.prototype.pump = function () {
    if (this.busy || this.pz) return; const now = performance.now(), jobs = this.jobs || [];
    let job = jobs[0]; while (job && (!job.steps.length || (job.ok && !job.ok()) || now - job.born > 120000)) { jobs.shift(); job = jobs[0]; }
    if (!job) return;
    let st = job.steps.shift(); while (st && st.gap !== undefined) { this.nextGap = st.gap; st = job.steps.shift(); }
    if (st && st.mel) this.melClip(st.mel);      // giải mã sẵn trong lúc chờ khoảng ngắt
    if (!st) { this.pump(); return; }
    const gap = this.nextGap !== undefined ? this.nextGap : GAPMS; this.nextGap = undefined;
    const wait = Math.max(0, gap - (now - (this.lastEnd || -1e9))), g0 = this.gen || 0; this.busy = true; clearTimeout(this.goT);
    const done = skip => { if ((this.gen || 0) !== g0 || !this.busy) return; this.busy = false; this.cur = null; if (!skip) this.lastEnd = performance.now(); this.pump(); };
    const begin = () => { if ((this.gen || 0) !== g0) return; if (job.ok && !job.ok()) { done(true); return; } this.play(job.W, st, done, this.cur); };
    this.cur = { kind: 'wait', st, job, done, begin, due: now + wait }; this.goT = setTimeout(begin, wait);
  };
  // c: trạng thái bước đang chạy (để tạm dừng/phát tiếp); redo: phát lại từ đầu sau khi tạm dừng (không ghi phụ đề lần nữa)
  GameAudio.prototype.play = function (W, st, done, c, redo) {
    if (st.beep) { c.kind = 'beep'; if (this.ready) this.chime(); setTimeout(() => done(), 1300); return; }
    if (st.mel) {
      const Mel = root.Melody, seg = Mel && Mel.SEG[st.mel], cx = this.ctx;
      if (!seg || !this.melRaw || !cx) { done(true); return; }      // chưa tải xong / không có file: bỏ qua melody (vẫn phát PA)
      c.kind = 'mel'; c.seg = seg; c.id = st.mel; c.dep = !!st.dep; c.off = st.off || c.off || 0; this.startMel(c, done); return;
    }
    if (st.pa) {
      if (!redo && !st.noLog) this.log(W, st.pa); const ss = root.speechSynthesis; if (!ss) { done(true); return; }
      c.kind = 'pa'; const tok = {}; c.tok = tok;
      const text = GameAudio.yomi(st.pa.ja); let fin = false; const end = skip => { if (fin || c.tok !== tok) return; fin = true; clearTimeout(this.spkT); done(skip); };      // c.tok: bỏ qua sự kiện kết thúc của câu đã bị ngắt khi tạm dừng
      this.spkT = setTimeout(() => { try { ss.cancel(); } catch (e) { } end(); }, 6000 + text.length * 160);      // onend không bao giờ đến trên một số trình duyệt di động: chống kẹt hàng đợi
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; const v = this.pick('ja'); if (v) { u.voice = v; u.lang = v.lang; } else if (ss.getVoices().length) { end(true); return; }
      u.volume = Math.min(1, this.vol * 1.3); u.rate = 1.0; u.onend = u.onerror = () => end(); ss.speak(u); return;
    }
    done(true);
  };
  GameAudio.prototype.startMel = function (c, done) {      // phát melody từ vị trí c.off (giây đã phát) tới hết đoạn
    const cx = this.ctx, seg = c.seg, dur = seg[1] - seg[0] - c.off; this.curSrc = null; if (dur <= 0.05) { done(); return; }
    const clip = this.melClip(c.id); if (!clip || clip.failed) { done(true); return; }
    if (!clip.buf) { const tok = c.tok = {}; clip.p.then(() => { if (this.cur === c && c.tok === tok && !this.pz) this.startMel(c, done); }); return; }      // đang giải mã: phát khi xong (bỏ nếu đã bị ngắt/tạm dừng)
    const t0 = cx.currentTime + 0.03;
    const src = cx.createBufferSource(), g = cx.createGain(); src.buffer = clip.buf; let out = g;
    const kv = this.vol > 0.01 ? Math.min(1, this.vol * 1.3) / this.vol : 1;      // cùng mức nghe với giọng đọc (giọng đọc không qua master)
    if (c.dep) { const lp = cx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200; g.connect(lp); out = lp; g.gain.value = 0.55 * kv; } else g.gain.value = 0.9 * kv;      // melody khởi hành nghe như phát từ sân ga: nhỏ hơn và bớt âm cao
    const base = g.gain.value; g.gain.setValueAtTime(base, t0 + Math.max(0, dur - 0.2)); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    src.connect(g); out.connect(this.master); src.onended = () => done(); this.curSrc = src; c.startedAt = t0; src.start(t0, Math.max(0, seg[0] - clip.t0 + c.off), dur + 0.02);
  };
  // tạm dừng (mất focus, Esc): câu PA đang đọc sẽ đọc lại từ đầu khi tiếp tục, melody tiếp tục từ chỗ đã dừng, thời gian chờ giữa hai đoạn giữ phần còn lại
  GameAudio.prototype.pausePlay = function () {
    const c = this.cur; if (this.pz || !c || !this.busy) return; this.pz = true;
    if (c.kind === 'wait') { c.left = Math.max(0, c.due - performance.now()); clearTimeout(this.goT); }
    else if (c.kind === 'pa') { c.tok = null; clearTimeout(this.spkT); try { root.speechSynthesis.cancel(); } catch (e) { } }
    else if (c.kind === 'mel' && this.curSrc) { c.off += Math.max(0, this.ctx.currentTime - c.startedAt); try { this.curSrc.onended = null; this.curSrc.stop(); } catch (e) { } this.curSrc = null; }
  };
  GameAudio.prototype.resumePlay = function () {
    if (!this.pz) return; this.pz = false; const c = this.cur; if (!c || !this.busy) { this.pump(); return; }
    if (c.kind === 'wait') { c.due = performance.now() + c.left; clearTimeout(this.goT); this.goT = setTimeout(c.begin, c.left); }
    else if (c.kind === 'pa') this.play(c.job.W, c.st, c.done, c, true);
    else if (c.kind === 'mel') this.startMel(c, c.done);
  };
  GameAudio.prototype.cancelPlay = function () {      // ngắt mọi thứ đang phát và các chuỗi đang chờ
    this.gen = (this.gen || 0) + 1; this.jobs = []; this.busy = false; this.cur = null; this.pz = false; this.pzState = false; this.nextGap = undefined; clearTimeout(this.goT); clearTimeout(this.spkT);
    try { if (this.curSrc) { this.curSrc.onended = null; this.curSrc.stop(); } } catch (e) { } this.curSrc = null;
    try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { }
  };
  // melody: file MP4 phân mảnh (mỗi mảnh ~10 s). Chỉ giữ file nén (4 MB) và giải mã đúng các mảnh chứa bài sắp phát, giữ MEL_KEEP bài gần nhất, thay vì giải mã cả 249 s (~90 MB PCM)
  const MEL_KEEP = 3;
  function mp4Frags(ab) {      // {head: số byte đầu (ftyp+moov), frags: [{off, end, t (giây)}]}; null nếu không phải MP4 phân mảnh
    const dv = new DataView(ab), u8 = new Uint8Array(ab), type = o => String.fromCharCode(u8[o + 4], u8[o + 5], u8[o + 6], u8[o + 7]);
    const dig = (a, b, names) => { for (const name of names) { let o = a, hit = false; while (o + 8 <= b) { const n = dv.getUint32(o); if (n < 8) break; if (type(o) === name) { a = o + 8; b = o + n; hit = true; break; } o += n; } if (!hit) return null; } return a; };
    let p = 0, head = 0, rate = 0; const frags = [];
    while (p + 8 <= ab.byteLength) {
      const n = dv.getUint32(p), t = type(p); if (n < 8 || p + n > ab.byteLength) break;
      if (t === 'moov') { head = p + n; const m = dig(p + 8, p + n, ['trak', 'mdia', 'mdhd']); if (m !== null) rate = dv.getUint32(m + (u8[m] ? 20 : 12)); }
      else if (t === 'moof') { const d = dig(p + 8, p + n, ['traf', 'tfdt']); if (d !== null) frags.push({ off: p, end: p + n, t: u8[d] ? dv.getUint32(d + 4) * 4294967296 + dv.getUint32(d + 8) : dv.getUint32(d + 4) }); }
      else if (t === 'mdat' && frags.length) frags[frags.length - 1].end = p + n;
      p += n;
    }
    if (!head || !rate || !frags.length) return null;
    for (const f of frags) f.t /= rate; return { head, frags };
  }
  GameAudio.mp4Frags = mp4Frags;
  GameAudio.prototype.loadMelody = function () {
    if (this.melRaw !== undefined || !this.ctx || !root.Melody || !root.fetch) return; this.melRaw = null; this.melClips = new Map();
    root.fetch(root.Melody.FILE).then(r => r.arrayBuffer()).then(b => { this.melRaw = { b, map: mp4Frags(b) }; }).catch(() => { this.melRaw = false; });
  };
  // bản giải mã của một bài: {buf (null khi đang giải mã), t0: giây của mẫu đầu tiên trong file, p: promise}
  GameAudio.prototype.melClip = function (id) {
    const raw = this.melRaw, seg = root.Melody && root.Melody.SEG[id]; if (!raw || !seg || !this.ctx) return null;
    const key = raw.map ? id : '*'; let c = this.melClips.get(key);
    if (c) { this.melClips.delete(key); this.melClips.set(key, c); return c; }
    c = { buf: null, t0: 0, failed: false }; let bytes;
    if (raw.map) {      // lấy thêm một mảnh đứng trước để bộ giải mã AAC kịp ổn định trước khi tới bài
      const F = raw.map.frags, head = raw.map.head; let i = 0; while (i + 1 < F.length && F[i + 1].t <= seg[0]) i++; i = Math.max(0, i - 1); let j = i; while (j + 1 < F.length && F[j + 1].t < seg[1] + 0.1) j++;
      const u = new Uint8Array(head + F[j].end - F[i].off); u.set(new Uint8Array(raw.b, 0, head)); u.set(new Uint8Array(raw.b, F[i].off, F[j].end - F[i].off), head); bytes = u.buffer; c.t0 = F[i].t;
    } else bytes = raw.b.slice(0);
    c.p = this.ctx.decodeAudioData(bytes).then(buf => { c.buf = buf; }).catch(() => { c.failed = true; });
    this.melClips.set(key, c); if (this.melClips.size > MEL_KEEP) this.melClips.delete(this.melClips.keys().next().value);
    return c;
  };

  // ---- cập nhật mỗi khung hình ----
  GameAudio.prototype.update = function (W, T, st) {
    if (!this.ready || !W || !T) return;
    if (this.curW !== W) this.switchTo(W, T);      // đổi tàu (vào buồng lái tàu khác / quay về): kênh phát thanh của tàu cũ chuyển sang chạy ngầm, kênh của tàu mới được nạp
    if (st.paused && !this.pzState) { this.pzState = true; this.pausePlay(); } else if (!st.paused && this.pzState) { this.pzState = false; this.resumePlay(); }      // game tạm dừng thì PA/melody cũng dừng, tiếp tục thì phát nốt
    const c = this.ctx, t = c.currentTime, v = T.v, kmh = v * 3.6, active = this.enabled && !st.paused && st.scale <= 4;
    const now = performance.now(), dt = Math.min(0.25, (now - this.rt.last) / 1000); this.rt.last = now;
    const set = (node, val, tc) => node.g.gain.setTargetAtTime(active ? val : 0, t, tc || 0.12);
    const sp = Math.min(1, v / 80), frc = T.f, inTun = this.inTunnel(W, T), dw = T.phase === 'dwell', run = T.phase === 'run';
    // tiếng chạy; trong hầm ù to hơn và gió nhỏ đi
    const cabK = this.cabin ? 0.3 : 1;      // chế độ ù cabin: bớt tiếng chạy và gió thô
    set(this.cab, this.cabin && v > 0.5 ? 0.6 * Math.pow(sp, 0.6) : 0, 0.5); this.cab.f.frequency.setTargetAtTime(150 + 480 * sp, t, 0.4);      // tỉ lệ theo tốc độ: đứng yên thì im, nhanh thì to và cao dần      // ù liên tục (không phụ thuộc cột điện, ghi), to hơn bản đầu
    set(this.rumble, cabK * (0.55 * Math.pow(sp, 0.8) + (v > 0.3 ? 0.04 : 0)) * (inTun ? 1.5 : 1));
    this.rumble.f.frequency.setTargetAtTime(this.cabin ? 70 + 90 * sp : 90 + 420 * sp, t, 0.2);
    set(this.wind, (this.cabin ? 0.05 : 1) * 0.32 * Math.pow(sp, 2.2) * (inTun ? 0.55 : 1) * (1 + 0.15 * Math.sin(now / 1900)));
    this.wind.f.frequency.setTargetAtTime(500 + 1900 * sp, t, 0.2);
    const raining = W.rainHere && !inTun;
    set(this.rain, raining ? (this.cabin ? 0.01 : 0.1) : 0);      // ù cabin: bỏ tiếng rít mưa ngoài, thay bằng tiếng hạt mưa tí tách trên mái (bên dưới)
    if (this.cabin && raining && active) {
      this.dropAcc = (this.dropAcc || 0) + dt * 45 * (W.weatherKind === 'typhoon' ? 1.7 : 1) * (0.75 + 0.45 * sp); let nd = 0;
      while (this.dropAcc >= 1 && nd < 6) { this.dropAcc -= 1; nd++; const thud = Math.random() < 0.35;      // một phần là tiếng "bộp" trầm của hạt to, phần còn lại là tiếng tách khô
        this.burst(thud ? 0.05 + Math.random() * 0.04 : 0.014 + Math.random() * 0.03, thud ? 0.03 + Math.random() * 0.05 : 0.018 + Math.random() * 0.045, thud ? 500 + Math.random() * 600 : 1500 + Math.random() * 2400, thud ? 1.4 : 3 + Math.random() * 3, 'bandpass', Math.random() * dt); }
      if (this.dropAcc > 4) this.dropAcc = 0; }
    const windy = W.zones.some(z => z.kind === 'wind' && W.t >= z.tA && W.t <= z.tB && T.x >= z.s0 - 25000 && T.x < z.s1 + 5000);
    set(this.howl, windy ? 0.11 * (1 + 0.6 * Math.sin(now / 700) * Math.sin(now / 2300)) : 0, 0.3);
    set(this.quake, W.eqkActive || T.cut ? 0.5 : 0, 0.2);
    const drive = frc > 0 ? frc : Math.min(0.4, -frc * 0.5);
    this.motorO.frequency.setTargetAtTime(60 + kmh * 3.2, t, 0.08); this.motorO2.frequency.setTargetAtTime((60 + kmh * 3.2) * 2.01, t, 0.08);
    this.motor.f.frequency.setTargetAtTime(500 + kmh * 7, t, 0.1);
    set(this.motor, v > 1 && !T.cut && !this.cabin ? 0.05 * drive * Math.min(1, v / 30) : 0, 0.15);
    set(this.hvac, 0.012 + 0.006 * sp, 0.4);
    set(this.squeal, frc < -0.15 && v > 0.5 && v < 22 ? 0.06 * Math.min(1, -frc) * (1 - v / 22) : 0, 0.05);
    set(this.hiss, T.prevF !== undefined && T.prevF < -0.3 && frc > T.prevF + 0.01 && v < 40 ? 0.12 : 0, 0.08);
    T.prevF = frc;
    // trụ điện lướt qua (mỗi 50 m)
    if (active && v > 3 && root.Sim.switchPoints) { const px0 = this.prevSw; if (px0 !== undefined && T.x > px0 && T.x - px0 < 200 && !this.cabin) for (const p of root.Sim.switchPoints(T)) if (px0 < p && T.x >= p) this.switchClatter(v); this.prevSw = T.x; } else this.prevSw = undefined;
    if (active && v > 8) { const idx = Math.floor(T.x / 50); if (this.lastMast !== undefined && idx !== this.lastMast && !this.cabin) this.burst(0.09, 0.05 + 0.18 * sp, 700 + 900 * sp, 0.8); this.lastMast = idx; } else this.lastMast = undefined;
    if (!this.enabled || st.paused) { this.ambience(0); this.bellSet(0); return; }
    // ---- âm theo thời gian thực: máy nén khí, tàu ngược chiều, sấm, ho, em bé, bước chân ----
    const R = this.rt; this.bellWant = 0; if (st.scale <= 1) {
      R.comp -= dt; if (R.comp < 0) { this.compressor(); R.comp = 35 + Math.random() * 50; }
      { const xg = (W.xings || []).find(g => g.s - T.x > -25 && g.s - T.x < 520); R.bell = (R.bell || 0) - dt;      // chuông đường ngang (踏切警報機): kêu khi tàu cách đường ngang < 520 m
        if (xg && v > 3 && this.bellBuf) this.bellWant = 0.12 + 0.5 * (1 - Math.max(0, xg.s - T.x) / 520);
        else if (xg && v > 3 && R.bell < 0) { const d = Math.max(0, xg.s - T.x), vol = 0.03 + 0.07 * (1 - d / 520); this.tone(2150, 0.09, 'sine', vol, 0); this.tone(1750, 0.09, 'sine', vol, 0.14); R.bell = 0.3; } }
      if (this.prevWt !== undefined && (v > 40 || W.oppCat) && !root.Sim.oppHidden(W, T)) for (const t0 of W.opposing || []) if (this.prevWt < t0 - 2.3 && W.t >= t0 - 2.3) this.opposePass(sp);
      if (W.weatherKind === 'typhoon' || W.weatherKind === 'rain') { R.thunder -= dt; if (R.thunder < 0) { if (W.weatherKind === 'typhoon' || Math.random() < 0.4) this.thunder(); R.thunder = 35 + Math.random() * 70; } }
    }
    this.bellSet(this.bellWant || 0);
    this.ambience(dw && !st.paused && st.scale <= 4 ? (T.door === 'open' ? 0.55 : 0.4) : 0);
    const mk0 = T.M[T.k], atEnd = !mk0 || mk0.i === 0 || mk0.i === W.line.stations.length - 1;      // ga đầu/cuối tuyến: tàu không lao qua ga
    if (dw && !atEnd) for (const pa of root.Sim.passersAt(W, T.k)) { const pd = root.Sim.passDur(W, T.k, 404.7), u = (W.t - (pa.t - pd / 2)) / pd; if (u > 0 && u < 1 && !pa.played) { pa.played = true; this.playClip(0.95, pa.t | 0); } if (u >= 1) pa.played = false; }
    if (dw && !atEnd) for (const pa of W.oppThru || []) { const pd = root.Sim.oppThruDur(W, T.k, 404.7), u = (W.t - (pa.t - pd / 2)) / pd; if (u > 0 && u < 1 && !pa.played) { pa.played = true; this.playClip(0.95, pa.t | 0); } if (u >= 1) pa.played = false; }
    this.prevWt = W.t;
    // ---- thao tác cần: tiếng gạt, tiếp điểm ----
    const p = this.prev;
    if (p.pw !== undefined && T.pw !== p.pw) { this.click(0.16); if (p.pw === 0 && T.pw > 0 && T.phase === 'run') this.contactor(); }
    if (p.bk !== undefined && T.bk !== p.bk) { this.click(0.14); if (T.bk > p.bk) this.brakeApply(); else if (T.bk === 0 && p.bk > 0 && v > 1) this.airRelease(0.1); }
    if (T.bk === 8 && p.bk !== 8) this.eb();
    // ---- cách điện đoạn ----  (tiếng bộp khi vào và ra hầm đã bỏ, 29/12/2026; trong hầm tiếng chạy vẫn ù hơn)
    if (v > 40) { const sec = Math.floor(T.x / 20000); if (p.sec !== undefined && sec !== p.sec) this.insulator(); p.sec = sec; } else p.sec = undefined;
    // ---- sự kiện ----
    if ((T.hornN || 0) !== (p.hornN || 0)) this.horn();      // đếm số lần bấm còi, không dựa vào T.horn (bấm một lần rồi giảm về 0 trong 0,1 s: khung hình chậm sẽ bỏ lỡ)
    if (T.atc && !p.atc) this.atcAlarm();
    if (T.atcWarn && !p.atcWarn) this.atcAlarm();      // nấc CHỈ BÁO: chuông khi vượt giới hạn
    if (T.dm && T.dm.stage === 2 && t - (this.lastDmBeep === undefined ? -9 : this.lastDmBeep) > 0.4) { this.tone(2300, 0.13, 'square', 0.2); this.tone(2300, 0.13, 'square', 0.2, 0.19); this.lastDmBeep = t; }      // thiết bị người chết: bíp bíp liên tục khi chưa xác nhận
    if (T.needConfirm && t - this.lastConfirmBeep > 1.4) { this.tone(1000, 0.1, 'square', 0.08); this.lastConfirmBeep = t; }
    if (T.door === 'closing' && p.door !== 'closing') { this.doorChime(); if ((T.k > 0 || T.started) && !T.depMel) this.platformBell(); }
    if (T.door === 'closed' && p.door === 'closing') this.doorClosed();
    if (T.door === 'open' && p.door === 'closing') this.buzzer();
    if (T.door === 'open' && p.door !== 'open' && p.door !== 'closing' && dw) this.doorOpen();
    if (T.phase === 'run' && p.phase === 'dwell') this.airRelease(0.14);
    if (T.results.length > this.lastResults) this.arrive();
    this.lastResults = T.results.length;
    if (W.eqkActive && !p.eqk) this.eew();
    if (T.finished && !p.finished) this.finish(true);
    if (W.msgs.length > this.msgCount) { const nm = W.msgs.slice(this.msgCount).filter(m => m.kind !== 'pa'); this.msgCount = W.msgs.length; if (nm.length && !(W.eqkActive && !p.eqk)) this.msg(nm.some(m => m.kind === 'bad') ? 'bad' : nm.some(m => m.kind === 'warn') ? 'warn' : nm[nm.length - 1].kind); }
    if (W.decision && !p.dec) this.tone(660, 0.12, 'triangle', 0.18) ; p.dec = !!W.decision;
    if (W.fireActive && !p.fire) { for (let i = 0; i < 8; i++) this.tone(i % 2 ? 1400 : 1100, 0.18, 'square', 0.12, i * 0.2); } p.fire = W.fireActive;
    if ((W.wires || []).length > (p.wires || 0)) { this.burst(1.2, 0.4, 3000, 0.6, 'bandpass'); this.tone(90, 0.5, 'sawtooth', 0.12); } p.wires = (W.wires || []).length;
    if (W.paEvent !== undefined && W.paEvent !== p.pa) { this.tone(880, 0.15, 'sine', 0.14); this.tone(1175, 0.35, 'sine', 0.14, 0.18); } p.pa = W.paEvent;
    this.atcChime(W, T, p, active);
    this.announce(W, T, p);
    this.prev = Object.assign(p, { horn: T.horn, hornN: T.hornN, atc: T.atc, atcWarn: T.atcWarn, door: T.door, phase: T.phase, eqk: W.eqkActive, finished: T.finished, pw: T.pw, bk: T.bk });
  };
  GameAudio.prototype.inTunnel = function (W, T) {
    return root.Sim.inTunnel(W, T.x);
  };
  // ---- lời phát thanh ----
  // bên cửa mở ở ga j: theo sân ga kề đường dừng của ta (bên trái/phải theo chiều đi); không có sân ga (dừng đường chính) thì không thông báo
  GameAudio.prototype.doorSide = function (W, T, j) {
    const m = T.M[j], Ly = root.Layout, ls = W.line.stations[m.i]; if (!Ly || !ls || !ls.lay || m.mainStop) return null;
    const st = Ly.station(ls.lay, W.dir, Ly.pickOf(ls, m.i, W)); if (!st.plat) return null;
    return st.platSign > 0 ? { ja: '左側', vi: _t('trái') } : { ja: '右側', vi: _t('phải') };
  };
  // ngữ cảnh cho pa.js (lời PA): chuyến của người chơi, đoàn ghép (chỉ khi game thật sự đang ghép: T.veh.parts), ga ghép/tách sắp tới
  GameAudio.prototype.paCtx = function (W, T) {
    const Sm = root.Sim, L = W.line, M = T.M, rec = W.trip.rec, svc = Sm.svcOf(L, rec), last = M.length - 1, VEH = Sm.VEH, LN = root.LINES || {};
    const jpOf = (lid, i) => { const st = LN[lid] && LN[lid].stations[i]; return st ? { jp: st.jp, vi: st.en || st.jp } : { jp: '', vi: '' }; };
    const ctx = { M, k: T.k, last, lineId: W.lineId, svc: { pa: svc.pa, name: Sm.svcName(L, rec) }, corp: (c => ({ ja: Sm.CORP[c][1], name: root.I18N && root.I18N.lang === 'ja' ? Sm.CORP[c][1] : Sm.CORP[c][0] }))(Sm.corpOfTrip(L, rec)), corpHere: (c => ({ ja: Sm.CORP[c][1], name: root.I18N && root.I18N.lang === 'ja' ? Sm.CORP[c][1] : Sm.CORP[c][0] }))(Sm.corpFrom(L, M[T.k].i, rec)), type: rec.t, typeJ: TYPEJ[rec.t] || '', typeName: rec.t, no: rec.n, cars: (T.veh && T.veh.cars) || (VEH[rec.v] && VEH[rec.v].cars),
      transfers: root.TRANSFERS, railName, doorSide: j => this.doorSide(W, T, j), coupled: null, splitI: undefined, joinHere: null };
    const ci = Sm.coupleOf(rec);
    if (ci && T.veh && T.veh.parts) {      // đang ghép đoàn (không dựa vào cặp trong biểu đồ: chuyến Hayabusa chỉ đi Sendai thì game không dựng đoàn ghép)
      const down = M[last].i >= M[0].i, tohRec = ci.role === 'toh' ? rec : ci.partner, miniRec = ci.role === 'mini' ? rec : ci.partner, miniId = ci.line;
      const toLast = (r, lid) => { const e = r.s[r.s.length - 1]; return jpOf(lid, e[0]); };
      const nextOf = (r, lid, idx) => { const es = r.s.filter(e => !e[3]), pos = es.findIndex(e => e[0] === idx); if (pos < 0 || pos + 1 >= es.length) return null; const n = jpOf(lid, es[pos + 1][0]); return { jp: n.jp, vi: n.vi, fin: pos + 1 === es.length - 1 }; };
      const tSplit = (LN.toh ? LN.toh.stations.findIndex(st => Math.abs(st.km - ci.splitKm) < 1e-6) : -1), mSplit = miniRec.cp ? miniRec.cp[0] : -1;
      const svcPart = (r, lid) => lid === 'toh' && LN.toh ? Sm.svcOf(LN.toh, r).pa : ((Sm.LINE_META[lid] || {}).pa || '');      // tên tuyến từng phần của đoàn ghép: Tohoku theo chuyến, tuyến mini theo LINE_META
      const svcNameOf = (r, lid) => root.I18N && root.I18N.lang === 'ja' ? svcPart(r, lid) + '新幹線' : (lid === 'toh' && LN.toh ? Sm.svcOf(LN.toh, r).en : (LN[lid] ? LN[lid].name : lid));
      const part = (r, lid, own, vk, idx) => { const d = own ? { jp: M[last].jp || M[last].name, vi: M[last].rom || M[last].name } : toLast(r, lid); return { type: r.t, typeJ: TYPEJ[r.t] || '', name: r.t, svcJ: svcPart(r, lid) + '新幹線', svcName: svcNameOf(r, lid), n: r.n, cars: VEH[vk] ? VEH[vk].cars : 0, destJ: d.jp, destVi: d.vi, next: down ? nextOf(r, lid, idx) : null }; };
      ctx.coupled = { down, toh: part(tohRec, 'toh', ci.role === 'toh', tohRec.v, tSplit), mini: part(miniRec, miniId, ci.role === 'mini', ci.mini, mSplit) };
      ctx.splitI = T.cc ? T.cc.i : (T.cp ? T.cp.i : undefined);
    } else if (ci && ci.role === 'mini' && T.cp && !T.cp.done && T.cp.kind === 'join') {      // tàu mini đi lên: sắp tới ga ghép với tàu Tohoku
      const pr = ci.partner; ctx.joinHere = j => (M[j].i === T.cp.i ? { typeJ: TYPEJ[pr.t] || '', n: pr.n, name: pr.t } : null);
    }
    return ctx;
  };
  GameAudio.prototype.announce = function (W, T, p) {
    const M = T.M, A = this.ann; if (W.mission || W.ghost || (root.Sim && root.Sim.INSPECT && root.Sim.INSPECT[W.trip.rec.v])) return;      // tàu kiểm tra (làm nhiệm vụ hay xem từ bản đồ): không phát thanh
    const Mel = root.Melody, L = W.line, sg = W.dir === 'down' ? 1 : -1, Sm = root.Sim;
    const j = Sm.nextTarget(T), pa = (ja, vi) => ({ pa: { ja, vi } });
    const mel = id => id && Mel ? [{ mel: id }] : [];
    // melody đặc thù của tuyến theo đoạn đang chạy (giữa hai ga kề nhau trên tuyến)
    const melHere = () => { if (!Mel) return null; const km = Sm.kmOfS(T.x, W.dir, L.kmEnd); let a = 0; while (a < L.stations.length - 2 && L.stations[a + 1].km <= km) a++; return Mel.seg(L, a, a + 1); };
    const melTo = i => Mel ? Mel.seg(L, Math.max(0, Math.min(L.stations.length - 1, i - sg)), i) : null;      // đoạn dẫn tới ga i (ga ranh giới vẫn dùng melody của đoạn đang đi tới)
    // PA 3: sau khi rời ga giữa đường, phát lại PA 1 với danh sách ga dừng ngắn dần (không phát ở ga ngay trước ga cuối); câu xin lỗi nếu trễ giữ nguyên; không melody
    const nextStop = () => { if (A.nxt === T.k) return; if (M[j].sig || (M[T.k] && M[T.k].sig)) return; A.nxt = T.k;      // tín hiệu trường (tránh tàu): không PA/melody
      const delay = W.t - Sm.plannedTime(T), st = root.PAText.pa3(this.paCtx(W, T)) || [];
      if (delay > 120) st.push(pa(`お急ぎのところ、列車が約${Math.round(delay / 60)}分遅れております。お詫び申し上げます。`, _t('Tàu đang trễ khoảng {0} phút, xin lỗi quý khách.', Math.round(delay / 60))));
      this.chain(W, st); A.apr = -1; };
    // PA 1: lúc bắt đầu chuyến (đèn cửa đã xanh): melody tuyến -> chào -> tên tàu -> ga dừng -> toa tự do -> (số toa nếu đang ghép) -> hướng dẫn trong tàu
    if (T.started && !A.start) { A.start = true; const i0 = M[0].i, st = mel(melHere() || (Mel && Mel.seg(L, i0, Math.min(L.stations.length - 1, Math.max(0, i0 + sg))))).concat(root.PAText.pa1(this.paCtx(W, T)));
      this.chain(W, st); A.nxt = 0; A.apr = -1; A.nxt = 0; }
    // vừa đỗ ga: PA mở cửa (không melody), cửa mở sau ~5 s
    if (T.door === 'opening' && p.door !== 'opening') this.chain(W, [pa('ドアが開きます。', _t('Cửa sắp mở.'))]);
    // ấn đóng cửa: PA nhắc, rồi melody khởi hành của ga (nếu ga có); đèn cửa xanh sau đó
    if (T.door === 'closing' && p.door !== 'closing') { const st = [pa('ドアが閉まります。ご注意ください。', _t('Cửa sắp đóng, xin quý khách chú ý.'))]; if (T.depMel) st.push({ mel: T.depMel, dep: true }); this.chain(W, st); }
    // đèn cửa xanh ở ga giữa tuyến (hoặc rời ga): ga dừng kế tiếp
    if (T.door === 'closed' && p.door === 'closing' && T.k > 0) nextStop();
    if (T.phase === 'run' && p.phase === 'dwell' && T.k > 0) nextStop();
    // sắp tới ga (2,5 km; 3,5 km với Hakata/Kumamoto/Kagoshima-Chuo; không quá 60% khoảng cách tới ga dừng trước): melody -> tên ga -> đổi tàu -> bên cửa mở (ga cuối: thêm lời cảm ơn)
    if (T.phase === 'run') { const d = M[j].s - T.x, trig = Mel ? Mel.trigger(L, M[j].i, M[j].s - M[T.k].s) : 3500;
      if (d < trig && A.apr !== j && T.v > 15 && !M[j].sig) { A.apr = j; const st = mel((Mel && Mel.arr(L, M[j].i)) || melTo(M[j].i)).concat(root.PAText.approach(this.paCtx(W, T), j));
        this.chain(W, st, { ok: () => T.x < M[j].s + 30 && !T.finished }); } }
    // tới ga: chỉ còn thông báo dừng chờ điều chỉnh lịch (không melody)
    if (T.results.length > (A.res || 0)) { A.res = T.results.length; const r = T.results[T.results.length - 1];
      if (!r.overrun && T.phase !== 'end' && T.holds[T.k] > W.t) this.chain(W, [pa('ダイヤ調整のため、しばらく停車いたします。ご迷惑をおかけします。', _t('Tàu dừng lại một lúc để điều chỉnh lịch chạy.'))]); }
    // mưa, tuyết, gió, động đất, va chạm, tàu trước dừng: melody tuyến rồi PA; động đất lúc bắt đầu: tiếng bíp 4 nốt
    if (W.rainHere && !p.rain) this.chain(W, mel(melHere()).concat([pa('ただいま、大雨のため、速度を落として運転しております。', _t('Tàu đang chạy chậm do mưa lớn.'))]));
    p.rain = W.rainHere;
    const snow = W.zones.some(z => z.kind === 'snow' && W.t >= z.tA && W.t <= z.tB && T.x >= z.s0 && T.x < z.s1);
    if (snow && !p.snow) this.chain(W, mel(melHere()).concat([pa('雪のため、徐行運転をしております。', _t('Tàu chạy chậm do tuyết.'))])); p.snow = snow;
    if (W.lastHold && W.lastHold.seq !== A.holdSeq) { A.holdSeq = W.lastHold.seq; const rain = W.lastHold.why === 'rain';
      this.chain(W, mel(melHere()).concat([pa(rain ? 'ただいま、大雨のため、運転を見合わせております。' : 'ただいま、強風のため、運転を見合わせております。', rain ? _t('Tạm ngừng chạy do mưa lớn.') : _t('Tạm ngừng chạy do gió mạnh.'))]), { urgent: true }); }
    if (W.eqkActive && !p.eqk) this.chain(W, [{ beep: true }, { gap: 200 }, pa('ただいま、地震のため、緊急停止いたしました。そのまま、しばらくお待ちください。', _t('Tàu dừng khẩn cấp do động đất. Xin quý khách ngồi yên chờ.'))], { urgent: true });
    if (!W.eqkActive && p.eqk) this.chain(W, mel(melHere()).concat([pa('安全が確認できましたので、運転を再開いたします。', _t('Đã xác nhận an toàn, tàu chạy lại.'))]));
    if (W.leadStopAt !== undefined && W.leadStopAt !== A.leadStop) { A.leadStop = W.leadStopAt; this.chain(W, mel(melHere()).concat([pa('前を走る列車で、急病のお客様が出たため、間隔をあけて運転しております。', _t('Tàu phía trước có hành khách bệnh, tàu giữ khoảng cách.'))])); }
  };
  GameAudio.prototype.stopAll = function () { this.cancelPlay(); this.silence(); };      // dừng hẳn mọi âm thanh đang/sắp phát: chuỗi thông báo, giọng đọc, melody, âm nền
  GameAudio.prototype.reset = function (W) { this.cancelPlay(); this.silence(); this.prev = {}; this.ann = {}; this.msgCount = W ? W.msgs.length : 0; this.lastResults = 0; this.lastMast = undefined; this.curW = W || null; this.persist = new Map(); this.bgB = null; };
  // ---- kênh phát thanh theo từng tàu: tàu không được ngồi buồng lái vẫn "phát ngầm" (tiếng tắt, thời gian vẫn trôi, phụ đề vẫn ghi); quay về thì phát nốt phần còn lại nếu còn ----
  GameAudio.prototype.estMs = function (st) {
    if (st.beep) return 1300; if (st.mel) { const seg = root.Melody && root.Melody.SEG[st.mel]; return seg ? Math.max(0, (seg[1] - seg[0] - (st.off || 0)) * 1000) : 0; }
    if (st.pa) return 500 + GameAudio.yomi(st.pa.ja).length * 150; return 0;
  };
  GameAudio.prototype.prevOf = function (W, T) { return { horn: T.horn, hornN: T.hornN, atc: T.atc, atcWarn: T.atcWarn, door: T.door, phase: T.phase, eqk: W.eqkActive, finished: T.finished, pw: T.pw, bk: T.bk, tun: false, rain: W.rainHere, dec: !!W.decision, fire: W.fireActive, wires: (W.wires || []).length, pa: W.paEvent }; };
  GameAudio.prototype.toBundle = function (W) {      // kênh đang phát thật → kênh ngầm (giữ phần đang dở: melody theo giây đã phát, PA đọc lại từ đầu, khoảng ngắt còn lại)
    const b = { W, ann: this.ann || {}, prev: this.prev || {}, msgCount: this.msgCount || 0, lastResults: this.lastResults || 0, jobs: this.jobs || [], v: null, nextGap: this.nextGap, at: performance.now() };
    if (this.busy && this.cur && !this.pz) this.pausePlay();
    const c = this.cur;
    if (this.busy && c) {
      if (c.kind === 'wait') b.v = { phase: 'gap', left: c.left !== undefined ? c.left : Math.max(0, c.due - performance.now()), st: c.st, job: c.job };
      else if (c.kind === 'mel') { const st = Object.assign({}, c.st, { off: c.off || 0 }); b.v = { phase: 'play', st, job: c.job, rem: this.estMs(st) }; }
      else b.v = { phase: 'play', st: c.kind === 'pa' ? Object.assign({}, c.st, { noLog: true }) : c.st, job: c.job, rem: this.estMs(c.st) };
    }
    this.cancelPlay(); return b;
  };
  GameAudio.prototype.fromBundle = function (b) {
    this.ann = b.ann; this.prev = b.prev; this.msgCount = b.msgCount; this.lastResults = b.lastResults; this.jobs = b.jobs; this.nextGap = b.nextGap; this.lastEnd = performance.now(); this.busy = false; this.cur = null;
    if (b.v) { const v = b.v; let job = v.job; if (!this.jobs.includes(job)) { job = { W: job.W, steps: [], ok: job.ok, born: performance.now() }; this.jobs.unshift(job); } job.steps.unshift(v.st); if (v.phase === 'gap') this.nextGap = v.left; }
    b.v = null; this.pump();
  };
  GameAudio.prototype.vtick = function (b, dt) {      // chạy ngầm kênh b thêm dt ms (không tiếng)
    for (let guard = 0; dt > 0 && guard < 60; guard++) {
      let v = b.v;
      if (!v) { const now = performance.now(), jobs = b.jobs; let job = jobs[0]; while (job && (!job.steps.length || (job.ok && !job.ok()) || now - job.born > 120000)) { jobs.shift(); job = jobs[0]; } if (!job) return;
        let st = job.steps.shift(); while (st && st.gap !== undefined) { b.nextGap = st.gap; st = job.steps.shift(); } if (!st) continue;
        v = b.v = { phase: 'gap', left: b.nextGap !== undefined ? b.nextGap : GAPMS, st, job }; b.nextGap = undefined; }
      if (v.phase === 'gap') { if (dt < v.left) { v.left -= dt; return; } dt -= v.left; if (v.job.ok && !v.job.ok()) { b.v = null; continue; } if (v.st.pa && !v.st.noLog) this.log(v.job.W, v.st.pa); v.phase = 'play'; v.rem = this.estMs(v.st); }
      if (v.phase === 'play') { if (dt < v.rem) { v.rem -= dt; return; } dt -= v.rem; b.v = null; }
    }
  };
  GameAudio.prototype.bgTick = function (W, T, dtMs) {      // tàu đang chạy nền: vẫn sinh các thông báo của nó (vào ga, mưa, động đất...) và cho chạy ngầm
    const b = W._aud; if (!b || !this.ready) return; const sv = { ann: this.ann, bgB: this.bgB };
    this.ann = b.ann; this.bgB = b; try { if (!W.mission) this.announce(W, T, b.prev); } finally { this.ann = sv.ann; this.bgB = sv.bgB; }
    b.prev = Object.assign(b.prev, this.prevOf(W, T)); b.msgCount = W.msgs.length; b.lastResults = T.results.length; this.vtick(b, dtMs);
  };
  GameAudio.prototype.switchTo = function (Wn, Tn) {
    const Wo = this.curW; if (Wo === Wn) return; if (Wo) Wo._aud = this.toBundle(Wo); else this.cancelPlay();
    this.curW = Wn; this.lastMast = undefined; this.prevSw = undefined; this.prevWt = undefined;
    let b = Wn._aud;
    if (!b) {      // tàu mới vào (buồng lái tàu khác): coi như đã chạy được một đoạn — không phát lời chào đầu chuyến; phần PA còn dở lần trước (nếu có) chạy tiếp theo thời gian đã trôi
      const fg = !!Wn.fgn; b = { W: Wn, ann: fg ? { start: true, nxt: Tn.k, apr: -1 } : {}, prev: fg ? this.prevOf(Wn, Tn) : {}, msgCount: Wn.msgs.length, lastResults: fg ? Tn.results.length : 0, jobs: [], v: null, at: performance.now() };
      const key = Wn.fgn && Wn.fgn.c && Wn.fgn.c.key, sv = key && this.persist && this.persist.get(key);
      if (sv) { this.persist.delete(key); const o = sv.b; for (const j of o.jobs) { j.W = Wn; j.ok = null; } if (o.v) { o.v.job.W = Wn; o.v.job.ok = null; } this.vtick(o, performance.now() - sv.at); b.jobs = o.jobs; b.v = o.v; b.nextGap = o.nextGap; }
    } else this.vtick(b, 0);
    Wn._aud = null; this.fromBundle(b);
  };
  GameAudio.prototype.park = function (W, key) {      // thế giới sắp bị bỏ (rời buồng lái tàu khác): cất phần phát thanh còn dở theo khoá tàu để lần sau vào lại phát nốt
    let b = null; if (this.curW === W) { b = this.toBundle(W); this.curW = null; } else b = W._aud || null;
    if (b && key) (this.persist || (this.persist = new Map())).set(key, { b, at: performance.now() }); W._aud = null;
  };
  root.GameAudio = GameAudio;
})(typeof window !== 'undefined' ? window : globalThis);
