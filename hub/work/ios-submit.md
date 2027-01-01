# iOS 제출 묶음 (2027-01-01)

> 지금 무엇을 어떤 순서로 하면 App Store에 나가는지, 그리고 App Store Connect에 붙여 넣을 글. 지난 경위는 `drafts/ios-launch.md`.
> **첫 판은 무료만**(사용자 2027-01-01 "IOS는 일단 무료로 출시하면아뇌나"): 결제 화면 · 요금 글 · 🔒 · 요금제 창이 없고, 안드로이드 구독자도 아이폰에서는 무료로 쓴다(애플 지침 3.1.3(b) — 밖에서 산 것은 앱 안에서도 팔 때만 쓸 수 있음). 스위치 `src/lib/platform.ts` `purchasesAvailable`, 팔기 시작할 때 `NEXT_PUBLIC_IOS_BILLING=1`.
> **AI 통화도 숨긴다**(사용자 2027-01-01 "아이폰은 무료통화는 일단 숨겨줘"): 회화 탭과 통화 기록이 없고, 동의 글 · 마이크 권한 글도 통화를 말하지 않는다. 스위치 `platform.ts` `voiceCallAvailable`, 다시 켤 때 `NEXT_PUBLIC_IOS_CALLS=1`과 마이크 권한 글.
> 범위: 배우는 언어는 영어만(앱 언어는 14개), 하단 탭은 시험 · 영상 회화 · 읽기 · MY. 구독에만 있는 것(오픽 답변 분석 · 모의고사 · 여러 유형 고르기)은 줄이 없다. 사람 기능 · AI 채팅 · 옛 영상 학습 · Google 로그인도 없다. 앱 ID 6824542951.
> 아래 글의 이름은 `〔이름〕`.

## 순서

| # | 누가 | 할 일 | 앞에 필요한 것 |
|---|---|---|---|
| 1 | 사람 | 애플 약관 동의 — developer.apple.com/account 와 App Store Connect 비즈니스에 뜨는 동의. 멤버십 기간도 같이 본다. 2026-11-21 올리기가 이것으로 막힘(403 REQUIRED_AGREEMENTS_MISSING_OR_EXPIRED) | 없음 |
| 2 | Claude | 진단 켠 TestFlight 빌드 | 1 |
| 3 | 사람 | 아이폰에서 아래 "기기에서 볼 것" | 2 |
| 4 | Claude | 빌드할 화면과 아래 글을 나란히 놓고 대조(탭 이름과 자리, 모의고사, 광고) → 스크린샷(아이폰 6.3인치 1206×2622 · 아이패드 13인치 2064×2752), 버전 올리기 | 3 |
| 5 | Claude | 심사용 빌드(진단 끔) | 4 |
| 6 | 사람 | 아래 글 붙여 넣기 · 가격 "무료" · 개인정보 라벨 · 연령 등급 · 빌드를 골라 제출. 만들어 둔 구독과 포인트 상품은 **제출에 넣지 않는다** | 5 |

유료 앱 계약 · 세금 · 은행 · 상품 · RevenueCat은 첫 판에 필요 없다. 1번의 무료 앱 계약은 무료 앱에도 필요하다.

1은 애플 확인에 며칠 걸릴 수 있어 먼저 한다.

## 기기에서 볼 것 (3번)

0. 카카오·Apple 로그인(서버에 키를 넣은 뒤, 앱을 다시 빌드하지 않아도 버튼이 생김): 계정 창 → Apple로 계속하기 → 돌아와 로그인됨, 카카오도 같게. 로그아웃 → 같은 계정으로 다시. 계정 삭제 → 아이폰 설정의 Apple로 로그인 목록에서 빠짐. **Apple 키 없이 카카오만 켜면 iOS에는 둘 다 안 보인다**(심사 4.8).

1. 첫 실행: 검은 화면 없이 뜨나, AI 동의 창, [시작] 하나인 시작 화면(언어를 묻지 않음), 노치와 홈 표시줄 여백.
2. 시험 → OPIc → 스크립트 → 문장 하나 → 따라 말하기: 마이크 허용 **직후 바로** 녹음되고 내 말이 글로 나오나. 앱을 껐다 켠 뒤도 한 번.
3. 오픽 문제 카드(기기 점검 없이 바로 문항): 재생을 눌러 질문 음성 → **질문이 끝난 뒤 뜨는 마이크 허용 창** → 허용하면 녹음이 시작되나 → 내 녹음 듣기, 스크립트, 다음 문제. 마이크를 처음 묻는 상태(새로 설치)에서 한 번. 아이폰에서 아직 한 번도 안 해 봄.
4. 하단 탭이 시험 · 영상 회화 · 읽기 · MY 넷이고, 어디에도 통화나 튜터가 없나. 안드로이드에서 통화한 계정으로 로그인해도 같나.
5. 토익·토플 문제 다섯 개 한 판. 계정 창에서 앱 언어 바꾸기.
6. 상단 💬 게시판: 제보 작성(사진 고르기·찍기), 게시판에 올리기, 신고, 차단, 내 글 삭제.
7. 영상 회화(재생 · 줄만 재생), 읽기(낱말 누르기 · 듣기).
8. 어느 화면에도 요금제 · 구독 · 가격 · 🔒이 없나. 안드로이드에서 구독한 계정으로 로그인해도 같나.

## App Store Connect 값

- 카테고리: 교육 (보조: 없음)
- 저작권: `2026 〔판매자 이름〕`
- 지원 URL · 마케팅 URL: `https://www.languagebank.net`
- 개인정보 처리방침: `https://www.languagebank.net/privacy`
- 가격: 무료, 앱 내 구입 없음
- 이용약관(EULA): 애플 표준 약관
- 로그인 필요: 아니요
- 출시 지역: 한국 먼저. 유럽연합은 거래자(DSA) 등록 전에는 뺀다.
- 수출 규정: 표준 암호화만(앱에 이미 신고돼 있어 질문이 안 뜸)

### 한국어

이름(30자): `〔이름〕`

부제(30자):
```
시험 문제와 영상으로 배우는 영어
```

프로모션 텍스트(170자):
```
OPIc 말하기는 스크립트로 준비하고, 질문을 듣고 답해 볼 수 있어요. TOEIC과 TOEFL 문제를 풀고, 짧은 대화 영상과 글로 영어를 익혀 보세요.
```

키워드(100자, 쉼표로):
```
영어회화,영어공부,말하기시험,영어말하기,영어듣기,스피킹,영어독해,영어시험,영어단어,영어표현,영어문장,영어사전,쉐도잉
```

설명:
```
시험 문제로 배우고, 짧은 영상과 글로 익혀 보세요.

■ 영어 시험 연습
OPIc은 등급별 스크립트를 듣고 따라 말하며 내 스크립트로 바꾸고, 질문을 듣고 한 문제씩 답해 녹음을 들어 봅니다. TOEIC은 듣기와 읽기, TOEFL은 읽기 · 듣기 · 쓰기 문제를 풀고 정답의 근거를 글에서 확인합니다. 문제는 모두 직접 만든 것입니다.

■ 영상 회화
일상, 여행, 비즈니스 같은 상황의 짧은 대화 영상을 한 줄씩 다시 듣습니다. 자주 쓰는 표현에는 뜻과 언제 쓰는 말인지가 붙어 있습니다.

■ 읽기와 사전
문학과 기사, 논문을 짧게 나눠 읽습니다. 모르는 낱말은 누르면 뜻이 나오고, 저장해 둘 수 있습니다. 단어와 표현, 문법은 사전에서 찾아봅니다.

앱 화면과 설명은 한국어를 포함한 14개 언어로 볼 수 있습니다.

이 앱은 ACTFL이나 OPIc 시험 주관사와 관계가 없습니다. TOEIC® and TOEFL® are registered trademarks of ETS. This product is not endorsed or approved by ETS.

개인정보 처리방침: https://www.languagebank.net/privacy
```

### 영어(미국)

부제: `Tests, videos and reading`

프로모션 텍스트:
```
Prepare OPIc answers with sample scripts, then hear the question and record your own. Solve TOEIC and TOEFL questions, and learn from short videos and texts.
```

키워드:
```
conversation,learn,practice,esl,speaking,listening,grammar,vocabulary,phrases,dictionary,exam,prep
```

설명:
```
Learn with test-style questions, short videos and short texts.

ENGLISH TEST PRACTICE
OPIc: listen to sample scripts by level, say them aloud, make them your own, then answer one question at a time and play back your recording. TOEIC: listening and reading. TOEFL: reading, listening and writing. After you answer, the app shows the evidence in the text. All questions are our own.

SHORT VIDEOS
Replay short conversation videos line by line, from everyday life to travel and business. Common expressions come with their meaning and when to use them.

READING AND DICTIONARY
Read literature, articles and papers in small parts. Tap a word to see its meaning and save it, or look up words, expressions and grammar in the dictionary.

The app itself is available in 14 languages.

This app is not affiliated with ACTFL or the administrators of the OPIc test. TOEIC® and TOEFL® are registered trademarks of ETS. This product is not endorsed or approved by ETS.

Privacy Policy: https://www.languagebank.net/privacy
```

상표: 오픽·토익·토플(OPIc·TOEIC·TOEFL)은 부제·키워드·앱 이름·프로모션 제목에 넣지 않고 설명에서 사실로만 쓴다(심사 지침 2.3.7). 토익·토플을 적은 글에는 ETS 안내 문장을 함께 둔다. 앱 안에서는 시작 화면에 한 번.

### 심사 메모 (App Review Information → Notes)

```
No login is required. The app opens right after the AI data consent screen is accepted. Creating an account is optional.

How to review
1. Launch: accept the consent screen (it names the AI providers that receive text and voice: OpenAI, Anthropic, ElevenLabs, Mistral AI), then tap Start.
2. Tests: first tab. For OPIc, tap the question card, press play, then answer; microphone access is requested after the first question plays. The answer is recorded on the device and can be played back. TOEIC and TOEFL are multiple-choice, listening and word-order questions.
3. Speaking practice: first tab > OPIc > Scripts > any script > tap a sentence > tap the microphone and read it aloud. The recording is transcribed and compared with the sentence.
4. Videos: second tab. Reading: third tab. Saved items and dictionary: fourth tab.
5. Account deletion: profile icon in the top bar > Edit > Delete account.

User-generated content is limited to one notices and reports board (speech bubble in the top bar). Members can post text reports about the app; names, profiles, images and direct messages are not shown or available there. Posts are checked by automated moderation before they appear, every post can be reported, its author can be blocked, a post reported by three people is hidden until we review it, and the operator can remove any post. Reading needs no account; posting needs one.
This version is completely free. It has no in-app purchases, no subscriptions and no paid features, and it does not refer to any offered elsewhere.
The app is not affiliated with ACTFL or ETS. All test questions were written for this app.
Recordings are discarded by our server after transcription. The app does not track users and shows no ads.
```

2026-10의 2.1 질문(실기기 녹화 + 7개 답)이 다시 올 수 있다. 3번 점검 때 화면 기록을 켜서 녹화를 하나 남겨 둔다.

### 개인정보 라벨

추적: 아니요. 모두 "앱 기능" 목적.

| 항목 | 사용자와 연결 | 무엇 |
|---|---|---|
| 이메일 주소 · 이름 | 예 | 로그인한 경우만(카카오·Apple에서 받는 것 포함) |
| 사용자 ID | 예 | 앱 식별자, 계정 |
| 구입 내역 | 예 | 첫 판은 팔지 않지만 RevenueCat 코드가 앱에 들어 있어 그대로 체크 |
| 오디오 데이터 | 아니요 | 따라 말하기 받아쓰기(우리 서버에 안 남김, 제공사가 잠시 보관할 수 있음) |
| 사진 | 예 | 프로필 사진, 제보에 붙인 사진 |
| 기타 사용자 콘텐츠 | 예 | 게시판에 올린 제보, 로그인한 경우 내 스크립트 · 저장한 단어 |
| 고객 지원 | 예 | 운영자에게 보낸 제보 |
| 제품 상호 작용 | 예 | 사용 횟수, 학습 기록 |

### 연령 등급

설문을 새로 답한다(2026-01-31부터 새 질문). 사용자 간 메시지 · 광고: 아니요. **사용자 제작 콘텐츠: 예**(공지·제보 게시판 — 신고·차단·자동 검사 있음). AI와 대화하는 화면은 없지만 문장에 대해 물으면 AI가 글로 답하므로, AI 기능을 묻는 항목에는 있다고 답한다. 폭력·선정·도박: 없음. 처리방침이 14세 미만을 대상으로 하지 않는다고 적으므로 결과가 그보다 낮으면 더 높은 등급을 고른다.

### 팔기 시작할 때

필요한 것: 유료 앱 계약 · 세금 · 은행 → 상품 → RevenueCat 연결 → `NEXT_PUBLIC_IOS_BILLING=1`로 빌드 → 설명에 자동 갱신 안내와 이용약관(EULA) 링크, 심사 메모에 결제 자리. Small Business Program(수수료 15%)도 그때 신청한다. 지금 App Store Connect에 만들어져 있는 것: 구독 `lite_monthly` · `plus_monthly` · `premium_monthly`, 소모품 `points_30` · `points_60` · `points_200` · `points_500`. 실제 가격은 사람이 확인.
- 모의고사권(1회 구매)을 넣으면 새 소모품 id, 서버 지급, 결제 화면이 필요하다.
- 첫 상품은 앱 버전과 **같이** 제출해야 한다. 빠지면 결제 화면이 비어 거절된다(지침 2.1(b)).
- 쓰지 않을 상품은 제출에서 뺀다.
