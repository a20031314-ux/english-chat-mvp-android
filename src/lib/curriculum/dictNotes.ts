/**
 * 사전 주석(2026-11-08 사용자 "카드의 예문이나 특정 요소 중 궁금한 게 사전 안의 내용이면 그 카드를 펼쳐서 — 앱 안 모든 텍스트에" → "주석으로 달리는 식"):
 * 학습 언어 문장 하나 → 그 문장에 든 Languagebank 표제어(표현 e| · 단어 w|), 나온 차례대로.
 * 모델·서버 없이 폰에 있는 단어 목록(vocabBank)과 단계 핵심 표현(stages)만 쓴다.
 *
 * 단어는 원래 꼴로 찾는다 — 언어마다 가벼운 규칙(영어 -s·-ed·-ing·불규칙 꼴, 로망스어 복수·생략 부호, 한국어 조사·어미,
 * 일본어 ます꼴 줄기, 아랍어 ال·و, 인도네시아어 -nya). 규칙으로 못 찾는 꼴은 그냥 안 단다(틀린 카드보다 없는 편이 낫다).
 * 기능어(대명사·전치사·관사 등)와 아주 흔한 말(순위 30 안)은 빼고, 한 문장에 최대 MAX_NOTES.
 */
import type { BankWord } from "./vocabBank.ts";
import { posGroup } from "./vocabBank.ts";
import { expressionKeysIn } from "./lessonKey.ts";
import { segmentWords, isSpaceless } from "../wordSegments.ts";

export const MAX_NOTES = 5;
/** 이 순위 안은 너무 흔해서 주석으로 안 단다(be·have·하다 같은 것). */
export const COMMON_RANK = 30;

export type DictNote = { key: string; label: string; rank: number };

type Hit = { w: string; rank: number; pos: string };
/** phrases = 여러 낱말 표현(품사 phrase)의 첫 낱말 → [표현, 낱말들]. */
type Index = { byWord: Map<string, Hit>; phrases: Map<string, { hit: Hit; parts: string[] }[]>; irregular: Map<string, string> };
const indexes = new WeakMap<readonly BankWord[], Index>();

/** 단어 목록 → 찾기 표(소문자 꼴 → 원래 단어·순위). irregular = 불규칙 꼴 → 원래 꼴(영어 word-traits f). */
export function indexBank(bank: readonly BankWord[], irregular?: Record<string, string>): Index {
  const have = indexes.get(bank);
  if (have && !irregular) return have;
  const byWord = new Map<string, Hit>();
  const phrases: Index["phrases"] = new Map();
  bank.forEach((one, rank) => {
    const low = one.w.toLocaleLowerCase();
    if (byWord.has(low)) return;
    const hit = { w: one.w, rank, pos: one.pos };
    byWord.set(low, hit);
    if (one.pos !== "phrase") return;
    // "be tired of"는 문장에서 "I'm tired of"처럼 be가 앞말에 붙어, be를 떼고 찾는다.
    const parts = low.replace(/^be /, "").split(" ");
    phrases.set(parts[0]!, [...(phrases.get(parts[0]!) ?? []), { hit, parts }]);
  });
  for (const list of phrases.values()) list.sort((a, b) => b.parts.length - a.parts.length);
  const index = { byWord, phrases, irregular: new Map(Object.entries(irregular ?? {}).map(([form, base]) => [form.toLocaleLowerCase(), base.toLocaleLowerCase()])) };
  indexes.set(bank, index);
  return index;
}

/** word-traits의 불규칙 꼴(영어 f, 아랍어 pl 등) → {꼴: 원래 꼴}. */
export function irregularForms(traits: Record<string, { f?: Record<string, string | undefined>; pl?: string }> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [base, one] of Object.entries(traits ?? {})) {
    // "got/gotten"처럼 둘 다 쓰는 꼴은 나눠서.
    for (const form of [...Object.values(one.f ?? {}), one.pl].flatMap((forms) => forms?.split("/") ?? [])) if (form && form !== base) out[form] = base;
  }
  return out;
}

/** 불규칙 꼴에 새로 더해진 카드(grownWords.ts)의 것을 붙인다 — 이미 있는 꼴은 그대로. */
export const withGrownForms = (forms: Readonly<Record<string, string>>, grown: readonly { w: string; f?: string[] }[]): Record<string, string> => ({ ...Object.fromEntries(grown.flatMap((one) => (one.f ?? []).map((form) => [form, one.w]))), ...forms });

const KO_PARTICLES = ["으로부터", "에게서", "한테서", "에서는", "에서도", "으로는", "까지", "부터", "에서", "에게", "한테", "께서", "처럼", "보다", "으로", "이랑", "랑", "하고", "와", "과", "을", "를", "이", "가", "은", "는", "에", "도", "만", "의", "로", "야", "요"];
const JA_I_TO_U: Record<string, string> = { い: "う", き: "く", ぎ: "ぐ", し: "す", ち: "つ", に: "ぬ", び: "ぶ", み: "む", り: "る" };
const ELISION = /^(?:l|d|j|qu|n|s|c|m|t|dell|nell|all|sull|dall|un)['’]/i;

/** 한국어 줄기 끝 글자의 줄어든 꼴을 푼다: 받침 ㅆ(과거) 떼기, 해 → 하, 와 → 오, 워 → 우, 여 → 이. */
function koUncontract(stem: string): string[] {
  const code = stem.charCodeAt(stem.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return [];
  const lead = Math.floor(code / 588);
  const vowel = Math.floor((code % 588) / 28);
  const tail = code % 28;
  if (tail !== 0 && tail !== 20) return [];
  const make = (v: number) => stem.slice(0, -1) + String.fromCharCode(0xac00 + lead * 588 + v * 28);
  const out = [make(vowel)];
  // ㅐ(해) → ㅏ(하), ㅘ(봐) → ㅗ(보), ㅝ(줘) → ㅜ(주), ㅕ(져) → ㅣ(지)
  const loose: Record<number, number> = { 1: 0, 9: 8, 14: 13, 6: 20 };
  if (loose[vowel] !== undefined) out.push(make(loose[vowel]!));
  return out;
}

/** 영어 기능어의 꼴 → 사전에 있는 꼴(규칙도 불규칙 동사 표도 아닌 것). */
const EN_FORMS: Record<string, string> = {
  am: "be", are: "be", is: "be", was: "be", were: "be", been: "be", has: "have", had: "have", does: "do", did: "do", done: "do",
  me: "i", him: "he", them: "they", us: "we", an: "a", these: "this", those: "that", ok: "okay",
  "can't": "can", "won't": "will", "shan't": "shall", "i'm": "i",
};

/** 영국식·악센트 철자 → 사전에 있는 철자. */
const EN_SPELLING: Record<string, string> = {
  behaviour: "behavior", theatre: "theater", analyse: "analyze", practise: "practice", sceptical: "skeptical", waggon: "wagon",
  amongst: "among", whilst: "while", cheque: "check", café: "cafe", résumé: "resume", entrée: "entree",
  centre: "center", favourite: "favorite", flavour: "flavor", grey: "gray", labour: "labor", neighbouring: "neighboring", splendour: "splendor", endeavour: "endeavor",
  organisation: "organization", realisation: "realization", recognise: "recognize", minimise: "minimize", criticise: "criticize", formalise: "formalize", sanitise: "sanitize",
  defence: "defense", marvellous: "marvelous", speciality: "specialty", plough: "plow", chilli: "chili", snorkeller: "snorkeler", vs: "versus",
  colour: "color", coloured: "colored", mould: "mold", metre: "meter", kilometre: "kilometer", centimetre: "centimeter", litre: "liter", programme: "program", sulphur: "sulfur", sabre: "saber",
  faeces: "feces", favoured: "favored", recognisable: "recognizable",
};

/** 사전에 같은 꼴의 다른 낱말(found 설립하다·lighter 라이터)이 있어도 문장에서는 거의 이 낱말의 꼴인 것 → 먼저 찾을 낱말. */
const EN_FIRST: Record<string, string> = { found: "find", broke: "break", bore: "bear", spoke: "speak", thought: "think", lighter: "light" };

/** 표현 속 your·someone·something 자리에 오는 말. */
const WHOSE = /^(?:my|your|his|her|our|their|one's|.+'s)$/;
const WHOM = /^(?:me|you|him|her|us|them|it|someone|somebody|everyone|people|something)$/;

/** 한 꼴 → 원래 꼴 후보(먼저 것이 우선). */
export function baseCandidates(language: string, token: string, irregular?: ReadonlyMap<string, string>): string[] {
  const low = token.toLocaleLowerCase();
  const out = language === "en" && EN_FIRST[low] ? [EN_FIRST[low]!, low] : [low];
  const add = (one: string) => {
    if (one && !out.includes(one)) out.push(one);
  };
  const base = irregular?.get(low);
  if (base) add(base);
  if (language === "en") {
    const plain = low.replaceAll("’", "'");
    const word = plain.replace(/'(?:s|re|ve|ll|d|m)$/, "").replace(/n't$/, "");
    if (EN_FORMS[plain]) add(EN_FORMS[plain]!);
    add(word);
    if (EN_FORMS[word]) add(EN_FORMS[word]!);
    if (word.endsWith("ies")) add(`${word.slice(0, -3)}y`);
    if (word.endsWith("es")) add(word.slice(0, -2));
    if (word.endsWith("s") && !word.endsWith("ss")) add(word.slice(0, -1));
    if (word.endsWith("ied")) add(`${word.slice(0, -3)}y`);
    if (word.endsWith("ying")) add(`${word.slice(0, -4)}ie`);
    if (/ck(?:ed|ing)$/.test(word)) add(word.replace(/k(?:ed|ing)$/, ""));
    if (word.endsWith("ed")) {
      add(word.slice(0, -2));
      add(word.slice(0, -1));
      if (/(.)\1ed$/.test(word)) add(word.slice(0, -3));
    }
    if (word.endsWith("ing")) {
      add(word.slice(0, -3));
      add(`${word.slice(0, -3)}e`);
      if (/(.)\1ing$/.test(word)) add(word.slice(0, -4));
    }
    for (const end of ["er", "est"]) if (word.endsWith(end)) {
      add(word.slice(0, -end.length));
      add(word.slice(0, -end.length + 1));
      if (word.endsWith(`i${end}`)) {
        add(`${word.slice(0, -end.length - 1)}y`);
        add(`${word.slice(0, -end.length - 1)}ey`);
      }
      if (new RegExp(`([^aeiou])\\1${end}$`).test(word)) add(word.slice(0, -end.length - 1));
    }
    for (const one of [...out]) if (EN_SPELLING[one]) add(EN_SPELLING[one]!);
  } else if (language === "es" || language === "pt" || language === "fr" || language === "it") {
    const word = low.replace(ELISION, "");
    add(word);
    if (word.endsWith("es")) add(word.slice(0, -2));
    if (word.endsWith("s") || word.endsWith("x")) add(word.slice(0, -1));
    if (language === "it" && /[ie]$/.test(word)) {
      add(`${word.slice(0, -1)}o`);
      add(`${word.slice(0, -1)}a`);
      add(`${word.slice(0, -1)}e`);
    }
  } else if (language === "ko") {
    for (const particle of KO_PARTICLES) if (low.length > particle.length && low.endsWith(particle)) add(low.slice(0, -particle.length));
    // 어간 + 다(먹었어요 → 먹다, 가고 → 가다): 앞에서부터 줄인 줄기마다, 줄어든 꼴(만났 → 만나, 했 → 하, 봤 → 보)도.
    for (let cut = low.length - 1; cut >= 1; cut -= 1) {
      const stem = low.slice(0, cut);
      add(`${stem}다`);
      for (const loose of koUncontract(stem)) add(`${loose}다`);
    }
  } else if (language === "ja") {
    add(`${low}る`);
    const last = low.slice(-1);
    if (JA_I_TO_U[last]) add(`${low.slice(0, -1)}${JA_I_TO_U[last]}`);
  } else if (language === "ar") {
    for (const prefix of ["وال", "بال", "فال", "كال", "لل", "ال", "و", "ف", "ب"]) if (low.length > prefix.length + 1 && low.startsWith(prefix)) add(low.slice(prefix.length));
  } else if (language === "id") {
    for (const end of ["nya", "lah", "kah", "pun"]) if (low.length > end.length + 2 && low.endsWith(end)) add(low.slice(0, -end.length));
  }
  return out;
}

/** 문장 → 표제어(나온 차례, 겹치면 한 번). 표현이 먼저(여러 낱말 묶음), 단어는 두세 낱말 묶음부터 맞춘다. */
export function dictNotes(language: string, text: string, bank: readonly BankWord[], irregular?: Record<string, string>, max = MAX_NOTES): DictNote[] {
  const clean = text.trim();
  if (!clean || !bank.length) return [];
  const index = indexBank(bank, irregular);
  const out: DictNote[] = [];
  const seen = new Set<string>();
  const push = (note: DictNote) => {
    if (seen.has(note.key) || out.length >= max) return;
    seen.add(note.key);
    out.push(note);
  };
  for (const key of expressionKeysIn(language, clean, max)) {
    // 사전에 표현 카드가 있으면 그 카드로 — 같은 표현을 두 곳에 두지 않는다.
    const card = index.byWord.get(key.slice(2).toLocaleLowerCase());
    push(card?.pos === "phrase" ? { key: `w|${card.w}`, label: card.w, rank: card.rank } : { key, label: key.slice(2), rank: -1 });
  }
  const spaceless = isSpaceless(clean);
  const tokens = segmentWords(clean, language)
    .map((one) => one.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, ""))
    .filter((one) => one && !/^\p{N}+$/u.test(one));
  const lookup = (form: string) => {
    for (const candidate of baseCandidates(language, form, index.irregular)) {
      const hit = index.byWord.get(candidate);
      if (hit) return hit;
    }
    return null;
  };
  /** 이 자리에서 시작하는 여러 낱말 표현(긴 것 먼저). 첫 낱말은 꼴이 바뀔 수 있다(ran out of). */
  const phraseAt = (i: number) => {
    if (!index.phrases.size) return null;
    // 줄인 말(let's·it'd)은 적힌 그대로일 때만(can't wait) — "Let's go"를 let go로 읽지 않게.
    const head = tokens[i]!.toLocaleLowerCase().replaceAll("’", "'");
    for (const first of head.includes("'") ? [head] : baseCandidates(language, head, index.irregular)) {
      for (const one of index.phrases.get(first) ?? []) {
        const fits = one.parts.every((part, at) => {
          if (at === 0) return true;
          const token = tokens[i + at]?.toLocaleLowerCase().replaceAll("’", "'");
          if (!token) return false;
          if (part === "your" || part === "someone's") return WHOSE.test(token);
          if (part === "yourself") return /^(?:my|your|him|her|our|them)sel(?:f|ves)$/.test(token);
          if (part === "someone" || part === "something") return WHOM.test(token);
          return part === token;
        });
        if (fits) return one;
      }
    }
    return null;
  };
  for (let i = 0; i < tokens.length && out.length < max; ) {
    let step = 1;
    const phrase = phraseAt(i);
    if (phrase) {
      if (!seen.has(`e|${phrase.hit.w}`)) push({ key: `w|${phrase.hit.w}`, label: phrase.hit.w, rank: phrase.hit.rank });
      i += phrase.parts.length;
      continue;
    }
    for (let n = Math.min(3, tokens.length - i); n >= 1; n -= 1) {
      const phrase = tokens.slice(i, i + n).join(spaceless ? "" : " ");
      const hit = n > 1 ? index.byWord.get(phrase.toLocaleLowerCase()) ?? null : lookup(phrase);
      if (!hit) continue;
      step = n;
      if (hit.rank >= COMMON_RANK && posGroup(hit.pos) !== "function") push({ key: `w|${hit.w}`, label: hit.w, rank: hit.rank });
      break;
    }
    i += step;
  }
  return out;
}
