"use client";

import { useSyncExternalStore } from "react";
import { keptSubscriber, subscribeAiChat } from "@/lib/aiChat";

/**
 * 영상 학습 탭을 보일지 — 사용자 2026-12-31 "기존 영상학습탭은 그냥 지워줘".
 *
 * 하단 탭·홈의 이어 보기·결제 화면의 영상 줄이 이 값을 본다. 무료와 새 구독에는 없다.
 * 숨기기 전부터 구독 중인 사람에게는 구독이 끝날 때까지 남는다 — 이달의 영상과 링크 가져오기가 적힌 요금제를 보고 결제했기 때문.
 * 서버(/api/video-*)는 Play의 옛 앱이 계속 부르고, 이 폰에 저장한 영상 기록은 지우지 않는다.
 * 점검용으로 켠 화면이 필요하면 NEXT_PUBLIC_VIDEO=1로 빌드한다.
 */
export function videoOpen(): boolean {
  return process.env.NEXT_PUBLIC_VIDEO?.trim() === "1" || keptSubscriber();
}

export function useVideoOpen(): boolean {
  return useSyncExternalStore(subscribeAiChat, videoOpen, () => false);
}
