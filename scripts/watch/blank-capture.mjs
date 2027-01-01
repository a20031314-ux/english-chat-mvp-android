/**
 * 광고 자리 점검용 캡처 — 사람이 실제로 머무는 화면을 한 장씩 찍어 큰 빈 공간(광고 후보)을 찾게 한다.
 * 사용자 2026-11-01 "앱 내 UI에서 빈 공간 더 있는지 점검해줘"(퀴즈 아래 큰 빈 공간처럼).
 *
 *   npm run build:capacitor                     (www가 없거나 오래됐으면 먼저 — 도는 동안 git 명령 금지)
 *   NODE_USE_ENV_PROXY=1 node scripts/watch/blank-capture.mjs [--combos en:ko,ja:ko] [--scenes home,quiz] [--chat 1]
 *   python3 scripts/watch/blank.py tmp/ads-blank --min 0.12 --out tmp/ads-blank/blank.json
 *
 * 방식은 scripts/sim-users/screens.mjs와 같다: www를 띄우고 /api는 운영으로 프록시, 점검 사용자
 * x-rc-user `simcheck-adsblank-<날짜>-<학습><앱>`, Playwright chromium, 폰 크기 390×844. 로그인은 하지 않는다
 * (사람·Room·메시지는 로그인 카드가 보이는 그대로 찍음). 모델을 부르는 동작은 채팅 한 번(--chat 0이면 안 보냄).
 *
 * 결과: tmp/ads-blank/<학습>-<앱>/<장면>.png, tmp/ads-blank/shots.json(장면마다 ok·실패 이유).
 * 장면마다 따로 시도한다 — 하나가 막혀도 나머지는 찍는다. 끝에 점검 데이터를 지운다(forget.mjs).
 * 웹 화면이라 안드로이드 배너·네이티브(웹 위에 떠 있는 AdMob 층)는 그림에 없다 — 빈 공간 판단 때 감안.
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { forgetAtEnd } from "../sim-users/forget.mjs";

const args = process.argv.slice(2);
const value = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 || at + 1 >= args.length ? fallback : args[at + 1];
};
const ROOT = process.cwd();
const WWW = path.join(ROOT, "www");
const API = (value("api", process.env.API_BASE) || "https://english-chat-mvp.vercel.app").replace(/\/$/, "");
const PORT = Number(process.env.PORT || 4198);
const COMBOS = value("combos", "en:ko").split(",").map((c) => {
  const [target, ui] = c.split(":");
  return { target, ui };
});
const ONLY = value("scenes", null)?.split(",") ?? null;
const CHAT_SENDS = Number(value("chat", "1"));
const DAY = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");
const RUN_ID = value("run-id", `adsblank-${DAY}`);
const OUT = path.join(ROOT, value("out", "tmp/ads-blank"));

if (!fs.existsSync(path.join(WWW, "index.html"))) {
  console.error("www/가 없어요. npm run build:capacitor를 먼저.");
  process.exit(2);
}
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const bank = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/sim-users/bank.json"), "utf8"));

/** copy.ts는 "@/"로 불러와 Node가 못 읽는다 — 경로를 바꾼 사본으로 읽고 바로 지운다(screens.mjs와 같은 방법). */
async function loadCopy() {
  const dir = path.join(ROOT, "tmp", "copycheck");
  fs.mkdirSync(dir, { recursive: true });
  const source = fs
    .readFileSync(path.join(ROOT, "src/lib/copy.ts"), "utf8")
    .replace('"@/lib/locales/generated.json"', '"../../src/lib/locales/generated.json" with { type: "json" }')
    .replace('"@/lib/locales/overlays.json"', '"../../src/lib/locales/overlays.json" with { type: "json" }')
    .replace('"@/lib/learningLanguages"', '"../../src/lib/learningLanguages.ts"');
  const file = path.join(dir, `ads-blank-${Date.now()}.ts`);
  fs.writeFileSync(file, source);
  try {
    return (await import(`file://${file}`)).copy;
  } finally {
    fs.rmSync(file, { force: true });
  }
}
const copy = await loadCopy();

// ── www + /api 프록시 (screens.mjs와 같음) ──
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".webp": "image/webp", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".jpg": "image/jpeg" };
const server = http.createServer(async (req, res) => {
  if (req.url.startsWith("/api/")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = { ...req.headers };
    for (const h of ["host", "origin", "referer", "content-length"]) delete headers[h];
    try {
      const upstream = await fetch(API + req.url, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
      const type = upstream.headers.get("content-type") || "application/octet-stream";
      res.writeHead(upstream.status, { "content-type": type });
      if (type.includes("ndjson") && upstream.body) {
        for await (const chunk of upstream.body) res.write(chunk);
        res.end();
      } else {
        res.end(Buffer.from(await upstream.arrayBuffer()));
      }
    } catch {
      res.writeHead(502);
      res.end();
    }
    return;
  }
  let file = path.join(WWW, decodeURIComponent(req.url.split("?")[0]));
  if (file.endsWith(path.sep)) file += "index.html";
  if (!fs.existsSync(file) && fs.existsSync(file + ".html")) file += ".html";
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(PORT, "127.0.0.1", resolve));
const BASE = `http://127.0.0.1:${PORT}`;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const exactly = (text) => new RegExp(`^\\s*${escape(text)}\\s*$`);

// ── 도우미 ──
async function openMy(page, wait, ui) {
  await page.goto(`${BASE}/?screen=map`, { waitUntil: "domcontentloaded" });
  await wait(4500);
  // 처음 쓰는 점검 사용자는 단계 고르기 한 장(StageCheck)이 먼저 — "이 단계로 시작"을 눌러 지도를 만든다.
  const begin = ui ? page.getByRole("button", { name: exactly(ui.stageBegin) }) : null;
  if (begin && (await begin.count())) {
    await begin.first().click();
    for (let i = 0; i < 30 && !(await page.locator("[data-home-quiz]").count()); i++) await wait(1000);
    await wait(2000);
  }
}
/** 화면 가운데에 손가락(마우스)을 두고 굴려 dy만큼 내린다 — 스크롤 칸이 탭 안쪽이라 위치가 있어야 먹는다. */
async function scrollBy(page, dy) {
  await page.mouse.move(195, 560);
  await page.mouse.wheel(0, dy);
}
/** 홈의 퀴즈 전체 화면. */
async function openQuiz(page, wait, ui) {
  await openMy(page, wait, ui);
  await page.locator("[data-home-quiz]").first().click({ timeout: 8000 });
  await wait(2500);
}
/** 기록 탭의 칸(log = 배운 것, lang = 단어 사전). */
async function openLog(page, wait, view) {
  await page.goto(`${BASE}/?screen=log`, { waitUntil: "domcontentloaded" });
  const tab = page.locator(`[data-log-view="${view}"]`).first();
  await tab.waitFor({ state: "visible", timeout: 20_000 });
  await tab.click();
  await wait(2500);
}

// ── 장면 ── run이 끝난 화면을 찍는다. ctx.shot(name)으로 중간 그림도.
const SCENES = [
  { id: "home", label: "홈", run: async ({ page, wait, ui, shot }) => {
    await openMy(page, wait, ui);
    await shot("top");
    await scrollBy(page, 900);
    await wait(900);
  } },
  { id: "quiz", label: "퀴즈 전체 화면", run: async ({ page, wait, ui }) => openQuiz(page, wait, ui) },
  { id: "learned", label: "기록 — 배운 것", run: async ({ page, wait }) => openLog(page, wait, "log") },
  { id: "dictionary", label: "기록 — 단어 사전", run: async ({ page, wait }) => openLog(page, wait, "lang") },
  { id: "exam", label: "시험 탭", run: async ({ page, wait }) => {
    await page.goto(`${BASE}/?screen=exam`, { waitUntil: "domcontentloaded" });
    await wait(3000);
  } },
  { id: "talk-list", label: "대화 탭 목록", run: async ({ page, wait }) => {
    await page.goto(`${BASE}/?screen=talk`, { waitUntil: "domcontentloaded" });
    await wait(5000);
  } },
  { id: "chat-first", label: "AI 채팅 첫 화면", run: async ({ page, wait }) => {
    await page.goto(`${BASE}/?screen=chat`, { waitUntil: "domcontentloaded" });
    await wait(4500);
  } },
  { id: "chat-after", label: "AI 채팅 — 한 줄 오간 뒤", run: async ({ page, wait, ui, target }) => {
    if (!CHAT_SENDS) throw new Error("--chat 0: 채팅 안 보냄");
    await page.goto(`${BASE}/?screen=chat`, { waitUntil: "domcontentloaded" });
    await wait(4000);
    if (!(await page.locator("textarea:visible:not([disabled])").count())) throw new Error("입력칸이 없거나 잠김(2.76~ 무료는 채팅 없음 — 대본 플랜부터)");
    const lines = (bank.learner[target] ?? bank.learner.en).filter((l) => l.ok).map((l) => l.text);
    for (const line of lines.slice(0, CHAT_SENDS)) {
      const before = await page.getByRole("button", { name: exactly(ui.insightAnalyze) }).count();
      await page.locator("textarea:visible").first().fill(line);
      await page.getByRole("button", { name: exactly(ui.send) }).click();
      for (let i = 0; i < 60; i++) {
        await wait(500);
        if ((await page.getByRole("button", { name: exactly(ui.insightAnalyze) }).count()) > before) break;
      }
      await wait(2500);
    }
  } },
  { id: "video", label: "영상 학습 탭 — NEXT_PUBLIC_VIDEO=1 빌드에서만", run: async ({ page, wait, shot }) => {
    await page.goto(`${BASE}/?screen=video`, { waitUntil: "domcontentloaded" });
    await wait(5000);
    await shot("top");
    await scrollBy(page, 650);
    await wait(1200);
  } },
  { id: "people", label: "사람 탭", run: async ({ page, wait }) => {
    await page.goto(`${BASE}/?screen=people`, { waitUntil: "domcontentloaded" });
    await wait(5000);
  } },
  { id: "rooms", label: "Room 로비", run: async ({ page, wait }) => {
    await page.goto(`${BASE}/?screen=rooms`, { waitUntil: "domcontentloaded" });
    await wait(5000);
  } },
  { id: "guide", label: "사용법(?) — NEXT_PUBLIC_GUIDE=1 빌드에서만", run: async ({ page, wait, ui }) => {
    await openMy(page, wait, ui);
    await page.getByRole("button", { name: exactly(ui.guideOpen) }).first().click();
    await wait(3000);
  } },
  // ── 학습과 떨어진 자리(사용자 2026-11-01 23시 "학습에 영향을 주지 않는 자리 더") — 둘러보기·설정·안내 시트·고르기 화면 ──
  { id: "tutor-sheet", label: "사람 탭 — AI 튜터 프로필 시트", run: async ({ page, wait, ui }) => {
    await page.goto(`${BASE}/?screen=people`, { waitUntil: "domcontentloaded" });
    await wait(5000);
    await page.getByRole("button", { name: exactly(ui.talkAiTutor) }).first().click();
    await wait(2000);
  } },
  { id: "lang-sheet", label: "앱 언어 고르기(MY 설정)", run: async ({ page, wait, ui }) => {
    await page.goto(`${BASE}/?screen=my`, { waitUntil: "domcontentloaded" });
    await wait(4500);
    // 영어는 MY의 설정, 그 밖의 학습 언어는 상단바 계정.
    const gear = page.locator("[data-my-settings-open]");
    await ((await gear.count()) ? gear.first() : page.locator("[data-app-chrome] button").last()).click();
    await page.locator("[data-app-language]").first().click();
    await wait(2000);
  } },
  { id: "feedback-sheet", label: "제보 → 제보 작성", run: async ({ page, wait, ui }) => {
    await page.goto(`${BASE}/?screen=my`, { waitUntil: "domcontentloaded" });
    await wait(4500);
    await page.getByRole("button", { name: exactly(ui.noticeReports) }).first().click();
    await page.getByRole("button", { name: exactly(ui.feedbackOpen) }).first().click();
    await wait(2000);
  } },
  { id: "guide-bottom", label: "사용법(?) — 맨 아래, NEXT_PUBLIC_GUIDE=1 빌드에서만", run: async ({ page, wait, ui }) => {
    await openMy(page, wait, ui);
    await page.getByRole("button", { name: exactly(ui.guideOpen) }).first().click();
    await wait(3000);
    await scrollBy(page, 20000);
    await wait(1200);
  } },
  { id: "video-deep", label: "영상 학습 — 목록 더 아래", run: async ({ page, wait, shot }) => {
    await page.goto(`${BASE}/?screen=video`, { waitUntil: "domcontentloaded" });
    await wait(5000);
    await scrollBy(page, 1400);
    await wait(1200);
    await shot("1400");
    await scrollBy(page, 20000);
    await wait(1500);
  } },
  { id: "billing", label: "결제 화면", run: async ({ page, wait, ui }) => {
    await openMy(page, wait, ui);
    const open = page.getByRole("button", { name: new RegExp(escape(ui.billingOpen)) }).first();
    await open.click();
    await wait(3000);
  } },
];

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const results = [];
for (const { target, ui: locale } of COMBOS) {
  const ui = copy[locale];
  const dir = path.join(OUT, `${target}-${locale}`);
  fs.mkdirSync(dir, { recursive: true });
  const uid = `simcheck-${RUN_ID}-${target}${locale}`;
  const row = { combo: `${target}:${locale}`, uid, shots: [] };
  results.push(row);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: locale });
  const page = await context.newPage();
  const wait = (ms) => page.waitForTimeout(ms);
  const state = {};
  try {
    await page.route("**/api/**", (route) => route.continue({ headers: { ...route.request().headers(), "x-rc-user": uid } }));
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    // 처음 설치 언어 고르기(firstLanguage.ts needsLanguagePick)는 appTargetLanguage·appUiLocale이 있으면 안 뜬다.
    await page.evaluate(([t, l]) => {
      localStorage.setItem("appTargetLanguage", t);
      localStorage.setItem("appUiLocale", l);
      localStorage.setItem("chatOwnLanguageTipSeen", "1");
      localStorage.setItem("whatsNewSeenVersion", "999"); localStorage.setItem("learnGoals.v1", '{"exams":[{"id":"opic","now":"IM1","goal":"IH"},{"id":"toeic","now":"600","goal":"700"}]}');
      localStorage.setItem("myViewMode.stageShown", "1");
    }, [target, locale]);
    for (const scene of SCENES) {
      if (ONLY && !ONLY.includes(scene.id)) continue;
      const file = path.join(dir, `${scene.id}.png`);
      const extra = [];
      const shot = async (name) => {
        const f = path.join(dir, `${scene.id}-${name}.png`);
        await page.screenshot({ path: f });
        extra.push(path.relative(ROOT, f));
      };
      try {
        await page.keyboard.press("Escape").catch(() => undefined);
        await scene.run({ page, ui, wait, target, locale, state, shot });
        await page.screenshot({ path: file });
        row.shots.push({ id: scene.id, label: scene.label, file: path.relative(ROOT, file), extra, ok: true });
        console.log(`${target}:${locale} ✓ ${scene.id}`);
      } catch (error) {
        const reason = String(error?.message ?? error).split("\n")[0].slice(0, 200);
        row.shots.push({ id: scene.id, label: scene.label, extra, ok: false, error: reason });
        console.log(`${target}:${locale} ✗ ${scene.id}: ${reason}`);
      }
    }
  } catch (error) {
    row.error = String(error?.message ?? error).slice(0, 300);
    console.log(`${target}:${locale} 준비 실패: ${row.error}`);
  } finally {
    await context.close();
  }
}
await browser.close();
server.close();
await forgetAtEnd(API, RUN_ID);
fs.writeFileSync(path.join(OUT, "shots.json"), JSON.stringify(results, null, 2));
const fails = results.flatMap((r) => r.shots.filter((s) => !s.ok).map((s) => `${r.combo} ${s.id}`));
console.log(`\n장면 ${results.reduce((n, r) => n + r.shots.filter((s) => s.ok).length, 0)}장 · 실패 ${fails.length}${fails.length ? ` (${fails.join(", ")})` : ""}`);
