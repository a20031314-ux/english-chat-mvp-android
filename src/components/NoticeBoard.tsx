"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AccountCard } from "@/components/account/AccountCard";
import { captureScreen, FeedbackSheet, type FeedbackResult } from "@/components/FeedbackSheet";
import { BodyLayer } from "@/components/FullScreenLayer";
import { readCachedAccount, subscribeSession } from "@/lib/account/session";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import { readNoticeSeen, writeNoticeSeen, type NoticeItem, type NoticeList } from "@/lib/noticeBoard";
import { roomCopy } from "@/lib/rooms/copy";

/**
 * 공지·제보 게시판(상단 💬) — 공지가 맨 위, 그 아래 모두의 제보와 운영자 답변. 제보하기는 FeedbackSheet.
 * 이름·프로필은 없다. 남의 제보에는 신고·차단, 내 제보에는 삭제. 공지는 /ops에서 쓴다.
 */
async function board<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(apiUrl("/api/notice-board"), {
    method: "POST",
    headers: { "Content-Type": "application/json", ...entitlementHeaders() },
    body: JSON.stringify({ action, ...payload }),
  });
  if (!response.ok) throw new Error(`notice-board ${response.status}`);
  return (await response.json()) as T;
}

/** 접었을 때 보이는 공지 수. */
const NOTICES_SHOWN = 2;
const smallButton = "rounded-full border border-line px-2.5 py-0.5 text-meta text-slate-400 hover:bg-white/10 disabled:opacity-50";

export function NoticeBoardButton({ ui, locale, tab }: { ui: UICopy; locale: string; tab: string }) {
  const [open, setOpen] = useState(false);
  const [latest, setLatest] = useState(0);
  const [seen, setSeen] = useState(() => (typeof window === "undefined" ? 0 : readNoticeSeen()));

  // 앱을 열 때 한 번: 안 본 공지가 있으면 점.
  useEffect(() => {
    let alive = true;
    fetch(apiUrl("/api/notice-board"))
      .then((response) => (response.ok ? response.json() : { latest: 0 }))
      .then((body: { latest?: number }) => alive && setLatest(Number(body.latest) || 0))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <button
        type="button"
        data-feedback-skip="1"
        onClick={() => {
          setOpen(true);
          if (latest > seen) {
            writeNoticeSeen(latest);
            setSeen(latest);
          }
        }}
        aria-label={ui.noticeBoardTitle}
        title={ui.noticeBoardTitle}
        className="relative flex h-7 w-7 items-center justify-center rounded-full border border-line bg-white/5 text-slate-200 hover:bg-white/10"
      >
        <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M4 4.5h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H9l-3.5 3v-3H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
          <path d="M7 8.5h6M7 11h4" strokeLinecap="round" />
        </svg>
        {latest > seen ? <span data-notice-dot className="absolute -end-0.5 -top-0.5 h-2 w-2 rounded-full bg-bad" /> : null}
      </button>
      {open ? <Board ui={ui} locale={locale} tab={tab} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function Board({ ui, locale, tab, onClose }: { ui: UICopy; locale: string; tab: string; onClose: () => void }) {
  const t = roomCopy(locale);
  const account = useSyncExternalStore(subscribeSession, readCachedAccount, () => null);
  const accountId = account?.id ?? null;
  const [list, setList] = useState<NoticeList | null>(null);
  const [failed, setFailed] = useState(false);
  const [allNotices, setAllNotices] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [writing, setWriting] = useState<{ screen: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setList(await board<NoticeList>("list", { ui: locale }));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [locale]);

  // 열 때와 로그인·로그아웃 뒤(내 글·차단이 달라짐).
  useEffect(() => {
     
    void load();
  }, [load, accountId]);

  const more = async () => {
    if (!list || list.next === null) return;
    setBusy(true);
    try {
      const next = await board<NoticeList>("list", { ui: locale, offset: list.next });
      const have = new Set(list.reports.map((row) => row.id));
      setList({ ...list, reports: [...list.reports, ...next.reports.filter((row) => !have.has(row.id))], next: next.next });
    } catch {
      setNote(ui.noticeLoadFailed);
    } finally {
      setBusy(false);
    }
  };

  const act = async (action: string, payload: Record<string, unknown> = {}, done = "") => {
    setBusy(true);
    try {
      await board(action, payload);
      setNote(done);
      await load();
    } catch {
      setNote(action === "flag" ? ui.reportFailed : ui.feedbackFailed);
    } finally {
      setBusy(false);
    }
  };

  const write = async () => {
    setBusy(true);
    setNote("");
    const screen = await captureScreen();
    setBusy(false);
    setWriting({ screen });
  };

  const sent = (result: FeedbackResult) => {
    setWriting(null);
    setNote(result === "notPosted" ? ui.noticeNotPosted : ui.feedbackThanks);
    if (result === "posted") void load();
  };

  const notices = list ? (allNotices ? list.notices : list.notices.slice(0, NOTICES_SHOWN)) : [];

  return (
    <>
      <BodyLayer>
        <div data-feedback-skip="1" className="fixed inset-0 z-[85] flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={onClose}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ui.noticeBoardTitle}
            data-notice-board
            className="flex h-[88%] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
              <button type="button" onClick={onClose} className="rounded-lg border border-line bg-white/5 px-3 py-1.5 text-caption text-slate-200 hover:bg-white/10">
                {ui.feedbackCancel}
              </button>
              <h2 className="min-w-0 flex-1 truncate text-center text-body font-semibold text-ink">{ui.noticeBoardTitle}</h2>
              <button
                type="button"
                onClick={() => void write()}
                disabled={busy}
                className="rounded-lg bg-platinum px-3 py-1.5 text-caption font-medium text-black hover:bg-platinum-hover disabled:opacity-50"
              >
                {ui.feedbackOpen}
              </button>
            </div>
            {note ? (
              <p role="status" className="shrink-0 border-b border-line bg-surface-raised px-4 py-2 text-caption text-slate-200">
                {note}
              </p>
            ) : null}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {failed ? (
                <button type="button" onClick={() => void load()} className="w-full py-6 text-center text-note text-slate-400">
                  {ui.noticeLoadFailed}
                </button>
              ) : null}
              {notices.length ? (
                <section>
                  <h3 className="text-caption font-semibold text-slate-400">{ui.noticeSection}</h3>
                  <ul className="mt-2 space-y-2">
                    {notices.map((row) => (
                      <li key={row.id} className="rounded-xl border border-warn/30 bg-warn/10 px-3 py-2">
                        <Body text={row.text} at={row.at} locale={locale} />
                      </li>
                    ))}
                  </ul>
                  {list && !allNotices && list.notices.length > NOTICES_SHOWN ? (
                    <button type="button" onClick={() => setAllNotices(true)} className={`mt-2 ${smallButton}`}>
                      {t.boardMore}
                    </button>
                  ) : null}
                </section>
              ) : null}
              {list ? (
                <section className={notices.length ? "mt-4" : ""}>
                  <h3 className="text-caption font-semibold text-slate-400">{ui.noticeReports}</h3>
                  {account ? null : (
                    <div className="mt-2">
                      <AccountCard ui={ui} locale={locale} />
                    </div>
                  )}
                  {list.reports.length ? null : <p className="py-6 text-center text-note text-slate-400">{t.followListEmpty}</p>}
                  <ul className="mt-2 space-y-2">
                    {list.reports.map((row) => (
                      <Report key={row.id} row={row} ui={ui} locale={locale} busy={busy} signedIn={Boolean(account)} act={act} />
                    ))}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {list.next !== null ? (
                      <button type="button" onClick={() => void more()} disabled={busy} className={smallButton}>
                        {t.boardMore}
                      </button>
                    ) : null}
                    {list.muted ? (
                      <button type="button" onClick={() => void act("unmuteAll")} disabled={busy} className={smallButton}>
                        {t.unblock} ({list.muted})
                      </button>
                    ) : null}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        </div>
      </BodyLayer>
      {writing ? (
        <FeedbackSheet ui={ui} locale={locale} tab={tab} screen={writing.screen} signedIn={Boolean(account)} onClose={() => setWriting(null)} onSent={sent} />
      ) : null}
    </>
  );
}

function Body({ text, at, locale }: { text: string; at: number; locale: string }) {
  return (
    <>
      <p dir="auto" className="whitespace-pre-wrap break-words text-note text-ink">
        {text}
      </p>
      <p className="mt-1 text-meta text-slate-500">{new Date(at).toLocaleDateString(locale)}</p>
    </>
  );
}

function Report({
  row,
  ui,
  locale,
  busy,
  signedIn,
  act,
}: {
  row: NoticeItem;
  ui: UICopy;
  locale: string;
  busy: boolean;
  signedIn: boolean;
  act: (action: string, payload?: Record<string, unknown>, done?: string) => Promise<void>;
}) {
  const t = roomCopy(locale);
  const [asking, setAsking] = useState<"flag" | "delete" | null>(null);
  return (
    <li className="rounded-xl border border-line bg-surface-sunk px-3 py-2">
      <Body text={row.text} at={row.at} locale={locale} />
      {row.reply ? (
        <div className="mt-2 border-s-2 border-good/50 ps-3">
          <p className="text-meta font-semibold text-good">{ui.noticeAnswer}</p>
          <Body text={row.reply.text} at={row.reply.at} locale={locale} />
        </div>
      ) : null}
      {asking === null && signedIn ? (
        <div className="mt-2 flex flex-wrap justify-end gap-2">
          {row.mine ? (
            <button type="button" disabled={busy} onClick={() => setAsking("delete")} className={smallButton}>
              {t.boardDelete}
            </button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => setAsking("flag")} className={smallButton}>
                {t.report}
              </button>
              <button type="button" disabled={busy} onClick={() => void act("mute", { id: row.id })} className={smallButton}>
                {t.block}
              </button>
            </>
          )}
        </div>
      ) : null}
      {asking === "delete" ? (
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" onClick={() => setAsking(null)} className={smallButton}>
            {ui.feedbackCancel}
          </button>
          <button type="button" disabled={busy} onClick={() => void act("delete", { id: row.id })} className={`${smallButton} border-bad/40 text-bad`}>
            {t.boardDelete}
          </button>
        </div>
      ) : null}
      {asking === "flag" ? (
        <div className="mt-2">
          <p className="text-meta text-slate-400">{t.reportTitle}</p>
          <div className="mt-1 flex flex-wrap gap-2">
            {t.reportReasons.split("|").map((reason) => (
              <button key={reason} type="button" disabled={busy} onClick={() => void act("flag", { id: row.id, reason }, t.reportSent)} className={smallButton}>
                {reason}
              </button>
            ))}
            <button type="button" onClick={() => setAsking(null)} className={smallButton}>
              {ui.feedbackCancel}
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
