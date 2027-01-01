"use client";

import { GoRow, IconButton } from "@/components/Controls";
import { TTSButton } from "@/components/TTSButton";
import { VocabSenseList } from "@/components/VocabSenseList";
import type { UICopy } from "@/lib/copy";
import { vocabSensesOf, type VocabLookupResult } from "@/lib/vocabulary";

export function VocabWordPanel({
  word,
  detail,
  isLoading,
  isSaving,
  loadFailed,
  alreadySaved = false,
  allowSave = true,
  innerUnits,
  ui,
  onSave,
  onInnerClick,
}: {
  word: string;
  detail: VocabLookupResult | null;
  isLoading: boolean;
  isSaving: boolean;
  loadFailed: boolean;
  alreadySaved?: boolean;
  allowSave?: boolean;
  innerUnits?: Array<{
    text: string;
    kind?: string;
    reading?: string;
    meaning?: string;
  }>;
  ui: UICopy;
  onSave: () => void;
  onInnerClick?: (text: string) => void;
}) {
  const canSave =
    allowSave &&
    Boolean(detail) &&
    !alreadySaved &&
    !isLoading &&
    !isSaving &&
    !loadFailed;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start">
        <p dir="auto" data-vocab-word className="min-w-0 flex-1 py-1.5 text-focus font-bold leading-snug text-ink">{word}</p>
        <TTSButton text={word} ariaLabel={ui.listen} className="my-0" />
        {allowSave ? (
          <IconButton data-vocab-save name="bookmark" filled={alreadySaved} label={alreadySaved ? ui.vocabSaved : isSaving ? ui.vocabPickSaving : ui.vocabPreviewSave} disabled={!canSave && !alreadySaved} onClick={() => { if (canSave) onSave(); }} className="-me-2.5" />
        ) : null}
      </div>
      {detail?.reading ? <p className="text-note text-slate-400">{detail.reading}</p> : null}
      {isLoading ? (
        <p className="text-chat text-slate-400">{ui.vocabPreviewLoading}</p>
      ) : loadFailed ? (
        <p className="text-chat text-bad">{ui.exploreFailed}</p>
      ) : (
        <VocabSenseList
          senses={vocabSensesOf({
            gloss: detail?.gloss || "",
            partOfSpeech: detail?.partOfSpeech,
            senses: detail?.senses,
          })}
          otherLabel={ui.vocabOtherSenses}
          listenLabel={ui.listen}
        />
      )}
      {innerUnits?.length ? (
        <div className="pt-4">
          {innerUnits.map((unit) => (
            <GoRow
              key={`${unit.kind ?? "part"}-${unit.text}`}
              label={
                <span className="flex flex-wrap items-baseline gap-x-3">
                  {unit.text}
                  <span className="text-note font-normal text-slate-400">{[unit.reading, unit.meaning].filter(Boolean).join(" · ")}</span>
                </span>
              }
              onClick={() => onInnerClick?.(unit.text)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
