# -*- coding: utf-8 -*-
# Trang nghiên cứu ga Takasaki (Joetsu + Hokuriku): (1) sơ đồ gốc 配線略図.net (hokuriku/030_01) kèm chú thích, (2) bảng ghi S1–S18 và đường R0–R5 đọc từ tks_graph.json,
# (3) sơ đồ gốc đổi sang mét (khung chiều xuống và chiều lên) đặt cạnh mô hình HIỆN TẠI trong game (lấy trực tiếp từ Layout.station), (4) khác biệt và điểm cần chốt.
# KHÔNG sửa game, KHÔNG sửa SVG gốc. Chạy: python -X utf8 tools/haisen_takasaki.py -> docs/data/haisen/takasaki_plan.html
import sys, os, json, html, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import haisen_yam_aki as H
import haisen_morioka as MO
import haisen_fukushima as FU

ROOT = H.ROOT
BLUE, TEAL, GRY, RED, ORG = MO.BLUE, MO.TEAL, MO.GRY, MO.RED, MO.ORG
GRN = '#27ae60'; PUR = '#8e44ad'
SC = 8.15                                   # m / đơn vị sơ đồ (như layout.js TKS_Z)
X_REF = 334.3                               # mép đông sân ga = z +20 m
Z = lambda x: 20 + (x - X_REF) * SC
# vĩ độ (m, khung chiều xuống, dương = bắc) của 6 đường theo hàng y của sơ đồ
LATY = {25.5: 15.0, 43.8: 4.3, 52.9: 0.0, 70.8: -4.3, 80.3: -8.6, 98.5: -19.3}
NAME = {25.5: 'R0 rìa bắc', 43.8: 'R1 nhánh bắc', 52.9: 'R2 chính xuống', 70.8: 'R3 chính lên', 80.3: 'R4 nhánh nam (→ Hokuriku)', 98.5: 'R5 rìa nam'}

g = json.load(open(os.path.join(ROOT, 'tks_graph.json'), encoding='utf8'))
N = {n['id']: n for n in g['nodes']}

def lat(y):
    ks = sorted(LATY)
    if y in LATY: return LATY[y]
    if y < ks[0]: return LATY[ks[0]]
    for a, b in zip(ks, ks[1:]):
        if a <= y <= b: return LATY[a] + (LATY[b] - LATY[a]) * (y - a) / (b - a)
    return LATY[ks[-1]]

def frame(up):
    """(z, lat) của điểm sơ đồ (x, y) trong khung chiều xuống hoặc chiều LÊN (quay 180°: z' = -400 - z, lat' = -(lat + 4,3), gốc là đường chính lên)."""
    def f(x, y):
        z, l = Z(x), lat(y)
        return (-400 - z, -(l + 4.3)) if up else (z, l)
    return f

def orig_plan(up, hl=None, sx=2.0, sy=2.0):
    f = frame(up); p = MO.Plan(-1100, 1250, sx, sy, -24, 20, 'o')
    for e in g['edges']:
        a, b = f(e['x1'], e['y1']), f(e['x2'], e['y2'])
        role = e.get('role'); col = BLUE if role == 'main_d' else TEAL if role == 'main_u' else (ORG if e['ref'] in ('R4', 'D12', 'D4', 'D0') else GRY)
        if role == 'crossover': col = RED
        if e['id'] in ('e28', 'e29', 'e33'): col = GRN
        if hl and e['id'] in hl: col = hl[e['id']]
        pts = [a, b]
        if e['kind'] == 'diag':
            pts = [(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * MO.ease(i / 12)) for i in range(13)]
        p.poly(pts, col, 3 if role in ('main_d', 'main_u') else 2.4)
    for pl in g['platforms']:
        a, b = f(pl['x1'], pl['cy']), f(pl['x2'], pl['cy']); za, zb = sorted([a[0], b[0]])
        l1, l2 = lat(pl['y1']), lat(pl['y2']); l1, l2 = (-(l1 + 4.3), -(l2 + 4.3)) if up else (l1, l2)
        p.rect(za, zb, min(l1, l2), max(l1, l2), '#e0e0e0')
    for s in g['switches']:
        z, l = f(s['x'], s['y']); p.text(z, l + 0.9, s['id'], 8, '#222', 'middle')
    p.mark(0 if not up else -400, 'vạch dừng' if not up else 'vạch dừng (khung chiều lên: -400 → 0 là sân ga)', '#444')
    return p

def game_data():
    js = r"""
global.window=global; global.localStorage={getItem:()=>null,setItem(){},removeItem(){}}; const D='./prototype/drive/';
require(D+'data-lines.js'); require(D+'i18n.js'); const Sim=require(D+'sim.js'); global.Sim=Sim; require(D+'layout.js'); const LAY=window.Layout;
const sm=u=>{const t=Math.max(0,Math.min(1,u));return t*t*(3-2*t)}; const out={};
for(const lid of ['jts','hok']){ const L=window.LINES[lid]; const i=L.stations.findIndex(x=>x.en==='Takasaki'); const s=L.stations[i]; out[lid]={};
 for(const dir of ['down','up']){ const pk=LAY.pickOf(s,i,null), st=LAY.station(s.lay,dir,pk), zs=[]; for(let z=-1100;z<=1250;z+=5) zs.push(z);
  const o={pick:pk,ours:st.ours.i,oursTks:st.ours.tks,camIn:st.ours.camIn||null,tracks:[],xo:[],links:[],plats:st.plats.map(p=>[p.xa,p.xb])};
  for(const t of st.tracks){ if(t.main){o.tracks.push({i:t.i,main:1,own:t.own,x:t.x,pts:zs.map(z=>[z,t.x])});continue;} o.tracks.push({i:t.i,tks:t.tks,own:t.own,x:t.x,pts:zs.map(z=>[z,LAY.trackX(t,z,0)])}); }
  for(const xv of LAY.xovers(s,dir,false)){ const opp=st.opp; for(const k of LAY.xoLines(xv)) o.xo.push({kind:xv.kind,z:xv.z,pts:zs.filter(z=>z>=xv.z&&z<=xv.z+150).map(z=>[z,k==0?opp*sm((z-xv.z)/150):opp*(1-sm((z-xv.z)/150))])}); }
  for(const lk of LAY.linksOf(st,false)){ const fx=t=>z=>t.main?t.x:LAY.trackX(t,z,0); o.links.push({z:lk.z,len:lk.len,a:lk.a.i,b:lk.b.i,pts:zs.filter(z=>z>=lk.z&&z<=lk.z+lk.len).map(z=>[z,fx(lk.a)(z)+(fx(lk.b)(z)-fx(lk.a)(z))*sm((z-lk.z)/lk.len)])}); }
  out[lid][dir]=o; } }
console.log(JSON.stringify(out));
"""
    r = subprocess.run(['node', '-e', js], cwd=os.path.abspath(os.path.join(ROOT, '..', '..', '..')), capture_output=True, text=True, encoding='utf8')
    if r.returncode: raise SystemExit(r.stderr)
    return json.loads(r.stdout)

def game_plan(d, note=''):
    p = MO.Plan(-1100, 1250, 0.6, 7.0, -24, 20, 'g')
    for t in d['tracks']:
        col = BLUE if (t.get('main') and t.get('own')) else TEAL if t.get('main') else (ORG if t.get('tks') == 5 else GRY)
        p.poly(t['pts'], col, 3 if t.get('main') else 2.4)
        p.text(-1090, t['pts'][0][1] + 0.6, 'i%d%s' % (t['i'], ' tks%s' % t['tks'] if t.get('tks') is not None else ''), 8, '#555')
    for x in d['xo']: p.poly(x['pts'], RED, 2.6)
    for l in d['links']: p.poly(l['pts'], GRN, 2.8)
    for xa, xb in d['plats']: p.rect(-420, 20, xa, xb, '#e0e0e0')
    p.mark(0, 'vạch dừng', '#444')
    return p

LEG = ('<p class="note">Chú giải: <span style="color:%s">■</span> đường chính của ta · <span style="color:%s">■</span> đường chính ngược chiều · <span style="color:%s">■</span> đường nhánh dưới R4/B (tks 5) kéo dài sang Hokuriku · '
       '<span style="color:%s">■</span> đường ga khác · <span style="color:%s">■</span> ghi chéo giữa hai đường chính (xo) · <span style="color:%s">■</span> ghi nối R4 ↔ đường chính lên (3 ghi: e28, e29, e33) · ô xám = sân ga.</p>') % (BLUE, TEAL, ORG, GRY, RED, GRN)

def switch_table():
    rows = []
    for s in g['switches']:
        n = N[s['node']]; z = Z(s['x'])
        edges = [e for e in g['edges'] if e['a'] == n['id'] or e['b'] == n['id']]
        diag = [e for e in edges if e['kind'] == 'diag'][0]
        other = N[diag['b'] if diag['a'] == n['id'] else diag['a']]
        rows.append((s['id'], s['x'], z, NAME.get(n['y'], '?'), NAME.get(other['y'], 'A (Hokuriku)' if other['kind'] == 'end' else '(đầu cụt trong ga)'), diag['id'], diag.get('role') or diag.get('group', '')))
    return rows


def topview_data():
    import tempfile
    fn = os.path.join(tempfile.gettempdir(), 'takasaki_tv.json'); here = os.path.dirname(os.path.abspath(__file__))
    r = subprocess.run(['node', os.path.join(here, 'haisen_takasaki_dump.js'), fn], cwd=os.path.dirname(here), capture_output=True, text=True, encoding='utf8')
    if r.returncode: raise SystemExit(r.stderr)
    return json.load(open(fn, encoding='utf8'))

def topview_plot(v, zlo=-1500, zhi=1500, sx=2.0, sy=2.0):
    """Đúng những gì minimap (topview.js) vẽ: gom mọi lần chụp (mỗi 150 m) về z so với vạch dừng; xanh = đường của ta, xám = mọi đường ray khác, đỏ = ghi chéo (xo), xanh lá = ghi nối (dài 95/65/100 m)."""
    p = MO.Plan(zlo, zhi, sx, sy, -24, 20, 't'); seen = set()
    for c in v['caps']:
        zc = c['zc']
        for z0, z1, pts in c['tr']:
            key = (round(z0 + zc, -1), round(z1 + zc, -1), round(pts[len(pts) // 2][1], 1))
            if key in seen: continue
            seen.add(key)
            span = z1 - z0; link = any(abs(span - n) <= 1 for n in (95, 65, 100)) and abs(pts[0][1] - pts[-1][1]) > 1
            p.poly([(q[0] + zc, q[1]) for q in pts], GRN if link else GRY, 2.8 if link else 2.0)
    for c in v['caps']:
        zc = c['zc']
        for z0, kind, k, pts in c['xo']:
            key = ('xo', z0 + zc, k)
            if key in seen: continue
            seen.add(key); p.poly([(q[0] + zc, q[1]) for q in pts], RED, 2.8)
            p.text(z0 + zc, 6 if k == 0 else 7.5, '%s @%+d' % (kind, z0 + zc), 9, RED)
    ours = {}
    for c in v['caps']:
        for z, x in c['ours']: ours[round(z + c['zc'], -1)] = x
    p.poly(sorted(ours.items()), BLUE, 3.4, None, .55)
    p.rect(-420, 20, 6.05, 13.25, '#e0e0e0'); p.rect(-420, 20, -17.55, -10.35, '#e0e0e0'); p.mark(0, 'vạch dừng', '#444')
    return p


def diag_events(v):
    """Mọi đoạn đường chéo (đổi vị trí ngang) mà minimap vẽ, theo thứ tự z: (z đầu, z cuối, ngang đầu, ngang cuối, loại)."""
    ev = {}
    def scan(pts, kind):
        i = 0; n = len(pts)
        while i < n - 1:
            if abs(pts[i + 1][1] - pts[i][1]) > 0.02:
                j = i
                while j < n - 1 and abs(pts[j + 1][1] - pts[j][1]) > 0.005: j += 1
                if abs(pts[j][1] - pts[i][1]) > 1.0: ev[(round(pts[i][0], -1), round(pts[j][0], -1), round(pts[i][1], 0), round(pts[j][1], 0))] = (pts[i][0], pts[j][0], pts[i][1], pts[j][1], kind)
                i = j
            else: i += 1
    for c in v['caps']:
        zc = c['zc']
        for z0, z1, pts in c['tr']:
            if z1 - z0 < 30: continue
            scan([(q[0] + zc, q[1]) for q in pts], 'đường chéo (tách/nhập sân ga hoặc ghi nối)')
        for z0, kind, k, pts in c['xo']: scan([(q[0] + zc, q[1]) for q in pts], 'xo ' + kind)
    out = []
    for e in sorted(ev.values()):      # gộp các bản sao (cùng đoạn vẽ ở nhiều lần chụp / vẽ hai lần trong minimap)
        for o in out:
            if abs(o[0] - e[0]) < 16 and abs(o[1] - e[1]) < 16 and abs(o[2] - e[2]) < 1.3 and abs(o[3] - e[3]) < 1.3:
                if e[4].startswith('xo'): o[4] = e[4]
                break
        else: out.append(list(e))
    return [tuple(o) for o in out]


def pair(maker):
    """Hai bản cùng dữ liệu: tỉ lệ THẬT (1 px = 0,5 m cả dọc lẫn ngang, ray rẽ đúng độ dốc vật lý) và tỉ lệ minimap game (ngang phóng đại 5 lần). Kéo thanh trượt ngang để xem."""
    big = lambda sv: sv.replace('class="plan"', 'class="plan" style="max-width:none"')
    return '<div class="tv t1">%s</div><div class="tv t5">%s</div>' % (big(maker(2.0, 2.0).svg()), big(maker(2.0, 10.0).svg()))

TOGGLE = ('<style>.tv{overflow:auto;border:1px solid #ccc;background:#fff;position:relative}body.m1 .t5,body.m5 .t1{display:none}.bar{position:sticky;top:0;z-index:5;background:#fffbe6;border:1px solid #e6d98a;padding:6px 10px;margin:8px 0}.bar button{margin-right:6px;padding:4px 10px;cursor:pointer}'
          '.bar button.on{background:#2f6fda;color:#fff}body.vert .tv{max-height:760px}</style>'
          '<div class="bar">Tỉ lệ: <button id="b1" class="on" onclick="setM(1)">Thật 1:1 (ray rẽ đúng độ dốc)</button><button id="b5" onclick="setM(5)">Như minimap game (ngang ×5)</button>'
          ' &nbsp; Hướng: <button id="bh" class="on" onclick="setV(0)">Ngang (tàu chạy sang phải)</button><button id="bv" onclick="setV(1)">Dọc (tàu chạy LÊN trên, trái = bên trái tàu, như minimap)</button>'
          ' <span style="color:#555">· kéo thanh trượt để xem hết; nhãn ghi (S1…, s/r @z) xoay theo hình</span></div>'
          '<script>'
          'function sc(){document.querySelectorAll(".tv").forEach(e=>{if(document.body.classList.contains("vert"))e.scrollTop=e.scrollHeight*0.3;else e.scrollLeft=900})}'
          'function setM(k){document.body.classList.remove("m1","m5");document.body.classList.add("m"+k);b1.className=k==1?"on":"";b5.className=k==5?"on":"";sc()}'
          'function setV(v){document.body.classList.toggle("vert",!!v);bh.className=v?"":"on";bv.className=v?"on":"";document.querySelectorAll(".tv").forEach(e=>{const s=e.querySelector("svg");if(!s.dataset.w){const vb=s.getAttribute("viewBox").split(" ").map(Number);s.dataset.w=vb[2];s.dataset.h=vb[3];s.dataset.sw=s.getAttribute("width");}'
          'const w=+s.dataset.sw,h=w*s.dataset.h/s.dataset.w;if(v){s.style.cssText="max-width:none;display:block;width:"+w+"px;height:"+h+"px;transform-origin:0 0;transform:translateY("+w+"px) rotate(-90deg);margin-bottom:"+(w-h)+"px;margin-right:"+(h-w)+"px";e.style.height=Math.min(760,w)+"px";}else{s.style.cssText="max-width:none";e.style.height="";}});sc()}'
          'document.addEventListener("DOMContentLoaded",()=>{document.body.classList.add("m1");sc()});'
          '</script>')

def main():
    gd = game_data(); tv = topview_data(); h = []
    h.append('<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ga Takasaki: bản thảo</title><style>' + MO.CSS + '</style></head><body>')
    h.append('<h1>Ga Takasaki (Joetsu + Hokuriku): sơ đồ gốc, bảng ghi, đối chiếu với game</h1>'); h.append(TOGGLE)
    h.append('<p class="note">Nguồn sơ đồ: <b>配線略図.net</b> (CC BY 4.0, https://www.haisenryakuzu.net/), hình <code>hokuriku/030_01</code> (đối chiếu <code>joetsu/010_02</code>); dữ liệu đã trích trong <code>tks_graph.json</code>. '
             'Tỉ lệ đổi sang mét <b>8,15 m / đơn vị</b> và mép đông sân ga = z +20 m là quy ước sẵn của <code>layout.js</code> (<code>TKS_Z</code>) [I]; sơ đồ gốc không theo tỉ lệ thực. Các hình "hiện tại" lấy trực tiếp từ <code>Layout.station</code> bằng node, không vẽ tay.</p>')
    # 1. nguyên bản + chú thích
    h.append('<h2>1. Sơ đồ gốc</h2>')
    ex = (MO.note(160, 14, '← Honjo-Waseda / Tokyo (TÂY, chiều LÊN đi về phía này)', '#555') + MO.note(400, 14, 'Jomo-Kogen / Niigata (ĐÔNG, chiều XUỐNG) →', '#555')
          + MO.note(462, 30, '← A = sang Hokuriku', '#d35400'))
    h.append('<div class="cmp"><h3>hokuriku/030_01 (nguyên bản)</h3><div class="scroll">%s</div></div>' % FU.orig_svg('hokuriku/030_01.svg', 150, 560, 0, 175, ex))
    h.append('<h3>1b. Đọc từng đường nét (từ <code>tks_graph.json</code>)</h3><table><tr><th>Đường</th><th>y sơ đồ</th><th>Vai trò</th><th>Mô tả</th></tr>'
             '<tr><td>R0</td><td>25,5</td><td>rìa bắc (d)</td><td>sân ga bắc, mặt ngoài. Tách từ R1 ở phía tây (D2, S5) và nhập lại R1 ở phía đông (D8, S9). Cụt ở hai đầu (không chạy ra ngoài hai ghi).</td></tr>'
             '<tr><td>R1</td><td>43,8</td><td>nhánh bắc (d)</td><td>sân ga bắc, mặt trong. Tách từ R2 chính xuống ở phía tây (D3, S3→S5), nhập lại R2 ở phía đông (D7, S12) sau khi đi qua S9.</td></tr>'
             '<tr><td>R2</td><td>52,9</td><td>chính xuống (d)</td><td>đường chính Joetsu/Hokuriku xuống. Đi suốt từ đầu tây đến đầu đông; ở km đông có ghi S18 rẽ lên bắc (D11) sang <b>Hokuriku xuống (A)</b>.</td></tr>'
             '<tr><td>R3</td><td>70,8</td><td>chính lên (u)</td><td>đường chính lên. Ghi S4 rẽ nam vào R4 ở phía tây (D1); phía đông có ba ghi nối với R4 (D5, D6, D10).</td></tr>'
             '<tr><td>R4</td><td>80,3</td><td>nhánh nam (u)</td><td>sân ga nam, mặt trong. Tách từ R3 ở phía tây (D1, S4→S6). <b>Không nhập lại R3 phía đông</b>: kéo dài sang đông qua S17 rồi D12 vượt lên bắc thành <b>Hokuriku LÊN (A)</b>. Ba ghi nối với R3 ở phía đông.</td></tr>'
             '<tr><td>R5</td><td>98,5</td><td>rìa nam (u)</td><td>sân ga nam, mặt ngoài. Tách từ R4 phía tây (D0, S6) và nhập lại R4 phía đông (D4, S10).</td></tr></table>')
    h.append('<p class="note"><b>Hai chữ X chéo giữa hai đường chính [D]:</b> D13 ở phía tây (S1 → S2, cách mép sân ga ~245 m) và D9 ở phía đông (S14 → S15, ~205 m) = <code>xo = [b s 245], [a r 205]</code> đang dùng. '
             '<b>Ba ghi nối R3 ↔ R4 phía đông</b> (D5 x 339,2–344,2; D6 x 353,7–358,6; D10 x 378,6–383,2): D5 và D6 đi từ R4 lên R3 theo chiều đông ("/"), D10 đi từ R3 xuống R4 theo chiều đông ("\\"). '
             'Chiều TÂY (tàu lên đi từ phải sang trái) thì D5, D6 là <b>R3 rẽ xuống R4</b> (chính lên → nhánh nam); D10 là R4 nhập R3.</p>')
    h.append('<h3>1c. Bảng ghi (S1–S18)</h3><table><tr><th>Ghi</th><th>x</th><th>z (m, khung chiều xuống)</th><th>Nằm trên</th><th>Rẽ sang</th><th>Đường chéo</th><th>Loại</th></tr>')
    for sid, x, z, a, b, dg, kind in switch_table(): h.append('<tr><td>%s</td><td>%.1f</td><td>%+.0f</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>' % (sid, x, z, a, b, dg, kind))
    h.append('</table>')
    # 2. gốc đổi sang mét và game hiện tại
    for up, tit in ((False, 'chiều XUỐNG (tàu chạy sang đông, z tăng về phía Niigata/Hokuriku)'), (True, 'chiều LÊN (tàu chạy sang tây về Tokyo; khung quay 180°, z\' = −400 − z, gốc ngang = đường chính lên)')):
        h.append('<h2>%s %s</h2>' % ('2.' if not up else '3.', 'Đối chiếu ' + tit))
        h.append(LEG)
        h.append('<div class="cmp"><h3>Sơ đồ gốc đổi sang mét</h3>%s</div>' % pair(lambda a, b: orig_plan(up, None, a, b)))
        d = gd['jts']['up' if up else 'down']
        h.append('<div class="cmp"><h3>Game hiện tại (Joetsu, minimap thật): đường dừng của ta = i%s (tks %s), camIn %s</h3>%s</div>' % (d['ours'], d['oursTks'], json.dumps(d['camIn']), pair(lambda a, b: topview_plot(tv['jts']['up-stop' if up else 'down-stop'], -1300, 1250, a, b))))
    h.append('<h2>4. Minimap (topview.js) thật, đủ hai tuyến, hai chiều, đỗ và chạy suốt</h2><p class="note">Mỗi hình gom 21 lần vẽ minimap (cách nhau 150 m, từ 1500 m trước đến 1500 m sau vạch dừng) rồi xếp về cùng trục z so với vạch dừng. Nhãn đỏ "s/r @z" là ghi chéo giữa hai đường chính (z là đầu ghi, dài 150 m). Đường xanh đậm = đường của ta.</p>' + LEG)
    for lid in ('jts', 'hok'):
        for k in ('down-stop', 'down-pass', 'up-stop', 'up-pass'):
            v = tv[lid][k]
            if not v: continue
            h.append('<div class="cmp"><h3>%s · %s · %s (%s, %s)</h3>%s</div>' % (lid, 'chiều xuống' if k.startswith('down') else 'chiều lên', 'ĐỖ ở Takasaki' if k.endswith('stop') else 'CHẠY SUỐT', html.escape(v['rec']), 'dừng' if v.get('stopHere') else 'không dừng', pair(lambda a, b, v=v: topview_plot(v, -1500, 1500, a, b))))
    h.append('<h3>4b. Chuỗi đường chéo theo chiều tàu chạy (trích từ minimap thật, mọi đường chéo đổi vị trí ngang > 1 m)</h3><p class="note">Gồm cả ghi chéo giữa hai đường chính, đường tách/nhập của sân ga và ghi nối R3 ↔ R4. Cột "ngang" tính theo mét so với đường chính của ta (0), dương = bên trái.</p>')
    for k in ('down-stop', 'up-stop'):
        v = tv['jts'][k]; ev = diag_events(v)
        h.append('<table><tr><th colspan="6">jts · %s · đỗ (%s)</th></tr><tr><th>#</th><th>z đầu (m)</th><th>z cuối</th><th>dài</th><th>ngang đầu → cuối</th><th>loại</th></tr>' % ('chiều xuống' if k.startswith('down') else 'chiều lên', html.escape(v['rec'])))
        for n, (za, zb, la, lb, kind) in enumerate(ev, 1): h.append('<tr><td>%d</td><td>%+.0f</td><td>%+.0f</td><td>%.0f</td><td>%+.1f → %+.1f</td><td>%s</td></tr>' % (n, za, zb, zb - za, la, lb, kind))
        h.append('</table>')
    # 4. khác biệt
    dd = gd['jts']['down']['links']; du = gd['jts']['up']['links']
    h.append('<h2>5. Khác biệt đã thấy và điểm cần bạn chốt</h2><table><tr><th>Hạng mục</th><th>Sơ đồ gốc</th><th>Game hiện tại</th><th>Ghi chú</th></tr>'
             '<tr><td>Chuỗi token</td><td>dPdduuPu (có hai chữ \'d\' trong nhóm chính?) — thực chất 3 d + 3 u: R0, R1, R2 / R3, R4, R5</td><td>dPdDUuPu</td><td>khớp hình học</td></tr>'
             '<tr><td>Độ dài ghi nối (D5, D6, D10)</td><td>≈ 4,9 / 4,9 / 4,6 đơn vị ≈ 40 / 40 / 37 m</td><td>95 / 65 / 100 m</td><td>kéo dài cho thuôn (độ dốc ngang ≤ ~1:10); ngắn quá thì ray bẻ gấp</td></tr>'
             '<tr><td>Vị trí ba ghi nối</td><td>z ≈ +60…100, +178…218, +381…419 m</td><td>%s</td><td>khớp vị trí đầu ghi; chiều dài game dài gấp 1,6–2,7 lần nên D5 và D6 sát/chồng với đoạn rìa nam nhập lại R4 (D4, z 60–141 trong sơ đồ, 60–220 trong game)</td></tr>'
             '<tr><td>Chiều ghi nối</td><td>D5, D6: R4 → R3 theo chiều đông (tức R3 → R4 theo chiều tây); D10: R3 → R4 theo chiều đông</td><td>chiều xuống đúng; <b>chiều lên đã đảo hai đầu (sửa 10/12/2026)</b> để đi từ đường chính sang nhánh nam</td><td>lỗi cũ: chiều lên vẽ từ nhánh nam vào đường chính</td></tr>'
             '<tr><td>Joetsu chiều LÊN đỗ ở đâu</td><td>R3 → (D5 hoặc D6) → R4 → sân ga nam; ra ga phía tây qua D1 về R3</td><td>pick -3 → R4 (tks 5), camera vào R4 theo ghi nối gần ga nhất</td><td>R4 là đường Hokuriku lên nên Joetsu và Hokuriku dùng chung đường dừng này</td></tr>'
             '<tr><td>Joetsu chiều XUỐNG đỗ ở đâu</td><td>R2 → D3 → R1 (hoặc R0 sau D2) → sân ga bắc</td><td>i2 (nhánh bắc)</td><td>khớp</td></tr>'
             '<tr><td>Hokuriku chiều XUỐNG</td><td>cùng sân ga bắc, rồi từ R2 đến S18 → D11 sang A</td><td>cùng i2</td><td>khớp</td></tr>'
             '<tr><td>Hokuriku chiều LÊN</td><td>A → D12 → R4 (không qua R3) → sân ga nam</td><td>B (tks 5) từ km 105,9</td><td>khớp</td></tr>'
             '</table>' % ('; '.join('z %+d, dài %d' % (l['z'], l['len']) for l in dd)))
    h.append('<h3>Cần bạn quyết (chưa làm)</h3><ol>'
             '<li><b>Độ dài ba ghi nối:</b> giữ 95/65/100 m (đẹp, nhưng D5 chồng lên chỗ rìa nam nhập lại) hay rút ngắn gần 40 m như sơ đồ (đúng tỉ lệ nhưng ray bẻ gấp: độ lệch 4,3 m trên 40 m = 1:9,3, vẫn chấp nhận được)?</li>'
             '<li><b>Rìa nam nhập lại R4 (D4):</b> trong sơ đồ rìa chỉ nhập khi đã qua D5; game cho rìa nhập 60–220 m, D5 nằm 60–155 m. Có muốn đẩy D4 (và rìa bắc D8) ra sau D5 không?</li>'
             '<li><b>Tàu Joetsu chiều lên đi D5 hay D6?</b> Hiện camera lấy ghi gần ga nhất (D5). Còn lại D6 và D10 chỉ để vẽ.</li>'
             '<li>Hai chữ X chéo giữa hai đường chính (D13 phía tây, D9 phía đông) đang đúng sơ đồ: giữ.</li></ol>')
    h.append('</body></html>')
    out = os.path.join(ROOT, 'takasaki_plan.html'); open(out, 'w', encoding='utf-8').write('\n'.join(h)); print('ghi', out, os.path.getsize(out), 'byte')

if __name__ == '__main__': main()
