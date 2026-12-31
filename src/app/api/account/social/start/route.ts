import { NextRequest } from "next/server";
import { corsPreflightResponse, jsonWithCors } from "@/lib/server/cors";
import { authDisabled, readJsonBody } from "@/lib/server/accountRequest";
import { returnTarget, socialBase, socialProviders, startSocialLogin } from "@/lib/server/socialLogin";
import { isSocialProvider } from "@/lib/account/shared";

export const dynamic = "force-dynamic";

/**
 * 카카오·애플 로그인 시작(흐름은 server/socialLogin.ts).
 *
 * POST { provider, back: "app" | 웹 주소 } → { url, verifier } | { error: SOCIAL_DISABLED }
 */
export async function OPTIONS(request: NextRequest) {
  return corsPreflightResponse(request);
}

export async function POST(request: NextRequest) {
  const disabled = authDisabled(request);
  if (disabled) return disabled;
  const body = await readJsonBody<{ provider?: unknown; back?: unknown }>(request, 2_000);
  const provider = body?.provider;
  const started =
    isSocialProvider(provider) && socialProviders()[provider]
      ? startSocialLogin(provider, returnTarget(body?.back), socialBase(request.url))
      : null;
  return started ? jsonWithCors(request, started) : jsonWithCors(request, { error: "SOCIAL_DISABLED" }, { status: 503 });
}
