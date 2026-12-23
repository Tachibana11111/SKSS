# Sinh prototype/drive/tunnel-names.js: tên hầm (chữ Hán, theo bảng 西川紀明) -> romaji cho tiếng Anh/Việt.
# Cách đọc (hiragana) soạn tay và đối chiếu với Wikipedia tiếng Nhật (xem docs/data/tanuki/README.md, mục romaji); tên chưa chắc cách đọc KHÔNG có trong bảng: game hiện chữ Hán. Nhãn [I].
# Quy ước romaji giống tên ga của game: Hepburn bỏ dấu kéo dài (おう/おお -> o, ゆう -> yu), tiền tố 新 thành "Shin-", "ん" luôn là n.
# Chạy: python -X utf8 tools/tunnel_names.py   (đọc tools/tunnel_kana.txt, mỗi dòng: chữ-Hán hiragana [romaji ghi đè])
import os, re, json
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
BASE = {'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko','さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to',
 'な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho','ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo',
 'ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','を':'o','が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo','だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do',
 'ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo','ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ゔ':'vu'}
SMALL = {'ゃ':'ya','ゅ':'yu','ょ':'yo'}
YOON = {'き':'ky','し':'sh','ち':'ch','に':'ny','ひ':'hy','み':'my','り':'ry','ぎ':'gy','じ':'j','ぢ':'j','び':'by','ぴ':'py'}
def kana2rom(k):
    out = []; i = 0; sok = False
    while i < len(k):
        c = k[i]
        if c == 'っ': sok = True; i += 1; continue
        if c == 'ー': out.append(out[-1][-1] if out else ''); i += 1; continue
        if c == 'ん': out.append('n'); i += 1; continue
        if i + 1 < len(k) and k[i + 1] in SMALL and c in YOON:
            s = YOON[c] + (SMALL[k[i + 1]][1:] if YOON[c][-1] != 'j' else SMALL[k[i + 1]][1:]); i += 2
        elif c in BASE: s = BASE[c]; i += 1
        else: raise ValueError('kana lạ: ' + c + ' trong ' + k)
        if sok: s = ('t' + s) if s.startswith('ch') else s[0] + s; sok = False
        out.append(s)
    r = ''.join(out)
    # bỏ dấu kéo dài: oo, ou, uu -> o, o, u (giống tên ga trong game: Kyushu, Joetsu, Kobe)
    r = re.sub(r'oo|ou', 'o', r); r = re.sub(r'uu', 'u', r)
    return r
def romaji(kanji, kana):
    if kanji.startswith('新') and kana.startswith('しん') and len(kana) > 2: return 'Shin-' + kana2rom(kana[2:]).capitalize()
    return kana2rom(kana).capitalize()
def main():
    src = os.path.join(HERE, 'tunnel_kana.txt'); out = {}
    for ln in open(src, encoding='utf-8'):
        ln = ln.split('#')[0].strip()
        if not ln: continue
        p = ln.split()
        out[p[0]] = p[2] if len(p) > 2 else romaji(p[0], p[1])
    js = '// Sinh bởi tools/tunnel_names.py (không sửa tay): tên hầm chữ Hán -> romaji. Cách đọc soạn tay, đối chiếu Wikipedia tiếng Nhật [I].\n(function (root) {\n  root.TUNNEL_ROM = ' + json.dumps(out, ensure_ascii=False, indent=1).replace('\n ', '\n    ') + ';\n})(typeof window !== \'undefined\' ? window : globalThis);\n'
    open(os.path.join(ROOT, 'prototype', 'drive', 'tunnel-names.js'), 'w', encoding='utf-8', newline='\n').write(js); print(len(out), 'tên')
if __name__ == '__main__': main()
