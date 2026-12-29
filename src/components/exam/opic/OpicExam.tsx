"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ExamFrame, NextButton, PlainButton } from "@/components/exam/opic/ExamParts";
import { QuestionScreen } from "@/components/exam/opic/QuestionScreen";
import { QuestionDetail, QuestionRows, RangeCard, kindName } from "@/components/exam/opic/Result";
import { DeviceScreen, LevelScreen } from "@/components/exam/opic/Setup";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { usePremium } from "@/contexts/PremiumContext";
import type { UICopy } from "@/lib/copy";
import { gradeRange } from "@/lib/exam/opic/analysis";
import { OpicLimit, analyzeAttempt, compareAgain, hear } from "@/lib/exam/opic/client";
import { pickDiagnosis, type Level } from "@/lib/exam/opic/diagnosis";
import { KEEP_ATTEMPTS, loadAttempts, removeAttempt, saveAttempt, type Attempt } from "@/lib/exam/opic/store";
import type { Recording } from "@/lib/exam/opic/recorder";

/**
 * 오픽 — 짧은 진단: 난이도 → 기기 점검 → 다섯 문항 → 답안 분석 → 문항별 결과·다시 말하기.
 * 녹음·답·분석은 이 폰에만(lib/exam/opic/store.ts). 이 화면들에는 광고가 없다.
 */

type Screen =
  | { at: "home" }
  | { at: "level" }
  | { at: "device"; level: Level }
  | { at: "question"; index: number }
  | { at: "end" }
  | { at: "result" }
  | { at: "detail"; index: number }
  | { at: "again"; index: number };

type Work = null | "busy" | "failed" | "limit";

export function OpicExam({ ui, locale, onClose }: { ui: UICopy; locale: string; onClose: () => void }) {
  const { isPremium } = usePremium();
  const [screen, setScreen] = useState<Screen>({ at: "home" });
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [work, setWork] = useState<Work>(null);
  const [comparing, setComparing] = useState<{ index: number; state: "busy" | "failed" | "limit"; recording: Recording } | null>(null);
  const [asking, setAsking] = useState(false);
  /** 지금 진단의 최신 값 — 문항을 넘기는 동안 뒤에서 받아쓴 결과가 서로 덮지 않게. */
  const latest = useRef<Attempt | null>(null);
  const hearing = useRef<Promise<void>[]>([]);
  const running = useRef(false);

  useEffect(() => {
    let gone = false;
    void loadAttempts().then((list) => {
      if (!gone) setAttempts(list);
    });
    return () => {
      gone = true;
    };
  }, []);

  const keep = (next: Attempt, save = true) => {
    // 지운 진단이나 다른 진단을 연 뒤에 늦게 온 결과는 화면을 바꾸지 않는다.
    if (latest.current?.id === next.id) {
      latest.current = next;
      setAttempt(next);
    }
    if (save) {
      setAttempts((list) => [next, ...(list ?? []).filter((one) => one.id !== next.id)].sort((a, b) => b.at - a.at).slice(0, KEEP_ATTEMPTS));
      void saveAttempt(next);
    }
  };
  const change = (index: number, patch: Partial<Attempt["answers"][number]>, save: boolean) => {
    const from = latest.current;
    if (from) keep({ ...from, answers: from.answers.map((answer, at) => (at === index ? { ...answer, ...patch } : answer)) }, save);
  };
  const openAttempt = (next: Attempt) => {
    latest.current = next;
    setAttempt(next);
    setComparing(null);
    setWork(null);
  };

  const begin = (level: Level) => {
    const recent = (attempts ?? []).slice(0, 4).flatMap((one) => one.answers.map((answer) => answer.question.id));
    const at = Date.now();
    hearing.current = [];
    openAttempt({ id: `opic-${at}`, at, level, report: null, answers: pickDiagnosis(level, recent).map((question) => ({ question, recording: null, heard: null, notes: null })) });
    setScreen({ at: "question", index: 0 });
  };

  const answered = (index: number, recording: Recording | null) => {
    const id = latest.current?.id;
    const last = index + 1 >= (latest.current?.answers.length ?? 0);
    // 끝까지 풀어야 저장한다 — 그만두면 남기지 않는다.
    change(index, { recording }, last);
    // 다음 문항을 듣는 동안 앞 답을 받아쓴다. 실패는 분석할 때 다시.
    hearing.current.push(
      hear(recording, isPremium).then(
        (heard) => {
          if (latest.current?.id === id) change(index, { heard }, latest.current!.answers.every((one, at) => at === index || one.recording || one.heard));
        },
        () => undefined,
      ),
    );
    setScreen(last ? { at: "end" } : { at: "question", index: index + 1 });
  };

  const analyze = async () => {
    if (!latest.current || running.current) return;
    running.current = true;
    const id = latest.current.id;
    setWork("busy");
    let outcome: Work = null;
    try {
      await Promise.all(hearing.current);
      if (latest.current?.id !== id) return;
      await analyzeAttempt(latest.current, { nativeLanguage: locale, isPremium, save: (next) => keep(next) });
    } catch (error) {
      outcome = error instanceof OpicLimit ? "limit" : "failed";
    } finally {
      running.current = false;
    }
    if (latest.current?.id !== id) return;
    setWork(outcome);
    if (!outcome) setScreen({ at: "result" });
  };

  const againDone = async (index: number, recording: Recording | null) => {
    setScreen({ at: "detail", index });
    const from = latest.current;
    const answer = from?.answers[index];
    if (!from || !answer?.heard || !recording) return;
    const same = () => latest.current?.id === from.id;
    setComparing({ index, state: "busy", recording });
    try {
      const heard = await hear(recording, isPremium);
      const notes = await compareAgain(answer.question, answer.heard, heard, { nativeLanguage: locale, isPremium });
      if (!same()) return;
      change(index, { again: { recording, heard, notes } }, true);
      setComparing(null);
    } catch (error) {
      if (same()) setComparing({ index, state: error instanceof OpicLimit ? "limit" : "failed", recording });
    }
  };

  const goHome = () => {
    setAsking(false);
    latest.current = null;
    setAttempt(null);
    setWork(null);
    setScreen({ at: "home" });
  };

  const total = attempt?.answers.length ?? 0;
  let body: ReactNode;
  if (screen.at === "level") {
    body = <LevelScreen ui={ui} start={attempts?.[0]?.level ?? null} onPick={(level) => setScreen({ at: "device", level })} onClose={goHome} />;
  } else if (screen.at === "device") {
    body = <DeviceScreen ui={ui} onReady={() => begin(screen.level)} onClose={goHome} />;
  } else if (screen.at === "question" && attempt) {
    body = (
      <QuestionScreen
        key={`${attempt.id}-${screen.index}`}
        ui={ui}
        text={attempt.answers[screen.index]!.question.text}
        n={screen.index + 1}
        total={total}
        title={`Question ${screen.index + 1} of ${total}`}
        onNext={(recording) => answered(screen.index, recording)}
        onClose={() => setAsking(true)}
      />
    );
  } else if (screen.at === "again" && attempt) {
    body = (
      <QuestionScreen
        key={`${attempt.id}-again-${screen.index}`}
        ui={ui}
        text={attempt.answers[screen.index]!.question.text}
        title={ui.opicAgain}
        onNext={(recording) => void againDone(screen.index, recording)}
        onClose={() => setScreen({ at: "detail", index: screen.index })}
      />
    );
  } else if (screen.at === "end" && attempt) {
    const heardCount = attempt.answers.filter((answer) => answer.heard).length;
    const label = work === "failed" ? ui.opicFailed : work === "limit" ? ui.opicLimit : heardCount < total ? ui.opicHearing.replace("{n}", String(heardCount)).replace("{m}", String(total)) : ui.opicAnalyzing;
    body = (
      <ExamFrame
        title={ui.examOpic}
        footer={
          <>
            <PlainButton disabled={work === "busy"} onClick={goHome}>{ui.guideClose}</PlainButton>
            <NextButton label={work === "failed" ? ui.opicRetry : ui.opicAnalyze} disabled={work === "busy" || work === "limit"} onClick={() => void analyze()} />
          </>
        }
      >
        <h2 className="text-heading font-bold">{ui.opicEnd}</h2>
        {work ? (
          <p role="status" data-opic-work={work} className={`text-chat ${work === "busy" ? "animate-pulse motion-reduce:animate-none" : ""}`}>
            {label}
          </p>
        ) : null}
      </ExamFrame>
    );
  } else if ((screen.at === "result" || screen.at === "detail") && attempt) {
    const detail = screen.at === "detail" ? screen.index : null;
    body = (
      <Plain
        key={detail === null ? "result" : `detail-${detail}`}
        title={detail === null ? ui.opicQuick : `${detail + 1}. ${kindName(ui, attempt.answers[detail]!.question.kind, attempt.level <= 2)}`}
        back={ui.guideClose}
        onBack={detail === null ? goHome : () => setScreen({ at: "result" })}
        inner={detail !== null}
      >
        {detail === null ? (
          <>
            <RangeCard ui={ui} attempt={attempt} />
            <QuestionRows ui={ui} attempt={attempt} onOpen={(index) => setScreen({ at: "detail", index })} />
            <button
              type="button"
              onClick={() => {
                void removeAttempt(attempt.id);
                setAttempts((list) => (list ?? []).filter((one) => one.id !== attempt.id));
                goHome();
              }}
              className="min-h-11 self-center px-4 text-note text-slate-400"
            >
              {ui.delete}
            </button>
          </>
        ) : (
          <QuestionDetail
            ui={ui}
            attempt={attempt}
            index={detail}
            comparing={comparing?.index === detail ? comparing.state : null}
            onRetry={() => void (comparing && againDone(comparing.index, comparing.recording))}
            onStuck={(stuck) => change(detail, { stuck }, true)}
            onAgain={() => setScreen({ at: "again", index: detail })}
          />
        )}
      </Plain>
    );
  } else {
    body = (
      <Plain title={ui.examOpic} back={ui.guideClose} onBack={onClose}>
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-title font-semibold text-ink">{ui.opicQuick}</h2>
            <p className="text-note text-slate-300">{ui.opicQuickMeta}</p>
          </div>
          <button type="button" data-opic-start disabled={!attempts} onClick={() => setScreen({ at: "level" })} className="min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-60">
            {ui.fcStart}
          </button>
        </section>
        {attempts?.length ? (
          <ul className="flex flex-col gap-2">
            {attempts.map((one) => (
              <li key={one.id}>
                <button
                  type="button"
                  data-opic-past
                  onClick={() => {
                    openAttempt(one);
                    hearing.current = [];
                    setScreen({ at: one.report ? "result" : "end" });
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-start hover:bg-white/5"
                >
                  <span className="min-w-0 flex-1 text-body text-slate-300">{new Date(one.at).toLocaleDateString(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  <span dir="ltr" className="text-chat font-semibold text-ink">{one.report ? gradeRange(one.report) : ui.opicAnalyze}</span>
                  <span aria-hidden className="text-title text-slate-400 rtl:rotate-180">›</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </Plain>
    );
  }

  return (
    <FullScreenLayer>
      {body}
      {asking ? (
        <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div role="alertdialog" aria-modal="true" aria-labelledby="opic-quit" className="flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-exam-paper p-5 text-exam-ink">
            <p id="opic-quit" className="text-chat font-semibold">{ui.opicQuitAsk}</p>
            <div className="flex gap-2">
              <PlainButton className="flex-1" onClick={goHome}>{ui.opicQuit}</PlainButton>
              <PlainButton className="flex-1" onClick={() => setAsking(false)}>{ui.opicKeepGoing}</PlainButton>
            </div>
          </div>
        </div>
      ) : null}
    </FullScreenLayer>
  );
}

/** 시험 밖 화면(시작·결과) — 앱의 어두운 바탕. */
function Plain({ title, back, onBack, inner = false, children }: { title: string; back: string; onBack: () => void; /** 한 겹 안 — ✕ 대신 ‹. */ inner?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <header className="flex min-h-13 shrink-0 items-center gap-2 border-b border-line px-2 pt-[env(safe-area-inset-top)]">
        <button type="button" aria-label={back} title={back} onClick={onBack} className="flex size-11 items-center justify-center text-title text-ink">
          <span aria-hidden className={inner ? "rtl:rotate-180" : ""}>{inner ? "‹" : "✕"}</span>
        </button>
        <h1 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">{children}</div>
      </div>
    </div>
  );
}
