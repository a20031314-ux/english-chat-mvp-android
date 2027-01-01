import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { readyGroups } from "./kit.ts";
import { ITEM_GROUPS, isChoice, isOrder, isWords, itemsOf, lastSolved, lineOf, pickItem, questionOf, setOf, setsOf, unitOf, type ItemExam, filled, placeInSet, textsOf, type ExamItem } from "./items.ts";
import { pieces, plain } from "./notes.ts";
import { loadBank } from "../curriculum/vocabBank.ts";
import { ladderFor } from "../curriculum/stages/index.ts";

const EXAMS: ItemExam[] = ["toeic", "toefl"];
/** 이름표와 근거를 찾을 글 — 꾸밈 표시를 뺀 것. */
function noteTexts(exam: ItemExam, item: ExamItem): string[] {
  const set = setOf(exam, item);
  if (set) return textsOf(exam, set, placeInSet(exam, item)).map(plain);
  return [isChoice(item) ? filled(item) : item.text];
}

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

test("문장 만들기 — 앞사람 줄이 있음", () => {
  const order = questionOf(itemsOf("toefl").find(isOrder)!);
  assert.ok(order.kind === "order" && order.lead);
});

test("해설 — 이름표와 근거가 글에 딱 한 번 있고, 짧고, 서로 겹치지 않고, 열쇠가 사전에 있음", async () => {
  const words = new Set((await loadBank("en")).map((one) => `w|${one.w}`));
  const grammar = new Set(ladderFor("en").stages.flatMap((stage) => stage.grammar.map((_, at) => `g|${stage.order}:${at}`)));
  const bad: string[] = [];
  for (const exam of EXAMS)
    for (const item of itemsOf(exam)) {
      const need = (ok: unknown, what: string) => ok || bad.push(`${item.id}: ${what}`);
      const texts = noteTexts(exam, item);
      const times = (at: string) => texts.reduce((sum, text) => sum + text.split(at).length - 1, 0);
      const lines = Boolean(setOf(exam, item)?.lines);
      if (isChoice(item)) need(item.notes?.length || item.proof?.length, "해설 없음");
      if (item.why) need(item.why.ko && item.why.en, "한 줄이 두 말로 있어야 함");
      for (const one of item.proof ?? []) {
        need(times(one.at) === 1, `근거가 글에 ${times(one.at)}번: ${one.at}`);
        need(lines ? !one.ko : one.ko, `근거의 해석: ${one.at}`);
      }
      const spots: string[] = [];
      for (const note of item.notes ?? []) {
        need((note.at === undefined) !== (note.o === undefined), "자리는 글이나 보기 가운데 하나");
        need(note.ko && note.en && [...note.ko].length <= 16 && note.en.length <= 32 && !/([예어아해]요|[습입합됩]니다)$/.test(note.ko), `이름표: ${note.ko} / ${note.en}`);
        if (note.key) need(words.has(note.key) || grammar.has(note.key), `열쇠: ${note.key}`);
        if (note.o !== undefined) need(isChoice(item) && item.options[note.o], `보기 ${note.o}`);
        if (note.at === undefined) continue;
        need(times(note.at) === 1, `자리가 글에 ${times(note.at)}번: ${note.at}`);
        spots.push(note.at);
      }
      for (const text of texts) {
        const ranges = spots.filter((at) => text.includes(at)).map((at) => [text.indexOf(at), text.indexOf(at) + at.length] as const).sort((a, b) => a[0] - b[0]);
        if (isChoice(item)) need(ranges.every((range, at) => !at || ranges[at - 1]![1] <= range[0]), "이름표 자리가 겹침");
        assert.equal(pieces(text, item).map((piece) => piece.text).join(""), text, item.id);
      }
    }
  assert.deepEqual(bad, []);
});

test("해설 조각 — 꾸밈 표시를 뺀 글에서 자르고, 이름표는 그 자리 바로 뒤", () => {
  assert.deepEqual(pieces("Buy it?", { notes: [{ at: "it", ko: "산 것", en: "the item" }] }).map((one) => [one.text, one.under, one.note?.ko]), [["Buy ", undefined, undefined], ["it", true, undefined], ["?", undefined, "산 것"]]);
  const text = "Return it by **5 P.M.** on *Friday*.";
  assert.equal(plain(text), "Return it by 5 P.M. on Friday.");
  assert.deepEqual(pieces(text, { proof: [{ at: "by 5 P.M. on" }], notes: [{ at: "5 P.M.", ko: "마감", en: "deadline" }] }).map((one) => [one.text, one.proof && true, one.note?.ko]), [
    ["Return it ", undefined, undefined], ["by ", true, undefined], ["5 P.M.", true, "마감"], [" on", true, undefined], [" ", undefined, undefined], ["Friday", undefined, undefined], [".", undefined, undefined],
  ]);
});

test("iOS에서 보일 유형 — 준비 중인 유형과 빈 묶음이 없음", () => {
  assert.deepEqual(readyGroups(ITEM_GROUPS.toeic).map((group) => group.id), ["listening", "blank", "reading"]);
  assert.deepEqual(readyGroups(ITEM_GROUPS.toefl).map((group) => group.types.map((type) => type.id)), [["words", "daily", "academic"], ["reply", "talk", "notice", "lecture"], ["sentence"]]);
});

test("같은 항목은 하루에 하나 — 유형별 학습에서도 다른 항목이 남아 있으면 그것부터, 다음 날은 다시 나온다", () => {
  const items = itemsOf("toeic");
  const day = new Date(2027, 0, 1, 10).getTime();
  for (const type of ["link", "response"]) {
    const points = new Set(items.filter((item) => item.type === type && item.point).map((item) => item.point));
    const solved: { id: string; right: boolean; at: number }[] = [];
    const met: string[] = [];
    while (new Set(met).size < points.size) {
      const item = pickItem(items, solved, type, day + solved.length)!;
      if (item.point) met.push(item.point);
      solved.unshift({ id: item.id, right: true, at: day + solved.length });
    }
    assert.equal(met.length, points.size, type);
    assert.ok(pickItem(items, solved, type, day + 86_400_000)!.point);
  }
});
