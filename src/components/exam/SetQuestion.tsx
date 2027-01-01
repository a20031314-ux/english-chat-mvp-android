"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useBankTone } from "@/components/studyMap/bankTone";
import { apiUrl } from "@/lib/apiBase";
import type { UICopy } from "@/lib/copy";
import type { Choice, ExamSet, ItemExam, Words } from "@/lib/exam/items";
import { stopTts } from "@/lib/ttsPlayer";

/** 지문이나 소리를 보고 듣고 푸는 문제, 문단 속 단어 완성 — 토익·토플이 같이 쓴다. 결과에 점수나 개수는 두지 않는다. */

/** 지문·소리 — 같은 지문의 문제를 푸는 동안 그대로 두고 아래 문제만 바뀐다. */
export function SetView({ exam, set, ui }: { exam: ItemExam; set: ExamSet; ui: UICopy }) {
  const bodies = set.body === undefined ? [] : Array.isArray(set.body) ? set.body : [set.body];
  return (
    <div data-exam-set={set.id} className="flex flex-col gap-3">
      {set.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- 앱(정적 내보내기)에서 웹의 그림을 그대로 받는다
        <img src={apiUrl(`/exam/${exam}/${set.image}`)} alt="Picture" className="w-full rounded-xl border border-line" />
      ) : null}
      {set.audio ? <Sound key={set.id} src={apiUrl(`/exam/${exam}/${set.audio}`)} label={ui.scriptListen} /> : null}
      {bodies.map((body, at) => (
        <article key={at} lang="en" dir="ltr" className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4 text-chat leading-relaxed text-ink">
          {at === 0 && set.title ? <h3 className="font-semibold">{set.title}</h3> : null}
          <Passage text={body} />
        </article>
      ))}
    </div>
  );
}

/** 처음 열릴 때 한 번 저절로 나오고, 누르면 처음부터 다시 듣거나 멈춘다. */
function Sound({ src, label }: { src: string; label: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [part, setPart] = useState(0);
  useEffect(() => {
    const node = audio.current;
    stopTts();
    // 저절로 못 트는 브라우저에서는 ▶를 누른다.
    void node?.play().catch(() => {});
    return () => node?.pause();
  }, [src]);
  const toggle = () => {
    const node = audio.current;
    if (!node) return;
    if (node.paused) void node.play().catch(() => {});
    else node.pause();
  };
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-3" dir="ltr">
      <audio
        ref={audio}
        src={src}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => setPart(event.currentTarget.duration ? event.currentTarget.currentTime / event.currentTarget.duration : 0)}
      />
      <button type="button" data-exam-sound aria-label={label} title={label} aria-pressed={playing} onClick={toggle} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-platinum text-canvas hover:bg-platinum-hover">
        <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6 fill-current">{playing ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /> : <path d="M8 5v14l11-7z" />}</svg>
      </button>
      <span aria-hidden className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
        <span className="block h-full rounded-full bg-platinum" style={{ width: `${Math.round(part * 100)}%` }} />
      </span>
    </div>
  );
}

/** **굵게** · *기울임* */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, at) =>
        part.startsWith("**") ? <strong key={at} className="font-semibold">{part.slice(2, -2)}</strong> : part.startsWith("*") && part.length > 2 ? <em key={at}>{part.slice(1, -1)}</em> : <Fragment key={at}>{part}</Fragment>,
      )}
    </>
  );
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());

/** 빈 줄로 나눈 덩어리마다 문단 · 표(`| a | b |`) · 목록(`- `). */
function Passage({ text }: { text: string }) {
  return (
    <>
      {text.split(/\n\n+/).map((block, at) => {
        const rows = block.split("\n").filter((row) => row.trim());
        if (rows.every((row) => row.trim().startsWith("|"))) {
          const [head, ...rest] = rows.filter((row) => !/^[\s|:-]+$/.test(row)).map(cells);
          return (
            <div key={at} className="overflow-x-auto">
              <table className="w-full border-collapse text-start text-body">
                <thead><tr>{head?.map((cell, i) => <th key={i} scope="col" className="border border-line px-2 py-1.5 text-start font-semibold"><Inline text={cell} /></th>)}</tr></thead>
                <tbody>{rest.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i} className="border border-line px-2 py-1.5 align-top"><Inline text={cell} /></td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        if (rows.every((row) => row.startsWith("- "))) {
          return <ul key={at} className="flex list-disc flex-col gap-1 ps-5">{rows.map((row, i) => <li key={i}><Inline text={row.slice(2)} /></li>)}</ul>;
        }
        return <p key={at} className="whitespace-pre-line"><Inline text={block} /></p>;
      })}
    </>
  );
}

/** 고르기 하나 — 답하면 까닭, 그 지문의 마지막 문제면 대본이나 지문의 뜻까지(먼저 보이면 다음 문제의 답이 샌다). */
export function SetChoice({ item, set, blank, ui, locale, last, picked, onPick }: { item: Choice; set: ExamSet; /** 장문 빈칸 — 지문 속 ___(n)의 n. */ blank: number; ui: UICopy; locale: string; last: boolean; picked: number | null; onPick: (at: number) => void }) {
  const answered = picked !== null;
  const veiled = Boolean(item.hidden) && !answered;
  const korean = locale === "ko";
  return (
    <div className="flex flex-col gap-3">
      {veiled ? null : item.text ? (
        <p data-exam-ask lang="en" dir="ltr" className="text-chat font-semibold leading-relaxed text-ink">{item.text}</p>
      ) : set.image ? null : (
        <p dir="auto" className="text-note font-semibold text-slate-300">{set.audio ? ui.quizAskReply : `(${blank}) ${ui.quizAskBlank}`}</p>
      )}
      <div className="flex flex-col gap-2">
        {item.options.map((option, at) => {
          const right = at === item.answer;
          const style = !answered ? "border-line text-ink hover:bg-white/5" : right ? "border-good bg-good/10 text-ink" : picked === at ? "border-bad text-bad" : "border-line text-slate-400";
          return (
            <button key={at} type="button" data-exam-option={at} lang="en" dir="ltr" disabled={answered} onClick={() => onPick(at)} className={`flex min-h-12 items-start gap-3 rounded-xl border px-3 py-2.5 text-start text-chat ${style}`}>
              <span className="shrink-0 text-slate-400">({"ABCD"[at]})</span>
              {veiled ? null : <span className="min-w-0 flex-1">{option}</span>}
              {answered && (right || picked === at) ? <span aria-label={right ? ui.quizRight : ui.quizWrong} className="shrink-0">{right ? "✓" : "✗"}</span> : null}
            </button>
          );
        })}
      </div>
      {answered ? <p data-quiz-why dir="auto" className="text-note leading-relaxed text-slate-300">{korean ? item.why.ko : item.why.en}</p> : null}
      {answered && last && set.lines ? (
        <ol data-exam-script className="flex flex-col gap-2 border-t border-line pt-3">
          {set.lines.map(([who, line, ko], at) => (
            <li key={at} className="flex gap-2">
              {who ? <span className="w-5 shrink-0 text-note font-semibold text-slate-400">{who}</span> : null}
              <span className="min-w-0 flex-1">
                <span lang="en" dir="ltr" className="block text-body leading-relaxed text-ink">{line}</span>
                {korean ? <span className="block text-note text-slate-400">{ko}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      {answered && last && set.ko && korean ? <p data-exam-gloss className="whitespace-pre-line border-t border-line pt-3 text-note leading-relaxed text-slate-400">{set.ko}</p> : null}
    </div>
  );
}

/** 단어 완성 — 문단 안 빈칸에 나머지 글자를 치고 한 번에 확인. 열 칸이 다 맞아야 맞음. */
export function WordsQuestion({ item, ui, locale, answered, onAnswer }: { item: Words; ui: UICopy; locale: string; answered: boolean; onAnswer: (right: boolean) => void }) {
  const tone = useBankTone();
  const blanks = item.parts.filter((part): part is [string, string] => typeof part !== "string");
  const [typed, setTyped] = useState<string[]>(() => blanks.map(() => ""));
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const ok = (at: number) => typed[at]!.trim().toLowerCase() === blanks[at]![1].toLowerCase();
  const go = (at: number) => boxes.current[at]?.focus();
  const nodes: ReactNode[] = [];
  let n = -1;
  item.parts.forEach((part, at) => {
    if (typeof part === "string") {
      // 빈칸 바로 뒤 문장부호는 빈칸에 붙여 두었다(줄 첫머리에 쉼표가 오지 않게).
      nodes.push(<Fragment key={at}>{at ? part.replace(/^[^\s]+/, "") : part}</Fragment>);
      return;
    }
    n += 1;
    const i = n;
    const after = item.parts[at + 1];
    const tail = typeof after === "string" ? (/^[^\s]+/.exec(after)?.[0] ?? "") : "";
    nodes.push(
      <span key={at} className="whitespace-nowrap">
        {part[0]}
        {answered ? (
          <>
            {ok(i) ? null : typed[i] ? <s className="text-bad">{typed[i]}</s> : null}
            <span className={ok(i) ? "text-good" : "font-semibold text-good underline"}>{part[1]}</span>
          </>
        ) : (
          <input
            ref={(node) => {
              boxes.current[i] = node;
            }}
            data-exam-blank={i}
            aria-label={`${ui.quizAskBlank} ${i + 1}: ${part[0]}…`}
            value={typed[i]}
            maxLength={part[1].length}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint={i + 1 < blanks.length ? "next" : "done"}
            onChange={(event) => {
              const value = event.target.value;
              setTyped((now) => now.map((one, k) => (k === i ? value : one)));
              if (value.length >= part[1].length && value.length > typed[i]!.length) go(i + 1);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                go(i + 1);
              } else if (event.key === "Backspace" && !typed[i]) {
                event.preventDefault();
                go(i - 1);
              }
            }}
            style={{ width: `${part[1].length + 0.6}ch` }}
            className={`border-b-2 border-slate-400 bg-white/10 px-0.5 text-center font-mono text-chat ${tone.blank} outline-none ${tone.focus}`}
          />
        )}
        {tail}
      </span>,
    );
  });
  return (
    <div className="flex flex-col gap-4">
      <p dir="auto" className="text-note font-semibold text-slate-300">{ui.quizAskBlank}</p>
      <p data-exam-words lang="en" dir="ltr" className="rounded-xl border border-line bg-surface p-4 text-chat leading-loose text-ink">{nodes}</p>
      {answered ? (
        locale === "ko" ? <p data-exam-gloss className="text-note leading-relaxed text-slate-400">{item.ko}</p> : null
      ) : (
        <button type="button" data-exam-check disabled={typed.every((one) => !one.trim())} onClick={() => onAnswer(blanks.every((_, at) => ok(at)))} className="min-h-12 rounded-xl bg-platinum px-4 text-chat font-semibold text-canvas hover:bg-platinum-hover disabled:opacity-45">
          {ui.quizCheck}
        </button>
      )}
    </div>
  );
}
