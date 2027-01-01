"use client";

import { ChatFaceSlot } from "@/components/speech/CallKit";
import { useState, type ReactNode } from "react";
import { LearningText } from "./LearningText";
import { CorrectionChip, LineTools } from "./conversation/LineTools";

type MessageBubbleProps = {
  role: "user" | "assistant";
  /** 말풍선 옆 얼굴 — 내 줄에만(튜터는 그림 없음). */
  face?: ReactNode;
  message: string;
  /** English line attached under a how-to-say user message */
  attachedEnglish?: string;
  /** User line only: show dictionary notes because it is in the learning language. */
  learningUserLine?: boolean;
  /** Inline correction attached to a chat user message */
  correction?: { original: string; corrected: string } | null;
  /**
   * A correction that exists but is folded away ("눌러서 보기", lib/correctionView.ts):
   * a chip under the line opens it. Ignored while `correction` is shown.
   */
  correctionChip?: { label: string; busyLabel: string; busy: boolean; onOpen: () => void } | null;
  /**
   * 맞게 썼지만 더 자연스러운 말(사용자 2026-11-02). 닫혀 있으면 💡 칩, 열리면 그 줄 + 한 줄 이유.
   * 틀린 줄이면 고친 문장 아래에 이어서.
   */
  naturalTip?: { label: string; text: string; note: string; open: boolean; onOpen: () => void } | null;
  /** Conversational reading in the UI language — not a second translation */
  reading?: string;
  labels: {
    listen: string;
    reading?: string;
    report?: string;
  };
  /** Present on AI output only, so learners can flag what the model said. */
  onReport?: () => void;
  imageUrl?: string;
};

export function MessageBubble({
  role,
  message,
  attachedEnglish,
  learningUserLine = false,
  correction,
  correctionChip,
  naturalTip,
  reading,
  labels,
  imageUrl,
  onReport,
  face,
}: MessageBubbleProps) {
  const isUser = role === "user";
  const readingText = reading?.replace(/\s+/g, " ").trim() || "";
  const [readingOpen, setReadingOpen] = useState(false);
  // 줄을 누르면 할 일 한 줄(듣기·번역·📕·신고)이 열린다 — 말풍선에 버튼을 늘 달지 않는다(conversation/LineTools).
  const [toolsOpen, setToolsOpen] = useState(false);
  const correctedLine = correction?.corrected.trim() || "";
  const showCorrection = Boolean(correctedLine);
  const listenText = showCorrection
    ? correctedLine
    : attachedEnglish?.trim() || message;
  const tone = isUser ? "default" : "onDark";
  // 내 줄은 배우는 언어로 쓴 것만.
  const learningLine =
    !attachedEnglish?.trim() &&
    !showCorrection &&
    (!isUser || learningUserLine);

  return (
    <div className={`flex w-full items-end gap-2 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && face ? <ChatFaceSlot>{face}</ChatFaceSlot> : null}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={toolsOpen}
        onClick={() => setToolsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          setToolsOpen((open) => !open);
        }}
        className={`max-w-[85%] cursor-pointer rounded-2xl px-4 py-3 text-sm shadow-sm sm:max-w-[75%] ${
          isUser
            ? "rounded-br-sm bg-[#e8e8e4] text-neutral-900 shadow-[0_0_18px_rgba(255,255,255,0.28)]"
            : "rounded-bl-sm border border-white/10 bg-[#161616] text-slate-50"
        }`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="mb-2 max-h-52 w-full rounded-xl object-cover"
          />
        ) : null}
        {showCorrection && correction ? (
          <LearningText
            text={correction.original}
            tone={tone}
            diff={{
              original: correction.original,
              corrected: correction.corrected,
              side: "original",
            }}
          />
        ) : learningLine ? (
          <LearningText text={message} tone={tone} />
        ) : (
          <p className="whitespace-pre-wrap">{message}</p>
        )}

        {correctionChip && !showCorrection ? (
          <CorrectionChip
            label={correctionChip.label}
            busyLabel={correctionChip.busyLabel}
            busy={correctionChip.busy}
            onOpen={correctionChip.onOpen}
            tone={isUser ? "light" : "dark"}
          />
        ) : null}

        {showCorrection && correction ? (
          <div
            className={`mt-2 border-t pt-2 ${
              isUser ? "border-slate-600" : "border-white/10"
            }`}
          >
            <LearningText
              text={correction.corrected}
              tone={tone}
              className={`text-sm leading-relaxed ${
                isUser ? "text-neutral-800" : ""
              }`}
              diff={{
                original: correction.original,
                corrected: correction.corrected,
                side: "corrected",
              }}
            />
          </div>
        ) : attachedEnglish?.trim() ? (
          <div
            className={`mt-2 border-t pt-2 ${
              isUser ? "border-slate-600" : "border-white/10"
            }`}
          >
            <LearningText
              text={attachedEnglish}
              tone={tone}
              className={`text-sm leading-relaxed ${
                isUser ? "text-neutral-800" : ""
              }`}
            />
          </div>
        ) : null}

        {naturalTip && !naturalTip.open ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              naturalTip.onOpen();
            }}
            data-natural-chip
            className={`mt-2 inline-flex items-center gap-1 rounded-full border border-good/50 bg-good/15 px-2.5 py-0.5 text-caption ${
              isUser ? "text-slate-900" : "text-emerald-100"
            }`}
          >
            <span aria-hidden="true">💡</span>
            {naturalTip.label}
          </button>
        ) : null}

        {naturalTip?.open ? (
          <div
            data-natural-tip
            className={`mt-2 border-t pt-2 ${isUser ? "border-slate-600" : "border-white/10"}`}
          >
            <p className={`text-meta ${isUser ? "text-slate-600" : "text-slate-400"}`}>💡 {naturalTip.label}</p>
            <LearningText
              text={naturalTip.text}
              tone={tone}
              className={`text-sm leading-relaxed ${isUser ? "text-slate-800" : ""}`}
            />
            {naturalTip.note ? (
              <p className={`mt-1 text-meta leading-snug ${isUser ? "text-slate-600" : "text-slate-400"}`}>{naturalTip.note}</p>
            ) : null}
          </div>
        ) : null}

        {readingText && readingOpen ? (
          <p
            className={`mt-2 border-t pt-2 text-xs leading-relaxed ${
              isUser
                ? "border-neutral-400 text-neutral-700"
                : "border-white/10 text-slate-300"
            }`}
          >
            {readingText}
          </p>
        ) : null}

        {toolsOpen ? (
          <LineTools
            text={listenText}
            listenLabel={labels.listen}
            notes={learningLine || showCorrection || Boolean(attachedEnglish?.trim())}
            translation={
              readingText && labels.reading
                ? { label: labels.reading, shown: readingOpen, onToggle: () => setReadingOpen((open) => !open) }
                : null
            }
            tone={isUser ? "light" : "dark"}
            extra={
              !isUser && onReport && labels.report ? (
                <button
                  type="button"
                  onClick={onReport}
                  aria-label={labels.report}
                  title={labels.report}
                  className="rounded-lg border border-white/15 px-2 py-0.5 text-xs text-slate-400 hover:bg-white/10"
                >
                  ⚑
                </button>
              ) : null
            }
          />
        ) : null}
      </div>
      {isUser && face ? <ChatFaceSlot>{face}</ChatFaceSlot> : null}
    </div>
  );
}
