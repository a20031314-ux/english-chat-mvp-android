/**
 * 새 글에서 저절로 더해진 카드(wordGrow.ts가 만듦)의 저장소 — 앱이 받는 목록, 넣지 않을 말, 운영자가 지우는 것.
 */
import type { GrownCard } from "../curriculum/grownWords.ts";
import { kvGetJson, kvGetJsonMany, kvGetNumber, kvIncrBy, kvSetJson, kvSetJsonIfAbsent } from "./kv.ts";

const CHUNK = 50;
const COUNT = "wordsgrow:v1:count";
/** 사전에 넣지 않을 말(이름처럼 낱말이 아닌 것)과 운영자가 지운 말 — 둘 다 다시 더하지 않는다. */
const SKIP = "wordsgrow:v1:skip";
const GONE = "wordsgrow:v1:gone";
const chunkKey = (n: number) => `wordsgrow:v1:list:${n}`;

const words = async (key: string): Promise<string[]> => (await kvGetJson<string[]>(key)) ?? [];

/** 더한 카드, 넣은 차례대로 from번째부터. 지운 것은 gone에 — 앱이 이미 받은 것을 뺀다. */
export async function grownCards(from = 0): Promise<{ total: number; cards: GrownCard[]; gone: string[] }> {
  const total = await kvGetNumber(COUNT);
  const first = Math.floor(from / CHUNK);
  const keys = Array.from({ length: Math.max(0, Math.ceil(total / CHUNK) - first) }, (_, n) => chunkKey(first + n));
  const [chunks, gone] = await Promise.all([keys.length ? kvGetJsonMany<GrownCard[]>(keys) : [], words(GONE)]);
  return { total, cards: chunks.flatMap((one) => one ?? []).slice(from - first * CHUNK), gone };
}

export const droppedWords = () => words(GONE);
/** 운영자가 지움 — 다시 더해지지 않는다. */
export async function dropGrown(word: string): Promise<void> {
  const gone = await words(GONE);
  if (!gone.includes(word)) await kvSetJson(GONE, [...gone, word]);
}

export const skippedWords = () => words(SKIP);
export const skipWords = (all: readonly string[]) => kvSetJson(SKIP, [...new Set(all)]);

/** 지금 total장 뒤에 이어 붙인다. */
export async function keepGrown(total: number, good: readonly GrownCard[]): Promise<void> {
  for (let at = total, n = 0; n < good.length; ) {
    const chunk = Math.floor(at / CHUNK);
    const before = at % CHUNK ? ((await kvGetJson<GrownCard[]>(chunkKey(chunk))) ?? []).slice(0, at % CHUNK) : [];
    const part = good.slice(n, n + CHUNK - before.length);
    // 저장소를 못 읽으면 0이나 빈 목록으로 보인다 — 있던 카드를 덮지 않는다.
    if (before.length !== at % CHUNK || (at === 0 && !(await kvSetJsonIfAbsent(chunkKey(0), part)))) throw new Error("the stored list could not be read");
    if (at) await kvSetJson(chunkKey(chunk), [...before, ...part]);
    await kvIncrBy(COUNT, part.length);
    at += part.length;
    n += part.length;
  }
}
