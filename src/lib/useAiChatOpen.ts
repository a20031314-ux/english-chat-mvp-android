"use client";

import { useSyncExternalStore } from "react";
import { aiChatOpen, subscribeAiChat } from "@/lib/aiChat";

/** AI 채팅을 보일지(lib/aiChat.ts) — 구독을 확인하거나 구독이 끝나면 바로 바뀐다. */
export function useAiChatOpen(): boolean {
  return useSyncExternalStore(subscribeAiChat, aiChatOpen, () => false);
}
