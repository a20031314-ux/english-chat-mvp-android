/**
 * 오픽 모의고사 출제 비중 — 최근 공개된 모의고사 구성을 달마다 세어 낸 비중표(주제·유형 이름이 한국어)를 앱이 쓰는 이름으로 바꿔 넣는다.
 *   node --experimental-strip-types scripts/opic-weights.mjs <opic-weights.json>
 * 결과 src/lib/exam/opic/weights.json은 서버(api/exam/opic/weights)가 내주므로, 비중만 바뀌면 이 파일만 새로 올리면 된다.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { ROLEPLAYS } from "../src/lib/exam/opic/bank.ts";

const TOPIC = {
  "집": "home", "영화 보기": "movies", "공연 보기": "shows", "공원 가기": "parks", "쇼핑": "shopping", "카페 가기": "cafes", "음악 듣기": "music", "독서": "reading",
  "요리": "cooking", "걷기·조깅": "walking", "국내 여행": "domestic", "해외여행": "abroad", "집에서 보내는 휴가": "staycation", "해변": "beach", "헬스장": "fitness",
  "직장": "workplace", "하이킹": "hiking", "수영": "swimming", "TV 보기": "tv", "게임하기": "games", "자전거": "cycling", "악기 연주": "instrument", "경기 관람": "sportsgames",
  "가족·친구": "family", "음식": "food", "재활용": "recycling", "지형과 자연": "nature", "날씨와 계절": "weather", "인터넷": "internet", "대중교통": "transport", "은행": "banks",
  "호텔": "hotels", "약속 잡기": "plans", "건강 관리": "health", "음식점": "restaurants", "모임": "gatherings", "옷차림": "clothes", "산업과 직업": "jobs", "가구": "furniture",
  "휴대전화와 기기": "phones", "집안일": "chores", "명절": "holidays", "도서관": "library", "미용실": "hair", "지역 축제": "festivals", "동네와 이웃": "neighborhood",
  "자유 시간": "freetime", "전화 통화": "calls", "도시와 시골": "citycountry", "환경": "environment",
};
const PLAY = {
  "은행 계좌": "bank", "공연 표": "tickets", "카페 단체 주문": "cafeorder", "식당 예약": "restaurantbooking", "여행 상품": "tour", "차 빌리기": "carrental", "물건 구매": "purchase",
  "친구 기기 빌리기": "borrowdevice", "친척 집 봐주기": "housesit", "병원 예약": "clinic", "호텔 예약": "hotelbooking", "식당 주문": "restaurantorder", "미용실 예약": "haircut",
  "교통편 예매": "trainticket", "친구와의 약속": "meetup", "헬스장 등록": "gym",
};
const PROBLEM = { "못 감": "cannot", "물건 이상": "broken", "분실": "lost", "요금·주문 오류": "charge", "조건 불일치": "mismatch", "취소": "canceled" };

const source = process.argv[2];
if (!source) {
  console.error("쓰는 법: node --experimental-strip-types scripts/opic-weights.mjs <opic-weights.json>");
  process.exit(1);
}
const from = JSON.parse(readFileSync(source, "utf8"));
const skipped = new Set();
const round = (value) => Math.round(value * 10_000) / 10_000;
const renamed = (table, names) =>
  Object.fromEntries(
    Object.entries(table).flatMap(([name, value]) => {
      const id = names ? names[name] : name;
      if (!id) skipped.add(name);
      return id ? [[id, typeof value === "number" ? round(value) : renamed(value)]] : [];
    }),
  );
const bands = (table, names) => ({ low: renamed(table["3-4"], names), high: renamed(table["5-6"], names) });

const out = {
  month: from["기준월"],
  topic: renamed(from.topic, TOPIC),
  angle: renamed(from.angle),
  angleByTopic: renamed(from.angle_by_topic, TOPIC),
  play: renamed(from.roleplay, PLAY),
  problem: renamed(from.rp_problem, PROBLEM),
  pattern: bands(from.pattern),
  finalTopic: bands(from.final_topic, TOPIC),
  finalAngle: bands(from.final_angle),
};
// 공개된 구성에서 아직 못 본 롤플레이도 가끔 나온다 — 가장 드문 것의 3분의 1로.
const least = Math.min(...Object.values(out.play));
for (const { id } of ROLEPLAYS) out.play[id] ??= round(least / 3);
writeFileSync(new URL("../src/lib/exam/opic/weights.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`기준 ${out.month} · 주제 ${Object.keys(out.topic).length} · 롤플레이 ${Object.keys(out.play).length}${skipped.size ? ` · 앱에 없는 이름: ${[...skipped].join(", ")}` : ""}`);
