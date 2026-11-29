/**
 * 쓰는 문제를 답한 뒤에만 이유·다른 답을 묻는다. 이 폰은 받은 것을 잠깐 들고 있는다.
 */
import { useEffect, useState } from "react";
import { apiUrl } from "../apiBase.ts";
import { blankNoteKey, type BlankNote, type BlankNoteAsk } from "./blankNote.ts";

const EMPTY: BlankNote = { why: "", alts: [] };
const memory = new Map<string, BlankNote>();

export function useBlankNote(ask: BlankNoteAsk | null): BlankNote {
  const key = ask ? blankNoteKey(ask) : "";
  const [got, setGot] = useState<{ key: string; note: BlankNote }>({ key: "", note: EMPTY });
  useEffect(() => {
    if (!ask || !key || memory.has(key)) return;
    let alive = true;
    void fetch(apiUrl("/api/curriculum/blank-note"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: ask.language,
        ui: ask.ui,
        kind: ask.kind,
        sentence: ask.sentence,
        answer: ask.answer,
        ...(ask.meaning ? { meaning: ask.meaning } : {}),
        ...(ask.context ? { context: ask.context } : {}),
        ...(ask.mine ? { mine: true } : {}),
      }),
    })
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((body: { why?: unknown; alts?: unknown } | null) => {
        const why = typeof body?.why === "string" ? body.why : "";
        const alts = Array.isArray(body?.alts) ? body.alts.filter((one): one is string => typeof one === "string" && one.trim() !== "") : [];
        const note = { why, alts };
        if (why || alts.length) memory.set(key, note);
        if (alive) setGot({ key, note });
      });
    return () => {
      alive = false;
    };
    // ask는 key에 다 들어 있다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!key) return EMPTY;
  return memory.get(key) ?? (got.key === key ? got.note : EMPTY);
}
