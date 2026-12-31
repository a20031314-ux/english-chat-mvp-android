/** 오픽 분석을 받을 수 있는 몫(server/opicAccess.ts → /api/exam/opic/access). 서버와 화면이 같은 모양을 쓴다. */
export type OpicAccess = {
  /** 모의고사가 든 요금인가. */
  paid: boolean;
  /** 지금 분석받을 수 있는 답의 수 — 유료는 이번 달 남은 몫, 무료는 광고로 받아 둔 것. */
  left: number;
  /** 무료의 광고: need편 가운데 watched편을 봤고, 오늘 더 볼 수 있으면 more. 광고가 없는 사람은 null. */
  ads: { need: number; watched: number; more: boolean; token: string } | null;
};
