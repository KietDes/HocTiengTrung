"""Dựng gói từ vựng HSK 1–5 cho app: python scripts/build_vocabulary.py

Nguồn (tự tải vào data/sources/, đã gitignore):
  - hsk3_words.json  (Yujay, CC BY 4.0): danh sách từ, cấp, pinyin, từ loại, nghĩa tiếng Anh ngắn, câu ví dụ.
  - CC-CEDICT        (MDBG, CC BY-SA 4.0): nghĩa tiếng Anh theo từng mục, dùng để căn nghĩa.
  - CVDICT           (Phong Phan, CC BY-SA 4.0): bản dịch tiếng Việt của CC-CEDICT, cùng thứ tự nghĩa.

Cách chọn nghĩa: HSK cho biết nghĩa NÀO được học ở cấp này (tiếng Anh). Ta tìm các nghĩa CEDICT khớp
với nghĩa đó, rồi lấy nghĩa tiếng Việt ở CÙNG vị trí trong CVDICT. Như vậy 饭 = "cơm; bữa ăn" chứ không
phải "người hâm mộ". Nghĩa kiểm tra tay trong data/meaning-overrides.json luôn thắng.
Dịch câu ví dụ kiểm tra tay: data/example-vi.json (khóa = câu ví dụ tiếng Trung).
Câu ví dụ thay thế cho câu thiếu tự nhiên: data/example-overrides.json (khóa = câu gốc, "h" = Hán tự).
"""
from __future__ import annotations
import csv, gzip, json, re, urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "sources"
URLS = {
    "hsk3_words.json": "https://raw.githubusercontent.com/itsyujay/hsk3-vocabulary/main/dist/hsk3_words.json",
    "CVDICT.u8": "https://raw.githubusercontent.com/ph0ngp/CVDICT/main/CVDICT.u8",
    "cedict.txt.gz": "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz",
}
TAGS = {  # thứ tự = ưu tiên khi một từ có nhiều nhãn (nhãn cụ thể trước nhãn chung)
    "number": "Số & lượng", "time": "Thời gian", "family": "Gia đình", "food": "Ăn uống", "weather": "Thời tiết",
    "health": "Sức khỏe", "sports": "Thể thao", "shopping": "Mua sắm", "travel": "Du lịch", "school": "Học tập",
    "media": "Truyền thông", "business": "Kinh doanh", "work": "Công việc", "tech": "Công nghệ", "emotion": "Cảm xúc",
    "place": "Nơi chốn", "nature": "Thiên nhiên", "culture": "Văn hóa", "society": "Xã hội", "science": "Khoa học",
    "daily": "Đời sống", "grammar": "Từ chức năng",
}
POS = {"名": "danh từ", "动": "động từ", "形": "tính từ", "副": "phó từ", "代": "đại từ", "量": "lượng từ", "连": "liên từ",
       "数": "số từ", "介": "giới từ", "助": "trợ từ", "叹": "thán từ", "拟声": "từ tượng thanh", "前缀": "tiền tố", "后缀": "hậu tố"}
STOP = set("to a an the of for be one sb sth something somebody in on at as and or with by (of".split())
NOISY = re.compile(r"\((phương ngữ|từ mượn|thông tục|tiếng lóng[^)]*|cổ|văn|văn học|Đài Loan|Quảng Đông|Hồng Kông|xúc phạm|lỗi thời|internet|cũ|hiếm)\)|^(họ\b|họ \[|viết tắt|dạng (cổ|biến thể|phồn thể)|biến thể|xem \S|tên (người|riêng|của)|cũng viết là|phiên âm)", re.I)
ENTRY = re.compile(r"^(\S+)\s+(\S+)\s+\[([^]]+)\]\s+/(.*)/\s*$")


def fetch(name: str) -> Path:
    p = SRC / name
    if not p.exists():
        SRC.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(URLS[name], headers={"User-Agent": "vocabulary-builder/2.0"})
        with urllib.request.urlopen(req, timeout=120) as r:
            p.write_bytes(r.read())
    return p


def pkey(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower().replace("u:", "v"))


def load_dict(text: str):
    """{simplified: [(pinyin_key, is_proper, [senses])]} in file order."""
    out = {}
    for line in text.splitlines():
        m = ENTRY.match(line.strip())
        if m:
            _, simp, py, gloss = m.groups()
            out.setdefault(simp, []).append((pkey(py), py[:1].isupper(), (m[1], py), gloss.split("/")))
    return out


def words_of(s: str):
    s = re.sub(r"\([^)]*\)", " ", s.lower())
    return {w for w in re.findall(r"[a-z']+", s) if w not in STOP and len(w) > 1}


def clean_vi(s: str) -> str:
    s = re.sub(r"\s*\(LT:[^)]*\)", "", s)
    s = re.sub(r"\s*\S+\|\S+\[[^]]+\]", "", s)
    s = re.sub(r"\s*\S\[[a-zA-Z:]+\d\]", "", s)
    s = re.sub(r"\((biến thể của|dạng kết hợp|hình thức kết hợp)[^)]*\)\s*", "", s)
    s = re.sub(r"\s*\((viết tắt của|đặc biệt là viết tắt của|Lượng từ|Ví dụ)[^)]*\)", "", s)
    s = re.sub(r"\s*Lượng từ:?\s*$", "", s)
    s = re.sub(r"\s*\([^)]{28,}\)", "", s)   # bỏ chú thích dài trong ngoặc
    return s.strip(" ;,")


def pick_senses(han, pin_num, en, ce, cv):
    """Return (main_vi, extra_vi, classifier) aligned to the HSK English sense."""
    want = [words_of(x) for x in re.split(r"[;,]", en or "") if words_of(x)]
    toneless = lambda k: re.sub(r"\d", "", k)
    target = pkey(pin_num)
    ce_by_id = {i: s for k, p, i, s in ce.get(han, [])}
    cands = []  # (rank, ce_senses or None, vi_senses)
    for k, proper, ident, vi_s in cv.get(han, []):
        rank = (0 if k == target else 1 if toneless(k) == toneless(target) else 3) + (2 if proper else 0)
        ce_s = ce_by_id.get(ident)
        cands.append((rank, ce_s if ce_s and len(ce_s) == len(vi_s) else None, vi_s))
    cands.sort(key=lambda c: c[0])
    ok = lambda v: not v.startswith(("LT:", "CL:")) and not NOISY.search(v) and clean_vi(v)
    best = None  # (score, ce_s, vi_s, picked)
    for rank, ce_s, vi_s in cands:
        if rank >= 3 and best:
            break
        picked, score = [], -rank
        if ce_s:
            scored = []
            for i, e in enumerate(ce_s):
                if e.startswith("CL:") or not ok(vi_s[i]):
                    continue
                ew = words_of(e)
                scored.append((max((len(ew & w) / max(1, len(w)) for w in want), default=0), i))
            picked = sorted(i for sc, i in scored if sc >= 0.5)[:3]
            score += 10 * sum(sc for sc, _ in scored if sc >= 0.5)
        if not picked:
            picked = [i for i, v in enumerate(vi_s) if ok(v)][:2]
        if picked and (best is None or score > best[0]):
            best = (score, ce_s, vi_s, picked)
    if not best:
        return "", "", ""
    _, ce_s, vi_s, picked = best
    main = [clean_vi(vi_s[i]) for i in picked]
    while len(main) > 1 and len(" · ".join(main)) > 48:
        main.pop()
    extra = [clean_vi(v) for i, v in enumerate(vi_s) if i not in picked and ok(v)]
    cl = ""
    for x in (ce_s or vi_s):
        m = re.match(r"(?:CL|LT):\s*(.*)", x)
        if m:
            cl = "、".join(re.findall(r"(?:\S+\|)?(\S)\[", m[1]))[:7]
            break
    return " · ".join(dict.fromkeys(main)), " · ".join(list(dict.fromkeys(extra))[:3]), cl


def main():
    hsk = json.loads(fetch("hsk3_words.json").read_text(encoding="utf-8"))
    ce = load_dict(gzip.open(fetch("cedict.txt.gz"), "rt", encoding="utf-8").read())
    cv = load_dict(fetch("CVDICT.u8").read_text(encoding="utf-8"))
    over = {k: v for k, v in json.loads((ROOT / "data" / "meaning-overrides.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
    exvi = json.loads((ROOT / "data" / "example-vi.json").read_text(encoding="utf-8")) if (ROOT / "data" / "example-vi.json").exists() else {}
    out, seen, missing, used_han = [], set(), [], set()  # nghĩa theo khóa "Hán" chỉ áp cho lần xuất hiện đầu (cấp thấp nhất)
    for r in hsk:
        lv = r.get("level")
        if not isinstance(lv, int) or not 1 <= lv <= 5:
            continue
        han, pin = r["hanzi"].strip(), r["pinyin"].strip()
        if (han, pin, lv) in seen:
            continue
        seen.add((han, pin, lv))
        m, mx, cl = pick_senses(han, r.get("pinyin_numbered", ""), r.get("en", ""), ce, cv)
        m = over.get(f"{han}#{lv}") or over.get(f"{han}|{pin}") or (over.get(han) if han not in used_han else None) or m
        used_han.add(han)
        if not m:
            missing.append(han)
            continue
        tags = r.get("topic_tags") or []
        topic = next((TAGS[t] for t in TAGS if t in tags), "Đời sống")
        pos = "、".join(POS.get(x, x) for x in (r.get("pos") or "").split("、") if x)
        out.append({
            "id": len(out) + 1, "h": han, "p": pin, "m": m, "mx": mx if mx != m else "", "en": r.get("en") or "",
            "pos": pos, "lv": lv, "t": topic, "cl": cl, "tone": r.get("tone_pattern") or "",
            "e": r.get("example_zh") or "", "ep": r.get("example_pinyin") or "",
            "ev": exvi.get(r.get("example_zh") or "", ""), "ee": r.get("example_en") or "",
        })
    # Câu ví dụ thay thế (câu gốc thiếu tự nhiên/dịch sai): khóa = câu gốc, khớp thêm Hán tự.
    exo_p = ROOT / "data" / "example-overrides.json"
    exo = json.loads(exo_p.read_text(encoding="utf-8")) if exo_p.exists() else {}
    for x in out:
        o = exo.get(x["e"])
        if isinstance(o, dict) and o.get("h") == x["h"]:
            x.update({k: o[k] for k in ("e", "ep", "ev", "ee") if o.get(k)})
    (ROOT / "data" / "vocab.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    with (ROOT / "data" / "hsk1-5-google-sheet-import.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Hán tự", "Pinyin", "Nghĩa chính", "Nghĩa khác", "Từ loại", "Chủ đề", "HSK", "Câu ví dụ", "Pinyin câu", "Nghĩa câu"])
        for x in out:
            w.writerow([x["h"], x["p"], x["m"], x["mx"], x["pos"], x["t"], x["lv"], x["e"], x["ep"], x["ev"]])
    print(json.dumps({"total": len(out), "per_level": dict(Counter(x["lv"] for x in out)),
                      "example_vi": sum(1 for x in out if x["ev"]), "missing_meaning": missing}, ensure_ascii=False))


if __name__ == "__main__":
    main()
