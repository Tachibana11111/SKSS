# Cắt 8 logo JR từ prototype/drive/assets/JR_logo.png (ảnh tổng hợp do người dùng cung cấp) thành PNG nền trong suốt cho mockup intro.
# Mỗi logo là một màu phẳng trên nền #f8f8f8: tách alpha bằng cách khử nền theo màu logo. Logo JR Group có thêm bản trắng (jrgroup_w.png) và toạ độ lỗ chữ R (dùng để zoom xuyên qua).
import json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
src = Image.open('prototype/drive/assets/JR_logo.png').convert('RGB'); A = np.asarray(src).astype(float)
names = [['hokkaido', 'shikoku', 'east', 'kyushu'], ['central', 'freight', 'west', 'group']]
cx = [315, 745, 1175, 1605]; ry = [(320, 520), (685, 885)]
BG = np.array([248, 248, 248.]); out = 'docs/data/haisen/jr_intro/'; meta = {}
for r in range(2):
    for c in range(4):
        n = names[r][c]; box = A[ry[r][0]:ry[r][1], cx[c] - 140:cx[c] + 140]
        d = np.linalg.norm(box - BG, axis=2); dark = box[d > 60]; col = np.median(dark, axis=0)   # màu logo = trung vị các điểm đậm
        v = BG - col; a = np.clip(((BG - box) @ v) / (v @ v), 0, 1); a[a < .03] = 0
        ys, xs = np.where(a > .05); y0, y1, x0, x1 = ys.min() - 3, ys.max() + 4, xs.min() - 3, xs.max() + 4
        a = a[y0:y1, x0:x1]; rgba = np.zeros(a.shape + (4,), np.uint8); rgba[..., :3] = col.round().astype(np.uint8); rgba[..., 3] = (a * 255).round().astype(np.uint8)
        Image.fromarray(rgba).save(out + 'jr_' + n + '.png'); meta[n] = {'w': int(rgba.shape[1]), 'h': int(rgba.shape[0]), 'col': '#%02x%02x%02x' % tuple(col.round().astype(int))}
        if n == 'group':
            w = rgba.copy(); w[..., :3] = 255; Image.fromarray(w).save(out + 'jr_group_w.png')
            solid = a > .5; dt = ndi.distance_transform_edt(~solid); H, W = a.shape; best = (0, 0, 0)       # điểm zoom: chỗ trống lớn nhất bị vây cả bốn phía (khe giữa chữ J và R)
            for y in range(5, H - 5):
                for x in range(5, W - 5):
                    if not solid[y, x] and dt[y, x] > best[0] and solid[:y, x].any() and solid[y:, x].any() and solid[y, :x].any() and solid[y, x:].any(): best = (float(dt[y, x]), x, y)
            meta['group']['zoom'] = {'cx': best[1], 'cy': best[2], 'r': round(best[0], 1)}
            from PIL import ImageFilter                                                                      # bản trắng độ phân giải cao (x16) cho cảnh zoom xuyên qua lỗ chữ R: phóng alpha rồi làm nét lại mép
            big = Image.fromarray((a * 255).astype(np.uint8)).resize((W * 16, H * 16), Image.BICUBIC).filter(ImageFilter.GaussianBlur(10))
            ba = np.asarray(big).astype(float) / 255; ba = np.clip((ba - .35) / .3, 0, 1); ba = ba * ba * (3 - 2 * ba)
            hi = np.full(ba.shape + (4,), 255, np.uint8); hi[..., 3] = (ba * 255).round().astype(np.uint8); Image.fromarray(hi).save(out + 'jr_group_w_x16.png'); meta['group']['hr'] = 16
for s in ['jnr_logo_w.svg']:
    import shutil; shutil.copy('prototype/drive/assets/' + s, out + s)
json.dump(meta, open(out + 'meta.json', 'w'), indent=1); print(json.dumps(meta, indent=1))
