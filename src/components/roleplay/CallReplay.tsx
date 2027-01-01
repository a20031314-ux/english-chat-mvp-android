"use client";

import { ACT_BUTTON, CALL_BUTTON, GoRow, ICON_BUTTON, IconButton, LineIcon } from "@/components/Controls";
import { useEffect, useRef, useState } from "react";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { RightWithChanges, SaidWithMistakes } from "@/components/RoleplayReview";
import { LineGrade } from "@/components/studyMap/LineParts";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import { chatPartnerForLanguage, tutorVoice, type TutorGender } from "@/lib/chatPartner";
import type { UICopy } from "@/lib/copy";
import { coerceLanguageCode, learningLanguageSpeechTag, type LearningLanguageCode } from "@/lib/learningLanguages";
import { fetchPractice } from "@/lib/roleplay/listen";
import { justTalkId } from "@/lib/roleplay/justTalk";
import {
  blanked,
  freshPieces,
  keepReplay,
  noteReplayResult,
  parseReplay,
  pieceSaid,
  replayable,
  replayFor,
  wholeLineOf,
  wholeSaid,
  type ReplayLine,
  type ReplayScene,
  type StoredReplay,
} from "@/lib/roleplay/replay";
import type { TranscriptLine } from "@/lib/roleplay/review";
import { sayLine } from "@/lib/speech/sayLine";
import { playTts } from "@/lib/ttsPlayer";
import { useTutorGender } from "@/lib/tutorGender";

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}


async function fetchScenes(input: {
  scenarioId: string;
  said: readonly TranscriptLine[];
  nativeLanguage: string;
  level: number;
  isPremium: boolean;
}): Promise<ReplayScene[]> {
  try {
    const response = await fetch(apiUrl("/api/roleplay/replay"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...entitlementHeaders(input.isPremium) },
      body: JSON.stringify({
        scenarioId: input.scenarioId,
        nativeLanguage: input.nativeLanguage,
        level: input.level,
        lines: input.said
          .filter((line) => line.text.trim() && line.text.trim() !== "…")
          .map((line) => ({ who: line.who, text: line.text, ...(line.who === "learner" && (line.better || line.meant) ? { better: line.better || line.meant } : {}) })),
      }),
    });
    if (!response.ok) return [];
    const body = (await response.json()) as { scenes?: unknown };
    return parseReplay(body);
  } catch {
    return [];
  }
}

/**
 * 끝난 통화 화면·돌아보기의 이렇게도 말할 수 있었어요(lib/roleplay/replay.ts, 2026-11-08).
 * 눌러야 장면을 만들고, 받은 장면은 이 폰에만.
 * 🎭는 Room 게임과 겹쳐 쓰지 않는다(2026-11-08).
 */
export function CallReplay({
  ui,
  language,
  locale,
  scenarioId,
  callId,
  said,
  level,
  isPremium,
  gender,
  voice: ownVoice,
}: {
  ui: UICopy;
  language: string;
  locale: LearningLanguageCode;
  scenarioId: string;
  callId: string;
  said: readonly TranscriptLine[];
  level: number;
  isPremium: boolean;
  gender?: TutorGender;
  voice?: string;
}) {
  const [stored, setStored] = useState<StoredReplay | null>(() => (callId ? replayFor(storage(), language, callId) : null));
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const asked = useRef(false);
  const canMake = Boolean(callId) && replayable(said);

  const make = async () => {
    if (asked.current || !canMake) return;
    asked.current = true;
    setLoading(true);
    setFailed(false);
    const scenes = freshPieces(await fetchScenes({ scenarioId, said, nativeLanguage: locale, level, isPremium }), said);
    setLoading(false);
    if (!scenes.length) {
      setFailed(true);
      asked.current = false;
      return;
    }
    const row: StoredReplay = { callId, scenes, results: {}, at: Date.now() };
    keepReplay(storage(), language, row);
    setStored(row);
  };

  if (!canMake && !stored) return null;

  const scene = stored?.scenes[0];
  // 만든 것이 없으면 만들어서 바로 연다. 이 폰의 옛 기록(장면 둘)은 첫 장면만.
  const open = async () => {
    if (!stored) await make();
    setPlaying(true);
  };
  return (
    <>
      <GoRow
        label={loading ? ui.replayMaking : failed ? ui.roleplayPracticeRetry : ui.replaySim}
        learned={scene && stored.results[scene.kind] ? ui.learnedMark : undefined}
        data-call-replay={stored ? "ready" : loading ? "making" : "idle"}
        onClick={() => void open()}
      />
      {playing && stored && scene ? (
        <ReplayPlayer
          ui={ui}
          language={language}
          locale={locale}
          scene={scene}
          gender={gender}
          voice={ownVoice}
          isPremium={isPremium}
          onDone={(result) => {
            const next = noteReplayResult(storage(), language, stored.callId, scene.kind, { ...result, at: Date.now() });
            if (next) setStored(next);
          }}
          onClose={() => setPlaying(false)}
        />
      ) : null}
    </>
  );
}

type Step = { at: number } | { at: "whole" } | { at: "end" };

/**
 * 장면 하나: 튜터 줄을 듣고, 내 차례엔 앱 언어 뜻 + 바뀐 조각만 빈칸 → 🎙 말하면 받아쓰기(모델 판단 없음) → 맞음/정답 줄 소리 →
 * 다 끝나면 마지막에 뜻만 보고 한 줄 전체. 차례마다 한 번(다시 쓰기 없음, 대본과 같은 규칙). 마이크가 없으면 ⌨ 쓰기.
 */
function ReplayPlayer({
  ui,
  language,
  locale,
  scene,
  gender,
  voice: ownVoice,
  isPremium,
  onDone,
  onClose,
}: {
  ui: UICopy;
  language: string;
  locale: LearningLanguageCode;
  scene: ReplayScene;
  gender?: TutorGender;
  voice?: string;
  isPremium: boolean;
  onDone: (result: { ok: number; of: number; whole: boolean }) => void;
  onClose: () => void;
}) {
  const code = coerceLanguageCode(language);
  const tag = learningLanguageSpeechTag(code);
  const chosen = useTutorGender(language);
  const partner = chatPartnerForLanguage(language, gender ?? chosen);
  const voice = ownVoice ?? tutorVoice(language, partner.gender);
  const whole = wholeLineOf(scene);
  const [step, setStep] = useState<Step>({ at: 0 });
  // note: 맞지 않은 줄의 까닭 한 줄(앱 언어, practice 판단 — 사용자 2026-11-26 "어떤 부분이 틀리고 어색한지 불분명, 설명도 없고"). null = 받는 중.
  const [answers, setAnswers] = useState<Record<string, ReplayAnswer>>({});
  const [listening, setListening] = useState(false);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const reported = useRef(false);

  const index = typeof step.at === "number" ? step.at : -1;
  const line: ReplayLine | null = index >= 0 ? scene.lines[index] ?? null : null;
  const shown = index >= 0 ? scene.lines.slice(0, index + 1) : scene.lines;
  const answerKey = step.at === "whole" ? "whole" : String(index);
  const answer = answers[answerKey];

  // 튜터 줄은 나오면 소리로, 그다음 내 차례로.
  useEffect(() => {
    if (!line || line.who !== "tutor") return;
    let alive = true;
    void playTts(line.text, tag, voice).finally(() => {
      if (alive) setStep(index + 1 < scene.lines.length ? { at: index + 1 } : whole ? { at: "whole" } : { at: "end" });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (step.at !== "end" || reported.current) return;
    reported.current = true;
    const mine = scene.lines.map((one, at) => (one.who === "me" ? answers[String(at)] : null)).filter(Boolean);
    onDone({ ok: mine.filter((one) => one!.ok).length, of: mine.length, whole: Boolean(answers.whole?.ok) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.at]);

  const target = step.at === "whole" ? whole : line?.who === "me" ? line : null;
  const judge = (heard: string, typed: boolean) => {
    if (!target) return;
    const ok = step.at === "whole" || !target.piece ? wholeSaid(target.text, heard, typed) : typed ? wholeSaid(target.text, fillTyped(target, heard), true) : pieceSaid(target.piece, heard);
    const said = typed && target.piece && step.at !== "whole" ? fillTyped(target, heard) : heard;
    const key = answerKey;
    setAnswers((current) => ({ ...current, [key]: { heard: said, ok, typed, ...(ok ? {} : { note: null }) } }));
    void playTts(target.text, tag, voice);
    if (ok) return;
    // 틀린 줄은 무엇이 다른지·왜를 한 줄로(앱 언어). 판단이 "괜찮음"이면 ✓로 바꾼다(받아쓰기 탓·같은 뜻 다른 꼴).
    // 뜻(앱 언어)·바로 앞 튜터 말과 함께 — 맞음 / 맞지만 어색함(통과, 더 자연스러운 말) / 틀림(문법·뜻)으로(practice.ts ownWordsPrompt).
    const at = step.at === "whole" ? scene.lines.indexOf(target) : index;
    const before = [...scene.lines.slice(0, Math.max(0, at))].reverse().find((one) => one.who === "tutor")?.text ?? "";
    void fetchPractice({ scenarioId: justTalkId(code), target: target.text, heard: said, nativeLanguage: locale, isPremium, typed, meaning: target.meaning, before })
      .then((practice) =>
        setAnswers((current) => {
          const row = current[key];
          if (!row) return current;
          const better = practice?.better?.trim() ?? "";
          return {
            ...current,
            [key]: {
              ...row,
              ok: Boolean(practice?.good),
              note: practice?.note ?? "",
              ...(practice?.verdict ? { verdict: practice.verdict } : {}),
              ...(better ? { better } : {}),
            },
          };
        }),
      )
      .catch(() => setAnswers((current) => (current[key] ? { ...current, [key]: { ...current[key]!, note: "" } } : current)));
  };

  const speak = async () => {
    if (!target || listening) return;
    setListening(true);
    const { heard } = await sayLine(target.text, { targetLanguage: code, nativeLanguage: locale, isPremium, compareOnly: true });
    setListening(false);
    if (!heard.trim()) {
      setTyping(true);
      return;
    }
    judge(heard, false);
  };

  const next = () => {
    setDraft("");
    setTyping(false);
    if (step.at === "whole") return setStep({ at: "end" });
    const after = index + 1;
    if (after < scene.lines.length) return setStep({ at: after });
    setStep(whole ? { at: "whole" } : { at: "end" });
  };

  return (
    <FullScreenLayer>
      <header className="flex min-h-13 shrink-0 items-center border-b border-line ps-4 pe-1 pt-[env(safe-area-inset-top)]" data-replay-player={scene.kind}>
        <h2 className="min-w-0 flex-1 truncate text-title font-bold text-ink">{ui.replaySim}</h2>
        <IconButton name="close" label={ui.billingClose} onClick={onClose} />
      </header>
      <ol className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {shown.map((one, at) => {
          if (one.who === "tutor") {
            return (
              <li key={at} className="me-8 flex">
                <p dir="auto" className="rounded-2xl bg-surface-raised px-3 py-2 text-chat leading-relaxed text-ink">{one.text}</p>
              </li>
            );
          }
          const done = answers[String(at)];
          // 한 줄 전체로 차례엔 그 줄의 답을 위에서 가린다(바로 위 초록 줄을 읽으면 끝 — 2026-11-08 점검 easy-leak).
          const hide = step.at === "whole" && !answers.whole && whole === one;
          return (
            <li key={at} className="ms-8 rounded-2xl bg-white/10 px-3 py-2">
              <p className="text-note text-slate-400">{one.meaning}</p>
              {hide ? (
                <p className="mt-1 text-chat text-slate-400">…</p>
              ) : done ? (
                <AnswerView ui={ui} target={one.text} answer={done} />
              ) : (
                <p dir="auto" className="mt-1 text-chat text-ink">{blanked(one) ?? "…"}</p>
              )}
            </li>
          );
        })}
        {step.at === "whole" && whole ? (
          <li className="flex flex-col gap-1 pt-4" data-replay-whole>
            <p className="text-note text-slate-400">{ui.replayWhole}</p>
            <p className="text-title leading-relaxed text-ink">{whole.meaning}</p>
            {answer ? <AnswerView ui={ui} target={whole.text} answer={answer} /> : null}
          </li>
        ) : null}
        {step.at === "end" ? (
          <li className="py-4" data-replay-end>
            {/* 끝난 자리의 네이티브 하나 — 맞은 수는 세지 않는다. 닫기는 위의 ✕ 하나. */}
            <NativeAdSlot feedId="results" slotKey={`replay-end-${scene.kind}`} spaced />
          </li>
        ) : null}
      </ol>
      <div className={step.at === "end" ? "hidden" : "shrink-0 border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3"}>
        {target && !answer ? (
          typing ? (
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (draft.trim()) judge(draft, true);
              }}
            >
              <input
                dir="auto"
                autoFocus
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                aria-label={ui.replayType}
                className="min-h-12 min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-chat text-ink"
              />
              <button type="submit" aria-label={ui.askSend} className={ICON_BUTTON}>
                <LineIcon name="send" />
              </button>
            </form>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                data-replay-say
                onClick={() => void speak()}
                disabled={listening}
                className={CALL_BUTTON}
              >
                {listening ? ui.roleplayPracticeListening : ui.quizKindSay}
              </button>
              <IconButton data-replay-type name="keyboard" label={ui.replayType} onClick={() => setTyping(true)} />
            </div>
          )
        ) : answer ? (
          <button type="button" data-replay-next onClick={next} className={ACT_BUTTON}>
            {ui.scriptNext}
          </button>
        ) : null}
      </div>
    </FullScreenLayer>
  );
}

type ReplayAnswer = {
  heard: string;
  ok: boolean;
  typed: boolean;
  /** 까닭 한 줄(앱 언어). null = 받는 중, "" = 없음. */
  note?: string | null;
  verdict?: "natural" | "awkward" | "wrong";
  /** 내 말을 고친(더 자연스러운) 한 줄 — 대본 줄과 다를 때 보인다. */
  better?: string;
};

/**
 * 말한(쓴) 줄의 결과(사용자 2026-11-26 "어떤 부분이 틀리고 어색한지 불분명, 설명도 없고"):
 * 대본 그대로면 ✓. 아니면 판단(뜻·앞 튜터 말과 함께)을 받아 — 맞음/어색함이면 내 말 + 수업 말하기와 같은 LineGrade(✓ 자연스러워요 · △ 어색해요 + 더 자연스러운 말),
 * 틀림이면 ① 바른 문장(놓친·바뀐 곳만 초록 굵게) ② 내가 한 말(틀린 낱말 빨간 취소선·빠진 자리 ‸ — 통화 고친 말과 같은 모양, 연결 correction-view)
 * ③ 까닭 한 줄(앱 언어). 괄호로 엇갈린 낱말 맞추기는 안 씀.
 */
function AnswerView({ ui, target, answer }: { ui: UICopy; target: string; answer: ReplayAnswer }) {
  const note =
    answer.note === null ? (
      <p aria-hidden className="mt-2 text-note text-slate-400">…</p>
    ) : answer.note ? (
      <p className="mt-2 text-note leading-relaxed text-slate-200" data-replay-note>{answer.note}</p>
    ) : null;
  if (answer.ok) {
    // 판단으로 통과한 내 말(대본과 다름): 내 말 + 수업 말하기와 같은 표시(✓ 자연스러워요 · △ 어색해요 + 더 자연스러운 말, 연결 say-grade).
    if (answer.verdict && answer.heard.trim()) {
      return (
        <>
          <p dir="auto" className="mt-1 text-chat text-good">{answer.heard}</p>
          <LineGrade ui={ui} exact={false} unclear={[]} typed={answer.typed} practice={{ good: true, note: answer.note ?? "", verdict: answer.verdict, ...(answer.better ? { better: answer.better } : {}) }} />
          <p dir="auto" className="mt-1 text-note text-slate-400">{target}</p>
          {note}
        </>
      );
    }
    // 맞은 줄은 내가 한 말을 보이고, 대본과 다르면 대본은 아래 작게(체감 점검 2026-11-27 — 내 말 대신 모범 문장만 보여 맞게 말한 줄 앎).
    const mine = answer.heard.trim();
    const differs = Boolean(mine) && mine.toLocaleLowerCase() !== target.trim().toLocaleLowerCase();
    return (
      <>
        <p dir="auto" className="mt-1 text-chat text-good">✓ {differs ? mine : target}</p>
        {differs ? <p dir="auto" className="mt-1 text-note text-slate-400">{target}</p> : null}
        {note}
      </>
    );
  }
  // 고친 말이 대본 줄과 다르면(내 말에 더 가까운 바른 꼴) 그걸 바른 문장으로.
  const right = answer.better && answer.verdict === "wrong" ? answer.better : target;
  // 취소선은 내 말을 고친 문장(better)과 맞댈 때만 — 대본 줄과 맞대면 맞는 다른 말(I am ↔ I'm)까지 빨갛고(민지 166),
  // 가나로 한 말과 한자 문장(きょう ↔ 今日)은 낱말로 맞댈 수 없어 같은 말도 빨갛다(준호 128).
  const kanaVsHan = !/\p{Script=Han}/u.test(answer.heard) && /\p{Script=Han}/u.test(right);
  const mark = right !== target && !kanaVsHan;
  return (
    <>
      <p dir="auto" className="mt-1 text-chat text-slate-100" data-replay-right>
        {mark ? <RightWithChanges said={answer.heard} right={right} /> : right}
      </p>
      <div className="mt-2" data-replay-said>
        <p className="text-note text-slate-400">{answer.typed ? ui.reviewMySentence : ui.roleplayPracticeHeard}</p>
        <p dir="auto" className="mt-1 text-chat text-slate-200">
          {mark ? <SaidWithMistakes said={answer.heard} right={right} /> : answer.heard}
        </p>
      </div>
      {note}
    </>
  );
}

/** 빈칸에 쓴 말을 줄에 넣는다(쓰기로 답할 때 — 빈칸만 써도, 줄 전체를 써도). */
function fillTyped(line: Extract<ReplayLine, { who: "me" }>, typed: string): string {
  if (!line.piece) return typed;
  const word = typed.trim();
  if ([...word].length >= [...line.text].length * 0.8) return word;
  const at = line.text.indexOf(line.piece);
  return `${line.text.slice(0, at)}${word}${line.text.slice(at + line.piece.length)}`;
}
