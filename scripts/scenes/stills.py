"""영상 학습 그림 — 영상마다 한 장(public/scenes/s/<id>.webp). ffmpeg와 opencv-python-headless<5 필요.

  python3 -I scripts/scenes/stills.py <프레임을 둘 폴더> [em-]

둘째 값을 주면 id가 그것으로 시작하는 영상만, 없으면 전부 다시 만든다.

말이 긴 줄의 가운데에서 프레임을 받아 얼굴이 많고 또렷한 것을 고르고, 박힌 자막이 든 아래 1/4은 자른다.
그림·도표가 잡히는 영상은 PICK에 쓸 프레임 번호를 적는다.
"""
import json, os, subprocess, sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor

import cv2

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = ROOT + "/public/scenes/s"
TMP = sys.argv[1]
ONLY = sys.argv[2] if len(sys.argv) > 2 else ""
PICK = {"em-171": 1, "em-260": 1, "1-52-1": 3, "1-52-3": 5, "1-12-1": 1, "1-12-3": 3, "1-33-1": 2, "1-33-2": 0, "1-09-1": 3, "1-14-1": 5, "1-21-1": 5, "1-23-1": 1}
FACES = [cv2.CascadeClassifier(cv2.data.haarcascades + name) for name in ("haarcascade_frontalface_alt2.xml", "haarcascade_profileface.xml")]


def frame(job):
    url, at, path = job
    for _ in range(3):
        if os.path.exists(path):
            return
        try:
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(at), "-i", url, "-frames:v", "1", "-vf", "scale=854:480", "-q:v", "3", path], timeout=40, capture_output=True)
        except subprocess.TimeoutExpired:
            pass  # 서버가 잠깐 느리면 다시


def score(image):
    gray = cv2.cvtColor(image[:360], cv2.COLOR_BGR2GRAY)
    faces = max(len(f.detectMultiScale(gray, 1.1, 6, minSize=(44, 44))) for f in FACES)
    return min(faces, 2) * 3 + min(cv2.Laplacian(gray, cv2.CV_64F).var(), 400) / 400


def save(name, image, size, quality):
    cv2.imwrite(f"{OUT}/{name}.webp", cv2.resize(image[:360], size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, quality])


os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)
for old in os.listdir(OUT):
    if old.startswith(ONLY):
        os.remove(f"{OUT}/{old}")
jobs = defaultdict(list)
for clip in json.load(open(ROOT + "/src/lib/scenes/clips.json")):
    if not clip["id"].startswith(ONLY):
        continue
    data = json.load(open(f"{ROOT}/public/scenes/{clip['id']}.json"))
    by = defaultdict(list)
    for line in data["lines"]:
        # Caty는 관용 표현 영상에서 설명하는 진행자 — 대화하는 두 사람을 그림으로 쓴다.
        if "s" in line and line["w"] != "Caty":
            by[line["w"]].append(line)
    for who, _ in Counter({w: len(v) for w, v in by.items()}).most_common(3):
        for line in sorted(by[who], key=lambda l: l["s"] - l["e"])[:3]:
            at = round((line["s"] + line["e"]) / 2, 2)
            jobs[clip["id"]].append((data["video"], at, f"{TMP}/{clip['id']}_{at}.jpg"))
with ThreadPoolExecutor(12) as pool:
    list(pool.map(frame, [job for row in jobs.values() for job in row]))

for id, row in jobs.items():
    images = [image for image in (cv2.imread(path) for _, _, path in row) if image is not None]
    if id in PICK:
        images = [images[PICK[id]]]
    save(id, max(images, key=score), (680, 287), 52)
