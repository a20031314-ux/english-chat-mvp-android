import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DRILL_KINDS } from "./drill.ts";
import { parseScripts, withLine, withScript, SCRIPTS_MAX } from "./scripts.ts";
import { cueOf, fill, FRAME_LEVELS, framesFor, PARTS, partOf, pieces, placesOf, STEPS, type MyScript, type Study } from "./study.ts";

const study = JSON.parse(readFileSync(new URL("./study.json", import.meta.url), "utf8")) as Study;
const slots = (line: string) => pieces(line).flatMap((piece) => ("slot" in piece ? [piece.options.length] : []));

test("틀마다 영어와 한국어의 바꿔 끼울 자리가 짝이 맞는다", () => {
  for (const frame of study.frames) {
    assert.deepEqual(slots(frame.en), slots(frame.ko), frame.id);
    assert.ok(STEPS[frame.step] && FRAME_LEVELS[frame.level], frame.id);
    assert.doesNotMatch(fill(frame.en, []), /[{}/]/, frame.id);
  }
});

test("유형마다, 난이도마다 문장 틀이 있다", () => {
  for (const kind of DRILL_KINDS) for (const level of FRAME_LEVELS.keys()) assert.ok(framesFor(study.frames, kind, level).length, `${kind} ${level}`);
});

test("문장이 하는 일은 저마다 큰 제목 하나에만 든다", () => {
  assert.deepEqual(PARTS.flatMap((part) => part.steps).toSorted((a, b) => a - b), [...STEPS.keys()]);
  assert.equal(partOf(undefined), -1);
  for (const kind of DRILL_KINDS) {
    const shown = [...FRAME_LEVELS.keys()].flatMap((level) => framesFor(study.frames, kind, level).flatMap((group) => group.frames));
    assert.equal(shown.length, study.frames.filter((frame) => frame.kinds.includes(kind)).length, kind);
  }
});

test("이어 말하는 답은 시작 → 이어 가기 → 마무리로 한 번씩만 나뉜다", () => {
  assert.deepEqual(placesOf([{ en: "a", step: 0 }, { en: "b", step: 6 }, { en: "c", step: 20 }, { en: "d", step: 5 }, { en: "e", step: 20 }, { en: "f", step: 24 }]), [0, 0, 1, 1, 2, 2]);
  assert.deepEqual(placesOf([{ en: "a", step: 20 }]), [0]);
  for (const model of study.models) for (const answer of model.answers) {
    const places = placesOf(answer.lines);
    assert.deepEqual(places, places.toSorted((a, b) => a - b), model.id);
  }
});

test("뼈대에는 첫 세 낱말만, 짧은 문장은 그대로", () => {
  assert.equal(cueOf("I first got into music."), "I first got …");
  assert.equal(cueOf("That's it."), "That's it.");
});

test("모범답안은 줄마다 하는 일이 있고 빈 줄이 없다", () => {
  assert.equal(study.models.flatMap((model) => model.answers).length, 60);
  for (const model of study.models) for (const answer of model.answers) for (const line of answer.lines) assert.ok(line.en.trim() && STEPS[line.step], model.id);
});

test("고른 후보나 내가 쓴 말이 자리에 들어가고, 비우면 첫 후보로 돌아온다", () => {
  const line = "I went {home/out} with {Ana/Tom}.";
  assert.equal(fill(line, []), "I went home with Ana.");
  assert.equal(fill(line, [1, "my cousin "]), "I went out with my cousin.");
  assert.equal(fill(line, [1, "  "]), "I went out with Ana.");
});

test("문장 틀은 그 유형으로 쌓던 스크립트에 잇고, 모범답안에서 온 것에는 섞지 않는다", () => {
  const model: MyScript = { id: "m", at: 1, kind: "past", question: "Q", lines: [{ en: "a" }] };
  const once = withLine([model], "past", { en: "b", step: 0 }, 2);
  assert.equal(once.length, 2);
  const twice = withLine(once, "past", { en: "c" }, 3);
  assert.deepEqual(twice[0]!.lines.map((line) => line.en), ["b", "c"]);
  assert.equal(twice.find((one) => one.id === "m")!.lines.length, 1);
});

test("줄을 다 지우면 스크립트가 없어지고, 깨진 저장은 버린다", () => {
  const one: MyScript = { id: "x", at: 1, kind: "past", lines: [{ en: "a" }] };
  assert.equal(withScript([one], { ...one, lines: [] }).length, 0);
  assert.deepEqual(parseScripts("{"), []);
  assert.deepEqual(parseScripts(JSON.stringify([one, { id: "y" }, null])), [one]);
  let many: MyScript[] = [];
  for (let n = 0; n < SCRIPTS_MAX + 3; n++) many = withScript(many, { ...one, id: `s${n}` });
  assert.equal(many.length, SCRIPTS_MAX);
});
