import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { CAST_LIMITS } from "../roleplay/cast.ts";
import { callScene, cleanPlace, CLIPS, GROUPS, lineAt, nextClip, piecesOf, PURPOSES, readKorean, restFrom, spanOf, stillOf, together, writeKorean, type ClipData } from "./scenes.ts";

const root = new URL("../../../public", import.meta.url).pathname;
const all = new Map(CLIPS.map((clip) => [clip.id, JSON.parse(readFileSync(`${root}/scenes/${clip.id}.json`, "utf8")) as ClipData]));
const hangul = /\p{Script=Hangul}/u;

test("영상 자료 — 1분 안팎, 그림이 있고 시간·표현 자리가 맞고 모든 줄에 해석이 있음", () => {
  assert.equal(CLIPS.filter((clip) => /^\d-/.test(clip.id)).length, 245);
  assert.equal(CLIPS.filter((clip) => clip.id.startsWith("em-") && clip.purpose === "idiom").length, 208);
  const youtube = CLIPS.filter((clip) => clip.id.startsWith("yt-"));
  assert.equal(youtube.length, 25);
  assert.equal(readdirSync(`${root}/scenes/s`).length, CLIPS.length - youtube.length);
  for (const clip of CLIPS) {
    const data = all.get(clip.id)!;
    assert.ok((GROUPS[clip.purpose] as readonly string[]).includes(clip.group), clip.id);
    if (data.yt) {
      // 만든 곳과 원제목은 CC BY 표기라 빠지면 안 된다.
      assert.ok(clip.id.startsWith(`yt-${data.yt}-`) && data.by?.name && data.by.title && !data.video, clip.id);
      assert.match(stillOf(clip.id), new RegExp(`^https://i\\.ytimg\\.com/vi/${data.yt}/mq(default|[23])\\.jpg$`));
    } else {
      assert.match(data.video!, /^https:\/\/voa-video\.voanews\.eu\/.+\.mp4$/);
      assert.ok(existsSync(root + stillOf(clip.id)), clip.id);
    }
    const long = data.p.reduce((sum, [a, b]) => sum + b - a, 0);
    // 관용 표현은 원본이 1분이고 앞 인사를 뺀다.
    assert.ok(long >= (clip.purpose === "idiom" ? 20 : 24) && long < 100, `${clip.id} ${long}`);
    let last = 0;
    for (const line of data.lines) {
      assert.ok(line.k && line.k !== "-", `${clip.id} ${line.t}`);
      if (line.s === undefined) continue;
      assert.ok(line.s >= last - 0.3 && line.e! > line.s && data.p.some(([a, b]) => line.s! >= a - 0.01 && line.e! <= b + 0.01), `${clip.id} ${line.t}`);
      last = line.s;
    }
    for (const x of data.x) assert.ok(data.lines[x.l]?.s !== undefined && x.b > x.a && x.b <= data.lines[x.l]!.t.length && x.ko && hangul.test(x.n), clip.id);
  }
});

test("묶음은 열넷까지, 같은 원본은 이어지고, 제목은 그 영상에 나오는 말 그대로이고 겹치지 않음", () => {
  for (const purpose of PURPOSES) for (const group of GROUPS[purpose]) {
    const size = CLIPS.filter((clip) => clip.group === group).length;
    assert.ok(size >= 5 && size <= 14, `${group} ${size}`);
  }
  const plain = (text: string) => ` ${text.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean).join(" ")} `;
  CLIPS.forEach((clip, index) => {
    assert.ok(plain(all.get(clip.id)!.lines.map((line) => line.t).join(" ")).includes(plain(clip.say)), `${clip.id} ${clip.say}`);
    if (clip.purpose === "idiom") return;
    const cut = clip.id.lastIndexOf("-");
    const [film, part] = [clip.id.slice(0, cut), Number(clip.id.slice(cut + 1))];
    if (part > 1) assert.equal(CLIPS[index - 1]!.id, `${film}-${part - 1}`);
  });
  assert.equal(new Set(CLIPS.map((clip) => clip.say)).size, CLIPS.length);
});

test("조각은 이어 붙이면 원문 그대로", () => {
  for (const data of all.values()) data.lines.forEach((line, index) => assert.equal(piecesOf(data, index).map((piece) => piece.text).join(""), line.t));
});

test("줄을 누르면 그 줄만 — 다음 줄 소리는 안 들어감, 이어 보기는 남은 구간만", () => {
  const lines = [
    { w: "A", t: "Hi.", k: "안녕.", s: 1, e: 2 },
    { w: "B", t: "Hello.", k: "안녕.", s: 2.1, e: 3 },
    { w: "A", t: "no time", k: "소리 없음" },
    { w: "A", t: "Bye.", k: "잘 가.", s: 9, e: 10 },
  ];
  const span = (index: number) => spanOf({ lines, p: [[0, 20]] }, index)?.map((time) => Number(time.toFixed(2)));
  assert.deepEqual(span(0), [0.92, 1.98]);
  assert.deepEqual(span(1), [2.02, 3.2]);
  // 시간이 없는 줄은 앞뒤 줄 사이 — 붙어 있거나 장면이 바뀌면 틀 것이 없다.
  assert.deepEqual(span(2), [3, 8.9]);
  assert.deepEqual(spanOf({ lines, p: [[0, 3.2], [8.8, 12]] }, 2), null);
  assert.equal(spanOf({ lines: [lines[0]!, lines[2]!, lines[1]!], p: [[0, 20]] }, 1), null);
  // YouTube는 자막 토막마다 — 같은 토막의 줄은 함께 틀고 함께 밝힌다.
  const youtube = { yt: "a", p: [[3, 20]] as [number, number][], lines: [{ w: "A", t: "Hi.", k: "안녕.", s: 3, e: 9 }, { w: "B", t: "Hello.", k: "안녕.", s: 3, e: 9 }, { w: "A", t: "Bye.", k: "잘 가.", s: 9, e: 20 }] };
  assert.deepEqual([spanOf(youtube, 0), spanOf(youtube, 1)], [[3, 9.4], [3, 9.4]]);
  assert.deepEqual([together(youtube, 0, 1), together(youtube, 1, 2), together(youtube, 0, -1)], [true, false, false]);
  assert.equal(lineAt(lines, 2.5), 1);
  assert.equal(lineAt(lines, 0), -1);
  assert.deepEqual(restFrom([[0, 4], [8, 11]], 3), [[3, 4], [8, 11]]);
  assert.deepEqual(restFrom([[0, 4], [8, 11]], 4), [[8, 11]]);
  assert.deepEqual(restFrom([[0, 4], [8, 11]], 11), [[0, 4], [8, 11]]);
});

test("다음 영상은 같은 묶음 → 같은 분야 → 전체의 안 본 것", () => {
  const sights = CLIPS.filter((clip) => clip.group === "sights").map((clip) => clip.id);
  const travel = CLIPS.filter((clip) => clip.purpose === "travel").map((clip) => clip.id);
  assert.equal(nextClip(sights[0]!, [sights[0]!]), sights[1]);
  const outside = nextClip(sights[0]!, sights);
  assert.ok(travel.includes(outside) && !sights.includes(outside));
  assert.ok(!travel.includes(nextClip(sights[0]!, travel)));
  assert.equal(nextClip("1-01-1", CLIPS.map((clip) => clip.id)), CLIPS[1]!.id);

  assert.deepEqual(cleanPlace({ id: "9-99-1", seen: ["9-99-1", "1-17-1", "1-17-1", 3] }), { id: "1-01-1", seen: ["1-17-1"] });
  // 첫 판(2026-12-31)이 남긴 모양 — 처음부터.
  assert.deepEqual(cleanPlace({ ep: "1-17", scene: 2, seen: { "1-17": [0] } }), { id: "1-01-1", seen: [] });
});

test("해석 켜짐이 기본 — 끄면 저장되고, 저장소가 막혀도 켜짐으로 이어 감", () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const kept = new Map<string, string>();
  const storage = (get: () => unknown) => Object.defineProperty(globalThis, "localStorage", { configurable: true, get });
  try {
    storage(() => ({ getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) }));
    assert.equal(readKorean(), true);
    writeKorean(false);
    assert.equal(readKorean(), false);
    storage(() => {
      throw new Error("SecurityError");
    });
    writeKorean(false);
    assert.equal(readKorean(), true);
  } finally {
    if (before) Object.defineProperty(globalThis, "localStorage", before);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

test("대화 영상마다 통화 상황이 있고, 그 안에 영상의 말을 쓰는 목표가 들어감", () => {
  const titles = new Set<string>();
  for (const clip of CLIPS) {
    const talk = all.get(clip.id)!.c;
    assert.equal(talk === undefined, clip.purpose === "idiom", clip.id);
    if (!talk) continue;
    const scene = callScene(clip, talk);
    assert.ok(hangul.test(scene.title) && hangul.test(scene.scene) && !hangul.test(scene.open), clip.id);
    assert.ok(scene.scene.length <= CAST_LIMITS.scene && scene.goals.every((goal) => goal.length <= CAST_LIMITS.goal), clip.id);
    assert.ok(scene.goals[1]!.includes(clip.say));
    titles.add(scene.title);
  }
  assert.equal(titles.size, 270);
});
