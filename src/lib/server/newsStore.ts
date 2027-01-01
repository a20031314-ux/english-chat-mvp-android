/**
 * 읽기 탭 뉴스(Global Voices, server/newsMake.ts가 만듦)의 저장소 — 앱이 읽는 목록과 글, 운영자가 내리고 멈추는 것.
 */
import type { Piece, Work } from "../reading/reading.ts";
import { droppedWords } from "./wordGrowStore.ts";
import { kvDelete, kvGetJson, kvSetJson } from "./kv.ts";

/** 열 편을 다 읽고 나서 true로 — 그때부터 하루 한 편씩 보인다. */
export const NEWS_OPEN = false;
/** 앱에 내주는 뉴스 수. 더 오래된 것은 목록에서 빠진다. */
const KEEP = 400;

export const LIST = "news:v1:list";
const GONE = "news:v1:gone";
export const OFF = "news:v1:off";
/** 시험 열 편에 든 호출 수와 토큰 — 한 편 비용을 재려고. */
export const SPENT = "news:v1:spent";
export const PROBE = "news:v1:probe";
/** 예약 작업이 마지막으로 돈 때와 결과 — 기사가 안 생길 때 불리지 않은 것인지 실패한 것인지 가르려고. */
const LAST = "news:v1:last";
export const noteRun = (result: object) => kvSetJson(LAST, { at: new Date().toISOString(), ...result });
export const pieceKey = (id: string) => `news:v1:piece:${id}`;

/** 저장한 기사 — 앱에 보이는 Work와 점검에만 쓰는 것. */
export type Row = { work: Work; gv: number; modified: string; hash: string; places: string[]; /** 이 기사에서 사전에 더한 말(wordGrow.ts). 아직 안 봤으면 없음. */ grown?: string[] };
export type Gone = { gv: number; why: string; at: string };

export const list = async (): Promise<Row[]> => (await kvGetJson<Row[]>(LIST)) ?? [];
export const gone = async (): Promise<Gone[]> => (await kvGetJson<Gone[]>(GONE)) ?? [];
export const drop = async (gv: number, why: string) => kvSetJson(GONE, [...(await gone()).filter((one) => one.gv !== gv), { gv, why, at: new Date().toISOString() }]);

export const publicNews = async (): Promise<Work[]> => (NEWS_OPEN ? (await list()).slice(0, KEEP).map((row) => row.work) : []);
export async function newsPiece(id: string): Promise<Piece | null> {
  if (!NEWS_OPEN || !/^gv\d+-\d+$/.test(id)) return null;
  return kvGetJson<Piece>(pieceKey(id));
}
/** 시험으로 만든 것 전부 — 켜기 전에 읽어 보려고. 켠 뒤에는 없다. */
export async function newsTrial() {
  if (NEWS_OPEN) return null;
  const rows = await list();
  const pieces = await Promise.all(rows.flatMap(({ work }) => work.parts.map((_, index) => kvGetJson<Piece>(pieceKey(`${work.id}-${index + 1}`)))));
  return { works: rows.map((row) => row.work), pieces, gone: await gone(), probe: await kvGetJson(PROBE), spent: await kvGetJson(SPENT), last: await kvGetJson(LAST) };
}
export async function opsNews() {
  const dropped = await droppedWords();
  return { off: Boolean(await kvGetJson(OFF)), open: NEWS_OPEN, works: (await list()).map(({ work, grown }) => ({ id: work.id, title: work.title, date: work.date, added: work.added, url: work.url, grown: grown?.filter((one) => !dropped.includes(one)) })), gone: (await gone()).slice(-30).reverse() };
}
export const switchNews = (off: boolean) => (off ? kvSetJson(OFF, 1) : kvDelete([OFF]));
/** 글 내리기 — 번호를 남겨 자동 작업이 다시 올리지 않는다. again이면(원문이 고쳐짐) 다시 만들 수 있게 남기지 않는다. */
export async function removeNews(id: string, why: string, again = false): Promise<boolean> {
  const rows = await list();
  const row = rows.find((one) => one.work.id === id);
  if (!row) return false;
  if (!again) await drop(row.gv, why);
  await kvSetJson(LIST, rows.filter((one) => one !== row));
  await kvDelete(row.work.parts.map((_, index) => pieceKey(`${id}-${index + 1}`)));
  return true;
}
