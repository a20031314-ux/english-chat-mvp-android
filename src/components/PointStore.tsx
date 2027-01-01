"use client";

import { useCallback, useEffect, useState } from "react";
import { usePremium } from "@/contexts/PremiumContext";
import {
  fetchPointBundles,
  purchasePointBundle,
  syncPurchasedPoints,
  type PointBundleOffer,
} from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import { formatPoints } from "@/lib/billing/points";

/**
 * Buying points, and seeing how many are left.
 *
 * Prices come from the store, never from the app. POINT_BUNDLES holds what we
 * intend to charge; what a given person in a given country is actually shown is
 * the store's business, and the subscription paywall already learned what
 * happens when the app decides otherwise — it advertised 9,900원 while Play
 * charged 4,900 for months.
 *
 * A bundle the store does not return is not shown at all rather than shown at a
 * price we invented, so a product id that exists here and not in the console
 * fails visibly instead of selling something that cannot be bought.
 */
export function PointStore({ ui }: { ui: UICopy }) {
  const { isBillingNative } = usePremium();
  const [offers, setOffers] = useState<PointBundleOffer[] | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refreshBalance = useCallback(async () => {
    // Doubles as the catch-up sync: a purchase that completed while the app was
    // being killed is still on the store's record, and this is what collects it.
    const result = await syncPurchasedPoints();
    if (result.status === "success") setBalance(result.purchasedPoints);
  }, []);

  useEffect(() => {
    if (!isBillingNative) return;
    let cancelled = false;
    void (async () => {
      const [loaded] = await Promise.all([fetchPointBundles(), refreshBalance()]);
      if (!cancelled) setOffers(loaded);
    })();
    return () => {
      cancelled = true;
    };
  }, [isBillingNative, refreshBalance]);

  // Nothing to sell off-device: Play is the only place a purchase can happen.
  if (!isBillingNative) return null;

  const buy = async (offer: PointBundleOffer) => {
    setBusyProductId(offer.productId);
    setNotice(null);
    const result = await purchasePointBundle(offer.productId);
    setBusyProductId(null);
    if (result.status === "cancelled") return;
    if (result.status === "error") {
      setNotice(ui.pointsUnavailable);
      return;
    }
    setBalance(result.purchasedPoints);
    // Says what was credited, which is not always what was bought: a purchase
    // already counted on an earlier sync credits nothing the second time.
    setNotice(
      ui.pointsPurchased.replace("{n}", String(result.creditedPoints)),
    );
  };

  return (
    <section data-point-store className="flex flex-col">
      <h2 className="text-title font-bold text-ink">{ui.pointsSectionTitle}</h2>
      {balance === null ? null : <p className="text-note tabular-nums text-slate-400">{ui.pointsBalance.replace("{n}", formatPoints(balance))}</p>}
      {offers !== null && offers.length === 0 ? <p className="text-note text-slate-400">{ui.pointsUnavailable}</p> : null}
      {(offers ?? []).map((offer) => (
        <button
          key={offer.productId}
          type="button"
          onClick={() => void buy(offer)}
          disabled={busyProductId !== null}
          className="flex min-h-14 items-center justify-between gap-3 border-b border-line text-start text-chat font-semibold tabular-nums last:border-b-0 disabled:opacity-50"
        >
          <span className="text-ink">{offer.points}P</span>
          <span className="text-info">{busyProductId === offer.productId ? "…" : offer.priceLabel}</span>
        </button>
      ))}
      {notice ? <p className="text-note text-slate-300" role="status">{notice}</p> : null}
    </section>
  );
}
