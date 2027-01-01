"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { GoRow, IconButton, MenuCard, MenuCards, type LineIconName } from "@/components/Controls";
import { KITS } from "@/components/exam/ExamTab";
import { Plain } from "@/components/exam/opic/ExamParts";
import { attemptName } from "@/components/exam/opic/OpicExam";
import { baseKindName } from "@/components/exam/opic/Result";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { MySettings } from "@/components/MySettings";
import { ReportsButton } from "@/components/NoticeBoard";
import { DictionaryScreen } from "@/components/studyMap/DictionaryScreen";
import { TTSButton } from "@/components/TTSButton";
import { VocabSenseList } from "@/components/VocabSenseList";
import { openReading, sendAppIntent } from "@/lib/appIntents";
import { partOf } from "@/lib/reading/reading";
import type { Locale, UICopy } from "@/lib/copy";
import { readSolved } from "@/lib/exam/items";
import { onExamRecords } from "@/lib/exam/marks";
import { loadScripts } from "@/lib/exam/opic/scripts";
import { loadAttempts, type Attempt } from "@/lib/exam/opic/store";
import { EXAMS, type ExamId } from "@/lib/exams";
import { readCalls, readCallsOnServer, subscribeCalls } from "@/lib/roleplay/callStore";
import { keepVocabulary, loadVocabulary, vocabSensesOf, type SavedLine, type VocabularyEntry } from "@/lib/vocabulary";

/**
 * MY — 내가 남긴 것을 다시 여는 곳(영어). 맨 위 카드 하나가 마지막에 남긴 것, 아래는 종류마다 메뉴 카드 하나.
 * 남긴 것이 있는 카드만 보이되 내 스크립트 · 오픽 기록 · 단어 사전은 늘 있어 처음에도 화면이 비지 않는다(스크립트가 없으면 스크립트 화면을 연다), 점수·개수·막대는 두지 않는다. 여기서 새로 시작하는 버튼도 없다.
 * 화면은 저마다의 자리에 있는 것을 그대로 연다 — 시험은 KITS, 통화는 openCall.
 * 오른쪽 위 아이콘 둘은 제보(말풍선)와 설정(톱니, MySettings).
 * 로그인했으면 계정과 맞춘다(lib/exam/sync.ts).
 */
type Open =
  | { at: "scripts"; id?: string }
  | { at: "past"; exam: ExamId; id?: string }
  | { at: "words" }
  | { at: "dictionary" }
  | { at: "settings" };

/** 큰 카드의 아이콘 색 — 놓인 차례대로라 서로 겹치지 않는다. */
const BIG_TONES = ["violet", "sky", "orange"] as const;

type Last = { at: number; name: string; text?: string; open: () => void };

export function MyTab({ ui, locale, targetLanguage, onLocale }: { ui: UICopy; locale: Locale; targetLanguage: string; onLocale: (next: Locale) => void }) {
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
    () => ({ scripts: loadScripts(), solved: { toeic: readSolved("toeic").length > 0, toefl: readSolved("toefl").length > 0 }, words: loadVocabulary().some((one) => one.languageCode === targetLanguage) }),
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
  const exams = EXAMS.filter((one) => one.ready && (one.id === "opic" || has[one.id]));
  const { Study } = KITS.opic!;
  const Past = open?.at === "past" ? KITS[open.exam]!.Past : null;

  /** 자주 여는 차례 — 앞의 셋이 큰 카드, 나머지는 작은 카드. */
  const menu: { mark: string; icon: LineIconName; label: string; onClick: () => void }[] = [
    { mark: "scripts", icon: "script", label: ui.opicMyScript, onClick: () => setOpen({ at: "scripts" }) },
    ...(calls.length ? [{ mark: "calls", icon: "phone" as const, label: ui.callRecordsTitle, onClick: () => sendAppIntent("openCall", {}) }] : []),
    ...(kept.words ? [{ mark: "words", icon: "bookmark" as const, label: ui.vocabSavedTitle, onClick: () => setOpen({ at: "words" }) }] : []),
    ...exams.map((one) => ({ mark: one.id, icon: "record" as const, label: `${ui[one.name] as string} ${ui.examPast}`, onClick: () => setOpen({ at: "past", exam: one.id }) })),
    { mark: "dictionary", icon: "book", label: ui.dictionaryTitle, onClick: () => setOpen({ at: "dictionary" }) },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-2">
      <h1 className="sr-only">{ui.homeTabMy}</h1>
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col pb-4">
        <div className="flex min-h-13 items-center justify-end">
          <ReportsButton ui={ui} locale={locale} tab="my" />
          <IconButton name="gear" label={ui.settingsTitle} data-my-settings-open onClick={() => setOpen({ at: "settings" })} className="-me-2.5" />
        </div>
        <MenuCards>
          {last ? (
            <button type="button" data-my-last onClick={last.open} className="flex max-h-80 w-full shrink-0 grow flex-col gap-2 rounded-2xl bg-surface-raised p-5 text-start hover:bg-white/10">
              <span className="text-note text-slate-400">{last.name}</span>
              {last.text ? <span lang={targetLanguage} dir="auto" className="line-clamp-4 text-heading font-semibold text-ink">{last.text}</span> : null}
            </button>
          ) : null}
          {menu.map(({ mark, ...card }, i) => (
            <MenuCard key={mark} data-my-row={mark} {...card} tone={BIG_TONES[i] ?? "gray"} size={BIG_TONES[i] ? "big" : "small"} />
          ))}
        </MenuCards>
      </div>
      {open?.at === "scripts" && Study ? <Study ui={ui} locale={locale} start={open.id ? { script: open.id } : kept.scripts.length ? "mine" : undefined} onClose={close} /> : null}
      {open?.at === "past" && Past ? <Past ui={ui} locale={locale} openId={open.id} onClose={close} /> : null}
      {open?.at === "words" ? <SavedWords ui={ui} locale={locale} language={targetLanguage} onClose={close} /> : null}
      {open?.at === "settings" ? <MySettings ui={ui} locale={locale} onLocale={onLocale} onClose={close} /> : null}
      {open?.at === "dictionary" ? <DictionaryScreen ui={ui} language={targetLanguage} locale={locale} onClose={close} /> : null}
    </div>
  );
}

/** 저장한 단어(문장분석 · 읽기에서) — 새것부터, 누르면 그 단어의 뜻과 저장할 때 읽던 문장. */
export function SavedWords({ ui, locale, language, onClose }: { ui: UICopy; locale: Locale; language: string; onClose: () => void }) {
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
          {picked.lines?.map((line) => (
            <SavedLineCard key={line.text} line={line} ui={ui} language={language} korean={locale === "ko"} />
          ))}
          <IconButton name="trash" data-my-word-delete label={ui.delete} onClick={() => remove(picked)} className="mt-8 self-end" />
        </Plain>
      ) : (
        <Plain title={ui.vocabSavedTitle} back={ui.guideClose} onBack={onClose}>
          <div className="flex flex-col">
            {words.map((one) => (
              <GoRow key={one.id} data-my-row="word" lang={language} label={one.word} onClick={() => setPicked(one)} />
            ))}
          </div>
        </Plain>
      )}
    </FullScreenLayer>
  );
}

/** 저장할 때 읽던 문장 하나 — 그 단어는 라임, 아래 줄을 누르면 읽던 글의 그 문장으로. */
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
      {from && partOf(from.id) ? <GoRow data-my-line-source={from.id} lang={language} label={from.title} onClick={() => openReading({ id: from.id, s: from.s })} /> : null}
    </div>
  );
}
