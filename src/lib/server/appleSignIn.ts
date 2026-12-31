import { createPublicKey, sign, verify, type JsonWebKey } from "node:crypto";
import type { SocialResult } from "./socialLogin.ts";

/**
 * Apple로 로그인(웹 방식 — iOS 앱도 시스템 로그인 창에서 같은 주소를 연다). 환경 변수:
 *   APPLE_SERVICES_ID      Services ID(client_id)
 *   APPLE_TEAM_ID          팀 ID
 *   APPLE_SIGNIN_KEY_ID    Sign in with Apple 키의 ID
 *   APPLE_SIGNIN_KEY       그 키(.p8) 내용 전체
 */

const ISSUER = "https://appleid.apple.com";
const env = (name: string) => process.env[name]?.trim() ?? "";

export function appleConfigured(): boolean {
  return ["APPLE_SERVICES_ID", "APPLE_TEAM_ID", "APPLE_SIGNIN_KEY_ID", "APPLE_SIGNIN_KEY"].every((name) => env(name));
}

/** 이름·이메일을 받으려면 애플은 form_post(콜백에 POST)만 허락한다. */
export function appleAuthorizeUrl(redirect: string, state: string): string {
  const query = new URLSearchParams({
    client_id: env("APPLE_SERVICES_ID"),
    redirect_uri: redirect,
    response_type: "code",
    response_mode: "form_post",
    state,
  });
  return `${ISSUER}/auth/authorize?${query}&scope=name%20email`;
}

const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** 애플이 요구하는 client_secret: 우리 키로 서명한 5분짜리 JWT. */
export function appleClientSecret(nowSeconds: number = Math.floor(Date.now() / 1000)): string {
  const body = `${part({ alg: "ES256", kid: env("APPLE_SIGNIN_KEY_ID") })}.${part({
    iss: env("APPLE_TEAM_ID"),
    iat: nowSeconds,
    exp: nowSeconds + 300,
    aud: ISSUER,
    sub: env("APPLE_SERVICES_ID"),
  })}`;
  // 환경 변수 칸에 한 줄로 붙이면 줄바꿈이 \n 글자로 남는다.
  const key = env("APPLE_SIGNIN_KEY").replace(/\\n/g, "\n");
  return `${body}.${sign("sha256", Buffer.from(body), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
}

function appleForm(values: Record<string, string>): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env("APPLE_SERVICES_ID"),
      client_secret: appleClientSecret(),
      ...values,
    }).toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  };
}

function claimsOf(token: string): Record<string, unknown> | null {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * 토큰 주소에서 TLS로 직접 받은 ID 토큰을 읽는다(그래서 서명은 다시 보지 않는다).
 * 이름은 토큰에 없고, 처음 동의할 때 한 번만 콜백 폼의 `user`로 온다.
 */
export function readAppleIdToken(
  token: string,
  user: string | null | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): SocialResult["identity"] | null {
  const claims = claimsOf(token);
  if (!claims || claims.iss !== ISSUER || claims.aud !== env("APPLE_SERVICES_ID")) return null;
  if (typeof claims.sub !== "string" || !/^[\w.]{5,100}$/.test(claims.sub)) return null;
  if (typeof claims.exp !== "number" || claims.exp < nowSeconds) return null;
  const verified = claims.email_verified === true || claims.email_verified === "true";
  return {
    kind: "apple",
    sub: claims.sub,
    email: verified && typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null,
    name: appleName(user),
  };
}

function appleName(user: string | null | undefined): string | null {
  try {
    const name = (JSON.parse(user ?? "") as { name?: { firstName?: string; lastName?: string } }).name;
    const first = name?.firstName?.trim() ?? "";
    const last = name?.lastName?.trim() ?? "";
    // 한국어·일본어·중국어 이름은 성이 먼저, 붙여 쓴다.
    const cjk = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(first + last);
    return (cjk ? last + first : `${first} ${last}`.trim()) || null;
  } catch {
    return null;
  }
}

export async function exchangeAppleCode(code: string, redirect: string, user?: string | null): Promise<SocialResult | null> {
  const response = await fetch(`${ISSUER}/auth/token`, appleForm({ grant_type: "authorization_code", code, redirect_uri: redirect }));
  if (!response.ok) throw new Error(`apple token ${response.status} ${(await response.text()).slice(0, 200)}`);
  const body = (await response.json()) as { id_token?: string; refresh_token?: string };
  const identity = readAppleIdToken(body.id_token ?? "", user);
  return identity && { identity, appleToken: body.refresh_token ?? null };
}

/** 계정을 지울 때 애플 쪽 연결도 끊는다(심사 지침 5.1.1(v)). */
export async function revokeApple(refreshToken: string): Promise<void> {
  if (!appleConfigured()) return;
  const response = await fetch(`${ISSUER}/auth/revoke`, appleForm({ token: refreshToken, token_type_hint: "refresh_token" }));
  if (!response.ok) console.error("[account] apple revoke", response.status);
}

export type AppleEvent = { type: string; sub: string };

/**
 * 애플이 보내는 계정 변경 알림(한국 개발자는 2026-01-01부터 필수). 누구나 부를 수 있는 주소라
 * 애플 공개 키로 서명을 확인한다. aud는 기본 앱 ID나 Services ID로 와서 보지 않는다 —
 * sub는 우리 팀에만 쓰이는 값이라 다른 팀의 알림은 어느 계정과도 맞지 않는다.
 */
export function readAppleEvent(payload: string, keys: (JsonWebKey & { kid?: string })[]): AppleEvent | null {
  try {
    const [head, body, signature] = payload.split(".");
    const { alg, kid } = JSON.parse(Buffer.from(head, "base64url").toString("utf8")) as { alg?: string; kid?: string };
    const jwk = keys.find((key) => key.kid === kid);
    if (alg !== "RS256" || !jwk) return null;
    const key = createPublicKey({ key: jwk, format: "jwk" });
    if (!verify("RSA-SHA256", Buffer.from(`${head}.${body}`), key, Buffer.from(signature, "base64url"))) return null;
    const claims = claimsOf(payload);
    if (claims?.iss !== ISSUER) return null;
    const event = (typeof claims.events === "string" ? JSON.parse(claims.events) : claims.events) as Partial<AppleEvent> | undefined;
    return typeof event?.type === "string" && typeof event.sub === "string" ? { type: event.type, sub: event.sub } : null;
  } catch {
    return null;
  }
}

export async function verifyAppleEvent(payload: string): Promise<AppleEvent | null> {
  const response = await fetch(`${ISSUER}/auth/keys`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`apple keys ${response.status}`);
  return readAppleEvent(payload, ((await response.json()) as { keys: (JsonWebKey & { kid?: string })[] }).keys);
}
