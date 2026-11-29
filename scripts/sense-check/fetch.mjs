// 예문 뜻 맞춤 1단계: 운영 서버의 낱말 카드 뜻을 언어마다 받아 tmp/sense-check/<언어>.cards.json에 둔다.
//   node scripts/sense-check/fetch.mjs en
// 카드는 서버에 이미 만들어진 것을 읽기만 한다(ui=en, 영어 뜻). 크레딧 드는 모델 API는 부르지 않는다.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const [lang = "en"] = process.argv.slice(2);
const API = "https://www.languagebank.net/api/curriculum/words";
const out = path.join(process.cwd(), "tmp/sense-check");
fs.mkdirSync(out, { recursive: true });
const { WORDS } = await import(pathToFileURL(path.join(process.cwd(), `src/lib/curriculum/vocab/${lang}.ts`)).href);
const chunks = Math.ceil(WORDS.length / 50);
const byChunk = new Array(chunks);
let next = 0;
let done = 0;
const failed = [];
const progress = path.join(out, `${lang}.fetch-progress.txt`);
fs.writeFileSync(progress, "");

async function worker() {
  while (next < chunks) {
    const c = next++;
    let ok = false;
    for (let tries = 0; tries < 3 && !ok; tries++) {
      try {
        const r = await fetch(`${API}?lang=${lang}&ui=en&chunk=${c}`, {
          headers: { "x-app-version": "2.80.0" },
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) throw new Error(String(r.status));
        const body = await r.json();
        byChunk[c] = (body.cards ?? []).map((card) => ({ w: card.w, gloss: card.gloss ?? "" }));
        ok = true;
      } catch {
        await new Promise((doneWait) => setTimeout(doneWait, 1500));
      }
    }
    if (!ok) failed.push(c);
    done += 1;
    fs.appendFileSync(progress, `${done}/${chunks} chunk ${c} ${ok ? byChunk[c].length : "FAIL"}\n`);
  }
}

await Promise.all([worker(), worker(), worker(), worker()]);
const cards = byChunk.flatMap((rows) => rows ?? []);
fs.writeFileSync(path.join(out, `${lang}.cards.json`), JSON.stringify(cards));
console.log(`${lang}: 묶음 ${chunks} · 카드 ${cards.length}${failed.length ? ` · 실패 묶음 ${failed.join(",")}` : ""}`);
