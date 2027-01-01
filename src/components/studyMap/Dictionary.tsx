"use client";

import { DictNotesToggle } from "@/components/studyMap/DictNotes";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { readLedger } from "@/lib/curriculum/logLedger";
import { dayOfSeconds } from "@/lib/curriculum/checkState";
import { knowTag, type KnowTag } from "@/lib/curriculum/studyTimeline";
import { BodyLayer } from "@/components/FullScreenLayer";
import { TTSButton } from "@/components/TTSButton";
import { useBankTone } from "@/components/studyMap/bankTone";
import type { UICopy } from "@/lib/copy";
import { wordQuizOpen } from "@/lib/exams";
import { openLesson } from "@/lib/appIntents";
import { searchGrammar } from "@/lib/curriculum/grammarBook/en";
import { noteOpened, useLearned } from "@/lib/curriculum/learned";
import { IconButton, LEARNED_TEXT, LearnedMark } from "@/components/Controls";
import { searchDictionary, type DictEntry } from "@/lib/curriculum/dictionary";
import { fetchSenses, loadDictionary, type WordSense } from "@/lib/curriculum/dictionaryLoad";
import { BANK_CHUNK, posGroup, wordKey } from "@/lib/curriculum/vocabBank";
import { grownItems, growBank } from "@/lib/curriculum/qbank";
import { cachedGlosses, fetchWordChunk } from "@/lib/curriculum/useWordBank";
import { glossFor } from "@/lib/curriculum/stageScripts";
import { studyWith, talkCounts } from "@/lib/curriculum/wordUse";
import { StudyChipRow } from "@/components/studyMap/StudyChips";
import { SearchFieldIcon } from "@/components/TabIcons";
import { studiedDay, type Studied } from "@/lib/studied";
import type { LearningLanguageCode } from "@/lib/learningLanguages";
import { noteComprehension } from "@/lib/learner/comprehensionClient";
import { isWordSaved, keepVocabulary, loadVocabulary, saveVocabularyWords, vocabularyKey, type VocabLookupResult } from "@/lib/vocabulary";

/**
 * Quizbank 어휘 탭의 단어 사전(2026-11-04). 빈도 목록을 단어·뜻으로 찾고, 항목은 품사·단계·짧은 뜻·예문 둘.
 * 예문 파일에 둘이 안 되는 낱말은 열 때 퀴즈와 같은 문제은행(lib/curriculum/qbank.ts growBank, 열쇠 w|낱말)이 만들어 채운다
 * (2026-11-06 사용자 "검색 후 열었을 때 생성하는 흐름도") — 모두가 같이 쓴다.
 */

/** 그 언어의 사전 목록(처음 한 번 불러옴). */
export function useDictionary(language: string): DictEntry[] | null {
  const [entries, setEntries] = useState<DictEntry[] | null>(null);
  useEffect(() => {
    let live = true;
    void loadDictionary(language).then((list) => live && setEntries(list));
    return () => {
      live = false;
    };
  }, [language]);
  return entries;
}

/** 찾기·목록의 뜻: 한국어 앱은 넣어 둔 짧은 뜻, 그 밖은 이 폰에 받아 둔 카드 뜻(퀴즈·사전에서 연 묶음) — 앱 언어 아닌 뜻은 섞지 않는다. */
export function useShortMeanings(entries: readonly DictEntry[] | null, language: string, locale: string, more?: Record<string, string>): DictEntry[] | null {
  return useMemo(() => {
    if (!entries) return null;
    const saved = cachedGlosses(language, locale, Math.ceil(entries.length / BANK_CHUNK));
    return entries.map((entry) => ({ ...entry, gloss: (locale === "ko" ? entry.gloss : undefined) || more?.[entry.word] || saved.get(entry.word) }));
  }, [entries, language, locale, more]);
}

/** 사전 목록의 한 줄 — 낱말이나 표현과 짧은 뜻, 또는 문법 이름. 한 번 학습했으면 표시와 그 날짜. */
export function DictionaryRow({ ui, locale, name, lang, gloss, learned, onClick, ...data }: { ui: UICopy; locale: string; name: string; lang?: string; gloss?: string; learned: Studied | null; onClick: () => void; [key: `data-${string}`]: string | undefined }) {
  const under = [learned && studiedDay(learned.last, locale), gloss].filter(Boolean).join(" · ");
  return (
    <button type="button" {...data} onClick={onClick} className="flex min-h-12 w-full items-center gap-3 border-b border-line py-2 text-start hover:bg-white/5">
      {learned ? <LearnedMark small label={ui.learnedMark} /> : null}
      <span className="min-w-0 flex-1">
        <bdi lang={lang} dir="auto" className={`text-chat font-semibold ${learned ? LEARNED_TEXT : "text-ink"}`}>{name}</bdi>
        {under ? <span dir="auto" className="ms-3 text-note text-slate-400">{under}</span> : null}
      </span>
    </button>
  );
}

const HITS = 20;

/** 찾은 것 — 단어 · 표현 · 문법을 한 번에. 나온 종류만 제목을 단다. */
export function DictionaryHits({ ui, language, locale, entries, more, query, onWord, above = false }: { ui: UICopy; language: string; locale: string; entries: readonly DictEntry[] | null; more?: Record<string, string>; query: string; onWord: (entry: DictEntry) => void; above?: boolean }) {
  const shaped = useShortMeanings(entries, language, locale, more);
  const learned = useLearned(language);
  const [words, phrases] = useMemo(
    () => [false, true].map((phrase) => searchDictionary((shaped ?? []).filter((one) => (one.pos === "phrase") === phrase), query, HITS)) as [DictEntry[], DictEntry[]],
    [shaped, query],
  );
  const grammar = searchGrammar(language, query);
  if (!query.trim() || !shaped) return null;
  if (!words.length && !phrases.length && !grammar.length) return <p className="py-2 text-note text-slate-400">{ui.dictionaryEmpty}</p>;
  const row = (entry: DictEntry) => <DictionaryRow key={entry.word} ui={ui} locale={locale} data-dictionary-row={entry.word} name={entry.word} lang={language} gloss={entry.gloss} learned={learned(wordKey(entry.word))} onClick={() => onWord(entry)} />;
  return (
    <div className="flex flex-col gap-8">
      {words.length ? <HitGroup name={ui.partVocab}>{words.map(row)}</HitGroup> : null}
      {phrases.length ? <HitGroup name={ui.partExpression}>{phrases.map(row)}</HitGroup> : null}
      {grammar.length ? (
        <HitGroup name={ui.partGrammar}>
          {grammar.map((one) => <DictionaryRow key={one.key} ui={ui} locale={locale} data-dictionary-row={one.key} name={glossFor(one.name, locale)} learned={learned(one.key)} onClick={() => openLesson({ language, key: one.key, above })} />)}
        </HitGroup>
      ) : null}
    </div>
  );
}

const HitGroup = ({ name, children }: { name: string; children: ReactNode }) => (
  <section>
    <h3 className="text-note text-slate-400">{name}</h3>
    {children}
  </section>
);

type Shown = { text: string; gloss?: string };

/** 문제은행 예문 → 보일 줄(앱 언어 뜻). */
function grownLines(language: string, word: string, locale: string, have: readonly string[], room: number): Shown[] {
  if (room <= 0) return [];
  return grownItems(language, wordKey(word))
    .filter((item) => !have.includes(item.text))
    .slice(0, room)
    .map((item) => ({ text: item.text, gloss: glossFor(item.gloss, locale) }));
}
/**
 * 사전 몸통(찾기칸 + 목록 | 낱말 화면) — 📕 시트와 Languagebank 탭(2026-11-06 개편 1단계, studyMap/LanguageBank)이 같이 쓴다.
 * word = 이 낱말 화면으로 바로 열기(Languagebank 묶음에서 누른 낱말). onIndex = 낱말 화면 ‹ 를 눌렀을 때 바깥(색인)으로.
 */
/**
 * 사전 낱말 화면 = 퀴즈 카드(QuizPlayer CardFace)를 모두 연 모양 + 구석에 퀴즈 마지막 답이 틀렸으면 ✗, 대화에서 쓴 수(curriculum/wordUse.ts talkCounts).
 * 퀴즈 쪽 내부 구분(답한 날 수 등)은 글로 안 보인다(RULES 4 값 꼬리표).
 * 어림값은 사전에 붙이지 않는다. 열어 본 것은 장부에 찾아봄으로만.
 */
type CardUse = { tag: KnowTag | null; talk: number };
function cardStatus(language: string, word: string): CardUse {
  const key = wordKey(word);
  const mine = readLedger(language).filter((event) => event.k === key);
  return { tag: knowTag(mine, key, (t) => dayOfSeconds(t)), talk: talkCounts(mine).get(key) ?? 0 };
}

function StatusMark({ ui, status }: { ui: UICopy; status: CardUse }) {
  const quiz = status.tag?.miss ? "✗" : "";
  const talk = status.talk ? ui.tlUsedN.replace("{n}", String(status.talk)) : "";
  if (!quiz && !talk) return null;
  return (
    <span data-card-status={quiz ? "miss" : "talk"} className="ms-auto shrink-0 text-meta text-slate-400">
      {quiz ? <span className="text-bad">{quiz}</span> : null}
      {quiz && talk ? " · " : ""}
      {talk ? <span data-card-talk className="text-info">{talk}</span> : null}
    </span>
  );
}

/** 단어 저장(책갈피) — MY의 저장한 단어로. 다시 누르면 뺀다. */
function SaveWord({ ui, language, item }: { ui: UICopy; language: LearningLanguageCode; item: VocabLookupResult }) {
  const [saved, setSaved] = useState(() => isWordSaved(loadVocabulary(), item.word, language));
  const toggle = () => {
    const key = vocabularyKey({ word: item.word, languageCode: language });
    keepVocabulary(saved ? loadVocabulary().filter((one) => vocabularyKey(one) !== key) : saveVocabularyWords(loadVocabulary(), [item], language));
    if (!saved) noteComprehension(language, { kind: "save", text: item.word });
    setSaved(!saved);
  };
  return <IconButton name="bookmark" data-vocab-save={saved} filled={saved} label={saved ? ui.vocabSaved : ui.vocabSave} onClick={toggle} />;
}

/** 넘겨 보기(LanguageBank BankFlip)의 가리기: 무엇을 가렸는지 · 이미 열었는지 · 열기. */
export type CardMask = { hide: "meaning" | "word" | "example"; shown: boolean; onShow: () => void };

/** 예문 속 그 낱말을 빈칸으로(대소문자 무시, 처음 하나). 못 찾으면 null. */
function blankIn(text: string, word: string): string | null {
  const at = text.toLocaleLowerCase().indexOf(word.toLocaleLowerCase());
  return at < 0 ? null : `${text.slice(0, at)}＿＿＿${text.slice(at + word.length)}`;
}

export function DictionaryBody({ ui, language, locale, word, onIndex, onPick, search = true, back = true, mask, above = false }: { ui: UICopy; language: string; locale: string; word?: string | null; onIndex?: () => void; onPick?: (word: string) => void; search?: boolean; /** 낱말 화면의 ‹ — 목록 위에 겹쳐 연 창에는 없다(닫으면 목록). */ back?: boolean; mask?: CardMask; /** 시트 안(z-90·z-130) — 같이 배우기 수업을 맨 위 층(z-130)으로, 기본 수업 층(z-70)은 시트 뒤에 숨는다. */ above?: boolean }) {
  const tone = useBankTone();
  const entries = useDictionary(language);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<DictEntry | null>(null);
  // 연 낱말의 아는 정도 표시 — 낱말이 바뀔 때만 장부를 읽는다.
  const status = useMemo(() => (picked ? cardStatus(language, picked.word) : null), [picked, language]);
  const wantRef = useRef<string | null>(null);
  // 연 낱말의 예문이 둘이 안 되면: 이 폰에 받아 둔 문제은행 예문부터 보이고, 모자라면 서버에 키워 달라고(같은 열쇠는 10분에 한 번).
  const [making, setMaking] = useState<string | null>(null);
  // 앱 언어 뜻(2026-11-06 사용자 "뜻 넣어줘"): 낱말 카드 묶음(퀴즈와 같은 것 — 처음이면 서버가 묶음째 만들어 모두가 같이 씀)의 뜻과
  // 사전 예문의 앱 언어 뜻. 넣어 둔 한국어 짧은 뜻(영어 학습)은 한국어 앱에서 그대로 먼저.
  const [cardGloss, setCardGloss] = useState<Record<string, string>>({});
  const [lineGloss2, setLineGloss2] = useState<Record<string, string>>({});
  // 여러 뜻(2026-11-06 사용자 "뜻이 여러 개일 때는?" → "붙여줘"): 서버가 낱말 × 앱 언어마다 한 번 만들어 고정(server/wordSenses.ts).
  // 둘 이상이면 뜻 한 줄 대신 번호 목록(뜻 · 품사 · 그 뜻 예문). 하나면 위 뜻 한 줄 그대로.
  const [senses, setSenses] = useState<Record<string, WordSense[]>>({});
  const [grown, setGrown] = useState(0);
  const haveLines = (entry: DictEntry) => [entry.line, entry.line2?.text].filter((one): one is string => Boolean(one));
  const made = useMemo(
    () => (picked && (picked.lineCount ?? 0) < 2 ? grownLines(language, picked.word, locale, haveLines(picked), 2 - haveLines(picked).length) : []),
    // grown은 받아 온 뒤 다시 읽게 하는 표시.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picked, language, locale, grown],
  );
  const openEntry = (entry: DictEntry) => {
    setPicked(entry);
    wantRef.current = entry.word;
    onPick?.(entry.word);
    noteOpened(language, wordKey(entry.word));
    if (!senses[entry.word]) {
      void fetchSenses(language, locale, entry.word).then((list) => {
        if (list.length) setSenses((now) => ({ ...now, [entry.word]: list }));
      });
    }
    if (typeof entry.rank === "number" && !cardGloss[entry.word]) {
      void fetchWordChunk(language, locale, Math.floor(entry.rank / BANK_CHUNK)).then(({ cards, dict }) => {
        const words = Object.fromEntries(cards.filter((card) => typeof card.gloss === "string" && card.gloss).map((card) => [card.w, card.gloss]));
        const lines = Object.fromEntries(Object.values(dict).flat().filter((line) => typeof line.gloss === "string" && line.gloss && line.gloss !== line.text).map((line) => [line.text, line.gloss]));
        setCardGloss((now) => ({ ...now, ...words }));
        setLineGloss2((now) => ({ ...now, ...lines }));
      });
    }
    if ((entry.lineCount ?? 0) >= 2) return;
    const have = haveLines(entry);
    if (grownLines(language, entry.word, locale, have, 2 - have.length).length >= 2 - have.length) return;
    setMaking(entry.word);
    void growBank(language, locale, [{ key: wordKey(entry.word), stage: Math.min(5, entry.stage) }]).finally(() => {
      setMaking((now) => (now === entry.word ? null : now));
      setGrown((n) => n + 1);
    });
  };
  // 바깥에서 고른 낱말이 오면 목록이 불러와진 뒤 그 낱말 화면으로(같은 낱말은 한 번).
  useEffect(() => {
    if (!word || !entries || wantRef.current === word) return;
    wantRef.current = word;
    const hit = entries.find((one) => one.word === word);
    if (hit) openEntry(hit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word, entries]);
  const posName: Record<string, string> = { noun: ui.posNoun, verb: ui.posVerb, adj: ui.posAdj, adv: ui.posAdv, function: ui.posFunction };
  const veiled = (part: CardMask["hide"]) => Boolean(mask && !mask.shown && mask.hide === part);
  const anyVeil = Boolean(mask && !mask.shown);
  const veil = (
    <button type="button" data-flip-veil onClick={mask?.onShow} aria-label={ui.flipReveal} title={ui.flipReveal} className="mt-2 block w-full rounded-lg border border-dashed border-line px-3 py-2 text-start text-chat text-slate-500 hover:bg-white/5">
      ＿＿＿
    </button>
  );
  /** 가린 예문(낱말 가림·예문 가림이면 그 낱말 자리 빈칸, 예문 가림인데 못 찾으면 통째로). */
  const exampleText = (text: string, word: string) => {
    if (!veiled("word") && !veiled("example")) return text;
    return blankIn(text, word) ?? (veiled("example") ? "＿＿＿" : text);
  };
  // 예문 뜻은 한국어·영어만 있다 — 한국어가 아닌 앱 언어에는 한국어를 보이지 않는다.
  const lineGloss = (entry: DictEntry) => lineGloss2[entry.line ?? ""] || (locale === "ko" ? entry.lineKo || entry.lineEn : entry.lineEn);
  const many = (picked && senses[picked.word]) || [];
  const meaning = picked ? (locale === "ko" ? picked.gloss : undefined) || cardGloss[picked.word] || many[0]?.gloss : undefined;
  return (
    <>
              {search && !picked ? (
              <form
                role="search"
                className="relative mt-3"
                onSubmit={(event) => event.preventDefault()}
              >
                <input
                  dir="auto"
                  value={query}
                  aria-label={ui.dictionarySearch}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPicked(null);
                  }}
                  className={`w-full rounded-xl border border-line bg-transparent py-2 pe-3 ps-9 text-chat text-slate-100 outline-none ${tone.focus}`}
                />
                <SearchFieldIcon />
              </form>
              ) : null}
              {picked ? (
                <div data-dictionary-entry className="mt-3 min-h-0 overflow-y-auto">
                  {mask || !back ? null : <button
                    type="button"
                    data-dictionary-back
                    onClick={() => {
                      setPicked(null);
                      wantRef.current = null;
                      onIndex?.();
                    }}
                    className="text-meta text-slate-400 hover:text-ink"
                  >
                    <span aria-hidden className="rtl:rotate-180">‹ </span>
                    {ui.dictionaryTitle}
                  </button>}
                  <div data-dictionary-card="1" className="mt-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <p dir="auto" data-card-word className="text-xl font-semibold text-ink">{veiled("word") ? <button type="button" data-flip-veil onClick={mask?.onShow} aria-label={ui.flipReveal} className="text-slate-500">＿＿＿</button> : picked.word}</p>
                    {veiled("word") ? null : <TTSButton text={picked.word} ariaLabel={ui.listen} />}
                    {mask || !meaning ? null : <SaveWord key={picked.word} ui={ui} language={language as LearningLanguageCode} item={{ word: picked.word, gloss: meaning, senses: many.length ? many.map((sense) => ({ gloss: sense.gloss, ...(sense.example ? { example: sense.example } : {}) })) : undefined, example: picked.line }} />}
                    {status && wordQuizOpen(language) ? <StatusMark ui={ui} status={status} /> : null}
                  </div>
                  {picked.reading && !veiled("word") ? <p dir="auto" className="mt-0.5 text-meta text-slate-400">{picked.reading}</p> : null}
                  <p className="mt-1 text-meta text-slate-400">
                    {picked.pos === "phrase" ? ui.partExpression : (posName[posGroup(picked.pos)] ?? picked.pos)}
                    {wordQuizOpen(language) ? (
                      <>
                        <span className="mx-1.5">·</span>
                        {ui.dictionaryStage.replace("{n}", String(picked.stage))}
                      </>
                    ) : null}
                  </p>
                  {(() => {
                    if (veiled("meaning")) return veil;
                    if (many.length >= 2) {
                      return (
                        <ol data-dictionary-senses className="mt-2 flex flex-col gap-2">
                          {many.map((sense, index) => (
                            <li key={sense.gloss} className="flex gap-2">
                              <span className="w-4 shrink-0 text-meta text-slate-500">{index + 1}.</span>
                              <div className="min-w-0">
                                <p dir="auto" className="text-chat text-ink">
                                  {sense.gloss}
                                  {sense.pos ? <span className="ms-1.5 text-meta text-slate-500">{posName[posGroup(sense.pos)] ?? ""}</span> : null}
                                </p>
                                {sense.example ? (
                                  <div className="mt-0.5 flex flex-wrap items-start gap-x-1">
                                    <p dir="auto" className="min-w-0 flex-1 text-meta text-slate-300">{exampleText(sense.example, picked.word)}</p>
                                    {anyVeil ? null : <DictNotesToggle text={sense.example} language={language} label={ui.dictionaryTitle} />}
                                  </div>
                                ) : null}
                                {sense.example && sense.exampleGloss && sense.exampleGloss !== sense.example ? <p dir="auto" className="text-meta text-slate-500">{sense.exampleGloss}</p> : null}
                              </div>
                            </li>
                          ))}
                        </ol>
                      );
                    }
                    return meaning ? <p dir="auto" data-dictionary-gloss className="mt-2 text-chat text-ink">{meaning}</p> : null;
                  })()}
                  {(() => {
                    const shown: Shown[] = [
                      ...(picked.line ? [{ text: picked.line, gloss: lineGloss(picked) }] : []),
                      ...(picked.line2 ? [{ text: picked.line2.text, gloss: lineGloss2[picked.line2.text] || (locale === "ko" ? picked.line2.ko || picked.line2.en : picked.line2.en) }] : []),
                      ...made,
                      // 여러 뜻 목록에 이미 나온 문장은 다시 보이지 않는다.
                    ].filter((one) => !(senses[picked.word] ?? []).some((sense) => (senses[picked.word]?.length ?? 0) >= 2 && sense.example === one.text));
                    const busy = making === picked.word;
                    if (!shown.length && !busy) return null;
                    return (
                      <div data-dictionary-examples className="mt-4">
                        <p className="text-meta text-slate-500">{ui.dictionaryExample}</p>
                        {shown.map((one) => (
                          <div key={one.text} className="mt-1.5 flex flex-wrap items-start gap-x-1 first-of-type:mt-0.5">
                            <p dir="auto" className="min-w-0 flex-1 text-chat text-ink">{exampleText(one.text, picked.word)}</p>
                            {anyVeil ? null : <DictNotesToggle text={one.text} language={language} label={ui.dictionaryTitle} />}
                            {one.gloss && one.gloss !== one.text && !veiled("meaning") ? <p dir="auto" className="mt-0.5 basis-full text-meta text-slate-400">{one.gloss}</p> : null}
                          </div>
                        ))}
                        {busy ? <p aria-busy className="mt-1.5 animate-pulse text-meta text-slate-500">…</p> : null}
                      </div>
                    );
                  })()}
                  {anyVeil ? null : (
                    <StudyWithRow
                      above={above}
                      ui={ui}
                      language={language}
                      locale={locale}
                      word={picked.word}
                      lines={[picked.line, picked.line2?.text, ...made.map((one) => one.text), ...(senses[picked.word] ?? []).map((sense) => sense.example)].filter((one): one is string => Boolean(one))}
                    />
                  )}
                  </div>
                </div>
              ) : (
                <div className="mt-3 min-h-0 overflow-y-auto">
                  <DictionaryHits ui={ui} language={language} locale={locale} entries={entries} more={cardGloss} query={query} onWord={openEntry} above={above} />
                </div>
              )}
    </>
  );
}

/** 사전 시트 — 낱말 하나의 화면. 둘러보는 사전은 studyMap/DictionaryScreen. */
export function DictionarySheet({ ui, language, locale, word, title, onClose, back = true, above = false }: { ui: UICopy; language: string; locale: string; word: string; title?: string; onClose: () => void; back?: boolean; /** 대화·통화(z-[95]) 위에서 열 때. */ above?: boolean }) {
  const [pick, setPick] = useState<string | undefined>(word);
  return (
    <BodyLayer>
      <div className={`fixed inset-0 ${above ? "z-[130]" : "z-[90]"} flex items-end justify-center bg-black/60 sm:items-center`} onClick={onClose}>
        <div
          role="dialog"
          aria-modal="true"
          data-dictionary
          onClick={(event) => event.stopPropagation()}
          className="flex max-h-[80vh] w-full max-w-md flex-col rounded-t-2xl border border-line bg-surface p-4 sm:rounded-2xl"
        >
          <div className="flex items-center gap-2">
            <h3 className="min-w-0 flex-1 text-note font-semibold text-ink">{title ?? ui.dictionaryTitle}</h3>
            <button type="button" aria-label={ui.billingClose} onClick={onClose} className="rounded-lg px-2 py-1 text-note text-slate-400 hover:bg-white/10">
              ✕
            </button>
          </div>
          <DictionaryBody ui={ui} language={language} locale={locale} word={pick} back={back} onIndex={() => setPick(undefined)} onPick={setPick} above />
          {/* 사전 시트 아래 네이티브 하나(읽는 시트 끝 — My·Quizbank에서 열 때만, 대화·통화 위(above)에서는 없음: 쓰고 말하는 흐름 위라서). */}
        </div>
      </div>
    </BodyLayer>
  );
}

/**
 * 같이 배우기(2026-11-09 사용자 "자주 쓰는 단어를 바탕으로 추천카드"): 이 낱말이 든 표현 · 예문에 든 문장구조·문법 — 퀴즈로 덜 다진 것 먼저, 최대 셋.
 * 누르면 그 수업(openLesson). 고르기는 curriculum/wordUse.ts studyWith(모델 없음). 없으면 안 보임.
 */
function StudyWithRow({ ui, language, locale, word, lines, above }: { ui: UICopy; language: string; locale: string; word: string; lines: readonly string[]; above: boolean }) {
  const key = lines.join("\n");
  const list = useMemo(
    () => studyWith({ language, locale, word, lines, events: readLedger(language), dayOf: (t) => dayOfSeconds(t) }),
    // 낱말·예문이 바뀔 때만.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, locale, word, key],
  );
  return <StudyChipRow ui={ui} language={language} list={list} above={above} />;
}
