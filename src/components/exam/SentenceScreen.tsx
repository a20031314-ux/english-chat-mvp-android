"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BottomBar, CALL_BUTTON, INLINE_BUTTON, IconButton } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { EXAM_SPEECH, EXAM_VOICE } from "@/components/exam/opic/QuestionScreen";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { Attempt } from "@/components/speech/Attempt";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { LineGrade, useHearing } from "@/components/studyMap/LineParts";
import { TTSButton } from "@/components/TTSButton";
import { useEnglishAnalysisOptional } from "@/contexts/EnglishAnalysisContext";
import { usePremium } from "@/contexts/PremiumContext";
import type { UICopy } from "@/lib/copy";
import type { ExamScreen } from "@/lib/exam/kit";
import { compareToTarget } from "@/lib/roleplay/practice";
import { sayLine } from "@/lib/speech/sayLine";
import { translateUtterance } from "@/lib/translateUtterance";
import { stopTts } from "@/lib/ttsPlayer";

/**
 * 문장 하나 — 시험 탭 어디서든 문장을 누르면 나오는 같은 화면(OPIc 스크립트·추천 스크립트, TOEIC·TOEFL의 근거 문장).
 * 문장 → 뜻 → 듣기 · 따라 말하기(마이크) · 분석 → 📕. 읽는 화면이라 맨 아래 버튼이 없고, 말하는 동안에만 [다 말했어요]가 나온다.
 */
export function SentenceBody({ ui, locale, label, top, en, ko, own = false, children, place, count, onMove }: { ui: UICopy; locale: ExamScreen["locale"]; /** 문장이 놓인 상황. */ label?: string; /** 자리를 바꾸거나 고치는 칸 — 없으면 문장 그대로. */ top?: ReactNode; en: string; /** 넣어 둔 해석(한국어 앱, 고치지 않은 줄). */ ko?: string; /** 내가 쓴 말이 들었나. */ own?: boolean; children?: ReactNode; place?: number; count?: number; onMove?: (to: number) => void }) {
  const analysis = useEnglishAnalysisOptional();
  const say = useSay(en, locale);
  const [asked, setAsked] = useState<{ en: string; text: string | null } | null>(null);
  const meaning = ko || (asked?.en === en ? asked.text : null);
  const translate = () => {
    setAsked({ en, text: null });
    void translateUtterance({ text: en, locale, interfaceLanguage: locale, targetLanguage: "en" })
      .catch(() => null)
      .then((text) => setAsked((now) => (now?.en === en ? (text ? { en, text } : null) : now)));
  };
  return (
    <>
      <section data-study-sentence className="flex flex-col gap-2">
        {label || onMove ? (
          <div className="flex min-h-11 items-center">
            <p className="min-w-0 flex-1 text-note text-slate-400">{label}</p>
            {onMove && count! > 1 ? (
              <div className="-me-2.5 flex">
                <IconButton data-study-prev name="back" label={ui.studyChapterPrev} disabled={place === 0} onClick={() => onMove(place! - 1)} />
                <IconButton data-study-next name="go" label={ui.studyChapterNext} disabled={place === count! - 1} onClick={() => onMove(place! + 1)} />
              </div>
            ) : null}
          </div>
        ) : null}
        {top ?? <p lang="en" dir="ltr" className="text-focus font-bold leading-snug text-ink">{en}</p>}
        {meaning ? <p lang={locale} dir="auto" data-study-meaning className="text-chat leading-relaxed text-slate-300">{meaning}</p> : null}
        <div className="-ms-2.5 flex flex-wrap items-center gap-x-4">
          {/* 앱이 쓴 문장만 공용 목소리로 — 내가 쓴 말이 들면 이 폰에서만 듣는다. */}
          <TTSButton text={en} lang={EXAM_SPEECH} voice={own ? undefined : EXAM_VOICE} ariaLabel={ui.listen} />
          <IconButton data-study-speak name="mic" label={say.said ? ui.roleplayPracticeRetry : ui.roleplayPracticeCta} disabled={say.limited || say.listening} onClick={say.start} />
          {ko || locale === "en" || meaning ? null : (
            <button type="button" data-study-translate disabled={asked?.en === en} onClick={translate} className={INLINE_BUTTON}>
              {asked?.en === en ? ui.translating : ui.translation}
            </button>
          )}
          {analysis ? (
            <button type="button" data-study-analyze onClick={() => analysis.open({ selectedText: en, contextSentence: en, sourceType: "conversation", language: "en", intent: "sentence" })} className={INLINE_BUTTON}>
              {ui.insightAnalyze}
            </button>
          ) : null}
        </div>
        <DictNotes key={en} text={en} language="en" locale={locale} />
      </section>
      <Heard ui={ui} en={en} say={say} />
      {children}
      {say.listening ? (
        <BottomBar>
          <button type="button" data-study-said onClick={say.hearing.saidAll} className={CALL_BUTTON}>{ui.scriptSaidAll}</button>
        </BottomBar>
      ) : null}
    </>
  );
}

/** 어디서든 덮어 여는 전체 화면. */
export function SentenceScreen({ ui, locale, en, ko, onClose }: { ui: UICopy; locale: ExamScreen["locale"]; en: string; ko?: string; onClose: () => void }) {
  return (
    <FullScreenLayer>
      <Plain title={ui.inspectTabSentence} back={ui.guideClose} onBack={onClose}>
        <SentenceBody ui={ui} locale={locale} en={en} ko={locale === "ko" ? ko : undefined} />
      </Plain>
    </FullScreenLayer>
  );
}

/** 따라 말하기 — 들린 말과 낱말을 대 보기만 한다(AI 판단 없음). */
function useSay(en: string, locale: ExamScreen["locale"]) {
  const { isPremium } = usePremium();
  const hearing = useHearing();
  const [listening, setListening] = useState(false);
  const [limited, setLimited] = useState(false);
  const [result, setResult] = useState<{ en: string; said: Awaited<ReturnType<typeof sayLine>> } | null>(null);
  const gone = useRef(false);
  const end = useRef<(() => void) | null>(null);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      end.current?.();
    };
  }, []);
  const listen = async () => {
    stopTts();
    setListening(true);
    const { onReady, ...options } = hearing.options;
    // scriptId가 있어야 서버가 낱말 대조만 하고(모델 없음), 한 번에 200자까지만 받는다.
    const said = await sayLine(en.slice(0, 200), { targetLanguage: "en", nativeLanguage: locale, isPremium, scriptId: "opic", mode: "shadow", compareOnly: true, onLimit: () => { if (!gone.current) setLimited(true); }, ...options, onReady: (endNow) => { end.current = endNow; onReady(endNow); } });
    end.current = null;
    if (gone.current) return;
    hearing.takeStuck();
    setListening(false);
    setResult({ en, said });
  };
  return { hearing, listening, limited, said: result?.en === en ? result.said : null, start: () => void listen() };
}

function Heard({ ui, en, say: { listening, limited, said } }: { ui: UICopy; en: string; say: ReturnType<typeof useSay> }) {
  const compared = said?.heard ? compareToTarget(en, said.heard) : null;
  if (!listening && !limited && !said) return null;
  return (
    <section data-study-say aria-live="polite" className="flex flex-col gap-2">
      {listening ? <p className="text-note text-slate-300">{ui.roleplayPracticeListening}</p> : null}
      {limited ? <p className="text-note text-warn">{ui.scriptLimit}</p> : null}
      {listening || !said ? null : !compared ? (
        <p className="text-note text-slate-300">{ui.opicNotHeard}</p>
      ) : (
        <>
          <Attempt outcomes={compared.outcomes} ui={ui} pauses={said.pauses} />
          {compared.clean ? <LineGrade ui={ui} exact unclear={said.unclear} pauses={said.pauses} /> : null}
        </>
      )}
    </section>
  );
}
