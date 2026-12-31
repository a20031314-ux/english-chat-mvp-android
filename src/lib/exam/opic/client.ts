import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import { toBase64 } from "@/lib/roleplay/listen";
import { isAnswered, type AgainNotes, type AnswerNotes, type Heard, type Report } from "./analysis";
import type { OpicAccess } from "./access";
import type { Question } from "./question";
import type { Recording } from "./recorder";
import { isWeights, relevelled, type Weights } from "./mock";
import type { Attempt } from "./store";
import bundled from "./weights.json";

/** 받을 몫이 없을 때 — 무료이거나 이번 달 몫을 다 썼다. */
export class OpicPaid extends Error {}
/** 하루 상한에 걸렸을 때 — 다시 시도해도 같으므로 다른 실패와 나눈다. */
export class OpicLimit extends Error {}

async function post<T>(path: string, body: unknown, isPremium: boolean): Promise<T> {
  const response = await fetch(apiUrl(`/api/exam/opic/${path}`), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...entitlementHeaders(isPremium) },
    body: JSON.stringify(body),
  });
  if (response.status === 402) throw new OpicPaid();
  if (response.status === 429) throw new OpicLimit();
  if (!response.ok) throw new Error(`opic ${path} ${response.status}`);
  return (await response.json()) as T;
}

/** 지금 분석받을 수 있는 몫. 못 물어보면 null — 그때는 서버가 분석할 때 정한다. */
export async function loadAccess(isPremium: boolean): Promise<OpicAccess | null> {
  try {
    const response = await fetch(apiUrl("/api/exam/opic/access"), { headers: entitlementHeaders(isPremium), signal: AbortSignal.timeout(6000) });
    return response.ok ? ((await response.json()) as OpicAccess) : null;
  } catch {
    return null;
  }
}

let loaded: Weights | null = null;

/** 기다리지 않고 바로 쓸 비중 — 받은 것이 있으면 그것, 없으면 앱에 든 것. */
export const weightsNow = (): Weights => loaded ?? bundled;

/** 출제 비중 — 서버에 올린 것이 먼저, 못 받으면 앱에 든 것. */
export async function loadWeights(): Promise<Weights> {
  try {
    const response = await fetch(apiUrl("/api/exam/opic/weights"), { signal: AbortSignal.timeout(6000) });
    const weights: unknown = response.ok ? await response.json() : null;
    if (isWeights(weights)) return (loaded = weights);
  } catch {
    // 앱에 든 것으로.
  }
  return bundled;
}

/** 소리가 거의 없는 녹음은 보내지 않는다 — 받아쓰기는 조용한 소리에도 문장을 지어낸다. */
const SILENT: Heard = { text: "", seconds: 0, words: 0, pauses: 0, unsure: [] };

export async function hear(recording: Recording | null, isPremium: boolean): Promise<Heard> {
  if (!recording || recording.bytes.byteLength < 1200 || recording.seconds < 1) return SILENT;
  return post<Heard>(
    "listen",
    { audioBase64: await toBase64(new Blob([recording.bytes])), mimeType: recording.mimeType, seconds: recording.seconds },
    isPremium,
  );
}

const item = (question: Question, heard: Heard | null) => ({
  kind: question.kind,
  question: question.text,
  answer: isAnswered(heard) ? heard!.text : "",
  seconds: heard?.seconds ?? 0,
  pauses: heard?.pauses ?? null,
  unsure: heard?.unsure ?? [],
  ...(heard?.ticket ? { ticket: heard.ticket } : {}),
});

/**
 * 남은 단계만 이어서 한다 — 받아쓰기 → 답마다 교정(나란히) + 모든 답을 함께 본 등급. 한 단계가 끝날 때마다 save로 남겨,
 * 중간에 끊겨도 [다시 시도]는 못 한 것만 부른다. 하나라도 못 하면 던진다(끝난 것은 이미 저장됨).
 */
export async function analyzeAttempt(
  attempt: Attempt,
  input: { nativeLanguage: string; isPremium: boolean; save: (next: Attempt) => void },
): Promise<Attempt> {
  let current = attempt;
  const keep = (change: (from: Attempt) => Attempt) => {
    current = change(current);
    input.save(current);
  };
  const setAnswer = (index: number, change: Partial<Attempt["answers"][number]>) =>
    keep((from) => ({ ...from, answers: from.answers.map((answer, at) => (at === index ? { ...answer, ...change } : answer)) }));
  const all = async (work: Promise<void>[]) => {
    const failed = (await Promise.allSettled(work)).filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failed.length) throw failed.find((result) => result.reason instanceof OpicPaid || result.reason instanceof OpicLimit)?.reason ?? failed[0]!.reason;
  };

  await all(current.answers.map(async (answer, index) => {
    if (!answer.heard) setAnswer(index, { heard: await hear(answer.recording, input.isPremium) });
  }));
  const { nativeLanguage, isPremium } = input;
  await all([
    ...current.answers.map(async (answer, index) => {
      if (!answer.notes) setAnswer(index, { notes: await post<AnswerNotes>("analyze", { part: "answer", nativeLanguage, items: [item(answer.question, answer.heard)] }, isPremium) });
    }),
    (async () => {
      if (current.report) return;
      const items = current.answers.map((answer) => item(answer.question, answer.heard));
      const report = await post<Report>("analyze", { part: "report", nativeLanguage, easy: (current.mock ? relevelled(current.level, current.mock.relevel) : current.level) <= 2, items }, isPremium);
      keep((from) => ({ ...from, report }));
    })(),
  ]);
  return current;
}

export async function compareAgain(question: Question, first: Heard, second: Heard, input: { nativeLanguage: string; isPremium: boolean }): Promise<AgainNotes> {
  return post<AgainNotes>("analyze", { part: "again", nativeLanguage: input.nativeLanguage, items: [item(question, first), item(question, second)] }, input.isPremium);
}
