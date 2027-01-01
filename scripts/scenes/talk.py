"""영상이 끝난 뒤의 통화 상황 넣기 — talk.txt(영상 id | 상황 이름 | 어떤 자리인지 | 상대의 첫마디)를 public/scenes/<id>.json의 c로.

  python3 -I scripts/scenes/talk.py     build.py로 영상 자료를 다시 만들었으면 이것도 다시 돌린다.
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
for row in open(ROOT + "/scripts/scenes/talk.txt").read().splitlines():
    if not row.strip() or row.startswith("#"):
        continue
    id, title, scene, first = [part.strip() for part in row.split(" | ")]
    path = f"{ROOT}/public/scenes/{id}.json"
    data = json.load(open(path))
    data["c"] = {"title": title, "scene": scene, "open": first}
    json.dump(data, open(path, "w"), ensure_ascii=False, separators=(",", ":"))
