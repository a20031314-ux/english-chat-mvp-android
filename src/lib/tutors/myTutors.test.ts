import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { castBrief, castWriting, readCast, readVoiceName, withMoodTag, ENGLISH_VOICES } from "../roleplay/cast.ts";
import { baseId, baseTutor, castOf, clearTutors, findTutor, isBase, levelFor, loadTutors, mergeTutors, readTalk, readTutor, removeTutor, saveTalk, saveTutor, spokenVoice, TUTOR_TYPES, tutorsFor, tutorVoices, type MyTutor } from "./myTutors.ts";
import { peopleFor, tutorCopy } from "./copy.ts";
import { readyPeople, readyScenes, type Ready } from "./ready.ts";
import { readScenes } from "./scenes.ts";

const kept = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } });

const made = (more: Partial<MyTutor> = {}): MyTutor => ({ id: "m1", lang: "en", at: 1, name: "Daniel", type: "client", job: "앱 개발자", role: "거래처 담당자", me: "", traits: ["picky"], voice: "rob", mood: "happy", about: "", ...more });
const ready = JSON.parse(readFileSync(new URL("../../../public/tutors/ko.json", import.meta.url), "utf8")) as Ready;

test("기본 튜터는 언어마다 하나 — 영어는 Emma, 바꾸지 않으면 원래 통화 그대로", () => {
  assert.equal(baseTutor("en").name, "Emma");
  for (const lang of ["en", "ja", "es", "th"]) {
    const base = baseTutor(lang);
    assert.equal(castOf(base), null);
    assert.equal(castOf({ ...base, voice: tutorVoices(lang).at(-1)!.id }), null, "목소리만 바꾸면 같은 사람");
    assert.ok(castOf({ ...base, traits: ["funny"] }));
    assert.ok(castOf(base, { scene: { id: "a", title: "t", scene: "s", goals: ["g"], open: "Hi" } }));
  }
});

test("만든 튜터는 기본 튜터 뒤에, 지우면 그 상대와의 기억도 없어지고 기본 튜터는 처음 설정으로", () => {
  kept.clear();
  saveTutor(made());
  saveTutor(made({ id: "m2", name: "Grace", lang: "ja", voice: tutorVoices("ja")[0]!.id }));
  saveTutor({ ...baseTutor("en"), about: "뉴욕에 산다" });
  assert.deepEqual(tutorsFor(loadTutors(), "en").map((one) => one.id), [baseId("en"), "m1"]);
  assert.deepEqual(tutorsFor(loadTutors(), "ja").map((one) => one.id), [baseId("ja"), "m2"]);
  saveTalk("m1", { callId: "c", at: 1, summary: "가격 이야기", open: "Hi again." });
  assert.equal(readTalk("m1")?.summary, "가격 이야기");
  removeTutor("m1");
  assert.equal(findTutor("en", "m1"), null);
  assert.equal(readTalk("m1"), null);
  removeTutor(baseId("en"));
  assert.equal(findTutor("en", baseId("en"))?.about, "");
});

test("계정에서 온 튜터를 합치고, 모양이 다른 줄은 버린다", () => {
  kept.clear();
  saveTutor(made());
  mergeTutors([made({ id: "m3", at: 9, name: "Nora" }), { id: "../x" }, null], ["m1"]);
  assert.deepEqual(loadTutors().map((one) => one.id), ["m3"]);
  const odd = readTutor({ ...made(), voice: "nobody", mood: "wild", traits: ["picky", "x", "shy", "warm", "quiet"], type: "boss" })!;
  assert.equal(odd.voice, baseTutor("en").voice);
  assert.equal(odd.mood, undefined);
  assert.equal(odd.type, undefined);
  assert.equal(odd.traits.length, 3);
  clearTutors();
  assert.equal(loadTutors().length, 0);
});

test("분위기는 영어 목소리에만 붙고, 감정 표시는 글 맨 앞에 두지 않는다", () => {
  assert.equal(spokenVoice(made()), "rob.happy");
  const ja = made({ lang: "ja", voice: tutorVoices("ja")[1]!.id });
  assert.equal(spokenVoice(ja), ja.voice);
  for (const one of ENGLISH_VOICES) assert.equal(readVoiceName(`${one.id}.calm`)?.mood, "calm");
  assert.equal(readVoiceName("nobody.calm"), null);
  assert.ok(!withMoodTag("Hello there. How are you?", "calm").startsWith("["));
});

test("지시문에 상대·상황·지난 이야기가 들어가고, 적은 글은 모두 검사로 간다", () => {
  const cast = castOf(made({ about: "야구를 좋아함" }), { scene: { id: "a", title: "t", scene: "가격을 정한다", goals: ["깎아 달라고 하기"], open: "Hi" }, twist: "hurry", last: "28%를 제안함" })!;
  const brief = castBrief(readCast(cast)!, { target: "English", native: "Korean" });
  for (const part of ["Daniel", "거래처 담당자", "앱 개발자", "야구를 좋아함", "가격을 정한다", "깎아 달라고 하기", "28%를 제안함", "short of time"]) assert.ok(brief.includes(part), part);
  for (const part of ["거래처 담당자", "앱 개발자", "야구를 좋아함", "가격을 정한다", "28%를 제안함"]) assert.ok(castWriting(cast).includes(part), part);
  assert.equal(levelFor(5, "easy"), 2);
  assert.equal(levelFor(1, "hard"), 4);
  assert.equal(levelFor(3, undefined), 3);
});

test("고를 수 있는 상대마다 상황이 넷 이상, 첫마디는 영어", () => {
  const jobs = [undefined, ...ready.jobs.map((one) => one.name)];
  for (const type of TUTOR_TYPES) {
    for (const job of ["work", "client", "interview"].includes(type) ? jobs : [undefined]) {
      for (const { people } of readyPeople(ready, type, job)) {
        assert.ok(people.length, `${type} ${job}`);
        for (const role of people) {
          const scenes = readyScenes(ready, { id: "m", type, job, role }) ?? [];
          assert.ok(scenes.length >= 4, `${type} ${job} ${role} ${scenes.length}`);
          for (const one of scenes) assert.ok(one.goals.length && one.scene && /^[\x20-\x7E’“”—–éñ£€…]+$/.test(one.open), one.open);
        }
      }
    }
  }
  assert.equal(readyScenes(ready, { id: "m", role: "우주비행사" }), null, "직접 적은 상대는 서버가 만든다");
  assert.ok((readyScenes(ready, baseTutor("en")) ?? []).length >= 4);
});

test("다른 앱 언어에도 상대 목록과 화면 글이 있다", () => {
  for (const locale of ["ko", "en", "es", "ja", "zh", "vi", "fr", "it", "pt", "ru", "id", "ar", "th", "hi"]) {
    for (const text of Object.values(tutorCopy(locale))) assert.ok(text);
    for (const type of TUTOR_TYPES) assert.ok(type === "interview" || peopleFor(type, locale).length >= 3, `${locale} ${type}`);
  }
});

test("모델이 만든 상황은 모양이 맞는 것만", () => {
  assert.equal(readScenes("nope").length, 0);
  const scenes = readScenes(JSON.stringify({ scenes: [{ title: "예약 변경", scene: "식당", goals: ["날짜 바꾸기"], open: "Hello?" }, { title: "빈 것" }] }));
  assert.equal(scenes.length, 1);
  assert.equal(isBase({ id: "m1" }), false);
});
