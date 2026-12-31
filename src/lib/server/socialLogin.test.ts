import assert from "node:assert/strict";
import { createVerify, createPublicKey, generateKeyPairSync, sign } from "node:crypto";
import test from "node:test";

for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "AUTH_SECRET"]) delete process.env[name];
const appleKey = generateKeyPairSync("ec", { namedCurve: "P-256" });
Object.assign(process.env, {
  KAKAO_REST_API_KEY: "rest",
  KAKAO_CLIENT_SECRET: "secret",
  KAKAO_ADMIN_KEY: "admin",
  APPLE_SERVICES_ID: "net.languagebank.web",
  APPLE_TEAM_ID: "TEAM",
  APPLE_SIGNIN_KEY_ID: "KEY",
  // Vercel 칸에 한 줄로 붙인 꼴.
  APPLE_SIGNIN_KEY: String(appleKey.privateKey.export({ type: "pkcs8", format: "pem" })).replace(/\n/g, "\\n"),
});

const social = await import("./socialLogin.ts");
const apple = await import("./appleSignIn.ts");
const { readKakaoUser } = await import("./kakaoLogin.ts");
const store = await import("./accountStore.ts");
const { kvGetJson } = await import("./kv.ts");

const originalWarn = console.warn;
const originalFetch = globalThis.fetch;
console.warn = () => {};
test.after(() => {
  console.warn = originalWarn;
  globalThis.fetch = originalFetch;
});

const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;

test("진행 중 표시: 고치거나 15분이 지나면 안 읽히고, 돌아갈 곳은 앱과 우리 사이트뿐", () => {
  const now = Date.UTC(2026, 11, 31);
  const { url, verifier } = social.startSocialLogin("kakao", social.returnTarget("app"), "https://www.languagebank.net", now)!;
  const query = new URL(url).searchParams;
  assert.equal(query.get("redirect_uri"), "languagebank://login");
  assert.ok(!url.includes(verifier));
  const signed = query.get("state")!;
  const state = social.readState(signed, now + 1000)!;
  assert.equal(state.challenge, social.challengeOf(verifier));
  assert.equal(social.readState(signed, now + 16 * 60 * 1000), null);
  assert.equal(social.readState("A" + signed, now), null);
  assert.equal(social.readState("", now), null);
  assert.equal(social.returnTarget("https://evil.example"), "https://www.languagebank.net/");
  assert.equal(social.returnTarget("https://www.languagebank.net.evil.example"), "https://www.languagebank.net/");
  assert.equal(social.returnTarget("https://english-chat-mvp.vercel.app"), "https://english-chat-mvp.vercel.app/");
});

test("로그인 화면 주소: 콘솔에 등록한 콜백 하나로", () => {
  const base = social.socialBase("https://english-chat-mvp.vercel.app/api/account/social/go");
  const state = { challenge: "c", back: "languagebank://login", at: 0 };
  const kakao = new URL(social.authorizeUrl({ ...state, provider: "kakao" }, "s", base));
  assert.equal(kakao.searchParams.get("redirect_uri"), "https://www.languagebank.net/api/account/social/callback/kakao");
  assert.equal(kakao.searchParams.has("scope"), false);
  const appleUrl = new URL(social.authorizeUrl({ ...state, provider: "apple" }, "s", base));
  assert.equal(appleUrl.searchParams.get("response_mode"), "form_post");
  assert.equal(appleUrl.searchParams.get("scope"), "name email");
});

test("표: 시작한 기기의 비밀 값이 있어야 하고 한 번만", async () => {
  const result = { identity: { kind: "kakao", sub: "1", email: null, name: null } } as const;
  const stolen = await social.issueTicket(result, social.challengeOf("mine"));
  assert.equal(await social.redeemTicket(stolen, "theirs"), null);
  assert.equal(await social.redeemTicket(stolen, "mine"), null);
  const ticket = await social.issueTicket(result, social.challengeOf("mine"));
  assert.equal((await social.redeemTicket(ticket, "mine"))?.identity.kind, "kakao");
  assert.equal(await social.redeemTicket(ticket, "mine"), null);
});

test("카카오: 확인된 이메일만", () => {
  const account = { email: "Mina@Kakao.com", is_email_valid: true, is_email_verified: true, profile: { nickname: "민아" } };
  assert.deepEqual(readKakaoUser({ id: 42, kakao_account: account })?.identity, { kind: "kakao", sub: "42", email: "mina@kakao.com", name: "민아" });
  assert.equal(readKakaoUser({ id: 42, kakao_account: { ...account, is_email_verified: false } })?.identity.email, null);
  assert.equal(readKakaoUser({ id: 42 })?.identity.email, null);
  assert.equal(readKakaoUser({}), null);
});

test("애플: 우리에게 온 토큰만, 이름은 언어에 맞는 순서로", () => {
  const good = { iss: "https://appleid.apple.com", aud: "net.languagebank.web", sub: "001.abc.002", exp: 200, email: "A@b.com", email_verified: "true" };
  const name = (firstName: string, lastName: string) => JSON.stringify({ name: { firstName, lastName } });
  assert.deepEqual(apple.readAppleIdToken(jwt(good), name("민아", "김"), 100), { kind: "apple", sub: "001.abc.002", email: "a@b.com", name: "김민아" });
  const other = apple.readAppleIdToken(jwt(good), name("José", "Martínez"), 100);
  assert.equal(other?.kind === "apple" && other.name, "José Martínez");
  assert.equal(apple.readAppleIdToken(jwt({ ...good, aud: "other" }), null, 100), null);
  assert.equal(apple.readAppleIdToken(jwt({ ...good, iss: "https://evil.example" }), null, 100), null);
  assert.equal(apple.readAppleIdToken(jwt(good), null, 201), null);
  assert.equal(apple.readAppleIdToken("nonsense", null, 100), null);
});

test("애플 client_secret: 우리 키로 서명", () => {
  const secret = apple.appleClientSecret(1000);
  const [head, body, signature] = secret.split(".");
  assert.deepEqual(JSON.parse(Buffer.from(head, "base64url").toString()), { alg: "ES256", kid: "KEY" });
  assert.equal(JSON.parse(Buffer.from(body, "base64url").toString()).iss, "TEAM");
  const check = createVerify("sha256").update(`${head}.${body}`);
  assert.ok(check.verify({ key: createPublicKey(appleKey.publicKey.export({ type: "spki", format: "pem" })), dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url")));
});

test("애플 알림: 애플 키로 서명한 것만 읽는다", () => {
  const rsa = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const keys = [{ ...rsa.publicKey.export({ format: "jwk" }), kid: "k1" }];
  const b64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const make = (claims: object) => {
    const body = `${b64({ alg: "RS256", kid: "k1" })}.${b64(claims)}`;
    return `${body}.${sign("RSA-SHA256", Buffer.from(body), rsa.privateKey).toString("base64url")}`;
  };
  const claims = { iss: "https://appleid.apple.com", events: JSON.stringify({ type: "account-delete", sub: "001.x" }) };
  const payload = make(claims);
  assert.deepEqual(apple.readAppleEvent(payload, keys), { type: "account-delete", sub: "001.x" });
  assert.equal(apple.readAppleEvent(payload.slice(0, -8) + "AAAAAAAA", keys), null);
  assert.equal(apple.readAppleEvent(payload, []), null);
  assert.equal(apple.readAppleEvent(make({ ...claims, iss: "x" }), keys), null);
});

test("같은 이메일이면 카카오·Google·Apple이 한 계정, 이메일이 없으면 따로", async () => {
  const kakao = await store.findOrCreateAccount({ kind: "kakao", sub: "7", email: "one@example.com", name: "유키" }, "rc:k");
  assert.equal(kakao.account.profile.nickname, "유키");
  const google = await store.findOrCreateAccount({ kind: "google", sub: "77777", email: "one@example.com", name: null }, "rc:g");
  const viaApple = await store.findOrCreateAccount({ kind: "apple", sub: "001.one", email: "one@example.com", name: null }, "rc:a");
  assert.equal(google.account.id, kakao.account.id);
  assert.equal(viaApple.account.id, kakao.account.id);
  const pub = await store.toPublic(viaApple.account);
  assert.deepEqual([pub.kakao, pub.google, pub.apple], [true, true, true]);
  assert.equal(viaApple.account.dataUserId, "rc:k");
  const again = await store.findOrCreateAccount({ kind: "kakao", sub: "7", email: null, name: null }, "rc:z");
  assert.equal(again.account.id, kakao.account.id);
  const separate = await store.findOrCreateAccount({ kind: "kakao", sub: "8", email: null, name: null }, "rc:s");
  assert.equal(separate.created, true);
});

test("계정 삭제: 카카오·Apple 연결을 끊고 찾는 키도 지운다", async () => {
  const { account } = await store.findOrCreateAccount({ kind: "kakao", sub: "9", email: "del@example.com", name: null }, "rc:d");
  const both = await store.findOrCreateAccount({ kind: "apple", sub: "001.del", email: "del@example.com", name: null }, "rc:d");
  await store.saveAppleToken(account.id, "refresh");
  const called: string[] = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    called.push(`${url} ${init.body}`);
    return new Response("{}");
  }) as typeof fetch;
  await store.disconnectSocial(both.account);
  await store.deleteAccount(both.account);
  assert.ok(called.some((line) => line.includes("/v1/user/unlink") && line.includes("target_id=9")));
  assert.ok(called.some((line) => line.includes("/auth/revoke") && line.includes("token=refresh")));
  for (const key of ["kakao:9", "apple:001.del", `appletoken:${account.id}`]) assert.equal(await kvGetJson(`account:v1:${key}`), null, key);
});

test("Apple 계정이 지워졌을 때: 다른 로그인이 있으면 연결만 빼고, 없으면 계정을 지운다", async () => {
  const kept = await store.findOrCreateAccount({ kind: "kakao", sub: "10", email: "keep@example.com", name: null }, "rc:1");
  await store.findOrCreateAccount({ kind: "apple", sub: "001.keep", email: "keep@example.com", name: null }, "rc:1");
  await store.appleAccountGone("001.keep");
  assert.equal((await store.readAccount(kept.account.id))?.appleSub, null);
  const only = await store.findOrCreateAccount({ kind: "apple", sub: "001.only", email: "x@privaterelay.appleid.com", name: null }, "rc:2");
  await store.appleAccountGone("001.only");
  assert.equal(await store.readAccount(only.account.id), null);
  await store.appleAccountGone("001.unknown");
});
