import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { cleanPlace, EPISODES, lineAt, missedIn, nextEpisode, piecesOf, PURPOSES, rolesOf, stillOf, turnsOf, type EpisodeData } from "./scenes.ts";

const root = new URL("../../../public", import.meta.url).pathname;
const read = (id: string) => JSON.parse(readFileSync(`${root}/scenes/${id}.json`, "utf8")) as EpisodeData;
const all = new Map(EPISODES.map((episode) => [episode.id, read(episode.id)]));

test("장면 자료 — 82편, 그림이 다 있고 시간·표현 자리가 맞음", () => {
  assert.equal(EPISODES.length, 82);
  for (const episode of EPISODES) {
    const data = all.get(episode.id)!;
    assert.equal(data.scenes.length, episode.scenes, episode.id);
    assert.ok(PURPOSES.includes(episode.purpose) && episode.ko && episode.en, episode.id);
    assert.match(data.video, /^https:\/\/voa-video\.voanews\.eu\/.+\.mp4$/);
    assert.ok(existsSync(root + stillOf(episode.id)), episode.id);
    data.scenes.forEach((scene, index) => {
      const at = `${episode.id} ${index}`;
      assert.ok(existsSync(root + stillOf(episode.id, index)), at);
      assert.ok(scene.b > scene.a && scene.b - scene.a < 80, at);
      let last = 0;
      for (const line of scene.lines) {
        if (line.s === undefined) continue;
        assert.ok(line.s >= last - 0.3 && line.e! > line.s && line.s >= scene.a - 0.01 && line.e! <= scene.b + 0.01, `${at} ${line.t}`);
        last = line.s;
      }
      for (const x of scene.x) {
        assert.ok(scene.lines[x.l]?.s !== undefined && x.b > x.a && x.b <= scene.lines[x.l]!.t.length && x.ko, at);
        if (x.o) assert.ok(all.get(x.o[0])?.scenes[x.o[1]]?.lines[x.o[2]]?.s !== undefined, `${at} 다른 장면`);
      }
      for (const who of rolesOf(scene)) assert.ok(turnsOf(scene, who).length, at);
    });
  }
});

test("조각은 이어 붙이면 원문 그대로", () => {
  for (const data of all.values()) for (const scene of data.scenes) scene.lines.forEach((line, index) => assert.equal(piecesOf(scene, index).map((piece) => piece.text).join(""), line.t));
});

test("차례는 말하기 좋은 길이로 나뉘고, 남의 줄을 건너 묶지 않음", () => {
  const scene = { a: 0, b: 20, x: [], lines: [
    { w: "A", t: "Hi there.", s: 1, e: 2 },
    { w: "A", t: "How are you?", s: 2, e: 3 },
    { w: "B", t: "Fine.", s: 4, e: 5 },
    { w: "A", t: "one two three four five six seven eight nine ten", s: 6, e: 9 },
    { w: "A", t: "eleven twelve thirteen", s: 9, e: 11 },
    { w: "A", t: "no time" },
  ] };
  assert.deepEqual(turnsOf(scene, "A").map((turn) => [turn.from, turn.to]), [[0, 1], [3, 3], [4, 4]]);
  assert.equal(lineAt(scene.lines, 4.5), 2);
  assert.equal(lineAt(scene.lines, 0), -1);
});

test("표현이 들린 말에 그대로 있으면 막힌 것이 아님", () => {
  assert.equal(missedIn("What's going on", "Hi Anna, what’s going on?"), false);
  assert.equal(missedIn("do you wanna", "Hey, do you want to see a movie"), false);
  assert.equal(missedIn("Speaking of", "Speaking friends"), true);
});

test("다음 이야기 — 같은 목적의 안 본 편 먼저, 다 보면 처음으로", () => {
  const travel = EPISODES.filter((episode) => episode.purpose === "travel").map((episode) => episode.id);
  assert.equal(nextEpisode(travel[0]!, [travel[0]!]), travel[1]);
  assert.ok(!travel.includes(nextEpisode(travel[0]!, travel)));
  assert.ok(EPISODES.some((episode) => episode.id === nextEpisode("2-30", EPISODES.map((row) => row.id))));
  assert.deepEqual(cleanPlace({ ep: "9-99", scene: 3 }), { ep: "1-01", scene: 0, done: [] });
  assert.equal(cleanPlace({ ep: "1-17", scene: 99, done: ["x", "1-17"] }).scene, 3);
});
