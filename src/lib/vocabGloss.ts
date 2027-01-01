import { apiUrl } from "./apiBase.ts";
import { normalizeVocabHeadword, vocabSensesOf, type VocabLookupResult } from "./vocabulary.ts";

/** 낱말이나 표현 하나의 뜻을 서버에서. 뜻이 없거나 그 말을 그대로 되풀이하면 null, 못 닿으면 던진다. */
export async function fetchGloss(word: string, locale: string, targetLanguage: string): Promise<VocabLookupResult | null> {
  const response = await fetch(apiUrl("/api/vocab/gloss"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ words: [word], locale, interfaceLanguage: locale, targetLanguage }),
  });
  if (!response.ok) throw new Error("gloss failed");
  const item = ((await response.json()) as { items?: VocabLookupResult[] }).items?.[0];
  if (!item) return null;
  const head = normalizeVocabHeadword(item.word || word) || word;
  const senses = vocabSensesOf({ ...item, gloss: item.gloss ?? "" });
  const gloss = (senses[0]?.gloss || item.gloss || "").trim();
  const same = (text: string) => text.toLowerCase() === head.toLowerCase();
  if (!gloss || same(gloss) || same(normalizeVocabHeadword(gloss))) return null;
  const partOfSpeech = senses[0]?.partOfSpeech ?? item.partOfSpeech;
  return {
    word: head,
    gloss,
    ...(senses.length ? { senses } : {}),
    ...(item.example ? { example: item.example } : {}),
    ...(partOfSpeech ? { partOfSpeech } : {}),
    ...(item.reading ? { reading: item.reading } : {}),
  };
}
