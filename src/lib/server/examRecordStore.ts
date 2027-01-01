import { compareRecords, isRecordKey, isStudiedKey, RECORD_LIMITS, type RecordIndex, type RecordRow, type RecordsAnswer } from "../exam/records.ts";
import { joinStudied } from "../studied.ts";
import { kvDelete, kvHashChange, kvHashStrings } from "./kv.ts";

/**
 * 계정에 저장하는 시험 기록(사용자 2026-12-31 "다 저장해줘") — 푼 문제, 오픽 결과(답의 글·분석), 내 스크립트, 영상 학습에서 본 영상, 저장한 단어, 한 번 학습한 것과 때. 녹음은 없다. 줄 종류는 exam/records.ts.
 *
 *   exam:v1:at:<계정>    해시 — 열쇠 → 바뀐 때(지웠으면 음수)
 *   exam:v1:row:<계정>   해시 — 열쇠 → 값(JSON)
 *
 * 줄마다 칸 하나라 두 기기가 같이 써도 서로 다른 줄을 덮지 않는다. 계정을 지우면 바로 지운다.
 * 학습 id가 아니라 계정으로 묶는다 — 한 폰에서 만든 두 계정은 학습 id가 같을 수 있다.
 */
const atKey = (account: string) => `exam:v1:at:${account}`;
const rowKey = (account: string) => `exam:v1:row:${account}`;

const DAY = 24 * 60 * 60 * 1000;
/** 한 번에 내주는 글자 수와, 크기를 모르고 한꺼번에 읽는 줄 수. */
const GIVE = 1_000_000;
const READ_AT_ONCE = 5;

const cleanAt = (at: unknown, now: number): at is number => typeof at === "number" && Number.isSafeInteger(at) && at !== 0 && Math.abs(at) <= now + DAY;

/** 이 기기가 가진 것과 맞춘다. 저장소에 못 닿으면 던진다 — 저장했다고 하지 않는다. */
export async function syncRecords(account: string, have: RecordIndex, rows: readonly RecordRow[], now = Date.now()): Promise<RecordsAnswer> {
  const index: RecordIndex = Object.fromEntries(Object.entries(await kvHashStrings(atKey(account))).map(([key, at]) => [key, Number(at)]));
  const mine: RecordIndex = Object.fromEntries(Object.entries(have).filter(([key, at]) => isRecordKey(key) && cleanAt(at, now)));

  const setAt: Record<string, string> = {};
  const setRow: Record<string, string> = {};
  let count = Object.keys(index).length;
  const merging = rows.filter((row) => isRecordKey(row?.key) && isStudiedKey(row.key) && (index[row.key] ?? 0) > 0).map((row) => row.key);
  const before = await kvHashStrings(rowKey(account), merging);
  for (const row of rows) {
    if (!isRecordKey(row?.key) || !cleanAt(row.at, now) || row.at < 0 || !row.value || typeof row.value !== "object") continue;
    if (row.at <= Math.abs(index[row.key] ?? 0)) continue;
    // 한 번 학습한 것은 덮지 않고 합친다. 보낸 것과 달라졌으면 조금 늦은 때로 두어 그 기기가 다시 받게.
    const value = isStudiedKey(row.key) ? joinStudied(before[row.key] === undefined ? null : JSON.parse(before[row.key]!), row.value) : row.value;
    const more = isStudiedKey(row.key) && Object.entries(value).some(([id, span]) => String((row.value as Record<string, unknown>)[id]) !== String(span));
    const at = more ? row.at + 1 : row.at;
    const text = JSON.stringify(value);
    if (text.length > RECORD_LIMITS.row) continue;
    if (!(row.key in index) && ++count > RECORD_LIMITS.keys) continue;
    index[row.key] = at;
    setAt[row.key] = String(at);
    setRow[row.key] = text;
  }
  const { drop } = compareRecords(index, mine);
  for (const key of drop) {
    index[key] = mine[key]!;
    setAt[key] = String(mine[key]);
    delete setRow[key];
  }
  if (Object.keys(setAt).length) await kvHashChange([{ key: rowKey(account), set: setRow, remove: drop }, { key: atKey(account), set: setAt }]);

  const { give, gone, want } = compareRecords(index, mine);
  const out: RecordRow[] = gone.map((key) => ({ key, at: index[key]!, value: null }));
  let size = 0;
  let next = 0;
  while (next < give.length && size < GIVE) {
    const keys = give.slice(next, next + READ_AT_ONCE);
    next += keys.length;
    const values = await kvHashStrings(rowKey(account), keys);
    for (const key of keys) {
      const text = values[key];
      if (text === undefined) continue;
      out.push({ key, at: index[key]!, value: JSON.parse(text) as unknown });
      size += text.length;
    }
  }
  return { give: out, want, more: next < give.length };
}

export async function forgetExamRecords(account: string): Promise<void> {
  await kvDelete([atKey(account), rowKey(account)]);
}
