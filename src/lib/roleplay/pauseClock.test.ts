import assert from "node:assert/strict";
import test from "node:test";
import { createPauseClock } from "./pauseClock.ts";

test("paused time is counted while paused and after carrying on", () => {
  const clock = createPauseClock();
  clock.pause(1000);
  clock.pause(1500); // 두 번 눌러도 처음부터.
  assert.equal(clock.total(3000), 2000);
  clock.resume(4000);
  assert.equal(clock.total(9000), 3000);
  clock.pause(10000);
  clock.resume(11000);
  assert.equal(clock.total(20000), 4000);
});

test("each paused stretch is sent to the server once, even when a turn goes out mid-pause", () => {
  const clock = createPauseClock();
  assert.equal(clock.take(500), 0);
  clock.pause(1000);
  assert.equal(clock.take(2000), 1000);
  clock.resume(5000);
  assert.equal(clock.take(6000), 3000);
  assert.equal(clock.take(7000), 0);
  clock.reset();
  assert.equal(clock.total(8000), 0);
});
