import { test } from "node:test";
import assert from "node:assert/strict";
import { baseCandidates, dictNotes, irregularForms, MAX_NOTES } from "./dictNotes.ts";
import { loadBank } from "./vocabBank.ts";
import { readFileSync } from "node:fs";

const keys = (notes: { key: string }[]) => notes.map((one) => one.key);

test("영어: 불규칙·-ed·-s 꼴을 원래 단어로, 기능어·아주 흔한 말은 뺌", async () => {
  const bank = await loadBank("en");
  const traits = JSON.parse(readFileSync("src/lib/curriculum/word-traits/en.json", "utf8"));
  const notes = dictNotes("en", "She bought two chairs and painted the kitchen.", bank, irregularForms(traits));
  const got = keys(notes);
  assert.ok(got.includes("w|buy"), got.join(","));
  assert.ok(got.includes("w|chair"), got.join(","));
  assert.ok(got.includes("w|paint"), got.join(","));
  assert.ok(!got.includes("w|the") && !got.includes("w|she") && !got.includes("w|and"));
});

test("한국어: 조사·어미를 떼고 원래 꼴", async () => {
  const bank = await loadBank("ko");
  const got = keys(dictNotes("ko", "어제 영화관에서 친구를 만났어요.", bank));
  assert.ok(got.includes("w|영화관"), got.join(","));
  assert.ok(got.includes("w|친구"), got.join(","));
  assert.ok(got.includes("w|만나다"), got.join(","));
});

test("일본어(띄어쓰기 없음): 잘라서 찾기", async () => {
  const bank = await loadBank("ja");
  const got = keys(dictNotes("ja", "駅で友達に会いました。", bank));
  assert.ok(got.some((one) => one === "w|駅" || one === "w|友達"), got.join(","));
});

test("스페인어: 복수·생략 없이 원래 꼴, 최대 다섯", async () => {
  const bank = await loadBank("es");
  const notes = dictNotes("es", "Compré tres libros y dos camisas en la tienda del centro con mi hermana mayor.", bank);
  assert.ok(notes.length <= MAX_NOTES);
  assert.ok(keys(notes).includes("w|libro"), keys(notes).join(","));
});

test("베트남어: 두 음절 단어를 한 단어로", async () => {
  const bank = await loadBank("vi");
  const got = keys(dictNotes("vi", "Tòa nhà này rất cao.", bank));
  assert.ok(got.includes("w|tòa nhà"), got.join(","));
});

test("규칙 후보: 영어 -ing·-ies, 아랍어 ال", () => {
  assert.ok(baseCandidates("en", "making").includes("make"));
  assert.ok(baseCandidates("en", "cities").includes("city"));
  assert.ok(baseCandidates("ar", "الكتاب").includes("كتاب"));
});

test("한국어 줄어든 꼴: 했어요 → 하다 아님(흔한 말), 봤어 → 보다, 공부했어요 → 공부하다", async () => {
  const bank = await loadBank("ko");
  const got = keys(dictNotes("ko", "도서관에서 공부했어요.", bank));
  assert.ok(got.includes("w|도서관"), got.join(","));
  assert.ok(got.some((one) => one === "w|공부하다" || one === "w|공부"), got.join(","));
});

test("영어 여러 낱말 표현: 첫 낱말 꼴·your 자리·be 생략, 긴 것 먼저, 줄인 말은 적힌 그대로만", async () => {
  const bank = await loadBank("en");
  const irregular = irregularForms(JSON.parse(readFileSync("src/lib/curriculum/word-traits/en.json", "utf8")));
  const of = (text: string) => keys(dictNotes("en", text, bank, irregular, 20));
  assert.ok(of("We ran out of milk.").includes("w|run out of"));
  assert.ok(!of("We ran out of milk.").includes("w|run out"));
  assert.ok(of("I did my best.").includes("w|do your best"));
  assert.ok(of("I’m tired of waiting.").includes("w|be tired of"));
  assert.ok(of("I can’t wait to see you.").includes("w|can't wait"));
  assert.ok(!of("Let's go home.").includes("w|let go"));
});

test("영어 철자·꼴: 영국식, 둘 다 쓰는 과거분사, -cked·-ier", () => {
  const forms = new Map(Object.entries(irregularForms({ get: { f: { past: "got", pp: "got/gotten" } } })));
  assert.ok(baseCandidates("en", "gotten", forms).includes("get"));
  for (const [form, base] of [["analysed", "analyze"], ["theatres", "theater"], ["panicked", "panic"], ["pricier", "pricey"], ["lying", "lie"], ["bigger", "big"]]) assert.ok(baseCandidates("en", form!).includes(base!), form);
});

test("표현 찾기는 영어 카드에만: 일본어·스페인어 문장은 그대로 낱말로", async () => {
  assert.ok(keys(dictNotes("ja", "駅で友達に会いました。", await loadBank("ja"))).every((one) => !one.includes(" ")));
  assert.ok(keys(dictNotes("es", "Compré tres libros.", await loadBank("es"))).includes("w|libro"));
});

test("영어: 다른 낱말과 꼴이 같아도 흔한 쪽으로(found → find, lighter → light), 설립하다는 founded에서만", async () => {
  const bank = await loadBank("en");
  const found = keys(dictNotes("en", "I found a lighter bag.", bank));
  assert.ok(found.includes("w|find") && !found.includes("w|found") && !found.includes("w|lighter"), found.join());
  assert.ok(keys(dictNotes("en", "The company was founded in 1990.", bank)).includes("w|found"));
});

test("영어: 떨어져 쓰인 표현도 찾고, 전치사로 쓰인 것과 쉼표를 넘는 것은 안 찾음", async () => {
  const bank = await loadBank("en");
  const irregular = irregularForms(JSON.parse(readFileSync("src/lib/curriculum/word-traits/en.json", "utf8")));
  const of = (text: string) => keys(dictNotes("en", text, bank, irregular, 20));
  for (const [text, key] of [
    ["Could you pick it up tonight?", "w|pick up"],
    ["He put the heavy bags down.", "w|put down"],
    ["I've never thought of it as work.", "w|think of as"],
    ["Please wake me up at six.", "w|wake up"],
    ["I don't want to let my team down.", "w|let someone down"],
  ]) assert.ok(of(text!).includes(key!), `${text} ${of(text!)}`);
  // 가운데 낀 낱말도 주석에 남는다.
  assert.ok(of("He put the heavy bags down.").includes("w|heavy"));
  for (const [text, key] of [
    ["I put it on the table.", "w|put on"],
    ["Give the movie a score out of ten.", "w|give out"],
    ["She'd come, she said, to keep us company.", "w|be said to"],
    ["I see two dogs.", "w|I see"],
  ]) assert.ok(!of(text!).includes(key!), `${text} ${of(text!)}`);
});

test("넘치면 표현과 드문 낱말을 남기고 문장 차례대로", async () => {
  const bank = await loadBank("en");
  const text = "The old teacher quickly explained the difficult question and then ran out of chalk before the nervous students could answer.";
  const all = keys(dictNotes("en", text, bank, undefined, 99));
  const few = keys(dictNotes("en", text, bank, undefined, 4));
  assert.equal(few.length, 4);
  assert.deepEqual(few, all.filter((one) => few.includes(one)));
  const spanish = dictNotes("es", "Compré tres libros y dos camisas en la tienda del centro con mi hermana mayor.", await loadBank("es"), undefined, 2);
  assert.equal(spanish.length, 2);
  const japanese = dictNotes("ja", "駅で友達に会って、新しい映画を見ました。", await loadBank("ja"), undefined, 2);
  assert.equal(japanese.length, 2);
});
