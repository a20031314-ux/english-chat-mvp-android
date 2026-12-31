import { NextRequest } from "next/server";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { authDisabled, loginResponse, readJsonBody } from "@/lib/server/accountRequest";
import { findOrCreateAccount, saveAppleToken } from "@/lib/server/accountStore";
import { requestUserId } from "@/lib/server/premiumRequest";
import { redeemTicket } from "@/lib/server/socialLogin";

export const dynamic = "force-dynamic";

/**
 * 카카오·애플 로그인 마무리.
 *
 * POST { ticket, verifier } → { token, account, created } | { error: SOCIAL_INVALID }
 */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function POST(request: NextRequest) {
  const disabled = authDisabled(request);
  if (disabled) return disabled;
  const body = await readJsonBody<{ ticket?: unknown; verifier?: unknown }>(request, 2_000);
  const result = await redeemTicket(body?.ticket, body?.verifier);
  if (!result) return jsonWithCors(request, { error: "SOCIAL_INVALID" }, { status: 401 });
  const { account, created } = await findOrCreateAccount(result.identity, requestUserId(request));
  if (result.appleToken) await saveAppleToken(account.id, result.appleToken);
  return loginResponse(request, account, created);
}
