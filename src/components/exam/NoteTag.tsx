"use client";

import { useState } from "react";
import { DictionarySheet } from "@/components/studyMap/Dictionary";
import { NoteMark } from "@/components/studyMap/DictNotes";
import { useUiCopy } from "@/hooks/useUiCopy";
import { openLesson } from "@/lib/appIntents";
import type { Locale } from "@/lib/copy";
import type { Note } from "@/lib/exam/notes";

/** 해설 이름표 📕 — 까닭이 되는 자리 바로 뒤에. 사전에 있는 것이면 누를 때 그 단어나 문법 한 장이 열린다. */
export function NoteTag({ note, locale }: { note: Note; locale: string }) {
  const ui = useUiCopy(locale as Locale);
  const [word, setWord] = useState<string | null>(null);
  const label = locale === "ko" ? note.ko : note.en;
  const look = "mx-1 inline-block rounded-lg bg-white/10 px-1.5 align-baseline text-note leading-6 text-slate-200";
  if (!note.key) return <span data-exam-note dir="auto" className={look}><NoteMark /> {label}</span>;
  const open = () => {
    if (note.key!.startsWith("w|")) setWord(note.key!.slice(2));
    else openLesson({ language: "en", key: note.key!, above: true });
  };
  return (
    <>
      <button type="button" data-exam-note={note.key} dir="auto" onClick={open} className={`${look} hover:bg-white/20`}><NoteMark /> {label}</button>
      {word ? <DictionarySheet ui={ui} language="en" locale={locale} word={word} title={ui.dictionaryTitle} above onClose={() => setWord(null)} /> : null}
    </>
  );
}

/** 보기에 다는 이름표 — 보기 글 아래 줄. */
export function OptionNote({ note, locale }: { note: Note; locale: string }) {
  return <span className="-ms-1 mt-1 block"><NoteTag note={note} locale={locale} /></span>;
}
