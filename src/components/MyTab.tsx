"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { GoRow, IconButton, MenuCard } from "@/components/Controls";
import { KITS } from "@/components/exam/ExamTab";
import { Plain } from "@/components/exam/opic/ExamParts";
import { attemptName } from "@/components/exam/opic/OpicExam";
import { baseKindName } from "@/components/exam/opic/Result";
import { topicName } from "@/components/exam/opic/Study";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { MySettings } from "@/components/MySettings";
import { ReportsButton } from "@/components/NoticeBoard";
import { Records, RecordSearch, type MyRecord, type Open, type View } from "@/components/my/Records";
import { Reader } from "@/components/reading/Reader";
import { ScenePlayer } from "@/components/scenes/ScenePlayer";
import { DictionaryScreen } from "@/components/studyMap/DictionaryScreen";
import { TTSButton } from "@/components/TTSButton";
import { VocabSenseList } from "@/components/VocabSenseList";
import { openReading, openScene, sendAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { ITEM_GROUPS, itemsOf, lastSolved, readSolved, solvedLine, type ItemExam } from "@/lib/exam/items";
import { typeName } from "@/lib/exam/kit";
import { onExamRecords } from "@/lib/exam/marks";
import { gradeRange } from "@/lib/exam/opic/analysis";
import { loadScripts } from "@/lib/exam/opic/scripts";
import { loadAttempts, type Attempt } from "@/lib/exam/opic/store";
import { EXAMS, type ExamId } from "@/lib/exams";
import { voiceCallAvailable } from "@/lib/platform";
import { partOf, readPlace } from "@/lib/reading/reading";
import { readCalls, readCallsOnServer, subscribeCalls } from "@/lib/roleplay/callStore";
import type { SavedConversation } from "@/lib/roleplay/saved";
import { clipOf } from "@/lib/scenes/scenes";
import { studiedItems } from "@/lib/studied";
import { baseId, findTutor } from "@/lib/tutors/myTutors";
import { keepVocabulary, loadVocabulary, vocabSensesOf, type SavedLine } from "@/lib/vocabulary";

/**
 * MY — 내가 남긴 것을 다시 여는 곳(영어). 시험 결과 · 내 스크립트 · 통화 · 본 영상 · 읽은 글 · 저장한 단어가 날짜순 한 목록에, 위의 아이콘으로 종류마다.
 * 점수·개수·막대는 두지 않고, 여기서 새로 시작하는 버튼도 없다. 기록은 저마다의 화면이 그대로 열리고 닫으면 이 목록이다.
 * 오른쪽 위 아이콘은 찾기, 제보(말풍선), 설정(톱니, MySettings).
 * 목록과 찾기의 모양은 components/my/Records.tsx, 묶고 찾는 것은 lib/myRecords.ts. 로그인했으면 계정과 맞춘다(lib/exam/sync.ts).
 */
const examName = (ui: UICopy, id: ExamId): string => ui[EXAMS.find((one) => one.id === id)!.name] as string;

/** 이 폰에 남은 것 전부를 한 가지 모양으로. */
function gather(ui: UICopy, locale: Locale, language: string, attempts: readonly Attempt[], calls: readonly SavedConversation[]): MyRecord[] {
  const out: MyRecord[] = attempts.map((one) => ({
    key: `a:${one.id}`,
    kind: "exam",
    group: "opic",
    at: one.at,
    title: attemptName(ui, one),
    sub: one.mock && one.report ? `${examName(ui, "opic")} · ${gradeRange(one.report)}` : examName(ui, "opic"),
    text: one.answers.flatMap((answer) => [answer.question.text, answer.heard?.text ?? ""]),
    open: { at: "past", exam: "opic", id: one.id },
  }));
  for (const exam of ["toeic", "toefl"] satisfies ItemExam[]) {
    const items = new Map(itemsOf(exam).map((item) => [item.id, item]));
    for (const one of lastSolved(readSolved(exam))) {
      const item = items.get(one.id);
      if (!item) continue;
      const open: Open = { at: "past", exam, day: one.at };
      out.push({ key: `q:${exam}:${one.id}`, kind: "exam", group: exam, at: one.at, title: typeName(ITEM_GROUPS[exam], item.type, locale), sub: examName(ui, exam), text: [solvedLine(exam, item)], open, many: { of: exam, open } });
    }
  }
  for (const one of loadScripts()) {
    const kind = baseKindName(ui, one.kind);
    out.push({ key: `s:${one.id}`, kind: "script", group: kind, at: one.at, title: topicName(ui, one.topic) || kind, sub: one.lines[0]?.en, text: one.lines.map((line) => line.en), open: { at: "script", id: one.id } });
  }
  for (const one of calls) {
    out.push({ key: `c:${one.id}`, kind: "call", at: one.updatedAt, title: one.title, foreign: true, sub: one.cast?.name ?? findTutor(language, one.tutorId ?? baseId(language))?.name, text: one.said.map((line) => line.text), open: { at: "call", id: one.id } });
  }
  const studied = studiedItems().filter((one) => one.language === language);
  for (const { id, last } of studied.filter((one) => one.kind === "clip")) {
    const clip = clipOf(id);
    if (clip) out.push({ key: `v:${id}`, kind: "clip", at: last, title: clip.say, foreign: true, open: { at: "clip", id } });
  }
  const { now } = readPlace();
  const read = new Map(studied.filter((one) => one.kind === "read").map((one) => [one.id, one.last]));
  if (now) read.set(now.id, Math.max(now.at, read.get(now.id) ?? 0));
  for (const [id, at] of read) {
    const part = partOf(id);
    if (part) out.push({ key: `r:${id}`, kind: "read", at, title: part.title ?? part.work.title, foreign: true, sub: part.title ? part.work.title : part.work.author, open: { at: "read", id } });
  }
  for (const one of loadVocabulary()) {
    if (one.languageCode === language) out.push({ key: `w:${one.id}`, kind: "word", at: one.createdAt, title: one.word, foreign: true, sub: one.gloss, text: one.lines?.map((line) => line.text), open: { at: "word", id: one.id }, many: { of: "word", open: { at: "words" } } });
  }
  return out;
}

export function MyTab({ ui, locale, targetLanguage, onLocale }: { ui: UICopy; locale: Locale; targetLanguage: string; onLocale: (next: Locale) => void }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [settings, setSettings] = useState(false);
  const [searching, setSearching] = useState(false);
  const [view, setView] = useState<View>("all");
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  /** 계정에서 받거나 이 폰에서 바뀔 때마다, 그리고 연 것을 닫을 때 다시 읽는다. */
  const [version, setVersion] = useState(0);
  useEffect(() => onExamRecords(() => setVersion((n) => n + 1)), []);
  useEffect(() => {
    let gone = false;
    void loadAttempts().then((list) => {
      if (!gone) setAttempts(list);
    });
    return () => {
      gone = true;
    };
  }, [version]);
  const allCalls = useSyncExternalStore(subscribeCalls, readCalls, readCallsOnServer);
  // 통화가 없는 앱(iOS 첫 출시)에는 통화 기록도 없다.
  const calls = useMemo(() => allCalls.filter((call) => voiceCallAvailable() && call.language === targetLanguage), [allCalls, targetLanguage]);
  // 오픽 결과를 다 읽은 뒤에 — 목록이 떴다가 바뀌지 않게.
  const records = useMemo(
    () => (attempts ? gather(ui, locale, targetLanguage, attempts, calls) : null),
    // version은 저장한 것이 바뀌었다는 표시.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, attempts, calls, targetLanguage, ui, locale],
  );
  const close = () => {
    setOpen(null);
    setVersion((n) => n + 1);
  };
  const show = (next: Open) => {
    if (next.at === "call") sendAppIntent("openCall", { id: next.id });
    else if (next.at === "words") setView("word");
    else setOpen(next);
  };
  const exams = EXAMS.filter((one) => one.ready && records?.some((row) => row.group === one.id && row.kind === "exam")).map(({ id }) => ({ id, name: examName(ui, id) }));
  const wrong = new Set<ExamId>((["toeic", "toefl"] satisfies ItemExam[]).filter((exam) => lastSolved(readSolved(exam)).some((one) => !one.right)));
  const { Study } = KITS.opic!;
  const Past = open?.at === "past" ? KITS[open.exam]!.Past : null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-4">
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 pb-4">
        <header className="flex min-h-13 shrink-0 items-center">
          <h1 className="min-w-0 flex-1 text-title font-bold text-ink">{ui.homeTabMy}</h1>
          {records?.length ? <IconButton name="search" data-my-search-open label={ui.vocabSearchCta} onClick={() => setSearching(true)} /> : null}
          <ReportsButton ui={ui} locale={locale} tab="my" />
          <IconButton name="gear" label={ui.settingsTitle} data-my-settings-open onClick={() => setSettings(true)} className="-me-2.5" />
        </header>
        {records?.length ? (
          <Records ui={ui} locale={locale} language={targetLanguage} records={records} calls={calls} exams={exams} wrong={wrong} view={view} onView={setView} onOpen={show} />
        ) : records ? (
          <>
            <MenuCard data-my-row="dictionary" icon="book" tone="orange" size="small" label={ui.dictionaryTitle} onClick={() => setOpen({ at: "dictionary" })} />
            <p data-my-empty className="my-auto py-8 text-center text-chat text-slate-400">{ui.myEmpty}</p>
          </>
        ) : null}
        {/* MY 기록 목록 맨 아래 네이티브 하나. 기록이 없을 때는 없음. */}
        {records?.length ? <NativeAdSlot feedId="my" slotKey="my-end" spaced /> : null}
      </div>
      {searching && records ? <RecordSearch ui={ui} language={targetLanguage} records={records} onOpen={show} onClose={() => setSearching(false)} /> : null}
      {settings ? <MySettings ui={ui} locale={locale} onLocale={onLocale} onClose={() => setSettings(false)} /> : null}
      {open?.at === "script" && Study ? <Study ui={ui} locale={locale} start={{ script: open.id }} onClose={close} /> : null}
      {open?.at === "past" && Past ? <Past ui={ui} locale={locale} openId={open.id} start={open.wrong ? "wrong" : open.day} onClose={close} /> : null}
      {open?.at === "clip" ? <ScenePlayer start={open.id} ui={ui} locale={locale} onClose={close} /> : null}
      {open?.at === "read" ? <Reader key={open.id} id={open.id} ui={ui} locale={locale} onNext={(id) => setOpen({ at: "read", id })} onClose={close} /> : null}
      {open?.at === "word" ? <SavedWord id={open.id} ui={ui} locale={locale} language={targetLanguage} onClose={close} /> : null}
      {open?.at === "dictionary" ? <DictionaryScreen ui={ui} language={targetLanguage} locale={locale} onClose={close} /> : null}
    </div>
  );
}

/** 저장한 단어 하나(사전 · 읽기에서) — 뜻과 저장할 때 읽던 문장, 지우기. */
export function SavedWord({ id, ui, locale, language, onClose }: { id: string; ui: UICopy; locale: Locale; language: string; onClose: () => void }) {
  const [word] = useState(() => loadVocabulary().find((one) => one.id === id));
  if (!word) return null;
  const senses = vocabSensesOf(word);
  const remove = () => {
    keepVocabulary(loadVocabulary().filter((one) => one.id !== id));
    onClose();
  };
  return (
    <FullScreenLayer>
      <Plain title={ui.vocabSavedTitle} back={ui.guideClose} onBack={onClose} actions={<IconButton name="trash" data-my-word-delete label={ui.delete} onClick={remove} />}>
        <div className="flex items-center gap-2">
          <p lang={language} dir="auto" className="text-heading font-semibold text-ink">{word.word}</p>
          <TTSButton text={word.word} ariaLabel={ui.listen} />
        </div>
        {word.reading ? <p dir="auto" className="text-note text-slate-400">{word.reading}</p> : null}
        <VocabSenseList senses={senses} otherLabel={ui.vocabOtherSenses} listenLabel={ui.listen} />
        {word.example && word.example !== senses[0]?.example ? <p lang={language} dir="auto" className="text-chat text-slate-200">{word.example}</p> : null}
        {word.lines?.map((line) => (
          <SavedLineCard key={line.text} line={line} ui={ui} language={language} korean={locale === "ko"} />
        ))}
      </Plain>
    </FullScreenLayer>
  );
}

/** 저장할 때 읽던 문장 하나 — 그 단어는 라임, 아래 줄을 누르면 읽던 글이나 보던 영상의 그 문장으로. */
function SavedLineCard({ line, ui, language, korean }: { line: SavedLine; ui: UICopy; language: string; korean: boolean }) {
  const { from, mark: [start, end] = [0, 0] } = line;
  return (
    <div data-my-line className="flex flex-col gap-1">
      <div className="flex items-start gap-1">
        <p lang={language} dir="auto" className="min-w-0 flex-1 py-2 text-chat leading-relaxed text-slate-200">
          {line.text.slice(0, start)}
          <b className="font-bold text-pick">{line.text.slice(start, end)}</b>
          {line.text.slice(end)}
        </p>
        <TTSButton text={line.text} ariaLabel={ui.listen} />
      </div>
      {korean && line.ko ? <p className="text-note text-slate-400">{line.ko}</p> : null}
      {from && (from.at === "scene" ? clipOf(from.id) : partOf(from.id)) ? <GoRow data-my-line-source={from.id} lang={language} label={from.title} onClick={() => (from.at === "scene" ? openScene({ id: from.id, s: from.s }) : openReading({ id: from.id, s: from.s }))} /> : null}
    </div>
  );
}
