/**
 * 앱 아이콘 — 말풍선 안의 정답 체크(사용자 2027-01-01 "텍스트말고 로고로"). 이 파일의 그림이 원본이고
 * 안드로이드·iOS·웹 아이콘과 안드로이드 시작 화면 그림을 한 번에 만든다. 모양이나 색은 여기서만 고친다.
 * Play 등록정보 아이콘(fastlane)은 병합하면 바로 공개되므로 --store를 붙일 때만 만든다.
 * Run: node scripts/app-icon.mjs [--store]
 */
import fs from "node:fs";
import sharp from "sharp";

const LIME = "#d9f26b";
const INK = "#121212";
const BLUE = "#2f63f0";
const CHECK = `d="M188 246L244 302L402 138" fill="none" stroke-linecap="round" stroke-linejoin="round"`;

/** 바탕 없는 그림(512 좌표). 체크 둘레는 말풍선 선을 실제로 비워 둔다. */
const mark = (ink, check) => `
  <defs><mask id="gap" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512">
    <rect width="512" height="512" fill="#fff"/><path ${CHECK} stroke="#000" stroke-width="92"/></mask></defs>
  <g mask="url(#gap)">
    <path d="M348 158A146 146 0 1 0 388 230" fill="none" stroke="${ink}" stroke-width="44" stroke-linecap="round"/>
    <path d="M98 308Q114 366 88 404Q82 416 96 417Q150 418 192 402Z" fill="${ink}"/>
  </g>
  <path ${CHECK} stroke="${check}" stroke-width="48"/>`;
const svg = (body, box = "0 0 512 512") => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="${box}">${body}</svg>`);

const art = mark(INK, BLUE);
const square = svg(`<rect width="512" height="512" fill="${LIME}"/>${art}`);
const tile = svg(`<rect width="512" height="512" rx="112" fill="${LIME}"/>${art}`);
const circle = svg(`<circle cx="256" cy="256" r="256" fill="${LIME}"/>${art}`);
// 적응형 아이콘: 108dp 가운데 72dp만 보인다 → 512를 72dp에 맞춘다.
const foreground = svg(art, "-128 -128 768 768");
const monochrome = svg(mark("#fff", "#fff"), "-128 -128 768 768");

const png = (source, size) => sharp(source).resize(size, size).png({ compressionLevel: 9 });
const res = "android/app/src/main/res";
for (const [density, scale] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = `${res}/mipmap-${density}`;
  await png(tile, 48 * scale).toFile(`${dir}/ic_launcher.png`);
  await png(circle, 48 * scale).toFile(`${dir}/ic_launcher_round.png`);
  await png(foreground, 108 * scale).toFile(`${dir}/ic_launcher_foreground.png`);
  await png(monochrome, 108 * scale).toFile(`${dir}/ic_launcher_monochrome.png`);
}

// App Store 아이콘에는 투명도가 있으면 안 된다.
const assets = "ios/App/App/Assets.xcassets";
await png(square, 1024).removeAlpha().toFile(`${assets}/AppIcon.appiconset/AppIcon-512@2x.png`);
await png(square, 512).toFile("public/icon-512.png");
await png(square, 192).toFile("public/icon-192.png");

// favicon.ico: PNG 하나를 담은 ico
const small = await png(tile, 48).toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(small.length, 14);
head.writeUInt32LE(22, 18);
fs.writeFileSync("src/app/favicon.ico", Buffer.concat([head, small]));

// 안드로이드 시작 화면: 검은 바탕 가운데 아이콘 하나. 크기는 지금 파일의 크기를 그대로 따른다(iOS 시작 화면은 검은 바탕만).
for (const dir of fs.readdirSync(res).filter((d) => fs.existsSync(`${res}/${d}/splash.png`))) {
  const file = `${res}/${dir}/splash.png`;
  const { width, height } = await sharp(file).metadata();
  const size = Math.round(Math.min(width, height) * 0.28);
  const out = await sharp({ create: { width, height, channels: 3, background: "#000" } })
    .composite([{ input: await png(tile, size).toBuffer() }]).png({ compressionLevel: 9 }).toBuffer();
  fs.writeFileSync(file, out);
}

if (process.argv.includes("--store")) await png(square, 512).toFile("fastlane/metadata/android/en-US/images/icon.png");
