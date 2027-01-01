import assert from "node:assert/strict";
import test from "node:test";
import { TOPICS } from "./bank.ts";
import { WORK_TOPIC } from "./mock.ts";
import { PICKS_NEEDED, SURVEY, groupsOn, pageDone, surveyTopics, toggled } from "./survey.ts";

const activities = SURVEY[3]!;

test("설문 활동은 모두 질문이 있는 주제이고, 설문 주제는 빠짐없이 고를 수 있다", () => {
  const offered = activities.flatMap((group) => group.options.map((option) => option.id)).filter((id) => id !== "no-exercise");
  assert.deepEqual([...offered, "home", "school", WORK_TOPIC].sort(), TOPICS.filter((topic) => topic.kind === "survey").map((topic) => topic.id).sort());
});

test("하나만 고르는 칸은 바뀌고, 마지막 쪽은 칸마다 최소와 합계 12개를 채워야 넘어간다", () => {
  const job = SURVEY[0]![0]!;
  assert.deepEqual(toggled(job, "job-none", toggled(job, "job-company", [])), ["job-none"]);
  let picks: string[] = [];
  assert.ok(!pageDone(0, picks) && pageDone(0, ["job-none"]));
  for (const group of activities) for (const option of group.options.slice(0, 3)) picks = toggled(group, option.id, picks);
  assert.equal(picks.length, PICKS_NEEDED);
  assert.ok(pageDone(3, picks));
  assert.ok(!pageDone(3, picks.slice(1)));
  assert.ok(!pageDone(3, activities[0]!.options.map((option) => option.id).concat("music", "cooking", "reading")));
});

test("운동을 하지 않음은 다른 운동과 같이 고르지 않는다", () => {
  const group = activities[2]!;
  const none = toggled(group, "no-exercise", ["movies", "walking", "hiking"]);
  assert.deepEqual(none, ["movies", "no-exercise"]);
  assert.deepEqual(toggled(group, "swimming", none), ["movies", "swimming"]);
});

test("직장 주제는 일할 때만, 학교는 학생일 때만, 사는 집은 늘", () => {
  assert.ok(surveyTopics(["job-company"]).includes(WORK_TOPIC));
  assert.ok(!surveyTopics(["job-none"]).includes(WORK_TOPIC));
  assert.ok(!surveyTopics(["job-company", "work-no"]).includes(WORK_TOPIC));
  assert.ok(!surveyTopics(["job-military"]).includes(WORK_TOPIC));
  assert.ok(surveyTopics([]).includes("home"));
  assert.ok(surveyTopics(["student-yes"]).includes("school"));
  assert.ok(!surveyTopics(["student-no"]).includes("school"));
});

test("이어지는 질문은 앞의 답을 골랐을 때만 나오고, 앞의 답을 바꾸면 그 답도 빠진다", () => {
  const ids = (picks: string[]) => groupsOn(0, picks).map((group) => group.id);
  const at = (id: string) => SURVEY.flat().find((group) => group.id === id)!;
  assert.deepEqual(ids([]), ["job"]);
  let picks = toggled(at("job"), "job-company", []);
  assert.deepEqual(ids(picks), ["job", "work"]);
  assert.ok(!pageDone(0, picks));
  picks = toggled(at("manage"), "manage-no", toggled(at("tenure"), "tenure-many", toggled(at("work"), "work-yes", picks)));
  assert.deepEqual(ids(picks), ["job", "work", "tenure", "manage"]);
  assert.ok(pageDone(0, picks));
  assert.deepEqual(toggled(at("work"), "work-no", picks).sort(), ["job-company", "work-no"]);
  assert.deepEqual(toggled(at("job"), "job-teach", picks), ["job-teach"]);
  assert.deepEqual(groupsOn(1, ["student-no"]).map((group) => group.id), ["student", "lastclass"]);
});
