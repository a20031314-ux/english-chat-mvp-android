/**
 * 기록을 계정과 맞추는 규칙 — 앱과 서버가 같이 쓴다(순수 모듈).
 *
 * 한 줄 = 열쇠 하나: 푼 문제 `q:<시험>:<문제>`, 목표 범위에서 익힌 정도 `p:<시험>:<항목>`과 단어 `k:<시험>:<묶음>`, 내 스크립트 `s:<id>`, 오픽 결과 `a:<id>`,
 * 영상 회화에서 본 영상 `v:<영상>`과 이어 볼 자리 `v:now`, 저장한 단어 `w:<언어>.<단어 해시>`, 내 튜터 `t:<id>`, 읽기에서 다 읽은 글 `r:<글>`과 읽던 자리 `r:now`, 통화 기록(글) `c:<id>`, 한 번 학습한 것과 때 `d:<종류>.<언어>.<몇째 묶음>`.
 * `d:`만은 늦은 쪽이 남지 않고 두 벌을 합친다(studied.ts joinStudied) — 서로 다른 것을 학습한 두 기기가 덮지 않게.
 * 새로 저장할 것이 생기면 저장소를 새로 만들지 않고 여기 종류를 더한다.
 * 줄마다 마지막으로 바뀐 때(at)를 두고 늦은 쪽이 남는다. 지운 것은 at을 음수로 — 다른 기기에서 되살아나지 않게.
 */
export type RecordRow = { key: string; at: number; value: unknown };
/** 열쇠 → 바뀐 때(지웠으면 음수). */
export type RecordIndex = Record<string, number>;
export type RecordsRequest = { account: string; have: RecordIndex; rows: RecordRow[] };
/** give: 받을 줄(지운 줄은 at이 음수), want: 보낼 열쇠, more: 받을 것이 더 있음. */
export type RecordsAnswer = { give: RecordRow[]; want: string[]; more: boolean };

/** 한 줄의 글자 수 · 한 번에 싣는 글자 수 · 요청 전체 · 계정 하나의 줄 수. */
export const RECORD_LIMITS = { row: 400_000, batch: 500_000, request: 1_200_000, keys: 5000 } as const;

export const isRecordKey = (key: string): boolean => /^([qpk]:(toeic|toefl)|[savwtrdc]):[\w.-]{1,60}$/.test(key);
/** 늦은 쪽이 남지 않고 두 벌을 합치는 줄. */
export const isStudiedKey = (key: string): boolean => key.startsWith("d:");

/** 어느 쪽이 새것인지. drop은 서버에서도 지울 것(이 기기에서 지움). */
export function compareRecords(server: RecordIndex, have: RecordIndex): { give: string[]; gone: string[]; want: string[]; drop: string[] } {
  const give: string[] = [];
  const gone: string[] = [];
  for (const [key, at] of Object.entries(server)) {
    const mine = have[key] ?? 0;
    if (Math.abs(at) <= Math.abs(mine)) continue;
    if (at > 0) give.push(key);
    else if (mine > 0) gone.push(key);
  }
  const want: string[] = [];
  const drop: string[] = [];
  for (const [key, at] of Object.entries(have)) {
    const theirs = server[key] ?? 0;
    if (Math.abs(at) <= Math.abs(theirs)) continue;
    if (at > 0) want.push(key);
    else if (theirs > 0) drop.push(key);
  }
  return { give, gone, want, drop };
}
