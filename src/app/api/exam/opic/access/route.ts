import type { NextRequest } from "next/server";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { opicAccess } from "@/lib/server/opicAccess";
import { resolveRequestEntitlement } from "@/lib/server/premiumRequest";

/** 오픽 분석을 지금 받을 수 있나 — 요금의 남은 몫과 광고로 받는 길(server/opicAccess.ts). */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function GET(request: NextRequest) {
  return jsonWithCors(request, await opicAccess(await resolveRequestEntitlement(request)));
}
