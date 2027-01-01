import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { canAim, cleanGoals, goalOf, nextGoal, readGoals, readLevel, saveGoals, scriptGrade, STEPS } from "./goals.ts";

const kept = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { value: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) }, configurable: true });
beforeEach(() => kept.clear());

test("첫 체크를 안 했으면 null, 시험이 없다고 골랐으면 빈 목록", () => {
  assert.equal(readGoals(), null);
  saveGoals({ exams: [] });
  assert.deepEqual(readGoals(), { exams: [] });
});

test("수준마다 지금보다 높은 목표가 있고, 처음 골라 두는 것은 바로 위", () => {
  for (const exam of ["opic", "toeic", "toefl"] as const) for (const now of STEPS[exam].now) assert.ok(canAim(exam, now, nextGoal(exam, now)), `${exam} ${now}`);
  assert.equal(nextGoal("opic", "IM2"), "IM3");
  assert.equal(nextGoal("toeic", "700"), "900");
  assert.equal(nextGoal("toefl", "4"), "5");
});

test("모르는 값은 버리고, 수준을 건너뛴 시험은 시험만 남는다", () => {
  assert.deepEqual(cleanGoals({ exams: [{ id: "toeic", now: "650", goal: "700" }, { id: "ielts" }, { id: "opic", now: "", goal: "IH" }] }), { exams: [{ id: "opic", now: "", goal: "IH" }, { id: "toeic" }] });
  assert.equal(cleanGoals("x"), null);
});

test("TOEIC 목표는 목표 범위의 점수와 하나", () => {
  saveGoals({ exams: [{ id: "toeic", now: "500", goal: "900" }] });
  assert.equal(goalOf(readGoals(), "toeic")?.goal, "900");
});

test("읽을 글의 수준과 스크립트 등급", () => {
  assert.equal(readLevel({ exams: [] }), 1);
  assert.equal(readLevel({ exams: [{ id: "toefl", now: "4", goal: "5" }] }), 2);
  assert.equal(readLevel({ exams: [{ id: "toefl", now: "5", goal: "6" }] }), 3);
  assert.deepEqual([undefined, "IM2", "IM3", "IH", "AL"].map(scriptGrade), [0, 0, 1, 1, 2]);
});
