"use client";

/**
 * 통화 끝 화면 — 방금(또는 지난) 통화를 돌아보는 곳. 읽는 곳이라 맨 아래 버튼이 없다(hub/app/DESIGN.md).
 * 위에서 아래로: 튜터 메모 → 고친 문장 → 들어가는 줄(대본 · 대화 시뮬레이션 · 글자). 대본은 한 화면을 따로 쓴다.
 * 끝난 통화(RoleplayScreen)와 지난 통화(RoleplayPast)가 같이 쓴다.
 */
import { useEffect, useState, type ReactNode } from "react";
import { GoRow, IconButton } from "@/components/Controls";
import { FixedLine } from "@/components/conversation/FixedLine";
import { LineMeaning } from "@/components/conversation/LineMeaning";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { RoleplayLine } from "@/components/RoleplayReview";
import { CallPages, LearnerComposing, MeFace, TutorNote } from "@/components/roleplay/CallParts";
import { CallReplay } from "@/components/roleplay/CallReplay";
import { SayItBack } from "@/components/speech/Attempt";
import { formatCallTime } from "@/components/speech/CallKit";
import { DictNotes } from "@/components/studyMap/DictNotes";
import { StudyChips } from "@/components/studyMap/StudyChips";
import { TTSButton } from "@/components/TTSButton";
import { chatPartnerForLanguage, type TutorGender } from "@/lib/chatPartner";
import type { Locale, UICopy } from "@/lib/copy";
import { rememberFix } from "@/lib/curriculum/gaps";
import type { LearningLanguageCode } from "@/lib/learningLanguages";
import { learnerLineView } from "@/lib/roleplay/lineView";
import type { Practice } from "@/lib/roleplay/practice";
import type { StuckTurn, TranscriptLine } from "@/lib/roleplay/review";
import { useTutorGender } from "@/lib/tutorGender";

type SayAgain = (target: string) => Promise<{ heard: string; practice: Practice | null }>;

export type CallEndProps = {
  ui: UICopy;
  locale: LearningLanguageCode;
  language: string;
  scenarioId: string;
  /** 상황 통화의 이름. 그냥 대화는 없음 — 튜터 이름이 제목. */
  title?: string;
  /** 직접 만든 튜터의 이름. */
  name?: string;
  gender?: TutorGender;
  voice?: string;
  /** 지난 통화의 날짜. */
  when?: string;
  seconds: number;
  note?: string;
  lines: readonly TranscriptLine[];
  /** 대화 시뮬레이션 — 그냥 대화에만. */
  replay?: { callId: string; level: number };
  isPremium: boolean;
  onSayAgain: SayAgain;
  onReview: (turn: StuckTurn) => void;
  onLetters?: () => void;
  onClose: () => void;
  /** 줄들 아래 — 고쳐 씀 짝, 광고. */
  children?: ReactNode;
  /** 대본 위에 뜨는 창(막힌 곳). */
  panel?: ReactNode;
};

export function CallEnd({ ui, locale, language, scenarioId, title, name, gender, voice, when, seconds, note, lines, replay, isPremium, onSayAgain, onReview, onLetters, onClose, children, panel }: CallEndProps) {
  const [reading, setReading] = useState(false);
  const chosen = useTutorGender(language);
  const heading = title ?? name ?? chatPartnerForLanguage(language, gender ?? chosen).givenName;
  return (
    <FullScreenLayer>
      <header data-call-summary className="flex min-h-13 shrink-0 items-center gap-2 border-b border-line ps-4 pt-[env(safe-area-inset-top)]">
        <div className="min-w-0 flex-1 py-2">
          <h2 dir="auto" className="truncate text-start text-title font-bold text-ink">{heading}</h2>
          <p className="text-note tabular-nums text-slate-400">{[when, formatCallTime(seconds)].filter(Boolean).join(" · ")}</p>
        </div>
        <IconButton name="close" label={ui.billingClose} onClick={onClose} className="me-1" />
      </header>
      <div data-call-end-body className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 [&>*]:shrink-0">
        {note ? <TutorNote text={note} /> : null}
        <FixedLines ui={ui} locale={locale} language={language} lines={lines} onSayAgain={onSayAgain} />
        <div>
          <GoRow label={ui.callTranscript} data-call-transcript="" onClick={() => setReading(true)} />
          {replay ? <CallReplay ui={ui} language={language} locale={locale} scenarioId={scenarioId} callId={replay.callId} said={lines} level={replay.level} isPremium={isPremium} gender={gender} voice={voice} /> : null}
          {onLetters ? <GoRow label={ui.notebookScript} data-call-homework="letters" onClick={onLetters} /> : null}
        </div>
        {children}
      </div>
      {reading ? (
        <FullScreenLayer>
          <header className="flex min-h-13 shrink-0 items-center border-b border-line pe-4 pt-[env(safe-area-inset-top)]">
            <IconButton name="back" label={ui.billingClose} onClick={() => setReading(false)} />
            <h2 className="min-w-0 flex-1 truncate text-title font-bold text-ink">{ui.callTranscript}</h2>
          </header>
          <CallPages ui={ui}>
            {lines.map((line, index) => {
              const view = learnerLineView([...lines], index, { showAll: true, over: true });
              if (view === "hidden") return null;
              if (view === "waiting") return <LearnerComposing key={index} />;
              return <RoleplayLine key={index} line={line} ui={ui} face={line.who === "learner" ? <MeFace /> : undefined} voice={voice} locale={locale} language={language} onReview={onReview} />;
            })}
          </CallPages>
          {panel}
        </FullScreenLayer>
      ) : null}
    </FullScreenLayer>
  );
}

/** 내가 한 말 가운데 고친 것만 — 틀린 말 옆에 맞는 말, 까닭, 사전 주석. 누르면 그 문장의 뜻. */
function FixedLines({ ui, locale, language, lines, onSayAgain }: { ui: UICopy; locale: LearningLanguageCode; language: string; lines: readonly TranscriptLine[]; onSayAgain: SayAgain }) {
  const fixed = lines.filter((line) => line.who === "learner" && rightOf(line));
  // 이 화면에서 본 고친 말은 이어지는 공부의 빈틈으로 남긴다(curriculum/gaps.ts, 이 폰만).
  useEffect(() => {
    for (const line of lines) if (line.who === "learner" && line.better) rememberFix(language, { wrong: line.text, right: line.better, note: line.about ?? "" });
  }, [lines, language]);
  if (!fixed.length) return null;
  return (
    <section data-call-fixes={fixed.length} className="flex flex-col">
      <h3 className="text-title font-bold text-ink">{ui.chatCorrectionView}</h3>
      <ul>
        {fixed.map((line, index) => (
          <FixedRow key={index} ui={ui} locale={locale} language={language} line={line} onSayAgain={onSayAgain} />
        ))}
      </ul>
    </section>
  );
}

const rightOf = (line: TranscriptLine) => (line.meant || line.better || line.smoother || "").trim();

function FixedRow({ ui, locale, language, line, onSayAgain }: { ui: UICopy; locale: LearningLanguageCode; language: string; line: TranscriptLine; onSayAgain: SayAgain }) {
  const [saying, setSaying] = useState(false);
  const [open, setOpen] = useState(false);
  const right = rightOf(line);
  const said = line.meant ? right : <FixedLine said={line.text} right={right} better={!line.better} />;
  return (
    <li data-call-fix className="flex flex-col gap-1 border-b border-line py-4 last:border-b-0">
      {line.meant ? <p dir="auto" className="text-chat text-slate-400">{line.text}</p> : null}
      {line.meant || language === locale ? (
        <p dir="auto" className="text-title leading-relaxed text-ink">{said}</p>
      ) : (
        <button type="button" dir="auto" data-call-fix-line aria-expanded={open} onClick={() => setOpen((on) => !on)} className="text-start text-title leading-relaxed text-ink">{said}</button>
      )}
      {open ? <LineMeaning ui={ui} text={right} language={language} locale={locale} /> : null}
      {line.about ? <p dir="auto" className="text-note leading-relaxed text-slate-300">{line.about}</p> : null}
      <DictNotes text={right} language={language} locale={locale as Locale} />
      <StudyChips ui={ui} language={language} locale={locale} line={right} said={line.text} scene={{ line: right, said: line.text }} title={false} />
      <div className="-ms-2.5 flex items-center">
        <TTSButton text={right} ariaLabel={ui.listen} className="my-0" />
        <IconButton name="mic" data-call-say label={ui.roleplaySayAgain} onClick={() => setSaying((on) => !on)} />
      </div>
      {saying ? <SayItBack target={right} ui={ui} onListen={onSayAgain} now /> : null}
    </li>
  );
}
