import type { ItemExam } from "./items.ts";
import type { ExamText } from "./kit.ts";

/**
 * 목표 범위 — 그 점수를 목표로 확실히 익힐 항목(시험이 묻는 것 하나하나). 문제는 `point`로 항목을 가리키고, 항목마다 서로 다른 문제가 셋 이상이어야 한다.
 * 문법은 공식 공개 기출 10회(2022~2026)의 Part 5·6에서 나온 횟수를 세어 맞췄다.
 * 범위를 고치는 곳은 여기 하나: 항목을 더하거나 빼면 화면의 전체 수와 내는 문제가 같이 바뀐다.
 */
export type Point = { id: string; name: ExamText };
export type PointGroup = { id: string; name: ExamText; points: readonly Point[] };
export type Goal = { score: number; groups: readonly PointGroup[] };

const point = (id: string, ko: string, en: string): Point => ({ id, name: { ko, en } });

export const GOALS: Partial<Record<ItemExam, Goal>> = {
  toeic: {
    score: 700,
    groups: [
      {
        id: "grammar",
        name: { ko: "문법", en: "Grammar" },
        points: [
          point("noun", "명사 자리", "Nouns"),
          point("adjective", "형용사 자리", "Adjectives before nouns"),
          point("complement", "형용사 보어", "Adjectives after verbs"),
          point("adverb", "부사 자리", "Adverbs with verbs"),
          point("adverb-modify", "형용사·분사 앞 부사", "Adverbs before adjectives"),
          point("agreement", "동사 자리와 수일치", "Verbs that match the subject"),
          point("passive", "수동태", "Passive voice"),
          point("time-clue", "때를 알리는 말과 시제", "Time words and tense"),
          point("perfect", "현재완료", "Present perfect"),
          point("past-perfect", "과거완료", "Past perfect"),
          point("prep-gerund", "전치사 뒤 동명사", "Prepositions followed by -ing"),
          point("infinitive", "to부정사 목적어", "Verbs followed by to"),
          point("prep-time", "시간 전치사", "Prepositions of time"),
          point("prep-place", "장소 전치사", "Prepositions of place"),
          point("prep-despite", "양보·제외 전치사", "despite, except, according to"),
          point("prep-about", "주제·추가·예시 전치사", "regarding, in addition to, such as"),
          point("prep-set", "짝으로 쓰는 전치사", "Fixed prepositions"),
          point("conj-time", "시간 접속사", "Conjunctions of time"),
          point("conj-if", "조건 접속사", "Conjunctions of condition"),
          point("conj-although", "양보 접속사", "although, even though"),
          point("clause-noun", "명사절 접속사", "whether, who, which"),
          point("link-adverb", "접속부사", "Linking adverbs"),
          point("pair", "대등하게 잇는 말", "and, but, as well as"),
          point("pronoun", "대명사의 격", "Pronoun forms"),
          point("reflexive", "재귀대명사", "Reflexive pronouns"),
          point("quantity", "수량을 나타내는 말", "Quantity words"),
          point("superlative", "최상급", "Superlatives"),
        ],
      },
      {
        id: "photo",
        name: { ko: "사진 묘사", en: "Photographs" },
        points: [
          point("photo-hand", "손으로 하는 동작", "Actions with the hands"),
          point("photo-move", "이동과 운반", "Moving and carrying"),
          point("photo-pose", "자세와 시선", "Posture and gaze"),
          point("photo-group", "여러 사람", "Groups of people"),
          point("photo-thing", "사물의 상태와 위치", "State and place of things"),
          point("photo-being", "being + 과거분사 함정", "The \"being done\" trap"),
        ],
      },
      {
        id: "response",
        name: { ko: "질의응답", en: "Question–Response" },
        points: [
          point("ask-where", "Where", "Where"),
          point("ask-who", "Who", "Who"),
          point("ask-when", "When", "When"),
          point("ask-why", "Why", "Why"),
          point("ask-what", "What", "What"),
          point("ask-which", "Which · Whose", "Which · Whose"),
          point("ask-how", "How: 방법과 의견", "How: way and opinion"),
          point("ask-howmuch", "How: 정도와 수량", "How: amount"),
          point("ask-yesno", "일반 의문문", "Yes/No questions"),
          point("ask-choice", "선택 의문문", "Choice questions"),
          point("ask-tag", "부가·부정 의문문", "Tag and negative questions"),
          point("ask-request", "부탁", "Requests"),
          point("ask-offer", "제안", "Suggestions"),
          point("ask-statement", "평서문", "Statements"),
          point("trap-sound", "소리가 비슷한 말 함정", "Trap: similar sounds"),
          point("trap-sense", "뜻이 여럿인 말 함정", "Trap: other meanings"),
          point("trap-link", "떠오르는 말 함정", "Trap: related words"),
          point("trap-yes", "의문사에 Yes·No 함정", "Trap: Yes/No to a wh- question"),
          point("trap-ask", "되묻는 답", "Answers that ask back"),
        ],
      },
      {
        id: "talk",
        name: { ko: "대화·담화", en: "Conversations and talks" },
        points: [
          point("hear-topic", "주제와 목적", "Topic and purpose"),
          point("hear-place", "장소와 직업", "Place and job"),
          point("hear-detail", "세부 내용", "Details"),
          point("hear-reason", "이유", "Reasons"),
          point("hear-trouble", "문제점", "Problems"),
          point("hear-offer", "부탁과 제안", "Requests and offers"),
          point("hear-next", "다음에 할 일", "What happens next"),
          point("hear-graphic", "시각자료", "Graphics"),
        ],
      },
      {
        id: "read",
        name: { ko: "독해", en: "Reading comprehension" },
        points: [
          point("read-topic", "주제와 목적", "Topic and purpose"),
          point("read-detail", "세부 내용", "Details"),
          point("read-fact", "사실 확인", "Checking facts"),
        ],
      },
    ],
  },
};

export const pointsOf = (exam: ItemExam): readonly Point[] => GOALS[exam]?.groups.flatMap((group) => group.points) ?? [];
