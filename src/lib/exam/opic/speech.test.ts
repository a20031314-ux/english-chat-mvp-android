import assert from "node:assert/strict";
import test from "node:test";
import { changesIn, speechLines } from "./speech.ts";

const flat = (said: string, right: string) => changesIn(said, right).map((one) => (one.type === "remove" ? `[-${one.text}]` : one.type === "add" ? `[+${one.text}]` : one.text)).join("");

test("고친 말은 말한 자리에 놓인다", () => {
  const lines = speechLines("My friend give me a present. I was very happy.", [{ said: "give me", right: "gave me", tag: "past" }]);
  assert.equal(lines.length, 2);
  assert.deepEqual(lines[0]!.parts.map((one) => one.text), ["My friend ", "give me", " a present."]);
  assert.equal(lines[0]!.parts[1]!.fix?.right, "gave me");
  assert.equal(lines[1]!.parts[0]!.text, "I was very happy.");
});

test("글자가 하나도 빠지지 않고, 못 찾은 것은 끝에", () => {
  const text = "I go there yesterday... It's nice! Um I go home";
  const lines = speechLines(text, [{ said: "I go", right: "I went" }, { said: "I go", right: "I went" }, { said: "not said", right: "said" }]);
  assert.equal(lines.at(-1)!.parts[0]!.text, "not said");
  assert.equal(lines.slice(0, -1).map((line) => line.parts.map((one) => one.text).join("")).join(" ").replace(/\s+/g, " "), text);
  assert.equal(lines.flatMap((line) => line.parts).filter((one) => one.fix).length, 3);
});

test("고친 말이 두 문장에 걸치면 한 줄", () => {
  const lines = speechLines("I like it. Because fun. Yes.", [{ said: "like it. Because fun", right: "like it because it's fun" }]);
  assert.equal(lines.length, 2);
});

test("바뀐 낱말만 지우고 넣는다", () => {
  assert.equal(flat("he give me", "he gave me."), "he [-give] [+gave] me");
  assert.equal(flat("I went to home", "I went home"), "I went [-to] home");
  assert.equal(flat("She is teacher", "She is a teacher"), "She is [+a] teacher");
  assert.equal(flat("he don't knows", "he doesn't know"), "he [-don't knows] [+doesn't know]");
});
