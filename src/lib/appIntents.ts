/**
 * One screen asking another to do something: the study map sending a learner
 * to practise a topic in chat, a call, a video or the word list.
 *
 * The tabs are siblings that never held references to each other, and the map
 * should not start to — so a request is a window event with a typed payload.
 * Whoever owns the thing listens: AppHome switches tabs, ChatWindow fills its
 * input, VideoLearningTab loads a video and seeks to the scene.
 */

import type { Twist } from "./roleplay/cast.ts";
import type { TutorScene } from "./tutors/scenes.ts";

export type AppIntents = {
  /** Switch to a bottom tab. */
  openTab: { tab: "map" | "log" | "my" | "chat" | "roleplay" | "video" | "vocab" | "reading" | "scenes" };
  /** 저장한 영상을 영상 탭에서 연다(홈 "이어 보기"). */
  openVideo: { url: string };
  /** 읽기 탭에서 그 글의 그 문장을 연다(저장한 단어의 문장 · 홈). s가 없으면 읽던 자리. */
  openReading: { id: string; s?: number };
  /** 영상 학습의 그 영상을 연다(MY 저장한 단어). s = 그 줄부터. */
  openScene: { id: string; s?: number };
  /**
   * AI 튜터와 통화(2026-10-23, conversation-unify 3단계 — 통화 첫 화면 없이 📞로 바로). `resumeId`면 멈춘 그 통화를 이어서.
   * CallHost가 받는다(앱 어디서나 떠 있는 통화 화면).
   */
  /** 통화는 하나(2026-11-19) — resumeId면 그 통화를 이어서. tutorId = 내 튜터(없으면 기본 튜터), scene = 상황별 통화, again = 지난 이야기에 이어서. */
  startCall: { resumeId?: string; tutorId?: string; scene?: TutorScene; twist?: Twist; again?: boolean };
  /** 저장된 통화 하나를 돌아보기로 연다(대화 안 🗒 통화 기록 카드·지난 대화 서랍에서). */
  /** id 없음 = 통화 기록 목록(CallList, 2026-10-27 채팅과 통화 기록 분리). */
  openCall: { id?: string };
  /** 기록 탭의 사전을 연다(옛 단어장 링크). */
  openNotes: { section: "words" };
  /**
   * 사용법 창을 그 칸으로 연다(새로워진 점의 "자세히", 2026-10-20). 칸 id는 guide/content.ts GUIDE_SECTION_IDS.
   * `chapter`는 묶음으로, `hidden`은 숨긴 기능으로 가려다 온 것(그 장 위에 안내), `manage`는 "기능 고르기"(묶음 버튼 보임).
   */
  openGuide: { section?: string; chapter?: string };
  /**
   * Stagebank의 소재 수업(문장구조·표현·문법 칸)을 연다 — "모를 때 이동해서 확인"(2026-11-01 설계, hub/work/drafts/quiz-pages-2026-11-01.md).
   * 통화 정리·대본 틀린 줄·Logbank 칩·Quizbank 틀린 문제가 보내고 LessonHost(앱 어디서나 뜨는 층)가 받는다. 열어 본 소재는 정기 시험 재료로 모인다.
   */
  openLesson: { language: string; key: string; /** 대화·통화 화면 위에서 열면(사전 주석) 그 위 층으로. */ above?: boolean; /** 작은 창으로(Logbank 블록·칩) — 설명만, 문제 풀기를 누르면 전체 화면 수업. */ peek?: boolean; /** 통화 등에서 그 문장을 들고 옴(curriculum/lessonKey.ts LessonScene) — 수업 맨 위 카드·시험 재료. */ scene?: { line: string; said?: string; before?: string; meaning?: string } };
};

const PREFIX = "talkbank:";

/**
 * The last request of each kind, for a screen that is not there yet when it is
 * sent: the call and map tabs are only mounted while shown, so the request that
 * switches to them arrives before they can listen. They take it when they mount.
 */
const pending = new Map<keyof AppIntents, { detail: unknown; at: number; takenAt?: number }>();
const PENDING_MS = 5000;
/**
 * Taken is cleared, but not at once: React may run a state initialiser twice
 * in development, and the second run has to see what the first took.
 */
const TAKEN_GRACE_MS = 300;

export function sendAppIntent<K extends keyof AppIntents>(name: K, detail: AppIntents[K]) {
  if (typeof window === "undefined") return;
  pending.set(name, { detail, at: Date.now() });
  window.dispatchEvent(new CustomEvent(`${PREFIX}${name}`, { detail }));
}

/** A request sent in the last few seconds and not yet taken; taking it clears it. */
export function takeAppIntent<K extends keyof AppIntents>(
  name: K,
  accept: (detail: AppIntents[K]) => boolean = () => true,
): AppIntents[K] | null {
  const row = pending.get(name);
  const now = Date.now();
  if (!row || now - row.at > PENDING_MS) return null;
  if (row.takenAt !== undefined && now - row.takenAt > TAKEN_GRACE_MS) return null;
  const detail = row.detail as AppIntents[K];
  if (!accept(detail)) return null;
  row.takenAt ??= now;
  return detail;
}

/** Listen for one kind of request; returns the function that stops listening. */
export function onAppIntent<K extends keyof AppIntents>(
  name: K,
  handle: (detail: AppIntents[K]) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  const listener = (event: Event) => handle((event as CustomEvent<AppIntents[K]>).detail);
  window.addEventListener(`${PREFIX}${name}`, listener);
  return () => window.removeEventListener(`${PREFIX}${name}`, listener);
}

/** 영상 학습 탭으로 가서 그 영상의 그 줄을 연다. */
export function openScene(detail: AppIntents["openScene"]): void {
  sendAppIntent("openScene", detail);
  sendAppIntent("openTab", { tab: "scenes" });
}

/** 읽기 탭으로 가서 그 글을 연다. */
export function openReading(detail: AppIntents["openReading"]): void {
  sendAppIntent("openReading", detail);
  sendAppIntent("openTab", { tab: "reading" });
}

/** 소재 수업 열기(openLesson 신호) — 부르는 곳이 많아 한 줄로. */
export function openLesson(detail: AppIntents["openLesson"]): void {
  sendAppIntent("openLesson", detail);
}
