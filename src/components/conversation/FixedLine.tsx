"use client";

import { changesIn } from "@/lib/exam/opic/speech";

/** 고친 말 하나 — 틀린 말은 줄을 긋고 바로 옆에 맞는 말. 앞뒤가 같은 낱말은 그대로 둔다. 시험 결과와 통화 끝이 같이 쓴다. */
export function FixedLine({ said, right, better }: { said: string; right: string; /** 틀린 것이 아니라 더 자연스러운 말. */ better?: boolean }) {
  return (
    <>
      {changesIn(said, right).map((part, index) =>
        part.type === "same" ? (
          <span key={index}>{part.text}</span>
        ) : part.type === "remove" ? (
          <del key={index} className={better ? "text-slate-400 decoration-slate-400" : "text-bad decoration-bad"}>{part.text}</del>
        ) : (
          <ins key={index} className={`font-bold no-underline ${better ? "text-info" : "text-good"}`}>{part.text}</ins>
        ),
      )}
    </>
  );
}
