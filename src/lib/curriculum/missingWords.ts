/**
 * 영어 글에서 단어 사전에 없는 낱말 찾기 — 저장소에 넣는 글(scripts/vocab-bank/missing.mjs)과 서버가 매일 올리는 글(server/wordGrow.ts)이 같이 쓴다.
 * 이미 있는 낱말의 꼴(규칙·불규칙)과 이어 쓴 말의 아는 조각은 없는 것으로 치지 않는다.
 */
import { baseCandidates } from "./dictNotes.ts";

/** 이 꼴이 아는 낱말(have, 소문자)로 이어지는가. */
export function knownForm(form: string, have: ReadonlySet<string>, irregular: ReadonlyMap<string, string>): boolean {
  return baseCandidates("en", form.toLowerCase().replaceAll("’", "'"), irregular).some((one) => have.has(one));
}

/** 한 줄에서 모르는 꼴들(적힌 그대로)과 그 자리. */
export function missingForms(line: string, known: (form: string) => boolean): { form: string; at: number }[] {
  const out: { form: string; at: number }[] = [];
  for (const match of line.matchAll(/\p{L}+(?:['’-]\p{L}+)*/gu)) {
    if (known(match[0])) continue;
    let at = match.index;
    for (const piece of match[0].split("-")) {
      const plain = piece.replace(/['’](s|re|ve|ll|d|m|t)$/i, "");
      if (plain.length >= 2 && !known(plain) && !known(piece)) out.push({ form: plain, at });
      at += piece.length + 1;
    }
  }
  return out;
}

/** 이름으로 보이는 자리: 문장 가운데의 대문자. 문장 첫 낱말의 대문자는 이름인지 알 수 없어 아니라고 본다. */
export function namedHere(line: string, form: string, at: number): boolean {
  if (!/^\p{Lu}/u.test(form)) return false;
  const before = line.slice(0, at).trimEnd();
  return before !== "" && !/[.!?:]["”’')]*$|^["“‘'(]+$|[“"]$/u.test(before);
}
