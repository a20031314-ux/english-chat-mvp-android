import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { readyGroups } from "./kit.ts";
import { ITEM_GROUPS, isChoice, isOrder, isWords, itemsOf, lastSolved, lineOf, pickItem, questionOf, setOf, setsOf, unitOf, type ItemExam } from "./items.ts";

const EXAMS: ItemExam[] = ["toeic", "toefl"];

test("문제 자료 — 겹치지 않는 id, 서로 다른 보기, 정답 자리, 있는 지문", () => {
  const ids = EXAMS.flatMap((exam) => [...itemsOf(exam), ...setsOf(exam)].map((one) => one.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const exam of EXAMS)
    for (const item of itemsOf(exam)) {
      if (isWords(item)) {
        const blanks = item.parts.filter((part) => typeof part !== "string");
        assert.equal(item.parts.map((part) => (typeof part === "string" ? part : part.join(""))).join(""), item.text, item.id);
        assert.ok(blanks.length === 10 && blanks.every(([shown, rest]) => shown && rest) && item.ko, item.id);
      } else if (isOrder(item)) {
        assert.equal(item.text.slice(0, -1).toLowerCase(), item.words.join(" ").toLowerCase(), item.id);
        assert.ok(!lineOf(exam, item)?.includes(item.words.join(" / ")), `${item.id}: 카드에 정답 순서가 보임`);
      } else {
        assert.ok(new Set(item.options).size === item.options.length && item.options.length >= 3 && item.options[item.answer], item.id);
        assert.ok(item.why.ko && item.why.en, item.id);
        if (item.set) assert.equal(setOf(exam, item)?.type, item.type, item.id);
        else assert.ok(item.text.split("____").length === 2 && item.ko, item.id);
      }
    }
});

test("지문·소리 — 문제가 있고, 소리 파일과 대본이 있고, 정답 자리가 한쪽으로 쏠리지 않음", () => {
  for (const exam of EXAMS)
    for (const set of setsOf(exam)) {
      const mine = itemsOf(exam).filter((item) => setOf(exam, item) === set);
      assert.ok(mine.length, set.id);
      assert.deepEqual(unitOf(exam, mine[0]!), mine, set.id);
      assert.deepEqual(unitOf(exam, mine.at(-1)!), [mine.at(-1)], set.id);
      if (set.audio) assert.ok(existsSync(new URL(`../../../public/exam/${exam}/${set.audio}`, import.meta.url)) && set.lines?.length, set.id);
      else assert.ok(set.body || set.image, set.id);
      assert.equal(lineOf(exam, mine[0]!) === undefined, Boolean(set.audio), set.id);
    }
  const spots = itemsOf("toefl").flatMap((item) => (isChoice(item) ? [item.answer] : []));
  for (const at of [0, 1, 2, 3]) assert.ok(spots.filter((one) => one === at).length >= spots.length / 6, `자리 ${at}`);
});

test("낼 문제가 있는 유형만 열림", () => {
  for (const exam of EXAMS) {
    const types = ITEM_GROUPS[exam].flatMap((group) => group.types);
    const used = new Set(itemsOf(exam).map((item) => item.type));
    for (const type of types) assert.equal(type.ready, used.has(type.id), `${exam} ${type.id}`);
    for (const id of used) assert.ok(types.some((type) => type.id === id), id);
  }
});

test("다음 문제 — 안 푼 것을 유형 돌아가며, 다 풀면 틀린 것, 그다음 오래된 것", () => {
  const items = itemsOf("toeic");
  const first = pickItem(items, [])!;
  const second = pickItem(items, [{ id: first.id, right: true, at: 1 }])!;
  assert.notEqual(second.type, first.type);
  assert.ok(pickItem(items, [], "verb")!.type === "verb");
  const all = items.map((item, at) => ({ id: item.id, right: at !== 7, at: at + 1 }));
  assert.equal(pickItem(items, all)!.id, items[7]!.id);
  assert.equal(pickItem(items, all.map((one) => ({ ...one, right: true })))!.id, items[0]!.id);
  // 지문은 안 푼 첫 문제부터 — 하나를 풀면 같은 지문의 다음 문제.
  const passage = pickItem(itemsOf("toefl"), [], "academic")!;
  assert.ok(passage.id.endsWith("-1"));
  assert.deepEqual(lastSolved([{ id: "a", right: true, at: 2 }, { id: "a", right: false, at: 1 }]), [{ id: "a", right: true, at: 2 }]);
});

test("문제 화면 — 답하기 전에 뜻이 안 보이고, 순서 문제는 앞사람 줄이 있음", () => {
  const choose = questionOf(itemsOf("toeic").find(isChoice)!, "ko");
  assert.ok(choose.kind === "choose" && choose.prepared?.meaningLater);
  const order = questionOf(itemsOf("toefl").find(isOrder)!, "ko");
  assert.ok(order.kind === "order" && order.lead);
});

test("iOS에서 보일 유형 — 준비 중인 유형과 빈 묶음이 없음", () => {
  assert.deepEqual(readyGroups(ITEM_GROUPS.toeic).map((group) => group.id), ["blank"]);
  assert.deepEqual(readyGroups(ITEM_GROUPS.toefl).map((group) => group.types.map((type) => type.id)), [["words", "daily", "academic"], ["reply", "talk", "notice", "lecture"], ["sentence"]]);
});
