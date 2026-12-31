import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SOCIAL_APP_RETURN, isSocialProvider, type SocialProvider } from "../account/shared.ts";
import { appleConfigured, exchangeAppleCode, appleAuthorizeUrl } from "./appleSignIn.ts";
import { purposeSecret } from "./authToken.ts";
import { kakaoAuthorizeUrl, kakaoConfigured, exchangeKakaoCode } from "./kakaoLogin.ts";
import { kvDelete, kvGetJson, kvSetJson } from "./kv.ts";
import type { LoginIdentity } from "./accountStore.ts";

/**
 * 카카오·애플 로그인의 공통 흐름 — 웹·안드로이드·iOS가 같은 길.
 *
 *   start    앱이 부름 → 비밀 값(verifier)과 열 주소(go)를 받는다. verifier는 그 기기에만 남는다.
 *   go       브라우저가 열림 → 카카오·애플 로그인 화면으로.
 *   callback 카카오·애플이 돌려보냄 → 서버가 신원을 확인해 5분짜리 표로 두고, 표 번호만 앱에 돌려준다
 *            (웹은 `/?login=…`, 앱은 `languagebank://login?login=…`).
 *   finish   앱이 표 번호와 verifier를 같이 냄 → 로그인. 표 번호만 훔치거나(다른 앱이 주소를 가로챔),
 *            남의 표를 내 브라우저에 밀어 넣어도 verifier가 맞지 않아 로그인되지 않는다.
 *
 * 진행 중인 것은 서명한 글(state)에 담아 서버에 따로 두지 않는다.
 */

const PUBLIC_BASE = "https://www.languagebank.net";
const STATE_MAX_AGE_MS = 15 * 60 * 1000;
const TICKET_TTL_SECONDS = 5 * 60;

/** 로그인 뒤 돌아갈 수 있는 웹 주소. 여기 없으면 본 사이트로. */
const WEB_RETURNS = [PUBLIC_BASE, "https://english-chat-mvp.vercel.app"];

export function socialProviders(): Record<SocialProvider, boolean> {
  return { kakao: kakaoConfigured(), apple: appleConfigured() };
}

/** 콘솔에 등록하는 주소의 앞부분 — 어느 주소로 부르든 하나. 로컬에서만 그 주소 그대로. */
export function socialBase(requestUrl: string): string {
  const url = new URL(requestUrl);
  return isLocal(url.hostname) ? url.origin : PUBLIC_BASE;
}

function isLocal(hostname: string): boolean {
  return process.env.NODE_ENV !== "production" && (hostname === "localhost" || hostname === "127.0.0.1");
}

export function callbackUrl(base: string, provider: SocialProvider): string {
  return `${base}/api/account/social/callback/${provider}`;
}

/** 돌아갈 곳: "app"이면 앱, 아니면 허용한 웹 주소의 첫 화면. */
export function returnTarget(value: unknown): string {
  if (value === "app") return SOCIAL_APP_RETURN;
  if (typeof value === "string") {
    if (WEB_RETURNS.includes(value)) return `${value}/`;
    try {
      const url = new URL(value);
      if (isLocal(url.hostname)) return `${url.origin}/`;
    } catch {
      // 주소가 아니면 본 사이트로.
    }
  }
  return `${PUBLIC_BASE}/`;
}

export type SocialState = { provider: SocialProvider; challenge: string; back: string; at: number };

export function challengeOf(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

function mac(body: string): Buffer | null {
  const key = purposeSecret("socialLogin");
  return key ? createHmac("sha256", key).update(body).digest() : null;
}

export function signState(state: SocialState): string | null {
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  const signature = mac(body);
  return signature && `${body}.${signature.toString("base64url")}`;
}

export function readState(value: unknown, now: number = Date.now()): SocialState | null {
  if (typeof value !== "string" || value.length > 1000) return null;
  const [body, signature] = value.split(".");
  const expected = mac(body);
  if (!signature || !expected) return null;
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const state = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SocialState;
    return isSocialProvider(state.provider) && now - state.at <= STATE_MAX_AGE_MS ? state : null;
  } catch {
    return null;
  }
}

export function startSocialLogin(
  provider: SocialProvider,
  back: string,
  base: string,
  now: number = Date.now(),
): { url: string; verifier: string } | null {
  const verifier = randomBytes(32).toString("base64url");
  const state = signState({ provider, challenge: challengeOf(verifier), back, at: now });
  if (!state) return null;
  const query = new URLSearchParams({ state });
  // 안드로이드 플러그인은 여는 주소의 redirect_uri를 보고 돌아온 주소를 알아본다.
  if (back === SOCIAL_APP_RETURN) query.set("redirect_uri", back);
  return { url: `${base}/api/account/social/go?${query}`, verifier };
}

export function authorizeUrl(state: SocialState, signed: string, base: string): string {
  const redirect = callbackUrl(base, state.provider);
  return state.provider === "kakao" ? kakaoAuthorizeUrl(redirect, signed) : appleAuthorizeUrl(redirect, signed);
}

/** 확인된 신원. appleToken은 계정을 지울 때 애플 연결을 끊는 데 쓴다. */
export type SocialResult = { identity: LoginIdentity; appleToken?: string | null };

export async function identify(
  provider: SocialProvider,
  code: string,
  base: string,
  appleUser?: string | null,
): Promise<SocialResult | null> {
  const redirect = callbackUrl(base, provider);
  try {
    return provider === "kakao" ? await exchangeKakaoCode(code, redirect) : await exchangeAppleCode(code, redirect, appleUser);
  } catch (error) {
    console.error(`[account] ${provider} login failed`, error);
    return null;
  }
}

type Ticket = SocialResult & { challenge: string };
const ticketKey = (id: string) => `account:v1:ticket:${id}`;

export async function issueTicket(result: SocialResult, challenge: string): Promise<string> {
  const id = randomBytes(24).toString("base64url");
  await kvSetJson(ticketKey(id), { ...result, challenge } satisfies Ticket, TICKET_TTL_SECONDS);
  return id;
}

/** 표는 한 번만 쓴다 — verifier가 틀려도 버린다. */
export async function redeemTicket(id: unknown, verifier: unknown): Promise<SocialResult | null> {
  if (typeof id !== "string" || !/^[\w-]{32}$/.test(id) || typeof verifier !== "string" || verifier.length > 100) return null;
  const ticket = await kvGetJson<Ticket>(ticketKey(id));
  if (!ticket) return null;
  await kvDelete([ticketKey(id)]);
  return ticket.challenge === challengeOf(verifier) ? ticket : null;
}

export function backWith(back: string, params: Record<string, string>): string {
  return `${back}?${new URLSearchParams(params)}`;
}
