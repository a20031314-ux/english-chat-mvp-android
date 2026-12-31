import { NextRequest } from "next/server";
import { isNoticeId } from "@/lib/noticeBoard";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { deleteMyReport, flagReport, latestNoticeAt, listNotices, muteAuthor, unmuteAll } from "@/lib/server/noticeBoardStore";
import { requestAuth } from "@/lib/server/premiumRequest";
import { addReport } from "@/lib/server/socialStore";

export const dynamic = "force-dynamic";

/**
 * 공지·제보 게시판(lib/noticeBoard.ts). 읽기는 로그인 없이. 제보 쓰기는 /api/feedback(public), 운영자 쪽은 /api/ops/board.
 *
 *   GET                              → { latest }  가장 새 공지의 시각(상단 점)
 *   POST list { ui, offset? }        → NoticeList
 *        delete { id }               → 내 제보만
 *        flag { id, reason }         → 신고(운영자 신고함에도 남음), 나에게 바로 안 보임
 *        mute { id } · unmuteAll     → 그 글을 쓴 사람의 제보를 나에게 안 보이게 · 모두 풀기
 */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

const bad = (request: NextRequest, error: string, status = 400) => jsonWithCors(request, { error }, { status });

export async function GET(request: NextRequest) {
  return jsonWithCors(request, { latest: await latestNoticeAt() });
}

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return bad(request, "Invalid JSON");
  }
  const me = requestAuth(request)?.accountId ?? null;
  const { action, id } = body;
  if (action === "list") {
    const offset = Number.isInteger(body.offset) ? Math.max(0, body.offset as number) : 0;
    return jsonWithCors(request, await listNotices(me, typeof body.ui === "string" ? body.ui.slice(0, 10) : "en", offset));
  }

  if (!me) return bad(request, "SIGNED_OUT", 401);
  if (action === "unmuteAll") {
    await unmuteAll(me);
    return jsonWithCors(request, { ok: true });
  }
  if (!isNoticeId(id)) return bad(request, "BAD_ID");
  if (action === "delete") {
    return (await deleteMyReport(me, id)) ? jsonWithCors(request, { ok: true }) : bad(request, "NOT_FOUND", 404);
  }
  if (action === "mute") {
    return (await muteAuthor(me, id)) ? jsonWithCors(request, { ok: true }) : bad(request, "NOT_FOUND", 404);
  }
  if (action === "flag") {
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 300) : "";
    if (!reason) return bad(request, "NO_REASON");
    const found = await flagReport(me, id);
    if (!found) return bad(request, "NOT_FOUND", 404);
    if (found.first) {
      await addReport({
        at: new Date().toISOString(),
        reporter: me,
        target: found.author,
        reason,
        roomId: null,
        lines: [`notice-board:${id}`, found.text.slice(0, 300)],
      });
    }
    return jsonWithCors(request, { ok: true });
  }
  return bad(request, "UNKNOWN_ACTION");
}
