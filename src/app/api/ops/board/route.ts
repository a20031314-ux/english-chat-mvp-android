import { NextRequest } from "next/server";
import { isNoticeId, NOTICE_TEXT_MAX } from "@/lib/noticeBoard";
import { cleanBoardText } from "@/lib/rooms/board";
import { jsonWithCors } from "@/lib/server/cors";
import { opsDelete, opsList, opsReply, opsShow, writeNotice } from "@/lib/server/noticeBoardStore";
import { canOperate } from "@/lib/server/opsStore";

export const dynamic = "force-dynamic";

/**
 * 공지·제보 게시판의 운영자 쪽(페이지 /ops "게시판"). 헤더 `x-ops-key` — 신고함(api/ops/reports)과 같은 키.
 *
 *   list { kind: "notice"|"report", offset? } → { items, next }
 *   notice { text, en? } · reply { id, text, en? }(빈 글이면 답변 지움) · delete { id } · show { id }(신고로 가려진 글 다시 보이기)
 */
const bad = (request: NextRequest, error: string, status = 400) => jsonWithCors(request, { error }, { status });

export async function POST(request: NextRequest) {
  if (!canOperate(request.headers.get("x-ops-key"))) return bad(request, "NO_KEY", 403);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return bad(request, "Invalid JSON");
  }
  const { action, id } = body;
  const text = cleanBoardText(body.text, NOTICE_TEXT_MAX);
  const en = cleanBoardText(body.en, NOTICE_TEXT_MAX);
  if (action === "list") {
    const offset = Number.isInteger(body.offset) ? Math.max(0, body.offset as number) : 0;
    return jsonWithCors(request, await opsList(body.kind === "notice" ? "notice" : "report", offset));
  }
  if (action === "notice") {
    if (!text) return bad(request, "EMPTY");
    return jsonWithCors(request, { id: await writeNotice(text, en) });
  }
  if (!isNoticeId(id)) return bad(request, "BAD_ID");
  const done =
    action === "reply" ? await opsReply(id, text, en) : action === "delete" ? await opsDelete(id) : action === "show" ? await opsShow(id) : null;
  if (done === null) return bad(request, "UNKNOWN_ACTION");
  return done ? jsonWithCors(request, { ok: true }) : bad(request, "NOT_FOUND", 404);
}
