# -*- coding: utf-8 -*-
# Trang nghiên cứu hai ga Shin-Osaka và Hakata (tuyến tsk): (1) hình người dùng vẽ; (2) sơ đồ gốc 配線略図.net vẽ lại từ số liệu, mỗi nét một mã;
# (3) bảng từng nét (ghi / dịch ngang / chữ X, độ lệch, độ dài, độ dốc, bán kính); (4) mô hình HIỆN TẠI trong game; (5) bố cục DỰ KIẾN theo mét thật (bản thảo, CHƯA áp dụng vào game).
# KHÔNG sửa game, KHÔNG nhúng/sửa SVG gốc (chỉ đọc văn bản bằng haisen_yam_aki.read_fig). Chạy: python -I -X utf8 tools/haisen_tsk_stations.py -> docs/data/haisen/tsk_stations_plan.html
import sys, os, json, math, html, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import haisen_yam_aki as H

ROOT = H.ROOT
OUT = os.path.join(ROOT, 'tsk_stations_plan.html')
M_U = 8.15                       # 1 đơn vị sơ đồ NGANG = 8,15 m [I] (sân ga 54 đơn vị = 441 m)
BLUE, RED, GRN, GREY, ORG = '#0b5cad', '#d12f2f', '#1b8a4b', '#8a96a3', '#d9822b'
ss = lambda u: (lambda v: v * v * (3 - 2 * v))(max(0.0, min(1.0, u)))
ADJ, ISL = 4.3, 10.7             # hai đường liền kề / hai đường kẹp sân ga đảo (m) [I], như các ga đã dựng
KLEN = 21.0                      # chiều dài ghi/đoạn dịch ngang tối thiểu = 21 × độ lệch (độ dốc lớn nhất 1:14), tối thiểu 90 m, như Omiya
XLEN_MIN = 18.0                  # chữ X: chiều dài tối thiểu = 18 × độ lệch (1:18), tối thiểu 120 m

# ------------------------------------------------------------------ cấu hình hai ga trong sơ đồ gốc
# lv: các mức ngang (y đơn vị sơ đồ) -> (tên đường, mét theo trục ngang, bắc ở trên)
ST = {
 'so': dict(name='Shin-Osaka', fig='tokaido/020_08.svg', pre='S', x0=0, x1=300, px0=59.2, px1=113.2,
            lv=[(18.2, 'T1', 0.0), (27.3, 'T2', ADJ), (45.6, 'T3', ADJ + ISL), (54.7, 'T4', 2 * ADJ + ISL), (73.0, 'T5', 2 * ADJ + 2 * ISL),
                (82.1, 'T6', 3 * ADJ + 2 * ISL), (100.3, 'T7', 3 * ADJ + 3 * ISL), (109.4, 'T8', 4 * ADJ + 3 * ISL)],
            extra=[(63.8, 'S1 (đường cụt giữa hai đường chính)'), (91.1, 'S2')]),
 'hk': dict(name='Hakata', fig='kyushu/010_01.svg', pre='K', x0=147, x1=330, px0=196.9, px1=250.9,
            lv=[(159.5, 'H1', 0.0), (177.9, 'H2', ISL), (196.9, 'H3', ISL + ADJ), (215.6, 'H4', 2 * ISL + ADJ), (225.1, 'H5', 2 * ISL + 2 * ADJ), (244.3, 'H6', 3 * ISL + 2 * ADJ)],
            extra=[(206.3, 'H3\' (đoạn ngang giữa)'), (234.5, 'M2 (đường chính phía nam ngoài ga)')]),
}


def ym(cfg, y):
    """đổi y đơn vị sơ đồ -> mét (nội suy tuyến tính giữa các mức)"""
    L = cfg['lv']
    if y <= L[0][0]: return L[0][2] + (y - L[0][0]) * (ISL / 18.3)
    for (ya, _, ma), (yb, _, mb) in zip(L, L[1:]):
        if y <= yb: return ma + (mb - ma) * (y - ya) / (yb - ya)
    return L[-1][2] + (y - L[-1][0]) * (ISL / 18.3)


# ------------------------------------------------------------------ đọc và phân loại nét của sơ đồ gốc
def analyse(key):
    cfg = ST[key]; fig = H.read_fig(os.path.join(ROOT, cfg['fig']))
    bl = [l for l in fig['L'] if l['c'] == H.BLUE and min(l['x1'], l['x2']) >= cfg['x0'] - 1 and min(l['x1'], l['x2']) <= cfg['x1']]
    hs, ds = {}, []
    for l in bl:
        if abs(l['y1'] - l['y2']) < .3: hs.setdefault(round(l['y1'], 1), []).append(sorted((l['x1'], l['x2'])))
        else: ds.append(dict(x1=l['x1'], y1=l['y1'], x2=l['x2'], y2=l['y2']))
    trk = {}
    for y, segs in hs.items():
        segs.sort(); m = [segs[0][:]]
        for a, b in segs[1:]:
            if a <= m[-1][1] + .6: m[-1][1] = max(m[-1][1], b)
            else: m.append([a, b])
        trk[y] = m

    def level(y):
        best = min(trk, key=lambda t: abs(t - y)) if trk else None
        return best if best is not None and abs(best - y) < 0.7 else None

    def endkind(x, y):
        t = level(y)
        if t is None: return 'D'
        for a, b in trk[t]:
            if a - .6 <= x <= b + .6:
                return 'T' if (a + .6 < x < b - .6) else 'E'
        return 'D'
    for d in ds:
        d['ka'], d['kb'] = endkind(d['x1'], d['y1']), endkind(d['x2'], d['y2'])
    # chữ X: hai nét chéo đối xứng
    used = set()
    for i, a in enumerate(ds):
        for j, b in enumerate(ds):
            if j <= i: continue
            if abs(a['x1'] - b['x2']) < .6 and abs(a['x2'] - b['x1']) < .6 and abs(a['y1'] - b['y1']) < .6 and abs(a['y2'] - b['y2']) < .6:
                a['xo'] = b['xo'] = len(used); used.add((i, j))
    ds.sort(key=lambda d: (min(d['x1'], d['x2']), min(d['y1'], d['y2'])))
    out = []; n = 0; seenx = {}
    for d in ds:
        xa, xb = sorted((d['x1'], d['x2']))
        if 'xo' in d:
            if d['xo'] in seenx: continue
            seenx[d['xo']] = 1
        n += 1
        code = cfg['pre'] + str(n)
        ya, yb = d['y1'], d['y2']
        dm = abs(ym(cfg, ya) - ym(cfg, yb))
        if 'xo' in d: kind = 'xo'
        elif d['ka'] == 'T' or d['kb'] == 'T': kind = 'sw'
        else: kind = 'bd'
        out.append(dict(code=code, kind=kind, xa=xa, xb=xb, ya=ya, yb=yb, dm=dm, L=(xb - xa) * M_U, d=d))
    return cfg, fig, trk, out


def lname(cfg, y):
    for (yy, nm, _) in cfg['lv']:
        if abs(yy - y) < .7: return nm
    for (yy, nm) in cfg['extra']:
        if abs(yy - y) < .7: return nm.split(' ')[0]
    return '%.1f' % y


def svg_orig(key, S=3.4, label=True):
    cfg, fig, trk, els = analyse(key)
    ys = [v for l in fig['L'] if l['c'] == H.BLUE for v in (l['y1'], l['y2']) if cfg['x0'] <= min(l['x1'], l['x2']) <= cfg['x1']]
    y0, y1 = min(ys) - 22, max(ys) + 22; x0, x1 = cfg['x0'] - 6, cfg['x1'] + 4
    W, Hh = (x1 - x0) * S, (y1 - y0) * S
    X = lambda x: (x - x0) * S; Y = lambda y: (y - y0) * S; o = []
    for gx in range(int(x0 // 20 * 20), int(x1) + 1, 20):
        o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#e8e8e8"/><text x="%.1f" y="10" font-size="9" fill="#999">%d</text>' % (X(gx), X(gx), Hh, X(gx) + 2, gx))
    for r in fig['R']:
        if r['x'] < x0 - 5 or r['x'] > x1 or r['w'] < 20: continue
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#e8eef6" stroke="#44607f" stroke-width="1.2"/>' % (X(r['x']), Y(r['y']), r['w'] * S, r['h'] * S))
    for l in fig['L']:
        if l['c'] != H.BLUE or not (cfg['x0'] - 1 <= min(l['x1'], l['x2']) <= cfg['x1']): continue
        diag = abs(l['x1'] - l['x2']) > 1.5 and abs(l['y1'] - l['y2']) > 1.5
        o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4" stroke-linecap="round"/>' % (X(l['x1']), Y(l['y1']), X(l['x2']), Y(l['y2']), RED if diag else BLUE))
    if label:
        for e in els:
            cx, cy = (e['xa'] + e['xb']) / 2, (e['ya'] + e['yb']) / 2
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#7a1010" text-anchor="middle" stroke="#fff" stroke-width="3" paint-order="stroke">%s</text>' % (X(cx), Y(cy) + 4, e['code']))
        for (yy, nm, _) in cfg['lv']:
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#0b3d78">%s</text>' % (X(x0 + 2), Y(yy) - 3, nm))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (W, Hh, W, Hh, ''.join(o))


def table_elements(key):
    cfg, fig, trk, els = analyse(key); r = []
    for e in els:
        kt = {'sw': 'ghi (có nhánh)', 'bd': 'dịch ngang / nối', 'xo': 'chữ X'}[e['kind']]
        a = (e['xa'] - cfg['px0']) * M_U; b = (e['xb'] - cfg['px0']) * M_U
        dm = e['dm']; L = e['L']
        sl = ('1:%.0f' % (L / (1.5 * dm))) if dm > .5 and L > 0 else '—'
        need = max(90, (XLEN_MIN if e['kind'] == 'xo' else KLEN) * dm)
        flag = 'ngắn' if (dm > .5 and L + 1 < need) else 'đạt'
        r.append('<tr><td><b>%s</b></td><td>%s</td><td>%s → %s</td><td>%.1f … %.1f</td><td>%+.0f … %+.0f</td><td>%.1f</td><td>%.0f</td><td>%s</td><td class="%s">%s%s</td></tr>' % (
            e['code'], kt, lname(cfg, e['ya']), lname(cfg, e['yb']), e['xa'], e['xb'], a, b, dm, L, sl, 'bad' if flag == 'ngắn' else 'ok', flag,
            (' (cần ≥ %.0f m)' % need) if flag == 'ngắn' else ''))
    return '<table><tr><th>Mã</th><th>Loại</th><th>Từ → đến</th><th>x (đơn vị sơ đồ)</th><th>m so với đầu tây sân ga</th><th>Độ lệch ngang (m)</th><th>Dài đo được (m)</th><th>Độ dốc lớn nhất</th><th>So với quy tắc</th></tr>' + ''.join(r) + '</table>'


# ------------------------------------------------------------------ mô hình hiện tại trong game
def game_data(code, name):
    js = r"""
global.window=global;require('./prototype/drive/data-lines.js');require('./prototype/drive/i18n.js');const Sim=require('./prototype/drive/sim.js');global.Sim=Sim;const L=require('./prototype/drive/layout.js');
const s=L.station('%s','down',0,false);const O=Sim.lineOf('tsk').stations.find(x=>x.en==='%s');
console.log(JSON.stringify({tracks:s.tracks.map(t=>({i:t.i,x:t.x,main:!!t.main,in0:t.in0,len:t.len,len2:t.len2,out0:t.out0,plain:t.plain,c:t.c})),plats:s.plats,xo:L.xovers(O,'down',false)}));""" % (code, name)
    r = subprocess.run(['node', '-e', js], cwd=os.path.join(ROOT, '..', '..', '..'), capture_output=True, text=True, encoding='utf-8')
    for ln in r.stdout.splitlines():
        if ln.startswith('{'): return json.loads(ln)
    raise SystemExit('không đọc được dữ liệu game: ' + r.stderr[-400:])


def svg_game(gd):
    xs = [t['x'] for t in gd['tracks']] + [t['plain'] for t in gd['tracks']]
    top = max(xs) + 12; bot = min(xs) - 12
    SX, SY = 0.6, 6.0; xa, xb = -1500, 1500
    P = lambda x, y: ((x - xa) * SX, (top - y) * SY)
    Wd, Hd = (xb - xa) * SX, (top - bot) * SY; o = []
    for gx in range(xa, xb + 1, 250):
        px = P(gx, 0)[0]; o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#ececec"/><text x="%.1f" y="11" font-size="10" fill="#999">%d m</text>' % (px, px, Hd, px + 2, gx))
    def xt(t, z):
        if t.get('in0') is None: return t['x']
        l2 = t.get('len2') or t['len']
        w = ss((z + t['in0']) / t['len']) - ss((z - t['out0']) / l2)
        return t['plain'] + (t['x'] - t['plain']) * w
    for k, t in enumerate(gd['tracks']):
        pts = ['%.1f,%.1f' % P(xm, xt(t, xm - 420)) for xm in range(xa, xb + 1, 10)]
        o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (' '.join(pts), BLUE, 3.6 if t['main'] else 2.4))
        o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#0b3d78">T%d%s</text>' % (P(xb - 70, 0)[0], P(0, t['x'])[1] - 3, k + 1, ' (chính)' if t['main'] else ''))
    for p in gd['plats']:
        x1, y1 = P(0, p['xa']); x2, y2 = P(441, p['xb'])
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#e8eef6" stroke="#44607f" stroke-width="1.2"/>' % (x1, min(y1, y2), x2 - x1, abs(y2 - y1)))
    mains = [t for t in gd['tracks'] if t['main']]
    if len(mains) == 2:
        ya_, yb_ = mains[0]['x'], mains[1]['x']
        for x in gd['xo']:
            z = x['z'] + 420; a = P(z, ya_); b = P(z + 150, yb_); c = P(z, yb_); d = P(z + 150, ya_)
            o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4"/><line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4"/>' % (a[0], a[1], b[0], b[1], RED, c[0], c[1], d[0], d[1], RED))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block;min-width:1000px;width:100%%;height:auto">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


# ------------------------------------------------------------------ bố cục DỰ KIẾN (theo hình người dùng vẽ), mét thật; x = 0 ở đầu tây sân ga, sân ga dài 441 m
QW, QE = -60, 501            # đầu tây / đầu đông các đường sân ga: cách sân ga 60 m (như Omiya, Yamagata)
PLEN = 441


def cv(xa, xb, ya, yb, n=40): return [(xa + (xb - xa) * i / n, ya + (yb - ya) * ss(i / n)) for i in range(n + 1)]


def plan_so():
    Y = dict(T1=0.0, T2=ADJ, T3=ADJ + ISL, T4=2 * ADJ + ISL, T5=2 * ADJ + 2 * ISL, T6=3 * ADJ + 2 * ISL, T7=3 * ADJ + 3 * ISL, T8=4 * ADJ + 3 * ISL)
    seg = []   # (mã, loại, x1, x2, y1, y2, màu) ; loại: L đường thẳng, S ghi, B dịch ngang, X chữ X
    L = lambda c, x1, x2, y: seg.append((c, 'L', x1, x2, y, y, BLUE))
    S = lambda c, x1, x2, y1, y2: seg.append((c, 'S', x1, x2, y1, y2, RED))
    B = lambda c, x1, x2, y1, y2: seg.append((c, 'B', x1, x2, y1, y2, BLUE))
    L('T4', -1100, 1600, Y['T4']); L('T5', -1100, 1600, Y['T5'])
    XL = 200
    seg.append(('XW', 'X', -920, -920 + XL, Y['T4'], Y['T5'], RED)); seg.append(('XW', 'X', -920, -920 + XL, Y['T5'], Y['T4'], RED))
    # bắc: T4 -> T3 -> {T1, T2}
    S('W1', -525, -435, Y['T4'], Y['T3']); L('T3', -435, 936, Y['T3'])
    S('W2', -375, QW, Y['T3'], Y['T1']); S('W3', -285, QW, Y['T3'], Y['T2'])
    L('T1', QW, QE, Y['T1']); L('T2', QW, 651, Y['T2'])
    # nam: T5 -> T7 -> {T6, T8}
    S('W4', -660, -345, Y['T5'], Y['T7']); L('T7', -345, 786, Y['T7'])
    S('W5', -285, QW, Y['T7'], Y['T6']); S('W6', -150, QW, Y['T7'], Y['T8'])
    L('T6', QW, QE, Y['T6']); L('T8', QW, QE, Y['T8'])
    # đông
    S('E1', QE, QE + 90, Y['T1'], Y['T2']); S('E2', 651, 876, Y['T2'], Y['T3']); S('E3', 936, 1026, Y['T3'], Y['T4'])
    S('E4', QE, QE + 90, Y['T8'], Y['T7']); S('E5', QE, QE + 225, Y['T6'], Y['T7']); S('E6', 786, 1101, Y['T7'], Y['T5'])
    seg.append(('XE', 'X', 1170, 1170 + XL, Y['T4'], Y['T5'], RED)); seg.append(('XE', 'X', 1170, 1170 + XL, Y['T5'], Y['T4'], RED))
    plats = [(-(1.75 + 7.2), -1.75, 'P1'), (Y['T2'] + 1.75, Y['T3'] - 1.75, 'P2'), (Y['T4'] + 1.75, Y['T5'] - 1.75, 'P3'), (Y['T6'] + 1.75, Y['T7'] - 1.75, 'P4'), (Y['T8'] + 1.75, Y['T8'] + 1.75 + 7.2, 'P5')]
    names = [(nm, y) for nm, y in Y.items()]
    return dict(seg=seg, plats=plats, names=names, x0=-1100, x1=1600, W='Tokyo', E='Hakata', dirs={'T1': 1, 'T2': 1, 'T3': 1, 'T4': 1, 'T5': -1, 'T6': -1, 'T7': -1, 'T8': -1})


def plan_hk():
    Y = dict(T1=0.0, T2=ISL, T3=ISL + ADJ, T4=2 * ISL + ADJ, T5=2 * ISL + 2 * ADJ)
    LOW = Y['T3'] + ADJ                  # đường chính phía nam ngoài ga (đường lên đi Shin-Osaka, phía đông)
    seg = []
    L = lambda c, x1, x2, y: seg.append((c, 'L', x1, x2, y, y, BLUE))
    S = lambda c, x1, x2, y1, y2: seg.append((c, 'S', x1, x2, y1, y2, RED))
    L('T2', -1100, 966, Y['T2']); L('T3', -1100, 1600, Y['T3'])
    seg.append(('XW', 'X', -555, -435, Y['T2'], Y['T3'], RED)); seg.append(('XW', 'X', -555, -435, Y['T3'], Y['T2'], RED))
    S('W1', -285, QW, Y['T2'], Y['T1']); S('W2', -285, QW, Y['T3'], Y['T4']); S('W3', -375, QW, Y['T3'], Y['T5'])
    L('T1', QW, QE, Y['T1']); L('T4', QW, QE, Y['T4']); L('T5', QW, QE, Y['T5'])
    B = lambda c, x1, x2, y1, y2: seg.append((c, 'B', x1, x2, y1, y2, BLUE))
    S('E1', QE, QE + 225, Y['T1'], Y['T2']); S('E2', QE, QE + 225, Y['T4'], Y['T3']); B('E3', QE, QE + 225, Y['T5'], LOW)      # E3 KHÔNG phải ghi: đường chính chiều lên (M2) uốn xuống thành T5
    L('M2', QE + 225, 1600, LOW)
    seg.append(('XE', 'X', 786, 906, Y['T3'], LOW, RED)); seg.append(('XE', 'X', 786, 906, LOW, Y['T3'], RED))
    S('E4', 966, 1056, Y['T2'], Y['T3']); S('E5', 1116, 1236, Y['T3'], LOW)
    plats = [(Y['T1'] + 1.75, Y['T2'] - 1.75, 'P1'), (Y['T3'] + 1.75, Y['T4'] - 1.75, 'P2'), (Y['T5'] + 1.75, Y['T5'] + 1.75 + 7.2, 'P3')]
    names = [(nm, y) for nm, y in Y.items()] + [('M2', LOW)]
    return dict(seg=seg, plats=plats, names=names, x0=-1100, x1=1600, W='Shin-Osaka', E='Kagoshima-Chuo', dirs={'T1': 1, 'T2': 1, 'T3': -1, 'T4': -1, 'T5': -1})


def svg_plan(pl, SXs=0.62, SY=9.0):
    ys = [s[4] for s in pl['seg']] + [s[5] for s in pl['seg']]
    ya, yb = min(ys) - 16, max(ys) + 16; xa, xb = pl['x0'], pl['x1']
    P = lambda x, y: ((x - xa) * SXs, (y - ya) * SY)
    Wd, Hd = (xb - xa) * SXs, (yb - ya) * SY; o = []
    for gx in range(xa, xb + 1, 100):
        px = P(gx, 0)[0]; o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#ececec"/>' % (px, px, Hd))
        if gx % 200 == 0: o.append('<text x="%.1f" y="11" font-size="10" fill="#999">%d m</text>' % (px + 2, gx))
    for (a, b, nm) in pl['plats']:
        x1, y1 = P(0, a); x2, y2 = P(PLEN, b)
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#e8eef6" stroke="#44607f" stroke-width="1.2"/><text x="%.1f" y="%.1f" font-size="11" fill="#44607f" text-anchor="middle">%s (441 m)</text>' % (x1, y1, x2 - x1, y2 - y1, (x1 + x2) / 2, (y1 + y2) / 2 + 4, nm))
    for (c, k, x1, x2, y1, y2, col) in pl['seg']:
        if k in ('S', 'B'): pts = cv(x1, x2, y1, y2)
        else: pts = [(x1, y1), (x2, y2)]
        w = 3.4 if c in ('T4', 'T5', 'T2', 'T3') else 2.6
        o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round"/>' % (' '.join('%.1f,%.1f' % P(x, y) for x, y in pts), col, w))
        if k in ('S', 'B'):
            mx, my = (x1 + x2) / 2, (y1 + y2) / 2
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#7a1010" text-anchor="middle" stroke="#fff" stroke-width="3" paint-order="stroke">%s</text>' % (P(mx, my)[0], P(mx, my)[1] - 5, c))
        if k == 'X' and y1 < y2:
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#7a1010" text-anchor="middle">%s</text>' % (P((x1 + x2) / 2, (y1 + y2) / 2)[0], P(0, min(y1, y2))[1] - 6, c))
    ylev = dict(pl['names'])
    for nm, dr in pl.get('dirs', {}).items():       # mũi tên chiều chạy của từng đường sân ga (theo hình người dùng vẽ): ► hướng đông (xuống), ◄ hướng tây (lên)
        xc, yc = P(PLEN / 2, ylev[nm]); a = 9 * dr
        o.append('<polygon points="%.1f,%.1f %.1f,%.1f %.1f,%.1f" fill="#0a7bff" stroke="#fff" stroke-width="1"/>' % (xc + a, yc, xc - a, yc - 7, xc - a, yc + 7))
    for (nm, y) in pl['names']:
        o.append('<text x="4" y="%.1f" font-size="11" font-weight="bold" fill="#0b3d78">%s</text>' % (P(0, y)[1] - 3, nm))
    o.append('<text x="%.1f" y="%.1f" font-size="12" fill="#555">◄ %s</text><text x="%.1f" y="%.1f" font-size="12" fill="#555" text-anchor="end">%s ►</text>' % (6, Hd - 6, pl['W'], Wd - 6, Hd - 6, pl['E']))
    for gx, lab in ((0, 'đầu tây sân ga = 0'), (PLEN, 'cuối sân ga = 441')):
        px = P(gx, 0)[0]; o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#44607f" stroke-dasharray="3 4"/><text x="%.1f" y="22" font-size="10" fill="#44607f">%s</text>' % (px, px, Hd, px + 3, lab))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block;min-width:1100px;width:100%%;height:auto">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


def table_plan(pl):
    r = []
    for (c, k, x1, x2, y1, y2, col) in pl['seg']:
        if k == 'L': continue
        if k == 'X' and y1 > y2: continue
        d = abs(y2 - y1); Ln = x2 - x1
        if k == 'X': need = max(120, XLEN_MIN * d); kt = 'chữ X'
        else: need = max(90, KLEN * d); kt = 'dịch ngang (không phải ghi)' if k == 'B' else 'ghi'
        sl = 1.0 / (1.5 * d / Ln) if d > 0 and k != 'X' else Ln / d
        R = Ln * Ln / (6 * d) if k != 'X' else float('nan')
        ok = Ln + .5 >= need
        r.append('<tr><td><b>%s</b></td><td>%s</td><td>%+.0f … %+.0f</td><td>%.1f</td><td>%.0f</td><td>1:%.0f</td><td>%s</td><td class="%s">%s</td></tr>' % (
            c, kt, x1, x2, d, Ln, sl, ('%.0f' % R) if R == R else '—', 'ok' if ok else 'bad', 'đạt' if ok else 'ngắn (cần ≥ %.0f)' % need))
    return '<table><tr><th>Mã</th><th>Loại</th><th>x (m, 0 = đầu tây sân ga)</th><th>Độ lệch ngang (m)</th><th>Dài (m)</th><th>Độ dốc lớn nhất</th><th>Bán kính nhỏ nhất (m)</th><th>Quy tắc</th></tr>' + ''.join(r) + '</table>'


CSS = '''body{font:14px/1.55 system-ui,sans-serif;margin:16px;color:#111;background:#fff}h1{font-size:20px}h2{font-size:17px;margin-top:34px;border-top:2px solid #cfd8e3;padding-top:10px}h3{font-size:14px;margin:14px 0 4px}
.scroll{overflow:auto;max-width:100%}table{border-collapse:collapse;margin:8px 0;font-size:12.5px}td,th{border:1px solid #ccd;padding:3px 7px;vertical-align:top}th{background:#eef2f7}
.note{color:#444;max-width:1100px}.ok{color:#1b7a3c}.bad{color:#b02020;font-weight:bold}code{background:#f1f3f6;padding:0 3px}img.sk{border:1px solid #ccd;max-width:100%;image-rendering:auto}.q li{margin:4px 0}'''


def section(key, title, sketch_png, plan_fn, game_code, sketch_notes, diff_notes, qs):
    cfg = ST[key]; pl = plan_fn()
    h = ['<h2>%s</h2>' % title]
    h.append('<h3>A. Hình bạn vẽ</h3><img class="sk" src="shots/%s" width="%d" alt="hình người dùng vẽ">' % (sketch_png, 900))
    h.append('<h3>B. Đọc hình bạn vẽ (từng nét)</h3><ol>' + ''.join('<li>%s</li>' % s for s in sketch_notes) + '</ol>')
    h.append('<h3>C. Sơ đồ gốc 配線略図.net (<code>%s</code>), mỗi nét một mã (đỏ = nét chéo, xanh = đường thẳng)</h3><div class="scroll">%s</div>' % (cfg['fig'], svg_orig(key)))
    h.append('<h3>D. Bảng từng nét của sơ đồ gốc (độ lệch ngang theo mét: hai đường liền kề 4,3 m, hai đường kẹp sân ga đảo 10,7 m)</h3>' + table_elements(key))
    h.append('<h3>E. Hình bạn vẽ so với sơ đồ gốc</h3><ul>' + ''.join('<li>%s</li>' % s for s in diff_notes) + '</ul>')
    gd = game_data(game_code, cfg['name'])
    h.append('<h3>F. Hiện tại trong game (mã <code>%s</code>)</h3><div class="scroll">%s</div>' % (game_code, svg_game(gd)))
    h.append('<h3>G. DỰ KIẾN: bố cục theo hình bạn vẽ, đổi sang mét thật</h3><p class="note"><b>Quy tắc dựng (như Omiya):</b> khoảng ngang 4,3 m (liền kề) / 10,7 m (kẹp sân ga đảo); ghi và đoạn dịch ngang dài ≥ 21 × độ lệch (độ dốc lớn nhất 1:14, tối thiểu 90 m), chữ X dài ≥ 18 × độ lệch (tối thiểu 120 m); đường sân ga bắt đầu/kết thúc cách sân ga 60 m; hai ghi liên tiếp cách nhau ≥ 60 m. Hình dạng đường cong là đường cong S (smoothstep). [I]</p><div class="scroll">%s</div>' % svg_plan(pl))
    h.append('<h3>H. Kiểm tra từng ghi của bố cục dự kiến</h3>' + table_plan(pl))
    h.append('<h3>I. Điều cần bạn xác nhận</h3><ol class="q">' + ''.join('<li>%s</li>' % q for q in qs) + '</ol>')
    return '\n'.join(h)


def main():
    so_notes = [
        '<b>8 đường T1–T8, 5 sân ga</b> (P1 phía bắc T1; P2 giữa T2 và T3; P3 giữa T4 và T5; P4 giữa T6 và T7; P5 phía nam T8). Hai đường chính là <b>T4 (xuống, phía bắc) và T5 (lên, phía nam), kẹp sân ga P3 ở giữa</b>, chạy thẳng suốt từ mép tây tới mép đông.',
        '<b>Phía tây (hướng Tokyo):</b> một chữ X giữa T4 và T5; phía bắc: T4 → T3 (ghi ngắn), rồi T3 rẽ lên T1 và T2 (hai nét chéo song song, T1 xuất phát xa hơn); phía nam: T5 → T7 (nét chéo dài, hai khoảng), rồi T7 rẽ lên T6 (một khoảng) và rẽ xuống T8 (một đoạn ngắn).',
        '<b>Phía đông (hướng Hakata):</b> phía bắc nhập nối tiếp: T1 → T2 → T3 → T4; phía nam: T8 → T7 và T6 → T7, rồi T7 → T5; sau đó một chữ X giữa T4 và T5 và hai đường chính chạy thẳng tới mép phải.',
        '<b>Mũi tên tam giác của từng đường (chiều chạy khi vào ga):</b> T1, T2, T3, T4 hướng đông ► (xuống, đi về phía Hakata); T5, T6, T7, T8 hướng tây ◄ (lên, đi về phía Tokyo). Hợp quy tắc chạy bên trái. Mỗi mũi tên đi kèm một vạch dừng đứng gần giữa sân ga.',
    ]
    so_diff = [
        '<b>Khớp với sơ đồ gốc:</b> số đường (8), số sân ga (5), vị trí hai đường chính kẹp P3, cụm ba nét chéo phía bắc phía tây (S-W: T4→T3→{T1,T2}), nét chéo dài T5→T7 phía tây.',
        '<b>Sơ đồ gốc có HAI chữ X ở phía tây</b> (x ≈ 9,8 và 39,4 đơn vị, cách nhau khoảng 240 m) giữa T4 và T5; hình bạn vẽ chỉ có một.',
        '<b>T6 ở sơ đồ gốc không rẽ từ T7:</b> đầu tây của T6 tựa trực tiếp vào nét chéo T5→T7 (ở x = 34,4); hình bạn vẽ cho T6 rẽ ra từ T7 bằng một nét riêng (đơn giản hóa, đổi nhẹ thứ tự ghi).',
        '<b>Phía đông, khác hẳn:</b> trong sơ đồ gốc <b>hai đường chính T4 và T5 KHÔNG chạy tới Hakata</b>. T4 và T5 là đường của Tokaido, kết thúc ở đường cụt ngay sau ga (S1 ở y = 63,8 dài 560 m, và T5 tới x = 231); đường đi tiếp sang Sanyo (Shin-Kobe, Hakata) là <b>T6 và T7</b> (kẹp sân ga P4), có chữ X riêng ở x ≈ 275. T3 nhập T6 qua một nét chéo dài 20 đơn vị. Hình bạn vẽ đã đơn giản hóa: coi T4/T5 là đường chính suốt từ Tokyo sang Hakata, các đường còn lại nhập nối tiếp vào hai đường chính.',
        '<b>Các chi tiết sơ đồ gốc không có trong hình bạn vẽ:</b> hai đường cụt S1 (y = 63,8) và S2 (y = 91,1), chữ X nhỏ S-X giữa S1 và T5 (x ≈ 152–157), nét chéo T5 → T7 thứ hai ở phía đông (x ≈ 142–157, vắt qua T6).',
    ]
    so_q = [
        '<b>Đã chốt (3/12/2026):</b> lấy hình bạn vẽ làm chuẩn (T4, T5 là hai đường chính chạy suốt tới Hakata; bỏ hai đường cụt S1, S2); một chữ X ở phía tây; giữ quy tắc ghi dài (21 × độ lệch) để không làm cua gắt; không cần quan tâm vạch đứng cạnh mũi tên.',
    ]
    hk_notes = [
        '<b>5 đường T1–T5, 3 sân ga</b> (P1 giữa T1 và T2; P2 giữa T3 và T4; P3 phía nam T5). Hai đường chính là <b>T2 (xuống, phía bắc) và T3 (lên, phía nam), liền kề nhau</b> (không có sân ga giữa), chạy thẳng suốt.',
        '<b>Phía tây (hướng Shin-Osaka):</b> một chữ X giữa T2 và T3; T1 rẽ lên từ T2; T4 và T5 cùng rẽ xuống từ T3 (T5 xuất phát xa hơn, hai nét chéo song song).',
        '<b>Phía đông (hướng Kagoshima-Chuo):</b> T1 nhập T2; T2 nhập T3 (E4); <b>T4 nhập T3 (E2)</b>; <b>E3 không phải ghi: đường chính chiều lên (M2) uốn xuống thành T5</b>, nên T5 là đường chính chiều lên khi vào ga; sau đó một chữ X (XE) giữa hai đường chính, rồi một ghi chéo đơn E5 (渡り線) từ đường chính bắc sang nam; hai đường chính chạy tới mép phải. <b>Tàu chiều lên về Shin-Osaka đi qua XE hoặc E5 để sang T3 hoặc vào T4, T5; T3 là đường chính chiều lên tiếp nối ở phía tây sau khi rời Hakata</b> (bạn xác nhận 3/12/2026).',
        '<b>Mũi tên tam giác của từng đường (chiều chạy khi vào ga):</b> T1 và T2 hướng đông ► (đi về phía Kagoshima-Chuo), T3, T4 và T5 hướng tây ◄ (đi về phía Shin-Osaka). Mỗi mũi tên đi kèm một vạch dừng đứng gần giữa sân ga.',
    ]
    hk_diff = [
        '<b>Sơ đồ gốc có 6 đường H1–H6, hình bạn vẽ chỉ có 5:</b> thiếu H6 (y = 244,3), đường phía nam sân ga P3. H6 chỉ là đường cụt ngắn (đầu tây ở x = 221,6, tức chỉ dài ~240 m trên sân ga P3) rẽ nhập đường chính phía nam ở phía đông. Mã hiện tại của game cho Hakata là <code>3-6-0</code> (6 đường); sơ đồ ở trên cũng cho ra 6.',
        '<b>Khoảng cách hai đường chính:</b> sơ đồ gốc vẽ H2 và H3 cách 19 đơn vị (cùng cỡ với hai đường kẹp sân ga) dù <b>không có sân ga giữa</b>; ngoài đời hai đường song song chỉ cần 4,3 m. Tôi dùng 4,3 m [I], hình bạn vẽ cũng cho liền kề.',
        '<b>Phía đông, thứ tự nhập:</b> đã thống nhất theo hình bạn vẽ và lời bạn giải thích (3/12/2026): T4 nhập T3, đường chính chiều lên uốn xuống thành T5 (E3 là dịch ngang, không phải ghi), tàu chiều lên sang T3 hoặc T4, T5 qua XE hoặc E5. Sơ đồ gốc cho H3, H4, H5, H6 nhập đường chính phía nam, khác ở T3 và T4.',
        '<b>Khớp:</b> chữ X phía tây giữa hai đường chính, một chữ X phía đông giữa hai đường chính kèm một ghi chéo đơn ngay sau (sơ đồ gốc: X ở x ≈ 276–285 và nét chéo đơn ở x = 300–310), ba sân ga đảo.',
        '<b>Ngoài phạm vi:</b> sơ đồ gốc còn có đoạn rẽ vào Cơ sở Hakata (博多総合車両所) và tuyến Hakata-Minami từ khoảng x = 355 trở đi (khoảng 800 m sau ga); hình bạn vẽ không có, game hiện cũng không có.',
    ]
    hk_q = [
        '<b>Đã chốt (3/12/2026):</b> giữ 5 đường (bỏ H6); giữ quy tắc ghi dài; phía đông theo hình bạn vẽ (T4 nhập T3, E3 là đường chính chiều lên uốn xuống thành T5, tàu chiều lên sang T3/T4/T5 qua XE hoặc E5); bỏ đoạn rẽ vào cơ sở Hakata và tuyến Hakata-Minami; không cần quan tâm vạch đứng cạnh mũi tên. Mã bố cục của game đổi từ <code>3-6-0</code> sang một mã 5 đường.',
    ]
    h = ['<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ga Shin-Osaka và Hakata: phân tích và bố cục dự kiến</title><style>' + CSS + '</style></head><body>']
    h.append('<h1>Ga Shin-Osaka và Hakata (tuyến Tokaido – Sanyo – Kyushu): phân tích và bố cục dự kiến</h1>')
    h.append('<p class="note">Nguồn: <b>配線略図.net</b> (CC BY 4.0, https://www.haisenryakuzu.net/), các hình <code>tokaido/020_08</code> (Shin-Osaka) và <code>kyushu/010_01</code> (Hakata); vẽ lại từ số liệu, không nhúng SVG gốc. 1 đơn vị sơ đồ ngang = 8,15 m [I]; khoảng ngang theo mét: 4,3 m (liền kề) / 10,7 m (kẹp sân ga) [I]. Hình ở mục A do bạn vẽ (2/12/2026). Mọi bố cục ở mục G là <b>bản thảo, chưa áp dụng vào game</b>. Tạo bởi <code>tools/haisen_tsk_stations.py</code>.</p>')
    h.append(section('so', '1. Ga Shin-Osaka', 'user_shinosaka.png', plan_so, '5-8-0', so_notes, so_diff, so_q))
    h.append(section('hk', '2. Ga Hakata', 'user_hakata.png', plan_hk, '3-6-0', hk_notes, hk_diff, hk_q))
    h.append('</body></html>')
    open(OUT, 'w', encoding='utf-8').write('\n'.join(h))
    print('ok', OUT, os.path.getsize(OUT))


if __name__ == '__main__': main()
