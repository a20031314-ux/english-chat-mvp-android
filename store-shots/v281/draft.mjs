// 가치 7장 한국어 시안. 재료는 이미 찍어 둔 실제 화면(tmp/guide-slides). Play 폴더에는 넣지 않는다.
// node --experimental-strip-types store-shots/v281/draft.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..");
const raw = path.join(root, "tmp", "guide-slides", "raw", "ko");
const src = path.join(root, "tmp", "guide-slides", "src", "ko");
const out = path.join(root, "store-shots", "out", "v281-draft", "ko");
const { chromium } = createRequire(root + "/node_modules/")("playwright");

const fileOf = (name) => (name === "chat-full" ? path.join(src, "chat-expression.png") : path.join(raw, `${name}.png`));
const size = (name) => {
  const head = fs.readFileSync(fileOf(name)).subarray(16, 24);
  return { w: head.readUInt32BE(0), h: head.readUInt32BE(4) };
};
const uri = (name) => `data:image/png;base64,${fs.readFileSync(fileOf(name)).toString("base64")}`;
const piece = (name, box, w = 960) => {
  const s = size(name);
  const [x0, y0, x1, y1] = box ?? [0, 0, s.w, s.h];
  const k = w / (x1 - x0);
  return `<div class="card" style="width:${w}px;height:${Math.round((y1 - y0) * k)}px"><img src="${uri(name)}" style="width:${Math.round(s.w * k)}px;transform:translate(${-x0 * k}px,${-y0 * k}px)"></div>`;
};

const shots = [
  ["01-call", "고친 말은 카드로 보여요", `<div class="phone">${piece("call-talk", [0, 80, 780, 700], 700)}${piece("call-fix", [0, 430, 732, 760], 700)}<div class="fixpad">${piece("call-fix-card", null, 660)}</div></div>`],
  ["02-try", "먼저 고르고, 맞힌 뒤에 이유를 봐요", `<div class="col">${piece("type-meaning", null, 700)}<div class="arrow">↓</div>${piece("keep-after", null, 700)}</div>`],
  ["03-stuck", "막히면 편한 말로 쓰세요", piece("chat-full", [0, 580, 824, 1580], 800)],
  ["04-again", "부족한 곳은 다시 채워져요", piece("keep-after", null, 900)],
  ["05-said", "대화에서 쓴 말이 사전에 남아요", piece("lang-word", null, 820)],
  ["06-log", "배운 것이 쌓여요", piece("log-curve", null, 960)],
  ["07-people", "다른 사람과 교류하세요", piece("tab-people-1", [0, 36, 780, 533], 960)],
];

const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1920px;overflow:hidden;display:flex;flex-direction:column;padding:200px 0 80px;font-family:"Malgun Gothic","Noto Sans KR","Noto Sans CJK KR",sans-serif;color:#fff;
  background:radial-gradient(120% 70% at 50% 0%,#1d3b6e 0%,#0b1220 55%,#05070d 100%)}
header{padding:0 64px 28px;text-align:center}
h1{font-size:64px;font-weight:800;letter-spacing:-1.5px;line-height:1.25;word-break:keep-all}
main{flex:1;display:flex;align-items:center;justify-content:center}
.col{display:flex;flex-direction:column;align-items:center;gap:18px}
.arrow{font-size:42px;line-height:1;color:#7fa7ff}
.phone{display:flex;flex-direction:column;border-radius:44px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 3px rgba(255,255,255,.12)}
.phone .card{border-radius:0;box-shadow:none}
.fixpad{background:#050505;padding:0 20px 24px;display:flex;justify-content:center}
.card{overflow:hidden;position:relative;border-radius:34px;background:#000;box-shadow:0 24px 60px rgba(0,0,0,.55),0 0 0 2px rgba(255,255,255,.08)}
.card img{display:block}
</style></head><body><header><h1>${title}</h1></header><main>${body}</main></body></html>`;

fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
for (const [name, title, body] of shots) {
  await tab.setContent(page(title, body));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: path.join(out, `${name}.png`) });
  console.log(name);
}
await browser.close();
