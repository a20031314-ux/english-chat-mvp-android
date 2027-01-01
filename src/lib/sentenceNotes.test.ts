import assert from "node:assert/strict";
import test from "node:test";
import {
  findNote,
  parseNoteStore,
  pruneNoteStore,
  sentenceNoteKey,
  withTranslation,
  type SentenceNoteStore,
} from "./sentenceNotes.ts";

const ID = {
  sentence: "Did you end up going somewhere else, or just waiting it out?",
  language: "en",
  uiLanguage: "ko",
};

test("a translation is kept and read back for the same sentence", () => {
  const store = withTranslation({}, ID, "다른 데 갔어, 아니면 그냥 기다렸어?", 10);
  const note = findNote(store, { ...ID, sentence: `  ${ID.sentence}  ` });
  assert.equal(note?.translation, "다른 데 갔어, 아니면 그냥 기다렸어?");
  assert.equal(note?.updatedAt, 10);
});

test("the answer language is part of the key", () => {
  const store = withTranslation({}, ID, "한국어", 1);
  assert.equal(findNote(store, { ...ID, uiLanguage: "ja" }), null);
});

test("pruning keeps the most recently touched notes", () => {
  let store: SentenceNoteStore = {};
  for (let i = 0; i < 5; i += 1) {
    store = withTranslation(store, { ...ID, sentence: `s${i}` }, "t", i);
  }
  const kept = pruneNoteStore(store, 2);
  assert.deepEqual(
    Object.values(kept).map((note) => note.sentence).sort(),
    ["s3", "s4"],
  );
});

const asked = (sentence: string) => ({
  [sentenceNoteKey(sentence, "en", "ko")]: { sentence, language: "en", uiLanguage: "ko", units: ["end up"], threads: [{ id: "t1", selected: "end up", turns: [{ question: "q", answer: "a", at: 1 }] }], updatedAt: 1 },
});

test("questions asked before are kept when a translation is added", () => {
  const store = withTranslation(parseNoteStore(JSON.stringify(asked(ID.sentence))), ID, "번역", 5);
  const note = findNote(parseNoteStore(JSON.stringify(store)), ID);
  assert.equal(note?.translation, "번역");
  assert.deepEqual(note?.units, ["end up"]);
  assert.equal(note?.threads[0]?.turns[0]?.answer, "a");
});

test("pruning never drops a note that holds a question", () => {
  let store: SentenceNoteStore = asked("old one");
  for (let i = 0; i < 5; i += 1) store = withTranslation(store, { ...ID, sentence: `s${i}` }, "t", 10 + i);
  assert.deepEqual(Object.values(pruneNoteStore(store, 2)).map((note) => note.sentence), ["old one", "s4"]);
});

test("malformed rows are dropped", () => {
  const raw = JSON.stringify({ ...asked(ID.sentence), junk: { sentence: "", language: "en" }, [sentenceNoteKey("x", "en", "ko")]: { sentence: "y", language: "en", uiLanguage: "ko", threads: [] } });
  assert.deepEqual(Object.keys(parseNoteStore(raw)), Object.keys(asked(ID.sentence)));
  assert.deepEqual(parseNoteStore("{not json"), {});
  assert.deepEqual(parseNoteStore("[]"), {});
});
