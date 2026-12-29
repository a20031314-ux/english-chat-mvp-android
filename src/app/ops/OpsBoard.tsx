"use client";

import { useCallback, useEffect, useState } from "react";
import type { NoticeKind, OpsNoticeItem } from "@/lib/noticeBoard";

/** 신고함 안 "게시판" 보기: 공지 쓰기, 제보에 답변·지우기, 신고로 가려진 글 다시 보이기(api/ops/board). 운영자 화면이라 한국어만. */
const field = "w-full rounded-xl border border-line bg-surface-sunk px-3 py-2 text-note text-ink";
const button = "rounded-xl border border-line px-3 py-1.5 text-note text-slate-200 disabled:opacity-40";

export function OpsBoard({ opsKey }: { opsKey: string }) {
  const [kind, setKind] = useState<NoticeKind>("report");
  const [items, setItems] = useState<OpsNoticeItem[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    async <T,>(payload: Record<string, unknown>): Promise<T> => {
      const response = await fetch("/api/ops/board", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ops-key": opsKey },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(String(response.status));
      return (await response.json()) as T;
    },
    [opsKey],
  );

  const load = useCallback(
    async (offset = 0) => {
      try {
        const page = await call<{ items: OpsNoticeItem[]; next: number | null }>({ action: "list", kind, offset });
        setItems((old) => (offset ? [...(old ?? []), ...page.items] : page.items));
        setNext(page.next);
        setError("");
      } catch (failure) {
        setError(`불러오지 못했어요 (${failure instanceof Error ? failure.message : ""}).`);
      }
    },
    [call, kind],
  );

  useEffect(() => {
     
    void load();
  }, [load]);

  const act = async (payload: Record<string, unknown>): Promise<boolean> => {
    setBusy(true);
    try {
      await call(payload);
      await load();
      return true;
    } catch (failure) {
      setError(`실패했어요 (${failure instanceof Error ? failure.message : ""}).`);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 space-y-3">
      <div className="flex gap-2">
        {(["report", "notice"] as const).map((id) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)} className={kind === id ? "rounded-xl bg-platinum px-3 py-1.5 text-note text-black" : button}>
            {id === "report" ? "제보" : "공지"}
          </button>
        ))}
      </div>
      {error ? <p className="text-note text-bad">{error}</p> : null}
      {kind === "notice" ? <Write label="공지 올리기" busy={busy} onSend={(text, en) => act({ action: "notice", text, en })} /> : null}
      {items && !items.length ? <p className="text-note text-slate-400">아직 글이 없어요.</p> : null}
      {items?.map((item) => <Item key={item.id} item={item} busy={busy} act={act} />)}
      {next !== null ? (
        <button type="button" disabled={busy} onClick={() => void load(next)} className={button}>
          더 보기
        </button>
      ) : null}
    </div>
  );
}

function Item({ item, busy, act }: { item: OpsNoticeItem; busy: boolean; act: (payload: Record<string, unknown>) => Promise<boolean> }) {
  const [replying, setReplying] = useState(false);
  const [arming, setArming] = useState(false);
  return (
    <article className="rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="flex flex-wrap gap-2 text-caption text-slate-500">
        <span>{new Date(item.at).toLocaleString("ko-KR")}</span>
        {item.kind === "report" ? <span>{item.author}</span> : null}
        {item.flags ? <span className="text-warn">신고 {item.flags}</span> : null}
        {item.hidden ? <span className="text-bad">가려짐</span> : null}
      </p>
      <p dir="auto" className="mt-1 whitespace-pre-wrap break-words text-body text-ink">{item.text}</p>
      {item.en ? <p className="mt-1 whitespace-pre-wrap text-note text-slate-400">{item.en}</p> : null}
      {item.reply && !replying ? (
        <p className="mt-2 whitespace-pre-wrap border-s-2 border-good/50 ps-3 text-note text-slate-200">
          {item.reply.text}
          {item.reply.en ? `\n${item.reply.en}` : ""}
        </p>
      ) : null}
      {replying ? (
        <Write
          label="답변 저장"
          busy={busy}
          text={item.reply?.text}
          en={item.reply?.en}
          onSend={async (text, en) => {
            const done = await act({ action: "reply", id: item.id, text, en });
            if (done) setReplying(false);
            return done;
          }}
        />
      ) : null}
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        {item.hidden ? (
          <button type="button" disabled={busy} onClick={() => void act({ action: "show", id: item.id })} className={button}>
            다시 보이기
          </button>
        ) : null}
        {item.kind === "report" ? (
          <button type="button" onClick={() => setReplying(!replying)} className={button}>
            {replying ? "취소" : item.reply ? "답변 고치기" : "답변"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => (arming ? void act({ action: "delete", id: item.id }) : setArming(true))}
          className={`${button} border-bad/40 text-bad`}
        >
          {arming ? "한 번 더 누르면 지움" : "지우기"}
        </button>
      </div>
    </article>
  );
}

function Write({
  label,
  busy,
  text = "",
  en = "",
  onSend,
}: {
  label: string;
  busy: boolean;
  text?: string;
  en?: string;
  onSend: (text: string, en: string) => Promise<boolean>;
}) {
  const [ko, setKo] = useState(text);
  const [english, setEnglish] = useState(en);
  return (
    <form
      className="mt-2 space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onSend(ko, english)) {
          setKo("");
          setEnglish("");
        }
      }}
    >
      <textarea value={ko} onChange={(event) => setKo(event.target.value)} rows={3} placeholder="한국어" aria-label="한국어" className={field} />
      <textarea
        value={english}
        onChange={(event) => setEnglish(event.target.value)}
        rows={2}
        placeholder="영어(안 써도 됨 — 한국어가 아닌 앱에 보여요)"
        aria-label="영어"
        className={field}
      />
      <button type="submit" disabled={busy || (!ko.trim() && !text)} className="rounded-xl bg-platinum px-4 py-2 text-note font-semibold text-black disabled:opacity-40">
        {label}
      </button>
    </form>
  );
}
