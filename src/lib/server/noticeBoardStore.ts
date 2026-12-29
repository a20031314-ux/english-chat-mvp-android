import { randomUUID } from "node:crypto";
import {
  HIDE_AT_FLAGS,
  NOTICE_PAGE,
  operatorText,
  REPORTS_PER_DAY,
  type NoticeItem,
  type NoticeKind,
  type NoticeList,
  type OpsNoticeItem,
} from "../noticeBoard.ts";
import { kvDelete, kvGetJson, kvGetJsonMany, kvGetNumbers, kvIncrBy, kvSetJson, kvZAdd, kvZRem, kvZRevRange } from "./kv.ts";

/**
 * 공지·제보 게시판 저장(lib/noticeBoard.ts). KV:
 *   nboard:v1:post:<id>      글 JSON(제보는 쓴 사람이나 운영자가 지울 때까지)
 *   nboard:v1:list:<종류>    ZSET 공지 / 제보(점수 = 올린 시각)
 *   nboard:v1:by:<계정>      ZSET 그 사람의 제보 — 계정 삭제 때
 *   nboard:v1:flags:<id>     신고한 사람 수
 *   nboard:v1:me:<계정>      {muted: 차단한 계정, flagged: 신고한 글} — 그 사람에게만 안 보임
 *   nboard:v1:n:<계정>:<날>  하루 횟수
 */
type Row = {
  id: string;
  kind: NoticeKind;
  author: string;
  text: string;
  en?: string;
  at: number;
  reply?: { text: string; en?: string; at: number };
  /** 운영자가 신고를 보고 다시 보이게 한 글 — 신고 수로 다시 가리지 않는다. */
  cleared?: boolean;
};
type Mine = { muted: string[]; flagged: string[] };

const OPS = "ops";
const KEEP_IDS = 500;
const postKey = (id: string) => `nboard:v1:post:${id}`;
const listKey = (kind: NoticeKind) => `nboard:v1:list:${kind}`;
const byKey = (account: string) => `nboard:v1:by:${account}`;
const flagsKey = (id: string) => `nboard:v1:flags:${id}`;
const meKey = (account: string) => `nboard:v1:me:${account}`;
const dayKey = (account: string, now: number) => `nboard:v1:n:${account}:${new Date(now).toISOString().slice(0, 10)}`;
/** 기한 없이 두는 숫자 키 — 글을 지울 때 같이 지운다. */
const KEEP_SECONDS = 10 * 365 * 24 * 60 * 60;

const readMine = async (me: string | null): Promise<Mine> =>
  (me ? await kvGetJson<Mine>(meKey(me)) : null) ?? { muted: [], flagged: [] };

async function save(kind: NoticeKind, author: string, text: string, en: string, now: number): Promise<string> {
  const id = `nb_${now.toString(36)}${randomUUID().slice(0, 8)}`;
  const row: Row = { id, kind, author, text, at: now, ...(en ? { en } : {}) };
  await kvSetJson(postKey(id), row);
  await kvZAdd(listKey(kind), now, id);
  if (kind === "report") await kvZAdd(byKey(author), now, id);
  return id;
}

export function writeNotice(text: string, en: string, now = Date.now()): Promise<string> {
  return save("notice", OPS, text, en, now);
}

/** 제보 올리기. 하루 한도를 넘으면 null. */
export async function writeReport(author: string, text: string, now = Date.now()): Promise<string | null> {
  if ((await kvIncrBy(dayKey(author, now), 1, 2 * 24 * 60 * 60)) > REPORTS_PER_DAY) return null;
  return save("report", author, text, "", now);
}

async function page(kind: NoticeKind, offset: number): Promise<{ rows: Row[]; flags: number[]; next: number | null }> {
  const ids = (await kvZRevRange(listKey(kind), offset, offset + NOTICE_PAGE - 1)).map((row) => row.member);
  if (!ids.length) return { rows: [], flags: [], next: null };
  const [rows, flags] = await Promise.all([kvGetJsonMany<Row>(ids.map(postKey)), kvGetNumbers(ids.map(flagsKey))]);
  const kept = rows.map((row, index) => ({ row, flags: flags[index] ?? 0 })).filter((one): one is { row: Row; flags: number } => one.row !== null);
  return {
    rows: kept.map((one) => one.row),
    flags: kept.map((one) => one.flags),
    next: ids.length === NOTICE_PAGE ? offset + ids.length : null,
  };
}

const isHidden = (row: Row, flags: number) => !row.cleared && flags >= HIDE_AT_FLAGS;

function view(row: Row, me: string | null, ui: string): NoticeItem {
  return {
    id: row.id,
    text: row.kind === "notice" ? operatorText(row, ui) : row.text,
    at: row.at,
    mine: me !== null && row.author === me,
    reply: row.reply ? { text: operatorText(row.reply, ui), at: row.reply.at } : null,
  };
}

/** 앱이 보는 목록. 공지는 첫 쪽에만 같이 보낸다. */
export async function listNotices(me: string | null, ui: string, offset = 0): Promise<NoticeList> {
  const [mine, notices, reports] = await Promise.all([
    readMine(me),
    offset ? null : page("notice", 0),
    page("report", offset),
  ]);
  return {
    notices: (notices?.rows ?? []).map((row) => view(row, me, ui)),
    reports: reports.rows
      .filter((row, index) => row.author === me || (!isHidden(row, reports.flags[index]!) && !mine.muted.includes(row.author) && !mine.flagged.includes(row.id)))
      .map((row) => view(row, me, ui)),
    next: reports.next,
    muted: mine.muted.length,
  };
}

/** 가장 새 공지의 시각(없으면 0) — 상단 점. */
export async function latestNoticeAt(): Promise<number> {
  return (await kvZRevRange(listKey("notice"), 0, 0))[0]?.score ?? 0;
}

async function remove(row: Row): Promise<void> {
  await kvDelete([postKey(row.id), flagsKey(row.id)]);
  await kvZRem(listKey(row.kind), row.id);
  if (row.kind === "report") await kvZRem(byKey(row.author), row.id);
}

export async function deleteMyReport(me: string, id: string): Promise<boolean> {
  const row = await kvGetJson<Row>(postKey(id));
  if (!row || row.author !== me) return false;
  await remove(row);
  return true;
}

/** 신고: 그 글은 신고한 사람에게 바로 안 보인다. 한 사람이 한 번만 센다. 신고함에 남길 글을 돌려준다. */
export async function flagReport(me: string, id: string): Promise<{ author: string; text: string; first: boolean } | null> {
  const row = await kvGetJson<Row>(postKey(id));
  if (!row || row.kind !== "report" || row.author === me) return null;
  const mine = await readMine(me);
  const first = !mine.flagged.includes(id);
  if (first) {
    await kvSetJson(meKey(me), { ...mine, flagged: [...mine.flagged, id].slice(-KEEP_IDS) });
    await kvIncrBy(flagsKey(id), 1, KEEP_SECONDS);
  }
  return { author: row.author, text: row.text, first };
}

/** 이 글을 쓴 사람의 제보를 모두 안 보이게. 누구인지는 앱에 알리지 않는다. */
export async function muteAuthor(me: string, id: string): Promise<boolean> {
  const row = await kvGetJson<Row>(postKey(id));
  if (!row || row.kind !== "report" || row.author === me) return false;
  const mine = await readMine(me);
  if (!mine.muted.includes(row.author)) await kvSetJson(meKey(me), { ...mine, muted: [...mine.muted, row.author].slice(-KEEP_IDS) });
  return true;
}

export async function unmuteAll(me: string): Promise<void> {
  await kvSetJson(meKey(me), { ...(await readMine(me)), muted: [] });
}

// ── 운영자(/ops) ─────────────────────────────────────────────

export async function opsList(kind: NoticeKind, offset = 0): Promise<{ items: OpsNoticeItem[]; next: number | null }> {
  const { rows, flags, next } = await page(kind, offset);
  return {
    items: rows.map((row, index) => ({
      id: row.id,
      kind: row.kind,
      author: row.author,
      text: row.text,
      en: row.en ?? "",
      at: row.at,
      reply: row.reply ? { text: row.reply.text, en: row.reply.en ?? "", at: row.reply.at } : null,
      flags: flags[index]!,
      hidden: isHidden(row, flags[index]!),
    })),
    next,
  };
}

/** 답변 쓰기·고치기. 빈 글이면 답변을 지운다. */
export async function opsReply(id: string, text: string, en: string, now = Date.now()): Promise<boolean> {
  const row = await kvGetJson<Row>(postKey(id));
  if (!row || row.kind !== "report") return false;
  const next = { ...row };
  delete next.reply;
  if (text) next.reply = { text, at: now, ...(en ? { en } : {}) };
  await kvSetJson(postKey(id), next);
  return true;
}

export async function opsDelete(id: string): Promise<boolean> {
  const row = await kvGetJson<Row>(postKey(id));
  if (row) await remove(row);
  return row !== null;
}

/** 신고로 가려진 글을 다시 보이게. */
export async function opsShow(id: string): Promise<boolean> {
  const row = await kvGetJson<Row>(postKey(id));
  if (row) await kvSetJson(postKey(id), { ...row, cleared: true });
  return row !== null;
}

/** 계정을 지울 때: 그 사람의 제보와 차단·신고 표시. */
export async function forgetNoticeBoard(account: string): Promise<void> {
  const ids = (await kvZRevRange(byKey(account), 0, -1)).map((row) => row.member);
  for (const row of await kvGetJsonMany<Row>(ids.map(postKey))) if (row) await remove(row);
  await kvDelete([byKey(account), meKey(account)]);
}
