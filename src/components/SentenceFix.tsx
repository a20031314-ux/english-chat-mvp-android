"use client";

import { useState } from "react";
import { AnalyzableEnglish } from "@/components/AnalyzableEnglish";
import { useBillingUi } from "@/components/BillingScreen";
import { LineTools } from "@/components/conversation/LineTools";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { usePremium } from "@/contexts/PremiumContext";
import type { Locale, UICopy } from "@/lib/copy";
import { readFixedLines, withFixedLine, writeFixedLines, type FixedLine } from "@/lib/fixedLines";
import { FixLimitError, fixLine } from "@/lib/sentenceFix";

/** 탭에는 이만큼만, 나머지는 고친 문장 목록에서. */
const SHOWN_LINES = 3;
type Trouble = "daily" | "help" | "failed";

/** 회화 탭 문장 고치기 — 쓴 문장을 고치고(편한 말이면 학습 언어로), 듣기·분석. 학습 언어가 바뀌면 key로 새로 그린다. */
export function SentenceFix({ ui, locale, targetLanguage }: { ui: UICopy; locale: Locale; targetLanguage: string }) {
  const { isPremium } = usePremium();
  const { openBilling } = useBillingUi();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  const [lines, setLines] = useState<FixedLine[]>(() => readFixedLines(targetLanguage));
  const [listing, setListing] = useState(false);
  const keep = (next: FixedLine[]) => {
    setLines(next);
    writeFixedLines(targetLanguage, next);
  };

  const fix = async () => {
    const asked = text.trim();
    if (!asked || busy) return;
    setBusy(true);
    setTrouble(null);
    try {
      const line = await fixLine({ text: asked, targetLanguage, locale });
      keep(withFixedLine(readFixedLines(targetLanguage), line));
      setText("");
    } catch (error) {
      setTrouble(error instanceof FixLimitError ? error.kind : "failed");
    } finally {
      setBusy(false);
    }
  };

  const card = (line: FixedLine) => (
    <FixedCard key={line.id} ui={ui} line={line} targetLanguage={targetLanguage} onDelete={() => keep(lines.filter((one) => one.id !== line.id))} />
  );
  return (
    <section data-sentence-fix className="flex flex-col gap-3">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void fix();
        }}
        className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3"
      >
        <h2 className="text-body font-semibold text-ink">{ui.lineFixTitle}</h2>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          aria-label={ui.lineFixTitle}
          dir="auto"
          rows={3}
          maxLength={600}
          disabled={busy}
          className="w-full resize-none rounded-xl border border-line bg-canvas px-3 py-2 text-title leading-relaxed text-ink outline-none focus:border-slate-400"
        />
        {trouble ? (
          <div role="alert" className="flex flex-wrap items-center gap-2 text-note text-warn">
            <p className="min-w-0 flex-1">
              {trouble === "daily" ? (isPremium ? ui.lineFixUsedUp : ui.lineFixFreeUsed) : trouble === "help" ? ui.aiHelpLimit : ui.askFailed}
            </p>
            {trouble === "daily" ? (
              <button type="button" onClick={openBilling} className="min-h-11 rounded-xl border border-warn/40 px-3 font-medium hover:bg-warn/10">
                {ui.upgradeCta}
              </button>
            ) : null}
          </div>
        ) : null}
        <button
          type="submit"
          disabled={busy || !text.trim()}
          aria-busy={busy}
          className="min-h-11 self-end rounded-xl bg-platinum px-6 text-body font-semibold text-slate-900 disabled:opacity-50"
        >
          {busy ? "…" : ui.lineFixGo}
        </button>
      </form>
      {lines.length ? (
        <button
          type="button"
          data-fixed-lines
          onClick={() => setListing(true)}
          className="mt-3 flex min-h-11 items-center justify-between text-start text-note font-semibold text-ink"
        >
          {ui.chatCorrectionView}
          <span aria-hidden className="text-title text-slate-500 rtl:rotate-180">›</span>
        </button>
      ) : null}
      {lines.slice(0, SHOWN_LINES).map(card)}
      {listing ? (
        <FullScreenLayer>
          <header className="flex shrink-0 items-center gap-1 border-b border-line px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
            <h2 className="min-w-0 flex-1 truncate text-title font-semibold text-ink">{ui.chatCorrectionView}</h2>
            <button type="button" aria-label={ui.billingClose} title={ui.billingClose} onClick={() => setListing(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-note text-slate-400 hover:bg-white/10 hover:text-ink">
              ✕
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">{lines.map(card)}</div>
          </div>
        </FullScreenLayer>
      ) : null}
    </section>
  );
}

function FixedCard({ ui, line, targetLanguage, onDelete }: { ui: UICopy; line: FixedLine; targetLanguage: string; onDelete: () => void }) {
  const diff = { original: line.text, corrected: line.better };
  return (
    <article data-fixed-line={line.kind} className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {line.kind === "fixed" ? (
            <div className="text-note text-slate-400">
              <AnalyzableEnglish sentence={line.text} tone="onDark" sentenceRail={false} diff={{ ...diff, side: "original" }} />
            </div>
          ) : line.kind === "say" ? (
            <p dir="auto" className="text-note text-slate-400">
              {line.text}
            </p>
          ) : (
            <p className="text-note font-medium text-good">✓ {ui.lineFixClean}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onDelete}
          aria-label={ui.delete}
          title={ui.delete}
          className="-me-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-note text-slate-500 hover:bg-white/10"
        >
          <span aria-hidden>✕</span>
        </button>
      </div>
      <div className="mt-1 text-chat font-medium text-ink">
        <AnalyzableEnglish
          sentence={line.better}
          tone="onDark"
          sentenceRail={false}
          diff={line.kind === "fixed" ? { ...diff, side: "corrected" } : undefined}
        />
      </div>
      {line.note ? (
        <p dir="auto" className="mt-1 text-note leading-relaxed text-slate-300">
          {line.note}
        </p>
      ) : null}
      <LineTools text={line.better} language={targetLanguage} listenLabel={ui.listen} analyzeLabel={ui.insightAnalyze} />
      {line.natural ? (
        <div data-natural-tip className="mt-3 border-t border-line pt-2">
          <p className="text-meta text-slate-400">💡 {ui.chatNaturalChip}</p>
          <div className="mt-1 text-body text-ink">
            <AnalyzableEnglish sentence={line.natural} tone="onDark" sentenceRail={false} />
          </div>
          {line.naturalNote ? (
            <p dir="auto" className="mt-1 text-note leading-relaxed text-slate-400">
              {line.naturalNote}
            </p>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
