import type { ExamText } from "./kit.ts";

/**
 * 토익·토플 해설 — 글로 길게 풀지 않고, 까닭이 되는 자리에 짧은 이름표(📕)를 달고 근거 문장을 칠한다.
 * at은 그 문제의 글(빈칸을 채운 문장·지문·대본)에 딱 한 번 나오는 조각, o는 보기 번호.
 */
export type Note = { at?: string; o?: number; /** 누르면 열리는 사전 항목 — w|단어 · g|문법 칸 · e|표현. */ key?: string } & ExamText;
/** 정답의 근거가 되는 문장 — 지문이나 대본 안에서 칠하고, 누르면 그 문장 화면. 대본의 문장은 그 줄의 한국어를 쓰므로 ko가 없다. */
export type Proof = { at: string; ko?: string };
export type Explain = { notes?: Note[]; proof?: Proof[]; /** 근거 문장만으로 까닭이 안 보이는 문제에만 한 줄. */ why?: ExamText };

/** 글을 나눈 조각 — 꾸밈과 칠이 같은 글자끼리. note는 그 조각 바로 뒤에 붙는 이름표(문장부호가 이어지면 그 뒤). */
export type Piece = { text: string; bold?: true; italic?: true; proof?: Proof; under?: true; note?: Note };

const MARKUP = /(\*\*[^*]+\*\*|\*[^*]+\*)/;
const runs = (text: string) =>
  text.split(MARKUP).filter(Boolean).map((part) => (part.startsWith("**") ? { text: part.slice(2, -2), bold: true as const } : part.startsWith("*") && part.length > 2 ? { text: part.slice(1, -1), italic: true as const } : { text: part }));
/** **굵게**와 *기울임* 표시를 뺀 글. */
export const plain = (text: string): string => runs(text).map((run) => run.text).join("");

/** 이 글에 있는 근거와 이름표 자리에서 자른다. 여기 없는 것은 그냥 지나간다. */
export function pieces(text: string, explain?: Explain): Piece[] {
  const parts = runs(text);
  const whole = parts.map((run) => run.text).join("");
  const spots = (list: readonly { at?: string }[] = []) =>
    list.flatMap((one) => {
      const from = one.at ? whole.indexOf(one.at) : -1;
      if (from < 0) return [];
      const to = from + one.at!.length;
      return [{ from, to, tag: to + /^[.,?!;:'"’”]*/.exec(whole.slice(to))![0].length, one }];
    });
  const notes = spots(explain?.notes);
  const proofs = spots(explain?.proof);
  const ends: number[] = [];
  let sum = 0;
  for (const run of parts) ends.push((sum += run.text.length));
  const cuts = [...new Set([0, ...ends, ...[...notes, ...proofs].flatMap((spot) => [spot.from, spot.to, spot.tag])])].sort((a, b) => a - b);
  return cuts.slice(1).map((to, at) => {
    const from = cuts[at]!;
    const run = parts[ends.findIndex((end) => from < end)]!;
    const inside = (spot: { from: number; to: number }) => spot.from <= from && to <= spot.to;
    const proof = proofs.find(inside)?.one as Proof | undefined;
    const note = notes.find((spot) => spot.tag === to)?.one as Note | undefined;
    return {
      text: whole.slice(from, to),
      ...("bold" in run ? { bold: true as const } : {}),
      ...("italic" in run ? { italic: true as const } : {}),
      ...(proof ? { proof } : {}),
      ...(notes.some(inside) ? { under: true as const } : {}),
      ...(note ? { note } : {}),
    };
  });
}
