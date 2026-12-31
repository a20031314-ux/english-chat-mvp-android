"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { AccountCard } from "@/components/account/AccountCard";
import { KITS } from "@/components/exam/ExamTab";
import { Plain } from "@/components/exam/opic/ExamParts";
import { attemptName } from "@/components/exam/opic/OpicExam";
import { baseKindName } from "@/components/exam/opic/Result";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { AgainPlayer } from "@/components/scenes/ScenePlayer";
import { DictionarySheet } from "@/components/studyMap/Dictionary";
import { TabTitle } from "@/components/TabIcons";
import { TTSButton } from "@/components/TTSButton";
import { VocabSenseList } from "@/components/VocabSenseList";
import { sendAppIntent } from "@/lib/appIntents";
import type { Locale, UICopy } from "@/lib/copy";
import { readSolved } from "@/lib/exam/items";
import { onExamRecords } from "@/lib/exam/marks";
import { loadScripts } from "@/lib/exam/opic/scripts";
import { loadAttempts, type Attempt } from "@/lib/exam/opic/store";
import { EXAMS, type ExamId } from "@/lib/exams";
import { readCalls, readCallsOnServer, subscribeCalls } from "@/lib/roleplay/callStore";
import { readAgain, type Again } from "@/lib/scenes/scenes";
import { keepVocabulary, loadVocabulary, vocabSensesOf, type VocabularyEntry } from "@/lib/vocabulary";

/**
 * MY — 내가 남긴 것을 다시 여는 곳(영어). 맨 위 카드 하나가 마지막에 남긴 것, 아래는 종류마다 한 줄.
 * 남긴 것이 없는 줄은 없고(단어 사전만 늘 있음), 점수·개수·막대는 두지 않는다. 여기서 새로 시작하는 버튼도 없다.
 * 화면은 저마다의 자리에 있는 것을 그대로 연다 — 시험은 KITS, 통화는 openCall, 다시 볼 표현은 AgainPlayer.
 * 로그인했으면 계정과 맞춘다(lib/exam/sync.ts).
 */
type Open =
  | { at: "scripts"; id?: string }
  | { at: "practice"; typeId: string }
  | { at: "past"; exam: ExamId; id?: string }
  | { at: "again"; rows: Again[] }
  | { at: "words" }
  | { at: "dictionary" };

type Last = { at: number; name: string; text?: string; open: () => void };

export function MyTab({ ui, locale, targetLanguage }: { ui: UICopy; locale: Locale; targetLanguage: string }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);
  /** 계정에서 받거나 이 폰에서 바뀔 때마다 다시 읽는다. */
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
  const kept = useMemo(
    () => ({ scripts: loadScripts(), solved: { toeic: readSolved("toeic").length > 0, toefl: readSolved("toefl").length > 0 }, again: readAgain(), words: loadVocabulary().some((one) => one.languageCode === targetLanguage) }),
    // version은 저장한 것이 바뀌었다는 표시.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version, targetLanguage],
  );
  const calls = useSyncExternalStore(subscribeCalls, readCalls, readCallsOnServer).filter((call) => call.language === targetLanguage);
  const close = () => setOpen(null);

  const script = kept.scripts.reduce<(typeof kept.scripts)[number] | null>((last, one) => (last && last.at >= one.at ? last : one), null);
  const attempt = attempts?.[0];
  const call = calls[0];
  const lasts: Last[] = [
    ...(script ? [{ at: script.at, name: `${ui.opicMyScript} · ${baseKindName(ui, script.kind)}`, text: script.lines[0]!.en, open: () => setOpen({ at: "scripts", id: script.id }) }] : []),
    ...(attempt ? [{ at: attempt.at, name: `${ui.examOpic} · ${attemptName(ui, attempt)}`, text: attempt.mock ? undefined : attempt.answers[0]!.question.text, open: () => setOpen({ at: "past", exam: "opic", id: attempt.id }) }] : []),
    ...(call ? [{ at: call.updatedAt, name: ui.homeTabCall, text: call.title, open: () => sendAppIntent("openCall", { id: call.id }) }] : []),
  ];
  // 오픽 결과를 다 읽은 뒤에 — 카드가 떴다가 바뀌지 않게.
  const last = attempts ? lasts.sort((a, b) => b.at - a.at)[0] : undefined;

  const has: Record<ExamId, boolean> = { opic: Boolean(attempts?.length), ...kept.solved };
  const exams = EXAMS.filter((one) => one.ready && has[one.id]);
  const { Study, Practice } = KITS.opic!;
  const Past = open?.at === "past" ? KITS[open.exam]!.Past : null;

  return (
    <div className="tb-panel flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
      <header className="flex shrink-0 items-center border-b border-line px-4 py-3">
        <TabTitle tab="my" label={ui.homeTabMy} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex max-w-2xl flex-col gap-8">
          {last ? (
            <button type="button" data-my-last onClick={last.open} className="flex w-full flex-col gap-2 rounded-2xl bg-surface-raised p-5 text-start hover:bg-white/10">
              <span className="text-note text-slate-400">{last.name}</span>
              {last.text ? <span lang={targetLanguage} dir="auto" className="line-clamp-3 text-heading font-semibold text-ink">{last.text}</span> : null}
            </button>
          ) : null}
          {kept.scripts.length || exams.length ? (
            <Group>
              {kept.scripts.length ? <Row mark="scripts" onClick={() => setOpen({ at: "scripts" })}>{ui.opicMyScript}</Row> : null}
              {exams.map((one) => (
                <Row key={one.id} mark={one.id} onClick={() => setOpen({ at: "past", exam: one.id })}>{`${ui[one.name] as string} ${ui.examPast}`}</Row>
              ))}
            </Group>
          ) : null}
          {calls.length || kept.again.length ? (
            <Group>
              {calls.length ? <Row mark="calls" onClick={() => sendAppIntent("openCall", {})}>{ui.callRecordsTitle}</Row> : null}
              {kept.again.length ? <Row mark="again" onClick={() => setOpen({ at: "again", rows: kept.again })}>{ui.sceneAgain}</Row> : null}
            </Group>
          ) : null}
          <Group>
            {kept.words ? <Row mark="words" onClick={() => setOpen({ at: "words" })}>{ui.vocabSavedTitle}</Row> : null}
            <Row mark="dictionary" onClick={() => setOpen({ at: "dictionary" })}>{ui.dictionaryTitle}</Row>
          </Group>
          <AccountCard ui={ui} locale={locale} row />
        </div>
      </div>
      {open?.at === "scripts" && Study ? <Study ui={ui} locale={locale} start={open.id ? { script: open.id } : "mine"} onClose={close} onPractice={(typeId) => setOpen({ at: "practice", typeId })} /> : null}
      {open?.at === "practice" ? <Practice ui={ui} locale={locale} typeId={open.typeId} onClose={close} /> : null}
      {open?.at === "past" && Past ? <Past ui={ui} locale={locale} openId={open.id} onClose={close} /> : null}
      {open?.at === "again" ? <AgainPlayer rows={open.rows} ui={ui} locale={locale} onClose={close} /> : null}
      {open?.at === "words" ? <SavedWords ui={ui} language={targetLanguage} onClose={close} /> : null}
      {open?.at === "dictionary" ? <DictionarySheet ui={ui} language={targetLanguage} locale={locale} onClose={close} /> : null}
    </div>
  );
}

/** 시험 · 회화와 영상 · 단어 — 머리글 없이 간격으로만 나눈다. */
function Group({ children }: { children: ReactNode }) {
  return <div className="flex flex-col divide-y divide-line">{children}</div>;
}

function Row({ mark, onClick, children }: { mark: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" data-my-row={mark} onClick={onClick} className="flex min-h-14 w-full items-center gap-3 text-start text-chat text-ink">
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <span aria-hidden className="shrink-0 text-title text-slate-500 rtl:rotate-180">›</span>
    </button>
  );
}

/** 저장한 단어(문장분석에서) — 새것부터, 누르면 그 단어의 뜻과 예문. */
function SavedWords({ ui, language, onClose }: { ui: UICopy; language: string; onClose: () => void }) {
  const [words, setWords] = useState(() => loadVocabulary().filter((one) => one.languageCode === language));
  const [picked, setPicked] = useState<VocabularyEntry | null>(null);
  const remove = (gone: VocabularyEntry) => {
    keepVocabulary(loadVocabulary().filter((one) => one.id !== gone.id));
    const rest = words.filter((one) => one.id !== gone.id);
    setWords(rest);
    setPicked(null);
    if (!rest.length) onClose();
  };
  return (
    <FullScreenLayer>
      {picked ? (
        <Plain title={ui.vocabSavedTitle} back={ui.guideClose} inner onBack={() => setPicked(null)}>
          <div className="flex items-center gap-2">
            <p lang={language} dir="auto" className="text-heading font-semibold text-ink">{picked.word}</p>
            <TTSButton text={picked.word} ariaLabel={ui.listen} />
          </div>
          {picked.reading ? <p dir="auto" className="text-note text-slate-400">{picked.reading}</p> : null}
          <VocabSenseList senses={vocabSensesOf(picked)} otherLabel={ui.vocabOtherSenses} listenLabel={ui.listen} />
          {picked.example && picked.example !== vocabSensesOf(picked)[0]?.example ? <p lang={language} dir="auto" className="text-chat text-slate-200">{picked.example}</p> : null}
          <button type="button" data-my-word-delete onClick={() => remove(picked)} className="mt-8 min-h-11 self-start text-note text-bad">
            {ui.delete}
          </button>
        </Plain>
      ) : (
        <Plain title={ui.vocabSavedTitle} back={ui.guideClose} onBack={onClose}>
          <div className="flex flex-col divide-y divide-line">
            {words.map((one) => (
              <Row key={one.id} mark="word" onClick={() => setPicked(one)}><bdi lang={language}>{one.word}</bdi></Row>
            ))}
          </div>
        </Plain>
      )}
    </FullScreenLayer>
  );
}
