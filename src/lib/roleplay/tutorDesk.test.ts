import assert from "node:assert/strict";
import test from "node:test";
import type { CallNote } from "./callNotes.ts";
import { homeworkOf, lastMemoOf } from "./tutorDesk.ts";

const note = (id: string, at: number, extra: Partial<CallNote> = {}): CallNote => ({ id, at, secs: 60, title: "", fixed: 0, hints: 0, redone: 0, ...extra });

test("숙제는 그 통화의 튜터에게만, 통화 기록이 지워졌으면 아무 데도", () => {
  const homework = { kind: "replay" as const, callId: "c1", at: 5 };
  assert.equal(homeworkOf(homework, [note("c1", 1, { tutorId: "m1" })], ["c1"], "m1"), homework);
  assert.equal(homeworkOf(homework, [note("c1", 1, { tutorId: "m1" })], ["c1"], undefined), null);
  assert.equal(homeworkOf(homework, [note("c1", 1, { tutorId: "m1" })], [], "m1"), null);
  // 튜터가 둘이던 때의 통화는 기본 튜터 것
  assert.equal(homeworkOf(homework, [note("c1", 1, { gender: "m" })], ["c1"], undefined), homework);
});

test("튜터 메모는 그 튜터의 가장 최근 것, 빈 메모는 건너뜀", () => {
  const notes = [note("a", 1, { summary: "옛 메모" }), note("b", 3, { summary: "  " }), note("c", 2, { tutorId: "m1", summary: "Daniel" }), note("d", 2, { gender: "m", summary: "기본" })];
  assert.equal(lastMemoOf(notes, undefined)?.id, "d");
  assert.equal(lastMemoOf(notes, "m1")?.id, "c");
  assert.equal(lastMemoOf([], undefined), null);
});
