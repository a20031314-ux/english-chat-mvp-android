import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";
import { forgetExamRecords, syncRecords } from "../server/examRecordStore.ts";
import { dropSolved, itemsOf, noteSolved, readSolved } from "./items.ts";
import { compareRecords, RECORD_LIMITS, type RecordsRequest } from "./records.ts";
import { loadScripts, saveScripts, withScript } from "./opic/scripts.ts";
import { forAccount, KEEP, loadAttempts, removeAttempt, saveAttempt, withAudioOf, type Attempt } from "./opic/store.ts";
import type { MyScript } from "./opic/study.ts";
import { CLIPS, finishClip, openClip, readPlace } from "../scenes/scenes.ts";
import * as reading from "../reading/reading.ts";
import { keepVocabulary, loadVocabulary, saveVocabularyWords, saveWithLine } from "../vocabulary.ts";
import { loadTutors, removeTutor, saveTutor, tutorVoices } from "../tutors/myTutors.ts";
import { discardCall, keepCall, readCalls } from "../roleplay/callStore.ts";
import type { SavedConversation } from "../roleplay/saved.ts";
import { noteProgress, readProgress } from "./mastery.ts";
import { noteWord, readWordStates } from "./words.ts";
import { clearExamRecords, flushExamRecords } from "./sync.ts";
import { noteAllStudied, studiedItems, studiedOn } from "../studied.ts";
import { bringStudied } from "./studiedBefore.ts";

/** 폰 하나 = localStorage 하나. 서버는 메모리 저장소(kv.ts). */
class Phone {
  data = new Map<string, string>();
  getItem = (key: string) => this.data.get(key) ?? null;
  setItem = (key: string, value: string) => void this.data.set(key, value);
  removeItem = (key: string) => void this.data.delete(key);
}
const world = globalThis as unknown as { window: unknown; localStorage: unknown; fetch: unknown };
let online = true;
let sessions: typeof import("../account/session.ts");
const use = (phone: Phone, account: string | null) => {
  world.window = { localStorage: phone, location: { hostname: "localhost" } };
  Object.defineProperty(globalThis, "localStorage", { value: phone, configurable: true });
  if (account) sessions.saveSession("token", { id: account } as never);
  else sessions.clearSession();
};
world.fetch = async (_url: string, init: { body: string }) => {
  if (!online) throw new Error("offline");
  const body = JSON.parse(init.body) as RecordsRequest;
  return new Response(JSON.stringify(await syncRecords(body.account, body.have, body.rows)));
};
const sync = () => flushExamRecords(() => ({}));
const script = (id: string, en: string, at = 1000): MyScript => ({ id, at, kind: "describe", lines: [{ en }] });

/** store.ts가 쓰는 만큼의 IndexedDB. */
class FakeDb {
  rows = new Map<string, Attempt>();
  objectStoreNames = { contains: () => true };
  transaction() {
    const tx = { oncomplete: null as null | (() => void), objectStore: () => store };
    const store = {
      put: (one: Attempt) => void this.rows.set(one.id, structuredClone(one)),
      delete: (id: string) => void this.rows.delete(id),
      clear: () => this.rows.clear(),
      getAll: () => {
        const request = { result: [...this.rows.values()], onsuccess: null as null | (() => void) };
        setTimeout(() => request.onsuccess?.(), 0);
        return request;
      },
    };
    setTimeout(() => tx.oncomplete?.(), 0);
    return tx;
  }
}
const useDb = (db: FakeDb | undefined) => {
  const indexedDB = db && {
    open: () => {
      const request = { result: db, onsuccess: null as null | (() => void) };
      setTimeout(() => request.onsuccess?.(), 0);
      return request;
    },
  };
  Object.defineProperty(globalThis, "indexedDB", { value: indexedDB, configurable: true });
};

beforeEach(async () => {
  useDb(undefined);
  sessions = await import("../account/session.ts");
  online = true;
  await forgetExamRecords("A");
  await forgetExamRecords("B");
});

test("두 기기의 기록이 합쳐지고, 고친 것과 지운 것이 따라간다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  use(one, "A");
  noteSolved("toeic", "x", false, 10);
  noteSolved("toefl", "z", true, 5);
  saveScripts([script("s1", "저는 음악을 좋아해요 — musique, 音楽が好きです", 2000), script("s2", "two")]);
  assert.equal(await sync(), "done");
  use(two, "A");
  noteSolved("toeic", "x", true, 20);
  saveScripts([script("s3", "three", 1500)]);
  assert.equal(await sync(), "done");
  assert.deepEqual(loadScripts().map((row) => row.id), ["s1", "s3", "s2"]);
  assert.equal(readSolved("toefl").length, 1);
  assert.deepEqual(readSolved("toeic"), [{ id: "x", right: true, at: 20 }]);
  saveScripts(loadScripts().filter((row) => row.id !== "s2").map((row) => (row.id === "s1" ? { ...row, lines: [{ en: "edited" }] } : row)));
  assert.equal(await sync(), "done");
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(loadScripts().map((row) => [row.id, row.lines[0]!.en]), [["s1", "edited"], ["s3", "three"]]);
  assert.deepEqual(readSolved("toeic"), [{ id: "x", right: true, at: 20 }]);
});

test("두 기기에서 따로 익힌 단어가 모두 합쳐지고, 로그아웃하면 지워진다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  const some = Array.from({ length: 60 }, (_, n) => `word${n}`);
  use(one, "A");
  for (const word of some) noteWord("toeic", word, true, 10);
  assert.equal(await sync(), "done");
  use(two, "A");
  for (const word of some.slice(0, 30)) noteWord("toeic", `${word}x`, false, 20);
  noteWord("toeic", "word1", false, 30);
  assert.equal(await sync(), "done");
  const all = readWordStates("toeic");
  assert.equal(Object.keys(all).length, 90);
  assert.equal(all.word1![3], 0);
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(readWordStates("toeic"), all);
  await clearExamRecords();
  assert.deepEqual(readWordStates("toeic"), {});
});

test("만든 튜터가 다른 기기로 따라가고, 바꾼 것과 지운 것도 따라간다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  const made = (id: string, name: string, role: string) => ({ id, lang: "ja", at: 1000, name, role, me: "", traits: [], voice: tutorVoices("ja")[0]!.id, about: "" });
  use(one, "A");
  saveTutor(made("t1", "Aoi", "隣に住む人"));
  saveTutor(made("t2", "Ren", "un compañero de clase"));
  assert.equal(await sync(), "done");
  use(two, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(loadTutors().map((row) => row.role).sort(), ["un compañero de clase", "隣に住む人"].sort());
  saveTutor({ ...loadTutors().find((row) => row.id === "t1")!, name: "Mio" });
  removeTutor("t2");
  assert.equal(await sync(), "done");
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(loadTutors().map((row) => [row.id, row.name]), [["t1", "Mio"]]);
});

test("로그인하지 않으면 보내지 않고, 로그인 전 기록은 첫 계정으로만 간다", async () => {
  const phone = new Phone();
  use(phone, null);
  saveScripts([script("mine", "before login")]);
  assert.equal(await sync(), "signedOut");
  assert.deepEqual((await syncRecords("A", {}, [])).give, []);
  use(phone, "A");
  assert.equal(await sync(), "done");
  assert.equal((await syncRecords("A", {}, [])).give.length, 1);
  use(phone, "B");
  assert.equal(await sync(), "done");
  assert.deepEqual(loadScripts(), []);
  assert.deepEqual((await syncRecords("B", {}, [])).give, []);
});

test("못 닿으면 failed, 지운 뒤 다시 로그인하면 돌아온다", async () => {
  const phone = new Phone();
  use(phone, "A");
  saveScripts([script("s1", "one")]);
  online = false;
  assert.equal(await sync(), "failed");
  assert.equal(loadScripts().length, 1);
  online = true;
  assert.equal(await sync(), "done");
  await clearExamRecords();
  assert.deepEqual(loadScripts(), []);
  assert.equal(await sync(), "done");
  assert.equal(loadScripts().length, 1);
});

test("기록이 많아도 나누어 다 보내고 다 받는다", async () => {
  const big = "a".repeat(9000);
  const [one, two] = [new Phone(), new Phone()];
  use(one, "A");
  const list = Array.from({ length: 100 }, (_, n) => ({ ...script(`s${n}`, big, 5000 - n), lines: [{ en: big }, { en: big }] }));
  saveScripts(list);
  assert.equal(await sync(), "done");
  use(two, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(loadScripts(), list);
});

test("서버는 이상한 줄을 받지 않는다", async () => {
  const value = { id: "1" };
  await syncRecords("A", {}, [
    { key: "account:v1", at: 5, value },
    { key: "s:ok", at: Date.now() + 9e8, value },
    { key: "s:text", at: 5, value: "글" },
    { key: "s:long", at: 5, value: { text: "a".repeat(RECORD_LIMITS.row) } },
    { key: "s:good", at: 5, value },
    { key: "s:good", at: 4, value: { id: "older" } },
  ]);
  assert.deepEqual((await syncRecords("A", {}, [])).give, [{ key: "s:good", at: 5, value }]);
  assert.deepEqual(compareRecords({ a: 3, b: -4, c: 5 }, { b: 2, c: -6, d: -1, e: 1 }), { give: ["a"], gone: ["b"], want: ["e"], drop: ["c"] });
});

test("같은 문제를 다시 풀어도 한 줄, 스크립트가 수를 넘으면 지운 표시", async () => {
  const phone = new Phone();
  use(phone, "A");
  noteSolved("toeic", "x", false, 1);
  noteSolved("toeic", "x", true, 2);
  assert.deepEqual(readSolved("toeic"), [{ id: "x", right: true, at: 2 }]);
  let list: MyScript[] = [];
  for (let n = 0; n < 101; n += 1) saveScripts((list = withScript(list, script(`n${n}`, "x", n + 1))));
  assert.equal(await sync(), "done");
  assert.equal((await syncRecords("A", {}, [])).give.filter((row) => row.key.startsWith("s:")).length, 100);
});

test("녹음은 계정에 가지 않고, 받은 결과에는 이 폰의 녹음이 남는다", () => {
  const recording = { bytes: new ArrayBuffer(4), mimeType: "audio/webm", seconds: 3 };
  const heard = { text: "I like it", seconds: 1, words: 3, pauses: 0, unsure: [] };
  const mine: Attempt = { id: "opic-1", at: 1, level: 4, report: null, answers: [{ question: { id: "home:D1", kind: "describe", text: "?" }, recording, heard, notes: null, again: { recording, heard, notes: null } }] };
  const sent = forAccount(mine)!;
  assert.equal(sent.answers[0]!.recording, null);
  assert.equal(sent.answers[0]!.again!.recording, null);
  assert.equal(withAudioOf(sent, mine).answers[0]!.recording, recording);
  assert.equal(withAudioOf(sent, mine).answers[0]!.again!.recording, recording);
  assert.equal(withAudioOf({ ...sent, answers: [{ ...sent.answers[0]!, heard: { ...heard, text: "other" } }] }, mine).answers[0]!.recording, null);
  assert.equal(forAccount({ ...mine, answers: [{ ...mine.answers[0]!, heard: null }] }), null, "받아쓰지 않은 답");
});

test("오픽 결과가 다른 기기로 가고, 고친 것·지운 것이 따라가며 이 폰의 녹음은 남는다", async () => {
  const heard = { text: "I like it", seconds: 1, words: 3, pauses: 0, unsure: [] };
  const attempt = (n: number): Attempt => ({ id: `opic-${n}`, at: n, level: 4, report: null, answers: [{ question: { id: "home:D1", kind: "describe", text: "?" }, recording: { bytes: new ArrayBuffer(4), mimeType: "audio/webm", seconds: 3 }, heard, notes: null }] });
  const [one, two] = [new Phone(), new Phone()];
  const [dbOne, dbTwo] = [new FakeDb(), new FakeDb()];
  use(one, "A");
  useDb(dbOne);
  await saveAttempt(attempt(1));
  await saveAttempt(attempt(2));
  assert.equal(await sync(), "done");
  use(two, "A");
  useDb(dbTwo);
  assert.equal(await sync(), "done");
  const got = await loadAttempts();
  assert.deepEqual(got.map((row) => [row.id, row.answers[0]!.recording, row.answers[0]!.heard!.text]), [["opic-2", null, "I like it"], ["opic-1", null, "I like it"]]);
  await saveAttempt({ ...got[0]!, answers: [{ ...got[0]!.answers[0]!, stuck: "words" }] });
  await removeAttempt("opic-1");
  assert.equal(await sync(), "done");
  use(one, "A");
  useDb(dbOne);
  assert.equal(await sync(), "done");
  const back = await loadAttempts();
  assert.deepEqual(back.map((row) => [row.id, row.answers[0]!.stuck]), [["opic-2", "words"]]);
  assert.ok(back[0]!.answers[0]!.recording, "이 폰의 녹음");
  // 두 기기를 합쳐 수를 넘으면 오래된 것이 계정에서도 정리되고, 다시 맞춰도 되살아나지 않는다.
  for (let n = 10; n < 10 + KEEP.drill.all; n += 1) await saveAttempt(attempt(n));
  assert.equal(await sync(), "done");
  assert.equal((await loadAttempts()).length, KEEP.drill.all);
  use(two, "A");
  useDb(dbTwo);
  assert.equal(await sync(), "done");
  assert.ok(!(await loadAttempts()).some((row) => row.id === "opic-2"));
  await clearExamRecords();
  assert.equal((await loadAttempts()).length, 0);
  assert.equal(await sync(), "done");
  assert.equal((await loadAttempts()).length, KEEP.drill.all);
});

test("영상 학습에서 본 영상은 두 기기 것을 더하고, 이어 볼 자리가 따라간다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  const [a, b, c] = CLIPS.map((clip) => clip.id) as [string, string, string];
  use(one, "A");
  openClip(a);
  finishClip(a);
  assert.equal(await sync(), "done");
  use(two, "A");
  finishClip(b);
  assert.equal(await sync(), "done");
  assert.deepEqual([...readPlace().seen].sort(), [a, b].sort());
  openClip(c);
  assert.equal(await sync(), "done");
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual([readPlace().id, [...readPlace().seen].sort()], [c, [a, b].sort()]);
  await clearExamRecords();
  assert.deepEqual(readPlace().seen, []);
});

test("읽은 글은 두 기기 것을 더하고, 읽던 자리와 단어의 예문이 따라간다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  use(one, "A");
  reading.finishPart("aesop-1");
  keepVocabulary(saveWithLine([], { word: "nap", gloss: "낮잠" }, "en", { text: "He had a nap.", at: 5, from: { at: "read", id: "aesop-1", s: 8, title: "Aesop" } }));
  assert.equal(await sync(), "done");
  use(two, "A");
  reading.finishPart("magi-1");
  reading.keepSpot("magi-2", 4, "Down rippled the brown cascade.", true);
  assert.equal(await sync(), "done");
  assert.deepEqual(loadVocabulary()[0]!.lines![0]!.from, { at: "read", id: "aesop-1", s: 8, title: "Aesop" });
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual([reading.readingNow().id, [...reading.readPlace().done].sort()], ["magi-2", ["aesop-1", "magi-1"]]);
  await clearExamRecords();
  assert.deepEqual(reading.readPlace(), { now: null, done: [] });
});

test("저장한 단어는 언어마다 한 줄, 지우면 다른 기기에서도 없어진다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  use(one, "A");
  keepVocabulary(saveVocabularyWords([], [{ word: "木", gloss: "나무" }], "ja"));
  keepVocabulary(saveVocabularyWords(loadVocabulary(), [{ word: "imbatível", gloss: "무적의" }], "pt"));
  assert.equal(await sync(), "done");
  use(two, "A");
  keepVocabulary(saveVocabularyWords([], [{ word: "Imbatível", gloss: "이길 수 없는" }], "pt"));
  assert.equal(await sync(), "done");
  assert.deepEqual(loadVocabulary().map((row) => row.languageCode).sort(), ["ja", "pt"]);
  keepVocabulary(loadVocabulary().filter((row) => row.languageCode !== "ja"));
  assert.equal(await sync(), "done");
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(loadVocabulary().map((row) => row.languageCode), ["pt"]);
});

test("그 종류를 모르던 옛 화면이 표시만 남긴 줄은 업데이트 뒤에 다시 받는다", async () => {
  await syncRecords("A", {}, [{ key: "s:late", at: 7, value: script("late", "kept", 7) }]);
  const phone = new Phone();
  use(phone, "A");
  phone.setItem("examMarks.v1", JSON.stringify({ owner: "A", rows: { "s:late": 7 } }));
  assert.equal(await sync(), "done");
  assert.deepEqual(loadScripts().map((row) => row.id), ["late"]);
});

test("푼 문제를 지우면 다른 기기에서도 없어지고, 다시 풀면 돌아온다", async () => {
  const [phone, tablet] = [new Phone(), new Phone()];
  useDb(new FakeDb());
  use(phone, "solvedgone");
  noteSolved("toeic", "p5-1", false, 1000);
  noteSolved("toeic", "p5-2", true, 1000);
  await sync();
  use(tablet, "solvedgone");
  await sync();
  assert.equal(readSolved("toeic").length, 2);
  dropSolved("toeic", "p5-1");
  await sync();
  use(phone, "solvedgone");
  await sync();
  assert.deepEqual(readSolved("toeic").map((one) => one.id), ["p5-2"]);
  await sync();
  assert.deepEqual(readSolved("toeic").map((one) => one.id), ["p5-2"]);
  noteSolved("toeic", "p5-1", true, Date.now() + 1000);
  await sync();
  use(tablet, "solvedgone");
  await sync();
  assert.deepEqual(readSolved("toeic").find((one) => one.id === "p5-1")?.right, true);
});

test("목표 범위에서 익힌 정도는 나중에 답한 쪽이 남고, 로그아웃하면 이 폰에서 지운다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  const [first, second] = itemsOf("toeic").filter((item) => item.point === "prep-gerund");
  use(one, "A");
  noteProgress("toeic", first!, true, 1_000);
  assert.equal(await sync(), "done");
  use(two, "A");
  assert.equal(await sync(), "done");
  assert.equal(readProgress("toeic").get("prep-gerund")?.steps.length, 1);
  noteProgress("toeic", second!, false, 2_000);
  assert.equal(await sync(), "done");
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(readProgress("toeic").get("prep-gerund"), { id: "prep-gerund", steps: [], miss: 2_000, at: 2_000, right: false });
  await clearExamRecords();
  assert.equal(readProgress("toeic").size, 0);
});

test("한 번 학습한 것은 두 기기 것이 합쳐지고, 때를 남기기 전의 기록에서도 가져온다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  const [first, second] = CLIPS;
  use(one, null);
  // 학습한 때를 모르던 앱이 남긴 기록.
  one.setItem("examSolved.v1.toeic", JSON.stringify([{ id: "old", right: true, at: 50_000 }]));
  await bringStudied();
  assert.deepEqual(studiedOn("item", "toeic:old"), { first: 50_000, last: 50_000 });
  noteAllStudied([{ kind: "word", id: "図書館", language: "ja", at: 90_000 }, { kind: "clip", id: first!.id, at: 20_000 }]);
  use(one, "A");
  assert.equal(await sync(), "done");

  // 두 폰이 같은 밀리초에 학습하는 일은 없게.
  await new Promise((done) => setTimeout(done, 5));
  use(two, "A");
  noteAllStudied([{ kind: "word", id: "図書館", language: "ja", at: 30_000 }]);
  finishClip(second!.id);
  assert.equal(await sync(), "done");
  assert.equal(await sync(), "done");
  assert.deepEqual(studiedOn("word", "図書館", "ja"), { first: 30_000, last: 90_000 });
  assert.deepEqual(studiedOn("item", "toeic:old"), { first: 50_000, last: 50_000 });

  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(studiedOn("word", "図書館", "ja"), { first: 30_000, last: 90_000 });
  assert.ok(studiedOn("clip", second!.id)!.last > 90_000);
  // 기록을 지워도 학습한 사실은 남는다.
  dropSolved("toeic", "old");
  assert.ok(studiedOn("item", "toeic:old"));
  await clearExamRecords();
  assert.deepEqual(studiedItems(), []);
  assert.equal(await sync(), "done");
  assert.ok(studiedOn("item", "toeic:old"));
});

test("서버는 학습한 것을 덮지 않고 합치고, 달라졌으면 보낸 기기에 돌려준다", async () => {
  const key = "d:word.es.3";
  await syncRecords("A", {}, [{ key, at: 1000, value: { casa: [1, 1] } }]);
  const answer = await syncRecords("A", { [key]: 2000 }, [{ key, at: 2000, value: { mesa: [2, 2] } }]);
  assert.deepEqual(answer.give, [{ key, at: 2001, value: { casa: [1, 1], mesa: [2, 2] } }]);
});

const call = (id: string, at: number, text = "こんにちは"): SavedConversation =>
  ({ id, scenarioId: "open", language: "ja", title: text, startedAt: at, updatedAt: at, finishedAt: at, state: { nodeId: "a", history: [], queue: ["x"], pending: null }, said: [{ who: "learner", text, stuck: { asked: "", heard: "", attempts: 1, hesitationMs: 0, history: [] } }], memory: { text: "", upTo: 0 } }) as unknown as SavedConversation;

test("통화 기록의 글이 다른 기기로 가고, 이어서 한 것과 지운 것이 따라가며, 로그아웃하면 이 폰에서 지운다", async () => {
  const [one, two] = [new Phone(), new Phone()];
  use(one, "A");
  keepCall(call("c1", 1_000));
  keepCall(call("c2", 2_000, "¿Qué tal?"));
  assert.equal(await sync(), "done");
  use(two, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(readCalls().map((row) => row.title), ["¿Qué tal?", "こんにちは"]);
  assert.deepEqual(readCalls()[0]!.state.queue, [], "말하던 순간의 상태는 남기지 않는다");
  keepCall(call("c1", 3_000, "またね"));
  discardCall("c2");
  assert.equal(await sync(), "done");
  use(one, "A");
  assert.equal(await sync(), "done");
  assert.deepEqual(readCalls().map((row) => row.title), ["またね"]);
  await clearExamRecords();
  assert.deepEqual(readCalls(), []);
  assert.equal(await sync(), "done");
  assert.deepEqual(readCalls().map((row) => row.id), ["c1"]);
});

test("통화는 최근 20통 — 밀려난 것은 계정에서도 빠지고, 아주 긴 통화는 막힌 차례의 지난 대화를 빼고 간다", async () => {
  use(new Phone(), "A");
  const long = call("long", 30_000);
  long.said[0]!.stuck!.history = [{ who: "tutor", text: "x".repeat(400_000) }] as never;
  for (let n = 1; n <= 20; n += 1) keepCall(call(`n${n}`, n * 1_000));
  assert.equal(await sync(), "done");
  keepCall(long);
  assert.equal(await sync(), "done");
  use(new Phone(), "A");
  assert.equal(await sync(), "done");
  assert.equal(readCalls().length, 20);
  assert.equal(readCalls()[0]!.id, "long");
  assert.equal(readCalls()[0]!.said[0]!.stuck, undefined);
  assert.ok(!readCalls().some((row) => row.id === "n1"));
  const { give } = await syncRecords("A", {}, []);
  assert.ok(!give.some((row) => row.key === "c:n1" && row.at > 0));
});
