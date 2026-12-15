from __future__ import annotations
import argparse, ast, csv, json, re, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HSK_URL = "https://raw.githubusercontent.com/itsyujay/hsk3-vocabulary/main/dist/hsk3_words.json"
CVDICT_URL = "https://raw.githubusercontent.com/ph0ngp/CVDICT/main/CVDICT.u8"
TAGS = {
    "media":"Truyền thông", "business":"Kinh doanh", "work":"Công việc", "school":"Học tập",
    "travel":"Du lịch", "sports":"Thể thao", "shopping":"Mua sắm", "food":"Ẩm thực",
    "family":"Gia đình", "daily":"Đời sống", "place":"Địa điểm", "society":"Xã hội",
    "health":"Sức khỏe", "nature":"Thiên nhiên", "weather":"Thời tiết", "culture":"Văn hóa",
    "tech":"Công nghệ", "science":"Khoa học", "emotion":"Cảm xúc", "number":"Số lượng",
    "time":"Thời gian", "grammar":"Ngữ pháp"
}
PRIORITY = list(TAGS)
# Hand-checked meanings that the dictionary gets wrong. Add more here when you spot errors.
OVERRIDES = {k:v for k,v in json.loads((ROOT/"data"/"meaning-overrides.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}

def download(url: str, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent":"HanHoc-vocabulary-builder/1.0"})
    with urllib.request.urlopen(req, timeout=60) as response:
        target.write_bytes(response.read())

def pinyin_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower().replace("u:", "v"))

# Sense quality filters: CVDICT lists surnames / abbreviations / variants that are
# useless (and misleading) as the main meaning of an HSK word, e.g. 水 "họ [Shui3]".
BAD_SENSE = re.compile(r"^(họ\b|họ \[|viết tắt|dạng (cổ|biến thể|phồn thể)|biến thể|xem \S|tên (người|riêng|của)|cũng viết là|phiên âm|CL:)", re.I)

NOISY = re.compile(r"\((phương ngữ|từ mượn|thông tục|tiếng lóng|cổ|văn|văn học|Đài Loan|Quảng Đông|Hồng Kông|xúc phạm|lỗi thời|internet|cũ|hiếm)\)|modem|^nghĩa bóng|^\(viết tắt\)", re.I)

def clean_senses(gloss: str, strict: bool = True):
    out=[]
    for part in gloss.split("/"):
        part=re.sub(r"\s*\(LT:[^)]*\)", "", part).strip()
        part=re.sub(r"\s*\S+\|\S+\[[^]]+\]", "", part).strip()   # drop "書經|书经[Shu1 jing1]" refs
        part=re.sub(r"\s*\S\[[a-zA-Z:]+\d\]", "", part).strip()          # drop "匹[pi3]"-style refs
        part=re.sub(r"^(Lượng từ|lượng từ)\s*:?\s*$", "", part).strip()
        if strict and NOISY.search(part):
            continue
        if not part or part.startswith("LT:") or (strict and BAD_SENSE.search(part)):
            continue
        if part not in out:
            out.append(part)
    return out

def cvdict_index(text: str):
    """Return {(hanzi, pinyin_key): gloss} preferring common-noun (lowercase pinyin) entries."""
    row = re.compile(r"^(\S+)\s+(\S+)\s+\[([^]]+)\]\s+/(.*)/$")
    common, proper, by_word = {}, {}, {}
    for line in text.splitlines():
        m = row.match(line.strip())
        if not m:
            continue
        _, simplified, pronunciation, gloss = m.groups()
        senses = clean_senses(gloss) or clean_senses(gloss, strict=False)
        if not senses:
            continue
        key=(simplified, pinyin_key(pronunciation))
        target = proper if pronunciation[:1].isupper() else common
        target.setdefault(key, []).extend(x for x in senses if x not in target.get(key, []))
        if target is common:
            by_word.setdefault(simplified, []).append(senses)
    exact = {}
    for key in set(common) | set(proper):
        senses = common.get(key) or proper.get(key)
        senses = [x for x in senses if not BAD_SENSE.search(x)] or senses
        exact[key] = " · ".join(senses[:4])
    pick = lambda v: [x for x in v[0] if not BAD_SENSE.search(x)] or v[0]
    return exact, {k: [" · ".join(pick(v)[:4])] for k, v in by_word.items()}

def load_custom_words(app_js: str):
    m = re.search(r"const raw=(\[.*?\]);const words=", app_js, re.S)
    if not m:
        return []
    return ast.literal_eval(m.group(1))

def choose_topic(tags, custom_topic=None):
    if custom_topic:
        return custom_topic
    for tag in PRIORITY:
        if tag in (tags or []):
            return TAGS[tag]
    return "Đời sống"

def build(hsk_rows, cv_exact, cv_words, custom_rows):
    words=[]
    by_hanzi={}
    for row in hsk_rows:
        level=row.get("level")
        if not isinstance(level, int) or not 1 <= level <= 5:
            continue
        han=row.get("hanzi", "").strip()
        pin=row.get("pinyin", "").strip()
        vi=cv_exact.get((han,pinyin_key(row.get("pinyin_numbered", ""))))
        if not vi:
            senses=cv_words.get(han, [])
            vi=senses[0] if senses else ""
        if vi and re.match(r"(biến thể|viết tắt|xem )", vi):   # 一点儿 → use 一点; 体检 → keep but try base form
            base=cv_words.get(han[:-1] if han.endswith("儿") else "", [])
            if base: vi=base[0]
        vi=OVERRIDES.get(f"{han}|{pin}", OVERRIDES.get(han, vi))
        if not vi:
            continue
        obj={
            "han":han, "pin":pin, "vi":vi,
            "topic":choose_topic(row.get("topic_tags", [])),
            "hsk":level, "example":row.get("example_zh") or "",
            "example_pinyin":row.get("example_pinyin") or "",
            "example_vi":"", "source":"HSK 3.0 2025 + CVDICT 1.0.1",
            "sourceId":row.get("id", ""), "note":"Nghĩa tham khảo CVDICT; cần xem ngữ cảnh khi gặp đa nghĩa."
        }
        words.append(obj)
        by_hanzi.setdefault(han, obj)
    examples = {
        "打羽毛球": ("周末我常常和朋友打羽毛球。", "Zhōumò wǒ chángcháng hé péngyou dǎ yǔmáoqiú.", "Cuối tuần tôi thường chơi cầu lông với bạn."),
        "创意": ("这个广告有一个很好的创意。", "Zhège guǎnggào yǒu yí ge hěn hǎo de chuàngyì.", "Quảng cáo này có một ý tưởng rất hay."),
        "受众": ("这个节目有很多年轻受众。", "Zhège jiémù yǒu hěn duō niánqīng shòuzhòng.", "Chương trình này có nhiều khán giả trẻ."),
    }
    for word in words:
        if not word["example"] and word["han"] in examples:
            word["example"], word["example_pinyin"], word["example_vi"] = examples[word["han"]]
    for custom in custom_rows:
        han,pin,vi,topic,hsk=custom
        if han in by_hanzi:
            if topic and topic not in by_hanzi[han]["topic"]:
                by_hanzi[han]["topic"] = topic
            continue
        words.append({"han":han,"pin":pin,"vi":vi,"topic":topic or "Đời sống","hsk":int(hsk),
                      "example":"","example_pinyin":"","example_vi":"","source":"Hán Học - từ chủ đề cá nhân",
                      "sourceId":"hanhoc-custom","note":"Từ chủ đề cá nhân; xem lại theo ngữ cảnh thực tế."})
        by_hanzi[han]=words[-1]
    for word in words:
        if not word["example"] and word["han"] in examples:
            word["example"], word["example_pinyin"], word["example_vi"] = examples[word["han"]]
    words.sort(key=lambda w:(w["hsk"], w.get("sourceId", ""), w["han"]))
    unique=[]
    seen=set()
    for item in words:
        key=(item["han"], item["pin"], item["hsk"])
        if key in seen:
            continue
        seen.add(key)
        unique.append(item)
    return unique

def main():
    ap=argparse.ArgumentParser(description="Build the Hán Học HSK 1–5 vocabulary pack.")
    ap.add_argument("--hsk-json", type=Path)
    ap.add_argument("--cvdict", type=Path)
    ap.add_argument("--app-js", type=Path, default=ROOT/"app"/"app.js")
    ap.add_argument("--out-json", type=Path, default=ROOT/"data"/"hsk1-5-vocabulary.json")
    ap.add_argument("--out-csv", type=Path, default=ROOT/"data"/"hsk1-5-google-sheet-import.csv")
    args=ap.parse_args()
    hsk_path=args.hsk_json or ROOT/"data"/"sources"/"hsk3_words.json"
    cv_path=args.cvdict or ROOT/"data"/"sources"/"CVDICT.u8"
    if not hsk_path.exists(): download(HSK_URL,hsk_path)
    if not cv_path.exists(): download(CVDICT_URL,cv_path)
    hsk_rows=json.loads(hsk_path.read_text(encoding="utf-8"))
    exact,by_word=cvdict_index(cv_path.read_text(encoding="utf-8"))
    custom=load_custom_words(args.app_js.read_text(encoding="utf-8-sig"))
    words=build(hsk_rows,exact,by_word,custom)
    if len(words)<3000 or len({w["han"] for w in words})<3000:
        raise SystemExit(f"Expected >=3000 unique words; got {len(words)} rows / {len({w['han'] for w in words})} unique.")
    args.out_json.parent.mkdir(parents=True,exist_ok=True)
    args.out_json.write_text(json.dumps(words,ensure_ascii=False,separators=(",",":")),encoding="utf-8")
    args.out_csv.parent.mkdir(parents=True,exist_ok=True)
    with args.out_csv.open("w",encoding="utf-8-sig",newline="") as f:
        writer=csv.writer(f)
        writer.writerow(["Hán tự","Pinyin","Nghĩa tiếng Việt","Chủ đề","HSK","Câu ví dụ","Pinyin câu ví dụ","Nghĩa câu ví dụ","Ghi chú"])
        for w in words:
            writer.writerow([w["han"],w["pin"],w["vi"],w["topic"],w["hsk"],w["example"],w["example_pinyin"],w["example_vi"],w["note"]])
    from collections import Counter
    print(json.dumps({"total":len(words),"unique_hanzi":len({w['han'] for w in words}),"per_hsk":dict(Counter(str(w['hsk']) for w in words)),"json_bytes":args.out_json.stat().st_size,"csv_bytes":args.out_csv.stat().st_size},ensure_ascii=False))

if __name__=="__main__": main()