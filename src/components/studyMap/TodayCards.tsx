"use client";

import { useEffect, useMemo, useState } from "react";
import type { UICopy } from "@/lib/copy";
import { usePremium } from "@/contexts/PremiumContext";
import { sendAppIntent } from "@/lib/appIntents";
import { AiAvatar, AiTutorSheet } from "@/components/AiTutorProfile";
import { chatPartnerForLanguage } from "@/lib/chatPartner";
import { useTutorGender } from "@/lib/tutorGender";
import { scenariosForLanguage } from "@/lib/roleplay/catalog";
import { HOMEWORK_EVENT, homeworkForToday, readHomework, type Homework } from "@/lib/roleplay/replay";
import { readCalls, subscribeCalls } from "@/lib/roleplay/callStore";
import { todayLines } from "@/lib/curriculum/todayCards";
import { localDay } from "@/lib/curriculum/resume";
import { needsLetters, useLettersFirst } from "@/lib/curriculum/lettersFirst";
import { openLettersBank } from "@/lib/curriculum/lettersOpen";
import { useScript } from "@/components/studyMap/ScriptPractice";
import { TodaySlot } from "@/components/studyMap/Logbank";

/**
 * 오늘의 학습 줄 — 넘겨 보기 · 남아 있는 숙제 · 글자 묶음 · 튜터와 통화. 홈과 퀴즈 끝 화면(다음 할 것)이 같이 쓴다.
 */
export function TodayCards({
  ui,
  language,
  locale,
  title = ui.notebookToday,
  onFlip,
  onLeave,
}: {
  ui: UICopy;
  language: string;
  locale: string;
  title?: string;
  /** 단어 넘겨 보기를 연다(없으면 그 줄 없음). */
  onFlip?: () => void;
  /** 다른 화면으로 가는 줄을 누르기 직전(퀴즈 끝 화면이 자기를 닫음). */
  onLeave?: () => void;
}) {
  const [lettersFlag] = useLettersFirst(language);
  const letters = lettersFlag && needsLetters(language);
  const called = useCalledToday(language);
  const tutor = useTutorGender(language);
  const [profile, setProfile] = useState(false);
  const homework = useHomework(language);
  const [lettersDone, setLettersDone] = useState(false);
  const lines = todayLines({
    homework: Boolean(homework && !homework.done),
    letters: letters && !lettersDone,
    call: !called,
  });
  const sheet = profile ? <AiTutorSheet ui={ui} targetLanguage={language} canCall={scenariosForLanguage(language).length > 0} gender={tutor} onClose={() => setProfile(false)} /> : null;
  return (
    <>
      {lines.length || onFlip ? (
        <div data-today-cards className="flex flex-col gap-2">
          <h3 className="text-note font-semibold text-ink">{title}</h3>
          {onFlip ? <TodaySlot kind="flip" done={false} icon="▤" name={ui.flipStart} sub={ui.partVocab} onClick={onFlip} /> : null}
          {lines.map((line) => {
            if (line === "homework" && homework) {
              return (
                <TodaySlot
                  key="homework"
                  kind="homework"
                  done={false}
                  icon={<AiAvatar size={22} language={language} />}
                  name={ui.homeworkTag}
                  onClick={() => {
                    onLeave?.();
                    sendAppIntent("openCall", { id: homework.callId, replay: true });
                  }}
                />
              );
            }
            if (line === "letters") return <LettersRow key="letters" ui={ui} language={language} locale={locale} onDone={setLettersDone} onLeave={onLeave} />;
            if (line === "call") {
              return (
                <TodaySlot
                  key="call"
                  kind="tutor"
                  done={false}
                  icon={<AiAvatar size={22} language={language} gender={tutor} />}
                  name={ui.todayTutorCall.replace("{name}", chatPartnerForLanguage(language, tutor).givenName)}
                  onClick={() => setProfile(true)}
                />
              );
            }
            return null;
          })}
        </div>
      ) : null}
      {sheet}
    </>
  );
}

/** 오늘 이 언어로 통화를 한 번이라도 했으면 ✓ — 모드는 가리지 않음(통화 기록, 이 폰 — 사용자 2026-11-14 튜터 한 칸). 통화 기록엔 튜터가 없어 언어로만 본다. */
function useCalledToday(language: string): boolean {
  const [tick, setTick] = useState(0);
  useEffect(() => subscribeCalls(() => setTick((n) => n + 1)), []);
  return useMemo(() => {
    void tick;
    const today = localDay();
    return readCalls().some((call) => call.language === language && (localDay(new Date(call.startedAt)) === today || localDay(new Date(call.updatedAt)) === today));
  }, [language, tick]);
}

/** 통화 숙제(있고, 그 통화 기록이 남아 있을 때만). 누르면 그 통화 돌아보기 위 숙제 화면(openCall replay → CallReplay HomeworkSheet). */
function useHomework(language: string): Homework | null {
  const [homework, setHomework] = useState<Homework | null>(null);
  useEffect(() => {
    const load = () => {
      try {
        const row = homeworkForToday(readHomework(globalThis.localStorage, language), (a, b) => localDay(new Date(a)) === localDay(new Date(b)), Date.now());
        setHomework(row && readCalls().some((call) => call.id === row.callId) ? row : null);
      } catch {
        setHomework(null);
      }
    };
    load();
    const off = subscribeCalls(load);
    window.addEventListener("focus", load);
    window.addEventListener("storage", load);
    window.addEventListener(HOMEWORK_EVENT, load);
    return () => {
      off();
      window.removeEventListener("focus", load);
      window.removeEventListener("storage", load);
      window.removeEventListener(HOMEWORK_EVENT, load);
    };
  }, [language]);
  return homework;
}

const LETTERS_KEY = "todayLetters.v1";

function lettersTarget(language: string, next: string | null): string | null {
  const day = localDay();
  try {
    const kept = JSON.parse(localStorage.getItem(`${LETTERS_KEY}.${language}`) ?? "null") as { day: string; group: string } | null;
    if (kept?.day === day && kept.group) return kept.group;
    if (next) localStorage.setItem(`${LETTERS_KEY}.${language}`, JSON.stringify({ day, group: next }));
  } catch {
    // 이번에만.
  }
  return next;
}

/**
 * 글자부터(curriculum/lettersFirst.ts)면 오늘의 글자 묶음 → 단어 사전의 글자·소리 칸.
 * 그날 처음 고른 묶음을 지나면 ✓(todayLetters.v1), 묶음을 다 지나면 줄이 없어진다.
 */
function LettersRow({ ui, language, locale, onDone, onLeave }: { ui: UICopy; language: string; locale: string; onDone: (done: boolean) => void; onLeave?: () => void }) {
  const { isPremium } = usePremium();
  const [data] = useScript(language, locale, isPremium);
  const groups = data?.course?.groups ?? [];
  const passed = new Set(data?.passed ?? []);
  const next = groups.find((group) => !passed.has(group.id))?.id ?? null;
  // 그날 처음 고른 묶음을 하루 그대로(이 폰).
  const target = data?.course ? lettersTarget(language, next) : null;
  const group = groups.find((one) => one.id === target);
  // 묶음이 없거나 다 지나면 이 줄은 끝난 것(통화 줄이 막히지 않게). 아직 불러오는 중이면 그대로.
  const done = !data ? false : !data.course || !next || Boolean(group && passed.has(group.id));
  useEffect(() => onDone(done), [done, onDone]);
  if (!data?.course || !group || !next) return null;
  return (
    <TodaySlot
      kind="letters"
      done={done}
      icon="▶"
      name={ui.notebookScript}
      sub={`${group.title} · ${group.items.map((item) => item.char).join(" ")}`}
      onClick={() => {
        onLeave?.();
        openLettersBank(language);
      }}
    />
  );
}
