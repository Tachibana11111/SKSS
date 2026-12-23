# Tạo prototype/drive/data-lines.js: ga (km thực), tuyến và lịch tàu thật cho game.
# Nguồn: docs/data (JR East 2610 ngày thường; JR West 20/10/2026) + km thực từ Wikipedia tiếng Nhật (tra 21/10/2026). Chỉ dùng cá nhân.
# Tuyến 'tsk' = Tokaido + Sanyo + Kyushu liền nhau (Tokyo - Kagoshima-Chuo); tuyến 'toh' = Tohoku (Tokyo - Shin-Aomori).
# Chạy: python -X utf8 tools/build_lines.py
import csv, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.join(os.path.dirname(__file__), '..')
D = os.path.join(ROOT, 'docs', 'data')

TSK = [  # (JP, EN, km thực cộng dồn từ Tokyo, ga có đường thông qua)
 ('東京','Tokyo',0,0),('品川','Shinagawa',6.8,0),('新横浜','Shin-Yokohama',25.5,0),('小田原','Odawara',76.7,1),('熱海','Atami',95.4,0),('三島','Mishima',111.3,1),
 ('新富士','Shin-Fuji',135.0,1),('静岡','Shizuoka',167.4,1),('掛川','Kakegawa',211.3,1),('浜松','Hamamatsu',238.9,1),('豊橋','Toyohashi',274.2,1),('三河安城','Mikawa-Anjo',312.8,1),
 ('名古屋','Nagoya',342.0,0),('岐阜羽島','Gifu-Hashima',367.1,1),('米原','Maibara',408.2,1),('京都','Kyoto',476.3,0),('新大阪','Shin-Osaka',515.4,0)]
SANYO = [('新神戸','Shin-Kobe',32.6,0),('西明石','Nishi-Akashi',54.8,1),('姫路','Himeji',85.9,1),('相生','Aioi',105.9,1),('岡山','Okayama',160.9,0),('新倉敷','Shin-Kurashiki',186.7,1),
 ('福山','Fukuyama',217.7,1),('新尾道','Shin-Onomichi',235.1,1),('三原','Mihara',245.6,1),('東広島','Higashi-Hiroshima',276.5,1),('広島','Hiroshima',305.8,0),('新岩国','Shin-Iwakuni',350.0,1),
 ('徳山','Tokuyama',388.1,1),('新山口','Shin-Yamaguchi',429.2,1),('厚狭','Asa',453.3,1),('新下関','Shin-Shimonoseki',477.1,1),('小倉','Kokura',497.8,0),('博多','Hakata',553.7,0)]
KYUSHU = [('新鳥栖','Shin-Tosu',26.3,0),('久留米','Kurume',32.0,0),('筑後船小屋','Chikugo-Funagoya',47.9,0),('新大牟田','Shin-Omuta',59.7,0),('新玉名','Shin-Tamana',76.3,0),
 ('熊本','Kumamoto',98.2,0),('新八代','Shin-Yatsushiro',130.0,0),('新水俣','Shin-Minamata',172.8,0),('出水','Izumi',188.8,0),('川内','Sendai',221.5,0),('鹿児島中央','Kagoshima-Chuo',256.8,0)]
TOH = [('東京','Tokyo',0.0,0),('上野','Ueno',3.6,0),('大宮','Omiya',31.3,0),('小山','Oyama',80.3,0),('宇都宮','Utsunomiya',109.0,1),('那須塩原','Nasushiobara',152.4,1),('新白河','Shin-Shirakawa',178.4,0),
 ('郡山','Koriyama',213.9,0),('福島','Fukushima',255.1,0),('白石蔵王','Shiroishi-Zao',286.2,0),('仙台','Sendai',325.4,0),('古川','Furukawa',363.8,0),('くりこま高原','Kurikoma-Kogen',385.7,0),
 ('一ノ関','Ichinoseki',406.3,1),('水沢江刺','Mizusawa-Esashi',431.3,0),('北上','Kitakami',448.6,1),('新花巻','Shin-Hanamaki',463.1,0),('盛岡','Morioka',496.5,0),('いわて沼宮内','Iwate-Numakunai',527.6,0),
 ('二戸','Ninohe',562.2,0),('八戸','Hachinohe',593.1,0),('七戸十和田','Shichinohe-Towada',629.2,0),('新青森','Shin-Aomori',674.9,0),
 ('奥津軽いまべつ','Okutsugaru-Imabetsu',713.4,1),('木古内','Kikonai',788.2,1),('新函館北斗','Shin-Hakodate-Hokuto',823.7,0)]   # Hokkaido: km = 674.9 + 営業キロ từ Shin-Aomori (38.5 / 113.3 / 148.8) [N]
# Joetsu và Hokuriku: km thực (実キロ) theo bảng 西川紀明 (tanukiacademy.com/Shinkansen/appendix4.html và appendix5.html, đối soát 14/12/2026) [N]. Trước đây dùng 営業キロ (Echigo-Yuzawa 199,2 thay vì 182,7; Niigata 333,9 thay vì 300,8).
# Đoạn Tokyo–Omiya dùng đúng km của tuyến Tohoku (Ueno 3,6; Omiya 31,3) vì hai tuyến chung đường; Joetsu cộng km "từ Omiya", Hokuriku cộng km "từ Takasaki" trong bảng.
OMI_KM = 31.3
JTS_FROM_OMIYA = [('熊谷','Kumagaya',36.63,1),('本庄早稲田','Honjo-Waseda',57.73,1),('高崎','Takasaki',77.32,1),('上毛高原','Jomo-Kogen',119.13,1),('越後湯沢','Echigo-Yuzawa',151.37,1),('浦佐','Urasa',180.96,1),
 ('長岡','Nagaoka',213.83,1),('燕三条','Tsubame-Sanjo',237.38,1),('新潟','Niigata',269.51,0)]
TAK_KM = round(OMI_KM + 77.32, 2)      # Takasaki (Joetsu): 108,62
HOK_FROM_TAKASAKI = [('安中榛名','Annaka-Haruna',18.51,0),('軽井沢','Karuizawa',41.81,0),('佐久平','Sakudaira',59.40,0),('上田','Ueda',84.20,0),('長野','Nagano',117.40,0),('飯山','Iiyama',147.33,0),('上越妙高','Joetsu-Myoko',176.89,0),('糸魚川','Itoigawa',213.88,0),
 ('黒部宇奈月温泉','Kurobe-Unazuki-Onsen',253.14,0),('富山','Toyama',286.92,0),('新高岡','Shin-Takaoka',305.81,0),('金沢','Kanazawa',345.43,0),('小松','Komatsu',372.59,0),('加賀温泉','Kagaonsen',387.12,1),
 ('芦原温泉','Awara-Onsen',403.43,0),('福井','Fukui',421.41,0),('越前たけふ','Echizen-Takefu',440.43,1),('敦賀','Tsuruga',470.58,0)]      # Echizen-Takefu = 南越(仮称) 440,43; Tsuruga: tanuki ghi "km sẽ đổi"
_HEAD = [('東京','Tokyo',0.0,0),('上野','Ueno',3.6,0),('大宮','Omiya',OMI_KM,0)]
JTS = _HEAD + [(jp, en, round(OMI_KM + d, 2), lp) for jp, en, d, lp in JTS_FROM_OMIYA]
HOK = _HEAD + [('熊谷','Kumagaya',round(OMI_KM + 36.63, 2),1),('本庄早稲田','Honjo-Waseda',round(OMI_KM + 57.73, 2),1),('高崎','Takasaki',TAK_KM,1)] + [(jp, en, round(TAK_KM + d, 2), lp) for jp, en, d, lp in HOK_FROM_TAKASAKI]

def build_stations(lst):
    out = [dict(jp=a, en=b, km=c, loop=d) for a, b, c, d in lst]
    return out
tsk = build_stations(TSK)
for jp, en, km, lp in SANYO: tsk.append(dict(jp=jp, en=en, km=round(515.4 + km, 1), loop=lp))
for jp, en, km, lp in KYUSHU: tsk.append(dict(jp=jp, en=en, km=round(515.4 + 553.7 + km, 1), loop=lp))
toh = build_stations(TOH)
NKS = [('武雄温泉','Takeo-Onsen',0.0,0),('嬉野温泉','Ureshino-Onsen',10.9,0),('新大村','Shin-Omura',32.2,0),('諫早','Isahaya',44.7,0),('長崎','Nagasaki',66.0,0)]   # km thực 実キロ từ Takeo-Onsen (営業キロ Nagasaki 69,6) [N: Wikipedia JP 西九州新幹線]
YAM_MINI = [('笹木野','Sasakino',258.9,0),('庭坂','Niwasaka',262.0,0),('板谷','Itaya',276.3,0),('峠','Toge',279.6,0),('大沢','Osawa',283.9,0),('関根','Sekine',289.9,0),('米沢','Yonezawa',295.2,0),('置賜','Oitama',300.7,0),('高畠','Takahata',305.0,0),('赤湯','Akayu',311.2,0),('北赤湯信号場','Kita-Akayu Jct.',316.7,0),('中川','Nakagawa',319.5,0),('羽前中山','Uzen-Nakayama',323.4,0),('かみのやま温泉','Kaminoyama-Onsen',330.1,0),('茂吉記念館前','Mokichi-Kinenkan-mae',332.9,0),('蔵王','Zao',336.9,0),('山形','Yamagata',342.2,0),('北山形','Kita-Yamagata',344.1,0),('羽前千歳','Uzen-Chitose',347.0,0),('南出羽','Minami-Dewa',348.7,0),('漆山','Urushiyama',350.0,0),('高擶','Takatama',352.1,0),('天童南','Tendo-Minami',353.4,0),('天童','Tendo',355.5,0),
 ('乱川','Midaregawa',358.5,0),('神町','Jimmachi',361.4,0),('さくらんぼ東根','Sakuranbo-Higashine',363.2,0),('東根','Higashine',365.7,0),('村山','Murayama',368.6,0),('袖崎','Sodesaki',376.6,0),('大石田','Oishida',382.0,0),('北大石田','Kita-Oishida',385.9,0),('芦沢','Ashisawa',388.8,0),('舟形','Funagata',395.4,0),('新庄','Shinjo',403.7,0)]       # km = 255.1 (Fukushima) + 営業キロ từ Fukushima [N: Wikipedia JP 山形新幹線]
AKI_MINI = [('前潟','Maegata',499.9,0),('大釜','Okama',502.5,0),('小岩井','Koiwai',507.0,0),('雫石','Shizukuishi',512.5,0),('春木場','Harukiba',515.2,0),('赤渕','Akabuchi',518.5,0),('大地沢信号場','Ochizawa Jct.',525.0,0),('志度内信号場','Shidonai Jct.',530.9,0),('田沢湖','Tazawako',536.6,0),('刺巻','Sashimaki',540.9,0),('神代','Jindai',549.3,0),('生田','Shoden',551.8,0),('角館','Kakunodate',555.3,0),('鶯野','Uguisuno',558.1,0),('羽後長野','Ugo-Nagano',561.1,0),('鑓見内','Yariminai',564.4,0),('羽後四ツ屋','Ugo-Yotsuya',566.7,0),('北大曲','Kita-Omagari',568.5,0),('大曲','Omagari',572.1,0),('神宮寺','Jinguji',578.1,0),('刈和野','Kariwano',585.7,0),('峰吉川','Mineyoshikawa',590.5,0),('羽後境','Ugo-Sakai',597.0,0),('大張野','Obarino',605.1,0),('和田','Wada',610.5,0),('四ツ小屋','Yotsugoya',617.4,0),('秋田','Akita',623.8,0)]           # km = 496.5 (Morioka) + 営業キロ từ Morioka (16,0 / 40,1 / 58,8 / 75,6 / 127,3) [N: Wikipedia JP 秋田新幹線]
def toh_upto(en): i = [x[1] for x in TOH].index(en); return TOH[:i + 1]
YAM = toh_upto('Fukushima') + YAM_MINI
AKI = toh_upto('Morioka') + AKI_MINI
jts, hok, nks, yam, aki = build_stations(JTS), build_stations(HOK), build_stations(NKS), build_stations(YAM), build_stations(AKI)
LINES = {'tsk': dict(id='tsk', name='Tokaido – Sanyo – Kyushu', stations=tsk, kmEnd=tsk[-1]['km']), 'toh': dict(id='toh', name='Tohoku – Hokkaido (Tokyo – Shin-Hakodate-Hokuto)', stations=toh, kmEnd=toh[-1]['km']),
         'jts': dict(id='jts', name='Joetsu (Tokyo – Niigata)', stations=jts, kmEnd=jts[-1]['km']), 'hok': dict(id='hok', name='Hokuriku (Tokyo – Tsuruga)', stations=hok, kmEnd=hok[-1]['km']),
         'nks': dict(id='nks', name='Nishi-Kyushu (Takeo-Onsen – Nagasaki)', stations=nks, kmEnd=nks[-1]['km']),
         'yam': dict(id='yam', name='Yamagata mini-Shinkansen (Tokyo – Shinjo)', stations=yam, kmEnd=yam[-1]['km']),
         'aki': dict(id='aki', name='Akita mini-Shinkansen (Tokyo – Akita)', stations=aki, kmEnd=aki[-1]['km'])}
import build_struct
build_struct.apply(LINES)
SIG_JP = {'志度内信号場', '大地沢信号場', '北赤湯信号場'}      # tín hiệu trường (信号場): không phải ga hành khách, không có sân ga; tàu chỉ dừng khi cần tránh tàu (cửa không mở, không PA/melody)
for _ln in LINES.values():
    for _s in _ln['stations']:
        if _s['jp'] in SIG_JP: _s['sig'] = 1
# Sanyo (Shin-Kobe … Kokura, docs/data/haisen/sanyo_plan.html, 3/12/2026): ghi chéo theo sơ đồ 配線略図.net: chữ X chỉ ở Hiroshima; còn lại ghi đơn s / r hoặc không có (ghi vào depot và ghi giữa đường không tính)
# Ghi chéo giữa hai đường chính (xo), viết theo chiều XUỐNG: 'b' trước vạch dừng / 'a' sau vạch; 'd' chữ X kép, 's' một đường chéo (từ đường ngược chiều sang đường ta).
# Tuyến nào chưa có ở đây thì giữ mặc định cũ: chữ X kép ở cả hai đầu mọi ga. Nguồn: sơ đồ 配線略図.net (xem docs/data/haisen/nks_graph.json) [D], vị trí cách vạch dùng hằng số chung 1300/720 m [I].
# 's' = một đường chéo từ đường ngược chiều sang đường ta (theo chiều tàu chạy), 'r' = ngược lại. Hokkaido (toh) theo hình 010_01–010_05 [D]: Shin-Aomori X kép hai đầu; Okutsugaru-Imabetsu đơn 's' trước ga + đơn 'r' sau ga; Kikonai đơn 'r' trước ga + đơn 's' sau ga (hai ga là ảnh gương của nhau); Shin-Hakodate-Hokuto X kép trước ga.
# QUY TẮC: ga CÓ đường tránh (mã có đường thứ ba trở lên: 2-3-0, 2-3-0a/b/c, 2-4-0) giữ ghi chéo ở vị trí cũ của chữ X (1300 m trước / 720 m sau vạch), tức NGOÀI chỗ đường tránh rẽ ra (1130 m trước) như thứ tự trên sơ đồ; chỉ ga 2 đường (không đường tránh) mới đặt gap sát sân ga.
# Phần tử thứ ba = khoảng cách (m) từ mép sân ga tới ghi chéo, đổi từ sơ đồ theo tỉ lệ sân ga 54 đơn vị = 440 m (sân ga vẽ trong game): Shin-Aomori 19,7 đơn vị ≈ 160 m (cả hai đầu); Okutsugaru-Imabetsu 14,9 / 29,5 ≈ 120 / 240 m; Kikonai 14,7 / 24,8 ≈ 120 / 200 m; Shin-Omura 5 ≈ 40 m [I]. Ga cuối và X kép giữ vị trí cố định cũ vì đường ga cuối (laneOf) cắt qua X ở 1300/720 m.
XO = {'nks': {'Takeo-Onsen': [['a', 'd']], 'Ureshino-Onsen': [], 'Shin-Omura': [['b', 's', 40]], 'Isahaya': [], 'Nagasaki': [['b', 'd']]},
      'tsk': {'Tokyo': [['a', 'd']], 'Shinagawa': [], 'Shin-Yokohama': [['b', 'r'], ['a', 's']], 'Odawara': [['b', 's', None, 190], ['b', 'r']], 'Atami': [], 'Mishima': [], 'Shin-Fuji': [], 'Shizuoka': [['b', 'r'], ['a', 's'], ['a', 'r', None, 190]], 'Kakegawa': [],
              'Hamamatsu': [['b', 's', None, 190], ['b', 'r'], ['a', 's']], 'Toyohashi': [], 'Mikawa-Anjo': [], 'Nagoya': [], 'Gifu-Hashima': [['b', 's'], ['a', 'r']], 'Maibara': [['b', 's', None, 190], ['b', 'r'], ['a', 'd']], 'Kyoto': [['a', 'd']],      # Tokaido dựng lại từ sơ đồ 020_01–020_07 (4/12/2026); Tokyo, Shinagawa, Mishima, Nagoya: mọi ghi chéo là links của mã bố cục
              'Shin-Kobe': [], 'Nishi-Akashi': [['b', 'r', None, 190], ['b', 's']], 'Himeji': [['b', 'r', None, 190], ['b', 's'], ['a', 'r']], 'Aioi': [['a', 's']], 'Okayama': [['b', 'r', None, 190], ['b', 's'], ['a', 's'], ['a', 'r', None, 190]], 'Shin-Kurashiki': [['a', 's']], 'Fukuyama': [['a', 'r'], ['a', 's', None, 190]], 'Shin-Onomichi': [], 'Mihara': [['a', 'r']], 'Higashi-Hiroshima': [], 'Hiroshima': [['b', 'd', 36], ['a', 's'], ['a', 'r', None, 190]], 'Shin-Iwakuni': [['b', 'r']], 'Tokuyama': [['b', 's']], 'Shin-Yamaguchi': [['b', 's'], ['a', 'r']], 'Asa': [], 'Shin-Shimonoseki': [['b', 's']], 'Kokura': [['a', 's']], 'Shin-Osaka': [], 'Hakata': [], 'Shin-Tosu': [['b', 'd'], ['a', 'd']], 'Kurume': [], 'Chikugo-Funagoya': [['b', 's'], ['a', 'r']], 'Shin-Omuta': [], 'Shin-Tamana': [], 'Kumamoto': [['b', 'd'], ['a', 'd']],
              'Shin-Yatsushiro': [['b', 'r', 160]], 'Shin-Minamata': [['b', 'r'], ['a', 's']], 'Izumi': [], 'Sendai': [['a', 'r', 80]], 'Kagoshima-Chuo': [['b', 'd']]},   # Kyushu Shinkansen (hình kyushu/010_01–010_05; Hakata chưa làm: ga chung với Sanyo)
      'hok': {'Kumagaya': [['b', 's', None, 190], ['b', 'r'], ['a', 's']], 'Honjo-Waseda': [], 'Takasaki': [['b', 's', 285], ['a', 'r', 300]], 'Annaka-Haruna': [], 'Karuizawa': [['b', 'd'], ['a', 'd']], 'Sakudaira': [], 'Ueda': [], 'Nagano': [['b', 'd'], ['a', 'd']], 'Iiyama': [], 'Joetsu-Myoko': [['b', 'd'], ['a', 's']], 'Itoigawa': [],
              'Kurobe-Unazuki-Onsen': [], 'Toyama': [['b', 's'], ['a', 'd']], 'Shin-Takaoka': [], 'Kanazawa': [['b', 'd'], ['a', 'd']], 'Komatsu': [], 'Kagaonsen': [], 'Awara-Onsen': [],
              'Fukui': [['b', 'r', 160], ['a', 'r', 40]], 'Echizen-Takefu': [], 'Tsuruga': [['b', 'd']]},   # Hokuriku Shinkansen Annaka-Haruna – Tsuruga (hình hokuriku/021_02–030_08, docs/data/haisen/hok_graph.json); Tokyo..Takasaki (chung với Joetsu) chưa làm. Fukui: 2 đường nên gap 160/40 m (≈ 20/5 đơn vị); ga 4 đường giữ vị trí cũ; Tsuruga là ga cuối: chỉ X trước (4 đường kết thúc bằng chắn cuối)
      'jts': {'Kumagaya': [['b', 's', None, 190], ['b', 'r'], ['a', 's']], 'Honjo-Waseda': [], 'Takasaki': [['b', 's', 285], ['a', 'r', 300]], 'Jomo-Kogen': [['b', 's'], ['a', 'r']], 'Echigo-Yuzawa': [['b', 's'], ['a', 'd']], 'Urasa': [['b', 's', None, 190], ['b', 'r'], ['a', 'r'], ['a', 's', None, 190]], 'Nagaoka': [['b', 's'], ['a', 'r']], 'Tsubame-Sanjo': [['b', 'r'], ['a', 's']], 'Niigata': [['b', 'd']]},   # Joetsu Shinkansen Jomo-Kogen – Niigata (hình joetsu/010_02–020_05, docs/data/haisen/jts_graph.json); Tokyo..Honjo-Waseda và Takasaki (chung với Hokuriku) chưa làm. Urasa: mỗi bên hai ghi đơn thay chữ X (trước ga: s xa rồi r gần; sau ga: r gần rồi s xa), phần tử thứ tư = lệch thêm 190 m ra xa; ga có đường tránh giữ vị trí cũ; Niigata là ga cuối: chỉ X trước (4 đường kết thúc bằng chắn cuối)
      'toh': {'Oyama': [['b', 'r', None, 230], ['b', 's'], ['a', 's']], 'Utsunomiya': [], 'Nasushiobara': [['b', 's'], ['a', 'r']], 'Shin-Shirakawa': [['b', 's'], ['a', 'r']], 'Koriyama': [['b', 's'], ['a', 'r']], 'Fukushima': [['b', 's', None, 190], ['b', 'r'], ['a', 'r']], 'Shiroishi-Zao': [['b', 'r'], ['a', 's']],
              'Sendai': [['b', 'd'], ['a', 'r'], ['a', 's', None, 190]], 'Furukawa': [['b', 'r'], ['a', 's']], 'Kurikoma-Kogen': [], 'Ichinoseki': [['b', 's'], ['a', 'r']], 'Mizusawa-Esashi': [], 'Kitakami': [['b', 's'], ['a', 'r']], 'Shin-Hanamaki': [],
              'Morioka': [['b', 'd'], ['a', 's'], ['a', 'r', None, 190]], 'Iwate-Numakunai': [], 'Ninohe': [], 'Hachinohe': [['b', 'd'], ['a', 'r']], 'Shichinohe-Towada': [],
              'Shin-Aomori': [['b', 'd'], ['a', 'd']], 'Okutsugaru-Imabetsu': [['b', 's'], ['a', 'r']], 'Kikonai': [['b', 'r'], ['a', 's']], 'Shin-Hakodate-Hokuto': [['b', 'd']]}}
# Morioka (2-4-0, hình tohoku/020_10, tazawako/010_05): X kép phía tây; phía đông hai ghi đơn liền nhau: 's' (gần ga) rồi 'r' cách 40 m (ext = 150 + 40 = 190) [D]; ga có đường ngoài nên giữ vị trí cũ 1300/720 m.
# Yamagata và Akita chạy chung trục Tohoku (Tokyo – Fukushima / Tokyo – Morioka): cùng ga vật lý nên dùng cùng xo với tuyến 'toh' (trừ Tokyo, Ueno, Omiya, Fukushima, Morioka chưa làm: giữ mặc định)
# Omiya (3-6-0o, docs/data/haisen/omiya_plan.html): mọi ghi chéo là ghi nối (links) của mã bố cục nên xo rỗng ở cả năm tuyến
for _lid in ('toh', 'jts', 'hok'): XO[_lid]['Omiya'] = []
for _lid in ('yam', 'aki'):
    _names = {_s['en'] for _s in LINES[_lid]['stations']}
    XO[_lid] = {_k: _v for _k, _v in XO['toh'].items() if _k in _names}
# Fukushima (2-4-1f, hình ou_1/030_01, docs/data/haisen/fukushima_plan.html): phía tây hai ghi đơn s (xa) rồi r (gần), phía đông một ghi đơn r; tuyến Yamagata có thêm hai ghi đơn s, r trên đoạn đường đôi sau khi tách khỏi tuyến cha (z ≈ 1700 / 1900 m sau vạch dừng; [I] vị trí, không có trong sơ đồ)
XO['yam']['Fukushima'] = XO['toh']['Fukushima'] + [['a', 's', 1680], ['a', 'r', 1880]]
# Yamagata (docs/data/haisen/yam_cards.html, đợt 1: Sasakino–Sekine, đoạn ĐƯỜNG ĐÔI Fukushima–Sekine): không có chữ X; ghi của đường tránh do mã bố cục lo
for _n in ('Sasakino', 'Itaya', 'Toge', 'Osawa', 'Sekine'): XO['yam'][_n] = []
# Yamagata đợt 2 (Yonezawa–Uzen-Nakayama, đoạn ĐƯỜNG ĐƠN): không có chữ X; ghi do mã bố cục (HIER / SPR) lo
for _n in ('Yonezawa', 'Oitama', 'Takahata', 'Akayu', 'Kita-Akayu Jct.', 'Nakagawa', 'Uzen-Nakayama'): XO['yam'][_n] = []
# Yamagata đợt 3 (Kaminoyama-Onsen – Tendo, yam_cards.html): không có chữ X mặc định; Kaminoyama: hai ghi chéo 200 m (r phía tây, s phía đông); Yamagata: hai ghi chéo đơn phía tây (r 341 m, s 261 m)
for _n in ('Mokichi-Kinenkan-mae', 'Zao', 'Kita-Yamagata', 'Uzen-Chitose', 'Minami-Dewa', 'Urushiyama', 'Takatama', 'Tendo-Minami', 'Tendo'): XO['yam'][_n] = []
# Yamagata đợt 4 (Midaregawa – Shinjo, yam_cards.html): đoạn ĐƯỜNG ĐƠN (trừ Ashisawa–Funagata đường đôi), không có chữ X; ghi do mã bố cục (HIER / SPR) lo
for _n in ('Midaregawa', 'Jimmachi', 'Sakuranbo-Higashine', 'Higashine', 'Murayama', 'Sodesaki', 'Oishida', 'Kita-Oishida', 'Ashisawa', 'Funagata', 'Shinjo'): XO['yam'][_n] = []
XO['yam']['Kaminoyama-Onsen'] = [['b', 'r', 260], ['a', 's', 260]]      # thẻ: 200 m, lùi ra 260 m để hai ghi chéo (dài 150 m) không đè lên đường nhánh (tách 664…500 m trước vạch, nhập 100…264 m sau vạch)
XO['yam']['Yamagata'] = [['b', 'r', 435], ['b', 's', 275]]      # thẻ: 341 / 261 m; ghi s lùi ra 275 m để không đè lên nhánh phía bắc (tách 685…521 m trước vạch), ghi r lùi tiếp ra 435 m để hai ghi chéo (dài 150 m) không chồng lên nhau
XO['yam']['Niwasaka'] = [['b', 'r', 20], ['a', 's', 40]]      # Niwasaka (2-3-0n, docs/data/haisen/niwasaka_plan.html): ghi trong nối đường xuống với đường vòng giữa ở hai đầu (r phía tây, s phía đông); đường chính lên đi vòng qua đường ngoài (Layout.DETC)
XO['aki']['Maegata'] = []
XO['aki']['Okama'] = []
XO['aki']['Koiwai'] = []
XO['aki']['Harukiba'] = []
XO['aki']['Akabuchi'] = []
XO['aki']['Sashimaki'] = []
XO['aki']['Jindai'] = []
XO['aki']['Shoden'] = []
XO['aki']['Uguisuno'] = []
XO['aki']['Ugo-Nagano'] = []
XO['aki']['Yariminai'] = []
XO['aki']['Shizukuishi'] = []
XO['aki']['Tazawako'] = []
XO['aki']['Kakunodate'] = []
# ga trên đường đơn tuyến Tazawako (docs/14 §8h): mỗi đường nhánh một ghi mỗi đầu, không chữ X
XO['aki']['Shidonai Jct.'] = []
XO['aki']['Ochizawa Jct.'] = []
XO['aki']['Jinguji'] = []
XO['aki']['Kariwano'] = []
XO['aki']['Mineyoshikawa'] = []
XO['aki']['Ugo-Sakai'] = []
XO['aki']['Obarino'] = []
XO['aki']['Wada'] = []
XO['aki']['Yotsugoya'] = []
XO['aki']['Ugo-Yotsuya'] = []      # ga hai đường tránh giữa hai sân ga bên (2-2-0) trên đường đơn: hai đường tách/nhập bằng cơ chế tách đường của ga, không có chữ X
XO['aki']['Kita-Omagari'] = []      # ga một đường một sân ga bên (1-1-0): không có chữ X
XO['aki']['Omagari'] = []      # ga switchback (2-2-0w): mạng đường riêng (Layout.om*), không dùng chữ X
XO['aki']['Akita'] = []      # ga cuối đầu cụt (1-2-0t, docs/data/haisen/akita_plan.html): không có chữ X, một đường vào chia thành hai đường dừng bằng cơ chế tách đường của ga
for _lid, _d in XO.items():
    for _s in LINES[_lid]['stations']:
        if _s['en'] in _d: _s['xo'] = _d[_s['en']]
IDX = {k: {s['jp']: i for i, s in enumerate(v['stations'])} for k, v in LINES.items()}
TYPE = {'のぞみ': 'Nozomi', 'ひかり': 'Hikari', 'こだま': 'Kodama', 'みずほ': 'Mizuho', 'さくら': 'Sakura', 'つばめ': 'Tsubame', 'かもめ': 'Kamome',
        'はやぶさ': 'Hayabusa', 'はやて': 'Hayate', 'やまびこ': 'Yamabiko', 'なすの': 'Nasuno', 'こまち': 'Komachi', 'つばさ': 'Tsubasa',
        'とき': 'Toki', 'たにがわ': 'Tanigawa', 'あさま': 'Asama', 'はくたか': 'Hakutaka', 'かがやき': 'Kagayaki', 'つるぎ': 'Tsurugi'}
LINE_TYPES = {'tsk': {'Nozomi', 'Hikari', 'Kodama', 'Mizuho', 'Sakura', 'Tsubame', 'Kamome'}, 'toh': {'Hayabusa', 'Hayate', 'Yamabiko', 'Nasuno'},
              'jts': {'Toki', 'Tanigawa'}, 'hok': {'Asama', 'Hakutaka', 'Kagayaki', 'Tsurugi'}, 'nks': set(), 'yam': set(), 'aki': set()}
MINI = {'乱川', '神町', '東根', '袖崎', '北大石田', '芦沢', '舟形', '茂吉記念館前', '蔵王', '北山形', '羽前千歳', '南出羽', '漆山', '高擶', '天童南', '笹木野', '庭坂', '板谷', '峠', '大沢', '関根', '置賜', '北赤湯信号場', '中川', '羽前中山', '志度内信号場', '大地沢信号場', '田沢湖', '雫石', '角館', '羽後四ツ屋', '北大曲', '大曲', '前潟', '大釜', '小岩井', '春木場', '赤渕', '刺巻', '神代', '生田', '鶯野', '羽後長野', '鑓見内', '神宮寺', '刈和野', '峰吉川', '羽後境', '大張野', '和田', '四ツ小屋', '秋田', '米沢', '高畠', '赤湯', 'かみのやま温泉', '山形', '天童', 'さくらんぼ東根', '村山', '大石田', '新庄'}   # ga trên phần mini-Shinkansen (Tsubasa / Komachi)

def sec(s):
    h, m = s.split(':'); return int(h) * 3600 + int(m) * 60
def vehicle(line, typ, equip):
    if line == 'toh': return 'E5'
    if line in ('jts', 'hok'): return 'E7'
    if line == 'nks': return 'N700S-6'
    if line == 'yam': return 'E8'
    if line == 'aki': return 'E6'
    if typ in ('Mizuho', 'Sakura'): return 'N700-8'
    if typ == 'Tsubame': return 'N700-8' if 'N700' in (equip or '') else 'S800'      # Tsubame: chủ yếu 800 (6 toa), vài chuyến N700 8 toa theo bảng giờ PDF
    if typ == 'Kamome': return 'S800'
    if 'Ｎ７００Ｓ' in (equip or ''): return 'N700S'
    return 'N700'

def make_seq(line, rows, dedupe_pass=True):
    """rows: [(jp, arr, dep, pass)] theo thứ tự chạy; chỉ giữ phần nằm trong tuyến, điền ga thông qua; trả None nếu không hợp lệ."""
    idx = IDX[line]
    pts = [(idx[j], a, d, p) for j, a, d, p in rows if j in idx]
    if len(pts) < 2: return None
    # phần liền mạch trong tuyến (theo thứ tự chạy)
    first, last = pts[0][0], pts[-1][0]
    if first == last: return None
    inc = last > first
    # bảo đảm đơn điệu
    for a, b in zip(pts, pts[1:]):
        if (b[0] > a[0]) != inc and b[0] != a[0]: return None
    seq = []; have = {p[0]: p for p in pts}
    rng = range(first, last + (1 if inc else -1), 1 if inc else -1)
    t_prev = 0
    for i in rng:
        if i in have:
            _, a, d, p = have[i]
            if p: seq.append([i, None, None, 1]); continue
            seq.append([i, a, d, 0])
        else: seq.append([i, None, None, 1])
    # sửa giờ qua nửa đêm (giờ giảm đột ngột)
    last_t = -1
    for e in seq:
        for k in (1, 2):
            if e[k] is not None:
                while e[k] < last_t - 3600: e[k] += 86400
                last_t = e[k]
    seq[0][1] = None; seq[-1][2] = None
    if seq[0][3] or seq[-1][3]: return None
    return seq

def read_east():
    tr = list(csv.DictReader(open(os.path.join(D, 'trains-weekday-2610.csv'), encoding='utf-8')))
    st = {}
    for r in csv.DictReader(open(os.path.join(D, 'stops-weekday-2610.csv'), encoding='utf-8')): st.setdefault(r['train_id'], []).append(r)
    out = []
    for t in tr:
        name = t['name'].split('+')[0]
        m = re.match(r'(.+?)\s*(\d+)号', name)
        if not m or m.group(1) not in TYPE: continue
        typ, no = TYPE[m.group(1)], m.group(2)
        rows = [r for r in sorted(st[t['train_id']], key=lambda r: int(r['seq'])) if r['station'] not in MINI]      # phần Shinkansen thật (chuyến ghép chiều lên ghi phần này ở nhánh 1)
        raw = [(r['station'], sec(r['arr']) if r['arr'] else None, sec(r['dep']) if r['dep'] else None, False) for r in rows]
        out.append((typ, no, raw, t.get('equipment', '')))
    return out

def read_west():
    tr = {r['train_id']: r for r in csv.DictReader(open(os.path.join(D, 'jrwest-trains-20261020.csv'), encoding='utf-8'))}
    st = {}
    for r in csv.DictReader(open(os.path.join(D, 'jrwest-stops-20261020.csv'), encoding='utf-8')): st.setdefault(r['train_id'], []).append(r)
    out = []
    for tid, t in tr.items():
        m = re.search(r'(のぞみ|ひかり|こだま|みずほ|さくら|つばめ)(\d+)号', t['name'])
        if not m: continue
        rows = sorted(st[tid], key=lambda r: int(r['seq']))
        raw = [(r['station'], sec(r['arr']) if r['arr'] else None, sec(r['dep']) if r['dep'] else None, r['pass'] == 'Y') for r in rows]
        out.append((TYPE[m.group(1)], m.group(2), raw, ''))
    return out

east, west = read_east(), read_west()
trains = {k: {} for k in ('tsk', 'toh', 'jts', 'hok', 'nks', 'yam', 'aki')}
def add(line, typ, no, raw, equip, src):
    seq = make_seq(line, raw)
    if not seq or len(seq) < 2: return
    d = 'down' if seq[-1][0] > seq[0][0] else 'up'
    key = (typ, no, d)
    # ưu tiên bản JR East (đầy đủ hơn); bản JR West chỉ bổ sung
    if key in trains[line] and src == 'W': return
    trains[line][key] = dict(t=typ, n=no, d=d, v=vehicle(line, typ, equip), s=seq, src=src, mir=0)
for src, data in (('E', east), ('W', west)):
    for typ, no, raw, equip in data:
        for line in LINES:
            if typ not in LINE_TYPES[line]: continue
            inline = [r for r in raw if r[0] in IDX[line]]
            if len(inline) >= 2 and not ({r[0] for r in raw if r[0] not in IDX[line]} - set()): add(line, typ, no, inline, equip, src)
# Nishi-Kyushu: Kamome từ bảng giờ PDF đã đọc (docs/data/raw-pdf/parsed-nishikyushu-*.csv; chỉ có giờ khởi hành ở ga giữa -> giờ đến = giờ đi trừ 60 s [I])
def read_nks():
    order = ['武雄温泉', '嬉野温泉', '新大村', '諫早', '長崎']
    for fn, d in (('parsed-nishikyushu-down.csv', 'down'), ('parsed-nishikyushu-up.csv', 'up')):
        rows = list(csv.DictReader(open(os.path.join(D, 'raw-pdf', fn), encoding='utf-8')))
        tr = {}
        for r in rows: tr.setdefault((r['number'], r['name']), {})[r['row']] = r['value']
        for (num, name), cells in tr.items():
            m = re.fullmatch(r'かもめ(\d+)', name)
            if not m: continue
            seq = order if d == 'down' else order[::-1]; raw = []; prev = -1
            for j in seq:
                v = cells.get(j, '‥')
                if v in ('‥', ''): continue
                if v == 'ㇾ': raw.append((j, None, None, True)); continue
                t = sec(v)
                while t < prev - 600: t += 3600 * 3 if prev - t > 3600 else 86400    # sửa lỗi gõ giờ trong PDF (vd. 16:47 thay vì 19:47)
                prev = t; raw.append((j, t - 60, t, False))
            if len(raw) < 2: continue
            raw[0] = (raw[0][0], None, raw[0][2], False); a = raw[-1]; raw[-1] = (a[0], a[2], None, False)          # ga cuối: chỉ có giờ đến (cột 着)
            add('nks', 'Kamome', m.group(1), raw, '', 'P')
read_nks()
# Kyushu Shinkansen, chuyến Tsubame (Kagoshima-Chuo/Kumamoto <-> Hakata, có chuyến đi tiếp tới Kokura): bảng giờ PDF chiều lên (docs/data/raw-pdf/parsed-kyushu-up.csv, 22 chuyến); chỉ có giờ khởi hành ở ga giữa -> giờ đến = giờ đi trừ 60 s [I]
def read_kyushu_tsubame():
    order = ['鹿児島中央', '川内', '出水', '新水俣', '新八代', '熊本', '新玉名', '新大牟田', '筑後船小屋', '久留米', '新鳥栖', '博多']
    rows = list(csv.DictReader(open(os.path.join(D, 'raw-pdf', 'parsed-kyushu-up.csv'), encoding='utf-8'))); tr = {}
    for r in rows:
        if r['name'].startswith('つばめ'): tr.setdefault((r['name'], r['series'] + ' ' + r['cars']), {})[(r['row'], r['kind'])] = r['value']
    good = lambda v: v not in ('‥', '', 'ㇾ')
    for (name, equip), cells in tr.items():
        no = re.sub(r'\D', '', name); raw = []; prev = -1
        # sửa lỗi gõ giờ trong PDF trước khi nối qua nửa đêm: một giờ vọt lên quá 90 phút so với cả ga trước lẫn ga sau (vd. 23:12 thay vì 20:12 ở Tsubame 334) là giá trị sai, thay bằng trung điểm; không sửa thì các ga sau bị cộng thêm 24 giờ và đoàn "chạy" tới 44:44
        pts = []
        for j in order:
            dep, arr = cells.get((j, '発'), '‥'), cells.get((j, '着'), '‥')
            if good(dep) or good(arr): pts.append([j, sec(arr) if good(arr) else None, sec(dep) if good(dep) else None])
        rep = lambda e: e[2] if e[2] is not None else e[1]
        for q in range(1, len(pts) - 1):
            x0, x1, x2 = rep(pts[q - 1]), rep(pts[q]), rep(pts[q + 1])
            if x1 - x0 > 5400 and x1 - x2 > 5400:
                dlt = (x0 + x2) // 2 - x1
                for k in (1, 2):
                    if pts[q][k] is not None: pts[q][k] += dlt
        fixed = {p[0]: p for p in pts}
        for j in order:
            dep, arr = cells.get((j, '発'), '‥'), cells.get((j, '着'), '‥')
            if not good(dep) and not good(arr):
                if dep == 'ㇾ': raw.append((j, None, None, True))
                continue
            ta = fixed[j][1]; td = fixed[j][2]
            t = td if td is not None else ta
            while t < prev - 600: t += 86400
            if td is not None and td < t: td = t
            if ta is None and raw and td is not None: ta = td - 60
            prev = t; raw.append((j, ta, td, False))
        if len(raw) < 2: continue
        m = re.match(r'(\S+)\s+(\d+:\d+)', cells.get(('終着駅 時刻', ''), '‥'))
        if m and raw[-1][0] == '博多':      # đi tiếp tới ga cuối ngoài Hakata (Kokura)
            a = raw[-1]; raw[-1] = (a[0], a[1], (a[1] or a[2]) + 60, False); raw.append((m.group(1), sec(m.group(2)), None, False))
        else: a = raw[-1]; raw[-1] = (a[0], a[1] if a[1] is not None else a[2], None, False)
        raw[0] = (raw[0][0], None, raw[0][2] if raw[0][2] is not None else raw[0][1], False)
        add('tsk', 'Tsubame', no, raw, equip, 'P')
read_kyushu_tsubame()
# mini-Shinkansen: Tsubasa (Yamagata) và Komachi (Akita). Trang JR East chỉ có giờ ở phần Shinkansen thật (và giờ đầu/cuối của Tsubasa chạy một mình chiều lên);
# phần đường sắt thường được ước tính [I] theo tốc độ trung bình; phần Shinkansen chiều lên của tàu ghép lấy giờ của tàu Yamabiko cùng số (nếu có) hoặc ước tính.
MINI_SET = {'yam': {j for j, *_ in YAM_MINI}, 'aki': {j for j, *_ in AKI_MINI}}
MINI_V = {'yam': (96.0, 70, 90), 'aki': (93.0, 90, 70)}     # tốc độ chạy trung bình (km/h), phụ trội tăng/giảm tốc mỗi chặng (s), thời gian dừng ga (s) [I]
CJ = {'yam': '福島', 'aki': '盛岡'}


def km_of(line, jp): return LINES[line]['stations'][IDX[line][jp]]['km']


def main_leg(line, a, b):
    k0, k1 = km_of(line, a), km_of(line, b); d = abs(k1 - k0); slow = max(0.0, min(30.3, max(k0, k1)) - min(30.3, min(k0, k1)))      # đoạn Tokyo–Omiya chạy chậm
    return int(slow / 90 * 3600 + (d - slow) / 205 * 3600 + 130)


SLOW = {'yam': (255.1, 295.2, 72.0), 'aki': (496.5, 540.0, 78.0)}                      # đèo Itaya / Sengan-toge: dốc 37‰ và cong gắt nên chạy chậm hơn [I]
def mini_leg(line, a, b):
    v, acc, _ = MINI_V[line]; k0, k1 = sorted((km_of(line, a), km_of(line, b))); z0, z1, vs = SLOW[line]
    inz = max(0.0, min(k1, z1) - max(k0, z0)); return int(inz / vs * 3600 + (k1 - k0 - inz) / v * 3600 + acc)


def read_east_mini():
    tr = list(csv.DictReader(open(os.path.join(D, 'trains-weekday-2610.csv'), encoding='utf-8')))
    st = {}
    for r in csv.DictReader(open(os.path.join(D, 'stops-weekday-2610.csv'), encoding='utf-8')): st.setdefault(r['train_id'], []).append(r)
    for t in tr:
        rows = sorted(st[t['train_id']], key=lambda r: int(r['seq']))
        line = next((ln for ln in ('yam', 'aki') if any(r['station'] in MINI_SET[ln] for r in rows)), None)
        if not line: continue
        parts = t['name'].split('+'); mini_part = next((p for p in parts if p.startswith('つばさ' if line == 'yam' else 'こまち')), None) or parts[0]
        m = re.match(r'(.+?)\s*(\d+)号', mini_part)
        if not m or m.group(1) not in TYPE: continue
        typ, no = TYPE[m.group(1)], m.group(2)
        coupled = any(p.startswith(('やまびこ', 'はやぶさ', 'はやて')) for p in parts)
        down = rows[0]['station'] not in MINI_SET[line]
        T_ = lambda r, k: sec(r[k]) if r[k] else None
        main = [(r['station'], T_(r, 'arr'), T_(r, 'dep')) for r in rows if r['station'] in IDX[line] and r['station'] not in MINI_SET[line]]
        mini = [(r['station'], T_(r, 'arr'), T_(r, 'dep')) for r in rows if r['station'] in MINI_SET[line]]
        yield dict(line=line, typ=typ, no=no, coupled=coupled, down=down, main=main, mini=mini, cj=CJ[line])


def build_mini(e):
    line, cj = e['line'], e['cj']; dwell = MINI_V[line][2]
    main = [list(x) for x in e['main']]; mini = e['mini']
    if e['down']:
        main = [x for x in main if km_of(line, x[0]) <= km_of(line, cj)]
        if not main or main[-1][0] != cj: return None
        C = main[-1]
        if C[1] is None: return None
        if C[2] is None: C[2] = C[1] + 120
        t = C[2]; prev = cj; raw = [(j, a, d, False) for j, a, d in main[:-1]] + [(cj, C[1], C[2], False)]
        for k, (j, _, _) in enumerate(mini):
            t += mini_leg(line, prev, j); a = t; t += dwell; raw.append((j, a, None if k == len(mini) - 1 else t, False)); prev = j
        return raw
    # chiều lên: mini -> cj -> Tokyo
    cm = [x for x in main if x[0] == cj]
    if not cm: return None
    C = cm[0]
    have = all(a is not None or d is not None for j, a, d in mini)
    seqm = [j for j, _, _ in mini]
    if have:
        raw = []
        for k, (j, a, d) in enumerate(mini):
            if d is None: d = a + dwell
            raw.append((j, None if k == 0 else a, d if k < len(mini) - 1 else None, False))
        t_last = mini[-1][1] if mini[-1][1] is not None else mini[-1][2]
        C_arr = t_last + mini_leg(line, seqm[-1], cj)
        if raw[-1][2] is None: raw[-1] = (raw[-1][0], raw[-1][1], t_last + dwell, False)
    else:
        C_arr = C[1]
        if C_arr is None: return None
        total = sum(mini_leg(line, a, b) for a, b in zip(seqm, seqm[1:] + [cj])) + dwell * (len(seqm) - 1)
        t = C_arr - total; raw = []
        for k, j in enumerate(seqm):
            if k: t += mini_leg(line, seqm[k - 1], j)
            a = t
            if k < len(seqm) - 1: t += dwell
            raw.append((j, None if k == 0 else a, t if k < len(seqm) - 1 else None, False))
        raw[0] = (seqm[0], None, raw[0][2] if raw[0][2] is not None else C_arr - total, False)
        if raw[-1][2] is None: raw[-1] = (raw[-1][0], raw[-1][1], raw[-1][1] + dwell, False)
    # sau cj (Shinkansen thật): giờ trong dữ liệu nếu đủ; không thì tàu Yamabiko cùng số; không thì ước tính
    after = sorted([x for x in main if km_of(line, x[0]) < km_of(line, cj)], key=lambda x: -km_of(line, x[0]))
    dep_C = C[2] if C[2] is not None and C[2] > C_arr else C_arr + 420
    out = []
    if after and all(a is not None or d is not None for j, a, d in after):
        out = [(j, a, d) for j, a, d in after]; shift = dep_C - (C[2] if C[2] is not None else dep_C)
    else:
        ref = trains['toh'].get(('Yamabiko', e['no'], 'up')) if line == 'yam' else None
        if ref:
            idx_j = {v: k for k, v in IDX['toh'].items()}; rr = {idx_j[x[0]]: x for x in ref['s']}
            if cj in rr and rr[cj][2] is not None and all(j in rr for j, a, d in after):
                shift = dep_C - rr[cj][2]; out = [(j, rr[j][1] + shift if rr[j][1] is not None else None, rr[j][2] + shift if rr[j][2] is not None else None) for j, a, d in after]
        if not out:
            t = dep_C; prev = cj
            for j, a, d in after:
                t += main_leg(line, prev, j); a_ = t; t += 60; out.append((j, a_, t)); prev = j
    raw.append((cj, C_arr, dep_C, False))
    for k, (j, a, d) in enumerate(out):
        raw.append((j, a, d if k < len(out) - 1 else None, False))
    return raw


for e in read_east_mini():
    raw = build_mini(e)
    if not raw: continue
    line, cj = e['line'], e['cj']
    seq = make_seq(line, raw)
    if not seq: continue
    d_ = 'down' if seq[-1][0] > seq[0][0] else 'up'
    solo = {'yam': 'E8', 'aki': 'E6'}[line]; ci = IDX[line][cj]
    comb = (solo + '+E5') if d_ == 'down' else ('E5+' + solo)         # mini ở phía bắc đoàn: đầu đoàn khi rời Tokyo, đuôi đoàn khi về Tokyo [theo người dùng]
    rec = dict(t=e['typ'], n=e['no'], d=d_, v=(comb if d_ == 'down' else solo) if e['coupled'] else solo, s=seq, src='E', mir=0)
    if e['coupled']: rec['cp'] = [ci, solo if d_ == 'down' else comb]        # [chỉ số ga ghép/tách, loại tàu sau khi ghép/tách]
    trains[line][(e['typ'], e['no'], d_)] = rec
# Tàu kiểm tra (923 Doctor Yellow trên Tokaido/Sanyo, E926 East i trên tuyến JR East): không có bảng giờ công bố nên giờ là ước tính [I]; chạy đêm, chỉ dừng ở vài ga.
def synth_run(line, names, t0, vavg, dwell=180):
    raw = []; t = t0; prev = None
    for k, j in enumerate(names):
        if prev is not None: t += int(abs(km_of(line, j) - km_of(line, prev)) / vavg * 3600 + 140)
        a = t
        if k < len(names) - 1 and k > 0: t += dwell
        raw.append((j, None if k == 0 else a, t if k < len(names) - 1 else None, False)); prev = j
    return raw
# 16/12/2026: tàu kiểm tra thành "tuyến" riêng trong ô chọn tuyến (Doctor Yellow: Tokaido–Sanyo–Kyushu; East i: Tohoku–Hokkaido, Akita, Yamagata, Joetsu, Hokuriku; Nishi-Kyushu không có), chạy CẢ HAI chiều.
# Mỗi (tuyến, chiều) một bản ghi dừng ở MỌI ga hành khách (bỏ tín hiệu trường, mã bố cục '0-…') để thanh trượt ga đi / ga đến chọn trên các ga hành khách; giờ chỉ là ước tính [I] (giờ thật dựng lúc chạy: retimeInspect).
INSPECT = [('tsk', 'T4', 'Doctor Yellow', 9001), ('toh', 'E926', 'East i', 9101), ('jts', 'E926', 'East i', 9103), ('hok', 'E926', 'East i', 9105), ('aki', 'E926', 'East i', 9107), ('yam', 'E926', 'East i', 9109)]
for line, veh, typ, no0 in INSPECT:
    names = [x['jp'] for x in LINES[line]['stations'] if not str(x.get('lay', '')).startswith('0-')]
    if line in ('yam', 'aki'):      # hai tuyến mini: chỉ lấy các ga mà tàu khách của tuyến đó đỗ (Tsubasa / Komachi, kể cả đoạn chung Tohoku), không lấy ga tàu khách chạy suốt
        stopset = {e[0] for t in trains[line].values() if t.get('v') not in ('T4', 'E926') for e in t['s'] if not e[3]}
        names = [x['jp'] for i, x in enumerate(LINES[line]['stations']) if i in stopset and not str(x.get('lay', '')).startswith('0-')]
    vv = 215 if veh == 'T4' else 190
    for k, (nm, t0) in enumerate([(names, 20 * 60), (names[::-1], 23 * 3600 + 35 * 60)]):
        seq = make_seq(line, synth_run(line, nm, t0, vv, dwell=0))
        if seq: d_ = 'down' if seq[-1][0] > seq[0][0] else 'up'; trains[line][(typ, str(no0 + k), d_)] = dict(t=typ, n=str(no0 + k), d=d_, v=veh, s=seq, src='I', mir=0)
# chiều lên cho các chuyến Sanyo-Kyushu nội tuyến chỉ có chiều xuống: tạo bản đối xứng, đánh dấu mir=1
# bỏ chuyến trùng chỗ (chuyến ◆ chỉ chạy một số ngày được xếp cùng giờ với chuyến định kỳ): cùng ga đầu và giờ khởi hành ±60 s, hoặc cùng ga cuối và giờ đến ±60 s -> giữ chuyến có số hiệu nhỏ hơn
def _no(t): return int(t['n']) if t['n'].isdigit() else 10**6
for line in trains:
    keep = {}
    for t in sorted(trains[line].values(), key=_no):
        f, l = t['s'][0], t['s'][-1]; tf = f[2] if f[2] is not None else f[1]; tl = l[1] if l[1] is not None else l[2]
        if tf is None or tl is None: keep[('x', id(t))] = t; continue
        tf //= 60; tl //= 60
        k1, k2 = (t['d'], f[0], tf), (t['d'], l[0], tl)
        if any((t['d'], f[0], tf + e) in keep for e in (-1, 0, 1)) or any((t['d'], l[0], tl + e, 'L') in keep for e in (-1, 0, 1)): continue
        keep[k1] = t; keep[(t['d'], l[0], tl, 'L')] = t
    trains[line] = {(t['t'], t['n'], t['d']): t for t in {id(v): v for v in keep.values()}.values()}
out = {}
for line in trains:
    lst = sorted(trains[line].values(), key=lambda x: (x['s'][0][2] if x['s'][0][2] is not None else x['s'][0][1], x['n']))
    # chiều lên đối xứng cho tuyến tsk phần Sanyo–Kyushu nếu chưa có chuyến chiều lên thật nào bắt đầu ở phía tây
    if line == 'tsk':
        real_up = [t for t in lst if t['d'] == 'up']
        for t in [t for t in lst if t['d'] == 'down' and t['s'][0][0] >= 16 and t['s'][0][0] != 0]:
            s = t['s']; t0 = s[0][2] if s[0][2] is not None else s[0][1]; tEnd = s[-1][1] if s[-1][1] is not None else s[-1][2]
            if t0 is None or tEnd is None: continue
            up = []
            for e in reversed(s):
                i, a, d, p = e
                up.append([i, (t0 + (tEnd - d)) if d is not None else None, (t0 + (tEnd - a)) if a is not None else None, p])
            up[0][1] = None; up[-1][2] = None
            lst.append(dict(t=t['t'], n=str(int(t['n']) + 1) if t['n'].isdigit() else t['n'], d='up', v=t['v'], s=up, src='M', mir=1))
        for t in [t for t in list(lst) if t['t'] == 'Tsubame' and t['d'] == 'up' and t['src'] == 'P']:      # Tsubame chiều xuống: đối xứng chuyến lên, khởi hành sau khi chuyến lên tới ga cuối 15 phút (quay đầu) [I]
            s = t['s']; tEnd = s[-1][1] if s[-1][1] is not None else s[-1][2]; t0 = s[0][2] if s[0][2] is not None else s[0][1]
            if tEnd is None or t0 is None: continue
            base = tEnd + 900
            down = [[i, (base + (tEnd - d)) if d is not None else None, (base + (tEnd - a)) if a is not None else None, p] for i, a, d, p in reversed(s)]
            down[0][1] = None; down[-1][2] = None
            lst.append(dict(t='Tsubame', n=str(int(t['n']) - 1) if t['n'].isdigit() else t['n'], d='down', v=t['v'], s=down, src='M', mir=1))
    out[line] = dict(LINES[line], trains=[dict(dict(t=x['t'], n=x['n'], d=x['d'], v=x['v'], s=x['s'], src=x['src'], mir=x['mir']), **({'cp': x['cp']} if 'cp' in x else {})) for x in lst])
# ---- kiểm tra dữ liệu trước khi ghi: lỗi gõ giờ trong nguồn (PDF/HTML) từng làm một chuyến "chạy" tới 44:44 mà không ai biết (Tsubame 334, 11/2026)
def validate_lines(out):
    errs = []
    for ln, d in out.items():
        seen = set()
        for t in d['trains']:
            lab = ln + ' ' + t['t'] + ' ' + str(t['n']) + ' ' + t['d']
            if t.get('v') in ('T4', 'E926'): continue      # tàu kiểm tra: giờ dựng lại lúc chạy (retimeInspect)
            key = (t['t'], t['n'], t['d'])
            if key in seen: errs.append(lab + ': trùng chuyến')
            seen.add(key); prev = None; pe = None
            for e in t['s']:
                for k in (1, 2):
                    v = e[k]
                    if v is None: continue
                    if v > 28 * 3600: errs.append(lab + ': ga %s giờ %d vượt 28:00' % (e[0], v))
                    elif prev is not None and v < prev - 1: errs.append(lab + ': ga %s giờ %d nhỏ hơn giờ trước %d' % (e[0], v, prev))
                    elif prev is not None and v - prev > 3 * 3600: errs.append(lab + ': ga %s cách ga trước %.1f giờ (nghi lỗi gõ giờ)' % (e[0], (v - prev) / 3600))
                    prev = v
    if errs:
        print('DỮ LIỆU LỖI (%d chỗ), không ghi data-lines.js:' % len(errs))
        for x in errs[:40]: print('  ' + x)
        raise SystemExit(1)
validate_lines(out)
js = '// Sinh tự động bởi tools/build_lines.py (lịch JR East 2610 ngày thường + JR West 20/10/2026; km thực từ Wikipedia JP). Chỉ dùng cá nhân.\nwindow.LINES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'prototype', 'drive', 'data-lines.js'), 'w', encoding='utf-8').write(js)
for ln, v in out.items():
    from collections import Counter
    c = Counter((t['d'], t['src']) for t in v['trains']); print(ln, len(v['trains']), dict(c), Counter(t['v'] for t in v['trains']))
print(len(js), 'byte')
