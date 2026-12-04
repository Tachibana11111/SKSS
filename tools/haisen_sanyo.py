# -*- coding: utf-8 -*-
# Phân tích 17 ga Sanyo (Shin-Kobe … Kokura) từ sơ đồ 配線略図.net (CC BY 4.0, sanyo/010_01–010_09): phân loại từng nét, tách ga / ray / tuyến thường / depot, đọc cấu trúc từng ga.
# KHÔNG sửa game, KHÔNG nhúng SVG gốc (chỉ đọc số liệu bằng haisen_yam_aki.read_fig). Chạy: python -I -X utf8 tools/haisen_sanyo.py -> docs/data/haisen/sanyo_plan.html
import sys, os, json, html, subprocess, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import haisen_yam_aki as H

ROOT = H.ROOT
OUT = os.path.join(ROOT, 'sanyo_plan.html')
M_U = 8.15
BLUE, CONV = '#0070c0', '#002060'          # ray Shinkansen (1435 mm), tuyến thường (mảnh)
C_BL, C_RED, C_OR, C_PK, C_GR = '#0b5cad', '#d12f2f', '#d9822b', '#c98ab0', '#8a96a3'

# (hình, mã ga game, tên Nhật, x đầu sân ga trong hình, ghi chú); thứ tự theo tuyến
STS = [
 ('010_01', 'Shin-Kobe', '新神戸', 467, ''), ('010_02', 'Nishi-Akashi', '西明石', 197, ''), ('010_02', 'Himeji', '姫路', 551, ''),
 ('010_03', 'Aioi', '相生', 20, ''), ('010_03', 'Okayama', '岡山', 295, ''),
 ('010_04', 'Shin-Kurashiki', '新倉敷', 20, ''), ('010_04', 'Fukuyama', '福山', 138, ''), ('010_04', 'Shin-Onomichi', '新尾道', 472, ''),
 ('010_05', 'Mihara', '三原', 20, ''), ('010_05', 'Higashi-Hiroshima', '東広島', 256, ''), ('010_05', 'Hiroshima', '広島', 462, ''),
 ('010_06', 'Shin-Iwakuni', '新岩国', 80, ''), ('010_06', 'Tokuyama', '徳山', 235, ''), ('010_06', 'Shin-Yamaguchi', '新山口', 390, ''), ('010_06', 'Asa', '厚狭', 525, ''),
 ('010_07', 'Shin-Shimonoseki', '新下関', 90, ''), ('010_07', 'Kokura', '小倉', 300, ''),
]
FIGS = ['010_0%d' % i for i in range(1, 10)]


def load(fid):
    g = H.read_fig(os.path.join(ROOT, 'sanyo/%s.svg' % fid))
    hs, ds = {}, []
    for l in g['L']:
        if l['c'] != BLUE: continue
        if abs(l['y1'] - l['y2']) < .3: hs.setdefault(round(l['y1'], 1), []).append(sorted((l['x1'], l['x2'])))
        else: ds.append(dict(x1=l['x1'], y1=l['y1'], x2=l['x2'], y2=l['y2']))
    trk = {}
    for y, segs in hs.items():
        segs.sort(); m = [segs[0][:]]
        for a, b in segs[1:]:
            if a <= m[-1][1] + .6: m[-1][1] = max(m[-1][1], b)
            else: m.append([a, b])
        trk[y] = m
    return g, trk, ds


def plats_of(g):
    P = []
    for r in g['R']:
        if r['w'] < 20: continue
        P.append(dict(x=r['x'], y=r['y'], w=r['w'], h=r['h'], kind='đảo' if r['h'] > 6 else 'bên'))
    return P


def analyse(fid, en, x0):
    g, trk, ds = load(fid)
    ps = [p for p in plats_of(g) if abs(p['x'] - x0) < 3]
    px0 = x0; px1 = x0 + (ps[0]['w'] if ps else 54)
    fx0 = min(v for l in g['L'] for v in (l['x1'], l['x2'])); fx1 = max(v for l in g['L'] for v in (l['x1'], l['x2']))
    # đường nằm trên chiều dài sân ga
    plat_tr, mains = [], []
    for y, segs in sorted(trk.items()):
        for a, b in segs:
            if a <= px0 + 8 and b >= px1 - 8:
                plat_tr.append(y)
                if a <= px0 - 90 and b >= px1 + 90: mains.append(y)
                break
    return dict(en=en, fid=fid, px0=px0, px1=px1, plats=ps, tracks=plat_tr, mains=mains, fx0=fx0, fx1=fx1, g=g, trk=trk, ds=ds)


def level_of(trk, y):
    best = None
    for t in trk:
        if abs(t - y) < 0.8 and (best is None or abs(t - y) < abs(best - y)): best = t
    return best


def classify_diags(S, win=260):
    trk, ds, px0, px1 = S['trk'], S['ds'], S['px0'], S['px1']
    out = []
    used = set()
    for i, a in enumerate(ds):
        for j, b in enumerate(ds):
            if j <= i: continue
            if abs(a['x1'] - b['x2']) < .7 and abs(a['x2'] - b['x1']) < .7 and abs(a['y1'] - b['y1']) < .7 and abs(a['y2'] - b['y2']) < .7: used.add(i); used.add(j); a['xo'] = True
    for i, d in enumerate(ds):
        xa, xb = sorted((d['x1'], d['x2']))
        if xb < px0 - win or xa > px1 + win: continue
        if i in used and not d.get('xo'): continue
        ya, yb = level_of(trk, d['y1']), level_of(trk, d['y2'])
        side = 'tây' if xb <= px0 + 5 else ('đông' if xa >= px1 - 5 else 'trong ga')
        kind = 'X' if d.get('xo') else ('nối' if (ya in S['mains'] and yb in S['mains']) else 'ghi')
        out.append(dict(i=i, side=side, kind=kind, xa=xa, xb=xb, ya=ya, yb=yb, y1=d['y1'], y2=d['y2'], d=d))
    return out



# ------------------------------------------------------------------ kết quả đọc từng ga (người đọc xác nhận từng nét; số đo theo đơn vị sơ đồ, 1 đơn vị = 8,15 m)
# code_now: mã bố cục hiện tại trong game (xo: mặc định cũ = chữ X kép ở cả hai đầu, ở 1300 m trước / 720 m sau vạch dừng);
# code_new, xo_new: đề xuất. xo viết theo chiều XUỐNG: [side ('b' tây / 'a' đông), kind ('d' chữ X, 's' = đường chéo từ đường ngược chiều sang đường ta, 'r' = ngược lại), gap (m từ mép sân ga), ext (m lùi thêm ra xa)]
#   s = đường chéo từ đường chính SÚT sang BẮC (nam → bắc theo chiều đi Hakata); r = từ BẮC sang NAM.
# remove: các nét xanh bị loại (depot, đường cụt, tín hiệu trường), mô tả bằng vùng x và mức y.
INFO = {
 'Shin-Kobe': dict(plat='2 sân ga bên (bắc, nam) kẹp hai đường chính, không có đường nhánh', code_new='2-2-0', xo_new=[], wf='không có ghi chéo (chữ X ở x = 388–398 thuộc cổ ga Shin-Osaka, đã làm)', ef='không có trong hình (hình kết thúc ngay sau sân ga)', verdict='sửa xo', note='Mặc định cũ: chữ X kép hai đầu; sơ đồ không có ghi chéo nào thuộc Shin-Kobe: xo rỗng (đã sửa theo bạn 3/12/2026).'),
 'Nishi-Akashi': dict(plat='2 sân ga bên; mỗi bên một đường nhánh (loop) từ đường chính', code_new='2-2-1', xo_new=[['b', 'r', None, 190], ['b', 's']], wf='hai ghi chéo đơn ngược chiều liền nhau (hình chữ V): r ở x = 157–167, s ở x = 172–182', ef='không có ghi chéo', verdict='sửa xo', note='Mặc định cũ: chữ X ở cả hai đầu. Sơ đồ chỉ có hai ghi đơn r, s ở phía tây.'),
 'Himeji': dict(plat='1 sân ga đảo ở phía bắc (hai mặt) + 1 sân ga bên ở phía nam; phía bắc 2 đường nhánh nối tiếp (đường rìa rẽ từ đường nhánh), phía nam 1', code_new='2-3-1p', xo_new=[['b', 'r', None, 190], ['b', 's'], ['a', 'r']], wf='V ghi đơn: r ở x = 497–507, s ở x = 512–522', ef='một ghi đơn r ở x = 635–645', verdict='sửa mã bố cục + xo', note='Mã mới 2-3-1p (bố cục như 2-3-1c: đảo bắc + bên nam) có bảng ghi theo cây: đường nhánh bắc rẽ từ đường chính, đường rìa bắc rẽ từ đường NHÁNH (không xuyên qua đường nhánh), nhập lại cũng vào đường nhánh trước (sửa theo bạn 3/12/2026).'),
 'Aioi': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[['a', 's']], wf='không có trong hình (hình bắt đầu 10 đơn vị trước ghi đầu tiên) [?]', ef='một ghi đơn s ở x = 89–99', verdict='sửa xo', note='Phía tây coi như không có ghi chéo; phía đông một ghi đơn s.'),
 'Okayama': dict(plat='2 sân ga đảo; 4 đường đều kề sân ga (hai đường chính cũng đỗ tàu)', code_new='2-4-0', xo_new=[['b', 'r', None, 190], ['b', 's'], ['a', 's'], ['a', 'r', None, 190]], wf='V ghi đơn: r ở x = 251–261, s ở x = 266–276', ef='s ở x = 369–379; sau đó là hai đường rẽ vào depot Okayama (loại); r ở x = 394–403', verdict='sửa xo', note='Loại: hai đường rẽ vào depot (x ≥ 384) và toàn bộ cụm đường depot phía đông (x ≥ 467).'),
 'Shin-Kurashiki': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[['a', 's']], wf='không có trong hình (hình bắt đầu 10 đơn vị trước ghi đầu tiên) [?]', ef='một ghi đơn s ở x = 89–99', verdict='sửa xo', note=''),
 'Fukuyama': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[['a', 'r'], ['a', 's', None, 190]], wf='không có ghi chéo', ef='V ghi đơn: r ở x = 207–217, s ở x = 221–231', verdict='sửa xo', note=''),
 'Shin-Onomichi': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[], wf='không có ghi chéo', ef='không có ghi chéo (hình kết thúc sau ghi nhập)', verdict='sửa xo', note='Không có ghi chéo nào: xo rỗng.'),
 'Mihara': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[['a', 'r']], wf='không có trong hình (hình bắt đầu 10 đơn vị trước ghi đầu tiên) [?]', ef='một ghi đơn r ở x = 89–98', verdict='sửa xo', note=''),
 'Higashi-Hiroshima': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[], wf='không có ghi chéo', ef='không có ghi chéo thuộc ga (cụm x ≥ 398 thuộc Hiroshima / depot)', verdict='sửa xo', note='Loại: đường cụt y = 54,7 (x = 408–428) và nét chéo (x = 398–408) dẫn tới depot.'),
 'Hiroshima': dict(plat='2 sân ga đảo; 4 đường đều kề sân ga', code_new='2-4-0', xo_new=[['b', 'd', 36], ['a', 's'], ['a', 'r', None, 190]], wf='chữ X ở x = 448–458 ngay trước sân ga (kề chỗ rẽ vào đường ngoài); ghi chéo ở x = 423–433 là đường vào depot: loại', ef='V ghi đơn: s ở x = 536–546, r ở x = 551–561', verdict='sửa xo', note='Chữ X sát đầu sân ga (cách 36 m): dùng gap. Loại đường cụt y = 54,7 cùng hai nét chéo x = 398–433 (đường vào depot Hiroshima), không tính là ghi chéo (sửa theo bạn 3/12/2026).'),
 'Shin-Iwakuni': dict(plat='1 sân ga bên (bắc) + 1 sân ga đảo (nam); phía bắc 1 đường nhánh, phía nam 2 nối tiếp (đường rìa rẽ từ đường nhánh)', code_new='2-3-1q', xo_new=[['b', 'r']], wf='một ghi đơn r ở x = 40–50 (kề cụm tín hiệu trường x = 10–60) [?]', ef='không có ghi chéo thuộc ga (s ở x = 200–210 thuộc Tokuyama)', verdict='sửa mã bố cục + xo', note='Mã mới 2-3-1q (bố cục như 2-3-1: bên bắc + đảo nam) có bảng ghi theo cây: đường rìa nam rẽ từ đường nhánh nam (không từ đường chính) và nhập lại vào đường nhánh trước (sửa theo bạn 3/12/2026). Loại: hai đường cụt phía bắc y = 91,9 và 101,1 (x = 70–155) cùng nét chéo dẫn tới, hai đường nhánh tín hiệu trường x < 60 và nét chéo dài 165→129.'),
 'Tokuyama': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[['b', 's']], wf='một ghi đơn s ở x = 200–210', ef='không có ghi chéo', verdict='sửa xo', note=''),
 'Shin-Yamaguchi': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[['b', 's'], ['a', 'r']], wf='một ghi đơn s ở x = 365–375', ef='một ghi đơn r ở x = 475–485', verdict='sửa xo', note=''),
 'Asa': dict(plat='2 sân ga bên; mỗi bên một đường nhánh', code_new='2-2-1', xo_new=[], wf='không có ghi chéo (r ở x = 475–485 tính cho Shin-Yamaguchi)', ef='không có ghi chéo', verdict='sửa xo', note=''),
 'Shin-Shimonoseki': dict(plat='1 sân ga đảo ở phía bắc (hai mặt) + 1 sân ga bên ở phía nam; phía bắc 2 đường nhánh nối tiếp (đường rìa rẽ từ đường nhánh), phía nam 1', code_new='2-3-1p', xo_new=[['b', 's']], wf='một ghi đơn s ở x = 50–60', ef='không có (ghi đơn s ở x = 200–210 chỉ là ghi giữa đường, không thuộc ga nào: loại)', verdict='sửa mã bố cục + xo', note='Cùng mã 2-3-1p với Himeji: đường rìa bắc rẽ từ đường nhánh và nhập lại vào đường nhánh (sửa theo bạn 3/12/2026). Loại: đường cụt phía nam y = 73,3 (x = 10–60) và nét chéo (x = 40–45); ghi s phía đông.'),
 'Kokura': dict(plat='2 sân ga đảo; 4 đường đều kề sân ga', code_new='2-4-0', xo_new=[['a', 's']], wf='không có ghi chéo (s ở x = 200–210 tính cho Shin-Shimonoseki)', ef='một ghi đơn s ở x = 375–385', verdict='sửa xo', note='Loại: tín hiệu trường Kurate (x = 401).'),
}
# nét xanh bị loại (depot, đường cụt, tín hiệu trường, cổ ga Shin-Osaka đã làm): hàm kiểm tra theo hình
MAIN_Y = {'010_03': (119.2, 137.5), '010_05': (45.6, 63.9), '010_06': (138.0, 156.4), '010_07': (46.0, 64.4)}
def is_h(l): return abs(l['y1'] - l['y2']) < .3
def near(a, b, t=.7): return abs(a - b) < t
def removed(fid, l):
    xa, xb = sorted((l['x1'], l['x2'])); ya, yb = sorted((l['y1'], l['y2']))
    if fid == '010_01': return xb <= 399 and yb <= 135
    if fid == '010_03':
        if is_h(l) and any(near(l['y1'], m) for m in MAIN_Y[fid]) and xa < 380: return False
        return (xa >= 383 and yb <= 120 and ya <= 120) or (xa >= 383 and ya >= 136) or xa >= 466
    if fid == '010_05': return (is_h(l) and near(l['y1'], 54.7) and 400 < xa < 430) or (not is_h(l) and (near(xa, 398.5) or (near(xa, 423.1) and near(xb, 428.0)) or (near(xa, 428.0) and near(xb, 433.0))))
    if fid == '010_06':
        if is_h(l): return near(l['y1'], 91.9) or near(l['y1'], 101.1) or (near(l['y1'], 128.7) and xb <= 51) or (near(l['y1'], 165.5) and xb <= 41)
        return xb <= 15.5 or (near(xa, 40) and near(xb, 60)) or (near(xa, 50) and near(xb, 70)) or (near(xa, 55) and near(xb, 60)) or (near(xa, 80.1, 1) and near(xb, 85))
    if fid == '010_07': return (is_h(l) and near(l['y1'], 73.3) and xb <= 61) or (not is_h(l) and ((near(xa, 40) and near(xb, 45)) or (near(xa, 200) and near(xb, 210))))
    return False


# ------------------------------------------------------------------ vẽ
def crop_svg(fid, en, x0, S=1.5):
    g = H.read_fig(os.path.join(ROOT, 'sanyo/%s.svg' % fid)); px1 = x0 + 55; wa = x0 - 270; wb = px1 + 270
    fl = [l for l in g['L'] if max(l['x1'], l['x2']) >= wa and min(l['x1'], l['x2']) <= wb]
    ys = [v for l in fl if l['c'] == BLUE for v in (l['y1'], l['y2'])]; y0 = min(ys) - 18; y1 = max(ys) + 18
    W, Hh = (wb - wa) * S, (y1 - y0) * S; X = lambda x: (x - wa) * S; Y = lambda y: (y - y0) * S; o = []
    for gx in range(int(wa // 50 * 50), int(wb) + 1, 50): o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#eee"/><text x="%.1f" y="9" font-size="8" fill="#aaa">%d</text>' % (X(gx), X(gx), Hh, X(gx) + 1, gx))
    for r in g['R']:
        if r['x'] + r['w'] < wa or r['x'] > wb: continue
        isst = abs(r['x'] - x0) < 3 and r['w'] < 60 and r['w'] > 20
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


def fig_svg(fid, S=1.4):
    g = H.read_fig(os.path.join(ROOT, 'sanyo/%s.svg' % fid))
    xs = [v for l in g['L'] for v in (l['x1'], l['x2'])]; ys = [v for l in g['L'] for v in (l['y1'], l['y2'])]
    x0, x1, y0, y1 = min(xs) - 6, max(xs) + 6, min(ys) - 12, max(ys) + 24
    W, Hh = (x1 - x0) * S, (y1 - y0) * S; X = lambda x: (x - x0) * S; Y = lambda y: (y - y0) * S; o = []
    for gx in range(int(x0 // 50 * 50), int(x1) + 1, 50): o.append('<line x1="%.1f" y1="0" x2="%.1f" y2="%.1f" stroke="#eee"/><text x="%.1f" y="9" font-size="8" fill="#aaa">%d</text>' % (X(gx), X(gx), Hh, X(gx) + 1, gx))
    for r in g['R']:
        st = r['w'] < 60 and r['w'] > 20 and (r['h'] > 6 or r['h'] < 2)
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="%s" stroke="%s" stroke-width="1.2"/>' % (X(r['x']), Y(r['y']), r['w'] * S, max(r['h'] * S, 2), '#cfe0f4' if st else '#f3f3f3', '#2c5b92' if st else '#bbb'))
    for l in g['L']:
        c = l['c']
        if c == BLUE:
            rm = removed(fid, l); d = not is_h(l) and abs(l['x1'] - l['x2']) > 1.5
            col = C_OR if rm else (C_RED if d else C_BL); w = 2.4; dash = ' stroke-dasharray="5 3"' if rm else ''
        elif c == CONV: col, w, dash = C_PK, 1, ''
        else: col, w, dash = '#bbb', 1, ''
        o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="%s"%s/>' % (X(l['x1']), Y(l['y1']), X(l['x2']), Y(l['y2']), col, w, dash))
    for t in g['T']:
        if len(t['s']) < 26: o.append('<text x="%.1f" y="%.1f" font-size="10" fill="#7a1010">%s</text>' % (X(t['x']), Y(t['y']), html.escape(t['s'])))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (W, Hh, W, Hh, ''.join(o))


def game_data(code, name):
    js = r"""
global.window=global;require('./prototype/drive/data-lines.js');require('./prototype/drive/i18n.js');const Sim=require('./prototype/drive/sim.js');global.Sim=Sim;const L=require('./prototype/drive/layout.js');
const s=L.station('%s','down',0,false);
console.log(JSON.stringify({tracks:s.tracks.map(t=>({i:t.i,x:t.x,main:!!t.main,in0:t.in0,len:t.len,len2:t.len2,out0:t.out0,plain:t.plain,plainO:t.plainO,chain:!!t.chain})),plats:s.plats,opp:s.opp}));""" % code
    r = subprocess.run(['node', '-e', js], cwd=os.path.join(ROOT, '..', '..', '..'), capture_output=True, text=True, encoding='utf-8')
    for ln in r.stdout.splitlines():
        if ln.startswith('{'): return json.loads(ln)
    raise SystemExit('không đọc được dữ liệu game: ' + r.stderr[-400:])


ss = lambda u: (lambda v: v * v * (3 - 2 * v))(max(0.0, min(1.0, u)))
XLEN = 150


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
        z0 = xa if t.get('in0') is None else max(xa, -t['in0']); z1 = xb if t.get('in0') is None else min(xb, t['out0'] + (t.get('len2') or t['len']))      # đường ga chỉ vẽ trong phạm vi tách / nhập (như cabview), không kéo dài ra xa theo vị trí đường mẹ
        pts = ['%.1f,%.1f' % P(z, xt(t, z)) for z in range(int(z0), int(z1) + 1, 10)]
        o.append('<polyline points="%s" fill="none" stroke="%s" stroke-width="%s" stroke-linejoin="round"/>' % (' '.join(pts), C_BL, 3.4 if t['main'] else 2.2))
    for p in gd['plats']:
        x1, y1 = P(-420, p['xb']); x2, y2 = P(20, p['xa'])
        o.append('<rect x="%.1f" y="%.1f" width="%.1f" height="%.1f" fill="#cfe0f4" stroke="#2c5b92"/>' % (x1, y1, x2 - x1, abs(y2 - y1)))
    mains = [t for t in gd['tracks'] if t['main']]
    ours, opp = 0.0, (mains[1]['x'] if len(mains) == 2 and mains[0]['x'] == 0 else (mains[0]['x'] if mains[0]['x'] != 0 else -4.3))
    for e in xo:
        side, kind = e[0], e[1]; gap = e[2] if len(e) > 2 else None; ext = e[3] if len(e) > 3 else 0
        if gap is not None: z = -(420 + gap) - XLEN if side == 'b' else 20 + gap
        else: z = -(1300 + (ext or 0)) if side == 'b' else 720 + (ext or 0)
        # trên đoạn ngoài ga hai đường chính cách 4,3 m
        a, b = -4.3, 0.0
        lines = []
        if kind == 'd': lines = [(0.0, a), (a, 0.0)]
        elif kind == 'r': lines = [(0.0, a)]
        elif kind == 's': lines = [(a, 0.0)]
        for (ya, yb) in lines:
            p1, p2 = P(z, ya), P(z + XLEN, yb)
            o.append('<line x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f" stroke="%s" stroke-width="2.6"/>' % (p1[0], p1[1], p2[0], p2[1], C_RED))
        o.append('<text x="%.1f" y="%.1f" font-size="10" font-weight="bold" fill="%s">%s</text>' % (P(z + XLEN / 2, 0)[0] - 4, P(0, top)[1] + 14, C_RED, {'d': 'X', 'r': 'r', 's': 's'}[kind]))
    return '<svg viewBox="0 0 %.0f %.0f" width="%.0f" height="%.0f" style="border:1px solid #ccd;background:#fff;display:block">%s</svg>' % (Wd, Hd, Wd, Hd, ''.join(o))


CSS = """body{font:14px/1.55 system-ui,sans-serif;margin:16px;color:#111;background:#fff}h1{font-size:20px}h2{font-size:17px;margin-top:34px;border-top:2px solid #cfd8e3;padding-top:10px}h3{font-size:15px;margin:26px 0 4px}h4{font-size:13px;margin:10px 0 2px}
.scroll{overflow:auto;max-width:100%}table{border-collapse:collapse;margin:8px 0;font-size:12.5px}td,th{border:1px solid #ccd;padding:3px 7px;vertical-align:top}th{background:#eef2f7}.note{color:#444;max-width:1100px}code{background:#f1f3f6;padding:0 3px}
.k{display:inline-block;width:26px;height:0;border-top:3px solid;vertical-align:middle;margin-right:5px}.bad{color:#b02020;font-weight:bold}.ok{color:#1b7a3c}.fix{color:#b36b00;font-weight:bold}"""


def xo_text(xo):
    return '[' + ', '.join("['%s', '%s'%s]" % (e[0], e[1], (', %s' % ('None' if e[2] is None else e[2]) + (', %s' % e[3] if len(e) > 3 else '')) if len(e) > 2 else '') for e in xo) + ']'


def cur_info():
    js = r"""global.window=global;require('./prototype/drive/data-lines.js');const L=window.LINES.tsk.stations;console.log(JSON.stringify(L.map(s=>({en:s.en,lay:s.lay,xo:s.xo}))));"""
    r = subprocess.run(['node', '-e', js], cwd=os.path.join(ROOT, '..', '..', '..'), capture_output=True, text=True, encoding='utf-8')
    for ln in r.stdout.splitlines():
        if ln.startswith('['): return {x['en']: x for x in json.loads(ln)}
    raise SystemExit('không đọc được data-lines: ' + r.stderr[-300:])


def main():
    cur = cur_info(); h = []
    h.append('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sanyo: Shin-Kobe đến Kokura, phân tích và đề xuất</title><style>' + CSS + '</style></head><body>')
    h.append('<h1>Tuyến Sanyo, từ Shin-Kobe tới Kokura (17 ga): phân tích sơ đồ và đề xuất</h1>')
    h.append('<p class="note">Nguồn: <b>配線略図.net</b> (CC BY 4.0, https://www.haisenryakuzu.net/), chín hình <code>sanyo/010_01–010_09</code>; vẽ lại từ số liệu, không nhúng SVG gốc. 1 đơn vị sơ đồ ngang = 8,15 m [I]. Đây là <b>bản thảo, chưa áp dụng vào game</b>. Tạo bởi <code>tools/haisen_sanyo.py</code>.</p>')
    h.append('<h2>1. Phân loại các nét trong sơ đồ</h2><ul>'
             '<li><span class="k" style="border-color:%s"></span><b>Ray Shinkansen (1435 mm, nét xanh dày <code>#0070c0</code>)</b>: đường thẳng xanh, nét chéo là ghi (đỏ).</li>'
             '<li><span class="k" style="border-color:#2c5b92;background:#cfe0f4;height:8px"></span><b>Sân ga</b>: hình chữ nhật xanh nhạt: sân ga đảo (cao 8 đơn vị) hoặc sân ga bên (chỉ vẽ một cạnh, cao 1,6 đơn vị).</li>'
             '<li><span class="k" style="border-color:%s;border-top-style:dashed"></span><b>Ray Shinkansen BỊ LOẠI</b> (cam, nét đứt): đường rẽ vào depot, đường cụt, tín hiệu trường, cổ ga Shin-Osaka (đã làm).</li>'
             '<li><span class="k" style="border-color:%s;border-top-width:1px"></span><b>Tuyến thường (1067 mm, nét xanh đậm mảnh <code>#002060</code>)</b>: Sanyo Honsen và các tuyến khác, nhà ga, nhà xưởng: LOẠI hoàn toàn.</li>'
             '<li><b>Hộp xám</b>: nhà cửa, depot, cầu thang, chú thích: bỏ.</li></ul>' % (C_BL, C_OR, C_PK))
    h.append('<h3>Chín hình, tô theo phân loại</h3>')
    for fid in FIGS:
        h.append('<h4>sanyo/%s.svg</h4><div class="scroll">%s</div>' % (fid, fig_svg(fid)))
    h.append('<h2>2. Tóm tắt 17 ga: giữ, sửa xo hay sửa mã bố cục</h2>')
    h.append('<p class="note"><b>Cả 17 ga hiện dùng mặc định cũ</b>: chữ X kép ở cả hai đầu ga (cách 1300 m trước, 720 m sau vạch dừng). Sơ đồ gốc không như vậy: chỉ Shin-Kobe và Hiroshima có chữ X; các ga khác chỉ có ghi chéo đơn <code>s</code> / <code>r</code> (hoặc không có gì). Hai ga (Himeji, Shin-Shimonoseki) còn sai mã bố cục. Không ga nào cần bỏ khỏi danh sách.</p>')
    rows = []
    for fid, en, jp, x0, _ in STS:
        I = INFO[en]; c = cur[en]
        cls = 'fix' if 'mã' in I['verdict'] else 'bad'
        rows.append('<tr><td><b>%s</b><br>%s</td><td><code>%s</code><br>X kép hai đầu (mặc định)</td><td>%s</td><td><code>%s</code></td><td><code>%s</code></td><td class="%s">%s</td></tr>' % (en, jp, c['lay'], html.escape(I['plat']), I['code_new'], html.escape(xo_text(I['xo_new'])), cls, I['verdict']))
    h.append('<div class="scroll"><table><tr><th>Ga</th><th>Hiện tại</th><th>Theo sơ đồ gốc</th><th>Mã bố cục đề xuất</th><th><code>xo</code> đề xuất (chiều xuống)</th><th>Kết luận</th></tr>' + ''.join(rows) + '</table></div>')
    h.append('<p class="note"><code>xo</code>: <code>[phía, loại, gap, ext]</code>; phía <code>b</code> = tây, <code>a</code> = đông (chiều xuống); loại <code>d</code> = chữ X, <code>s</code> = đường chéo từ nam sang bắc, <code>r</code> = từ bắc sang nam (theo chiều đi Hakata); <code>gap</code> = mét từ mép sân ga tới ghi (không có = vị trí cố định cũ 1300 m trước / 720 m sau); <code>ext</code> = lùi thêm ra xa (190 = 150 m ghi + 40 m cách). Chiều lên đối xứng quay 180°.</p>')
    h.append('<h2>3. Từng ga: sơ đồ đã lọc và bố cục trong game</h2>')
    for fid, en, jp, x0, _ in STS:
        I = INFO[en]; c = cur[en]
        h.append('<h3>%s %s <span style="font-weight:normal;color:#666">(%s, sân ga từ x = %d)</span></h3>' % (en, jp, fid, x0))
        h.append('<div class="scroll">%s</div>' % crop_svg(fid, en, x0))
        h.append('<ul><li><b>Sân ga và đường:</b> %s.</li><li><b>Phía tây:</b> %s.</li><li><b>Phía đông:</b> %s.</li>%s</ul>' % (html.escape(I['plat']), html.escape(I['wf']), html.escape(I['ef']), ('<li>%s</li>' % html.escape(I['note'])) if I['note'] else ''))
        gnow = game_data(c['lay'], en); gnew = game_data(I['code_new'], en)
        h.append('<h4>Hiện tại trong game (<code>%s</code>, chữ X kép ở cả hai đầu)</h4><div class="scroll">%s</div>' % (c['lay'], game_svg(gnow, [['b', 'd'], ['a', 'd']])))
        h.append('<h4>Đề xuất (<code>%s</code>, <code>xo</code> = <code>%s</code>)</h4><div class="scroll">%s</div>' % (I['code_new'], html.escape(xo_text(I['xo_new'])), game_svg(gnew, I['xo_new'])))
    h.append('<h2>4. Những gì bị loại</h2><table><tr><th>Ở đâu</th><th>Loại gì</th></tr>'
             '<tr><td>010_01</td><td>cổ ga Shin-Osaka (x &lt; 400, gồm chữ X ở x = 388–398): đã làm ở ga Shin-Osaka</td></tr>'
             '<tr><td>010_03, phía đông Okayama</td><td>hai đường rẽ vào depot Okayama (博多総合車両所岡山支所) và toàn bộ cụm đường depot từ x = 384 (khoảng 20 đường song song, cắt chéo)</td></tr>'
             '<tr><td>010_05, giữa Higashi-Hiroshima và Hiroshima</td><td>đường cụt y = 54,7 (x = 408–428) và các nét chéo x = 398–433 (đường vào depot, kể cả cặp nét chéo trông như ghi đơn s)</td></tr>'
             '<tr><td>010_06, quanh Shin-Iwakuni</td><td>hai đường cụt phía bắc y = 91,9 và 101,1 (x = 70–155) và nét chéo dẫn tới; hai đường nhánh tín hiệu trường x &lt; 50 với các nét chéo (kể cả nét chéo dài 165→129); các đường tuyến thường và nhà ga phụ</td></tr>'
             '<tr><td>010_07, Shin-Shimonoseki</td><td>đường cụt phía nam y = 73,3 (x = 10–60) và nét chéo (x = 40–45); ghi đơn s giữa đường ở x = 200–210 (không thuộc ga nào)</td></tr>'
             '<tr><td>010_07, phía đông Kokura</td><td>tín hiệu trường Kurate (x = 401): ngoài phạm vi game</td></tr>'
             '<tr><td>010_08, 010_09</td><td>010_08 là ga Hakata (đã làm); 010_09 chỉ có depot Hiroshima và Shin-Shimonoseki phụ, không có ga nào của danh sách: bỏ cả hình</td></tr>'
             '<tr><td>Mọi hình</td><td>tuyến thường (Sanyo Honsen, Geibi Line,...), nhà ga phụ, nhà xưởng</td></tr></table>')
    h.append('<h2>5. Điều đã chốt (3/12/2026) và còn lại</h2><ul>'
             '<li><b>Đã sửa theo bạn:</b> Shin-Kobe không có chữ X (xo rỗng); Himeji, Shin-Iwakuni, Shin-Shimonoseki dùng đường rìa rẽ từ đường nhánh (mã mới 2-3-1p, 2-3-1q); Hiroshima bỏ ghi đơn s phía tây (đường vào depot); Shin-Shimonoseki bỏ ghi đơn s phía đông (ghi giữa đường). Các ga còn lại bạn đã nói OK.</li>'
             '<li><b>Còn mở:</b> Aioi, Shin-Kurashiki, Mihara nằm đầu hình (phía tây không biết) coi như không có ghi chéo; Shin-Iwakuni chỉ giữ một ghi đơn r phía tây [?]. Bạn nói "còn lại OK" nên tôi giữ nguyên.</li></ul>')
    h.append('</body></html>')
    open(OUT, 'w', encoding='utf-8').write('\n'.join(h))
    print('ok', OUT, os.path.getsize(OUT))


if __name__ == '__main__': main()
