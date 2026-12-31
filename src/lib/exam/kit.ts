import type { ReactNode } from "react";
import type { Locale, UICopy } from "../copy.ts";

/**
 * 시험 하나가 시험 탭(components/exam/ExamTab.tsx)에 내주는 것. 시험을 열 때 ExamTab의 KITS에 한 줄.
 * 시험 화면 순서는 어느 시험이나 같다: 지금 풀 문제 · 유형 골라 풀기 · 스크립트 공부(있는 시험만) · 실전 모의고사 · 지난 결과.
 */

/** 시험 자료의 이름(유형·묶음) — 앱 언어가 한국어면 ko, 아니면 en. 시험 용어라 문구 표가 아니라 자료에 둔다. */
export type ExamText = { ko: string; en: string };
export const examText = (text: ExamText, locale: string): string => (locale === "ko" ? text.ko : text.en);

export type ExamType = { id: string; name: ExamText; /** 낼 문제가 있는 유형만 true. */ ready: boolean };
/** 유형 구조도의 한 묶음 — where는 시험에서의 자리(예: 11~13번 문제). */
export type ExamGroup = { id: string; name: ExamText; where?: ExamText; types: readonly ExamType[] };

export type ExamNext = { itemId: string; typeId: string; /** 카드에 보일 문제 — 소리로만 나오는 시험이면 없음. */ text?: string };
export type ExamScreen = { ui: UICopy; locale: Locale; onClose: () => void };

export type ExamKit = {
  groups: readonly ExamGroup[];
  /** 카드에 보일, 지금 풀 문제. */
  next: () => Promise<ExamNext | null>;
  /** 전체 화면 풀기 — itemId면 그 문제부터, typeId면 그 유형만. */
  Practice: (props: ExamScreen & { itemId?: string; typeId?: string }) => ReactNode;
  /** 유형 구조도 끝의 한 줄 — 유형과 주제를 여럿 골라 풀거나 빼고 푸는 화면. 없으면 줄도 없음. */
  Pick?: (props: ExamScreen) => ReactNode;
  /** 실전 모의고사. 없으면 준비 중. */
  Mock?: (props: ExamScreen) => ReactNode;
  /** 모의고사와 여럿 고르기가 유료인가 — 무료에게는 자물쇠를 보이고, 누르면 요금제 화면. */
  locks?: true;
  /** 스크립트 공부. onPractice = 그 유형 풀기로. start = 내 스크립트 목록만("mine") 또는 그 스크립트 하나. */
  Study?: (props: ExamScreen & { onPractice: (typeId: string) => void; start?: "mine" | { script: string } }) => ReactNode;
  /** 지난 결과. openId = 그 결과를 바로(오픽). */
  Past: (props: ExamScreen & { openId?: string }) => ReactNode;
};

export const typeName = (groups: readonly ExamGroup[], id: string, locale: string): string => {
  const type = groups.flatMap((group) => group.types).find((one) => one.id === id);
  return type ? examText(type.name, locale) : "";
};

/** 낼 문제가 있는 유형만 — 준비 중을 보이지 않는 곳(iOS)에서 쓴다. 남는 유형이 없는 묶음도 뺀다. */
export const readyGroups = (groups: readonly ExamGroup[]): ExamGroup[] =>
  groups.map((group) => ({ ...group, types: group.types.filter((type) => type.ready) })).filter((group) => group.types.length > 0);
