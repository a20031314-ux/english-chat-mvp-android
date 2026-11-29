import assert from "node:assert/strict";
import test from "node:test";
import { parseBlankNote } from "./blankNote.ts";

test("parseBlankNote: 이유와 다른 답, 정해 둔 답과 같은 꼴은 뺌 (ja·fr)", () => {
  const ja = parseBlankNote({ why: "昨日なので過去です。", alt_1: "読みました", alt_2: "よみました" }, "読みました");
  assert.equal(ja.why, "昨日なので過去です。");
  assert.deepEqual(ja.alts, ["よみました"]);
  const fr = parseBlankNote({ why: "C'est le passé.", alt_1: "I don't", alt_2: "i don't" }, "I do not");
  assert.deepEqual(fr.alts, ["I don't"]);
  assert.deepEqual(parseBlankNote({ why: "", alt_1: "" }, "ate"), { why: "", alts: [] });
  assert.deepEqual(parseBlankNote(null, "ate"), { why: "", alts: [] });
});
