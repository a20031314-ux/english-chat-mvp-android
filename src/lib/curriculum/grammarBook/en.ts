import type { ScriptGloss } from "../stageScripts.ts";
import { ladderFor } from "../stages/index.ts";
import type { GrammarLesson } from "../fixedLessons/grammar.ts";

/**
 * 영어 문법 책 — 사전의 문법 칸이 보이는 문법 전부. 시험 범위의 문법 · 문장 구조까지 한 곳에 모으고, 같은 문법은 한 장만 둔다.
 * 단계 문법 40개(stages/en.ts)는 열쇠(g|단계:번호)와 이름을 그대로 쓰고, 그 밖은 g|<이름>. 단계 목록에는 더하지 않는다(자리 번호가 열쇠라 퀴즈와 기록이 어긋난다).
 * 설명은 한국어 앱이면 넣어 둔 en.ko.json, 다른 앱 언어는 처음 열 때 서버가 한 번 만든 것(server/grammarLesson.ts).
 */
export const GRAMMAR_GROUPS = ["form", "noun", "tense", "modal", "verb", "verbal", "prep", "conj", "clause", "compare", "ask", "stress"] as const;
export type GrammarGroup = (typeof GRAMMAR_GROUPS)[number];
/** stage = 단계(1~5) — 단계 문법은 열쇠의 숫자가 단계라 적지 않는다. find = 학교·시험에서 부르는 이름처럼 제목에 없는 찾는 말. */
type Row = { key: string; group: GrammarGroup; stage?: number; name?: ScriptGloss; example?: string; find?: string };
export type GrammarCard = { key: string; group: GrammarGroup; stage: number; name: ScriptGloss; example: string; find: string };

const ROWS: readonly Row[] = [
  { key: "g|3:8", group: "form" },
  { key: "g|noun-slot", group: "form", stage: 3, name: { ko: "명사 자리", en: "Where nouns go" }, example: "The manager gave her approval this morning.", find: "명사 품사" },
  { key: "g|compound-noun", group: "form", stage: 4, name: { ko: "복합명사", en: "Compound nouns" }, example: "Please bring your job application to the front desk.", find: "복합명사" },
  { key: "g|adjective-slot", group: "form", stage: 2, name: { ko: "형용사 자리", en: "Adjectives before nouns" }, example: "We offer affordable prices.", find: "형용사 품사" },
  { key: "g|complement", group: "form", stage: 2, name: { ko: "주어를 설명하는 형용사", en: "Adjectives after be, become, seem" }, example: "All employees are eligible for the discount.", find: "보어 주격 보어 2형식 연결동사" },
  { key: "g|adverb-slot", group: "form", stage: 3, name: { ko: "부사 자리", en: "Adverbs with verbs" }, example: "Sales have steadily increased this year.", find: "부사 품사" },
  { key: "g|adverb-modify", group: "form", stage: 3, name: { ko: "형용사 앞의 부사", en: "Adverbs before adjectives" }, example: "We are looking for highly qualified applicants.", find: "부사" },
  { key: "g|number-adverb", group: "form", stage: 4, name: { ko: "숫자 앞의 부사", en: "Adverbs before numbers" }, example: "The tour lasts approximately two hours.", find: "부사 approximately nearly" },
  { key: "g|2:7", group: "form" },
  { key: "g|4:7", group: "form" },
  { key: "g|1:2", group: "noun" },
  { key: "g|1:3", group: "noun", find: "단수 복수 가산 불가산" },
  { key: "g|2:4", group: "noun", find: "가산 불가산 few little" },
  { key: "g|quantity", group: "noun", stage: 3, name: { ko: "수량을 나타내는 말", en: "Quantity words: each, every, all, most" }, example: "Each room has its own bathroom.", find: "수량 형용사 한정사 부정대명사 each every all most several" },
  { key: "g|2:5", group: "noun", find: "인칭대명사 소유대명사 격 mine yours" },
  { key: "g|reflexive", group: "noun", stage: 3, name: { ko: "재귀대명사", en: "Reflexive pronouns" }, example: "Please help yourself to some coffee.", find: "재귀대명사 강조 myself himself themselves" },
  { key: "g|those", group: "noun", stage: 5, name: { ko: "that, those로 대신하기", en: "that and those standing for a noun" }, example: "Those who register early will receive a discount.", find: "지시대명사 those who" },
  { key: "g|another-other", group: "noun", stage: 3, name: { ko: "another와 other", en: "another, other, the other" }, example: "Could I have another glass of water?", find: "부정대명사 another other others" },
  { key: "g|1:0", group: "tense" },
  { key: "g|1:1", group: "tense" },
  { key: "g|agreement", group: "tense", stage: 3, name: { ko: "주어와 동사 맞추기", en: "Subject and verb agreement" }, example: "The list of approved vendors is on the website.", find: "수일치 주어 동사 단수 복수" },
  { key: "g|2:0", group: "tense" },
  { key: "g|2:1", group: "tense", find: "현재진행" },
  { key: "g|3:1", group: "tense" },
  { key: "g|2:2", group: "tense" },
  { key: "g|3:0", group: "tense" },
  { key: "g|4:2", group: "tense" },
  { key: "g|future-perfect", group: "tense", stage: 5, name: { ko: "미래완료", en: "Future perfect" }, example: "We will have finished the repairs by Friday.", find: "미래완료 시제 will have" },
  { key: "g|time-clue", group: "tense", stage: 2, name: { ko: "때를 알리는 말과 시제", en: "Time words and tense" }, example: "The company opened two stores last year.", find: "시제 since ago recently" },
  { key: "g|4:5", group: "tense" },
  { key: "g|modal-base", group: "modal", stage: 1, name: { ko: "조동사 뒤의 동사", en: "The verb after can, will, should" }, example: "Visitors must sign in at the front desk.", find: "조동사 동사원형" },
  { key: "g|1:6", group: "modal" },
  { key: "g|3:3", group: "modal", find: "의무" },
  { key: "g|4:3", group: "modal" },
  { key: "g|3:2", group: "modal", find: "조건 if" },
  { key: "g|4:0", group: "modal", find: "if" },
  { key: "g|4:1", group: "modal", find: "if" },
  { key: "g|5:0", group: "modal" },
  { key: "g|4:4", group: "modal", find: "후회" },
  { key: "g|conditional-inversion", group: "modal", stage: 5, name: { ko: "if를 뺀 가정법", en: "Conditionals without if" }, example: "Should you have any questions, please contact us.", find: "가정법 도치 should you had I" },
  { key: "g|subjunctive-that", group: "modal", stage: 5, name: { ko: "요구와 제안 뒤의 동사", en: "The verb after recommend that, require that" }, example: "We recommend that you book early.", find: "당위 that절 동사원형 recommend suggest require" },
  { key: "g|3:6", group: "verb" },
  { key: "g|give-two-objects", group: "verb", stage: 2, name: { ko: "사람과 물건을 함께 쓰는 동사", en: "give someone something" }, example: "Could you send me the file?", find: "4형식 수여동사 간접목적어 give send" },
  { key: "g|object-complement", group: "verb", stage: 3, name: { ko: "목적어 뒤의 형용사", en: "make it easy, keep it open" }, example: "The new system makes the process simple.", find: "5형식 목적격 보어 make keep find" },
  { key: "g|causative", group: "verb", stage: 4, name: { ko: "let, make, have, help", en: "let, make, have, help someone do" }, example: "Let me know if you need anything.", find: "사역동사 5형식 let make have help" },
  { key: "g|3:9", group: "verb", find: "phrasal" },
  { key: "g|3:4", group: "verbal", find: "준동사 to infinitive -ing" },
  { key: "g|purpose-infinitive", group: "verbal", stage: 2, name: { ko: "목적을 나타내는 to", en: "to and in order to for purpose" }, example: "To receive a refund, please bring your receipt.", find: "to부정사 부사적 용법 in order to" },
  { key: "g|too-enough", group: "verbal", stage: 3, name: { ko: "too ~ to와 enough to", en: "too ~ to and ~ enough to" }, example: "The box was too heavy to carry.", find: "to부정사 too enough" },
  { key: "g|prep-gerund", group: "verbal", stage: 3, name: { ko: "전치사 뒤의 -ing", en: "-ing after prepositions" }, example: "We cut costs by reducing waste.", find: "동명사 전치사 looking forward to" },
  { key: "g|gerund-subject", group: "verbal", stage: 3, name: { ko: "주어로 쓰는 -ing", en: "-ing as the subject" }, example: "Booking in advance will save you money.", find: "동명사 주어" },
  { key: "g|participle-noun", group: "verbal", stage: 4, name: { ko: "명사를 꾸미는 분사", en: "Participles that describe nouns" }, example: "Anyone interested in the position should apply online.", find: "분사 현재분사 과거분사" },
  { key: "g|emotion-participle", group: "verbal", stage: 3, name: { ko: "감정을 나타내는 -ing와 -ed", en: "interesting and interested" }, example: "We were surprised by the surprising result.", find: "분사 감정동사 interesting interested boring bored" },
  { key: "g|5:2", group: "verbal", find: "분사" },
  { key: "g|1:5", group: "prep", find: "전치사" },
  { key: "g|prep-time", group: "prep", stage: 2, name: { ko: "시간 전치사 by, until, during", en: "Prepositions of time: by, until, during, within" }, example: "Please submit the form by Friday.", find: "시간 전치사 by until during within for" },
  { key: "g|prep-place", group: "prep", stage: 2, name: { ko: "장소와 방향 전치사", en: "Prepositions of place and direction" }, example: "There is a pharmacy across the street.", find: "장소 전치사 between among across along through" },
  { key: "g|prep-about", group: "prep", stage: 4, name: { ko: "주제와 추가 전치사", en: "about, regarding, in addition to, such as" }, example: "I have a question regarding my bill.", find: "전치사 regarding in addition to such as" },
  { key: "g|prep-reason", group: "prep", stage: 3, name: { ko: "이유를 나타내는 전치사", en: "because of, due to, thanks to" }, example: "Due to heavy traffic, we arrived late.", find: "전치사 because of due to thanks to" },
  { key: "g|prep-despite", group: "prep", stage: 4, name: { ko: "양보와 제외 전치사", en: "despite, except, without, instead of" }, example: "Despite the high price, it sold well.", find: "전치사 despite in spite of except without instead of" },
  { key: "g|prep-set", group: "prep", stage: 4, name: { ko: "짝으로 외우는 전치사", en: "Fixed prepositions: responsible for, depend on" }, example: "The price depends on the size.", find: "전치사 짝 responsible for depend on" },
  { key: "g|2:6", group: "conj", find: "접속사" },
  { key: "g|pair", group: "conj", stage: 4, name: { ko: "짝을 이루는 접속사", en: "both and, either or, not only but also" }, example: "The price includes both breakfast and dinner.", find: "상관접속사 등위접속사 both either neither not only" },
  { key: "g|conj-time", group: "conj", stage: 2, name: { ko: "시간 접속사", en: "when, while, before, after, until, as soon as" }, example: "Please turn off the lights when you leave.", find: "접속사 부사절 when while before after until as soon as once" },
  { key: "g|conj-reason", group: "conj", stage: 4, name: { ko: "이유 접속사 since, as, now that", en: "since, as, now that for reasons" }, example: "Since the elevator is broken, please use the stairs.", find: "접속사 부사절 since as now that" },
  { key: "g|conj-if", group: "conj", stage: 4, name: { ko: "조건 접속사 unless, provided that", en: "unless, provided that, in case" }, example: "The offer ends today unless it is extended.", find: "접속사 조건 unless provided that as long as in case" },
  { key: "g|5:4", group: "conj", find: "접속사 although even though 양보" },
  { key: "g|conj-purpose", group: "conj", stage: 4, name: { ko: "목적 접속사 so that", en: "so that for purpose" }, example: "Please arrive early so that we can start on time.", find: "접속사 목적 so that" },
  { key: "g|link-adverb", group: "conj", stage: 4, name: { ko: "접속부사 however, therefore", en: "however, therefore, moreover" }, example: "The hotel is small. However, it is very comfortable.", find: "접속부사 연결어 however therefore moreover otherwise" },
  { key: "g|4:6", group: "conj", find: "by the way anyway" },
  { key: "g|3:5", group: "clause", find: "관계대명사 who which that" },
  { key: "g|relative-case", group: "clause", stage: 5, name: { ko: "whose와 whom", en: "whose and whom" }, example: "Customers whose orders are late will get a refund.", find: "관계대명사 소유격 목적격 whose whom" },
  { key: "g|relative-adverb", group: "clause", stage: 4, name: { ko: "관계사 where, when, why", en: "where, when, why in relative clauses" }, example: "That's the restaurant where I had my birthday dinner.", find: "관계부사 where when why" },
  { key: "g|that-clause", group: "clause", stage: 2, name: { ko: "that으로 잇는 말", en: "I think that, I'm sure that" }, example: "I think we should leave now.", find: "명사절 접속사 that" },
  { key: "g|clause-noun", group: "clause", stage: 4, name: { ko: "명사절 접속사 whether, what", en: "whether, what, which, whoever" }, example: "We haven't decided whether to accept the offer.", find: "명사절 접속사 복합관계사 whether what whoever whatever" },
  { key: "g|indirect-question", group: "clause", stage: 3, name: { ko: "문장 속의 질문", en: "Questions inside sentences" }, example: "Could you tell me where the restroom is?", find: "간접의문문 어순" },
  { key: "g|3:10", group: "clause", find: "say tell said told" },
  { key: "g|dummy-it", group: "clause", stage: 3, name: { ko: "it으로 시작하는 문장", en: "It is ~ to, It is ~ that" }, example: "It is important to check the date.", find: "가주어 진주어 it" },
  { key: "g|there-is", group: "clause", stage: 1, name: { ko: "there is와 there are", en: "There is and there are" }, example: "There is a pharmacy next to the bank.", find: "유도부사 there is there are" },
  { key: "g|2:3", group: "compare" },
  { key: "g|comparative-adverb", group: "compare", stage: 3, name: { ko: "비교급을 강조하는 말", en: "much, far, even before comparatives" }, example: "The new model is much lighter than the old one.", find: "비교급 강조 much far even" },
  { key: "g|as-as", group: "compare", stage: 3, name: { ko: "as ~ as", en: "as ~ as" }, example: "The train is as fast as the plane.", find: "원급 비교 배수 as as" },
  { key: "g|1:4", group: "ask", find: "의문문 부정문 일반동사 do does did" },
  { key: "g|wh-questions", group: "ask", stage: 1, name: { ko: "의문사로 묻기", en: "Questions with who, what, where" }, example: "How long does it take to get there?", find: "의문문 의문사 what who where when why how" },
  { key: "g|tag-question", group: "ask", stage: 3, name: { ko: "끝에 붙이는 질문", en: "Tag questions" }, example: "It's cold today, isn't it?", find: "부가의문문" },
  { key: "g|negative-question", group: "ask", stage: 3, name: { ko: "부정으로 묻기", en: "Negative questions" }, example: "Aren't you coming with us?", find: "부정의문문" },
  { key: "g|choice-question", group: "ask", stage: 2, name: { ko: "둘 중에 묻기", en: "Choice questions with or" }, example: "Would you like a window seat or an aisle seat?", find: "선택의문문 or which" },
  { key: "g|suggestions", group: "ask", stage: 2, name: { ko: "제안하는 말", en: "Suggestions: Let's, Why don't we" }, example: "Why don't we take a short break?", find: "제안 let's why don't how about shall we" },
  { key: "g|imperative", group: "ask", stage: 1, name: { ko: "명령문", en: "Commands and instructions" }, example: "Please complete the attached form.", find: "명령문 please" },
  { key: "g|3:7", group: "stress" },
  { key: "g|5:1", group: "stress", find: "never only 강조 구문" },
  { key: "g|5:3", group: "stress" },
  { key: "g|5:5", group: "stress" },
];

let made: readonly GrammarCard[] | null = null;

/** 영어 문법 카드 모두, 종류 차례대로. 영어 밖은 빈 목록. */
export function grammarBook(language: string): readonly GrammarCard[] {
  if (language !== "en") return [];
  return (made ??= ROWS.map(({ key, group, stage: set, name, example, find = "" }) => {
    const [stage, at] = key.slice(2).split(":").map(Number);
    const rung = name ? null : ladderFor("en")!.stages.find((one) => one.order === stage)!.grammar[at!]!;
    return { key, group, stage: set ?? stage!, name: name ?? rung!.name, example: example ?? rung!.example, find };
  }));
}

export const grammarCard = (language: string, key: string): GrammarCard | null => grammarBook(language).find((one) => one.key === key) ?? null;

/** 이름과 찾는 말로 찾기 — 이름이 그 말로 시작하는 것 먼저. */
export function searchGrammar(language: string, query: string): GrammarCard[] {
  const fold = (text: string) => text.normalize("NFC").toLocaleLowerCase();
  const q = fold(query.trim());
  if (!q) return [];
  const starts = (one: GrammarCard) => [one.name.ko ?? "", one.name.en].some((name) => fold(name).startsWith(q));
  // 영어 한두 글자(a·in·to)는 낱말 안쪽까지 맞추면 거의 다 걸려서, 낱말의 첫머리만 본다.
  const has = (one: GrammarCard) => {
    const text = fold(`${one.name.ko ?? ""} ${one.name.en} ${one.find}`);
    return /^[a-z' ]+$/.test(q) ? ` ${text}`.includes(` ${q}`) : text.includes(q);
  };
  const hits = grammarBook(language).filter(has);
  return [...hits.filter(starts), ...hits.filter((one) => !starts(one))];
}

/** 한 장의 설명(한국어 앱). 퀴즈와 대화는 없다 — 시험이 있는 언어는 설명만 연다. */
export type GrammarPage = Pick<GrammarLesson, "rule" | "forms" | "exceptions" | "usage" | "mistakes"> & { examples: { text: string; ko: string }[] };

export async function loadGrammarPage(language: string, ui: string, key: string): Promise<GrammarPage | null> {
  if (language !== "en" || ui !== "ko") return null;
  const book: Record<string, GrammarPage> = (await import("./en.ko.json")).default;
  return book[key] ?? null;
}

/** 시험 문법 항목(exam/points.ts의 id) → 그 문법 한 장. 이름이 같은 것은 g|<id>가 그대로 있다. */
const OF_POINT: Record<string, string> = {
  noun: "g|noun-slot", adjective: "g|adjective-slot", adverb: "g|adverb-slot", passive: "g|3:6", perfect: "g|3:0", "past-perfect": "g|4:2", infinitive: "g|3:4",
  "conj-although": "g|5:4", pronoun: "g|2:5", superlative: "g|2:3", "ask-yesno": "g|1:4", "ask-choice": "g|choice-question", "ask-tag": "g|tag-question", "ask-request": "g|1:6", "ask-offer": "g|suggestions",
  "ask-where": "g|wh-questions", "ask-who": "g|wh-questions", "ask-when": "g|wh-questions", "ask-why": "g|wh-questions", "ask-what": "g|wh-questions", "ask-which": "g|wh-questions", "ask-how": "g|wh-questions", "ask-howmuch": "g|wh-questions",
  "part-noun": "g|participle-noun", "noun-part": "g|participle-noun", "part-feel": "g|emotion-participle", "noun-noun": "g|compound-noun", "object-adjective": "g|object-complement", "progressive": "g|2:1", "to-purpose": "g|purpose-infinitive", "part-clause": "g|5:2", "prep-cause": "g|prep-reason", "conj-cause": "g|conj-reason", "another": "g|another-other", "compare-much": "g|comparative-adverb", "rel-who": "g|3:5", "rel-which": "g|3:5", "rel-where": "g|relative-adverb", "rel-whose": "g|relative-case", "gerund-object": "g|3:4", "if-past": "g|4:0", "if-past-perfect": "g|4:1", "if-drop": "g|conditional-inversion", "that-base": "g|subjunctive-that", "make-base": "g|causative", "used-to": "g|4:5", "not-first": "g|5:1", "so-such": "g|3:7", "comparative": "g|2:3", "possessive": "g|2:5",
  "photo-being": "g|3:6",
};
export const grammarOfPoint = (point: string): string | null => OF_POINT[point] ?? grammarCard("en", `g|${point}`)?.key ?? null;
