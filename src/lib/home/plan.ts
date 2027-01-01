import { entitlementHeaders } from "@/lib/billing/billingService";
import { apiUrl } from "@/lib/apiBase";
import { itemsOf, readSolved, type ItemExam } from "@/lib/exam/items";
import { loadWeights } from "@/lib/exam/opic/client";
import { pickOne } from "@/lib/exam/opic/kit";
import { loadAttempts } from "@/lib/exam/opic/store";
import { fill } from "@/lib/exam/opic/study";
import { loadStudy, modelFor } from "@/lib/exam/opic/models";
import { voiceCallAvailable } from "@/lib/platform";
import { allWorks, partIds, partOf, readPlace, type Work } from "@/lib/reading/reading";
import { readCalls } from "@/lib/roleplay/callStore";
import { CLIPS, clipOf, type Clip, type Purpose } from "@/lib/scenes/scenes";
import { studiedOn } from "@/lib/studied";
import { scenesFor } from "@/lib/tutors/client";
import { baseId, findTutor } from "@/lib/tutors/myTutors";
import { hasReadyScenes } from "@/lib/tutors/ready";
import { sceneStudyId, type TutorScene } from "@/lib/tutors/scenes";
import { goalOf, readLevel, scriptGrade, type LearnGoals } from "./goals";
import { freshFirst } from "./shelves";
import { doneAt, pickItems, planOver, readPlan, savePlan, type Done, type Plan, type PlanKey, type Task } from "./today";

/** 오늘의 학습을 만드는 곳 — 무엇을 담을지는 today.ts, 여기서는 이 폰의 기록과 자료에서 고른다. */

/** 통화를 마친 때들 — 걸기만 하고 말하지 않은 통화는 뺀다. */
export const callTimes = (): number[] => readCalls().filter((call) => call.language === "en" && call.said.some((line) => line.who === "learner")).map((call) => call.finishedAt ?? call.updatedAt);
export const doneNow = (): Done => ({ studied: studiedOn, calls: callTimes() });

/** 남은 통화 시간이 없나 — 서버가 답을 못 하면 있는 것으로 본다. 통화가 없는 앱(iOS 첫 출시)은 늘 없다. */
async function callsSpent(isPremium: boolean): Promise<boolean> {
  if (!voiceCallAvailable()) return true;
  try {
    const response = await fetch(apiUrl("/api/entitlement"), { headers: entitlementHeaders(isPremium) });
    const got = (await response.json()) as { callTodayLeftSeconds?: number | null; callPointsLeft?: number | null; callPointSeconds?: number; callCarrySeconds?: number | null };
    const points = typeof got.callPointsLeft === "number" ? got.callPointsLeft * (got.callPointSeconds ?? 60) + (got.callCarrySeconds ?? 0) : null;
    if (typeof got.callTodayLeftSeconds !== "number" && points === null) return false;
    return (got.callTodayLeftSeconds ?? 0) + (points ?? 0) < 30;
  } catch {
    return false;
  }
}

/** 기본 튜터와 할 상황 — 넣어 둔 것이 있는 앱 언어에서만(없으면 서버가 만들어야 해서 고르지 않는다). 안 해 본 것부터. */
export async function readyScenesNow(locale: string): Promise<TutorScene[]> {
  const tutor = findTutor("en", baseId("en"));
  if (!tutor || !hasReadyScenes(locale, "en")) return [];
  const got = await scenesFor(tutor, locale, false);
  return Array.isArray(got) ? freshFirst(got, (scene) => Boolean(studiedOn("scene", sceneStudyId(scene)))) : [];
}

const seenClip = (clip: Clip) => Boolean(studiedOn("clip", clip.id));
/** 볼 영상 — 이 분야의 것부터, 안 본 것이 앞. */
export function clipsFor(purpose: Purpose): Clip[] {
  return freshFirst([...CLIPS.filter((clip) => clip.purpose === purpose), ...CLIPS.filter((clip) => clip.purpose !== purpose)], seenClip);
}

/** 읽을 글 — 읽던 글, 그다음 이 수준에 가까운 작품부터 저마다 안 읽은 첫 글. study면 교양과 논문이 앞(시험 지문과 같은 글). */
export function readsFor(level: number, study: boolean): string[] {
  const { now } = readPlace();
  const learned = (id: string) => Boolean(studiedOn("read", id));
  const far = (work: Work) => Math.abs(work.level - level) * 2 + Number(study && work.kind !== "general" && work.kind !== "paper");
  const works = [...allWorks()].sort((a, b) => far(a) - far(b));
  const ids = works.map((work) => partIds(work).find((id) => !learned(id)) ?? partIds(work)[0]!);
  const open = now && partOf(now.id) && !learned(now.id) ? [now.id] : [];
  return freshFirst([...new Set([...open, ...ids])], learned);
}

async function opicTasks(goals: LearnGoals): Promise<Task[]> {
  const [attempts, weights, study] = await Promise.all([loadAttempts(), loadWeights(), loadStudy()]);
  const question = pickOne(attempts, weights);
  const model = modelFor(study.models, question.id);
  const grade = scriptGrade(goalOf(goals, "opic")?.goal);
  const lines = model?.answers[grade]?.lines ?? [];
  return [
    { kind: "opic", question },
    ...(model ? [{ kind: "script" as const, id: model.id, of: model.kind, topic: model.topic, grade, lines: lines.slice(0, 3).map((line) => fill(line.en, [])), count: lines.length }] : []),
  ];
}
function itemTasks(exam: ItemExam): Task[] {
  const first = pickItems(exam, readSolved(exam));
  const second = first && pickItems(exam, readSolved(exam), [first.type]);
  return [first, second].flatMap((one) => (one ? [{ kind: "items" as const, exam, ...one }] : []));
}
const clipTask = (purpose: Purpose): Task => ({ kind: "clip", id: clipsFor(purpose)[0]!.id });

/** 통화 한 번. 쓸 시간이 없으면 영상. */
async function callTask(locale: string, isPremium: boolean): Promise<Task> {
  if (await callsSpent(isPremium)) return clipTask("daily");
  const [scene] = await readyScenesNow(locale);
  return { kind: "call", ...(scene ? { scene } : {}) };
}

async function makePlan(key: PlanKey, goals: LearnGoals, locale: string, isPremium: boolean): Promise<Plan> {
  const at = Date.now();
  switch (key) {
    case "opic":
      return { at, tasks: [...(await opicTasks(goals)), await callTask(locale, isPremium)] };
    case "toeic":
      return { at, tasks: [...itemTasks("toeic"), clipTask("work")] };
    case "toefl":
      return { at, tasks: [...itemTasks("toefl"), { kind: "read", id: readsFor(readLevel(goals), true)[0]! }] };
    case "none": {
      const call = await callTask(locale, isPremium);
      // 통화 시간이 없으면 영상이 둘이 되지 않게 읽기.
      return { at, tasks: [clipTask("daily"), call.kind === "call" ? call : { kind: "read", id: readsFor(readLevel(goals), false)[0]! }] };
    }
  }
}

/** 앱에서 빠지지 않았나. */
function exists(task: Task): boolean {
  switch (task.kind) {
    case "items":
      return Array.isArray(task.ids) && task.ids.length > 0 && task.ids.every((id) => itemsOf(task.exam).some((item) => item.id === id));
    case "clip":
      return Boolean(clipOf(task.id));
    case "read":
      return Boolean(partOf(task.id));
    case "opic":
      return Boolean(task.question?.text);
    case "script":
      return Array.isArray(task.lines);
    case "call":
      return true;
    default:
      return false;
  }
}

/** 오늘의 계획 — 하던 것이 있으면 그것, 없으면 새로 만들어 남긴다. 통화가 남았는데 쓸 시간이 없으면 영상으로 바꾼다. */
export async function planFor(key: PlanKey, goals: LearnGoals, locale: string, isPremium: boolean): Promise<Plan> {
  const kept = readPlan(key, exists);
  const done = doneNow();
  if (!kept || planOver(kept, done)) {
    const plan = await makePlan(key, goals, locale, isPremium);
    savePlan(key, plan);
    return plan;
  }
  const call = kept.tasks.findIndex((task) => task.kind === "call");
  if (call < 0 || doneAt(kept, kept.tasks[call]!, done) !== null || !(await callsSpent(isPremium))) return kept;
  const used = kept.tasks.flatMap((task) => (task.kind === "clip" ? [task.id] : []));
  const clip = clipsFor("daily").find((one) => !used.includes(one.id))!;
  const plan: Plan = { ...kept, tasks: kept.tasks.map((task, at): Task => (at === call ? { kind: "clip", id: clip.id } : task)) };
  savePlan(key, plan);
  return plan;
}
/** 하던 계획이 남았나 — 시험을 번갈아 낼 때. */
export function unfinished(key: PlanKey): boolean {
  const plan = readPlan(key, exists);
  const done = doneNow();
  return Boolean(plan?.tasks.some((task) => doneAt(plan, task, done) === null));
}
