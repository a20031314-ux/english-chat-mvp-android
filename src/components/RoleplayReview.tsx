"use client";

import { ChatFaceSlot } from "@/components/speech/CallKit";
import { useRef, useState, type ReactNode } from "react";
import { CALL_BUTTON, IconButton, INLINE_BUTTON } from "@/components/Controls";
import { FixedLine } from "@/components/conversation/FixedLine";
import { BodyLayer } from "@/components/FullScreenLayer";
import { ReportContentDialog } from "@/components/ReportContentDialog";
import { TTSButton } from "@/components/TTSButton";
import { SayItBack } from "@/components/speech/Attempt";
import type { Practice } from "@/lib/roleplay/practice";
import type { Review, StuckTurn, TranscriptLine } from "@/lib/roleplay/review";
import type { UICopy } from "@/lib/copy";
import { splitSentences } from "@/lib/splitSentences";
import { correctedHighlightParts, originalHighlightParts } from "@/lib/textDiff";

/**
 * 내가 한 말 — 틀린 곳만 표시(사용자 2026-11-01 "사용자 문장을 모두 지우지 말고 틀린 부분만 표시하고, 정답 문장도 그렇게").
 * 틀린 낱말·글자는 빨간 취소선, 빠진 말 자리는 ‸. 나머지는 그대로.
 */
export function SaidWithMistakes({ said, right, className = "" }: { said: string; right: string; className?: string }) {
  // ‸는 정말 빠진 말 자리에만: 바로 앞이 틀린 곳이면 바꿔 쓴 것(취소선이 이미 보여 줌), 문장부호만 빠진 것도 표시하지 않는다.
  const parts = originalHighlightParts(said, right).filter(
    (part, index, all) => !part.missingHint || (/[\p{L}\p{N}]/u.test(part.missingHint) && !lastWordWasWrong(all, index)),
  );
  return (
    <span dir="auto" className={className} data-fix-said>
      {parts.map((part, index) =>
        part.missingHint ? (
          <span key={index} aria-hidden className="mx-px font-semibold text-bad">
            ‸
          </span>
        ) : part.error ? (
          <span key={index} className="text-bad line-through decoration-bad">
            {part.text}
          </span>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </span>
  );
}

function lastWordWasWrong(parts: ReturnType<typeof originalHighlightParts>, index: number): boolean {
  for (let at = index - 1; at >= 0; at -= 1) {
    const part = parts[at]!;
    if (!part.text.trim()) continue;
    return part.error;
  }
  return false;
}

/** 고친 문장 — 바뀐·새로 들어간 곳만 초록 굵게, 나머지는 보통 글자. */
export function RightWithChanges({ said, right, className = "" }: { said: string; right: string; className?: string }) {
  const parts = correctedHighlightParts(said, right);
  return (
    <span dir="auto" className={className} data-fix-right>
      {parts.map((part, index) =>
        part.added && /[\p{L}\p{N}]/u.test(part.text) ? (
          <span key={index} className="font-semibold text-good">
            {part.text}
          </span>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </span>
  );
}

/** A line of the transcript, with the offer on it when the turn was a struggle. */
export type { TranscriptLine } from "@/lib/roleplay/review";

/**
 * 끝난 통화의 대본 한 줄 — 넘겨 보는 장(CallPages) 안이라 펼치는 것이 없다(사용자 2026-11-01).
 * 글을 누르면 그 문장의 분석. 튜터 줄에는 듣기와 신고, 고친 내 줄은 그 자리에 맞는 말. 까닭과 다시 말하기는 통화 끝 화면의 고친 문장에.
 */
export function RoleplayLine({ line, ui, face, voice, report, onReview, onAnalyze }: {
  line: TranscriptLine;
  ui: UICopy;
  /** 줄 옆 얼굴 — 나 오른쪽(채팅과 같게, 2026-11-01). */
  face?: ReactNode;
  /** 그 통화의 튜터 목소리 — 듣기가 그 사람 소리로. */
  voice?: string;
  /** 튜터 줄에 신고. */
  report?: { locale: string; language: string };
  onReview: (turn: StuckTurn) => void;
  /** 문장분석을 연다. 마이크가 닫힌 곳에서만. */
  onAnalyze?: (text: string) => void;
}) {
  const mine = line.who === "learner";
  const other = mine ? line.meant || (line.better ? "" : line.smoother) : "";
  return (
    <li className={`mb-4 flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[80%] flex-col ${mine ? "items-end" : "items-start"}`}>
        <div className={`flex flex-col gap-1 rounded-2xl px-3 py-2 ${mine ? "bg-white/10" : "bg-surface-raised"}`}>
          <p dir="auto" className="text-chat leading-relaxed text-ink">
            {mine && line.better ? (
              <Sentence text={line.better} onOpen={onAnalyze}><FixedLine said={line.text} right={line.better} /></Sentence>
            ) : (
              pieces(line.text).map((piece, index) => <Sentence key={index} text={piece} onOpen={line.text === "…" ? undefined : onAnalyze}>{piece}</Sentence>)
            )}
            {/* 받아쓰기가 확신이 낮은 내 말: 끝에 "?" 하나, 누르면 한 줄 설명. */}
            {mine && line.unsure ? <UnsureMark text={ui.heardUnsure} /> : null}
          </p>
          {line.translation ? <p dir="auto" className="text-note leading-relaxed text-slate-400">{line.translation}</p> : null}
          {other ? <p dir="auto" className="text-note leading-relaxed text-info">{other}</p> : null}
          {line.tip ? <p dir="auto" className="text-note leading-relaxed text-warn">{line.tip}</p> : null}
          {!mine && line.missed ? <p data-line-again className="text-note text-slate-400">{ui.roleplayMissed}</p> : null}
        </div>
        {line.stuck ? <button type="button" onClick={() => onReview(line.stuck!)} className={INLINE_BUTTON}>{ui.roleplayWhyStuck}</button> : null}
        {!mine && line.text.trim() && line.text !== "…" ? (
          <div className="flex items-center">
            <TTSButton text={line.text} voice={voice} ariaLabel={ui.listen} className="my-0" />
            {report ? <LineReport ui={ui} text={line.text} {...report} /> : null}
          </div>
        ) : null}
      </div>
      {mine && face ? <ChatFaceSlot>{face}</ChatFaceSlot> : null}
    </li>
  );
}

/** 줄을 문장마다 — 사이의 빈칸은 앞 문장에 붙여 글이 그대로 이어지게. */
function pieces(text: string): string[] {
  const starts: number[] = [];
  let from = 0;
  for (const sentence of splitSentences(text)) {
    const at = text.indexOf(sentence, from);
    if (at < 0) return [text];
    starts.push(at);
    from = at + sentence.length;
  }
  return starts.length ? starts.map((at, index) => text.slice(index ? at : 0, starts[index + 1])) : [text];
}

function Sentence({ text, onOpen, children }: { text: string; onOpen?: (text: string) => void; children: ReactNode }) {
  if (!onOpen) return <>{children}</>;
  return <span role="button" tabIndex={0} data-line-open onClick={() => onOpen(text.trim())} onKeyDown={(event) => { if (event.key === "Enter") onOpen(text.trim()); }} className="cursor-pointer">{children}</span>;
}

/**
 * The panel itself. `review` is null while it is being put together, and
 * `failed` says the attempt came back with nothing.
 *
 * Anchored to the bottom rather than centred: it is read on a phone, with a
 * thumb on the close button, and it is capped so the conversation it is about
 * stays visible behind it.
 */
export function RoleplayReviewPanel({
  turn,
  review,
  failed,
  ui,
  onClose,
  onSayItBack,
}: {
  turn: StuckTurn;
  review: Review | null;
  failed: boolean;
  ui: UICopy;
  onClose: () => void;
  /** Listen once and read the attempt. Absent where there is no microphone. */
  onSayItBack?: (target: string) => Promise<{ heard: string; practice: Practice | null }>;
}) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const toBottom = () => {
    const panel = scroller.current;
    if (!panel) return;
    panel.scrollTo({ top: panel.scrollHeight, behavior: "smooth" });
  };

  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-end bg-black/70">
      <div ref={scroller} data-call-review className="flex max-h-[80%] flex-col gap-4 overflow-y-auto rounded-t-2xl bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <header className="-me-2 flex items-center">
          <h3 className="min-w-0 flex-1 text-title font-bold text-ink">{turn.live ? ui.missionHint : ui.roleplayReviewTitle}</h3>
          {turn.live ? null : <IconButton name="close" label={ui.billingClose} onClick={onClose} />}
        </header>
        {/* 힌트는 조각만 — 물은 말·설명·뜻은 안 보임(사용자 2026-11-28). */}
        {turn.live ? null : <p dir="auto" className="text-chat leading-relaxed text-slate-300">{turn.asked}</p>}
        {review ? (
          <>
            {review.why && !turn.live ? <p dir="auto" className="whitespace-pre-line text-chat leading-relaxed text-ink">{review.why}</p> : null}
            {/* 통화 중에는 문장 대신 쓸 수 있는 표현 조각만(2026-11-08 사용자) — 문장은 학습자가 만든다. */}
            {turn.live && review.pieces?.length ? (
              <ul data-hint-pieces>
                {review.pieces.map((piece) => (
                  <li key={piece.text} className="flex min-h-14 items-center gap-2 border-b border-line last:border-b-0">
                    <p dir="auto" className="min-w-0 flex-1 text-title text-ink">{piece.text}</p>
                    <TTSButton text={piece.text} ariaLabel={ui.listen} className="my-0" />
                  </li>
                ))}
              </ul>
            ) : null}
            {review.say && !(turn.live && review.pieces?.length) ? (
              <div className="flex flex-col gap-1">
                {turn.live ? null : <p className="text-note text-slate-400">{ui.roleplayReviewSay}</p>}
                <p dir="auto" className="text-title leading-relaxed text-ink">{review.say}</p>
                {review.meaning ? <p dir="auto" className="text-note text-slate-400">{review.meaning}</p> : null}
                {/* Reading it is not saying it: the scene is already stopped, so this is the cheapest moment to try it. */}
                {onSayItBack ? <SayItBack target={review.say} ui={ui} onListen={onSayItBack} onGrew={toBottom} /> : null}
              </div>
            ) : null}
          </>
        ) : (
          <p className="text-chat text-slate-400">{failed ? ui.roleplayReviewFailed : ui.roleplayReviewLoading}</p>
        )}
        {turn.live ? <button type="button" onClick={onClose} className={CALL_BUTTON}>{ui.roleplayResume}</button> : null}
      </div>
    </div>
  );
}

/** 튜터의 말 하나를 신고 — 대본(전체 화면 층) 위에 연다. */
function LineReport({ ui, text, locale, language }: { ui: UICopy; text: string; locale: string; language: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState<boolean | null>(null);
  return (
    <>
      <IconButton name="flag" data-line-report label={ui.reportContent} onClick={() => setOpen(true)} />
      {sent === null ? null : <span role="status" className="text-note text-slate-300">{sent ? ui.reportThanks : ui.reportFailed}</span>}
      {open ? (
        <BodyLayer>
          <div className="relative z-[140]">
            <ReportContentDialog ui={ui} locale={locale} learningLanguage={language} target={{ surface: "call", excerpt: text }} onClose={() => setOpen(false)} onSent={setSent} />
          </div>
        </BodyLayer>
      ) : null}
    </>
  );
}

function UnsureMark({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          setOpen((was) => !was);
        }}
        aria-label={text}
        className="ms-1 align-middle text-meta font-semibold text-warn"
      >
        ?
      </button>
      {open ? <span className="mt-1 block text-note text-warn">{text}</span> : null}
    </>
  );
}
