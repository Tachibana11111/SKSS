# Dựng dải 8 toa (toa mũi + 6 toa giữa + toa đuôi) từ dải 16 toa. Ghi assets/n7008_strip.png (dùng trong buồng lái cho 'N700-8');
# thêm mục 'n7008' vào assets/sprites.js. (Dải n700s8 cũ, cắt từ N700S, vẫn còn cho hoạt ảnh menu.) Chạy: python -X utf8 tools/build_n700s8_strip.py
import json, os, re
from PIL import Image
A = os.path.join(os.path.dirname(__file__), '..', 'prototype', 'drive', 'assets')
def build(src, name):
    meta = json.load(open(os.path.join(A, src + '_strip.json'), encoding='utf-8')); im = Image.open(os.path.join(A, src + '_strip.png')).convert('RGBA')
    cars = meta['cars']; pick = [cars[0]] + [cars[7]] * 6 + [cars[-1]]
    W = sum(c['w'] for c in pick); out = Image.new('RGBA', (W, im.height), (0, 0, 0, 0)); x = 0; nc = []
    for k, c in enumerate(pick):
        out.alpha_composite(im.crop((c['x'], 0, c['x'] + c['w'], im.height)), (x, 0)); nc.append({'i': k + 1, 'x': x, 'w': c['w']}); x += c['w']
    out.save(os.path.join(A, name + '_strip.png'), optimize=True)
    m = dict(meta); m.update(name=name, width=W, cars=nc)
    p = os.path.join(A, 'sprites.js'); t = open(p, encoding='utf-8').read(); i = t.index('{'); j = t.rindex('}')
    d = json.loads(t[i:j + 1]); d[name] = m
    open(p, 'w', encoding='utf-8').write(t[:i] + json.dumps(d) + t[j + 1:])
    print('ok', name, W, len(nc))

build('n700', 'n7008')      # 'N700-8' (N700 8 toa: Sakura, Mizuho, một số Tsubame) dùng dải cắt từ N700, không phải N700S
