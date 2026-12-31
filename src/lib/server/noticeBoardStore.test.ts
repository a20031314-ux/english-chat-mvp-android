import { test } from "node:test";
import assert from "node:assert/strict";
import { HIDE_AT_FLAGS, isNoticeId, REPORTS_PER_DAY } from "../noticeBoard.ts";
import {
  deleteMyReport,
  flagReport,
  forgetNoticeBoard,
  latestNoticeAt,
  listNotices,
  muteAuthor,
  opsDelete,
  opsList,
  opsReply,
  opsShow,
  unmuteAll,
  writeNotice,
  writeReport,
} from "./noticeBoardStore.ts";

// KV 접속 정보 없이 메모리로(kv.ts). 테스트끼리 글이 남으므로 id로 찾는다.
const texts = async (me: string | null, ui = "ko") => (await listNotices(me, ui)).reports.map((row) => row.text);

test("공지: 한국어 앱엔 원문, 다른 앱 언어엔 영어, 영어가 없으면 원문", async () => {
  const id = await writeNotice("점검이 있어요", "Maintenance tonight", 1000);
  assert.ok(isNoticeId(id));
  await writeNotice("한국어만", "", 2000);
  assert.deepEqual((await listNotices(null, "ko")).notices.map((row) => row.text), ["한국어만", "점검이 있어요"]);
  assert.deepEqual((await listNotices(null, "ja")).notices.map((row) => row.text), ["한국어만", "Maintenance tonight"]);
  assert.equal(await latestNoticeAt(), 2000);
  assert.deepEqual((await listNotices(null, "ko", 20)).notices, []);
});

test("제보: 쓴 사람만 지우고, 목록에는 누구인지 안 나감, 답변은 운영자만 (ja·ar)", async () => {
  const id = (await writeReport("acc_a", "字幕が消えます"))!;
  const seen = (await listNotices("acc_b", "ja")).reports.find((row) => row.id === id)!;
  assert.deepEqual(Object.keys(seen).sort(), ["at", "id", "mine", "reply", "text"]);
  assert.equal(seen.mine, false);
  assert.equal((await listNotices("acc_a", "ja")).reports.find((row) => row.id === id)!.mine, true);
  await opsReply(id, "고쳤어요", "Fixed");
  assert.equal((await listNotices(null, "ar")).reports.find((row) => row.id === id)!.reply?.text, "Fixed");
  assert.equal(await deleteMyReport("acc_b", id), false);
  assert.equal(await deleteMyReport("acc_a", id), true);
  assert.ok(!(await texts(null)).includes("字幕が消えます"));
});

test("신고: 신고한 사람에게 바로 가리고, 여럿이 신고하면 모두에게, 운영자가 되돌리면 다시 안 가림", async () => {
  const id = (await writeReport("acc_spam", "¡Compra aquí!"))!;
  assert.equal(await flagReport("acc_spam", id), null);
  assert.equal((await flagReport("acc_f0", id))!.first, true);
  assert.equal((await flagReport("acc_f0", id))!.first, false);
  assert.ok(!(await texts("acc_f0")).includes("¡Compra aquí!"));
  assert.ok((await texts(null)).includes("¡Compra aquí!"));
  for (let n = 1; n < HIDE_AT_FLAGS; n += 1) await flagReport(`acc_f${n}`, id);
  assert.ok(!(await texts(null)).includes("¡Compra aquí!"));
  assert.ok((await texts("acc_spam")).includes("¡Compra aquí!"));
  assert.equal((await opsList("report")).items.find((row) => row.id === id)!.hidden, true);
  await opsShow(id);
  await flagReport("acc_f9", id);
  assert.ok((await texts(null)).includes("¡Compra aquí!"));
  await opsDelete(id);
  assert.ok(!(await texts("acc_spam")).includes("¡Compra aquí!"));
});

test("차단: 그 사람 글이 모두 안 보이고 풀면 돌아옴, 하루 한도, 계정을 지우면 글도", async () => {
  const id = (await writeReport("acc_x", "one"))!;
  await writeReport("acc_x", "two");
  assert.equal(await muteAuthor("acc_x", id), false);
  assert.equal(await muteAuthor("acc_y", id), true);
  assert.deepEqual((await texts("acc_y")).filter((text) => text === "one" || text === "two"), []);
  assert.equal((await listNotices("acc_y", "ko")).muted, 1);
  await unmuteAll("acc_y");
  assert.ok((await texts("acc_y")).includes("two"));
  for (let n = 2; n < REPORTS_PER_DAY; n += 1) assert.ok(await writeReport("acc_x", `more ${n}`));
  assert.equal(await writeReport("acc_x", "too many"), null);
  await forgetNoticeBoard("acc_x");
  assert.ok(!(await texts(null)).some((text) => text === "one" || text.startsWith("more")));
});
