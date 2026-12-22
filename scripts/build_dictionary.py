"""Tạo data/dict.txt — từ điển Trung–Việt gọn cho thẻ 🌐 Tra · Dịch trong app.

Nguồn (để trong data/sources/, không commit):
  - CVDICT.u8        (Phong Phan, CC BY-SA 4.0): ~122.000 mục Trung–Việt, dịch từ CC-CEDICT.
  - hsk3_words.json  : cấp HSK 3.0 (1–6, 7–9) của 11.000 từ, dùng làm dấu hiệu "từ thông dụng" để xếp hạng.

Mỗi dòng của dict.txt:  giản thể \t pinyin có dấu \t cấp HSK (0 = ngoài HSK, 7 = cấp 7–9) \t lượng từ \t nghĩa 1/nghĩa 2/…
Lọc: bỏ nghĩa chỉ là "biến thể của…/xem…", bỏ mục dài hơn 6 chữ (trừ từ HSK), gộp mục trùng chữ + cách đọc.
dict.txt chứa nghĩa chuyển thể từ CVDICT nên phân phối theo CC BY-SA 4.0 (xem data/SOURCES.md).

Chạy:  python -I scripts/build_dictionary.py data/sources/CVDICT.u8 data/sources/hsk3_words.json data/dict.txt
"""
import json
import re
import sys

TONES = {'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü',
         'A': 'ĀÁǍÀA', 'E': 'ĒÉĚÈE', 'O': 'ŌÓǑÒO'}


def syllable(s):
    """jiao4 → jiào ; lu:4 → lǜ ; r5 → r ; chữ không phải pinyin giữ nguyên."""
    m = re.fullmatch(r'([A-Za-zü:]+)([1-5])', s)
    if not m:
        return s
    body, tone = m.group(1).replace('u:', 'ü').replace('U:', 'Ü'), int(m.group(2))
    low = body.lower()
    if 'a' in low:
        i = low.index('a')
    elif 'e' in low:
        i = low.index('e')
    elif 'ou' in low:
        i = low.index('o')
    else:
        idx = [k for k, c in enumerate(low) if c in 'aeiouü']
        if not idx:
            return body
        i = idx[-1]
    ch = body[i]
    return body[:i] + TONES.get(ch, TONES.get(ch.lower(), ch * 5))[tone - 1] + body[i + 1:]


def pinyin(numbered):
    out = ''
    for s in numbered.split():
        t = syllable(s)
        if out and re.match(r'[aeoāáǎàēéěèōóǒò]', t) and out[-1].isalpha():
            out += "'"  # xi3 ai4 → xǐ'ài
        out += t
    return out


def inline(text):
    """傳統|传统[chuan2 tong3] → 传统 (chuántǒng)"""
    text = re.sub(r'(\S+?)\|(\S+?)\[([^\]]+)\]', lambda m: f'{m.group(2)} ({pinyin(m.group(3))})', text)
    text = re.sub(r'([\u4e00-\u9fff]+)\[([^\]]+)\]', lambda m: f'{m.group(1)} ({pinyin(m.group(2))})', text)
    return re.sub(r'(\S+?)\|(\S+)', r'\2', text)


SKIP = re.compile(r'^\(?\s*(biến thể|dạng cũ|dạng khác|chữ cổ|xem thêm|xem )', re.I)
CL = re.compile(r'^(lượng từ|LT)\s*:\s*(.+)$', re.I)


def main(cvdict, hsk, out):
    level = {}
    for w in json.load(open(hsk, encoding='utf-8')):
        lv = 7 if w['level'] == '7-9' else int(w['level'])
        for h in {w['hanzi'], w.get('hanzi_official') or w['hanzi']}:
            level[h] = min(lv, level.get(h, 9))
    entries, order = {}, []
    for line in open(cvdict, encoding='utf-8'):
        if line.startswith('#'):
            continue
        m = re.match(r'(\S+) (\S+) \[([^\]]*)\] /(.*)/\s*$', line)
        if not m:
            continue
        simp, num, gloss = m.group(2), m.group(3), m.group(4)
        if not re.search(r'[\u4e00-\u9fff]', simp) or (len(simp) > 6 and simp not in level):
            continue
        senses, cl = [], ''
        for s in gloss.split('/'):
            s = s.strip()
            if not s or SKIP.match(s):
                continue
            c = CL.match(s)
            if c:
                cl = '、'.join(dict.fromkeys(re.findall(r'(?:\S\|)?([\u4e00-\u9fff])\[', c.group(2)) or re.findall(r'[\u4e00-\u9fff]', c.group(2))[-1:]))
                continue
            senses.append(inline(s).replace('\t', ' '))
        if not senses:
            continue
        key = (simp, pinyin(num))
        if key in entries:
            e = entries[key]
            e[1] = e[1] or cl
            e[2] += [s for s in senses if s not in e[2]]
        else:
            entries[key] = [level.get(simp, 0), cl, senses]
            order.append(key)
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        for key in order:
            lv, cl, senses = entries[key]
            f.write(f'{key[0]}\t{key[1]}\t{lv}\t{cl}\t{"/".join(senses)}\n')
    print(len(order), 'entries')


if __name__ == '__main__':
    main(*sys.argv[1:4])
