import assert from "node:assert/strict";
import test from "node:test";
import { BANNER_GAP, bannerRoom } from "./bannerRoom.ts";

test("배너는 넘기지 않는 화면의 아래가 넉넉히 비었을 때만", () => {
  assert.equal(bannerRoom(null, "a", { free: 50 + BANNER_GAP, scrolls: false }, 50).on, true);
  assert.equal(bannerRoom(null, "a", { free: 49 + BANNER_GAP, scrolls: false }, 50).on, false);
  assert.equal(bannerRoom(null, "a", { free: 400, scrolls: true }, 50).on, false);
});

test("한 문제에서 자리가 모자라진 뒤에는 그 문제 동안 다시 안 나오고, 다음 문제에서 다시 잰다", () => {
  const wide = { free: 400, scrolls: false };
  const first = bannerRoom(null, "a", wide, 50);
  const answered = bannerRoom(first, "a", { free: 20, scrolls: false }, 50);
  assert.equal(answered.on, false);
  assert.equal(bannerRoom(answered, "a", wide, 50).on, false);
  assert.equal(bannerRoom(answered, "b", wide, 50).on, true);
});
