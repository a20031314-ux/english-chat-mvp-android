/** 문장 고치기에서 고친 줄 — 학습 언어마다 마지막 몇 줄, 이 폰에만(서버에 문장을 남기지 않음). */
export type FixedLine = {
  id: string;
  /** 내가 쓴 줄. */
  text: string;
  /** 고침 있음 · 고칠 곳 없음 · 편한 말로 쓴 줄을 학습 언어로. */
  kind: "fixed" | "clean" | "say";
  /** 고친 줄(clean이면 내 줄 그대로). */
  better: string;
  note?: string;
  natural?: string;
  naturalNote?: string;
};

export const KEPT_LINES = 50;
export const fixedLinesKey = (language: string) => `fixedLines.v1.${language}`;

function isLine(value: unknown): value is FixedLine {
  if (!value || typeof value !== "object") return false;
  const one = value as Record<string, unknown>;
  return typeof one.id === "string" && typeof one.text === "string" && typeof one.better === "string" && (one.kind === "fixed" || one.kind === "clean" || one.kind === "say");
}

export function readFixedLines(language: string): FixedLine[] {
  try {
    const parsed = JSON.parse(globalThis.localStorage?.getItem(fixedLinesKey(language)) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter(isLine).slice(0, KEPT_LINES) : [];
  } catch {
    return [];
  }
}

/** 새 줄은 맨 위, 같은 문장은 한 번만. */
export function withFixedLine(lines: readonly FixedLine[], line: FixedLine): FixedLine[] {
  return [line, ...lines.filter((one) => one.text !== line.text)].slice(0, KEPT_LINES);
}

export function writeFixedLines(language: string, lines: readonly FixedLine[]): void {
  try {
    globalThis.localStorage?.setItem(fixedLinesKey(language), JSON.stringify(lines));
  } catch {
    // 못 쓰면 이번 화면에만.
  }
}
