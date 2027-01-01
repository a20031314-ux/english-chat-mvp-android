"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { EXPRESSION_MARK, IconButton, LineIcon } from "@/components/Controls";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { NativeAdSlot } from "@/components/NativeAdSlot";
import { WordCard } from "@/components/reading/WordCard";
import type { Locale, UICopy } from "@/lib/copy";
import { loadBook } from "@/lib/reading/lookup";
import { finishPart, keepSpot, loadPiece, nextPart, partOf, readPlace, segmentsOf, type Piece, type ReadLine, type Work } from "@/lib/reading/reading";

/** 누른 낱말 — s번째 문장의 at 자리, 주석 위면 note. */
export type Pick = { s: number; at: number; form: string; note: number | null };

/** 글 하나 — 낱말을 누르면 아래에 작은 사전. 밑줄은 📕 주석이 있는 말. */
export function Reader({ id, start, ui, locale, onNext, onClose }: { id: string; /** 이 문장부터. 없으면 읽던 자리. */ start?: number; ui: UICopy; locale: Locale; onNext: (id: string) => void; onClose: () => void }) {
  const part = partOf(id)!;
  const [piece, setPiece] = useState<Piece | "failed" | null>(null);
  const [tries, setTries] = useState(0);
  const [pick, setPick] = useState<Pick | null>(null);
  const [from] = useState(() => {
    const { now } = readPlace();
    return start ?? (now?.id === id ? now.s : 0);
  });
  const scroller = useRef<HTMLDivElement>(null);
  const spot = useRef(from);
  const next = nextPart(id, [...readPlace().done, id]);

  useEffect(() => {
    let live = true;
    loadPiece(id).then(
      (got) => live && setPiece(got),
      () => live && setPiece("failed"),
    );
    void loadBook().catch(() => undefined);
    return () => {
      live = false;
    };
  }, [id, tries]);

  const ready = piece && piece !== "failed" ? piece : null;
  const lines = ready?.ps.flat() ?? [];

  // 글이 오면 읽던 문장을 위로, 그리고 읽는 자리로 남긴다.
  useLayoutEffect(() => {
    if (!ready) return;
    const box = scroller.current!;
    const row = from > 0 ? box.querySelector(`[data-s="${from}"]`) : null;
    if (row) box.scrollTop = row.getBoundingClientRect().top - box.getBoundingClientRect().top - 24;
    // 저장한 단어에서 잠깐 온 것이면 읽던 자리를 바꾸지 않는다 — 여기서 더 읽으면 그때.
    if (start !== undefined) return;
    const line = ready.ps.flat()[from];
    keepSpot(id, line ? from : 0, line?.t ?? partOf(id)!.first, true);
  }, [ready, id, from, start]);

  /** 맨 위에 보이는 문장을 읽는 자리로, 끝까지 내려가면 다 읽은 글. */
  const onScroll = () => {
    const box = scroller.current!;
    const top = box.getBoundingClientRect().top + 16;
    const row = [...box.querySelectorAll<HTMLElement>("[data-s]")].find((one) => one.getBoundingClientRect().bottom > top);
    const s = Number(row?.dataset.s ?? spot.current);
    if (s !== spot.current && lines[s]) {
      spot.current = s;
      keepSpot(id, s, lines[s].t);
    }
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - 48) finishPart(id);
  };
  const leave = () => {
    const box = scroller.current;
    if (ready && box && box.scrollHeight <= box.clientHeight + 48) finishPart(id);
    // 다 읽었으면 다음 글이 읽을 자리.
    if (start !== undefined && spot.current === from) return onClose();
    if (ready && next && readPlace().done.includes(id) && box && box.scrollTop + box.clientHeight >= box.scrollHeight - 48) keepSpot(next, 0, partOf(next)!.first, true);
    else if (ready && lines[spot.current]) keepSpot(id, spot.current, lines[spot.current]!.t, true);
    onClose();
  };

  const onPick = (event: MouseEvent) => {
    const word = (event.target as HTMLElement).closest<HTMLElement>("[data-at]");
    if (!word) return setPick(null);
    const note = word.closest<HTMLElement>("[data-note]")?.dataset.note;
    setPick({ s: Number(word.closest<HTMLElement>("[data-s]")!.dataset.s), at: Number(word.dataset.at), form: word.textContent!, note: note === undefined ? null : Number(note) });
  };
  /** 작은 사전이 누른 낱말을 가리면 그만큼 올린다. */
  const onCard = (top: number) => {
    const box = scroller.current;
    const word = pick && box?.querySelector(`[data-s="${pick.s}"] [data-at="${pick.at}"]`);
    if (word) box!.scrollTop += Math.max(0, word.getBoundingClientRect().bottom + 24 - top);
  };

  const news = part.work.kind === "news";
  /** 문단마다 첫 문장의 번호. */
  const firsts = (ready?.ps ?? []).map((_, index) => ready!.ps.slice(0, index).reduce((sum, one) => sum + one.length, 0));
  return (
    <FullScreenLayer>
      <header className="flex min-h-13 shrink-0 items-center gap-2 border-b border-line px-2 pt-[env(safe-area-inset-top)]">
        <IconButton name="close" label={ui.guideClose} data-read-close onClick={leave} />
        <h2 dir="ltr" lang="en" className="min-w-0 flex-1 truncate text-chat font-semibold text-ink rtl:text-end">
          {part.work.title}
        </h2>
      </header>
      {piece === "failed" ? (
        <button
          type="button"
          onClick={() => {
            setPiece(null);
            setTries((n) => n + 1);
          }}
          className="m-auto px-8 text-chat text-slate-400"
        >
          {ui.readFailed}
        </button>
      ) : (
        <div ref={scroller} onScroll={onScroll} data-reader={id} className={`min-h-0 flex-1 overflow-y-auto ${pick ? "pb-80" : "pb-[max(1.5rem,env(safe-area-inset-bottom))]"}`}>
          {ready ? (
            <article className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pt-6">
              {part.title || news ? (
                <h3 dir="ltr" lang="en" className="font-serif text-focus font-bold text-ink">
                  {part.title ?? part.work.title}
                </h3>
              ) : null}
              {news ? <Byline work={part.work} locale={locale} /> : null}
              <div onClick={onPick} className="flex flex-col gap-6">
                {ready.ps.map((paragraph, index) => {
                  const first = firsts[index]!;
                  const mine = pick && pick.s >= first && pick.s < first + paragraph.length ? pick : null;
                  return (
                    <div key={`${id}:${index}`}>
                      <Paragraph lines={paragraph} first={first} s={mine?.s ?? -1} at={mine?.at ?? -1} />
                      {/* 미리 써 둔 해석은 한국어뿐 — 다른 앱 언어는 낱말을 누르면 그 문장의 번역이 나온다. */}
                      {locale === "ko" ? <Korean text={paragraph.map((line) => line.k).join(" ")} label={ui.translation} /> : null}
                    </div>
                  );
                })}
              </div>
              <Source part={part} ui={ui} />
              {next ? (
                <button
                  type="button"
                  data-read-next={next}
                  onClick={() => {
                    finishPart(id);
                    onNext(next);
                  }}
                  className="flex w-full items-center gap-4 rounded-2xl bg-surface-raised p-5 text-start hover:bg-white/10"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-note text-slate-400">{ui.readNext}</span>
                    <span dir="ltr" lang="en" className="line-clamp-2 font-serif text-title font-semibold text-ink rtl:text-end">
                      {nextName(next)}
                    </span>
                  </span>
                  <LineIcon name="go" className="size-5 text-slate-400" />
                </button>
              ) : null}
              {/* 글을 다 읽은 끝, 다음 글 아래 네이티브 하나 — 낱말 사전이 떠 있으면 멈춤. */}
              <NativeAdSlot feedId="read-end" slotKey={`read-end-${id}`} active={!pick} spaced />
            </article>
          ) : null}
        </div>
      )}
      {pick && ready ? <WordCard key={`${pick.s}:${pick.at}`} pick={pick} line={lines[pick.s]!} part={part} ui={ui} locale={locale} onReady={onCard} onClose={() => setPick(null)} /> : null}
    </FullScreenLayer>
  );
}

const nextName = (id: string): string => {
  const part = partOf(id)!;
  return part.index > 0 ? (part.title ?? part.first) : part.work.title;
};

/** 문단의 해석 — 접혀 있다가 꺾쇠를 누르면 그 문단 것만. 글을 다시 열면 모두 접힌다. */
function Korean({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {open ? <p className="mt-2 text-chat leading-relaxed text-slate-400">{text}</p> : null}
      <button type="button" data-read-korean aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen(!open)} className="-mb-4 -ms-3 grid size-11 place-items-center text-slate-400 hover:text-white">
        <LineIcon name="down" className={`size-5 ${open ? "rotate-180" : ""}`} />
      </button>
    </>
  );
}

/** 문단 — 낱말마다 누를 자리. 고른 것이 바뀐 문단만 다시 그린다. */
const Paragraph = memo(function Paragraph({ lines, first, s, at }: { lines: ReadLine[]; first: number; s: number; at: number }) {
  return (
    <p dir="ltr" lang="en" className="font-serif text-title leading-loose text-ink">
      {lines.map((line, index) => (
        <span key={index}>
          {index ? " " : null}
          <span data-s={first + index} className={first + index === s ? "bg-white/10" : undefined}>
            {segmentsOf(line).map((segment, n) => (
              <span key={n} data-note={segment.note ?? undefined} className={segment.note === null ? undefined : EXPRESSION_MARK}>
                {segment.tokens.map((token, i) =>
                  token.at === null ? (
                    token.text
                  ) : (
                    <span key={i} data-at={token.at} className={`cursor-pointer ${first + index === s && token.at === at ? "bg-pick text-canvas" : ""}`}>
                      {token.text}
                    </span>
                  ),
                )}
              </span>
            ))}
          </span>
        </span>
      ))}
    </p>
  );
});

/** 기사 맨 위 — 글쓴이(옮긴이) · 매체(원문 링크) · 날짜. Global Voices 이용 지침이 글 위에 두라고 한다. */
function Byline({ work, locale }: { work: Work; locale: Locale }) {
  return (
    <p data-read-byline className="text-note text-slate-400">
      <span dir="ltr" lang="en">
        {[work.author, work.translator].filter(Boolean).join(" · ")}
      </span>
      {" · "}
      <a href={work.url} target="_blank" rel="noreferrer" className="text-info underline underline-offset-4">
        {work.publisher}
      </a>
      {" · "}
      <time dateTime={work.date} className="inline-block">{new Date(`${work.date}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: "medium", timeZone: "UTC" })}</time>
    </p>
  );
}

/** 출처 — CC BY는 글쓴이·제목·이용 조건·원문 주소와 고쳤다는 것을 글이 보이는 자리에 밝혀야 한다. */
function Source({ part, ui }: { part: NonNullable<ReturnType<typeof partOf>>; ui: UICopy }) {
  const { work } = part;
  return (
    <footer data-read-source className="flex flex-col gap-1 border-t border-line pt-4 text-note text-slate-400">
      <p dir="ltr" lang="en" className="rtl:text-end">
        {work.author} ({work.year}).{" "}
        <a href={work.url} target="_blank" rel="noreferrer" className="text-info underline underline-offset-4">
          {work.title}
        </a>
        {work.licenseUrl ? (
          <>
            {". "}
            <a href={work.licenseUrl} target="_blank" rel="noreferrer" className="text-info underline underline-offset-4">
              {work.license}
            </a>
          </>
        ) : null}
      </p>
      {work.licenseUrl ? <p>{ui.readChanged}</p> : null}
    </footer>
  );
}
