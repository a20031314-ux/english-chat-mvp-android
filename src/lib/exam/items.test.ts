import assert from "node:assert/strict";
import { test } from "node:test";
import { readyGroups } from "./kit.ts";
import { ITEM_GROUPS, ITEMS, itemsOf, lastSolved, lineOf, pickItem, questionOf, type ItemExam } from "./items.ts";

const EXAMS: ItemExam[] = ["toeic", "toefl"];

test("문제 자료 — 겹치지 않는 id, 빈칸 하나, 서로 다른 보기 넷, 정답 자리", () => {
  const ids = EXAMS.flatMap((exam) => itemsOf(exam).map((item) => item.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const item of ITEMS.toeic) {
    assert.equal(item.text.split("____").length, 2, item.id);
    assert.equal(new Set(item.options).size, 4, item.id);
    assert.ok(item.options[item.answer], item.id);
    assert.ok(item.ko && item.why.ko && item.why.en, item.id);
  }
  for (const item of ITEMS.toefl) {
    const joined = item.words.join(" ");
    assert.equal(item.text.slice(0, -1).toLowerCase(), joined.toLowerCase(), item.id);
    assert.ok(!lineOf(item).includes(item.words.join(" / ")), `${item.id}: 카드에 정답 순서가 보임`);
  }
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
  assert.deepEqual(lastSolved([{ id: "a", right: true, at: 2 }, { id: "a", right: false, at: 1 }]), [{ id: "a", right: true, at: 2 }]);
});

test("문제 화면 — 답하기 전에 뜻이 안 보이고, 순서 문제는 앞사람 줄이 있음", () => {
  const choose = questionOf(ITEMS.toeic[0]!, "ko");
  assert.ok(choose.kind === "choose" && choose.prepared?.meaningLater);
  const order = questionOf(ITEMS.toefl[0]!, "ko");
  assert.ok(order.kind === "order" && order.lead);
});

test("iOS에서 보일 유형 — 준비 중인 유형과 빈 묶음이 없음", () => {
  assert.deepEqual(readyGroups(ITEM_GROUPS.toeic).map((group) => group.id), ["blank"]);
  assert.deepEqual(readyGroups(ITEM_GROUPS.toefl).map((group) => group.types.map((type) => type.id)), [["sentence"]]);
});
