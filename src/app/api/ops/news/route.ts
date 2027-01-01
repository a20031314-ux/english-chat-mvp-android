import { NextRequest } from "next/server";
import { jsonWithCors } from "@/lib/server/cors";
import { opsNews, removeNews, switchNews } from "@/lib/server/newsStore";
import { dropGrown } from "@/lib/server/wordGrowStore";
import { canOperate } from "@/lib/server/opsStore";

export const dynamic = "force-dynamic";

/** 읽기 탭 뉴스의 운영자 쪽(페이지 /ops "뉴스"). 헤더 `x-ops-key`. list · remove { id } · dropWord { word } · switch { off } → 지금 목록. */
export async function POST(request: NextRequest) {
  const bad = (error: string, status = 400) => jsonWithCors(request, { error }, { status });
  if (!canOperate(request.headers.get("x-ops-key"))) return bad("NO_KEY", 403);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return bad("Invalid JSON");
  }
  if (body.action === "remove") {
    if (typeof body.id !== "string" || !(await removeNews(body.id, "removed in /ops"))) return bad("NOT_FOUND", 404);
  } else if (body.action === "dropWord") {
    if (typeof body.word !== "string" || !body.word) return bad("NOT_FOUND", 404);
    await dropGrown(body.word);
  } else if (body.action === "switch") await switchNews(body.off === true);
  else if (body.action !== "list") return bad("UNKNOWN_ACTION");
  return jsonWithCors(request, await opsNews());
}
