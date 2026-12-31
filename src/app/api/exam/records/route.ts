import type { NextRequest } from "next/server";
import { RECORD_LIMITS, type RecordsRequest } from "@/lib/exam/records";
import { accountFromRequest, readJsonBody } from "@/lib/server/accountRequest";
import { readAccount } from "@/lib/server/accountStore";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { forgetExamRecords, syncRecords } from "@/lib/server/examRecordStore";

export const dynamic = "force-dynamic";

/** 시험 기록을 계정과 맞춘다(server/examRecordStore.ts) — 로그인한 사람만. POST RecordsRequest → RecordsAnswer */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function POST(request: NextRequest) {
  const found = await accountFromRequest(request);
  if ("response" in found) return found.response;
  const { id } = found.account;
  const body = await readJsonBody<Partial<RecordsRequest>>(request, RECORD_LIMITS.request);
  if (!body || !body.have || typeof body.have !== "object" || !Array.isArray(body.rows)) return jsonWithCors(request, { error: "BAD_REQUEST" }, { status: 400 });
  // 다른 창에서 계정을 바꿨으면 앞 계정의 기록을 이 계정에 넣지 않는다.
  if (body.account !== id) return jsonWithCors(request, { error: "OTHER_ACCOUNT" }, { status: 409 });
  try {
    const answer = await syncRecords(id, body.have, body.rows);
    // 쓰는 사이 계정이 지워졌으면 남기지 않는다.
    if (body.rows.length && !(await readAccount(id))) await forgetExamRecords(id);
    return jsonWithCors(request, answer);
  } catch (error) {
    console.error("[exam/records]", error);
    return jsonWithCors(request, { error: "STORE_FAILED" }, { status: 503 });
  }
}
