"use client";

import { useEffect, useMemo, useState } from "react";
import { translateUtterance } from "@/lib/translateUtterance";
import { withTranslation } from "@/lib/roleplay/transcriptMarks";
import { readCallNotes } from "@/lib/roleplay/callNotes";
import { tutorVoice } from "@/lib/chatPartner";
import { keepCall, readCalls } from "@/lib/roleplay/callStore";
import { CallEnd } from "@/components/roleplay/CallEnd";
import { findScenario } from "@/lib/roleplay/catalog";
import { RoleplayReviewPanel } from "@/components/RoleplayReview";
import { fetchReview, fetchPractice, listenOnce } from "@/lib/roleplay/listen";
import type { Review, StuckTurn } from "@/lib/roleplay/review";
import { useEnglishAnalysisOptional } from "@/contexts/EnglishAnalysisContext";
import { callSeconds, type SavedConversation } from "@/lib/roleplay/saved";
import type { UICopy } from "@/lib/copy";
import { sayLine } from "@/lib/speech/sayLine";
import { coerceLanguageCode, type LearningLanguageCode } from "@/lib/learningLanguages";

/** 돌아보기에서 받은 튜터 줄 해석을 그 통화 기록에 넣는다(순서·시각은 그대로). */
function keepGloss(id: string, text: string, translated: string) {
  const row = readCalls().find((one) => one.id === id);
  if (!row) return;
  keepCall({ ...row, said: withTranslation(row.said, text, translated) });
}

/**
 * A conversation that has already happened, read back.
 *
 * The same lines the scene drew, with everything that was learned about them
 * still attached — the gloss somebody tapped for, their own sentence said
 * better, the note under it. The one thing missing is the offer to look back at
 * a turn they got stuck on: that asks the model about a conversation in
 * progress, and this is not one. The evidence is still on the line, so the
 * button can be given back the day it makes sense to ask afterwards.
 *
 * Read-only on purpose. A conversation is carried on from the door, where the
 * microphone is opened deliberately, not from a page somebody was reading.
 */
export function RoleplayPast({
  saved,
  ui,
  onClose,
  nativeLanguage,
  isPremium,
}: {
  saved: SavedConversation;
  ui: UICopy;
  onClose: () => void;
  nativeLanguage: LearningLanguageCode;
  isPremium: boolean;
}) {
  const [reviewing, setReviewing] = useState<{ turn: StuckTurn; review: Review | null; failed: boolean } | null>(null);
  const openReview = (turn: StuckTurn) => {
    setReviewing({ turn, review: null, failed: false });
    void fetchReview({ scenarioId: saved.scenarioId, turn, nativeLanguage, isPremium }).then((review) =>
      setReviewing((current) => (current && current.turn === turn ? { ...current, review, failed: review === null } : current)),
    );
  };
  const sayAgain = (target: string) =>
    sayLine(target, { targetLanguage: coerceLanguageCode(saved.language), nativeLanguage, isPremium });
  // 튜터가 둘이던 때의 통화는 그때 그 사람의 이름과 목소리로.
  const [kept] = useState(() => readCallNotes(saved.language).find((note) => note.id === saved.id));
  const voice = saved.voice ?? (kept?.gender ? tutorVoice(saved.language, kept.gender) : undefined);
  // 결과창에는 튜터 줄 해석을 붙인다(2026-11-03 사용자) — 그때 안 받아 둔 줄은 열 때 한 번 받아 통화 기록에도 넣어 둔다(다음에 다시 안 받음).
  const [glosses, setGlosses] = useState<Record<string, string>>({});
  const lines = useMemo(() => Object.entries(glosses).reduce((current, [text, translated]) => withTranslation(current, text, translated), saved.said), [saved, glosses]);
  useEffect(() => {
    if (saved.language === nativeLanguage) return;
    let alive = true;
    const missing = [...new Set(saved.said.filter((line) => line.who === "tutor" && !line.translation && line.text.trim()).map((line) => line.text))];
    for (const text of missing) {
      void translateUtterance({ text, locale: nativeLanguage, interfaceLanguage: nativeLanguage, targetLanguage: coerceLanguageCode(saved.language), sourceType: "conversation" })
        .then((translated) => {
          if (!translated) return;
          keepGloss(saved.id, text, translated);
          if (alive) setGlosses((current) => ({ ...current, [text]: translated }));
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [saved, nativeLanguage]);
  const analysis = useEnglishAnalysisOptional();
  const analyze = analysis
    ? (text: string) =>
        analysis.open({
          selectedText: text,
          contextSentence: text,
          sourceType: "conversation",
          language: saved.language,
          intent: "sentence",
        })
    : undefined;
  const openEnded = Boolean(findScenario(saved.scenarioId)?.openEnded);
  return (
    <CallEnd
      ui={ui}
      locale={nativeLanguage}
      language={saved.language}
      scenarioId={saved.scenarioId}
      title={openEnded ? undefined : saved.title}
      name={saved.cast?.name}
      gender={kept?.gender}
      voice={voice}
      when={new Date(saved.startedAt).toLocaleDateString(nativeLanguage, { month: "long", day: "numeric" })}
      seconds={callSeconds(saved)}
      note={kept?.summary}
      lines={lines}
      replay={openEnded ? { callId: saved.id, level: saved.state.difficulty?.level ?? 2 } : undefined}
      isPremium={isPremium}
      onAnalyze={analyze}
      onSayAgain={sayAgain}
      onReview={openReview}
      onClose={onClose}
      panel={reviewing ? (
        <RoleplayReviewPanel
          turn={reviewing.turn}
          review={reviewing.review}
          failed={reviewing.failed}
          ui={ui}
          onClose={() => setReviewing(null)}
          onSayItBack={async (target) => {
            const { heard } = await listenOnce({ language: saved.language, isPremium });
            const practice = heard ? await fetchPractice({ scenarioId: saved.scenarioId, target, heard, nativeLanguage, isPremium }) : null;
            return { heard, practice };
          }}
        />
      ) : null}
    />
  );
}
