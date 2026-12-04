# -*- coding: utf-8 -*-
# Phân tích 16 ga Tokaido (Tokyo … Kyoto) từ sơ đồ 配線略図.net (CC BY 4.0, tokaido/020_01–020_07): phân loại từng nét, tách ga / ray / tuyến thường / depot, đọc cấu trúc từng ga.
# KHÔNG sửa game, KHÔNG nhúng SVG gốc (chỉ đọc số liệu bằng haisen_yam_aki.read_fig). Chạy: python -I -X utf8 tools/haisen_tokaido.py -> docs/data/haisen/tokaido_plan.html
# Tokyo không nằm trong đợt này (đã có mã riêng 3-6-0, làm sau).
import sys, os, json, html, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import haisen_yam_aki as H

ROOT = H.ROOT
OUT = os.path.join(ROOT, 'tokaido_plan.html')
M_U = 8.15
BLUE, CONV = '#0070c0', '#002060'
C_BL, C_RED, C_OR, C_PK, C_GR = '#0b5cad', '#d12f2f', '#d9822b', '#c98ab0', '#8a96a3'
ADJ, ISL = 4.3, 10.7                      # hai đường liền kề / hai đường kẹp một sân ga đảo (m) [I], như các ga đã dựng
ss = lambda u: (lambda v: v * v * (3 - 2 * v))(max(0.0, min(1.0, u)))
XLEN = 150

# (hình, mã ga game, tên Nhật, x đầu sân ga trong hình); thứ tự theo tuyến, hướng xuống = trái sang phải
STS = [
 ('020_01', 'Tokyo', '東京', 14.5), ('020_01', 'Shinagawa', '品川', 324.5), ('020_01', 'Shin-Yokohama', '新横浜', 481.9),
 ('020_02', 'Odawara', '小田原', 324.7), ('020_02', 'Atami', '熱海', 418.2),
 ('020_03', 'Mishima', '三島', 98.4), ('020_03', 'Shin-Fuji', '新富士', 403.4),
 ('020_04', 'Shizuoka', '静岡', 408.4), ('020_04', 'Kakegawa', '掛川', 625.0),
 ('020_05', 'Hamamatsu', '浜松', 49.3), ('020_05', 'Toyohashi', '豊橋', 339.5), ('020_05', 'Mikawa-Anjo', '三河安城', 639.7),
 ('020_06', 'Nagoya', '名古屋', 24.6), ('020_06', 'Gifu-Hashima', '岐阜羽島', 364.1), ('020_06', 'Maibara', '米原', 575.8),
 ('020_07', 'Kyoto', '京都', 201.7),
]
FIGS = ['020_0%d' % i for i in range(1, 8)]
EXTRA_FIGS = {'020_08': 'Shin-Osaka (đã làm)', '020_09': 'depot Tokyo / Oi (A)', '020_10': 'depot Hamamatsu (B)', '020_11': 'depot Nagoya (C, D)'}


def is_h(l): return abs(l['y1'] - l['y2']) < .3


def split_lines(fid, L):
    """tách các nét ngang gộp nửa ga nửa depot (Nagoya y = 45,6: x 98,5–108,4 là đường nhập của T2, phần sau là thang depot)"""
    out = []
    for l in L:
        if fid == '020_06' and l['c'] == BLUE and is_h(l) and abs(l['y1'] - 45.6) < .3 and min(l['x1'], l['x2']) < 100 and max(l['x1'], l['x2']) > 150:
            a = dict(l); a['x1'], a['x2'] = 98.5, 108.4; b = dict(l); b['x1'], b['x2'] = 108.4, 191.9; out += [a, b]
        else: out.append(l)
    return out
def near(a, b, t=.7): return abs(a - b) < t


def removed(fid, l):
    """nét xanh bị loại: depot, đường cụt, nối Tokyo/Osaka, ngoài ga"""
    xa, xb = sorted((l['x1'], l['x2'])); ya, yb = sorted((l['y1'], l['y2']))
    if fid == '020_01':
        if xb <= 222: return xb > 110 and not (is_h(l) and (near(l['y1'], 53.8) or near(l['y1'], 72.0)))      # sau ga Tokyo: depot Oi (nhãn A) và đường dẫn; hai đường chính vẫn giữ; ga Tokyo (x ≤ 110) giữ
        if is_h(l) and near(l['y1'], 62.9) and 250 < xa < 316: return True      # đường cụt giữa hai đường chính trước Shinagawa
        if not is_h(l) and 303 < xa < 316 and ((near(ya, 53.8) and near(yb, 62.9)) or (near(ya, 44.6) and near(yb, 62.9))): return True
        return False
    if fid == '020_03':
        if xb <= 366:                                               # cụm depot Mishima (nhãn 三島車両所) và đường dẫn: mọi nét ở phía bắc đường chính bắc (y 72,9)
            if is_h(l): return l['y1'] < 72 - .5
            return yb <= 73.1 and not (near(ya, 72.9) and near(yb, 82.1))
        return False
    if fid == '020_04':
        if xb <= 350 and yb <= 23: return True                      # đường cụt phía bắc Shizuoka (x 266–340) và nét chéo nối vào đường chính
        return False
    if fid == '020_05':
        if 150 <= xa and xb <= 240 and (ya >= 63 or yb >= 63) and not (is_h(l) and False):          # đường tránh/đường vào depot Hamamatsu (nhãn B)
            return True
        return False
    if fid == '020_06':
        if is_h(l) and xa >= 108 and xb <= 252 and any(near(l['y1'], v) for v in (45.6, 54.6, 54.7, 63.7, 73.0)): return True        # thang depot Nagoya (C)
        if is_h(l) and any(near(l['y1'], v) for v in (54.6, 63.7, 73.0)) and 97 < xa < 110: return True
        if not is_h(l) and ((near(xa, 96.0) and near(xb, 108.4)) or (near(xa, 103.3) and near(xb, 108.4) and near(ya, 45.6)) or (near(xa, 103.3) and False)): return True
        if not is_h(l) and 160 < xa < 200: return True
        if not is_h(l) and xa > 240 and xb < 300 and yb < 62: return True      # lối vào depot C và nét dịch đường chính
        if not is_h(l) and 245 < xa < 276: return True
        return False
    if fid == '020_07':
        if is_h(l): return xa > 290 and not (xa < 1 and xb > 700) and not (near(l['y1'], 59.3) or near(l['y1'], 77.5))
        return xa > 290
    return False


# ------------------------------------------------------------------ vẽ sơ đồ gốc
def crop_svg(fid, en, x0, S=1.5, win=270):
    g = H.read_fig(os.path.join(ROOT, 'tokaido/%s.svg' % fid)); g['L'] = split_lines(fid, g['L']); px1 = x0 + 55; wa = x0 - win; wb = px1 + win
    fl = [l for l in g['L'] if max(l['x1'], l['x2']) >= wa and min(l['x1'], l['x2']) <= wb]
    ys = [v for l in fl if l['c'] == BLUE and not removed(fid, l) for v in (l['y1'], l['y2'])] or [0, 100]; y0 = min(ys) - 22; y1 = max(ys) + 22
    W, Hh = (wb - wa) * S, (y1 - y0) * S; X = lambda x: (x - wa) * S; Y = lambda y: (y - y0) * S; o = []
    for gx in range(int(wa // 50 * 50), int(wb) + 1, 50): o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#eee"/><text x="%.1f" y="9" font-size="8" fill="#aaa">%d</text>' % (X(gx), X(gx), Hh, X(gx) + 1, gx))
    for r in g['R']:
        if r['x'] + r['w'] < wa or r['x'] > wb: continue
        isst = abs(r['x'] - x0) < 3 and 20 < r['w'] < 60
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1.2"/>' % (X(r['x']), Y(r['y']), r['w'] * S, max(r['h'] * S, 2), '#cfe0f4' if isst else '#f3f3f3', '#2c5b92' if isst else '#bbb'))
    for l in fl:
        c = l['c']
        if c == BLUE:
            rm = removed(fid, l); d = not is_h(l) and abs(l['x1'] - l['x2']) > 1.5
            col = C_OR if rm else (C_RED if d else C_BL); w = 2.6; dash = ' stroke-dasharray="5 3"' if rm else ''
        elif c == CONV: col, w, dash = C_PK, 1, ''
        else: col, w, dash = '#bbb', 1, ''
        o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="%s"%s/>' % (X(l['x1']), Y(l['y1']), X(l['x2']), Y(l['y2']), col, w, dash))
    for t in g['T']:
        if wa <= t['x'] <= wb and len(t['s']) < 26: o.append('<text x="%.1f" y="%.1f" font-size="10" fill="#7a1010">%s</text>' % (X(t['x']), Y(t['y']), html.escape(t['s'])))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (W, Hh, W, Hh, ''.join(o))


def fig_svg(fid, S=1.2):
    g = H.read_fig(os.path.join(ROOT, 'tokaido/%s.svg' % fid)); g['L'] = split_lines(fid, g['L'])
    xs = [v for l in g['L'] for v in (l['x1'], l['x2'])]; ys = [v for l in g['L'] for v in (l['y1'], l['y2'])]
    x0, x1, y0, y1 = min(xs) - 6, max(xs) + 6, min(ys) - 12, max(ys) + 24
    W, Hh = (x1 - x0) * S, (y1 - y0) * S; X = lambda x: (x - x0) * S; Y = lambda y: (y - y0) * S; o = []
    for gx in range(int(x0 // 50 * 50), int(x1) + 1, 50): o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#eee"/><text x="%.1f" y="9" font-size="8" fill="#aaa">%d</text>' % (X(gx), X(gx), Hh, X(gx) + 1, gx))
    for r in g['R']:
        st = 20 < r['w'] < 60 and (6 < r['h'] < 10 or r['h'] < 2)
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1.2"/>' % (X(r['x']), Y(r['y']), r['w'] * S, max(r['h'] * S, 2), '#cfe0f4' if st else '#f3f3f3', '#2c5b92' if st else '#bbb'))
    for l in g['L']:
        c = l['c']
        if c == BLUE:
            rm = removed(fid, l); d = not is_h(l) and abs(l['x1'] - l['x2']) > 1.5
            col = C_OR if rm else (C_RED if d else C_BL); w = 2.2; dash = ' stroke-dasharray="5 3"' if rm else ''
        elif c == CONV: col, w, dash = C_PK, 1, ''
        else: col, w, dash = '#bbb', 1, ''
        o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="%s"%s/>' % (X(l['x1']), Y(l['y1']), X(l['x2']), Y(l['y2']), col, w, dash))
    for t in g['T']:
        if len(t['s']) < 26: o.append('<text x="%.1f" y="%.1f" font-size="10" fill="#7a1010">%s</text>' % (X(t['x']), Y(t['y']), html.escape(t['s'])))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (W, Hh, W, Hh, ''.join(o))


# ------------------------------------------------------------------ bố cục hiện tại trong game (mã sẵn có)
def game_data(code):
    js = r"""
global.window=global;require('./prototype/drive/data-lines.js');require('./prototype/drive/i18n.js');const Sim=require('./prototype/drive/sim.js');global.Sim=Sim;const L=require('./prototype/drive/layout.js');
const s=L.station('%s','down',0,false);
console.log(JSON.stringify({tracks:s.tracks.map(t=>({i:t.i,x:t.x,main:!!t.main,in0:t.in0,len:t.len,len2:t.len2,out0:t.out0,plain:t.plain,plainO:t.plainO,chain:!!t.chain})),plats:s.plats,opp:s.opp}));""" % code
    r = subprocess.run(['node', '-e', js], cwd=os.path.join(ROOT, '..', '..', '..'), capture_output=True, text=True, encoding='utf-8')
    for ln in r.stdout.splitlines():
        if ln.startswith('{'): return json.loads(ln)
    raise SystemExit('không đọc được dữ liệu game: ' + r.stderr[-400:])


def cur_info():
    js = r"""global.window=global;require('./prototype/drive/data-lines.js');const L=window.LINES.tsk.stations;console.log(JSON.stringify(L.map(s=>({en:s.en,lay:s.lay,xo:s.xo}))));"""
    r = subprocess.run(['node', '-e', js], cwd=os.path.join(ROOT, '..', '..', '..'), capture_output=True, text=True, encoding='utf-8')
    for ln in r.stdout.splitlines():
        if ln.startswith('['): return {x['en']: x for x in json.loads(ln)}
    raise SystemExit('không đọc được data-lines: ' + r.stderr[-300:])


def xo_lines(P, xo, a, b, top, Hd):
    """vẽ ghi chéo (xo) giữa hai đường chính; a = đường đối diện, b = đường ta (chiều xuống)"""
    o = []
    for e in xo:
        side, kind = e[0], e[1]; gap = e[2] if len(e) > 2 else None; ext = e[3] if len(e) > 3 else 0
        if gap is not None: z = -(420 + gap) - XLEN if side == 'b' else 20 + gap
        else: z = -(1300 + (ext or 0)) if side == 'b' else 720 + (ext or 0)
        lines = {'d': [(b, a), (a, b)], 'r': [(b, a)], 's': [(a, b)]}[kind]
        for (ya, yb) in lines:
            p1, p2 = P(z, ya), P(z + XLEN, yb)
            o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.6"/>' % (p1[0], p1[1], p2[0], p2[1], C_RED))
        o.append('<text x="%.1f" y="12" font-size="10" font-weight="bold" fill="%s">%s</text>' % (P(z + XLEN / 2, 0)[0] - 4, C_RED, {'d': 'X', 'r': 'r', 's': 's'}[kind]))
    return o


def game_svg(gd, xo):
    """bố cục trong game (chiều xuống): đường ga + sân ga + ghi chéo theo xo; z so với vạch dừng, sân ga −420…+20"""
    xs = [t['x'] for t in gd['tracks']] + [t['plain'] for t in gd['tracks']]
    top = max(xs) + 8; bot = min(xs) - 8
    SX, SY = 0.46, 6.0; xa, xb = -1500, 1200
    P = lambda z, x: ((z - xa) * SX, (top - x) * SY)
    Wd, Hd = (xb - xa) * SX, (top - bot) * SY; o = []
    for gx in range(xa, xb + 1, 250):
        px = P(gx, 0)[0]; o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#ececec"/><text x="%.1f" y="10" font-size="9" fill="#999">%d</text>' % (px, px, Hd, px + 2, gx))
    def xt(t, z):
        if t.get('in0') is None: return t['x']
        l2 = t.get('len2') or t['len']; w = ss((z + t['in0']) / t['len']) - ss((z - t['out0']) / l2)
        return t['plain'] + (t['x'] - t['plain']) * w
    for t in gd['tracks']:
        z0 = xa if t.get('in0') is None else max(xa, -t['in0']); z1 = xb if t.get('in0') is None else min(xb, t['out0'] + (t.get('len2') or t['len']))
        pts = ['%.1f,%.1f' % P(z, xt(t, z)) for z in range(int(z0), int(z1) + 1, 10)]
        o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (' '.join(pts), C_BL, 3.4 if t['main'] else 2.2))
    for p in gd['plats']:
        x1, y1 = P(-420, p['xb']); x2, y2 = P(20, p['xa'])
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#cfe0f4" stroke="#2c5b92"/>' % (x1, y1, x2 - x1, abs(y2 - y1)))
    mains = [t for t in gd['tracks'] if t['main']]
    opp = (mains[1]['x'] if len(mains) == 2 and mains[0]['x'] == 0 else (mains[0]['x'] if mains[0]['x'] != 0 else -4.3))
    o += xo_lines(P, xo, -4.3, 0.0, top, Hd)
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


# ------------------------------------------------------------------ bố cục DỰ KIẾN cho mã mới (đường ga theo cây, như 2-3-1p/q và Shin-Osaka)
def plan_svg(toks, rows, xo, outside, spr=(-1750, -1450, 1030, 1330), links=(), terminal=None):
    """toks: chuỗi mã (P = sân ga; d/D/u/U = đường); rows: [chỉ số ký tự, chỉ số ký tự đường mẹ, in0, len1, out0, len2] (chiều xuống, như bảng HIER);
    outside: {chỉ số ký tự: vị trí ngang NGOÀI ga của đường chính}; vị trí ngang trong ga lấy theo mã (ISL 10,7 m kẹp sân ga, ADJ 4,3 m liền kề), bắc ở trên"""
    lat = {}; y = None; plat_after = False; plats = []
    for i, ch in enumerate(toks):
        if ch == 'P': plat_after = True; continue
        y = 0.0 if y is None else y + (ISL if plat_after else ADJ)
        if plat_after and i > 0: plats.append((lat_prev, y))
        plat_after = False; lat[i] = y; lat_prev = y
    mains = [i for i, ch in enumerate(toks) if ch in 'DU']
    par = {r[0]: r for r in rows}
    def spread(z):       # 0 = ngoài ga (đường chính sát nhau), 1 = trong ga
        return ss((z - spr[0]) / (spr[1] - spr[0])) - ss((z - spr[2]) / (spr[3] - spr[2]))
    def xt(i, z):
        if i in mains: return outside[i] + (lat[i] - outside[i]) * spread(z)
        r = par[i]; p = r[1]; wi = 1.0 if terminal is not None else ss((z + r[2]) / r[3]); wo = ss((z - r[4]) / r[5])
        return (1 - wi) * xt(p, z) + wi * ((1 - wo) * lat[i] + wo * xt(p, z))
    # chữ nhật nền
    SX, SY = 0.46, 6.0; xa, xb = -1500, 1200; top = -8.0      # cùng tỉ lệ và khung với bản vẽ bố cục hiện tại (game_svg)
    P = lambda z, yy: ((z - xa) * SX, (yy - top) * SY)
    Wd, Hd = (xb - xa) * SX, (max(lat.values()) + 8 - top) * SY; o = []
    for gx in range(xa, xb + 1, 250):
        px = P(gx, 0)[0]; o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#ececec"/><text x="%.1f" y="10" font-size="9" fill="#999">%d</text>' % (px, px, Hd, px + 2, gx))
    for i in lat:
        if i in mains: z0, z1 = (xa if terminal is None else terminal), xb
        else: r = par[i]; z0 = -r[2] if terminal is None else terminal; z1 = r[4] + r[5]
        pts = ['%.1f,%.1f' % P(z, xt(i, z)) for z in range(int(z0), int(z1) + 1, 10)]
        o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (' '.join(pts), C_BL, 3.4 if i in mains else 2.2))
    for (ya, yb) in plats:
        x1, y1 = P(-420, ya + 1.2); x2, y2 = P(20, yb - 1.2)
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#cfe0f4" stroke="#2c5b92"/>' % (x1, y1, x2 - x1, y2 - y1))
    for (a, b, z0, ln) in links:      # chữ X giữa hai đường ga (a, b: chỉ số ký tự), ln = chiều dài (m)
        for (ya, yb) in ((lat[a], lat[b]), (lat[b], lat[a])):
            p1, p2 = P(z0, ya), P(z0 + ln, yb)
            o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.6"/>' % (p1[0], p1[1], p2[0], p2[1], C_RED))
        o.append('<text x="%.1f" y="12" font-size="10" font-weight="bold" fill="%s">X</text>' % (P(z0 + ln / 2, 0)[0] - 4, C_RED))
    dm = [i for i in mains if toks[i] == 'D'][0]; um = [i for i in mains if toks[i] == 'U'][0]
    # xo: hai đường chính ngoài ga: b = đường ta (D, phía bắc), a = đường đối diện (U)
    PP = lambda z, yy: P(z, yy)
    for e in xo:
        side, kind = e[0], e[1]; gap = e[2] if len(e) > 2 else None; ext = e[3] if len(e) > 3 else 0
        z = (-(420 + gap) - XLEN if side == 'b' else 20 + gap) if gap is not None else (-(1300 + (ext or 0)) if side == 'b' else 720 + (ext or 0))
        yd0, yu0 = xt(dm, z), xt(um, z); L = 200 if abs(yu0 - yd0) > 6 else XLEN      # hai đường chính cách 10,7 m (kẹp sân ga): ghi dài 200 m (18 × độ lệch)
        yd1, yu1 = xt(dm, z + L), xt(um, z + L)
        lines = {'d': [((yd0, yu1), None), ((yu0, yd1), None)], 'r': [((yd0, yu1), None)], 's': [((yu0, yd1), None)]}[kind]
        for ((ya, yb), _) in lines:
            p1, p2 = PP(z, ya), PP(z + L, yb)
            o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.6"/>' % (p1[0], p1[1], p2[0], p2[1], C_RED))
        o.append('<text x="%.1f" y="12" font-size="10" font-weight="bold" fill="%s">%s</text>' % (PP(z + XLEN / 2, 0)[0] - 4, C_RED, {'d': 'X', 'r': 'r', 's': 's'}[kind]))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


# ------------------------------------------------------------------ kết quả đọc từng ga
# new: dict(toks=..., rows=[...], outside={...}) khi cần mã bố cục mới; code_new: mã sẵn có hoặc tên mã mới.
# xo viết theo chiều XUỐNG (trái → phải trong hình): [phía ('b' tây / 'a' đông), loại ('d' chữ X, 's' = từ đường NAM sang đường BẮC, 'r' = ngược lại), gap, ext]; bắc = trên hình = đường ta chiều xuống.
INFO = {
 'Tokyo': dict(plat='3 sân ga đảo, 6 đường, ga cuối (đường kết thúc ở cản đầu x = 10): đảo bắc kẹp T1 (y 26,3) và T2 (y 44,6); đảo giữa kẹp hai đường chính T3 (y 53,8) và T4 (y 72,0); đảo nam kẹp T5 (y 81,1) và T6 (y 99,3)',
               code_new='3-4-1t', xo_new=[['a', 'd']], verdict='sửa mã bố cục + xo',
               wf='không có (ga cuối)',
               ef='T1 → T2 → đường chính bắc: nét chéo của T1 (x = 73–88) đi qua đúng điểm nhập của T2 (T2 kết thúc ở x = 83 trên nét chéo); T6 → T5 → đường chính nam: T6 nhập T5 ở x = 73–83 rồi T5 nhập đường chính nam ở x = 88–93; chữ X giữa hai đường chính ở x = 98–108 (cách đầu đông sân ga khoảng 240 m)',
               note='Hiện tại là 3-6-0 (dPddPuuPu). Theo bạn (4/12/2026) ghi phải đi theo cây: đường rìa → đường nhánh → đường chính (cả hai phía). Mã mới 3-4-1t (dPdDPUuPu): T2 rẽ từ đường chính bắc, T1 rẽ từ T2; T5 rẽ từ đường chính nam, T6 rẽ từ T5; hai đường chính kẹp đảo giữa (10,7 m). Chữ X trong sơ đồ chỉ rộng 10 đơn vị (80 m) nhưng theo bạn (4/12/2026) chữ X phải nằm NGOÀI ga: hai đường chính khép về 4,3 m ngay sau chỗ hai nhánh nhập xong (z = 400…570 m) rồi mới tới chữ X ở vị trí chuẩn (z = 720…870 m): làn camera của tàu xuất phát từ nhóm đường ngược chiều chuyển sang đường ta đúng ở chỗ này [I]. Loại: các đường dẫn depot Oi / Tokyo (x > 110: y = 44,6 và 62,9 ở x = 137–157, các nét chéo tới nhãn A).',
               new=dict(toks='dPdDPUuPu', rows=[[2, 3, 726, 82, 245, 82], [0, 2, 644, 164, 81, 164], [6, 5, 726, 82, 245, 82], [8, 6, 644, 164, 81, 164]], outside={3: 15.0, 5: 19.3}, spr=(-1320, -1150, 400, 570), terminal=-460)),
 'Shinagawa': dict(plat='2 sân ga đảo; hai đường chính nở đều ra hai bên thành hai đường chính rìa (T1 bắc, T4 nam), mỗi bên một đường nhánh kề đảo (T2, T3); phía đông có chữ X giữa hai đường nhánh trước khi nhập lại [theo bạn 4/12/2026, cùng bố cục Nagoya]',
                   code_new='2-2-1g', xo_new=[], verdict='sửa mã bố cục + xo',
                   wf='không có ghi chéo đơn (nét chéo s ở x = 309–319 trong sơ đồ gốc bỏ theo bạn 4/12/2026)',
                   ef='chữ X giữa hai đường nhánh (theo bạn); trong sơ đồ gốc phía đông có hai nét chéo bắt chéo nhau ở x = 383–398 (T3 → T1 và T2 → T4) và T1 nhập lại đường chính ở x = 408–423: tôi coi cặp bắt chéo là chữ X giữa hai nhánh',
                   note='Sơ đồ gốc vẽ một đảo nằm giữa hai đường chính; bạn chọn bố cục như Nagoya (hai đường chính rìa, mỗi bên một nhánh, chữ X phía đông) nên dùng chung mã mới 2-2-1g (DPduPU). Sơ đồ: đường chính nam hiện nằm sát đảo thứ hai, nếu muốn đúng sơ đồ hơn thì dùng 2-4-0g (dPdDPU, đã bỏ). Loại: đường cụt y = 62,9 (x = 251–315) cùng hai nét chéo nối với nó, và vùng Tokyo / depot Oi (x < 222).',
                   new=dict(toks='DPduPU', rows=[[2, 0, 644, 164, 240, 164], [3, 5, 644, 164, 240, 164]], outside={0: 10.7, 5: 15.0}, spr=(-1250, -800, 470, 920), links=[(2, 3, 60, 120)])),
 'Shin-Yokohama': dict(plat='2 sân ga đảo; mỗi đảo kẹp một đường chính và một đường rìa (T1, T2 chính, T3 chính, T4)', code_new='2-4-0', xo_new=[['b', 'r'], ['a', 's']],
                       verdict='sửa xo', wf='một ghi chéo đơn r (bắc → nam) ở x = 452–462', ef='một ghi chéo đơn s (nam → bắc) ở x = 555–565',
                       note='Mặc định cũ: chữ X ở cả hai đầu. Sơ đồ chỉ có hai ghi đơn, mỗi đầu một. Các nét chéo của Shinagawa (x < 425) thuộc ga trước.'),
 'Odawara': dict(plat='2 sân ga bên (bắc, nam); mỗi bên một đường rìa (loop) rẽ từ đường chính', code_new='2-2-1', xo_new=[['b', 's', None, 190], ['b', 'r']], verdict='sửa xo',
                 wf='hai ghi chéo đơn liền nhau hình chữ Λ: s ở x = 285–295, r ở x = 300–310', ef='không có ghi chéo', note='Mặc định cũ: chữ X ở cả hai đầu.'),
 'Atami': dict(plat='2 sân ga bên kề thẳng hai đường chính; KHÔNG có đường rìa (không tránh được)', code_new='2-2-0', xo_new=[], verdict='sửa xo',
               wf='không có ghi chéo', ef='không có ghi chéo (hình kết thúc ở x = 531)', note='Bố cục 2-2-0 đúng; xo rỗng (mặc định cũ vẽ chữ X hai đầu, sơ đồ không có ghi nào).'),
 'Mishima': dict(plat='1 sân ga đảo kẹp hai đường đỗ (bắc y 82,1, nam y 100,3); hai đường chính nở đều ra hai bên thành hai đường chính rìa (y 72,9 và 91,2/109,4), mỗi bên một đường nhánh kề đảo; phía đông có chữ X giữa hai đường nhánh trước khi nhập lại [theo bạn 4/12/2026, cùng bố cục Nagoya]', code_new='1-2-1m', xo_new=[], verdict='sửa mã bố cục + xo',
                 wf='không có ghi chéo giữa hai đường chính', ef='các nét chéo giữa hai đường đỗ ở x = 157–187 (u → d, d → đường vòng nam) tôi gộp thành chữ X giữa hai nhánh; hai đường nhánh nhập lại hai đường chính ở x = 167–177 (bắc) và x = 241–250 (nam, qua đường vòng y 109,4)',
                 note='Mã mới 1-2-1m (DdPuU): giống 1-2-1 nhưng đường nhánh rẽ theo cây từ đường chính, có chữ X giữa hai nhánh phía đông (dài 200 m vì hai nhánh cách nhau 10,7 m qua đảo, 18 × độ lệch) và hai đường chính nở đều ra. Loại: toàn bộ cụm depot Mishima và các đường dẫn ở phía bắc đường chính bắc (nhãn 三島車両所, y ≤ 63,8) cùng nét chéo (182–196, 63,8 ↔ 72,9).',
                 new=dict(toks='DdPuU', rows=[[1, 0, 726, 82, 320, 82], [3, 4, 726, 82, 320, 82]], outside={0: 7.5, 4: 11.8}, spr=(-1100, -780, 460, 780), links=[(1, 3, 60, 200)])),
 'Shin-Fuji': dict(plat='2 sân ga bên; mỗi bên một đường rìa', code_new='2-2-1', xo_new=[], verdict='sửa xo', wf='không có ghi chéo', ef='không có ghi chéo', note='Chỉ có hai đường rìa rẽ và nhập; không ghi chéo giữa hai đường chính.'),
 'Shizuoka': dict(plat='2 sân ga bên; mỗi bên một đường rìa', code_new='2-2-1', xo_new=[['b', 'r'], ['a', 's'], ['a', 'r', None, 190]], verdict='sửa xo',
                  wf='một ghi chéo đơn r ở x = 383–393', ef='hai ghi chéo đơn liền nhau hình chữ Λ: s ở x = 477–487, r ở x = 492–502',
                  note='Loại: hai đường cụt phía bắc (y = 13,7 và 22,8, x = 266–340) cùng nét chéo nối vào đường chính bắc (x = 339–349): đường lưu tàu / dẫn depot [?].'),
 'Kakegawa': dict(plat='2 sân ga bên; mỗi bên một đường rìa', code_new='2-2-1', xo_new=[], verdict='sửa xo', wf='không có ghi chéo', ef='không có ghi chéo', note='Chỉ có hai đường rìa rẽ và nhập.'),
 'Hamamatsu': dict(plat='2 sân ga bên; mỗi bên một đường rìa', code_new='2-2-1', xo_new=[['b', 's', None, 190], ['b', 'r'], ['a', 's']], verdict='sửa xo',
                   wf='hai ghi chéo đơn liền nhau hình chữ Λ: s ở x = 9–19, r ở x = 24–34', ef='chỉ giữ một ghi chéo đơn s ở x = 118–128 (gần ga nhất, theo bạn 4/12/2026); bỏ r ở x = 147–157 và s ở x = 241–251',
                   note='Loại: đường y = 63,8 (x = 157–231) cùng ba nét chéo nối với nó, một nối với đường vào depot Hamamatsu (nhãn B, y 73,0 → 63,8): đường tránh/depot [?]: tôi coi là đường vào depot nên loại, nếu bạn cho là đường tránh thật thì nói.'),
 'Toyohashi': dict(plat='1 sân ga bên (bắc) + 1 sân ga đảo (nam); phía bắc 1 đường rìa; phía nam 2 đường nối tiếp (T4 y 63,7 kề đảo bắc, T5 y 82,1 kề đảo nam): đường ngoài là nét chéo thẳng từ đường chính, đường trong bắt đầu giữa nét chéo', code_new='2-3-1q', xo_new=[], verdict='sửa mã bố cục + xo',
                   wf='không có ghi chéo (ghi s ở x = 241–251 bỏ theo bạn 4/12/2026)', ef='không có ghi chéo (chữ X ở x = 551–560 không tính cho ga nào, xem Mikawa-Anjo)',
                   note='Đổi 2-3-1 → 2-3-1q (cùng ký hiệu PdDUuPu nhưng đường rìa nam rẽ từ đường nhánh, giống Shin-Iwakuni): sơ đồ vẽ đường ngoài (T5) là nét chéo thẳng từ đường chính, đường trong (T4) tách ra giữa nét chéo, nghĩa là cả hai chung đoạn đầu, không xuyên qua nhau [I].'),
 'Mikawa-Anjo': dict(plat='2 sân ga bên; mỗi bên một đường rìa', code_new='2-2-1', xo_new=[], verdict='sửa xo', wf='không có ghi chéo (chữ X ở x = 551–560, cách sân ga khoảng 640 m, bỏ theo bạn 4/12/2026)', ef='không có ghi chéo (hình kết thúc ở x = 718)', note='Không có ghi chéo nào.'),
 'Nagoya': dict(plat='2 sân ga đảo; hai đường chính nằm NGOÀI CÙNG (T1 bắc, T4 nam), hai đường đỗ T2, T3 ở GIỮA, mỗi đảo kẹp một đường chính và một đường đỗ; hai đường chính cách nhau 45,6 đơn vị trong ga (khoảng 25,7 m)', code_new='2-2-1g', xo_new=[],
                verdict='sửa mã bố cục + xo',
                wf='T2 tách từ đường chính bắc ở x = 9–19; T4 → T3 tách từ đường chính nam ở x = 9–19; hình bắt đầu ngay ở đây nên không biết có ghi chéo phía tây [?]', ef='sau sân ga có chữ X giữa T2 và T3 ở x = 83–88 (cách đầu đông sân ga khoảng 40 m), rồi T3 nhập đường chính nam ở x = 93–103 và T2 nhập đường chính bắc ở x = 93–113; sau đó hai đường chính khép lại ở x = 246–275',
                note='Hiện tại là 2-4-0 (mỗi đường chính kề một đảo, đường rìa ngoài cùng). Sơ đồ ngược lại: đường chính ở ngoài cùng, đường đỗ ở trong, nên cần mã mới 2-2-1g (DPduPU): T2 rẽ từ đường chính bắc, T3 rẽ từ đường chính nam; từ hai đường chính sát nhau (4,3 m) nở đều ra hai bên thành hai đường chính rìa cách nhau 25,7 m kẹp hai đảo (giãn dần như Shin-Osaka), mỗi bên rẽ thêm một đường nhánh; phía đông có chữ X giữa hai đường nhánh trước khi chúng nhập lại đường chính rồi hai đường chính khép về 4,3 m. Loại: thang depot Nagoya (nhãn C, y 45,6–73,0, x = 98–195 và nét chéo dẫn tới), lối vào depot (x = 251–265) và nét dịch đường chính bắc (x = 246–275).',
                new=dict(toks='DPduPU', rows=[[2, 0, 644, 164, 240, 164], [3, 5, 644, 164, 240, 164]], outside={0: 10.7, 5: 15.0}, spr=(-1250, -800, 470, 920), links=[(2, 3, 60, 120)])),
 'Gifu-Hashima': dict(plat='2 sân ga đảo; mỗi đảo kẹp hai đường đỗ (T1, T2 bắc; T5, T6 nam) và hai đường chính ở GIỮA không kề sân ga; đường ngoài rẽ từ đường trong (T1 từ T2; T6 từ T5)', code_new='2-4-1g', xo_new=[['b', 's'], ['a', 'r']], verdict='sửa mã bố cục + xo',
                      wf='một ghi chéo đơn s ở x = 324–334', ef='một ghi chéo đơn r ở x = 447–457 (hai ghi s ở x = 526–536 và r ở x = 541–551 thuộc Maibara)',
                      note='Hiện tại là 2-4-1 (dPdDUuPu). Sơ đồ: đường ngoài T1 rẽ từ đường trong T2 (nét chéo x = 349–359) và T6 rẽ từ T5 (x = 349–359): cần cây ghi như 2-3-1p nên mã mới 2-4-1g cùng ký hiệu dPdDUuPu nhưng đường rìa rẽ từ đường nhánh (không xuyên qua đường nhánh), như đã sửa cho Himeji, Shin-Iwakuni [I].',
                      new=dict(toks='dPdDUuPu', rows=[[2, 3, 726, 82, 245, 82], [0, 2, 644, 164, 81, 164], [5, 4, 726, 82, 245, 82], [7, 5, 644, 164, 81, 164]], outside={3: 15.0, 4: 19.3})),
 'Maibara': dict(plat='1 sân ga bên (bắc) + 1 sân ga đảo (nam); phía bắc 1 đường rìa; phía nam 2 đường nối tiếp (đường ngoài là nét chéo thẳng từ đường chính, đường trong bắt đầu giữa nét chéo)', code_new='2-3-1q', xo_new=[['b', 's', None, 190], ['b', 'r'], ['a', 'd']], verdict='sửa mã bố cục + xo',
                 wf='hai ghi chéo đơn liền nhau hình chữ Λ: s ở x = 526–536, r ở x = 541–551', ef='chữ X ở x = 654–664 (cách sân ga khoảng 130 m)',
                 note='Cùng loại với Toyohashi: đổi 2-3-1 → 2-3-1q (đường rìa nam rẽ từ đường nhánh). Hai ghi s, r phía tây nằm giữa Gifu-Hashima và Maibara, gần Maibara hơn (50 đơn vị so với 108).'),
 'Kyoto': dict(plat='2 sân ga đảo; hai đường chính ở giữa, mỗi đường kề một đảo; mỗi đảo còn một đường rìa ngoài (T1, T4)', code_new='2-4-0', xo_new=[['a', 'd']], verdict='sửa xo',
               wf='không có ghi chéo (hình bắt đầu ngay trước ghi rẽ đường rìa)', ef='chữ X ở x = 275–285 (cách sân ga khoảng 160 m)',
               note='Mặc định cũ: chữ X cả hai đầu; sơ đồ chỉ có chữ X phía đông. Loại: toàn bộ phần phía đông x > 290 (depot Osaka thứ nhất 大阪第一車両所, bãi Ritto, đường nối tuyến thường) [?: phía tây không có trong hình].'),
}


def xo_text(xo):
    return '[' + ', '.join("['%s', '%s'%s]" % (e[0], e[1], (', %s' % ('None' if e[2] is None else e[2]) + (', %s' % e[3] if len(e) > 3 else '')) if len(e) > 2 else '') for e in xo) + ']'


CSS = """body{font:14px/1.55 system-ui,sans-serif;margin:16px;color:#111;background:#fff}h1{font-size:20px}h2{font-size:17px;margin-top:34px;border-top:2px solid #cfd8e3;padding-top:10px}h3{font-size:15px;margin:26px 0 4px}h4{font-size:13px;margin:10px 0 2px}
.scroll{overflow:auto;max-width:100%}table{border-collapse:collapse;margin:8px 0;font-size:12.5px}td,th{border:1px solid #ccd;padding:3px 7px;vertical-align:top}th{background:#eef2f7}.note{color:#444;max-width:1100px}code{background:#f1f3f6;padding:0 3px}
.k{display:inline-block;width:26px;height:0;border-top:3px solid;vertical-align:middle;margin-right:5px}.bad{color:#b02020;font-weight:bold}.ok{color:#1b7a3c}.fix{color:#b36b00;font-weight:bold}"""


def main():
    cur = cur_info(); h = []
    h.append('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tokaido: Tokyo đến Kyoto, phân tích và đề xuất</title><style>' + CSS + '</style></head><body>')
    h.append('<h1>Tuyến Tokaido, từ Tokyo tới Kyoto (16 ga): phân tích sơ đồ và đề xuất</h1>')
    h.append('<p class="note">Nguồn: <b>配線略図.net</b> (CC BY 4.0, https://www.haisenryakuzu.net/), bảy hình <code>tokaido/020_01–020_07</code>; vẽ lại từ số liệu, không nhúng SVG gốc. 1 đơn vị sơ đồ ngang = 8,15 m [I]. Đây là <b>bản thảo, chưa áp dụng vào game</b>. Tạo bởi <code>tools/haisen_tokaido.py</code>. Shin-Osaka đã làm. Quy tắc ghi (bạn chốt 4/12/2026): đường rìa → đường nhánh → đường chính (cây), không xuyên qua đường nhánh.</p>')
    h.append('<h2>1. Phân loại các nét trong sơ đồ</h2><ul>'
             '<li><span class="k" style="border-color:%s"></span><b>Ray Shinkansen (1435 mm, nét xanh dày <code>#0070c0</code>)</b>: đường thẳng xanh, nét chéo là ghi (đỏ).</li>'
             '<li><span class="k" style="border-color:#2c5b92;background:#cfe0f4;height:8px"></span><b>Sân ga</b>: hình chữ nhật xanh nhạt: sân ga đảo (cao 8 đơn vị) hoặc sân ga bên (chỉ vẽ một cạnh, cao 1,6 đơn vị).</li>'
             '<li><span class="k" style="border-color:%s;border-top-style:dashed"></span><b>Ray Shinkansen BỊ LOẠI</b> (cam, nét đứt): lối vào depot, đường cụt/lưu tàu, vùng ga Tokyo, nét chuyển đường chính.</li>'
             '<li><span class="k" style="border-color:%s;border-top-width:1px"></span><b>Tuyến thường (1067 mm, nét xanh đậm mảnh)</b>: Tokaido Honsen và các tuyến khác, nhà ga phụ, nhà xưởng: LOẠI hoàn toàn.</li>'
             '<li><b>Hộp xám</b>: nhà cửa, depot, chú thích: bỏ. Bốn hình phụ <code>020_08–020_11</code> là Shin-Osaka (đã làm) và các depot Tokyo/Oi, Hamamatsu, Nagoya: không có ga nào của danh sách, bỏ cả hình.</li></ul>' % (C_BL, C_OR, C_PK))
    h.append('<h3>Bảy hình, tô theo phân loại</h3>')
    for fid in FIGS:
        h.append('<h4>tokaido/%s.svg</h4><div class="scroll">%s</div>' % (fid, fig_svg(fid)))
    h.append('<h2>2. Tóm tắt 16 ga: giữ, sửa xo hay sửa mã bố cục</h2>')
    h.append('<p class="note"><b>Cả 16 ga hiện dùng mặc định cũ</b>: chữ X kép ở cả hai đầu (cách 1300 m trước, 720 m sau vạch dừng). Sơ đồ gốc không như vậy: nhiều ga chỉ có ghi chéo đơn s / r (thường hình chữ Λ), vài ga không có ghi chéo nào (Shinagawa, Atami, Mishima, Shin-Fuji, Kakegawa, Toyohashi, Mikawa-Anjo). Bảy ga cần mã bố cục mới hoặc đổi mã: Tokyo (3-4-1t), Shinagawa và Nagoya (cùng mã mới 2-2-1g), Mishima (1-2-1m), Gifu-Hashima (2-4-1g), Toyohashi + Maibara (đổi sang 2-3-1q). Không ga nào cần bỏ khỏi danh sách.</p>')
    rows = []
    for fid, en, jp, x0 in STS:
        I = INFO[en]; c = cur[en]
        cls = 'fix' if 'mã' in I['verdict'] else 'bad'
        rows.append('<tr><td><b>%s</b><br>%s</td><td><code>%s</code><br>X kép hai đầu (mặc định)</td><td>%s</td><td><code>%s</code></td><td><code>%s</code></td><td class="%s">%s</td></tr>' % (en, jp, c['lay'], html.escape(I['plat']), I['code_new'], html.escape(xo_text(I['xo_new'])), cls, I['verdict']))
    h.append('<div class="scroll"><table><tr><th>Ga</th><th>Hiện tại</th><th>Theo sơ đồ gốc</th><th>Mã bố cục đề xuất</th><th><code>xo</code> đề xuất (chiều xuống)</th><th>Kết luận</th></tr>' + ''.join(rows) + '</table></div>')
    h.append('<p class="note"><code>xo</code>: <code>[phía, loại, gap, ext]</code>; phía <code>b</code> = tây (phía Tokyo), <code>a</code> = đông (phía Osaka) khi đi chiều xuống; loại <code>d</code> = chữ X, <code>s</code> = đường chéo từ nam sang bắc, <code>r</code> = từ bắc sang nam (theo chiều đi Osaka); <code>gap</code> = mét từ mép sân ga (không có = vị trí chuẩn 1300 m trước / 720 m sau vạch dừng); <code>ext</code> = lùi thêm ra xa (190 = 150 m ghi + 40 m cách). Chiều lên đối xứng quay 180°. Bắc = đường phía trên trong hình = đường chính chiều xuống.</p>')
    h.append('<h2>3. Từng ga: sơ đồ đã lọc và bố cục trong game</h2>')
    for fid, en, jp, x0 in STS:
        I = INFO[en]; c = cur[en]
        h.append('<h3>%s %s <span style="font-weight:normal;color:#666">(%s, sân ga từ x = %.0f)</span></h3>' % (en, jp, fid, x0))
        h.append('<div class="scroll">%s</div>' % crop_svg(fid, en, x0))
        h.append('<ul><li><b>Sân ga và đường:</b> %s.</li><li><b>Phía tây (Tokyo):</b> %s.</li><li><b>Phía đông (Osaka):</b> %s.</li>%s</ul>' % (html.escape(I['plat']), html.escape(I['wf']), html.escape(I['ef']), ('<li>%s</li>' % html.escape(I['note'])) if I['note'] else ''))
        gnow = game_data(c['lay'])
        h.append('<h4>Hiện tại trong game (<code>%s</code>, chữ X kép ở cả hai đầu)</h4><div class="scroll">%s</div>' % (c['lay'], game_svg(gnow, [['b', 'd'], ['a', 'd']])))
        if 'new' in I:
            n = I['new']
            h.append('<h4>Đề xuất (mã MỚI <code>%s</code> = <code>%s</code>; <code>xo</code> = <code>%s</code>; bản thảo vẽ riêng, chưa có trong layout.js)</h4><div class="scroll">%s</div>' % (I['code_new'], n['toks'], html.escape(xo_text(I['xo_new'])), plan_svg(n['toks'], n['rows'], I['xo_new'], n['outside'], n.get('spr', (-1750, -1450, 1030, 1330)), n.get('links', ()), n.get('terminal'))))
            h.append('<p class="note">Bảng ghi dự kiến <code>[chỉ số ký tự, đường mẹ, in0, len1, out0, len2]</code> (mét, độ dài ghi = 13 × độ lệch + 25 m ≈ 1:10 như các mã HIER): <code>%s</code></p>' % html.escape(json.dumps(n['rows'])))
        else:
            gnew = game_data(I['code_new'])
            h.append('<h4>Đề xuất (<code>%s</code>, <code>xo</code> = <code>%s</code>)</h4><div class="scroll">%s</div>' % (I['code_new'], html.escape(xo_text(I['xo_new'])), game_svg(gnew, I['xo_new'])))
    h.append('<h2>4. Những gì bị loại</h2><table><tr><th>Ở đâu</th><th>Loại gì</th></tr>'
             '<tr><td>020_01, 110 &lt; x &lt; 222</td><td>đường dẫn depot Tokyo thứ nhất / Oi (nhãn A, 東京第一車両所 / 大井車両基地)</td></tr>'
             '<tr><td>020_01, trước Shinagawa</td><td>đường cụt y = 62,9 (x = 251–315) giữa hai đường chính và hai nét chéo nối nó (hình chữ X nhỏ ở x = 304–314)</td></tr>'
             '<tr><td>020_02</td><td>không có gì phải loại (đường thường và trạm bảo dưỡng Kamonomiya 鴨宮保守基地 vẽ bằng màu tuyến thường)</td></tr>'
             '<tr><td>020_03, Mishima</td><td>depot Mishima (三島車両所): cụm khoảng 20 đường song song (y 4,6–54,7, x = 200–300) và đường dẫn vào (y 45,6–63,8, x = 94–364) cùng các nét chéo nối với đường chính bắc</td></tr>'
             '<tr><td>020_04, trước Shizuoka</td><td>hai đường cụt y = 13,7 và 22,8 (x = 266–340) và nét chéo nối vào đường chính bắc (x = 339–349)</td></tr>'
             '<tr><td>020_05, Hamamatsu</td><td>đường y = 63,8 (x = 157–231) và ba nét chéo nối nó (x = 152–167, 231–236), một nối với đường vào depot Hamamatsu (nhãn B)</td></tr>'
             '<tr><td>020_06, Nagoya</td><td>thang depot Nagoya (nhãn C): bốn đường y = 45,6, 54,6, 63,7, 73,0 (x = 98–195) và các nét chéo nối; lối vào depot (x = 251–265) và nét dịch đường chính bắc (x = 246–275)</td></tr>'
             '<tr><td>020_07, x &gt; 290</td><td>toàn bộ phía đông Kyoto: depot Osaka thứ nhất (大阪第一車両所), bãi Ritto (栗東), đường nối tuyến thường (khoảng 60 nét, kể cả nhóm đường song song dày đặc y 100–210)</td></tr>'
             '<tr><td>Mọi hình</td><td>tuyến thường (Tokaido Honsen, ...), nhà ga phụ, nhà xưởng, chú thích #1, #2, #3 (vị trí cầu/hầm)</td></tr></table>')
    h.append('<h2>5. Điều cần bạn xác nhận</h2><ul>'
             '<li><b>Shinagawa, Mishima, Nagoya</b>: cùng kiểu (hai đường chính nở ra hai bên, mỗi bên một nhánh, chữ X giữa hai nhánh phía đông). Shinagawa dùng chung mã 2-2-1g với Nagoya.</li>'
             '<li><b>Nagoya</b>: hai đường chính nằm ngoài cùng, hai đường đỗ ở giữa (khác 2-4-0 hiện tại). Hình bắt đầu ngay tại ga nên không biết phía tây có ghi chéo không: tôi để xo rỗng.</li>'
             '<li><b>Gifu-Hashima, Toyohashi, Maibara</b>: đường rìa ngoài rẽ từ đường rìa trong (cây ghi, như Himeji, Shin-Iwakuni).</li>'
             '<li><b>Hamamatsu</b>: đường y = 63,8 (x = 157–231) tôi coi là đường vào depot (nhãn B) nên loại; nếu nó là đường tránh thật thì phải thêm mã bố cục có đường tránh không sân ga.</li>'
             '<li><b>Shizuoka</b>: hai đường cụt phía bắc coi là đường lưu tàu nên loại.</li></ul>')
    h.append('</body></html>')
    open(OUT, 'w', encoding='utf-8').write('\n'.join(h))
    print('ok', OUT, os.path.getsize(OUT))


if __name__ == '__main__': main()
