import assert from "node:assert/strict";
import test from "node:test";
import { aiChatOpen, setChatKept } from "./aiChat.ts";

test("AI 채팅은 이 폰에 남기기로 적힌 동안만 보인다", () => {
  assert.equal(aiChatOpen(), false);
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
  Object.assign(globalThis, { window: { localStorage } });
  try {
    assert.equal(aiChatOpen(), false);
    setChatKept(true);
    assert.equal(aiChatOpen(), true);
    setChatKept(false);
    assert.equal(aiChatOpen(), false);
  } finally {
    Reflect.deleteProperty(globalThis, "window");
  }
});
