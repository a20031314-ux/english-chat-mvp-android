/** 오픽 분석을 받을 수 있는 몫(server/opicAccess.ts → /api/exam/opic/access). 서버와 화면이 같은 모양을 쓴다. */
export type OpicAccess = {
  /** 모의고사 4회부터와 한 문제 답안 분석이 든 요금인가. */
  paid: boolean;
  /** 이번 달 더 분석받을 수 있는 답의 수. */
  left: number;
  /** 모의고사 분석을 빼기 전부터 구독 중인가 — 이 사람만 모의고사도 분석과 예상 등급을 받는다(billing/plans.ts MOCK_ANALYSIS_HIDDEN_FROM). */
  keepsMock: boolean;
};
