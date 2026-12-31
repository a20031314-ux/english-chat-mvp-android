/** 지난 결과를 날짜 제목 아래로 묶는다. 받은 순서(새것부터) 그대로. */
export function byDay<T extends { at: number | string }>(list: readonly T[], locale: string): [string, T[]][] {
  const days: [string, T[]][] = [];
  for (const one of list) {
    const day = new Date(one.at).toLocaleDateString(locale, { month: "short", day: "numeric" });
    const last = days.at(-1);
    if (last?.[0] === day) last[1].push(one);
    else days.push([day, [one]]);
  }
  return days;
}
