"""영상 회화 "관용 표현" 자료 만들기 — VOA English in a Minute 208편(한 편에 표현 하나).

  python3 -I scripts/scenes/minute.py

원본은 minute.txt 하나: "# 편 | 묶음 | 제목" · "video 주소" · "처음 끝 말한이 영어 | 해석" · "x 표현 | 뜻 | 언제 쓰는 말" · "v 낱말 | 뜻".
- 트는 곳은 대화와 이어지는 설명까지. 앞 인사와, 남의 사진·영상이 끼는 곳부터 끝까지는 넣지 않았다. 대화 중에 남의 사진·영상이 나오는 편은 통째로 뺐다.
- 말한이는 목소리 높이와 음색으로 맞췄다(대사에 이름이 나오면 그 이름이 먼저).
나옴: public/scenes/em-<편>.json · src/lib/scenes/clips.json의 em- 줄. 그림은 stills.py em-.
"""
import glob, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CLIPS = ROOT + "/src/lib/scenes/clips.json"
plain = lambda text: " " + " ".join(re.sub(r"[^a-z0-9' ]+", " ", text.lower()).split()) + " "

for old in glob.glob(ROOT + "/public/scenes/em-*.json"):
    os.remove(old)
index = []
for block in open(ROOT + "/scripts/scenes/minute.txt").read().strip().split("\n\n"):
    head, video, *rows = block.split("\n")
    number, group, say = head[2:].split(" | ")
    id = f"em-{number}"
    lines, words, expression = [], [], None
    for row in rows:
        if row.startswith("x "):
            expression = row[2:].split(" | ")
        elif row.startswith("v "):
            words.append(row[2:].split(" | "))
        else:
            m = re.match(r"([\d.]+) ([\d.]+) (\w+) (.+) \| (.+)$", row)
            lines.append({"w": m[3], "t": m[4], "s": float(m[1]), "e": float(m[2]), "k": m[5]})
    for word in words:
        # 낱말은 처음 나오는 줄에 한 번. 글자 그대로 안 나오는 것은 뺀다.
        line = next((l for l in lines if plain(word[0]) in plain(l["t"])), None)
        if line:
            line.setdefault("v", []).append(word)
    at = next(i for i, l in enumerate(lines) if expression[0].lower() in l["t"].lower())
    a = lines[at]["t"].lower().index(expression[0].lower())
    marks = [{"l": at, "a": a, "b": a + len(expression[0]), "ko": expression[1], "n": expression[2]}]
    data = {"id": id, "video": video[6:], "p": [[round(max(0, lines[0]["s"] - 0.35), 2), round(lines[-1]["e"] + 0.3, 2)]], "lines": lines, "x": marks}
    json.dump(data, open(f"{ROOT}/public/scenes/{id}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    index.append({"id": id, "purpose": "idiom", "group": group, "say": say})
kept = [clip for clip in json.load(open(CLIPS)) if not clip["id"].startswith("em-")]
open(CLIPS, "w").write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in kept + index) + "\n]\n")
