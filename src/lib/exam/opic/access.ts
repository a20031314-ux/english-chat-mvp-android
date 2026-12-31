/** 오픽 분석을 받을 수 있는 몫(server/opicAccess.ts → /api/exam/opic/access). 서버와 화면이 같은 모양을 쓴다. */
export type OpicAccess = {
  /** 모의고사와 답변 분석이 든 요금인가. */
  paid: boolean;
  /** 이번 달 더 분석받을 수 있는 답의 수. */
  left: number;
};
