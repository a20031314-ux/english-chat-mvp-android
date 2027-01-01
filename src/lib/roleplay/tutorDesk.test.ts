import assert from "node:assert/strict";
import test from "node:test";
import type { CallNote } from "./callNotes.ts";
import { lastMemoOf } from "./tutorDesk.ts";

const note = (id: string, at: number, extra: Partial<CallNote> = {}): CallNote => ({ id, at, secs: 60, title: "", fixed: 0, hints: 0, ...extra });

test("튜터 메모는 그 튜터의 가장 최근 것, 빈 메모는 건너뜀", () => {
  const notes = [note("a", 1, { summary: "옛 메모" }), note("b", 3, { summary: "  " }), note("c", 2, { tutorId: "m1", summary: "Daniel" }), note("d", 2, { gender: "m", summary: "기본" })];
  assert.equal(lastMemoOf(notes, undefined)?.id, "d");
  assert.equal(lastMemoOf(notes, "m1")?.id, "c");
  assert.equal(lastMemoOf([], undefined), null);
});
