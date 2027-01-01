import assert from "node:assert/strict";
import test from "node:test";
import { authorOf, keepNotes, lineProblem, paragraphsOf, piecesOf, sentencesOf } from "./newsText.ts";

test("본문 — 사진 설명·SNS 글·인용 상자는 빼고, 그것을 가리키던 문장도 뺌", () => {
  const html = `<div class="wp-caption"><a><img/></a><p class="wp-caption-text">Photo by A.</p></div>
<p>It&#39;s a <a href="x">small</a> town&nbsp;&#8212; and proud.</p><blockquote><p>Tweet text here.</p></blockquote>
<div><div><p>Related story.</p></div><p>Box.</p></div><p>She wrote:</p><p>Here are some of the photos.</p><p><strong>A heading</strong></p><p>Dr. Kim left. He came back at 5 p.m. on Monday.</p>`;
  assert.deepEqual(paragraphsOf(html), [["It's a small town — and proud."], ["Dr. Kim left.", "He came back at 5 p.m. on Monday."]]);
  assert.equal(paragraphsOf("<p><em>This article was originally published by Example.</em></p><p>Text.</p>"), null);
  assert.deepEqual(sentencesOf("“Come in.” He sat. J. R. Smith spoke."), ["“Come in.”", "He sat.", "J. R. Smith spoke."]);
});

test("글쓴이 — 옮긴 글과 이름 없는 글은 쓰지 않음", () => {
  const by = (label: string, name: string) => `<div class='contributor-name'><span class='credit-label'>${label}</span><a href='x' class='user-link'>${name}</a></div>`;
  assert.equal(authorOf(by("Written by", "Ana&#039;s B") + by("Written by", "Ana&#039;s B")), "Ana's B");
  assert.equal(authorOf(by("Translated (English) by", "Clara G")), null);
  assert.equal(authorOf(by("Written by", "Guest Contributor")), null);
  assert.equal(authorOf("<p>no byline</p>"), null);
});

test("편 나누기 — 문단을 자르지 않고 차례 그대로", () => {
  const sizes = [120, 80, 150, 90, 200, 60];
  const pieces = piecesOf(sizes, (one) => one);
  assert.deepEqual(pieces.flat(), sizes);
  assert.equal(pieces.length, 2);
  assert.deepEqual(piecesOf([40], (one) => one), [[40]]);
});

test("해석의 흠 — 빠진 수·남은 영어·지나친 길이", () => {
  const t = "In 2018, more than 1,200 people came to the small town for the festival.";
  assert.equal(lineProblem({ t, k: "2018년에 1200명이 넘는 사람이 축제를 보러 그 작은 마을에 왔다." }), null);
  assert.match(lineProblem({ t, k: "2013년에 1,200명이 넘는 사람이 축제를 보러 그 작은 마을에 왔다." })!, /2018/);
  assert.match(lineProblem({ t, k: "2018년 1200 more than people came 축제." })!, /untranslated/);
  assert.match(lineProblem({ t, k: "2018 1200 왔다." })!, /shorter/);
  // 단위를 바꿔 옮긴 수는 모델 검사에 맡긴다.
  assert.equal(lineProblem({ t: "The project cost 350 million dollars in all.", k: "이 사업에는 모두 3억 5천만 달러가 들었다." }), null);
});

test("낱말 뜻과 주석 — 그 문장에 있는 것만, 겹치지 않게", () => {
  const got = keepNotes("The region’s farmers took part in the festival.", [["region's", "지역의"], ["farm", "농장"], ["festival", "festival"], ["farmers", "농부"], "x"], [["took part in", "참여하다", "함께할 때 써요."], ["part in the", "부분", "겹쳐요."], ["take part in", "참여하다", "없어요."]]);
  assert.deepEqual(got, { w: [["region’s", "지역의"], ["farmers", "농부"]], n: [["took part in", "참여하다", "함께할 때 써요."]] });
  assert.deepEqual(keepNotes("Hi there.", null, undefined), {});
});
