"use client";

import { useSyncExternalStore } from "react";
import { readIdentity, subscribeIdentity } from "./billingService";

/** 서버 기록을 읽을 사용자가 정해졌는지(billingService readIdentity). null이면 아직 — 기록을 묻지 말고 기다린다. */
export function useIdentity(): string | null {
  return useSyncExternalStore(subscribeIdentity, readIdentity, () => null);
}
