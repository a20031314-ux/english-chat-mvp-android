"use client";

import { IconButton, LineIcon } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AccountCard } from "@/components/account/AccountCard";
import { captureScreen, FeedbackSheet, type FeedbackResult } from "@/components/FeedbackSheet";
import { BodyLayer, FullScreenLayer } from "@/components/FullScreenLayer";
import { readCachedAccount, subscribeSession } from "@/lib/account/session";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import type { UICopy } from "@/lib/copy";
import { readNoticeSeen, writeNoticeSeen, type NoticeItem, type NoticeList } from "@/lib/noticeBoard";
import { roomCopy } from "@/lib/rooms/copy";

/**
 * 공지와 제보 — 공지는 홈 맨 위 한 줄(NoticeLine)과 MY 설정, 제보는 MY 오른쪽 위(모두의 제보와 운영자 답변, 쓰기는 FeedbackSheet).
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

/** 줄 안의 동작 — 테두리 없는 하늘색 글. */
const smallButton = "inline-flex min-h-11 items-center px-1 text-note font-semibold text-info hover:text-white disabled:opacity-50";

/** 첫 줄이 공지의 제목. */
const titleOf = (notice: NoticeItem) => notice.text.trim().split("\n")[0]!;

/** 홈 맨 위의 공지 한 줄 — 안 본 새 공지가 있을 때만. 누르면 공지가 열리고, 열거나 닫으면 사라진다(지난 공지는 MY 설정). */
export function NoticeLine({ ui, locale }: { ui: UICopy; locale: string }) {
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let gone = false;
    void (async () => {
      const response = await fetch(apiUrl("/api/notice-board"));
      const { latest } = (response.ok ? await response.json() : {}) as { latest?: number };
      if (!latest || latest <= readNoticeSeen()) return;
      const list = await board<NoticeList>("list", { ui: locale });
      if (!gone) setNotices(list.notices);
    })().catch(() => undefined);
    return () => {
      gone = true;
    };
  }, [locale]);
  const [first] = notices;
  if (!first) return null;
  const seen = () => {
    writeNoticeSeen(Math.max(...notices.map((one) => one.at)));
    setNotices([]);
    setOpen(false);
  };
  return (
    <div data-notice-line className="mx-2 mt-2 flex shrink-0 items-center rounded-2xl bg-surface-raised ps-4">
      <button type="button" data-notice-open onClick={() => setOpen(true)} className="flex min-h-13 min-w-0 flex-1 items-center gap-3 text-start">
        <LineIcon name="horn" className="size-6 text-info" />
        <span dir="auto" className="truncate text-chat font-semibold text-ink">{titleOf(first)}</span>
      </button>
      <IconButton name="close" label={ui.feedbackCancel} onClick={seen} />
      {open ? <NoticePages ui={ui} locale={locale} notices={notices} onClose={seen} /> : null}
    </div>
  );
}

/** 공지를 읽는 곳 — 새 공지가 맨 위, 지난 공지가 아래로. */
export function NoticePages({ ui, locale, notices, onClose }: { ui: UICopy; locale: string; notices: readonly NoticeItem[]; onClose: () => void }) {
  return (
    <FullScreenLayer>
      <Plain title={ui.noticeSection} back={ui.feedbackCancel} onBack={onClose}>
        <div data-notices className="flex flex-col divide-y divide-line">
          {notices.map((one) => <article key={one.id} className="py-4 first:pt-0"><Body text={one.text} at={one.at} locale={locale} /></article>)}
        </div>
      </Plain>
    </FullScreenLayer>
  );
}

/** 공지 전체(MY 설정) — 공지가 없으면 null을 넘겨 줄을 보이지 않게. */
export const loadNotices = async (locale: string): Promise<NoticeItem[]> => (await board<NoticeList>("list", { ui: locale })).notices;

/** 제보를 여는 아이콘 — MY 오른쪽 위(시험이 없는 언어는 상단바). */
export function ReportsButton({ ui, locale, tab }: { ui: UICopy; locale: string; tab: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton name="note" label={ui.noticeReports} data-feedback-skip="1" data-reports-open onClick={() => setOpen(true)} />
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

  return (
    <>
      <BodyLayer>
        <div data-feedback-skip="1" className="fixed inset-0 z-[85] flex items-end justify-center bg-black/60 p-3 sm:items-center" onClick={onClose}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ui.noticeReports}
            data-notice-board
            className="flex h-[88%] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
              <IconButton name="close" label={ui.feedbackCancel} onClick={onClose} />
              <h2 className="min-w-0 flex-1 truncate text-center text-body font-semibold text-ink">{ui.noticeReports}</h2>
              <IconButton name="plus" label={ui.feedbackOpen} disabled={busy} onClick={() => void write()} />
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
              {list ? (
                <section>
                  {account ? null : (
                    <div className="mt-2">
                      <AccountCard ui={ui} locale={locale} />
                    </div>
                  )}
                  {list.reports.length ? null : <p className="py-6 text-center text-note text-slate-400">{t.followListEmpty}</p>}
                  <ul className="space-y-2">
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
            <IconButton name="trash" label={t.boardDelete} disabled={busy} onClick={() => setAsking("delete")} />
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
          <IconButton name="close" label={ui.feedbackCancel} onClick={() => setAsking(null)} />
          <button type="button" disabled={busy} onClick={() => void act("delete", { id: row.id })} className="inline-flex min-h-11 items-center px-1 text-note font-semibold text-bad disabled:opacity-50">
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
            <IconButton name="close" label={ui.feedbackCancel} onClick={() => setAsking(null)} />
          </div>
        </div>
      ) : null}
    </li>
  );
}
