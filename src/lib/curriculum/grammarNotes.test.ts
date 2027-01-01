import { test } from "node:test";
import assert from "node:assert/strict";
import { grammarNotes, MAX_GRAMMAR } from "./grammarNotes.ts";

const keys = (text: string, max = 20) => grammarNotes("en", text, max).map((one) => one.key);

test("문장 구조를 그 문법 카드로", () => {
  for (const [text, key] of [
    ["Should you have any questions, please contact us.", "g|conditional-inversion"],
    ["If I lived closer to work, I'd cycle every day.", "g|4:0"],
    ["If we’d left earlier, we wouldn’t have missed the start.", "g|4:1"],
    ["We recommend that you book early.", "g|subjunctive-that"],
    ["We will have finished the repairs by Friday.", "g|future-perfect"],
    ["The box was too heavy to carry.", "g|too-enough"],
    ["It was so cold that we went home.", "g|3:7"],
    ["Let me know if you need anything.", "g|causative"],
    ["Could you tell me where the restroom is?", "g|indirect-question"],
    ["That's the restaurant where I had dinner.", "g|relative-adverb"],
    ["The train is as fast as the plane.", "g|as-as"],
    ["Not knowing anyone there, she kept to herself at first.", "g|5:2"],
    ["It's cold today, isn't it?", "g|tag-question"],
    ["It is important to check the date.", "g|dummy-it"],
    ["My package was sent to the wrong address.", "g|3:6"],
    ["I've never tried Ethiopian food.", "g|3:0"],
  ]) assert.ok(keys(text!).includes(key!), `${text} ${keys(text!)}`);
});

test("비슷해 보여도 아닌 것", () => {
  for (const [text, key] of [
    ["It looks like a potato chip.", "g|dummy-it"],
    ["I am so tired today.", "g|3:6"],
    ["He looked as if he were asleep.", "g|4:0"],
    ["I know that man over there.", "g|that-clause"],
    ["So everybody agrees that it's a problem.", "g|3:7"],
    ["I have to make the second call.", "g|causative"],
    ["He boasted before the other animals.", "g|conj-time"],
    ["Is it cold today?", "g|tag-question"],
  ]) assert.ok(!keys(text!).includes(key!), `${text} ${keys(text!)}`);
});

test("많아야 셋, 짧은 조각과 다른 언어에는 없음", () => {
  assert.ok(grammarNotes("en", "If I had known that it was so cold that the lake was frozen, I would have stayed where I was.").length <= MAX_GRAMMAR);
  assert.deepEqual(keys("used to play"), []);
  assert.deepEqual(grammarNotes("ja", "駅で友達に会いました。"), []);
  assert.deepEqual(grammarNotes("es", "Si tuviera tiempo, viajaría más."), []);
});
