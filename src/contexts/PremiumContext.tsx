"use client";

import { subscribeSession } from "@/lib/account/session";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  ensureBillingReady,
  fetchPremiumFromRevenueCat,
  initializeBilling,
  isBillingNativePlatform,
  purchaseMonthlyPremium,
  readCachedPremium,
  readCachedTier,
  restorePremiumPurchases,
  writeCachedPremium,
  type BillingReadyResult,
  type BillingStepListener,
  type PurchaseFlowResult,
  type RestoreFlowResult,
} from "@/lib/billing/billingService";
import { bestTier, type PlanTier } from "@/lib/billing/plans";
import { purchasesAvailable } from "@/lib/platform";
import { readInvitePass, subscribeInvitePass } from "@/lib/invite/client";

type PremiumContextValue = {
  /** Any paid plan. */
  isPremium: boolean;
  /** Which plan (billing/plans.ts); "free" when none. */
  tier: PlanTier;
  isBillingNative: boolean;
  isBillingReady: boolean;
  ensureBillingReady: (onStep?: BillingStepListener) => Promise<BillingReadyResult>;
  refreshPremium: () => Promise<boolean>;
  purchasePremium: (
    onStep?: BillingStepListener,
    tier?: Exclude<PlanTier, "free">,
  ) => Promise<PurchaseFlowResult>;
  restorePurchases: () => Promise<RestoreFlowResult>;
  setPremiumForUi: (value: boolean) => void;
};

const PremiumContext = createContext<PremiumContextValue | null>(null);

export function PremiumProvider({ children }: { children: ReactNode }) {
  const [isPremium, setIsPremium] = useState(false);
  // The plan is cached beside the premium flag and read with it; a purchase
  // bumps the version so a change of plan is read again.
  const [tierVersion, setTierVersion] = useState(0);
  const paidTier = useMemo<PlanTier>(
    () => (isPremium ? readCachedTier() : "free"),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tierVersion is the signal to read again
    [isPremium, tierVersion],
  );
  // 친구 초대 단계 보상으로 열린 요금(lib/invite/rewards.ts) — 산 요금과 높은 쪽. 서버도 같은 규칙으로 따로 확인한다.
  const invitePass = useSyncExternalStore(subscribeInvitePass, readInvitePass, () => null);
  // 요금제를 팔지 않는 앱(platform.ts)에서는 초대 보상 요금도 열지 않는다.
  const tier = invitePass && purchasesAvailable() ? bestTier([paidTier, invitePass.tier]) : paidTier;
  const [isBillingNative, setIsBillingNative] = useState(false);
  const [isBillingReady, setIsBillingReady] = useState(false);

  const refreshPremium = useCallback(async () => {
    try {
      const active = await fetchPremiumFromRevenueCat();
      setIsPremium(active);
      setTierVersion((n) => n + 1);
      writeCachedPremium(active);
      return active;
    } catch (error) {
      console.error("[premium] refresh failed", error);
      const cached = readCachedPremium();
      setIsPremium(cached);
      return cached;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      setIsPremium(readCachedPremium());
      const native = isBillingNativePlatform();
      setIsBillingNative(native);

      try {
        if (native) {
          const billing = await ensureBillingReady();
          if (!cancelled) {
            setIsBillingReady(billing.ready);
          }
        }

        const result = await initializeBilling();
        if (cancelled) {
          return;
        }
        setIsPremium(result.isPremium);
        setIsBillingNative(result.isNative);
        // 웹: 앱에서 산 구독을 서버가 계정으로 확인한 값으로 바로 맞춘다. 앱: 산 구독 + 운영자·점검 계정(서버)을 화면에 맞춘다.
        void refreshPremium();
      } catch (error) {
        console.error("[premium] init failed", error);
      }
    };

    void boot();

    return () => {
      cancelled = true;
    };
  }, [refreshPremium]);

  // 로그인·로그아웃하면 요금을 다시 묻는다(웹 구독은 계정에 묶여 있고, 운영자·점검 계정은 앱에서도 로그인으로 정해진다).
  useEffect(() => {
    return subscribeSession(() => void refreshPremium());
  }, [refreshPremium]);

  const purchasePremium = useCallback(
    async (onStep?: BillingStepListener, wanted: Exclude<PlanTier, "free"> = "premium") => {
      const result = await purchaseMonthlyPremium(onStep, wanted);
      if (result.status === "success") {
        setIsPremium(true);
        setTierVersion((n) => n + 1);
      }
      return result;
    },
    [],
  );

  const restorePurchases = useCallback(async () => {
    const result = await restorePremiumPurchases();
    if (result.status === "restored") {
      setIsPremium(true);
    } else if (result.status === "not_found") {
      setIsPremium(false);
      writeCachedPremium(false);
    }
    return result;
  }, []);

  const setPremiumForUi = useCallback((value: boolean) => {
    setIsPremium(value);
    writeCachedPremium(value);
  }, []);

  const value = useMemo(
    () => ({
      isPremium: isPremium || tier !== "free",
      tier,
      isBillingNative,
      isBillingReady,
      ensureBillingReady,
      refreshPremium,
      purchasePremium,
      restorePurchases,
      setPremiumForUi,
    }),
    [
      isPremium,
      tier,
      isBillingNative,
      isBillingReady,
      ensureBillingReady,
      refreshPremium,
      purchasePremium,
      restorePurchases,
      setPremiumForUi,
    ],
  );

  return (
    <PremiumContext.Provider value={value}>{children}</PremiumContext.Provider>
  );
}

export function usePremium(): PremiumContextValue {
  const context = useContext(PremiumContext);
  if (!context) {
    throw new Error("usePremium must be used within PremiumProvider");
  }
  return context;
}
