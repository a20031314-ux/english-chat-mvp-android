import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { Cast } from "@/lib/roleplay/cast";
import { castOf, readMadeScenes, saveMadeScenes, type MyTutor } from "./myTutors.ts";
import { hasReadyScenes, loadReady, readyScenes } from "./ready.ts";
import type { TutorScene } from "./scenes.ts";

type Answer = { ok: true; scenes?: TutorScene[] } | { ok: false; why: "refused" | "offline" };

async function askCast(cast: Cast, more: Record<string, unknown>, isPremium: boolean): Promise<Answer> {
  try {
    const response = await fetch(apiUrl("/api/roleplay/cast"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...entitlementHeaders(isPremium) },
      body: JSON.stringify({ cast, ...more }),
    });
    if (response.status === 422) return { ok: false, why: "refused" };
    if (!response.ok) return { ok: false, why: "offline" };
    return (await response.json()) as Answer;
  } catch {
    return { ok: false, why: "offline" };
  }
}

/** 직접 적은 글을 써도 되는지 — 저장하기 전에. */
export async function checkTutor(tutor: MyTutor, isPremium: boolean): Promise<Answer> {
  const cast = castOf(tutor);
  return cast ? askCast(cast, {}, isPremium) : { ok: true };
}

/** 이 튜터와 있을 법한 상황 — 넣어 둔 것이 있으면 그것, 없으면 서버가 만들고 이 폰에 남긴다. */
export async function scenesFor(tutor: MyTutor, locale: string, isPremium: boolean): Promise<TutorScene[] | "refused" | "offline"> {
  if (hasReadyScenes(locale, tutor.lang)) {
    try {
      const ready = readyScenes(await loadReady(), tutor);
      if (ready?.length) return ready;
    } catch {
      return "offline";
    }
  }
  const key = [locale, tutor.lang, tutor.name, tutor.type, tutor.role, tutor.job, tutor.me, tutor.about].join("|");
  const kept = readMadeScenes(tutor.id, key);
  if (kept) return kept;
  const cast: Cast = castOf(tutor) ?? { name: tutor.name, role: "", me: "", traits: [], about: "" };
  const answer = await askCast(cast, { scenes: true, language: tutor.lang, locale }, isPremium);
  if (!answer.ok) return answer.why;
  if (!answer.scenes?.length) return "offline";
  saveMadeScenes(tutor.id, key, answer.scenes);
  return answer.scenes;
}
