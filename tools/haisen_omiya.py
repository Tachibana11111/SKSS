# -*- coding: utf-8 -*-
# Trang nghiên cứu ga Omiya (Tohoku Shinkansen): từ ghi phía tây tới hết đoạn ghi rẽ sang Joetsu/Hokuriku.
# (1) sơ đồ gốc 配線略図.net (CC BY 4.0) vẽ lại từ số liệu: hình tohoku/010_02 và joetsu/010_01 (cùng một ga, vẽ theo hai trục khác nhau), mỗi nét một mã;
# (2) bảng phân tích từng nét; (3) mô hình HIỆN TẠI trong game (mã 3-6-0); (4) bố cục DỰ KIẾN theo mét thật (bản thảo, CHƯA áp dụng vào game).
# KHÔNG sửa game, KHÔNG nhúng/sửa SVG gốc (chỉ đọc văn bản bằng haisen_yam_aki.read_fig). Chạy: python -X utf8 tools/haisen_omiya.py -> docs/data/haisen/omiya_plan.html
import sys, os, json, math, html, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import haisen_yam_aki as H

ROOT = H.ROOT
OUT = os.path.join(ROOT, 'omiya_plan.html')
M_U = 8.15                       # 1 đơn vị sơ đồ NGANG = 8,15 m [I]
PX0 = 73.8                       # x đầu tây sân ga trong hình tohoku/010_02
BLUE, RED, GRN, GREY = '#0b5cad', '#d12f2f', '#1b8a4b', '#8a96a3'
m_of = lambda x: (x - PX0) * M_U
ss = lambda u: (lambda v: v * v * (3 - 2 * v))(max(0.0, min(1.0, u)))

# ---------------------------------------------------------------- mã từng nét của hình tohoku/010_02 (khung gốc của hình)
# (mã, loại, [(x1,y1,x2,y2), ...], mô tả)   loại: trk = đường thẳng, sw = đoạn chéo là GHI (có đường thẳng đi tiếp), bd = đoạn chéo chỉ là dịch ngang (không có nhánh), xo = chữ X (ghi chéo kép), fo = giao cắt không có ghi
EL = [
 ('A1', 'trk', [(0, 118.6, 14.8, 118.6)], 'Đường chính XUỐNG từ phía Ueno vào ga (y 118,6), cách đường lên 18,2 đơn vị (≈ 4,3 m [I])'),
 ('A2', 'trk', [(0, 136.8, 250.9, 136.8), (250.9, 136.8, 285.4, 136.8), (285.4, 136.8, 565.8, 136.8)], 'Đường chính LÊN T5: chạy thẳng suốt từ mép tây tới hết hình, không có ghi nào rẽ ra khỏi nó ở giữa (các ghi rẽ nằm bên ngoài)'),
 ('W1', 'bd', [(14.8, 118.6, 24.6, 118.6 - 18.3)], 'Đường xuống dịch ngang lên phía bắc sang T2 (80 m): chỉ một đoạn chéo, KHÔNG có nhánh nên không phải ghi mà là đoạn uốn/dịch ngang [I]'),
 ('T2', 'trk', [(24.6, 100.3, 167.0, 100.3)], 'T2: đường chính xuống trong ga, kề phía nam sân ga đảo P1'),
 ('W2', 'sw', [(39.4, 100.3, 49.2, 82.1)], 'Ghi: T2 → T1 (T1 là đường ngoài phía bắc, kề phía bắc sân ga P1), 80 m'),
 ('T1', 'trk', [(49.2, 82.1, 172.2, 82.1)], 'T1: đường phía bắc nhất'),
 ('W3', 'sw', [(29.5, 136.8, 44.3, 109.4)], 'Ghi: đường chính lên T5 → T3, đoạn chéo dài 121 m (lệch 1,5 khoảng = 27,4 đơn vị)'),
 ('T3', 'trk', [(44.3, 109.4, 142.7, 109.4)], 'T3: đường phía bắc của sân ga đảo P2; nhận tàu từ cả T5 (W3) lẫn T2 (W6)'),
 ('W6', 'sw', [(64.0, 100.3, 68.9, 109.4)], 'Ghi: T2 → T3 (41 m, hai đường liền kề nhau)'),
 ('W4', 'sw', [(44.3, 136.8, 54.1, 155.0)], 'Ghi: T5 → T6 (T6 là đường phía nam nhất, kề phía nam sân ga P3), 80 m'),
 ('T6', 'trk', [(54.1, 155.0, 255.8, 155.0)], 'T6: đường phía nam; sau ga là L4, tiếp tục tới chỗ cầu vượt sang Joetsu (JU)'),
 ('W5', 'sw', [(59.0, 136.8, 64.0, 127.7)], 'Ghi: T5 → T4 (41 m, hai đường liền kề)'),
 ('T4', 'trk', [(64.0, 127.7, 142.7, 127.7)], 'T4: đường phía nam của sân ga đảo P2'),
 ('E1', 'sw', [(142.7, 109.4, 147.6, 100.3)], 'Ghi: T3 nhập lại vào T2 (41 m)'),
 ('E2', 'sw', [(142.7, 127.7, 147.6, 136.8)], 'Ghi: T4 nhập lại vào T5 (41 m)'),
 ('E3', 'bd', [(167.0, 100.3, 177.1, 118.6)], 'T2 dịch ngang xuống phía nam thành L2 (đường Tohoku xuống ngoài ga), 82 m, không có nhánh [I]'),
 ('E4', 'bd', [(172.2, 82.1, 182.0, 100.3)], 'T1 dịch ngang xuống phía nam thành L1 (đường Joetsu xuống ngoài ga), 80 m, không có nhánh [I]'),
 ('L2', 'trk', [(177.1, 118.6, 260.8, 118.6), (260.8, 118.6, 290.3, 118.6), (290.3, 118.6, 565.8, 118.6)], 'L2: đường Tohoku XUỐNG ngoài ga (đi Utsunomiya), thẳng suốt'),
 ('L1', 'trk', [(182.1, 100.3, 265.7, 100.3)], 'L1: đường xuống đi Joetsu/Hokuriku, tới JD thì rẽ lên phía bắc'),
 ('XA', 'xo', [(187.0, 100.3, 196.8, 118.6), (196.8, 100.3, 187.0, 118.6)], 'Chữ X (ghi chéo kép, 80 m): giữa L1 và L2'),
 ('XB', 'xo', [(187.0, 136.8, 196.8, 155.0), (196.8, 136.8, 187.0, 155.0)], 'Chữ X: giữa L3 (= T5) và L4 (= T6)'),
 ('XC', 'xo', [(201.7, 118.6, 211.6, 136.8), (211.6, 118.6, 201.7, 136.8)], 'Chữ X: giữa L2 và L3, hai đường chính Tohoku'),
 ('SA', 'sw', [(216.5, 118.6, 226.3, 100.3)], 'Ghi chéo đơn: L2 ↔ L1 (một đường chéo, không có chữ X)'),
 ('SB', 'sw', [(216.5, 136.8, 226.3, 155.0)], 'Ghi chéo đơn: L3 ↔ L4'),
 ('JD', 'bd', [(265.7, 100.3, 275.5, 82.1)], 'L1 rời hình lên phía bắc: đường XUỐNG đi Joetsu (nhãn gốc 上越新幹線 熊谷方)'),
 ('JU', 'fo', [(255.8, 155.0, 295.2, 82.1)], 'T6/L4 chạy chéo 321 m lên phía bắc, CẮT NGANG L3, L2 (và vị trí cũ của L1) mà không có ghi hay chữ X ở chỗ cắt, các đường bị cắt không bị ngắt tại điểm giao: đường LÊN đi Joetsu vượt khác mức qua hai đường chính Tohoku [I: 立体交差]'),
]
PLAT = [(73.8, 87.0, 54.1, 8.2, 'P1'), (73.8, 114.4, 54.1, 8.2, 'P2'), (73.8, 141.8, 54.1, 8.2, 'P3')]
TRK_NAMES = {82.1: 'T1', 100.3: 'T2', 109.4: 'T3', 127.7: 'T4', 136.8: 'T5', 155.0: 'T6'}


def svg_orig(f, dx, dy, x0, x1, y0, y1, S, label=False, title=''):
    fig = H.read_fig(os.path.join(ROOT, f)); o = []; W = (x1 - x0) * S; Hh = (y1 - y0) * S
    X = lambda x: (x + dx - x0) * S
    Y = lambda y: (y + dy - y0) * S
    for gx in range(int(x0 // 20 * 20), int(x1) + 1, 20):
        o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#e3e3e3" stroke-dasharray="2 3"/><text x="%.1f" y="10" font-size="9" fill="#999">%d</text>' % (X(gx - dx), X(gx - dx), Hh, X(gx - dx) + 2, gx))
    for r in fig['R']:
        if r['w'] < 20: continue
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#e8eef6" stroke="#44607f" stroke-width="1.2"/>' % (X(r['x']), Y(r['y']), r['w'] * S, r['h'] * S))
    for l in fig['L']:
        if l['c'] != H.BLUE: continue
        diag = abs(l['x1'] - l['x2']) > 1.5 and abs(l['y1'] - l['y2']) > 1.5
        o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4" stroke-linecap="round"/>' % (X(l['x1']), Y(l['y1']), X(l['x2']), Y(l['y2']), RED if diag else BLUE))
    for t in fig['T']:
        if t['x'] + dx < x0 - 20 or t['x'] + dx > x1 + 20: continue
        if t['y'] + dy < y0 - 5 or t['y'] + dy > y1 + 5: continue
        if len(t['s']) > 16: continue
        o.append('<text x="%.1f" y="%.1f" font-size="11" fill="#555">%s</text>' % (X(t['x']), Y(t['y']), html.escape(t['s'])))
    if label:
        for (cid, kind, segs, d) in EL:
            if kind == 'trk': continue
            xs = [(s[0] + s[2]) / 2 for s in segs]; ys = [(s[1] + s[3]) / 2 for s in segs]
            cx, cy = sum(xs) / len(xs), sum(ys) / len(ys)
            dyl = -7 if cid not in ('W5', 'E2', 'W4', 'SB', 'XB', 'JU') else 14
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#7a1010" text-anchor="middle">%s</text>' % (X(cx), Y(cy) + dyl, cid))
        for yy, nm, xx in [(82.1, 'T1', 130), (109.4, 'T3', 100), (127.7, 'T4', 100), (136.8, 'T5', 20), (155.0, 'T6', 100)]:
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#0b3d78">%s</text>' % (X(xx), Y(yy) - 3, nm))
        for yy, nm in [(100.3, 'L1'), (118.6, 'L2'), (136.8, 'L3 (= T5)'), (155.0, 'L4 (= T6)')]:
            o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#0b6d3a">%s</text>' % (X(232), Y(yy) - 3 + (0 if nm != 'L1' else 0), nm))
        o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#0b3d78">T2</text>' % (X(110), Y(100.3) - 3))
        for (x, y, w, h, nm) in PLAT: o.append('<text x="%.1f" y="%.1f" font-size="11" fill="#44607f" text-anchor="middle">%s (441 m)</text>' % (X(x + w / 2), Y(y + h / 2) + 4, nm))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (W, Hh, W, Hh, ''.join(o))


# ---------------------------------------------------------------- mô hình hiện tại trong game (mã 3-6-0)
def game_data():
    js = r"""
global.window=global;require('./prototype/drive/data-lines.js');require('./prototype/drive/i18n.js');const Sim=require('./prototype/drive/sim.js');global.Sim=Sim;const L=require('./prototype/drive/layout.js');
const s=L.station('3-6-0','down',0,false);const O=Sim.lineOf('toh').stations.find(x=>x.en==='Omiya');
console.log(JSON.stringify({tracks:s.tracks.map(t=>({i:t.i,c:t.c,x:t.x,main:!!t.main,in0:t.in0,len:t.len,len2:t.len2,out0:t.out0,plain:t.plain})),plats:s.plats,xo:L.xovers(O,'down',false)}));"""
    r = subprocess.run(['node', '-e', js], cwd=os.path.join(ROOT, '..', '..', '..'), capture_output=True, text=True, encoding='utf-8')
    for ln in r.stdout.splitlines():
        if ln.startswith('{'): return json.loads(ln)
    raise SystemExit('không đọc được dữ liệu game: ' + r.stderr[-400:])


def svg_game(gd):
    # x ngang = z so với vạch dừng (m), sân ga -420…+20; tịnh tiến để đầu tây sân ga = 0 (giống bố cục dự kiến)
    SX, SY = 0.75, 7.0; xa, xb = -700, 2100; ya, yb = -3, 47
    P = lambda x, y: ((x - xa) * SX, (y - ya) * SY)
    o = []
    Wd, Hd = (xb - xa) * SX, (yb - ya) * SY
    for gx in range(-600, 2101, 200):
        px, _ = P(gx, 0); o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#e8e8e8"/><text x="%.1f" y="11" font-size="10" fill="#999">%d m</text>' % (px, px, Hd, px + 2, gx))
    # y: x_game dương = bắc; ta vẽ phía bắc ở trên: y_px = (24 - x_game) ; T1 (x=15) ở trên cùng
    tr = {t['i']: t for t in gd['tracks']}
    ease = lambda u: ss(u)
    def xt(t, z):       # z so với vạch dừng
        if t.get('in0') is None: return t['x']
        l2 = t.get('len2') or t['len']
        w = ease((z + t['in0']) / t['len']) - ease((z - t['out0']) / l2)
        return t['plain'] + (t['x'] - t['plain']) * w
    cols = {0: BLUE, 2: BLUE, 3: '#0b3d78', 5: '#0b3d78', 6: BLUE, 8: BLUE}
    for t in gd['tracks']:
        pts = []
        for xm in range(xa, xb + 1, 10):
            z = xm - 420 + 0   # x(m từ đầu tây sân ga) -> z: sân ga bắt đầu ở z = -420
            pts.append('%.1f,%.1f' % P(xm, 24 - xt(t, z) - 0))
        o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (' '.join(pts), cols.get(t['i'], BLUE), 3.6 if t['main'] else 2.4))
        o.append('<text x="%.1f" y="%.1f" font-size="11" fill="#0b3d78" font-weight="bold">%s</text>' % (P(xb - 90, 0)[0], P(0, 24 - t['x'])[1] - 3, 'T%d' % (list(tr).index(t['i']) + 1) + (' (chính)' if t['main'] else '')))
    for p in gd['plats']:
        x1, y1 = P(0, 24 - p['xb']); x2, y2 = P(441, 24 - p['xa'])
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#e8eef6" stroke="#44607f" stroke-width="1.2"/>' % (x1, y1, x2 - x1, y2 - y1))
    for x in gd['xo']:           # chữ X 'd' (150 m)
        z = x['z']
        xs = z + 420
        # hai đường chính (T3 x=0, T4 x=-10.7)
        a = P(xs, 24 - 0); b = P(xs + 150, 24 - (-10.7)); c = P(xs, 24 - (-10.7)); d = P(xs + 150, 24 - 0)
        o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4"/><line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.4"/>' % (a[0], a[1], b[0], b[1], RED, c[0], c[1], d[0], d[1], RED))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


# ---------------------------------------------------------------- bố cục DỰ KIẾN theo mét thật
YT = {'T1': 0.0, 'T2': 10.7, 'T3': 15.0, 'T4': 25.7, 'T5': 30.0, 'T6': 40.7}      # khoảng cách ngang (m, phía nam dương): sân ga đảo ở giữa 10,7 m, hai đường liền kề 4,3 m
Y_DN, Y_UP = 18.2, 22.5                                # cặp đường chính vào ga (cách nhau 4,3 m), cùng vị trí với L2, L3 ngoài ga
Y_L1, Y_L2, Y_L3, Y_L4 = 13.9, 18.2, 22.5, 26.8       # bốn đường ngoài ga san sát, cách đều 4,3 m, đặt đối xứng quanh tim ga để mỗi đường chỉ dịch ngang tối thiểu
Y_JD, Y_JU = 6.4, 10.7                                # hai đường Joetsu sau khi rẽ (4,3 m)
EAST_END = 1400                                       # hết phạm vi ga phía đông: x = 1400 m tính từ đầu tây sân ga [theo yêu cầu], khoảng 200 m sau hai ghi chéo đơn SA, SB
JX = EAST_END + 200                                   # đoạn rẽ sang Joetsu/Hokuriku (JD, JU) bắt đầu 200 m sau điểm cuối phạm vi ga
PW = -100                                             # đầu tây sân ga (m trên trục cố định): dịch 100 m về phía tây so với bản trước để phía đông đỡ chật; kích thước sân ga và các ghi/đường uốn phía tây giữ nguyên
PE = PW + 441                                         # cuối sân ga = 341 m
XLEN = 120                                            # chiều dài chữ X / ghi chéo đơn


def cv(xa, xb, ya, yb, n=40):
    return [(xa + (xb - xa) * i / n, ya + (yb - ya) * ss(i / n)) for i in range(n + 1)]


def build_plan():
    """Danh sách đường; mỗi đường gồm các đoạn (điểm, màu): đoạn chéo là GHI tô đỏ, đoạn dịch ngang không có nhánh tô xanh.
    Mọi đoạn uốn/ghi dùng đường cong S (smoothstep): độ dốc lớn nhất = 1,5 × độ lệch / chiều dài ≈ 1:14, nên chiều dài = 21 × độ lệch (tối thiểu 90 m)."""
    P = []
    def add(name, parts, w=2.6): P.append(dict(name=name, parts=parts, w=w))
    L = lambda a, b, y: ([(a, y), (b, y)], BLUE)
    SW = lambda xa, xb, ya, yb: (cv(xa, xb, ya, yb), RED)          # ghi thật
    BD = lambda xa, xb, ya, yb: (cv(xa, xb, ya, yb), BLUE)         # dịch ngang, không nhánh
    W = lambda x: x + PW                                   # toạ độ phía tây tính từ đầu tây sân ga (như bản trước), cộng độ dịch PW
    C = (PE + 164, PE + 456)                               # đoạn dịch ngang của T2 và T5 (E3, E5): 292 m
    CO = (PE + 59, PE + 456)                               # đoạn dịch ngang của T1 và T6 (E4, E6): bắt đầu sớm hơn (x = 400 m, cách cuối sân ga 59 m), kết thúc cùng lúc với T2/T5 nên khoảng cách giữa hai đường kề nhau chỉ giảm đều về 4,3 m
    add('A2', [L(-900, W(-738), Y_UP), BD(W(-738), W(-580), Y_UP, YT['T5']), L(W(-580), C[0], YT['T5']), BD(C[0], C[1], YT['T5'], Y_L3), L(C[1], 2200, Y_L3)], 3.4)
    add('A1', [L(-900, W(-738), Y_DN), BD(W(-738), W(-580), Y_DN, YT['T2']), L(W(-580), C[0], YT['T2']), BD(C[0], C[1], YT['T2'], Y_L2), L(C[1], 2200, Y_L2)], 3.4)
    add('T1', [SW(-650, -300, YT['T2'], YT['T1']), L(-300, CO[0], YT['T1']), BD(CO[0], CO[1], YT['T1'], Y_L1), L(C[1], JX, Y_L1), BD(JX, JX + 158, Y_L1, Y_JD), L(JX + 158, 2200, Y_JD)])
    add('T3', [SW(W(-556), W(-241), YT['T5'], YT['T3']), L(W(-241), PE + 59, YT['T3']), SW(PE + 59, PE + 149, YT['T3'], YT['T2'])])
    add('W6', [SW(-300, -140, YT['T2'], YT['T3'])])
    add('T4', [SW(-300, -180, YT['T5'], YT['T4']), L(-180, PE + 59, YT['T4']), SW(PE + 59, PE + 149, YT['T4'], YT['T5'])])
    add('T6', [SW(W(-386), W(-161), YT['T5'], YT['T6']), L(W(-161), CO[0], YT['T6']), BD(CO[0], CO[1], YT['T6'], Y_L4), L(C[1], JX, Y_L4)])
    add('JU', [(cv(JX, JX + 338, Y_L4, Y_JU), GRN), ([(JX + 338, Y_JU), (2200, Y_JU)], GRN)], 2.8)
    def xover(a, b, x1): add('X', [([(x1, a), (x1 + XLEN, b)], RED)], 2.4)
    for (ya, yb) in ((Y_L1, Y_L2), (Y_L3, Y_L4)): xover(ya, yb, 810); xover(yb, ya, 810)
    xover(Y_L2, Y_L3, 945); xover(Y_L3, Y_L2, 945)
    xover(Y_L2, Y_L1, 1080); xover(Y_L3, Y_L4, 1080)
    return P


def W(x): return x + PW


def svg_plan(pl, ext=False):
    SX, SY = 0.68, 8.0; xa, xb = -900, 2200; ya, yb = -9, 46
    Pp = lambda x, y: ((x - xa) * SX, (y - ya) * SY)
    Wd, Hd = (xb - xa) * SX, (yb - ya) * SY
    o = []
    for gx in range(-900, 2201, 100):
        px = Pp(gx, 0)[0]; o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#ececec"/>' % (px, px, Hd))
        if gx % 200 == 0: o.append('<text x="%.1f" y="11" font-size="10" fill="#999">%d m</text>' % (px + 2, gx))
    # hai bộ treo đôi cho đoạn bốn đường song song (A: L1+L2, B: L3+L4)
    for (ya_, yb_, nm, col) in ((Y_L1 - 1.6, Y_L2 + 1.6, 'bộ treo đôi A (L1 + L2)', '#bcd6f2'), (Y_L3 - 1.6, Y_L4 + 1.6, 'bộ treo đôi B (L3 + L4)', '#f2d9bc')):
        x1, y1 = Pp(PE + 456, ya_); x2, y2 = Pp(JX, yb_)
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" opacity=".55" stroke="none"/><text x="%.1f" y="%.1f" font-size="10" fill="#555" text-anchor="middle">%s</text>' % (x1, y1, x2 - x1, y2 - y1, col, (x1 + x2) / 2, y1 - 2 if 'A' in nm else y2 + 10, nm))
    ex = Pp(EAST_END, 0)[0]
    jx = Pp(JX, 0)[0]
    o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#7a1010" stroke-dasharray="6 4"/><text x="%.1f" y="22" font-size="11" fill="#7a1010" text-anchor="end">hết phạm vi ga phía đông: x = 1400 m (200 m sau SA, SB)</text>' % (ex, ex, Hd, ex - 4))
    o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#1b8a4b" stroke-dasharray="2 4"/><text x="%.1f" y="34" font-size="11" fill="#1b8a4b">JD, JU bắt đầu rẽ: x = 1600 m (200 m sau điểm cuối phạm vi ga)</text>' % (jx, jx, Hd, jx + 4))
    for k, (nm, yy) in enumerate(YT.items()):
        o.append('<text x="4" y="%.1f" font-size="11" font-weight="bold" fill="#0b3d78">%s</text>' % (Pp(0, yy)[1] - 3, nm))
    for (nm, yy) in (('L1', Y_L1), ('L2', Y_L2), ('L3', Y_L3), ('L4', Y_L4)):
        o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#0b6d3a">%s</text>' % (Pp(1260, 0)[0], Pp(0, yy)[1] - 3 + (8 if nm == 'L4' else 0), nm))
    for (a, b, nm) in ((YT['T1'], YT['T2'], 'P1'), (YT['T3'], YT['T4'], 'P2'), (YT['T5'], YT['T6'], 'P3')):
        x1, y1 = Pp(PW, a + 1.75); x2, y2 = Pp(PE, b - 1.75)
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#e8eef6" stroke="#44607f" stroke-width="1.2"/><text x="%.1f" y="%.1f" font-size="11" fill="#44607f" text-anchor="middle">%s · 441 m</text>' % (x1, y1, x2 - x1, y2 - y1, (x1 + x2) / 2, (y1 + y2) / 2 + 4, nm))
    # đường LÊN đi Joetsu vượt khác mức qua L3 và L2 (hai tuyến cha): nền vàng nhạt dưới đường xanh lá
    jp = [p for p in pl if p['name'] == 'JU'][0]['parts'][0][0]
    seg = [(x, y) for (x, y) in jp if Y_L2 - 1.2 <= y <= Y_L3 + 1.2]
    o.append('<polyline points="%s" fill="none" stroke="#f2d77a" stroke-width="10" stroke-linecap="round" opacity=".9"/>' % ' '.join('%.1f,%.1f' % Pp(x, y) for x, y in seg))
    for p in pl:
        for pts, col in p['parts']:
            o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round"/>' % (' '.join('%.1f,%.1f' % Pp(x, y) for x, y in pts), col, p['w']))
    labels = [(W(-659), Y_DN - 2.6, 'W1 (dịch ngang)'), (W(-659), Y_UP + 4.8, 'U1 [I]'), (-475, -1.6, 'W2'), (W(-398), 34.2, 'W3'), (W(-273), 45.0, 'W4'), (-240, 33.8, 'W5'), (-220, 8.2, 'W6'), (PE + 104, 12.6, 'E1'), (PE + 104, 32.6, 'E2'), (PE + 360, 15.0, 'E3 [I]'), (PE + 360, 27.2, 'E5 [I]'), (PE + 250, 3.2, 'E4 [I]'), (PE + 250, 39.0, 'E6 [I]'), (870, Y_L1 - 1.9, 'XA'), (870, Y_L4 + 5.2, 'XB'), (1005, Y_L2 - 1.0, 'XC'), (1140, Y_L1 - 1.9, 'SA'), (1140, Y_L4 + 5.2, 'SB'), (JX + 80, Y_JD - 2.0, 'JD'), (JX + 190, Y_JU + 17.8, 'JU: vượt qua L3 và L2 [I]')]
    for (x, y, t) in labels:
        o.append('<text x="%.1f" y="%.1f" font-size="11" font-weight="bold" fill="#7a1010" text-anchor="middle">%s</text>' % (Pp(x, y)[0], Pp(x, y)[1], t))
    o.append('<text x="%.1f" y="%.1f" font-size="11" fill="#555">◄ Ueno</text><text x="%.1f" y="%.1f" font-size="11" fill="#555" text-anchor="end">Utsunomiya ► (L2, L3)</text><text x="%.1f" y="%.1f" font-size="11" fill="%s" text-anchor="end">Kumagaya ► (Joetsu/Hokuriku: JD xuống, JU lên)</text>' % (6, Pp(0, 44.5)[1], Pp(2200, 0)[0] - 6, Pp(0, YT['T5'] + 2.6)[1] + 12 + 0, Pp(2200, 0)[0] - 6, Pp(0, Y_JD - 2.4)[1], GRN))
    o.append('<text x="%.1f" y="%.1f" font-size="11" fill="#555">đầu tây sân ga = %d m, cuối sân ga = %d m (trục cố định)</text>' % (Pp(PW, 0)[0] + 4, Pp(0, -6.6)[1], PW, PE))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block;width:100%%;min-width:1100px;height:auto">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


def table_elements():
    r = []
    for (cid, kind, segs, d) in EL:
        xs = [v for s in segs for v in (s[0], s[2])]; a, b = min(xs), max(xs)
        kt = {'trk': 'đường', 'sw': 'ghi', 'bd': 'dịch ngang', 'xo': 'chữ X', 'fo': 'vượt khác mức [I]'}[kind]
        r.append('<tr><td><b>%s</b></td><td>%s</td><td>%.1f … %.1f</td><td>%+.0f … %+.0f</td><td>%s</td></tr>' % (cid, kt, a, b, m_of(a), m_of(b), html.escape(d)))
    return '<table><tr><th>Mã</th><th>Loại</th><th>x (đơn vị sơ đồ)</th><th>m so với đầu tây sân ga</th><th>Vai trò</th></tr>' + ''.join(r) + '</table>'


COMP = [
 ('Sân ga P1–P3', '0 … 441', '—', '−100 … +341', 'dịch 100 m về phía tây (cả sân ga và mọi nét phía tây), kích thước giữ nguyên: 441 m'),
 ('W1 + U1 [I]', '−481 … −401 (chỉ đường xuống)', 'xuống 18,2 → 10,7 và lên 22,5 → 30,0 (mỗi đường dịch 7,5 m)', '−838 … −680', 'cặp đường chính vào ga cách 4,3 m và dịch đối xứng; 158 m. Sơ đồ chỉ vẽ đường xuống dịch vì khoảng dọc của sơ đồ không đo bằng mét'),
 ('W2', '−281 … −201', 'ghi 10,7 m', '−650 … −300', 'theo yêu cầu: 350 m (độ dốc lớn nhất 1:22), đầu trong ở −300 m'),
 ('W3', '−361 … −241', 'ghi 15 m', '−656 … −341', 'giữ đầu trong, 315 m'),
 ('W4', '−241 … −161', 'ghi 10,7 m', '−486 … −261', 'giữ đầu trong, 225 m'),
 ('W5', '−120 … −80', 'ghi 4,3 m', '−300 … −180', 'theo yêu cầu: bắt đầu ở −300 m, giữ đầu trong; 120 m (độ dốc lớn nhất 1:19)'),
 ('W6', '−80 … −40', 'ghi 4,3 m', '−300 … −140', 'theo yêu cầu: bắt đầu ở −300 m, giữ đầu trong; 160 m (độ dốc lớn nhất 1:25)'),
 ('E1, E2', '+561 … +601', 'ghi 4,3 m', '+400 … +490', 'cách cuối sân ga 59 m (như các ga Yamagata 60–80 m); 90 m'),
 ('E4 + E6 [I]', '+803 … +883 (E4); E6 không vẽ', 'T1 0 → 13,9 và T6 40,7 → 26,8 (13,9 m mỗi đường)', '+400 … +797', '397 m (độ dốc lớn nhất 1:19); bắt đầu ở x = 400 m, tức cách cuối sân ga 59 m, như E1, E2'),
 ('E3 + E5 [I]', '+761 … +844 (chỉ đường xuống)', 'T2 10,7 → 18,2 và T5 30,0 → 22,5 (7,5 m mỗi đường)', '+505 … +797', '292 m (độ dốc lớn nhất 1:26); bắt đầu sau E1, E2 và cùng kết thúc với E4, E6 nên khoảng cách giữa hai đường kề nhau chỉ giảm đều về 4,3 m'),
 ('XA, XB', '+928 … +1009', 'chữ X giữa hai đường kề nhau 4,3 m', '+810 … +930', 'giữ thứ tự, dài 120 m'),
 ('XC', '+1043 … +1124', 'chữ X, 4,3 m', '+945 … +1065', 'giữ thứ tự, 120 m'),
 ('SA, SB', '+1163 … +1244', 'ghi chéo đơn, 4,3 m', '+1080 … +1200', 'giữ thứ tự, 120 m; kết thúc ở x = 1200 m'),
 ('Hết phạm vi ga', '—', '—', '+1400', '200 m sau SA, SB (theo yêu cầu)'),
 ('JD', '+1565 … +1645', 'L1 rẽ bắc 7,5 m', '+1600 … +1758', '158 m, bắt đầu 200 m sau điểm cuối phạm vi ga'),
 ('JU', '+1484 … +1805 (321 m)', 'L4 → đường lên Joetsu: 26,8 → 10,7 (16,1 m)', '+1600 … +1938', '338 m; cắt L3 ở x ≈ 1712 và L2 ở x ≈ 1776, bắt đầu 200 m sau điểm cuối phạm vi ga'),
]


def main():
    gd = game_data()
    pl = build_plan()
    s1 = svg_orig('tohoku/010_02.svg', 0, 0, 0, 305, 74, 168, 3.3, label=True)
    s2 = svg_orig('joetsu/010_01.svg', -98.4, 72.9, 0, 305, 74, 168, 3.3)
    comp = '<table><tr><th>Nét</th><th>Đo từ sơ đồ (m)</th><th>Độ lệch ngang</th><th>Dự kiến (m, trục cố định: đầu tây sân ga = −100)</th><th>Cách xử lý</th></tr>' + ''.join('<tr><td><b>%s</b></td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % c for c in COMP) + '</table>'
    h = []
    h.append('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ga Omiya: phân tích và bố cục dự kiến</title>')
    h.append('<style>body{font:14px/1.5 system-ui,sans-serif;margin:16px;color:#111;background:#fff;}h1{font-size:20px}h2{font-size:16px;margin-top:28px}h3{font-size:14px;margin:12px 0 2px}.scroll{overflow:auto;border:1px solid #ccc;background:#fafafa;margin:8px 0}table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #ccc;padding:4px 8px;vertical-align:top}th{background:#eee}.note{color:#555;font-size:13px}code{background:#f0f0f0;padding:0 4px}.tag{display:inline-block;padding:0 6px;border-radius:8px;background:#eef;font-size:12px}</style></head><body>')
    h.append('<h1>Ga Omiya (Tohoku Shinkansen): từ ghi phía tây tới đoạn rẽ sang Joetsu/Hokuriku</h1>')
    h.append('<p class="note">Nguồn: <b>配線略図.net</b> (CC BY 4.0, https://www.haisenryakuzu.net/), hình <code>tohoku/010_02</code> và <code>joetsu/010_01</code>; vẽ lại từ số liệu, không nhúng/sửa SVG gốc. 1 đơn vị sơ đồ ngang = 8,15 m [I] (sân ga 54,1 đơn vị = 441 m); khoảng cách DỌC trong sơ đồ chỉ là phép vẽ (hai đường liền kề cách 9,1 đơn vị, đường kẹp một sân ga đảo cách 18,3, hai đường chính ngoài ga cách 18,2) nên không đổi trực tiếp ra mét. Nhãn: <span class="tag">[D]</span> từ sơ đồ, <span class="tag">[I]</span> suy luận. Phần "dự kiến" là <b>bản thảo, CHƯA áp dụng vào game</b>.</p>')
    h.append('<h2>1. Sơ đồ gốc, mỗi nét một mã</h2>')
    h.append('<h3>tohoku/010_02 (khung gốc; đỏ = đoạn chéo, xanh = đường thẳng)</h3><div class="scroll">%s</div>' % s1)
    h.append('<h3>joetsu/010_01 dịch sang khung hình trên (−98,4 ngang, +72,9 dọc): cùng ga nhưng vẽ theo trục Joetsu (hai đường Joetsu thẳng, hai đường Tohoku rẽ xuống phía dưới)</h3><div class="scroll">%s</div>' % s2)
    h.append('<h2>2. Đọc sơ đồ</h2><ol>')
    h.append('<li><b>Ga có 6 đường (T1–T6) và 3 sân ga đảo</b> (P1 giữa T1 và T2, P2 giữa T3 và T4, P3 giữa T5 và T6; mỗi sân 441 m) [D]. Hai hình khớp nhau từng nét ở phần sân ga và ghi phía tây; chỉ khác cách vẽ phía đông (xem cuối mục). T1…T6 ứng với y 9,1; 27,4; 36,5; 54,7; 63,8; 82,1 của hình Joetsu.</li>')
    h.append('<li><b>Hai đường chính là T2 (xuống) và T5 (lên)</b> [D], KHÔNG phải hai đường giữa T3/T4 như mã <code>3-6-0</code> của game đang giả định. T5 chạy thẳng suốt, không có nhánh nào rẽ ra khỏi nó trong sân ga; đường xuống vào ga ở y 118,6 (nằm giữa sân P2 theo hình vẽ) rồi <b>dịch ngang</b> lên T2 (W1), sau ga dịch ngược lại (E3).</li>')
    h.append('<li><b>Phía tây (6 nét chéo, W1–W6):</b> W1 chỉ là đoạn dịch ngang; năm ghi thật là W2 (T2→T1), W3 (T5→T3, đoạn chéo dài nhất 121 m), W4 (T5→T6), W5 (T5→T4), W6 (T2→T3). T3 nhận tàu từ cả hai đường chính (W3 và W6) nên làm luôn nhiệm vụ <b>đường nối</b> giữa hai đường chính. Đầu tây sân ga cách ghi gần nhất (W6, W5) khoảng 40–80 m, ghi xa nhất (W1) 400–480 m [D].</li>')
    h.append('<li><b>Phía đông của sân ga:</b> E1 và E2 (T3, T4 nhập lại T2, T5, cách đuôi sân ga 120 m); E3 và E4 là hai đoạn dịch ngang đưa T2 và T1 ra thành L2 và L1 (hai đường xuống ngoài ga) [I: không có nhánh nên không phải ghi]. Bốn đường ngoài ga L1–L4 rồi qua <b>cụm 3 chữ X</b> (XA giữa L1/L2, XB giữa L3/L4, XC giữa L2/L3) và <b>hai ghi chéo đơn</b> (SA giữa L2/L1, SB giữa L3/L4) [D].</li>')
    h.append('<li><b>Đoạn rẽ sang Joetsu/Hokuriku:</b> L1 rẽ lên phía bắc (JD) thành đường XUỐNG đi Kumagaya; đường LÊN đi Kumagaya xuất phát từ T6/L4 ở tận phía nam, chạy chéo 321 m lên phía bắc (JU) và <b>cắt ngang L3 và L2</b>. Chỗ cắt không có ghi, không có chữ X và các đường bị cắt vẫn liền nét, nên đây là giao cắt <b>khác mức (立体交差)</b> [I]. Vì thế trong sơ đồ không có ghi nào đưa tàu từ đường Tohoku sang đường Joetsu ngay tại chỗ rẽ: đường xuống Joetsu là L1 (nối với T1) và đường lên Joetsu là L4 (nối với T6); muốn đổi từ đường Tohoku sang đó phải qua các chữ X và ghi chéo đơn (XA, XB, XC, SA, SB) [I].</li>')
    h.append('<li><b>Hình Tohoku và hình Joetsu khác nhau ở đâu:</b> chỉ ở cách vẽ phía đông: hình Tohoku giữ L2, L3 thẳng và vẽ hai đường Joetsu vọt lên phía trên; hình Joetsu giữ hai đường Joetsu thẳng và vẽ hai đường Tohoku rẽ xuống. Cùng một cấu trúc.</li></ol>')
    h.append('<h2>3. Bảng phân tích từng nét (hình tohoku/010_02)</h2>' + table_elements())
    h.append('<h2>4. Hiện tại trong game (mã <code>3-6-0</code>, chiều xuống, theo <code>Layout.station</code>)</h2>')
    h.append('<p class="note">Sáu đường T1–T6 theo <code>dPddPuuPu</code>; hai đường chính của game là T3 và T4 (đường giữa), mỗi đường ngoài có một ghi riêng: tách khỏi đường chính từ 875–1130 m trước vạch dừng, nhập lại 40–250 m sau vạch dừng; phía tây và phía đông mỗi nơi một chữ X giữa T3/T4 (z = −1300 m và +720 m, đỏ). Không có cầu vượt Joetsu: ngã rẽ Joetsu ở km 32,3 của Tohoku được game coi là đoạn dùng chung đường.</p><div class="scroll">%s</div>' % svg_game(gd))
    h.append('<h2>5. Dự kiến: bố cục theo mét thật (bản thảo, sửa theo yêu cầu 29/11/2026)</h2>')
    h.append('<p class="note"><b>Quy tắc dựng:</b> (a) khoảng ngang theo mét thật: hai đường liền kề 4,3 m, đường kẹp sân ga đảo 10,7 m (sân 7,2 m); (b) <b>bốn đường ngoài ga L1–L4 song song, san sát, cách đều 4,3 m</b> (tổng 12,9 m) và đặt đối xứng quanh tim ga để mỗi đường dịch ngang ít nhất [I]; (c) <b>mọi ghi và đường uốn là đường cong S dài = 21 × độ lệch</b> (tối thiểu 90 m) nên độ dốc lớn nhất ≈ 1:14, không còn góc gấp; chữ X và ghi chéo đơn dài 120 m; phía tây giãn tới 738 m trước đầu sân ga; (d) <b>phạm vi ga phía đông kết thúc ở x = 1400 m</b> tính từ đầu tây sân ga (nét đứt đỏ), tức <b>200 m sau hai ghi chéo đơn SA, SB</b> (hai ghi này kết thúc ở x = 1200 m); để phía đông đỡ chật, <b>sân ga và mọi ghi, đường uốn phía tây được dịch 100 m về phía tây</b> (kích thước giữ nguyên; trục giữ cố định nên đầu tây sân ga ở −100 m, cuối sân ga ở 341 m), nhờ đó bốn đường ngoài ga dịch ngang <b>mỗi đường một nhịp duy nhất</b>: T1 và T6 (E4, E6) từ x = 400 m dài 397 m, T2 và T5 (E3, E5) từ x = 505 m dài 292 m, cùng kết thúc ở x = 797 m nên khoảng cách giữa hai đường kề nhau chỉ giảm đều về 4,3 m, không còn đoạn uốn hai nhịp; (e) <b>hai đoạn uốn rẽ sang Joetsu/Hokuriku (JD, JU) bắt đầu 200 m sau điểm cuối phạm vi ga</b> (x = 1600 m, nét chấm xanh lá), JU cắt khác mức qua L3 và L2, hai đường Tohoku (hai tuyến cha), vệt vàng; JD đã rẽ xong về phía bắc trước khi JU tới nên JU không cắt L1; (f) đoạn bốn đường song song (x = 797 … 1600 m) dùng <b>hai bộ treo đôi</b>: A giữ L1 + L2, B giữ L3 + L4 (dải xanh và cam). <b>Đỏ = đoạn chéo là ghi hoặc chữ X</b>, xanh = đường hay đoạn dịch ngang, xanh lá = đường đi Joetsu. Nhãn <b>[I]</b> là phần suy luận thêm: U1, E3, E4, E5 và E6 (đường lên và đường T6 cũng phải dịch ngang vì sơ đồ không đo dọc bằng mét), và cầu vượt JU. Hình dọc phóng 8 px/m, ngang 0,78 px/m.</p><div class="scroll">%s</div>' % svg_plan(pl))
    h.append('<h3>Đối chiếu số đo sơ đồ và bố cục dự kiến</h3>' + comp)
    h.append('<h2>6. Điều cần nói rõ trước khi làm vào game</h2><ul>')
    h.append('<li>Mã <code>3-6-0</code> không biểu diễn được Omiya: cần mã riêng với T2/T5 làm hai đường chính, T3 là đường nối, và ngã ba đường chính chỉ rẽ ở bên ngoài ga. Đó là một trong các nguyên nhân hai lần thử trước (19/11/2026) chưa đạt, cùng với việc đoạn chéo ngoài sân ga bị uốn (cần ghi thật) và đôi đường rẽ Joetsu phải xuất phát từ T1/L1 và T6/L4 (xem docs/00-progress.md).</li>')
    h.append('<li>Ngã rẽ Joetsu là <b>giao cắt khác mức [I]</b>: cần quyết định có dựng cầu vượt thật (đường lên Joetsu đi trên cầu qua hai đường chính) hay đơn giản hoá thành ghi; hiện game chỉ có ngã rẽ km 32,3 dùng chung đường.</li>')
    h.append('<li>Các nét <b>W1, U1, E3, E4, E5, E6, JD</b> không có nhánh nên dựng như đường uốn/dịch ngang (giống Niwasaka), không phải ghi; còn lại là ghi thật hoặc chữ X.</li><li>Dải bốn đường song song L1–L4 (từ +797 tới +1600 m) dùng <b>hai bộ treo đôi</b>; phạm vi ga phía đông tới x = 1400 m (dài hơn nhiều so với ga thường) nên cần mở rộng vùng ghi phía đông trong <code>layout.js</code> (SPR / HIER) và bộ sinh dây điện; JD và JU nằm ngoài phạm vi ga, bắt đầu ở x = 1600 m.</li>')
    h.append('<li>Các số đo ghi lấy từ sơ đồ [D]; hình dạng đường cong, độ lệch ngang theo mét, S6 và cầu vượt là [I].</li></ul>')
    h.append('</body></html>')
    open(OUT, 'w', encoding='utf-8').write('\n'.join(h))
    print('ok', OUT, os.path.getsize(OUT))


if __name__ == '__main__': main()
