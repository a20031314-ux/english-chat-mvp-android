/**
 * 질문 하나가 물은 것들 — 문장에서 바로 나눈다(순수 모듈). 답이 무엇을 빠뜨렸는지는 이 목록으로 본다:
 * 질문마다 따로 적어 두면 은행(bank.ts)을 고칠 때 어긋나므로, 질문이 곧 목록이다.
 */

const WH = "what|who|whom|whose|where|when|why|which|how";
/** "…, and what happened" · "… or how"처럼 물음이 새로 시작하는 자리. */
const NEW_ASK = new RegExp(`\\s*(?:,\\s*(?:and\\s+|or\\s+)?|\\s+and\\s+)(?=(?:${WH})\\b)|,\\s*and\\s+(?=(?:do|does|did|is|are|was|were|has|have|would|will|can)\\s)`, "i");
/** "…, and tell me …"처럼 시키는 말이 새로 시작하는 자리. */
const NEW_ORDER = /\s*(?:,\s*(?:and\s+|then\s+)?|\s+and\s+)(?=(?:tell me|give me|explain|describe|compare|suggest|ask|say)\b)/i;
const ORDER = /^(?:please\s+)?(?:tell|describe|explain|give|compare|walk|choose|pick|start|talk|show|call|ask|say|suggest|support)\b/i;
/** 무엇을 말할지 고르거나 떠올리라는 말, 자세히 말하라는 말 — 답했는지 볼 것이 아니다. */
const NOT_A_PART = /^(?:think (?:of|about)|imagine|choose|pick|start from|give me (?:plenty|lots|as many|your)|call )/i;
/** 질문 앞에 붙는 말(mock.ts·drill.ts가 붙임). */
const OPENING = /^(?:let's |here is a situation|i'm sorry, but|that's the end)/i;

/** 물은 것 하나씩, 질문에 나온 순서대로(영어, 넷까지). */
export function askedParts(question: string): string[] {
  const parts: string[] = [];
  for (const sentence of question.split(/(?<=[.?!])\s+/)) {
    if (OPENING.test(sentence) || !(sentence.endsWith("?") || ORDER.test(sentence))) continue;
    for (const order of sentence.replace(/[.?!]+$/, "").split(NEW_ORDER)) {
      for (const part of order.split(NEW_ASK)) {
        const clean = part.replace(/^please\s+/i, "").trim();
        if (clean && !NOT_A_PART.test(clean)) parts.push(clean);
      }
    }
  }
  // 시키는 말만 있던 질문("Think of … and imagine …")은 마지막 문장 그대로.
  if (!parts.length) return [question.split(/(?<=[.?!])\s+/).at(-1)!.replace(/[.?!]+$/, "")];
  return parts.slice(0, 4);
}
