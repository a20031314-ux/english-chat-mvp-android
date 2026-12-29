import type { UICopy } from "@/lib/copy";

/**
 * 시험 탭의 시험 목록 — 이름·순서·열림을 바꾸는 곳은 여기 하나(사용자 2026-12-29 "시험은 오픽, 토익, 토플").
 *
 * - ready: 화면이 있는 시험만 true. false면 "준비 중"으로만 보이고 눌리지 않는다.
 * - name: 메뉴 이름(copy.ts 키 — 앱 언어마다). TOEIC·TOEFL은 ETS 상표라 이름을 바꿔야 하면 그 문구 두 줄만 고친다.
 * - 내용은 `components/exam/ExamTab.tsx`의 KITS(lib/exam/kit.ts ExamKit)에 한 줄.
 */
export type ExamId = "opic" | "toeic" | "toefl";
export type Exam = { id: ExamId; name: keyof UICopy; ready: boolean };

export const EXAMS: readonly Exam[] = [
  { id: "opic", name: "examOpic", ready: false },
  { id: "toeic", name: "examToeic", ready: true },
  { id: "toefl", name: "examToefl", ready: true },
];

/** 시험 탭이 있는 학습 언어 — 지금 시험은 모두 영어 시험. */
export function hasExams(language: string): boolean {
  return language === "en";
}

/**
 * 단어·문법 퀴즈와 그 기록(홈·기록 탭, 첫 측정, 같이 배우기, 낱말 표시)이 보이는 학습 언어 — 시험이 없는 언어만.
 * 시험이 있는 언어는 시험 탭이 그 자리를 대신하고, 쌓인 기록은 지우지 않고 화면에서만 뺀다(사용자 2026-12-29).
 */
export function wordQuizOpen(language: string): boolean {
  return !hasExams(language);
}

const LAST_EXAM = "lastExam.v1";
/** 마지막에 고른 시험(이 폰). */
export function readExam(): ExamId | null {
  try {
    const id = globalThis.localStorage?.getItem(LAST_EXAM);
    return EXAMS.find((exam) => exam.id === id)?.id ?? null;
  } catch {
    return null;
  }
}
export function saveExam(id: ExamId): void {
  try {
    globalThis.localStorage?.setItem(LAST_EXAM, id);
  } catch {
    // 못 쓰면 이번 화면에만.
  }
}

/**
 * ETS가 요구하는 상표 안내. 정해진 영어 문장이라 옮기지 않는다.
 * 토익·토플 중 하나라도 열리면(ready) 앱 시작 화면(LanguagePick)에 작게 한 번만 저절로 나온다 — 준비 중인 동안과 다른 화면엔 없음(사용자 2026-12-29).
 */
export const ETS_NOTICE = "TOEIC® and TOEFL® are registered trademarks of ETS. This product is not endorsed or approved by ETS.";

export function etsNoticeShown(exams: readonly Exam[] = EXAMS): boolean {
  return exams.some((exam) => exam.ready && (exam.id === "toeic" || exam.id === "toefl"));
}
