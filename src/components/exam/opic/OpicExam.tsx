"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { useBillingUi } from "@/components/BillingScreen";
import { DrillSetup } from "@/components/exam/opic/Drill";
import { ExamFrame, NextButton, Plain, PlainButton } from "@/components/exam/opic/ExamParts";
import { FREE_SETS, Announce, BeginScreen, RelevelScreen, SetsScreen, SurveyScreen } from "@/components/exam/opic/Mock";
import { QuestionScreen } from "@/components/exam/opic/QuestionScreen";
import { ResultScreen, ScriptAdvice, baseKindName, kindName } from "@/components/exam/opic/Result";
import { DeviceScreen, LevelButton, LevelScreen } from "@/components/exam/opic/Setup";
import { Study, type OneModel } from "@/components/exam/opic/Study";
import { GoRow, IconButton } from "@/components/Controls";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { purchasesAvailable } from "@/lib/platform";
import { usePremium } from "@/contexts/PremiumContext";
import { maybeShowInterstitial } from "@/lib/ads";
import type { UICopy } from "@/lib/copy";
import type { OpicAccess } from "@/lib/exam/opic/access";
import { gradeRange } from "@/lib/exam/opic/analysis";
import { OpicLimit, OpicPaid, analyzeAttempt, compareAgain, hear, loadAccess, loadWeights, weightsNow } from "@/lib/exam/opic/client";
import { fitLevel, isDrillKind, levelOf, levelsFor, OPIC_GROUPS, oneOf, pickMany, pickOne } from "@/lib/exam/opic/kit";
import { chooseLevel, chosenLevel, levelName } from "@/lib/exam/opic/levels";
import { LEVELS, type Level, type Question } from "@/lib/exam/opic/question";
import { byDay } from "@/lib/exam/days";
import type { ExamKit, ExamNext, ExamScreen } from "@/lib/exam/kit";
import { drillKindOf, type DrillKind, type DrillPick } from "@/lib/exam/opic/drill";
import { onExamRecords } from "@/lib/exam/marks";
import { EXAM_MS, RELEVEL_AFTER, SAMPLE_QUESTION, mockQuestions, planMock, relevelled, replanMock, topicOfQuestion, type MockInput, type MockPlan, type Relevel, type Weights } from "@/lib/exam/opic/mock";
import { analyzed, loadAttempts, removeAttempt, saveAttempt, type Attempt } from "@/lib/exam/opic/store";
import type { Recording } from "@/lib/exam/opic/recorder";
import { MOCK_SETS, setPlan, type MockSet } from "@/lib/exam/opic/sets";
import { surveyTopics } from "@/lib/exam/opic/survey";
import { loadStudy } from "@/lib/exam/opic/models";
import { studiedDay, studiedOn } from "@/lib/studied";

/**
 * 오픽 — 시험 탭(ExamTab)이 여는 전체 화면 넷. 시작하는 곳만 다르고 문항 화면·분석·기록은 하나다.
 * 실전 모의고사: 회차 고르기(sets.ts, 1~3회 무료) → 난이도, 또는 내 설문(유료) → 난이도 → 기기 점검 → 연습 문항 → 시작 안내 → 40분 본시험(7번 뒤 난이도 다시 고르기) → 문항마다 내 녹음과 모범답안. 분석과 예상 등급은 없다(사용자 2027-01-01).
 * 한 문제 연습(문제 카드·유형 하나): 바로 그 문항 → 분석 → 고친 문장 → 다음 문제. 여럿 고르기: 유형·주제 → 난이도 → 3·5·10문항 → 분석.
 * 분석은 유료다(server/opicAccess.ts). 무료는 한 문제를 말한 뒤 내 녹음과 모범답안까지, 4회부터의 모의고사·여럿 고르기·다시 말하기는 요금제 창으로.
 * 모의고사 분석을 빼기 전부터 구독 중인 사람(access.keepsMock)은 구독이 끝날 때까지 모의고사도 분석과 예상 등급을 받는다.
 * 녹음은 이 폰에만, 답·분석은 로그인했으면 계정에도(lib/exam/opic/store.ts). 무료로 한 문제를 말한 뒤 그 끝 화면을 닫을 때만 전면 광고(하루 한 번).
 */

/** 어디로 들어왔나 — 닫으면 past는 목록으로(결과 하나로 바로 왔으면 온 곳으로), 나머지는 시험 탭으로. */
type Entry = { at: "one"; itemId?: string; kind?: DrillKind } | { at: "many" } | { at: "mock" } | { at: "past"; id?: string };

/** 모의고사의 문항이 정해지는 곳 — 정해진 회차(1부터)나 내 설문. */
type MockBy = { set: number } | { survey: string[] };

type Screen =
  /** 지난 기록을 읽는 동안. */
  | { at: "wait" }
  | { at: "past" }
  /** 회차 목록. */
  | { at: "sets" }
  | { at: "survey" }
  | { at: "drill"; start: DrillPick; weights: Weights }
  | { at: "level"; by: MockBy }
  | { at: "device"; level: Level; by: MockBy }
  | { at: "sample"; level: Level; by: MockBy }
  | { at: "begin"; level: Level; by: MockBy }
  | { at: "question"; index: number }
  | { at: "relevel" }
  /** 방금 끝난 시험이면 안내 음성, 40분이 지나 끝났으면 그렇게. */
  | { at: "end"; just?: "done" | "time" }
  | { at: "result"; index: number }
  /** 추천 스크립트 — line이 있으면 그 문장. */
  | { at: "advice"; index: number; line: number | null }
  | { at: "again"; index: number };

type Work = null | "busy" | "failed" | "limit" | "paid";

/** 카드에 보인 문항 — 풀거나 난이도를 바꾸기 전까지 바뀌지 않고, 누르면 이 문항이 나온다. */
let held: Question | null = null;
let heldLevel: Level | null = null;

/** 홈의 오늘의 학습이 정해 둔 질문 — 누르면 이 질문이 나온다. */
export const holdOpic = (question: Question): void => void (held = question);

async function opicNext(): Promise<ExamNext> {
  const attempts = await loadAttempts();
  const level = levelOf(attempts);
  if (!held || heldLevel !== level || attempts.some((one) => one.answers.some((answer) => answer.question.id === held!.id))) held = pickOne(attempts, weightsNow());
  heldLevel = level;
  return { itemId: held.id, typeId: drillKindOf(held.id)! };
}

function OpicExam({ ui, locale, onClose, entry }: ExamScreen & { entry: Entry }) {
  const { isPremium } = usePremium();
  const { askPlan } = useBillingUi();
  const needsPlan = (name: string) => askPlan(ui.planNeeded.replace("{name}", name));
  const fewLeft = (left: number) => askPlan(ui.opicLeft.replace("{n}", String(left)));
  const [access, setAccess] = useState<OpicAccess | null>(null);
  // 서버가 아는 요금이 먼저 — 답을 못 받았으면 이 기기가 아는 요금.
  const paid = access?.paid ?? isPremium;
  const [screen, setScreen] = useState<Screen>({ at: "wait" });
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [work, setWork] = useState<Work>(null);
  const [comparing, setComparing] = useState<{ index: number; state: "busy" | "failed" | "limit" | "paid"; recording: Recording } | null>(null);
  const [asking, setAsking] = useState(false);
  /** 결과를 지울지 다시 묻는 중. */
  const [erasing, setErasing] = useState(false);
  /** 결과에서 연 모범답안. */
  const [studying, setStudying] = useState<OneModel | null>(null);
  /** 지금 보는 것의 최신 값 — 문항을 넘기는 동안 뒤에서 받아쓴 결과가 서로 덮지 않게. */
  const latest = useRef<Attempt | null>(null);
  const hearing = useRef<Promise<void>[]>([]);
  const running = useRef(false);
  /** 보는 중인 모의고사의 설계와 끝나는 시각. 연습이면 null. */
  const exam = useRef<{ plan: MockPlan; input: MockInput } | { set: MockSet } | null>(null);
  const [endAt, setEndAt] = useState<number | null>(null);
  const weights = useRef<Promise<Weights> | null>(null);
  const [starting, setStarting] = useState(false);
  useKeepAwake(screen.at === "question" || screen.at === "relevel" || screen.at === "again");

  const askAccess = async () => {
    const now = await loadAccess(isPremium);
    if (now) setAccess(now);
    return now;
  };
  /** 이 답을 분석하나 — 한 문제와 여럿 고르기는 유료면, 모의고사는 분석을 빼기 전부터 구독 중인 사람만(몫이 남아 있을 때). */
  const reads = (one: Attempt): boolean => paid && (!one.mock || (Boolean(access?.keepsMock) && (one.answers.some((answer) => answer.heard) || access!.left >= one.answers.length)));
  /** 서버가 분석을 막았을 때 — 몫을 다 쓴 유료인지, 구독이 없는지. */
  const short = (now: OpicAccess | null, name: string) => (now?.paid ? fewLeft(now.left) : needsPlan(name));
  const askAccessNow = useEffectEvent(askAccess);
  const enter = useEffectEvent((list: Attempt[]) => {
    if (entry.at === "one") return beginOne(list, held?.id === entry.itemId ? held : null);
    if (entry.at === "many") return void openDrill(list);
    const asked = entry.at === "past" && entry.id ? list.find((one) => one.id === entry.id) : undefined;
    if (asked) {
      openAttempt(asked);
      return setScreen(opened(asked, reads(asked)));
    }
    if (entry.at === "mock") weights.current = loadWeights();
    setScreen({ at: entry.at === "mock" ? "sets" : "past" });
  });
  useEffect(() => {
    let gone = false;
    const asked = askAccessNow();
    // 한 문제와 기록은 기다리지 않는다 — 몫은 분석할 때 본다.
    void Promise.all([loadAttempts(), entry.at === "mock" || entry.at === "many" ? asked : null]).then(([list]) => {
      if (gone) return;
      setAttempts(list);
      enter(list);
    });
    return () => {
      gone = true;
    };
  }, [entry.at]);

  // 계정에서 기록이 들어오면 기록을 다시 읽는다.
  useEffect(() => onExamRecords((event) => (event === "synced" ? void loadAttempts().then(setAttempts) : undefined)), []);

  // 요금제 화면에서 사고 돌아오면 바로 열린다.
  const wasPremium = useRef(isPremium);
  useEffect(() => {
    if (wasPremium.current === isPremium) return;
    wasPremium.current = isPremium;
    void askAccessNow();
  }, [isPremium]);

  const keep = (next: Attempt, save = true) => {
    // 지운 기록이나 다른 기록을 연 뒤에 늦게 온 결과는 화면을 바꾸지 않는다.
    if (latest.current?.id === next.id) {
      latest.current = next;
      setAttempt(next);
    }
    if (save) {
      setAttempts((list) => [next, ...(list ?? []).filter((one) => one.id !== next.id)].sort((a, b) => b.at - a.at));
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

  const beginDrill = (level: Level, pick: DrillPick, questions: Question[]) => {
    const at = Date.now();
    hearing.current = [];
    exam.current = null;
    setEndAt(null);
    openAttempt({ id: `opic-${at}`, at, level, report: null, drill: pick, answers: questions.map((question) => ({ question, recording: null, heard: null, notes: null })) });
    setScreen({ at: "question", index: 0 });
  };
  /** 한 문제 — given이 없으면 그 유형에서 고른다. */
  const beginOne = (list: readonly Attempt[], given: Question | null = null) => {
    const kind = entry.at === "one" ? entry.kind : undefined;
    beginDrill(fitLevel(oneOf(kind), levelOf(list), weightsNow()), oneOf(kind), [given ?? pickOne(list, weightsNow(), kind)]);
  };
  /** 한 문제를 마친 뒤의 다음 문제 — 유형별 학습에서 골랐으면 그 고른 것 안에서. */
  const nextOne = entry.at === "one" || entry.at === "many" ? () => {
    const drill = entry.at === "many" ? latest.current?.drill : undefined;
    if (!drill) return beginOne(attempts ?? []);
    const level = fitLevel(drill, levelOf(attempts ?? []), weightsNow());
    beginDrill(level, drill, pickMany(drill, level, attempts ?? [], weightsNow()));
  } : undefined;

  /** 한 문제의 난이도를 바꾸면 그 난이도의 다른 문제로. */
  const relevelOne = (level: Level) => {
    chooseLevel(level);
    nextOne?.();
  };

  const openMock = (level: Level, plan: MockPlan, mock: Omit<NonNullable<Attempt["mock"]>, "relevel">) => {
    const at = Date.now();
    hearing.current = [];
    setEndAt(at + EXAM_MS);
    openAttempt({ id: `opic-${at}`, at, level, report: null, mock: { ...mock, relevel: 0 }, answers: mockQuestions(plan).map((question) => ({ question, recording: null, heard: null, notes: null })) });
    setScreen({ at: "question", index: 0 });
  };
  const beginMock = async (level: Level, by: MockBy) => {
    if (starting) return;
    if ("set" in by) {
      const set = MOCK_SETS[by.set - 1]!;
      exam.current = { set };
      return openMock(level, setPlan(set, level), { survey: [], set: by.set });
    }
    setStarting(true);
    const table = await (weights.current ??= loadWeights());
    setStarting(false);
    const mocks = (attempts ?? []).filter((one) => one.mock);
    const input: MockInput = {
      level,
      survey: surveyTopics(by.survey),
      weights: table,
      avoidTopics: mocks.slice(0, 2).flatMap((one) => one.answers.map((answer) => topicOfQuestion(answer.question.id))),
      avoid: mocks.slice(0, 8).flatMap((one) => one.answers.map((answer) => answer.question.id)),
    };
    const plan = planMock(input);
    exam.current = { plan, input };
    openMock(level, plan, { survey: by.survey });
  };

  /** 이미 답한 문항은 두고, 남은 문항만 새 난이도로 바꾼다. */
  const relevel = (change: Relevel) => {
    const from = latest.current;
    if (!from?.mock || !exam.current) return;
    const level = relevelled(from.level, change);
    const plan = "set" in exam.current ? setPlan(exam.current.set, level) : replanMock(exam.current.plan, { ...exam.current.input, level });
    const questions = mockQuestions(plan, from.level);
    keep({ ...from, mock: { ...from.mock, relevel: change }, answers: from.answers.map((answer, at) => (at < RELEVEL_AFTER ? answer : { ...answer, question: questions[at]! })) }, false);
    setScreen({ at: "question", index: RELEVEL_AFTER });
  };

  const finish = (just: "done" | "time") => {
    setEndAt(null);
    setAsking(false);
    const done = latest.current;
    if (done && !done.mock && !reads(done)) return setScreen({ at: "result", index: 0 });
    setScreen({ at: "end", just: done?.mock ? just : undefined });
    // 시작할 때 몫을 못 물어봤으면 다시.
    if (done?.mock && isPremium && !access) void askAccess();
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

  const openDrill = async (list: readonly Attempt[]) => {
    if (starting) return;
    setStarting(true);
    const table = await (weights.current ??= loadWeights());
    setStarting(false);
    const before = list.find((one) => (one.drill?.count ?? 1) > 1)?.drill;
    setScreen({ at: "drill", weights: table, start: before ?? { mode: "only", kinds: [], topics: [], count: 1 } });
  };

  const answered = (index: number, recording: Recording | null, timeUp = false) => {
    const id = latest.current?.id;
    const last = timeUp || index + 1 >= (latest.current?.answers.length ?? 0);
    // 끝까지 풀어야 저장한다 — 그만두면 남기지 않는다.
    // 말하기 전에 시간이 끝난 문항은 넘긴 것이 아니다.
    change(index, { recording, ...(timeUp && !recording ? {} : { reached: true as const }) }, last);
    // 다음 문항을 듣는 동안 앞 답을 받아쓴다. 실패는 분석할 때 다시.
    // 분석하지 않을 답은 받아쓰지 않는다 — 녹음은 이 폰에서 들어 본다.
    if (latest.current && reads(latest.current)) hearing.current.push(
      hear(recording, isPremium).then(
        (heard) => {
          if (latest.current?.id === id) change(index, { heard }, latest.current!.answers.every((one, at) => at === index || one.recording || one.heard));
        },
        () => undefined,
      ),
    );
    if (last) {
      finish(timeUp ? "time" : "done");
      // 한 문제는 누를 것 없이 바로 분석한다.
      if (isOne(latest.current) && paid) void analyze();
    }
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
      outcome = why(error);
    } finally {
      running.current = false;
    }
    if (latest.current?.id !== id) return;
    setWork(outcome);
    const now = await askAccess();
    if (latest.current?.id !== id) return;
    if (outcome === "paid") short(now, ui.opicAnalyze);
    if (!outcome) setScreen(opened(latest.current, true));
  };

  const againDone = async (index: number, recording: Recording | null) => {
    setScreen({ at: "result", index });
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
      if (!same()) return;
      setComparing({ index, state: why(error), recording });
      if (why(error) === "paid") {
        const now = await askAccess();
        if (same()) short(now, ui.opicAgain);
      }
    }
  };

  const goHome = () => {
    setAsking(false);
    setErasing(false);
    latest.current = null;
    exam.current = null;
    setEndAt(null);
    setAttempt(null);
    setWork(null);
    if (entry.at === "past" && !entry.id) setScreen({ at: "past" });
    else onClose();
  };
  const remove = (id: string) => {
    void removeAttempt(id);
    setAttempts((list) => (list ?? []).filter((one) => one.id !== id));
    goHome();
  };

  const startDrill = (level: Level, pick: DrillPick, table: Weights) => {
    if (!paid) return needsPlan(ui.examTypes);
    if (access?.paid && access.left < pick.count) return fewLeft(access.left);
    beginDrill(level, pick, pickMany(pick, level, attempts ?? [], table));
  };

  const total = attempt?.answers.length ?? 0;
  const one = isOne(attempt);
  let body: ReactNode;
  if (screen.at === "drill") {
    const { weights: table, start } = screen;
    const level = levelOf(attempts ?? []);
    const setLevel = (next: Level) => {
      chooseLevel(next);
      setScreen({ ...screen });
    };
    body = (
      <Plain title={ui.examTypes} back={ui.guideClose} onBack={goHome} actions={<LevelButton ui={ui} level={level} levels={LEVELS} onPick={setLevel} />}>
        <DrillSetup ui={ui} locked={!paid} single={!paid && !purchasesAvailable()} onOne={(kind) => beginDrill(level, oneOf(kind), [pickOne(attempts ?? [], table, kind)])} start={start} level={level} weights={table} onNext={(pick) => startDrill(level, pick, table)} />
      </Plain>
    );
  } else if (screen.at === "sets") {
    body = (
      <Plain title={ui.examMock} back={ui.guideClose} onBack={goHome}>
        <SetsScreen ui={ui} dayOf={(set) => studiedDay(studiedOn("mock", `opic:${set}`)?.last ?? 0, locale)} done={(attempts ?? []).flatMap((past) => past.mock?.set ?? [])} paid={paid} onPlans={() => needsPlan(ui.examMock)} onSet={(set) => setScreen({ at: "level", by: { set } })} onSurvey={() => setScreen({ at: "survey" })} />
      </Plain>
    );
  } else if (screen.at === "survey") {
    body = <SurveyScreen ui={ui} start={attempts?.find((one) => one.mock && !one.mock.set)?.mock?.survey ?? []} onDone={(survey) => setScreen({ at: "level", by: { survey } })} onClose={goHome} />;
  } else if (screen.at === "level") {
    body = <LevelScreen ui={ui} least={"set" in screen.by ? 3 : 1} start={chosenLevel() ?? attempts?.[0]?.level ?? null} onPick={(level) => { chooseLevel(level); setScreen({ at: "device", level, by: screen.by }); }} onClose={goHome} />;
  } else if (screen.at === "device") {
    const { level, by } = screen;
    body = <DeviceScreen ui={ui} onReady={() => setScreen({ at: "sample", level, by })} onClose={goHome} />;
  } else if (screen.at === "sample") {
    const { level, by } = screen;
    body = (
      <QuestionScreen
        key="sample"
        ui={ui}
        text={SAMPLE_QUESTION}
        title="Sample Question"
        note={<p className="text-center text-body">{ui.opicSampleNote}</p>}
        onNext={() => setScreen({ at: "begin", level, by })}
        onClose={goHome}
      />
    );
  } else if (screen.at === "begin") {
    const { level, by } = screen;
    body = <BeginScreen ui={ui} busy={starting} onStart={() => void beginMock(level, by)} onClose={goHome} />;
  } else if (screen.at === "relevel") {
    body = <RelevelScreen ui={ui} onPick={relevel} onClose={() => setAsking(true)} />;
  } else if (screen.at === "question" && attempt) {
    body = (
      <QuestionScreen
        key={`${attempt.id}-${screen.index}`}
        ui={ui}
        text={attempt.answers[screen.index]!.question.text}
        n={one ? undefined : screen.index + 1}
        total={one ? undefined : total}
        title={one ? kindName(ui, attempt, 0) : `Question ${screen.index + 1} of ${total}`}
        endAt={endAt ?? undefined}
        level={attempt.mock ? undefined : one ? <LevelButton light ui={ui} level={attempt.level} levels={levelsFor(attempt.drill ?? oneOf(), weightsNow())} onPick={relevelOne} /> : <span dir="ltr" className="px-2 text-chat font-semibold">{levelName(attempt.level)}</span>}
        onNext={(recording, timeUp) => answered(screen.index, recording, timeUp)}
        onClose={() => (one ? goHome() : setAsking(true))}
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
        onClose={() => setScreen({ at: "result", index: screen.index })}
      />
    );
  } else if (screen.at === "end" && attempt) {
    const reading = reads(attempt);
    const heardCount = attempt.answers.filter((answer) => answer.heard).length;
    const label = work === "failed" ? ui.opicFailed : work === "limit" ? ui.opicLimit : work === "paid" ? ui.opicLeft.replace("{n}", String(access?.left ?? 0)) : heardCount < total ? ui.opicHearing.replace("{n}", String(heardCount)).replace("{m}", String(total)) : ui.opicAnalyzing;
    body = (
      <ExamFrame
        title={attemptName(ui, attempt)}
        footer={
          reading ? <>
            <PlainButton disabled={work === "busy"} onClick={goHome}>{ui.guideClose}</PlainButton>
            <NextButton label={work === "failed" ? ui.opicRetry : ui.opicAnalyze} disabled={work === "busy" || work === "limit"} onClick={() => void analyze()} />
          </> : <NextButton onClick={() => setScreen({ at: "result", index: 0 })} />
        }
      >
        {screen.just ? <Announce text="This is the end of the test. Thank you." /> : null}
        {one ? null : <h2 className="text-heading font-bold">{screen.just === "time" ? ui.opicTimeUp : ui.opicEnd}</h2>}
        {work ? (
          <p role="status" data-opic-work={work} className={`text-chat ${work === "busy" ? "animate-pulse motion-reduce:animate-none" : ""}`}>
            {label}
          </p>
        ) : null}
      </ExamFrame>
    );
  } else if (screen.at === "advice" && attempt) {
    const { index, line } = screen;
    body = <ScriptAdvice key={`${attempt.id}-${index}`} ui={ui} locale={locale} attempt={attempt} index={index} line={line} onLine={(next) => setScreen({ at: "advice", index, line: next })} onBack={() => setScreen({ at: "result", index })} />;
  } else if (screen.at === "result" && attempt) {
    const { index } = screen;
    // 무료로 한 문제를 막 끝낸 화면 — 지난 기록을 다시 본 것과 모의고사는 아님.
    const ended = nextOne && one && !attempt.mock && !paid;
    body = (
      <Plain key={`${attempt.id}-${index}`} title={attemptName(ui, attempt)} back={ui.guideClose} onBack={() => { if (ended) void maybeShowInterstitial("quizEnd"); goHome(); }}>
        <ResultScreen
          ui={ui}
          locale={locale}
          attempt={attempt}
          index={index}
          comparing={comparing?.index === index ? comparing.state : null}
          locked={!paid}
          onMove={(next) => setScreen({ at: "result", index: next })}
          onRetry={() => void (comparing && againDone(comparing.index, comparing.recording))}
          onStuck={(stuck) => change(index, { stuck }, true)}
          onAgain={!paid && !purchasesAvailable() ? undefined : () => (paid ? setScreen({ at: "again", index }) : needsPlan(ui.opicAgain))}
          onScript={() => setScreen({ at: "advice", index, line: null })}
          onModel={setStudying}
          onAnalyze={attempt.mock || (!paid && !purchasesAvailable()) ? undefined : () => {
            if (!paid) return needsPlan(ui.opicAnalyze);
            setScreen({ at: "end" });
            void analyze();
          }}
          onNext={one ? nextOne : undefined}
        />
        <IconButton data-opic-delete name="trash" label={ui.delete} onClick={() => setErasing(true)} className="mt-8 self-end" />
      </Plain>
    );
  } else if (screen.at === "past" && attempts) {
    body = (
      <Plain title={ui.examPast} back={ui.guideClose} onBack={onClose}>
        {attempts.length ? (
          byDay(attempts, locale).map(([day, list]) => (
            <section key={day}>
              <h2 className="text-note text-slate-400">{day}</h2>
              {list.map((past) => (
                <GoRow
                  key={past.id}
                  label={past.mock && past.report ? <>{attemptName(ui, past)} <bdi>{gradeRange(past.report)}</bdi></> : attemptName(ui, past)}
                  data-opic-past={past.mock ? "mock" : "drill"}
                  onClick={() => {
                    openAttempt(past);
                    hearing.current = [];
                    setScreen(opened(past, reads(past)));
                  }}
                />
              ))}
            </section>
          ))
        ) : (
          <p className="py-8 text-center text-note text-slate-400">{ui.examPastEmpty}</p>
        )}
      </Plain>
    );
  } else {
    body = null;
  }

  return (
    <FullScreenLayer>
      {body}
      {studying ? <Study ui={ui} locale={locale} start={studying} onClose={() => setStudying(null)} /> : null}
      {erasing && attempt ? (
        <div className="absolute inset-0 z-10 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div role="alertdialog" aria-modal="true" aria-labelledby="opic-erase" className="flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-surface p-5 text-ink">
            <p id="opic-erase" className="text-title font-bold">{ui.opicDeleteAsk}</p>
            <div className="flex justify-end gap-8">
              <button type="button" onClick={() => setErasing(false)} className="min-h-11 px-2 text-chat font-semibold text-slate-300">{ui.accountCancel}</button>
              <button type="button" data-opic-delete-yes onClick={() => remove(attempt.id)} className="min-h-11 px-2 text-chat font-semibold text-bad">{ui.delete}</button>
            </div>
          </div>
        </div>
      ) : null}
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

/** 한 문제씩 푸는 연습인가 — 끝 화면과 문항 줄을 건너뛰고 그 문항만 보인다. */
const isOne = (attempt: Attempt | null): boolean => attempt?.drill?.count === 1;

/** 기록 하나를 열 때의 화면. 분석하는 답인데 덜 됐으면 이어서 할 수 있게 끝 화면으로. */
function opened(attempt: Attempt, reads: boolean): Screen {
  if (reads && !analyzed(attempt)) return { at: "end" };
  return { at: "result", index: 0 };
}

export function attemptName(ui: UICopy, attempt: Attempt): string {
  if (attempt.mock) return attempt.mock.set ? `${ui.examMock} · ${ui.opicSet.replace("{n}", String(attempt.mock.set))}` : ui.examMock;
  if (isOne(attempt)) return kindName(ui, attempt, 0);
  return [...new Set(attempt.answers.map((answer) => baseKindName(ui, answer.question.kind)))].join(" · ");
}

const why = (error: unknown): "failed" | "limit" | "paid" => (error instanceof OpicPaid ? "paid" : error instanceof OpicLimit ? "limit" : "failed");

/** 시험 탭에 내주는 오픽 하나. */
export const opicKit: ExamKit = {
  amounts: { scripts: async () => (await loadStudy())?.models.length ?? 0, get mocks() { return purchasesAvailable() ? MOCK_SETS.length : FREE_SETS; } },
  groups: OPIC_GROUPS,
  next: opicNext,
  Practice: function Practice({ itemId, typeId, ...props }) {
    return <OpicExam {...props} entry={{ at: "one", itemId, kind: isDrillKind(typeId) ? typeId : undefined }} />;
  },
  Pick: function Pick(props) {
    return <OpicExam {...props} entry={{ at: "many" }} />;
  },
  Mock: function Mock(props) {
    return <OpicExam {...props} entry={{ at: "mock" }} />;
  },
  Study: function StudyScreen(props) {
    return <Study {...props} />;
  },
  Past: function Past({ openId, ...props }) {
    return <OpicExam {...props} entry={{ at: "past", id: openId }} />;
  },
};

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
