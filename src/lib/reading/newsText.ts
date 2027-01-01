/**
 * 뉴스 자동 업데이트의 글 다루기 — Global Voices 기사 HTML을 문단·문장·편으로, 붙인 해석을 코드로 검사. 모델·저장소를 부르지 않는다(server/newsMake.ts가 부름).
 */
import { wordSpans, type ReadLine } from "./reading.ts";

/** 이 분류가 하나라도 붙은 기사는 넣지 않는다 — 전쟁·재난·정치 다툼·개인 고발처럼 공부하며 읽기에 맞지 않거나 때를 타는 것. */
export const SKIP_CATEGORIES = new Set([
  "War & Conflict", "Politics", "Elections", "Protest", "Censorship", "Law", "Disaster", "Breaking News", "Humanitarian Response", "Refugees", "Freedom of Speech", "International Relations", "Governance", "Religion", "LGBTQ+", "Quick Reads", "Sponsored", "Advox",
]);
/** 다른 매체에서 옮겨 온 글 — 이용 조건이 다를 수 있다. */
const BORROWED = /\b(originally|first|previously) (published|appeared|posted)\b|\brepublished\b|\b(content|media)[- ](sharing|partnership)|\b(this|the) (article|story|post|piece|essay|interview)[^.]{0,80}\b(partnership|edited version|permission|appeared (on|in))/i;

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
export const plain = (html: string): string =>
  html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => (dec ? String.fromCodePoint(Number(dec)) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (NAMED[name!.toLowerCase()] ?? all)))
    .replace(/[\u00ad\u200b-\u200f\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const ABBREVIATION = /(?:^|[\s(“"])(?:Mr|Mrs|Ms|Dr|Prof|St|Sr|Jr|vs|No|Gen|Sen|Rep|Rev|Lt|Col|Capt|Inc|Ltd|Co|U\.S|U\.K|U\.N|e\.g|i\.e|\p{Lu})\.$/u;
export function sentencesOf(paragraph: string): string[] {
  const out: string[] = [];
  for (const { segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(paragraph)) {
    const text = segment.trim();
    if (!text) continue;
    const last = out.at(-1);
    if (last && (ABBREVIATION.test(last) || /^[\p{Ll},;)]/u.test(text))) out[out.length - 1] = `${last} ${text}`;
    else out.push(text);
  }
  return out;
}

/** 뺀 사진·게시물·인용을 가리키는 문장. */
const POINTS_AWAY = /:$|\b(photo|image|picture|video|tweet|post|clip|map|chart|screenshot)s? (below|above)\b|\b(below|above|following) (photo|image|picture|video|tweet|post|clip|map|chart|thread)|^(watch|listen to|read|read more|see also|photo|image|screenshot)\b:|^here (is|are)\b|\bthis (video|clip|tweet|photo|image)\b|\bin this (video|post|clip)\b|https?:|www\./i;

/** 기사 본문 → 문단마다 문장들. 사진·SNS 글·따로 뗀 인용·안내 상자는 뺀다. 옮겨 온 글이면 null. */
export function paragraphsOf(html: string): string[][] | null {
  if (BORROWED.test(plain(html))) return null;
  let body = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|figure|iframe|blockquote|table|ul|ol|h[1-6]|pre)\b[\s\S]*?<\/\1>/gi, "");
  for (let before = ""; before !== body; ) {
    before = body;
    body = body.replace(/<div\b[^>]*>(?:(?!<div\b)[\s\S])*?<\/div>/gi, "");
  }
  return [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(([, inner]) => inner!.trim())
    .filter((inner) => !/^<(em|i)>(?:(?!<\/\1>)[\s\S])*<\/\1>$/i.test(inner) && !/^\[?(?:<[^>]+>\s*)*(Note|Editor|Disclaimer)/i.test(inner))
    .map((inner) => sentencesOf(plain(inner)).filter((one) => !POINTS_AWAY.test(one) && /[.!?…]["'”’)\]]*$/.test(one)))
    .filter((lines) => lines.length);
}

const count = (text: string) => text.split(/\s+/).length;
export const wordsIn = (paragraphs: readonly (readonly string[])[]): number => paragraphs.flat().reduce((sum, line) => sum + count(line), 0);

/** 한 번에 읽을 길이(300낱말 안팎)로 — 문단은 자르지 않고, 편마다 길이가 비슷하게. */
export function piecesOf<T>(paragraphs: readonly T[], size: (paragraph: T) => number): T[][] {
  const total = paragraphs.reduce((sum, one) => sum + size(one), 0);
  const want = total / Math.max(1, Math.round(total / 300));
  const out: T[][] = [[]];
  let sofar = 0;
  for (const one of paragraphs) {
    if (out.at(-1)!.length && sofar + size(one) / 2 > want * out.length) out.push([]);
    out.at(-1)!.push(one);
    sofar += size(one);
  }
  return out;
}

/** 기사 화면의 글쓴이. 옮긴 글이나 이름이 없는 글(Guest Contributor)은 누가 썼는지 밝힐 수 없어 null. */
export function authorOf(page: string): string | null {
  const names = [...page.matchAll(/class='contributor-name'><span class='credit-label'>([^<]*)<\/span>([\s\S]*?)<\/div>/g)];
  if (!names.length || names.some(([, label]) => !/^Written by/i.test(label!))) return null;
  const all = [...new Set(names.flatMap(([, , links]) => [...links!.matchAll(/class='user-link'>([^<]+)</g)].map(([, name]) => plain(name!))))];
  return all.length && !all.some((name) => /^(guest|gv) contributor|^global voices/i.test(name)) ? all.join(", ") : null;
}

// ── 붙인 해석 검사 ──────────────────────────────────────────────────────────────────────────────

/** 영어 문장의 세 자리 넘는 수(연도·개수)가 해석에도 있나 — million처럼 단위를 바꿔 옮기는 수는 모델 검사에 맡긴다. */
const bigNumbers = (text: string) => [...text.replace(/(\d)[,\s](?=\d{3}\b)/g, "$1").matchAll(/\d{3,}(?:\.\d+)?(?!\s*(?:thousand|million|billion|trillion))/gi)].map(([hit]) => hit);
/** 코드로 찾는 해석의 흠. 없으면 null. */
export function lineProblem(line: Pick<ReadLine, "t" | "k">): string | null {
  const { t, k } = line;
  if (!/[가-힣]/.test(k)) return "no Korean translation";
  const digits = k.replace(/(\d)[,\s](?=\d{3})/g, "$1");
  // 만 단위로 풀어 쓴 수(3,500,000 → 350만)는 모델 검사가 본다.
  const lost = bigNumbers(t).find((one) => !digits.includes(one) && Number(one) < 10_000);
  if (lost) return `the number ${lost} is missing or different in the Korean`;
  if (/(?:\b[a-z]{2,}\b[\s,]+){3}/.test(k)) return "English words are left untranslated";
  if (t.length > 40 && (k.length < t.length * 0.2 || k.length > t.length * 1.3)) return "the Korean is much shorter or longer than the sentence";
  if (/[—→]/.test(k)) return "the Korean uses a dash or an arrow";
  return null;
}

/** 모델이 준 낱말 뜻과 주석에서 그 문장에 정말 있는 것만. */
export function keepNotes(t: string, words: unknown, notes: unknown): Pick<ReadLine, "w" | "n"> {
  const rows = (value: unknown, size: number): string[][] =>
    (Array.isArray(value) ? value : []).filter((row): row is string[] => Array.isArray(row) && row.length >= size && row.slice(0, size).every((cell) => typeof cell === "string" && cell.trim() !== "")).map((row) => row.map((cell) => String(cell).trim()));
  const forms = wordSpans(t).map(({ start, end }) => t.slice(start, end));
  const korean = (text: string) => /[가-힣]/.test(text);
  const w: [string, string][] = [];
  for (const [form, gloss] of rows(words, 2)) {
    const own = forms.find((one) => one.replaceAll("’", "'").toLowerCase() === form!.replaceAll("’", "'").toLowerCase());
    if (own && korean(gloss!) && !w.some(([have]) => have === own)) w.push([own, gloss!]);
  }
  const n: [string, string, string][] = [];
  for (const [phrase, gloss, note] of rows(notes, 3)) {
    const at = t.indexOf(phrase!);
    const whole = at >= 0 && !/[\p{L}\p{N}]/u.test(t[at - 1] ?? "") && !/[\p{L}\p{N}]/u.test(t[at + phrase!.length] ?? "");
    const free = n.every(([have]) => t.indexOf(have) + have.length <= at || at + phrase!.length <= t.indexOf(have));
    if (whole && free && phrase!.includes(" ") && korean(gloss!) && korean(note!)) n.push([phrase!, gloss!, note!]);
  }
  return { ...(w.length ? { w } : {}), ...(n.length ? { n } : {}) };
}
