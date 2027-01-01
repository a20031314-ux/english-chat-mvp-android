"use client";

import { useCallback, useEffect, useState } from "react";
import { IconButton } from "@/components/Controls";

type News = { off: boolean; open: boolean; works: { id: string; title: string; date?: string; added?: string; url: string; grown?: string[] }[]; gone: { gv: number; why: string; at: string }[] };

/** 신고함 안 "뉴스" 보기: 읽기 탭에 자동으로 더한 기사와 거기서 사전에 더한 단어 내리기, 자동 추가 멈추기(api/ops/news). 운영자 화면이라 한국어만. */
export function OpsNews({ opsKey }: { opsKey: string }) {
  const [news, setNews] = useState<News | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState("");
  const call = useCallback(
    async (payload: Record<string, unknown>) => {
      try {
        const response = await fetch("/api/ops/news", { method: "POST", headers: { "Content-Type": "application/json", "x-ops-key": opsKey }, body: JSON.stringify(payload) });
        if (!response.ok) throw new Error(String(response.status));
        setNews((await response.json()) as News);
        setAsking(null);
        setError("");
      } catch (failure) {
        setError(`실패했어요 (${failure instanceof Error ? failure.message : ""}).`);
      }
    },
    [opsKey],
  );
  useEffect(() => {
    void Promise.resolve().then(() => call({ action: "list" }));
  }, [call]);

  return (
    <div className="mt-4 flex flex-col gap-4">
      {error ? <p className="text-note text-bad">{error}</p> : null}
      {news ? (
        <>
          <button type="button" role="switch" aria-checked={!news.off} onClick={() => void call({ action: "switch", off: !news.off })} className="flex min-h-11 items-center justify-between text-chat text-ink">
            자동 추가
            <span className={news.off ? "text-slate-400" : "text-pick"}>{news.off ? "멈춤" : "켜짐"}</span>
          </button>
          {news.open ? null : <p className="text-note text-slate-400">시험 중이라 앱에는 보이지 않아요.</p>}
          <ul>
            {news.works.map((work) => (
              <li key={work.id} className="border-b border-line py-2">
                <div className="flex items-center gap-3">
                <a href={work.url} target="_blank" rel="noreferrer" lang="en" className="min-w-0 flex-1 text-chat text-ink">
                  {work.title}
                  <span className="block text-note text-slate-400">{[work.added, work.date].filter(Boolean).join(" · 원문 ")}</span>
                </a>
                {asking === work.id ? (
                  <button type="button" onClick={() => void call({ action: "remove", id: work.id })} className="min-h-11 text-chat text-bad">
                    내리기
                  </button>
                ) : (
                  <IconButton name="trash" label={`${work.title} 내리기`} onClick={() => setAsking(work.id)} />
                )}
                </div>
                {work.grown?.map((word) => (
                  <div key={word} className="flex items-center gap-3 ps-4">
                    <span lang="en" className="min-w-0 flex-1 text-note text-slate-300">{word}</span>
                    {asking === `w|${word}` ? (
                      <button type="button" onClick={() => void call({ action: "dropWord", word })} className="min-h-11 text-chat text-bad">
                        삭제
                      </button>
                    ) : (
                      <IconButton name="trash" label={`${word} 사전에서 삭제`} onClick={() => setAsking(`w|${word}`)} />
                    )}
                  </div>
                ))}
              </li>
            ))}
          </ul>
          <section>
            <h2 className="text-chat font-semibold text-ink">넣지 않은 기사</h2>
            <ul className="pt-2 text-note text-slate-400">
              {news.gone.map((one) => (
                <li key={one.gv} className="py-1">
                  {one.gv} · {one.why}
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}
    </div>
  );
}
