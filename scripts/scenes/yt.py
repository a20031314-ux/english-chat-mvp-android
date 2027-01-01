"""YouTube의 CC BY 대화 영상 — yt.txt를 영상 회화 자료로. 영상은 내려받지 않고 앱 안 YouTube 플레이어로 튼다.

  python3 -I scripts/scenes/yt.py     minute.py·build.py로 clips.json을 다시 만들었으면 이것도 다시 돌린다.

yt.txt: "# id | 분야 | 묶음 | 제목(그 영상에 나오는 말)" → "c 통화 상황 이름 | 자리 | 첫마디" → "@초"(자막 토막이 시작하는 때) 아래 그 토막의 줄 "말하는 사람: 영어 | 한국어 | 낱말=뜻, …".
- 표현은 글 안에 [영어=뜻=언제]. "skip 초"는 그때부터 다음 @까지 건너뜀, "end 초"는 끝.
- 시간은 YouTube 자막 토막의 시작(초)뿐이라 줄마다가 아니라 토막마다 튼다. 소수점이 있는 것은 토막 가운데를 글자 수로 어림한 것.
"""
import glob, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CLIPS = ROOT + "/src/lib/scenes/clips.json"
# 채널 이름과 영상 제목 — CC BY 표기.
FROM = json.load(open(ROOT + "/scripts/scenes/yt-sources.json"))

for old in glob.glob(ROOT + "/public/scenes/yt-*.json"):
    os.remove(old)
index = []
for block in re.split(r"\n\n(?=# )", open(ROOT + "/scripts/scenes/yt.txt").read().strip()):
    head, *rows = block.split("\n")
    id, purpose, group, say = head[2:].split(" | ")
    film = id[3:].rsplit("-", 1)[0]
    lines, marks, spans, chunk, start, talk = [], [], [], [], None, None

    def close(at):
        for line in chunk:
            line["e"] = at
        chunk.clear()

    for row in rows:
        if row.startswith("c "):
            title, scene, first = row[2:].split(" | ")
            talk = {"title": title, "scene": scene, "open": first}
        elif row.startswith("@"):
            at = float(row[1:])
            close(at)
            start = at if start is None else start
        elif row.startswith(("skip ", "end ")):
            end = float(row.split(" ")[1])
            close(end)
            spans.append([start, end])
            start = None
        else:
            who, rest = row.split(": ", 1)
            text, korean, *words = rest.split(" | ")
            plain = ""
            for part in re.split(r"(\[[^\]]+\])", text):
                if part.startswith("["):
                    phrase, meaning, when = part[1:-1].split("=")
                    marks.append({"l": len(lines), "a": len(plain), "b": len(plain) + len(phrase), "ko": meaning, "n": when})
                    plain += phrase
                else:
                    plain += part
            line = {"w": "" if who == "?" else who, "t": plain, "k": korean, "s": at}
            if words:
                line["v"] = [word.split("=") for word in words[0].split(", ")]
            lines.append(line)
            chunk.append(line)
    data = {"id": id, "yt": film, "by": FROM[film], "p": spans, "lines": lines, "x": marks, "c": talk}
    json.dump(data, open(f"{ROOT}/public/scenes/{id}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    index.append({"id": id, "purpose": purpose, "group": group, "say": say})
kept = [clip for clip in json.load(open(CLIPS)) if not clip["id"].startswith("yt-")]
open(CLIPS, "w").write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in kept + index) + "\n]\n")
print(len(index))
