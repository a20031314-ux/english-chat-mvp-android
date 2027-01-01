"use client";

import { useAiChatOpen } from "@/lib/useAiChatOpen";
import { sentenceFixOpen } from "@/lib/sentenceFixOpen";
import { useVideoOpen } from "@/lib/videoOpen";
import { noAdsIsPerk, PRIVACY_POLICY_URL, purchasesAvailable, subscriptionStoreName, subscriptionTermsUrl, turnDiagnosticsEnabled } from "@/lib/platform";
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

import { usePremium } from "@/contexts/PremiumContext";
import { apiUrl } from "@/lib/apiBase";
import {
  billingDiagnostics,
  isLocalPlanDebugEnabled,
  OTHER_STORE_PREFIX,
  entitlementHeaders,
  fetchPlanFromServer,
  fetchPlanOffers,
  resetBillingConfigure,
  type PlanOffer,
  fetchPointBalance,
} from "@/lib/billing/billingService";
import { formatPoints } from "@/lib/billing/points";
import { FREE_CATALOG_TRIAL_COUNT, FREE_DAILY_CHAT_LIMIT } from "@/lib/billing/config";
import { PAID_TIERS, termsFor, type PlanTier } from "@/lib/billing/plans";
import { monthlyImportPoints } from "@/lib/billing/videoPrep";
import { ACT_BUTTON, BottomBar, IconButton, LineIcon, ViewTabs } from "@/components/Controls";
import { PointsIcon } from "@/components/PointsIcon";
import { PlanSheet } from "@/components/PlanSheet";
import { PointStore } from "@/components/PointStore";
import {
  getImportPointsUsed,
  IMPORT_QUOTA_CHANGED_EVENT,
} from "@/lib/billing/videoPrepQuota";
import type { Locale, UICopy } from "@/lib/copy";

type BillingUiValue = {
  isOpen: boolean;
  openBilling: () => void;
  /** 결제가 필요한 순간 — 한 줄과 요금제 버튼이 든 창. 요금제 화면을 바로 여는 곳은 상단바뿐. */
  askPlan: (line: string) => void;
  closeBilling: () => void;
};

/** 맨 아래 구매 복원·약관·처리방침 — 작게. */
const SMALL_LINK = "inline-flex min-h-11 items-center text-note text-info hover:text-white disabled:opacity-50";

const BillingUiContext = createContext<BillingUiValue | null>(null);

/** A plan's name in the interface language. */
export function planName(tier: PlanTier, ui: UICopy): string {
  if (tier === "script") return ui.planScriptName;
  if (tier === "lite") return ui.planLiteName;
  if (tier === "plus") return ui.planPlusName;
  if (tier === "premium") return ui.billingPremiumLabel;
  return ui.billingFreeLabel;
}

type PlanSummary = {
  dailyCallMinutes: number | null;
  /** 통화 분이 걸린 날 수(대본 플랜 = 3). 옛 서버는 안 보냄 = 1. */
  callWindowDays?: number;
  dailyChat: number | null;
  libraryOpen: boolean;
  extraPacks: number;
  monthlyGrantPoints: number;
  /** 오픽 답 분석 한 달 몫. 옛 서버는 안 보냄. */
  monthlyOpicAnswers?: number;
};

/** What a plan gives, one short line each, from the server's terms. */
function planLines(terms: PlanSummary, ui: UICopy, { chat, video }: { chat: boolean; video: boolean }): string[] {
  const lines: string[] = [];
  if (terms.dailyCallMinutes !== null) {
    const days = terms.callWindowDays ?? 1;
    lines.push(
      days > 1
        ? ui.planLineCallEvery.replace("{minutes}", String(terms.dailyCallMinutes)).replace("{days}", String(days))
        : ui.planLineCall.replace("{minutes}", String(terms.dailyCallMinutes)),
    );
  }
  if (terms.monthlyOpicAnswers) {
    lines.push(ui.planLineOpic.replace("{n}", String(terms.monthlyOpicAnswers)));
  }
  if (terms.monthlyGrantPoints > 0) {
    lines.push(ui.planLinePoints.replace("{points}", String(terms.monthlyGrantPoints)));
  }
  // 하루 횟수는 쓸 곳이 보일 때만: 채팅(lib/aiChat.ts) 아니면 문장 고치기(lib/sentenceFixOpen.ts), 둘 다 숨김이면 줄 없음.
  if (chat) {
    lines.push(terms.dailyChat === null ? ui.planLineChatUnlimited : ui.planLineChat.replace("{n}", String(terms.dailyChat)));
  } else if (sentenceFixOpen()) {
    lines.push(terms.dailyChat === null ? ui.planLineFixUnlimited : ui.planLineFix.replace("{n}", String(terms.dailyChat)));
  }
  // 영상 줄도 영상 학습 탭이 남은 사람에게만(lib/videoOpen.ts).
  if (video) {
    lines.push(terms.libraryOpen ? ui.planLineLibrary : ui.planLineLibraryTrial.replace("{n}", String(FREE_CATALOG_TRIAL_COUNT)));
  }
  // 유료 플랜은 모두 광고가 없다(사용자 2026-12-31 — 숨긴 문장 고치기 횟수 자리).
  if (noAdsIsPerk()) lines.push(ui.planLineNoAds);
  return lines;
}

/** 결제 화면 틀 밖에서도 쓰는 곳(아이콘 사기 등): 없으면 null. */
export function useBillingUiOptional(): BillingUiValue | null {
  return useContext(BillingUiContext);
}

export function useBillingUi() {
  const value = useContext(BillingUiContext);
  if (!value) {
    throw new Error("useBillingUi must be used within BillingUiProvider");
  }
  return value;
}

const neverChanges = () => () => {};

export function BillingOpenButton({ ui }: { ui: UICopy }) {
  const { openBilling } = useBillingUi();
  const { isPremium, tier } = usePremium();
  // 미리 만든 HTML에는 플랫폼이 없다 — iOS에서 잠깐 보였다 사라지지 않게, 켜진 뒤에 그린다.
  const sells = useSyncExternalStore(neverChanges, purchasesAvailable, () => false);
  if (!sells) return null;
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={openBilling}
        data-billing-open
        aria-label={isPremium ? planName(tier, ui) : ui.billingOpen}
        title={isPremium ? planName(tier, ui) : ui.billingOpen}
        className="grid size-11 place-items-center text-warn hover:text-white"
      >
        <LineIcon name="crown" />
      </button>
      <HeaderImportPoints ui={ui} onOpen={openBilling} />
    </div>
  );
}

function HeaderImportPoints({
  ui,
  onOpen,
}: {
  ui: UICopy;
  onOpen: () => void;
}) {
  const { isPremium, tier } = usePremium();
  const [used, setUsed] = useState(0);
  // 유료면 서버 잔액(소수, 산 포인트 포함)을 보여 준다. 못 받으면 기기 기록(이번 달 지급분 - 쓴 것).
  const [server, setServer] = useState<number | null>(null);

  useEffect(() => {
    const refresh = () => {
      setUsed(getImportPointsUsed());
      if (isPremium) void fetchPointBalance().then(setServer);
      else setServer(null);
    };
    refresh();
    window.addEventListener(IMPORT_QUOTA_CHANGED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(IMPORT_QUOTA_CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [isPremium]);

  // Only premium's old terms grant points each month (billing/plans.ts).
  const grant = tier === "premium" ? termsFor("premium").monthlyGrantPoints : monthlyImportPoints(false);
  const left = isPremium ? (server ?? Math.max(0, grant - used)) : 0;
  // 쓸 포인트가 없으면 자리를 차지하지 않는다 — 사는 곳은 옆의 플랜 버튼 안.
  if (left <= 0) return null;
  const remaining = formatPoints(left);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={ui.headerImportPoints.replace("{remaining}", remaining)}
      className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-100 hover:bg-white/10"
    >
      <PointsIcon />
      <span className="tabular-nums">{remaining}</span>
    </button>
  );
}

export function BillingUiProvider({
  locale,
  ui,
  children,
}: {
  locale: Locale;
  ui: UICopy;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const sells = purchasesAvailable();
  const openBilling = useCallback(() => {
    setAsked(null);
    setIsOpen(purchasesAvailable());
  }, []);
  const closeBilling = useCallback(() => setIsOpen(false), []);
  const value = useMemo(
    () => ({ isOpen, openBilling, askPlan: setAsked, closeBilling }),
    [isOpen, openBilling, closeBilling],
  );

  return (
    <BillingUiContext.Provider value={value}>
      {children}
      <BillingScreen
        isOpen={isOpen}
        locale={locale}
        ui={ui}
        onClose={closeBilling}
      />
      {asked ? <PlanSheet ui={ui} line={asked} onPlans={sells ? openBilling : null} onClose={() => setAsked(null)} /> : null}
    </BillingUiContext.Provider>
  );
}

export function BillingScreen({
  isOpen,
  locale,
  ui,
  onClose,
}: {
  isOpen: boolean;
  locale: Locale;
  ui: UICopy;
  onClose: () => void;
}) {
  const {
    isPremium,
    tier,
    isBillingNative,
    ensureBillingReady,
    purchasePremium,
    restorePurchases,
    refreshPremium,
    setPremiumForUi,
  } = usePremium();
  const chatOpen = useAiChatOpen();
  const videoTab = useVideoOpen();
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  // 진단(TestFlight 전용): 스토어가 실제로 내준 상품. 기술 값이라 번역하지 않는다.
  const [storeDiag, setStoreDiag] = useState<string | null>(null);
  // 안드로이드·심사 빌드에서도 볼 수 있게: 위 요금 카드를 다섯 번 누르면 켜진다(숨은 점검, 2026-10-23 — 라이트·플러스가 안 뜨던 것).
  const [diagTaps, setDiagTaps] = useState(0);
  const showStoreDiag = turnDiagnosticsEnabled() || diagTaps >= 5;
  useEffect(() => {
    if (!isOpen || !showStoreDiag) return;
    let cancelled = false;
    void billingDiagnostics().then((text) => {
      if (!cancelled) setStoreDiag(text);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, showStoreDiag]);
  const [dailyUsed, setDailyUsed] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(FREE_DAILY_CHAT_LIMIT);
  const [offers, setOffers] = useState<PlanOffer[] | null>(null);
  const [plans, setPlans] = useState<Partial<Record<PlanTier, PlanSummary>>>({});
  const [todayLeftSeconds, setTodayLeftSeconds] = useState<number | null>(null);
  const [picked, setPicked] = useState<PlanTier | null>(null);
  const [buying, setBuying] = useState<PlanTier | null>(null);

  // The plans the store sells, priced as it shows them to this person. Off the
  // phone there is no store; every plan is listed so the screen can be seen,
  // and buying says it happens in the app.
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    if (!isBillingNative) {
      setOffers(PAID_TIERS.map((one) => ({ tier: one, priceLabel: null })));
      return;
    }
    void fetchPlanOffers().then((found) => {
      if (!cancelled) setOffers(found);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isBillingNative]);

  useEffect(() => {
    if (!isOpen) return;
    setNotice(null);
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(apiUrl("/api/entitlement"), {
          headers: entitlementHeaders(isPremium),
        });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as {
          dailyUsed?: number;
          dailyLimit?: number | null;
          callTodayLeftSeconds?: number | null;
          plans?: Partial<Record<PlanTier, PlanSummary>>;
        };
        if (typeof data.dailyUsed === "number") setDailyUsed(data.dailyUsed);
        if (typeof data.dailyLimit === "number") setDailyLimit(data.dailyLimit);
        setTodayLeftSeconds(typeof data.callTodayLeftSeconds === "number" ? data.callTodayLeftSeconds : null);
        if (data.plans && typeof data.plans === "object") setPlans(data.plans);
      } catch {
        // keep defaults
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, isPremium]);

  if (!isOpen) return null;

  const busy = isPurchasing || isRestoring;
  const termsOf = (one: PlanTier): PlanSummary => plans[one] ?? termsFor(one);
  const current = termsOf(tier);
  const countShown = chatOpen || sentenceFixOpen();
  const statusText = !isPremium
    ? dailyLimit === 0 || !countShown
      ? null
      : ui.planFree.replace("{used}", String(dailyUsed)).replace("{limit}", String(dailyLimit))
    : todayLeftSeconds !== null && current.dailyChat !== null
      ? (chatOpen ? ui.planStatusDaily : countShown ? ui.planStatusFix : ui.planStatusCall)
          .replace("{plan}", planName(tier, ui))
          .replace("{left}", String(Math.ceil(todayLeftSeconds / 60)))
          .replace("{used}", String(dailyUsed))
          .replace("{limit}", String(current.dailyChat))
      : ui.planPremium.replace("{limit}", String(current.monthlyGrantPoints));

  const purchaseErrorMessage = (message?: string) => {
    if (!message) return ui.paywallPurchaseFailed;
    if (message.startsWith("BILLING_TIMEOUT:")) return ui.paywallPurchaseTimeout;
    if (message === "NO_PACKAGE") return ui.paywallNoProduct;
    if (message.startsWith(OTHER_STORE_PREFIX)) {
      return ui.paywallOtherStore.replaceAll("{store}", message.slice(OTHER_STORE_PREFIX.length));
    }
    return ui.paywallPurchaseFailed;
  };

  const handlePurchase = async (wanted: Exclude<PlanTier, "free">) => {
    if (!isBillingNative) {
      setNotice(ui.paywallNativeOnly);
      return;
    }
    setIsPurchasing(true);
    setBuying(wanted);
    setNotice(null);
    try {
      let billing = await ensureBillingReady();
      if (!billing.ready) {
        resetBillingConfigure();
        billing = await ensureBillingReady();
      }
      if (!billing.ready) {
        setNotice(ui.paywallPurchaseFailed);
        return;
      }
      const result = await purchasePremium(undefined, wanted);
      if (result.status === "success") {
        setNotice(ui.paywallActivatedToast);
        void refreshPremium();
        return;
      }
      if (result.status === "cancelled") {
        setNotice(ui.paywallCancelled);
        return;
      }
      setNotice(purchaseErrorMessage(result.message));
    } finally {
      setIsPurchasing(false);
      setBuying(null);
    }
  };

  const handleRestore = async () => {
    if (!isBillingNative) {
      // 웹: 앱에서 산 구독을 계정으로 다시 물어본다(서버가 RevenueCat에 확인).
      setIsRestoring(true);
      await fetchPlanFromServer().catch(() => false);
      setIsRestoring(false);
      setNotice(ui.paywallNativeOnly);
      return;
    }
    setIsRestoring(true);
    setNotice(null);
    try {
      const billing = await ensureBillingReady();
      if (!billing.ready) {
        setNotice(ui.paywallPurchaseFailed);
        return;
      }
      const result = await restorePurchases();
      if (result.status === "restored") {
        setNotice(ui.paywallRestoredToast);
        void refreshPremium();
        return;
      }
      if (result.status === "not_found") {
        setNotice(ui.paywallRestoreEmpty);
        return;
      }
      setNotice(ui.paywallPurchaseFailed);
    } finally {
      setIsRestoring(false);
    }
  };

  // The script plan is no longer sold (user, 2026-11-08); only someone already on it still sees it as their plan.
  const shown = (offers ?? []).filter((offer) => offer.tier !== "script" || (isPremium && tier === "script"));
  const sold = shown.filter((offer) => !(isPremium && tier === offer.tier));
  const chosen = sold.find((offer) => offer.tier === picked) ?? sold[0] ?? null;
  // 웹에서는 살 수 없다는 것을 누르기 전에 보인다.
  const said = notice ?? (isBillingNative ? null : ui.paywallNativeOnly);
  const noticeLine = said ? <p role="status" className="pb-3 text-center text-note text-slate-300">{said}</p> : null;

  return (
    <div className="fixed inset-0 z-[140] flex flex-col bg-canvas" role="dialog" aria-modal="true" aria-labelledby="billing-screen-title" lang={locale}>
      <header className="flex min-h-13 shrink-0 items-center border-b border-line ps-4 pe-1 pt-[env(safe-area-inset-top)]">
        <h1 id="billing-screen-title" className="min-w-0 flex-1 truncate text-title font-bold text-ink">{ui.billingScreenTitle}</h1>
        <IconButton name="close" label={ui.billingClose} onClick={onClose} />
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-8 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
          <div onClick={() => setDiagTaps((n) => n + 1)}>
            <p className="text-note text-slate-400">{ui.planCurrent}</p>
            <p data-plan-now className="text-title font-bold leading-relaxed text-ink">{statusText ?? planName(tier, ui)}</p>
          </div>

          {/* Cheapest first. A plan the store does not sell yet is not listed (billingService.fetchPlanOffers). */}
          {shown.length ? (
            <div role="radiogroup" aria-label={ui.billingScreenTitle}>
              {shown.map((offer) => {
                const mine = isPremium && tier === offer.tier;
                const on = offer === chosen;
                return (
                  <button
                    key={offer.tier}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    data-plan={offer.tier}
                    disabled={busy || mine}
                    onClick={() => setPicked(offer.tier)}
                    className="flex w-full items-start gap-3 border-b border-line py-4 text-start last:border-b-0"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="text-title font-bold text-ink">{planName(offer.tier, ui)}</span>
                        <span className="shrink-0 text-chat text-ink">{mine ? ui.planCurrent : offer.priceLabel}</span>
                      </span>
                      {planLines(termsOf(offer.tier), ui, { chat: chatOpen, video: videoTab }).map((line) => (
                        <span key={line} className="text-chat leading-relaxed text-slate-300">{line}</span>
                      ))}
                    </span>
                    <span aria-hidden className="grid h-7 w-5 shrink-0 place-items-center text-pick">{on ? <LineIcon name="check" className="size-5" /> : null}</span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Below the plans: a top-up only makes sense once there is a plan whose allowance can run out. */}
          {isPremium ? <PointStore ui={ui} /> : null}

          <div className="flex flex-col gap-2 text-note leading-relaxed text-slate-400">
            <p>{ui.planFootnote}</p>
            {/* 구독 안내(애플 심사 3.1.2): 자동 갱신·해지 방법, 이용약관(iOS는 애플 표준 EULA)·개인정보처리방침. */}
            <p>{ui.paywallAutoRenew.replace("{store}", subscriptionStoreName())}</p>
            <p className="flex flex-wrap items-center gap-x-5">
              <button type="button" data-plan-restore disabled={busy} onClick={() => void handleRestore()} className={SMALL_LINK}>
                {isRestoring ? ui.paywallRestoring : ui.paywallRestore}
              </button>
              {subscriptionTermsUrl() ? (
                <a href={subscriptionTermsUrl()!} target="_blank" rel="noopener noreferrer" className={SMALL_LINK}>
                  {ui.paywallTermsLink}
                </a>
              ) : null}
              <a href={PRIVACY_POLICY_URL} target="_blank" rel="noopener noreferrer" className={SMALL_LINK}>
                {ui.roleplayDataNoticeMore}
              </a>
            </p>
          </div>

          {isLocalPlanDebugEnabled() ? (
            <ViewTabs label="debug" value={isPremium ? "paid" : "free"} onPick={(id) => setPremiumForUi(id === "paid")} tabs={[{ id: "free", name: ui.billingFreeLabel }, { id: "paid", name: ui.billingPremiumLabel }]} />
          ) : null}
          {storeDiag ? (
            <pre dir="ltr" className="whitespace-pre-wrap break-all rounded-lg bg-white/5 p-2 font-mono text-meta text-slate-400">
              {storeDiag}
            </pre>
          ) : null}
          {chosen ? (
            <BottomBar>
              {noticeLine}
              <button type="button" data-plan-buy disabled={busy} onClick={() => void handlePurchase(chosen.tier)} className={ACT_BUTTON}>
                {buying
                  ? ui.paywallPurchasing
                  : chosen.priceLabel
                    ? ui.planChoosePrice.replace("{plan}", planName(chosen.tier, ui)).replace("{price}", chosen.priceLabel)
                    : ui.planChoose.replace("{plan}", planName(chosen.tier, ui))}
              </button>
            </BottomBar>
          ) : noticeLine}
        </div>
      </div>
    </div>
  );
}
