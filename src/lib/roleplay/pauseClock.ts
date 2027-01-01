/**
 * 통화 일시정지 시계(사용자 2026-12-31 "일시정지버튼을 넣어줘") — 멈춘 동안을 통화 시간과 차감에서 뺀다.
 * 화면은 RoleplayScreen, 차감은 서버(entitlementStore.ts chargeRoleplayTurn)가 `pausedMs`를 받아 뺀다.
 */
export type PauseClock = {
  pause(now: number): void;
  resume(now: number): void;
  /** 지금까지 멈춘 시간 전부(지금 멈춰 있으면 그것까지). */
  total(now: number): number;
  /** 지난번에 물은 뒤로 멈춘 시간 — 서버에 보낼 때 한 번씩만 센다. */
  take(now: number): number;
  reset(): void;
};

export function createPauseClock(): PauseClock {
  let since: number | null = null;
  let done = 0;
  let taken = 0;
  const total = (now: number) => done + (since === null ? 0 : Math.max(0, now - since));
  return {
    pause(now) {
      if (since === null) since = now;
    },
    resume(now) {
      done = total(now);
      since = null;
    },
    total,
    take(now) {
      const all = total(now);
      const fresh = Math.max(0, all - taken);
      taken = all;
      return Math.round(fresh);
    },
    reset() {
      since = null;
      done = 0;
      taken = 0;
    },
  };
}
