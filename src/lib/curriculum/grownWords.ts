/**
 * 새 글에서 저절로 더해진 영어 카드(server/wordGrow.ts) — 앱이 받아 이 폰에 두고, 단어 사전·사전 주석·읽기의 낱말 찾기가 넣어 둔 목록 뒤에 붙여 쓴다.
 * 넣어 둔 목록에 같은 말이 생기면 그쪽을 쓴다.
 */
import { apiUrl } from "../apiBase.ts";
import { irregularForms, withGrownForms } from "./dictNotes.ts";
import { loadBank, type BankWord } from "./vocabBank.ts";
import { loadWordTraits } from "./wordTraits.ts";

/** 낱말이나 표현 하나 — 한국어 뜻, [영어, 해석] 예문 둘, 불규칙 꼴. */
export type GrownCard = { w: string; pos: string; topic?: string; ko: string; lines: [string, string][]; f?: string[] };

const KEY = "grownWords.v1";
const AGAIN_MS = 6 * 60 * 60 * 1000;
type Kept = { at: number; cards: GrownCard[]; gone: string[] };

function kept(): Kept {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Kept | null;
    if (raw && Array.isArray(raw.cards) && Array.isArray(raw.gone)) return raw;
  } catch {
    // 새로 받는다.
  }
  return { at: 0, cards: [], gone: [] };
}

/** 여섯 시간마다 새로 더해진 것만 받는다. 못 받으면 가진 것으로. */
async function load(): Promise<Kept> {
  const have = kept();
  if (Date.now() - have.at < AGAIN_MS) return have;
  const body = await fetch(apiUrl(`/api/curriculum/words?grown=1&from=${have.cards.length}`), { signal: AbortSignal.timeout(5000) })
    .then((response) => (response.ok ? (response.json() as Promise<{ cards?: GrownCard[]; gone?: string[] }>) : null))
    .catch(() => null);
  if (!body || !Array.isArray(body.cards) || !Array.isArray(body.gone)) return have;
  const next: Kept = { at: Date.now(), cards: [...have.cards, ...body.cards], gone: body.gone };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // 이번에만.
  }
  return next;
}

let cards: Promise<GrownCard[]> | null = null;
/** 그 언어에 더해진 카드 — 지금은 영어만. 앱을 켠 동안 한 번. */
export function grownFor(language: string): Promise<GrownCard[]> {
  if (language !== "en") return Promise.resolve([]);
  cards ??= Promise.all([load(), loadBank("en")]).then(([{ cards: all, gone }, bank]) => {
    const skip = new Set([...gone.map((one) => one.toLowerCase()), ...bank.map((one) => one.w.toLowerCase())]);
    return all.filter((one) => !skip.has(one.w.toLowerCase()) && one.lines.length >= 2);
  });
  return cards;
}

const joined = new Map<string, Promise<readonly BankWord[]>>();
/** 넣어 둔 단어 목록에 더해진 카드를 붙인 것. 같은 배열을 돌려준다(dictNotes.ts가 배열마다 찾기 표를 둠). */
export function loadWords(language: string): Promise<readonly BankWord[]> {
  const have = joined.get(language);
  if (have) return have;
  const made = Promise.all([loadBank(language), grownFor(language)]).then(([bank, grown]) => (grown.length ? [...bank, ...grown.map(({ w, pos, topic }) => ({ w, pos, ...(topic ? { topic } : {}) }))] : bank));
  joined.set(language, made);
  return made;
}

/** 그 언어의 불규칙 꼴 → 사전형. */
export const loadForms = (language: string): Promise<Record<string, string>> => Promise.all([loadWordTraits(language), grownFor(language)]).then(([traits, grown]) => withGrownForms(irregularForms(traits), grown));
