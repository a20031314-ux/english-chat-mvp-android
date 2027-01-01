import type { ReactNode } from "react";
import type { Locale, UICopy } from "../copy.ts";

/**
 * 시험 하나가 시험 탭(components/exam/ExamTab.tsx)에 내주는 것. 시험을 열 때 ExamTab의 KITS에 한 줄.
 * 시험 탭의 순서는 어느 시험이나 같다: 지금 풀 문제의 첫 화면 · 목표 범위 · 유형별 학습 · 스크립트(있는 시험만) · 실전 모의고사. 기록은 MY에.
 */

/** 시험 자료의 이름(유형·묶음) — 앱 언어가 한국어면 ko, 아니면 en. 시험 용어라 문구 표가 아니라 자료에 둔다. */
export type ExamText = { ko: string; en: string };
export const examText = (text: ExamText, locale: string): string => (locale === "ko" ? text.ko : text.en);

export type ExamType = { id: string; name: ExamText; /** 낼 문제가 있는 유형만 true. */ ready: boolean };
/** 유형 구조도의 한 묶음 — where는 시험에서의 자리(예: 11~13번 문제). */
export type ExamGroup = { id: string; name: ExamText; where?: ExamText; types: readonly ExamType[] };

export type ExamNext = { itemId: string; typeId: string };
export type ExamScreen = { ui: UICopy; locale: Locale; onClose: () => void };

export type ExamKit = {
  groups: readonly ExamGroup[];
  /** 카드에 보일, 지금 풀 문제. */
  next: () => Promise<ExamNext | null>;
  /** 전체 화면 풀기 — itemId면 그 문제부터, typeId면 그 유형만. */
  Practice: (props: ExamScreen & { itemId?: string; typeId?: string; /** 이 문제들만 차례로(홈의 오늘의 학습). */ only?: readonly string[] }) => ReactNode;
  /** 목표 범위 — 그 점수를 목표로 확실히 익힐 것만(points.ts). 정해 둔 시험만. */
  goal?: { /** 지금 고른 목표 점수. */ score: () => number; Screen: (props: ExamScreen) => ReactNode };
  /** 유형 하나의 문제 목록. 줄을 누르면 그 문제, 아래 버튼은 안 푼 문제부터. */
  List?: (props: ExamScreen & { typeId: string; onPick: (itemId?: string) => void }) => ReactNode;
  /** 유형 구조도 대신 쓰는 유형별 학습 화면 — 유형과 주제를 하나든 여럿이든 골라 푼다. */
  Pick?: (props: ExamScreen) => ReactNode;
  /** 실전 모의고사. 없으면 줄도 없음. */
  Mock?: (props: ExamScreen) => ReactNode;
  /** 시험 탭의 칸에 보일 수 — 스크립트 몇 개, 모의고사 몇 회. */
  amounts?: { scripts: () => Promise<number>; mocks: number };
  /** 모의고사와 여럿 고르기가 유료인가 — 무료에게는 자물쇠를 보이고, 누르면 요금제 화면. */
  locks?: true;
  /** 스크립트. start = 내 스크립트 하나, 또는 추천 스크립트 하나를 바로. */
  Study?: (props: ExamScreen & { start?: { script: string } | { model: string; grade?: number } }) => ReactNode;
  /** 기록. openId = 그 결과를 바로(오픽), start = 틀린 문제부터 또는 그날 푼 것이 보이게(토익·토플). */
  Past: (props: ExamScreen & { openId?: string; start?: "wrong" | number }) => ReactNode;
};

export const typeName = (groups: readonly ExamGroup[], id: string, locale: string): string => {
  const type = groups.flatMap((group) => group.types).find((one) => one.id === id);
  return type ? examText(type.name, locale) : "";
};

/** 낼 문제가 있는 유형만 화면에 보인다. 남는 유형이 없는 묶음도 뺀다. */
export const readyGroups = (groups: readonly ExamGroup[]): ExamGroup[] =>
  groups.map((group) => ({ ...group, types: group.types.filter((type) => type.ready) })).filter((group) => group.types.length > 0);
