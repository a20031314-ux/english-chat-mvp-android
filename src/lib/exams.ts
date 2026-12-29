import type { UICopy } from "@/lib/copy";

/**
 * 시험 탭의 시험 목록 — 이름·순서·열림을 바꾸는 곳은 여기 하나(사용자 2026-12-29 "시험은 오픽, 토익, 토플").
 *
 * - ready: 화면이 있는 시험만 true. false면 "준비 중"으로만 보이고 눌리지 않는다.
 * - name: 메뉴 이름(copy.ts 키 — 앱 언어마다). TOEIC·TOEFL은 ETS 상표라 이름을 바꿔야 하면 그 문구 두 줄만 고친다.
 * - 화면은 `components/exam/<id>/`에, 탭은 `components/exam/ExamTab.tsx`가 그린다.
 */
export type ExamId = "opic" | "toeic" | "toefl";
export type Exam = { id: ExamId; name: keyof UICopy; ready: boolean };

export const EXAMS: readonly Exam[] = [
  { id: "opic", name: "examOpic", ready: false },
  { id: "toeic", name: "examToeic", ready: false },
  { id: "toefl", name: "examToefl", ready: false },
];

/** 시험 탭이 있는 학습 언어 — 지금 시험은 모두 영어 시험. */
export function hasExams(language: string): boolean {
  return language === "en";
}

/** ETS가 요구하는 상표 안내. 정해진 영어 문장이라 옮기지 않는다 — 시작 화면과 시험 탭에 그대로. */
export const ETS_NOTICE = "TOEIC® and TOEFL® are registered trademarks of ETS. This product is not endorsed or approved by ETS.";
