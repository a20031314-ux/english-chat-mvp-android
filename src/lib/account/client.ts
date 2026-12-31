import type { ProfileFacts, ProfileShow } from "./profileFacts";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { googleLoginAvailable, socialLoginOffer } from "@/lib/platform";
import { apiUrl } from "@/lib/apiBase";
import {
  entitlementHeaders,
  linkBillingAccount,
  unlinkBillingAccount,
} from "@/lib/billing/billingService";
import { clearSession, readAuthToken, saveAccount, saveSession } from "./session";
import { clearInvitePass } from "@/lib/invite/client";
import { SOCIAL_APP_RETURN, type AuthConfig, type LoginResult, type PublicAccount, type SocialProvider } from "./shared";

/**
 * 앱 쪽 로그인·프로필 요청. 화면은 components/account/.
 *
 * 로그인에 성공하면: 토큰 저장 → RevenueCat 계정 로그인 → 앱을 다시 연다.
 * 다시 여는 이유는 지도·내 표현·한도 같은 서버 기록을 읽는 화면이 많아서,
 * 하나하나 새로 읽게 하기보다 처음부터 계정 기록으로 그리는 게 확실하기 때문.
 */

export type AccountError =
  | "INVALID_EMAIL"
  | "RATE_LIMITED"
  | "SEND_FAILED"
  | "WRONG_CODE"
  | "CODE_EXPIRED"
  | "TOO_MANY_TRIES"
  | "SOCIAL_CANCELLED"
  | "SOCIAL_FAILED"
  | "PHOTO_INVALID"
  | "USERNAME_INVALID"
  | "USERNAME_TAKEN"
  | "PASSWORD_WEAK"
  | "WRONG_PASSWORD"
  | "SIGNED_OUT"
  | "NETWORK";

export class AccountRequestError extends Error {
  /** detail: 화면 아래 작게 보여 줄 원인(소셜 로그인 실패를 기기에서 가려내려고). provider: 어디 로그인이었는지. */
  constructor(readonly code: AccountError, readonly detail = "", readonly provider: SocialProvider | "google" | null = null) {
    super(code);
  }
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), {
      method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
      headers: { "Content-Type": "application/json", ...entitlementHeaders() },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new AccountRequestError("NETWORK");
  }
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    const code = data.error;
    if (code === "ACCOUNT_GONE" || code === "SIGNED_OUT") throw new AccountRequestError("SIGNED_OUT");
    if (code === "GOOGLE_INVALID" || code === "GOOGLE_DISABLED") throw new AccountRequestError("SOCIAL_FAILED", `server ${code}`, "google");
    if (code === "SOCIAL_INVALID" || code === "SOCIAL_DISABLED") throw new AccountRequestError("SOCIAL_FAILED", `server ${code}`);
    const known: AccountError[] = [
      "INVALID_EMAIL", "RATE_LIMITED", "SEND_FAILED", "WRONG_CODE", "CODE_EXPIRED", "TOO_MANY_TRIES", "PHOTO_INVALID",
      "USERNAME_INVALID", "USERNAME_TAKEN", "PASSWORD_WEAK", "WRONG_PASSWORD",
    ];
    throw new AccountRequestError(known.includes(code as AccountError) ? (code as AccountError) : "NETWORK");
  }
  return data;
}

let configPromise: Promise<AuthConfig> | null = null;

/**
 * 서버가 켜 둔 로그인 방식 가운데 이 기기에서 되는 것(플랫폼마다 다른 것은 `lib/platform.ts`).
 */
export function fetchAuthConfig(): Promise<AuthConfig> {
  configPromise ??= call<AuthConfig>("/api/account/config")
    .then((config) => ({
      googleClientId: googleLoginAvailable() ? config.googleClientId : null,
      email: config.email,
      password: config.password === true,
      ...socialLoginOffer(config),
    }))
    .catch(() => {
      configPromise = null;
      return { googleClientId: null, email: false, password: false, kakao: false, apple: false };
    });
  return configPromise;
}

async function finishLogin(result: LoginResult): Promise<void> {
  saveSession(result.token, result.account);
  await linkBillingAccount(result.account.id);
  if (typeof window !== "undefined") window.location.reload();
}

export async function startEmailLogin(email: string, locale: string): Promise<void> {
  await call("/api/account/email/start", { body: { email, locale } });
}

export async function verifyEmailLogin(email: string, code: string): Promise<void> {
  await finishLogin(await call<LoginResult>("/api/account/email/verify", { body: { email, code } }));
}

export async function passwordSignup(username: string, password: string): Promise<void> {
  await finishLogin(await call<LoginResult>("/api/account/password/signup", { body: { username, password } }));
}

export async function passwordLogin(username: string, password: string): Promise<void> {
  await finishLogin(await call<LoginResult>("/api/account/password/login", { body: { username, password } }));
}

export async function changePassword(current: string, next: string): Promise<void> {
  await call("/api/account/password/change", { body: { current, next } });
}

let googleReady: Promise<void> | null = null;

export async function googleLogin(clientId: string): Promise<void> {
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  googleReady ??= SocialLogin.initialize({ google: { webClientId: clientId } }).catch((error) => {
    googleReady = null;
    throw error;
  });
  let idToken: string | null = null;
  try {
    await googleReady;
    // scopes를 넘기지 않는다: 플러그인은 email·profile·openid를 늘 요청하고, scopes를 주면
    // MainActivity를 바꾸지 않은 앱에선 "You CANNOT use scopes…"로 바로 거절한다(2.68·2.69에서 Google 로그인이 늘 실패한 원인).
    const response = await SocialLogin.login({ provider: "google", options: {} });
    const result = response.result as { idToken?: string | null };
    idToken = result.idToken ?? null;
  } catch (error) {
    const message = String((error as { message?: string })?.message ?? error).toLowerCase();
    if (message.includes("cancel")) throw new AccountRequestError("SOCIAL_CANCELLED");
    console.warn("[account] google login failed", error);
    throw new AccountRequestError("SOCIAL_FAILED", String((error as { message?: string })?.message ?? error).slice(0, 140), "google");
  }
  if (!idToken) throw new AccountRequestError("SOCIAL_FAILED", "no idToken", "google");
  await finishLogin(await call<LoginResult>("/api/account/google", { body: { idToken } }));
}

/**
 * 카카오·Apple 로그인: 브라우저를 열고, 돌아온 표를 이 기기에만 있는 비밀 값과 함께 서버에 낸다
 * (server/socialLogin.ts). 웹은 이 화면이 통째로 넘어갔다 돌아오고, 앱은 시스템 로그인 창이 위에 뜬다.
 */
const SOCIAL_PENDING_KEY = "socialLogin.v1";
type SocialPending = { provider: SocialProvider; verifier: string };

export async function socialLogin(provider: SocialProvider): Promise<void> {
  const native = Capacitor.isNativePlatform();
  const { url, verifier } = await call<{ url: string; verifier: string }>("/api/account/social/start", {
    body: { provider, back: native ? "app" : window.location.origin },
  }).catch((error: AccountRequestError) => {
    throw new AccountRequestError(error.code, error.detail, provider);
  });
  localStorage.setItem(SOCIAL_PENDING_KEY, JSON.stringify({ provider, verifier } satisfies SocialPending));
  if (!native) {
    window.location.assign(url);
    // 화면이 넘어갈 때까지 버튼을 눌린 채로 둔다.
    return new Promise(() => {});
  }
  const { SocialLogin } = await import("@capgo/capacitor-social-login");
  let back: string;
  try {
    back = (await SocialLogin.openAuthSession({ url, callbackURLScheme: SOCIAL_APP_RETURN.split(":")[0] })).callbackURL;
  } catch (error) {
    localStorage.removeItem(SOCIAL_PENDING_KEY);
    const { code, message = String(error) } = error as { code?: string; message?: string };
    // 글은 폰 언어로 올 수 있어 코드로 본다.
    if (code === "USER_CANCELLED") throw new AccountRequestError("SOCIAL_CANCELLED");
    throw new AccountRequestError("SOCIAL_FAILED", message.slice(0, 140), provider);
  }
  await finishSocialLogin(back);
}

async function finishSocialLogin(back: string): Promise<void> {
  const params = new URL(back).searchParams;
  const saved = localStorage.getItem(SOCIAL_PENDING_KEY);
  localStorage.removeItem(SOCIAL_PENDING_KEY);
  // 이 기기에서 시작한 로그인이 아니면(남이 보낸 링크) 아무것도 하지 않는다.
  if (!saved) return;
  const { provider, verifier } = JSON.parse(saved) as SocialPending;
  const error = params.get("login_error");
  if (error === "cancelled") throw new AccountRequestError("SOCIAL_CANCELLED");
  const ticket = params.get("login");
  if (!ticket) throw new AccountRequestError("SOCIAL_FAILED", error ?? "no ticket", provider);
  let result: LoginResult;
  try {
    result = await call<LoginResult>("/api/account/social/finish", { body: { ticket, verifier } });
  } catch (caught) {
    if (caught instanceof AccountRequestError) throw new AccountRequestError(caught.code, caught.detail, provider);
    throw caught;
  }
  await finishLogin(result);
}

let returned: Promise<AccountRequestError | null> | null = null;

/**
 * 앱을 열 때 한 번: 로그인하고 돌아온 화면이면 마무리한다. 웹은 주소의 `?login=…`, 안드로이드는 로그인하는 동안
 * 앱이 꺼졌다 새로 열린 경우만. 실패하면 그 이유를 돌려준다(로그인 창에 보여 줌).
 */
export function resumeSocialLogin(): Promise<AccountRequestError | null> {
  returned ??= (async () => {
    const back = await returnedUrl();
    if (!back) return null;
    try {
      await finishSocialLogin(back);
      return null;
    } catch (error) {
      if (!(error instanceof AccountRequestError)) return new AccountRequestError("NETWORK");
      return error.code === "SOCIAL_CANCELLED" ? null : error;
    }
  })();
  return returned;
}

async function returnedUrl(): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    if (!localStorage.getItem(SOCIAL_PENDING_KEY) || !Capacitor.isPluginAvailable("LoginReturn")) return null;
    const plugin = registerPlugin<{ takePending(): Promise<{ url?: string }> }>("LoginReturn");
    return (await plugin.takePending().catch(() => ({ url: undefined }))).url ?? null;
  }
  const url = new URL(window.location.href);
  if (!url.searchParams.has("login") && !url.searchParams.has("login_error")) return null;
  const back = url.href;
  url.searchParams.delete("login");
  url.searchParams.delete("login_error");
  window.history.replaceState(window.history.state, "", url);
  return back;
}

/** 앱을 열 때 계정을 새로 받는다. 계정이 지워졌으면 로그아웃 상태로. */
export async function refreshAccount(): Promise<PublicAccount | null> {
  if (!readAuthToken()) return null;
  try {
    const { account } = await call<{ account: PublicAccount }>("/api/account/me");
    saveAccount(account);
    return account;
  } catch (error) {
    if (error instanceof AccountRequestError && error.code === "SIGNED_OUT") {
      clearSession();
      clearInvitePass();
      await unlinkBillingAccount();
    }
    return null;
  }
}

export async function saveProfile(next: {
  nickname: string;
  bio: string;
  photo?: string | null;
  hidden?: boolean;
  readReceipts?: boolean;
  /** 나에 대한 사실·프로필에 보일 칸(account/profileFacts.ts). 안 보내면 서버 값 그대로. */
  facts?: ProfileFacts;
  show?: Partial<ProfileShow>;
}): Promise<PublicAccount> {
  const { account } = await call<{ account: PublicAccount }>("/api/account/profile", { body: next });
  saveAccount(account);
  return account;
}

async function signOutHere(): Promise<void> {
  clearSession();
  clearInvitePass();
  await unlinkBillingAccount();
  if (Capacitor.isNativePlatform()) {
    try {
      const { SocialLogin } = await import("@capgo/capacitor-social-login");
      if (googleReady) await SocialLogin.logout({ provider: "google" });
    } catch {
      // Google 쪽 로그아웃이 안 돼도 앱 로그아웃은 끝났다.
    }
  }
  if (typeof window !== "undefined") window.location.reload();
}

/** 시험 기록을 계정에 다 넣은 뒤에만 이 폰에서 지운다. 못 넣었으면 로그아웃하지 않는다 — 잃어버리지 않게. */
export async function logout(): Promise<void> {
  const { clearExamRecords, flushExamRecords } = await import("@/lib/exam/sync");
  const synced = await flushExamRecords(entitlementHeaders);
  if (synced === "failed") throw new AccountRequestError("NETWORK");
  if (synced === "done") await clearExamRecords();
  await signOutHere();
}

export async function deleteAccount(): Promise<void> {
  await call("/api/account/delete", { body: {} });
  const { clearExamRecords } = await import("@/lib/exam/sync");
  await clearExamRecords();
  await signOutHere();
}
