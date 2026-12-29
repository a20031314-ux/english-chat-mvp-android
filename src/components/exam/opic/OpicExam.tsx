"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { DrillSetup } from "@/components/exam/opic/Drill";
import { ExamFrame, NextButton, PlainButton } from "@/components/exam/opic/ExamParts";
import { Announce, BeginScreen, RelevelScreen, SurveyScreen } from "@/components/exam/opic/Mock";
import { QuestionScreen } from "@/components/exam/opic/QuestionScreen";
import { QuestionDetail, QuestionRows, RangeCard, kindName } from "@/components/exam/opic/Result";
import { DeviceScreen, LevelScreen } from "@/components/exam/opic/Setup";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { usePremium } from "@/contexts/PremiumContext";
import type { UICopy } from "@/lib/copy";
import { gradeRange } from "@/lib/exam/opic/analysis";
import { OpicLimit, analyzeAttempt, compareAgain, hear, loadWeights } from "@/lib/exam/opic/client";
import { pickDiagnosis, type Level } from "@/lib/exam/opic/diagnosis";
import { pickDrill, type DrillPick } from "@/lib/exam/opic/drill";
import { EXAM_MS, RELEVEL_AFTER, SAMPLE_QUESTION, mockQuestions, planMock, relevelled, replanMock, topicOfQuestion, type MockInput, type MockPlan, type Relevel, type Weights } from "@/lib/exam/opic/mock";
import { KEEP_ATTEMPTS, loadAttempts, removeAttempt, saveAttempt, type Attempt } from "@/lib/exam/opic/store";
import type { Recording } from "@/lib/exam/opic/recorder";
import { surveyTopics } from "@/lib/exam/opic/survey";

/**
 * 오픽 — 실전 모의고사: 설문 → 난이도 → 기기 점검 → 연습 문항 → 시작 안내 → 40분 본시험(7번 뒤 난이도 다시 고르기).
 * 짧은 진단: 난이도 → 기기 점검 → 다섯 문항. 골라 연습: 유형·주제 고르기 → 난이도 → 고른 문항. 모두 끝나면 답안 분석 → 문항별 결과·다시 말하기.
 * 녹음·답·분석은 이 폰에만(lib/exam/opic/store.ts). 이 화면들에는 광고가 없다.
 */

type Screen =
  | { at: "home" }
  | { at: "survey" }
  | { at: "drill"; start: DrillPick; weights: Weights }
  /** survey가 있으면 모의고사, drill이 있으면 골라 연습, 없으면 짧은 진단. */
  | { at: "level"; survey?: string[]; drill?: { pick: DrillPick; weights: Weights } }
  | { at: "device"; level: Level; survey?: string[] }
  | { at: "sample"; level: Level; survey: string[] }
  | { at: "begin"; level: Level; survey: string[] }
  | { at: "question"; index: number }
  | { at: "relevel" }
  /** 방금 끝난 시험이면 안내 음성, 40분이 지나 끝났으면 그렇게. */
  | { at: "end"; just?: "done" | "time" }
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
  /** 보는 중인 모의고사의 설계와 끝나는 시각. 진단이면 null. */
  const exam = useRef<{ plan: MockPlan; input: MockInput } | null>(null);
  const [endAt, setEndAt] = useState<number | null>(null);
  const weights = useRef<Promise<Weights> | null>(null);
  const [starting, setStarting] = useState(false);
  useKeepAwake(screen.at === "question" || screen.at === "relevel" || screen.at === "again");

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
    exam.current = null;
    setEndAt(null);
    const recent = (attempts ?? []).slice(0, 4).flatMap((one) => one.answers.map((answer) => answer.question.id));
    const at = Date.now();
    hearing.current = [];
    openAttempt({ id: `opic-${at}`, at, level, report: null, answers: pickDiagnosis(level, recent).map((question) => ({ question, recording: null, heard: null, notes: null })) });
    setScreen({ at: "question", index: 0 });
  };

  const beginMock = async (level: Level, survey: string[]) => {
    if (starting) return;
    setStarting(true);
    const table = await (weights.current ??= loadWeights());
    setStarting(false);
    const mocks = (attempts ?? []).filter((one) => one.mock);
    const input: MockInput = {
      level,
      survey: surveyTopics(survey),
      weights: table,
      avoidTopics: mocks.slice(0, 2).flatMap((one) => one.answers.map((answer) => topicOfQuestion(answer.question.id))),
      avoid: mocks.slice(0, 8).flatMap((one) => one.answers.map((answer) => answer.question.id)),
    };
    const plan = planMock(input);
    const at = Date.now();
    hearing.current = [];
    exam.current = { plan, input };
    setEndAt(at + EXAM_MS);
    openAttempt({ id: `opic-${at}`, at, level, report: null, mock: { survey, relevel: 0 }, answers: mockQuestions(plan).map((question) => ({ question, recording: null, heard: null, notes: null })) });
    setScreen({ at: "question", index: 0 });
  };

  /** 이미 답한 문항은 두고, 남은 문항만 새 난이도로 바꾼다. */
  const relevel = (change: Relevel) => {
    const from = latest.current;
    if (!from?.mock || !exam.current) return;
    const input = { ...exam.current.input, level: relevelled(from.level, change) };
    const plan = replanMock(exam.current.plan, input);
    const questions = mockQuestions(plan, from.level);
    keep({ ...from, mock: { ...from.mock, relevel: change }, answers: from.answers.map((answer, at) => (at < RELEVEL_AFTER ? answer : { ...answer, question: questions[at]! })) }, false);
    setScreen({ at: "question", index: RELEVEL_AFTER });
  };

  const finish = (just: "done" | "time") => {
    setEndAt(null);
    setAsking(false);
    setScreen({ at: "end", just: latest.current?.mock ? just : undefined });
  };
  // 난이도를 고르는 동안에도 시계는 간다.
  const relevelTimeUp = useEffectEvent(() => {
    if (latest.current) keep(latest.current);
    finish("time");
  });
  useEffect(() => {
    if (screen.at !== "relevel" || endAt === null) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= endAt) relevelTimeUp();
    }, 500);
    return () => window.clearInterval(timer);
  }, [screen.at, endAt]);

  const openDrill = async (kinds: DrillPick["kinds"] | null) => {
    if (starting) return;
    setStarting(true);
    const table = await (weights.current ??= loadWeights());
    setStarting(false);
    const before = attempts?.find((one) => one.drill)?.drill;
    setScreen({ at: "drill", weights: table, start: kinds ? { mode: "only", kinds, topics: [], count: before?.count ?? 5 } : (before ?? { mode: "only", kinds: [], topics: [], count: 5 }) });
  };

  const beginDrill = (level: Level, pick: DrillPick, table: Weights) => {
    const at = Date.now();
    const seen = (attempts ?? []).slice(0, 8).flatMap((one) => one.answers.map((answer) => answer.question.id));
    hearing.current = [];
    exam.current = null;
    setEndAt(null);
    openAttempt({ id: `opic-${at}`, at, level, report: null, drill: pick, answers: pickDrill(pick, level, table, seen).map((question) => ({ question, recording: null, heard: null, notes: null })) });
    setScreen({ at: "question", index: 0 });
  };

  const answered = (index: number, recording: Recording | null, timeUp = false) => {
    const id = latest.current?.id;
    const last = timeUp || index + 1 >= (latest.current?.answers.length ?? 0);
    // 끝까지 풀어야 저장한다 — 그만두면 남기지 않는다.
    // 말하기 전에 시간이 끝난 문항은 넘긴 것이 아니다.
    change(index, { recording, ...(timeUp && !recording ? {} : { reached: true as const }) }, last);
    // 다음 문항을 듣는 동안 앞 답을 받아쓴다. 실패는 분석할 때 다시.
    hearing.current.push(
      hear(recording, isPremium).then(
        (heard) => {
          if (latest.current?.id === id) change(index, { heard }, latest.current!.answers.every((one, at) => at === index || one.recording || one.heard));
        },
        () => undefined,
      ),
    );
    if (last) finish(timeUp ? "time" : "done");
    else setScreen(latest.current?.mock && index + 1 === RELEVEL_AFTER ? { at: "relevel" } : { at: "question", index: index + 1 });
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
    exam.current = null;
    setEndAt(null);
    setAttempt(null);
    setWork(null);
    setScreen({ at: "home" });
  };

  const total = attempt?.answers.length ?? 0;
  let body: ReactNode;
  if (screen.at === "drill") {
    const { weights: table, start } = screen;
    body = (
      <Plain title={ui.opicDrill} back={ui.guideClose} onBack={goHome}>
        <DrillSetup ui={ui} start={start} level={attempts?.[0]?.level ?? 3} weights={table} onNext={(pick) => setScreen({ at: "level", drill: { pick, weights: table } })} />
      </Plain>
    );
  } else if (screen.at === "survey") {
    body = <SurveyScreen ui={ui} start={attempts?.find((one) => one.mock)?.mock?.survey ?? []} onDone={(survey) => setScreen({ at: "level", survey })} onClose={goHome} />;
  } else if (screen.at === "level") {
    body = <LevelScreen ui={ui} start={attempts?.[0]?.level ?? null} onPick={(level) => (screen.drill ? beginDrill(level, screen.drill.pick, screen.drill.weights) : setScreen({ at: "device", level, survey: screen.survey }))} onClose={goHome} />;
  } else if (screen.at === "device") {
    const { level, survey } = screen;
    body = <DeviceScreen ui={ui} onReady={() => (survey ? setScreen({ at: "sample", level, survey }) : begin(level))} onClose={goHome} />;
  } else if (screen.at === "sample") {
    const { level, survey } = screen;
    body = (
      <QuestionScreen
        key="sample"
        ui={ui}
        text={SAMPLE_QUESTION}
        title="Sample Question"
        note={<p className="text-center text-body">{ui.opicSampleNote}</p>}
        onNext={() => setScreen({ at: "begin", level, survey })}
        onClose={goHome}
      />
    );
  } else if (screen.at === "begin") {
    const { level, survey } = screen;
    body = <BeginScreen ui={ui} busy={starting} onStart={() => void beginMock(level, survey)} onClose={goHome} />;
  } else if (screen.at === "relevel") {
    body = <RelevelScreen ui={ui} onPick={relevel} onClose={() => setAsking(true)} />;
  } else if (screen.at === "question" && attempt) {
    body = (
      <QuestionScreen
        key={`${attempt.id}-${screen.index}`}
        ui={ui}
        text={attempt.answers[screen.index]!.question.text}
        n={screen.index + 1}
        total={total}
        title={`Question ${screen.index + 1} of ${total}`}
        endAt={endAt ?? undefined}
        onNext={(recording, timeUp) => answered(screen.index, recording, timeUp)}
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
        {screen.just ? <Announce text="This is the end of the test. Thank you." /> : null}
        <h2 className="text-heading font-bold">{screen.just === "time" ? ui.opicTimeUp : ui.opicEnd}</h2>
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
        title={detail === null ? (attemptName(ui, attempt)) : `${detail + 1}. ${kindName(ui, attempt, detail)}`}
        back={ui.guideClose}
        onBack={detail === null ? goHome : () => setScreen({ at: "result" })}
        inner={detail !== null}
      >
        {detail === null ? (
          <>
            <RangeCard ui={ui} attempt={attempt} onDrill={(kinds) => void openDrill(kinds)} />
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
        <StartCard
          name={ui.opicMock}
          meta={ui.opicMockMeta}
          label={ui.fcStart}
          mark="mock"
          disabled={!attempts}
          onStart={() => {
            weights.current = loadWeights();
            setScreen({ at: "survey" });
          }}
        />
        <StartCard name={ui.opicQuick} meta={ui.opicQuickMeta} label={ui.fcStart} mark="quick" disabled={!attempts} onStart={() => setScreen({ at: "level" })} />
        <StartCard name={ui.opicDrill} meta={ui.opicDrillMeta} label={ui.fcStart} mark="drill" disabled={!attempts || starting} onStart={() => void openDrill(null)} />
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
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-body text-ink">{attemptName(ui, one)}</span>
                    <span className="text-note text-slate-300">{new Date(one.at).toLocaleDateString(locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                  </span>
                  <span dir="ltr" className="text-chat font-semibold text-ink">{!one.report ? ui.opicAnalyze : one.drill ? ui.opicDrillCount.replace("{n}", String(one.answers.length)) : gradeRange(one.report)}</span>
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

function attemptName(ui: UICopy, attempt: Attempt): string {
  return attempt.mock ? ui.opicMock : attempt.drill ? ui.opicDrill : ui.opicQuick;
}

function StartCard({ name, meta, label, mark, disabled, onStart }: { name: string; meta: string; label: string; mark: "mock" | "quick" | "drill"; disabled: boolean; onStart: () => void }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-title font-semibold text-ink">{name}</h2>
        <p className="text-note text-slate-300">{meta}</p>
      </div>
      <button type="button" data-opic-start={mark} disabled={disabled} onClick={onStart} className="min-h-12 rounded-full bg-platinum px-5 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-60">
        {label}
      </button>
    </section>
  );
}

/** 말하는 동안에는 화면을 누르지 않는다 — 폰이 저절로 잠기면 녹음이 끊긴다. 못 켜는 기기에서는 그냥 둔다. */
function useKeepAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let gone = false;
    let lock: WakeLockSentinel | null = null;
    const hold = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock.request("screen").then(
        (held) => {
          if (gone) void held.release();
          else lock = held;
        },
        () => undefined,
      );
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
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
