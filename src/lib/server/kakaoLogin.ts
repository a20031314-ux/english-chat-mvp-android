import type { SocialResult } from "./socialLogin.ts";

/**
 * 카카오 로그인(REST API). 환경 변수:
 *   KAKAO_REST_API_KEY   앱 → 플랫폼 키 → REST API 키
 *   KAKAO_CLIENT_SECRET  같은 키의 클라이언트 시크릿(콘솔 기본값이 켜짐)
 *   KAKAO_ADMIN_KEY      계정을 지울 때 카카오 연결 끊기에만 씀(없으면 그 단계만 건너뜀)
 */

const env = (name: string) => process.env[name]?.trim() ?? "";
const FORM = "application/x-www-form-urlencoded;charset=utf-8";

export function kakaoConfigured(): boolean {
  return Boolean(env("KAKAO_REST_API_KEY") && env("KAKAO_CLIENT_SECRET"));
}

/** scope는 넘기지 않는다 — 콘솔에서 켠 동의항목만 묻는다(안 켠 것을 넘기면 카카오가 오류를 낸다). */
export function kakaoAuthorizeUrl(redirect: string, state: string): string {
  return `https://kauth.kakao.com/oauth/authorize?${new URLSearchParams({
    client_id: env("KAKAO_REST_API_KEY"),
    redirect_uri: redirect,
    response_type: "code",
    state,
  })}`;
}

type KakaoUser = {
  id?: unknown;
  kakao_account?: {
    email?: unknown;
    is_email_valid?: unknown;
    is_email_verified?: unknown;
    profile?: { nickname?: unknown };
  };
};

/** 카카오 답에서 신원만. 이메일은 카카오가 확인한 것만 쓴다(같은 이메일의 계정과 이어지므로). */
export function readKakaoUser(user: KakaoUser): SocialResult | null {
  if (typeof user.id !== "number" && typeof user.id !== "string") return null;
  const sub = String(user.id);
  if (!/^\d{1,20}$/.test(sub)) return null;
  const account = user.kakao_account;
  const verified = account?.is_email_valid === true && account.is_email_verified === true;
  return {
    identity: {
      kind: "kakao",
      sub,
      email: verified && typeof account.email === "string" ? account.email.trim().toLowerCase() : null,
      name: typeof account?.profile?.nickname === "string" ? account.profile.nickname : null,
    },
  };
}

export async function exchangeKakaoCode(code: string, redirect: string): Promise<SocialResult | null> {
  const token = await fetch("https://kauth.kakao.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": FORM },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: env("KAKAO_REST_API_KEY"),
      client_secret: env("KAKAO_CLIENT_SECRET"),
      redirect_uri: redirect,
      code,
    }).toString(),
    cache: "no-store",
  });
  if (!token.ok) throw new Error(`kakao token ${token.status} ${(await token.text()).slice(0, 200)}`);
  const { access_token: accessToken } = (await token.json()) as { access_token?: string };
  const user = await fetch("https://kapi.kakao.com/v2/user/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!user.ok) throw new Error(`kakao user ${user.status}`);
  return readKakaoUser((await user.json()) as KakaoUser);
}

/** 계정을 지울 때 카카오 쪽 연결도 끊는다. */
export async function unlinkKakao(id: string): Promise<void> {
  const adminKey = env("KAKAO_ADMIN_KEY");
  if (!adminKey) return;
  const response = await fetch("https://kapi.kakao.com/v1/user/unlink", {
    method: "POST",
    headers: { "Content-Type": FORM, Authorization: `KakaoAK ${adminKey}` },
    body: new URLSearchParams({ target_id_type: "user_id", target_id: id }).toString(),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) console.error("[account] kakao unlink", response.status);
}
