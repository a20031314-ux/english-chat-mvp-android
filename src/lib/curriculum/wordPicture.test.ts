import { test } from "node:test";
import assert from "node:assert/strict";
import { PICTURE_MARK, nextPictureQuiz, noteAsked, pictureQuiz, registerQuizSources, type QuizSource } from "./quiz.ts";
import { pictureFile } from "./wordPicture.ts";

const card = (key: string, text: string, piece: string, wordGloss: string): { key: string; sources: QuizSource[] } => ({
  key,
  sources: [{ text, gloss: { en: "", raw: `${text} (뜻)` }, from: key, stage: 1, piece, who: "me", wordGloss, pos: "noun" }],
});

test("그림 파일: 같은 개념은 언어가 달라도 하나, 표에 없는 표제어·파일 없는 개념은 없음", () => {
  assert.equal(pictureFile("en", "apple"), "apple.jpg");
  // 띄어쓰기 없는 글자.
  assert.equal(pictureFile("ja", "りんご"), "apple.jpg");
  // 영어가 아닌 라틴 글자.
  assert.equal(pictureFile("fr", "pomme"), "apple.jpg");
  assert.equal(pictureFile("pt", "maçã"), "apple.jpg");
  // 같은 뜻이어도 이 표에 안 묶인 표제어.
  assert.equal(pictureFile("es", "manzana"), null);
  assert.equal(pictureFile("zh", "苹果"), null);
  // 개념은 있어도 그림 파일이 없음.
  assert.equal(pictureFile("en", "marijuana"), null);
});

test("그림 문제: 물음·문장 없이 그림과 뜻 넷, 한 번 내면 다음은 없음", () => {
  registerQuizSources("en", [
    card("w|apple", "I eat an apple.", "apple", "사과"),
    card("w|shoe", "This is a shoe.", "shoe", "신발"),
    card("w|chair", "This is a chair.", "chair", "의자"),
    card("w|desk", "This is a desk.", "desk", "책상"),
  ]);
  const made = pictureQuiz("en", "w|apple", "s");
  assert.equal(made?.kind, "meaning");
  if (made?.kind !== "meaning") return;
  assert.equal(made.text, "");
  assert.equal(made.picture, "/word-pictures/apple.jpg");
  assert.equal(made.mark, "apple");
  assert.equal(made.card, undefined);
  assert.equal(made.options.length, 4);
  assert.equal(made.options[made.answer]!.raw, "apple");
  assert.ok(made.options.every((option) => option.raw && !/\p{Script=Hangul}/u.test(option.raw)));
  noteAsked("en", "w|apple", PICTURE_MARK);
  assert.equal(pictureQuiz("en", "w|apple", "s"), null);
  assert.equal(pictureQuiz("en", "w|notaword", "s"), null);
});

test("그림은 단어 문제와 따로: 아직 안 낸 개념부터 하나, 낸 것은 빼기", () => {
  registerQuizSources("en", [
    card("w|apple", "I eat an apple.", "apple", "사과"),
    card("w|shoe", "This is a shoe.", "shoe", "신발"),
    card("w|chair", "This is a chair.", "chair", "의자"),
    card("w|desk", "This is a desk.", "desk", "책상"),
    card("w|table", "This is a table.", "table", "탁자"),
    card("w|cup", "This is a cup.", "cup", "컵"),
    card("w|book", "This is a book.", "book", "책"),
    card("w|door", "This is a door.", "door", "문"),
  ]);
  const first = nextPictureQuiz("en", "bundle");
  assert.equal(first?.question.kind, "meaning");
  if (first?.question.kind !== "meaning") return;
  assert.equal(first.question.text, "");
  assert.match(first.question.picture ?? "", /^\/word-pictures\/.+\.jpg$/);
  noteAsked("en", first.key, PICTURE_MARK);
  assert.notEqual(nextPictureQuiz("en", "bundle-2", new Set([first.key]))?.key, first.key);
});
