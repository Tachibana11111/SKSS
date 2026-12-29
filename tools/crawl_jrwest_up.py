"""Lấy lịch thật của các chuyến Sanyo–Kyushu mà crawl_jrwest.py bỏ sót.

crawl_jrwest.py chỉ quét chuyến RỜI Shin-Osaka, nên thiếu mọi chuyến chiều lên kết thúc ở Shin-Osaka (hoặc Okayama, Kokura...)
và Tsubame. Script này đọc bảng giờ ga Hakata, Hiroshima, Okayama (chiều lên), Hakata (chiều đi Kagoshima, chỉ Tsubame)
và bảng giờ cả đoạn Kagoshima-Chuo -> Tokyo chiều lên (chỉ lấy cột Tsubame), rồi tải trang từng chuyến. Cùng nguồn, cùng quy tắc: giãn cách giữa các yêu cầu, lưu đệm HTML, chỉ dùng cá nhân, không tái phân phối.

Chạy:  python -X utf8 tools/crawl_jrwest_up.py --cache <thư mục đệm> --out docs/data --date 20270119
"""
import argparse
import csv
import os
import re

import crawl_jrwest as C

# mã bảng giờ: (mã, ga, chiều, lọc (loại tàu, điểm đến))
BOARDS = [
    ("4102002001", "博多", "len", lambda ty, de: de not in ("東", "名") and not ty.startswith("つ")),      # Tsubame lên lấy từ bảng giờ cả đoạn (LINE_UP)
    ("3863002002", "広島", "len", lambda ty, de: de not in ("東", "名") and not ty.startswith("つ")),
    ("3449002002", "岡山", "len", lambda ty, de: de not in ("東", "名") and not ty.startswith("つ")),
    ("4102002002", "博多", "xuong", lambda ty, de: ty.startswith("つ")),
]


LINE_UP = "2229"      # 区間時刻表 鹿児島中央～博多～東京 上り: mỗi chuyến một cột, nút 詳細 chứa mã chuyến


def line_tsubame(s):
    """Trả về các chuyến Tsubame trên bảng giờ cả đoạn: [{train_id, ...}]."""
    rows = [re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S) for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", s, re.S)]
    names = next(c for c in rows if c and C.strip(c[0]) == "列車名")
    detail = next(c for c in rows if c and C.strip(c[0]) == "列車詳細")
    out = []
    for i, n in enumerate(names):
        if C.strip(n) == "つばめ":
            m = re.search(r'data="/train-timetable/(\d+)\?date=\d+"', detail[i])
            if m:
                out.append({"train_id": m.group(1), "type": "つ", "dest": "", "hour": "", "minute": "", "platform": "", "diamond": ""})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--date", default="20270119")
    ap.add_argument("--delay", type=float, default=1.2)
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)

    lists, todo = [], {}
    for code, station, direction, keep in BOARDS:
        rows = C.parse_station(C.get(f"{C.BASE}/station-timetable/{code}?date={a.date}", a.cache, a.delay))
        picked = [e for e in rows if keep(e["type"], e["dest"])]
        print(station, direction, len(rows), "->", len(picked), flush=True)
        for e in picked:
            e["direction"], e["board"] = direction, station
            lists.append(e)
            todo.setdefault(e["train_id"], e)
    picked = line_tsubame(C.get(f"{C.BASE}/line-timetable/{LINE_UP}?date={a.date}", a.cache, a.delay))
    print("bảng cả đoạn, Tsubame lên:", len(picked), flush=True)
    for e in picked:
        e["direction"], e["board"] = "len", "区間2229"
        lists.append(e)
        todo.setdefault(e["train_id"], e)
    print("train pages:", len(todo), flush=True)
    if len(todo) > 120:
        raise SystemExit("nhiều hơn dự kiến, dừng lại để xem")

    trains, stops = [], []
    for n, (tid, e) in enumerate(todo.items(), 1):
        s = C.get(f"{C.BASE}/train-timetable/{tid}?date={a.date}", a.cache, a.delay)
        if not s:
            print("FAILED", tid, flush=True)
            continue
        name, rows = C.parse_train(s)
        served = [r for r in rows if not r["pass"]]
        trains.append({"train_id": tid, "direction": e["direction"], "name": name,
                       "from": served[0]["station"] if served else "", "to": served[-1]["station"] if served else "",
                       "n_stops": len(served), "n_pass": len(rows) - len(served),
                       "equip": "N700" if "Ｎ７００系" in s else "800" if "８００系" in s else ""})      # ô 車両設備情報 của trang chuyến
        for i, r in enumerate(rows, 1):
            stops.append({"train_id": tid, "seq": i, **r})
        if n % 20 == 0:
            print(f"{n}/{len(todo)}", flush=True)

    for fn, rows, fields in (
        (f"jrwest-up-list-{a.date}.csv", lists, ["board", "direction", "hour", "minute", "type", "dest", "platform", "diamond", "train_id"]),
        (f"jrwest-up-trains-{a.date}.csv", trains, None),
        (f"jrwest-up-stops-{a.date}.csv", stops, None),
    ):
        with open(os.path.join(a.out, fn), "w", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=fields or list(rows[0].keys()), extrasaction="ignore")
            w.writeheader()
            w.writerows(rows)
    print("DONE", len(trains), "trains,", len(stops), "stop rows", flush=True)


if __name__ == "__main__":
    main()
