"""영상 회화 그림 — 장면마다 한 장, 편마다 표지 한 장(public/scenes/s/*.webp). ffmpeg와 opencv-python-headless<5 필요.

  python3 -I scripts/scenes/stills.py <프레임을 둘 폴더>

말이 긴 줄의 가운데에서 프레임을 받아 얼굴이 많고 또렷한 것을 고르고, 박힌 자막이 든 아래 1/4은 자른다.
표지가 그림·도표로 잡히는 편은 COVER에 장면 번호를 적는다.
"""
import json, os, subprocess, sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = ROOT + "/public/scenes/s"
TMP = sys.argv[1]
COVER = {"1-26": 3, "1-33": 1}
FACES = [cv2.CascadeClassifier(cv2.data.haarcascades + name) for name in ("haarcascade_frontalface_alt2.xml", "haarcascade_profileface.xml")]


def frame(job):
    url, at, path = job
    for _ in range(3):
        if os.path.exists(path):
            return
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(at), "-i", url, "-frames:v", "1", "-vf", "scale=854:480", "-q:v", "3", path], timeout=90, capture_output=True)


def score(image):
    gray = cv2.cvtColor(image[:360], cv2.COLOR_BGR2GRAY)
    faces = max(len(f.detectMultiScale(gray, 1.1, 6, minSize=(44, 44))) for f in FACES)
    return min(faces, 2) * 3 + min(cv2.Laplacian(gray, cv2.CV_64F).var(), 400) / 400


def save(name, image, size, quality):
    cv2.imwrite(f"{OUT}/{name}.webp", cv2.resize(image[:360], size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, quality])


os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
jobs = defaultdict(list)
for episode in json.load(open(ROOT + "/src/lib/scenes/episodes.json")):
    data = json.load(open(f"{ROOT}/public/scenes/{episode['id']}.json"))
    for i, scene in enumerate(data["scenes"]):
        by = defaultdict(list)
        for line in scene["lines"]:
            if "s" in line:
                by[line["w"]].append(line)
        for who, _ in Counter({w: len(v) for w, v in by.items()}).most_common(3):
            for line in sorted(by[who], key=lambda l: l["s"] - l["e"])[:2]:
                at = round((line["s"] + line["e"]) / 2, 2)
                jobs[episode["id"], i].append((data["video"], at, f"{TMP}/{episode['id']}_{i}_{at}.jpg"))
with ThreadPoolExecutor(12) as pool:
    list(pool.map(frame, [job for row in jobs.values() for job in row]))

best = {}
for (id, i), row in jobs.items():
    images = [image for image in (cv2.imread(path) for _, _, path in row) if image is not None]
    top, image = max(((score(image), image) for image in images), key=lambda pair: pair[0])
    save(f"{id}-{i + 1}", image, (260, 110), 50)
    if COVER.get(id) == i or (id not in COVER and top > best.get(id, (-1, None))[0]):
        best[id] = (top, image)
for id, (_, image) in best.items():
    save(id, image, (680, 287), 52)
