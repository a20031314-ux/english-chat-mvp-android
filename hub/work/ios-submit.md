# iOS 제출 묶음 (2026-12-31)

> 지금 무엇을 어떤 순서로 하면 App Store에 나가는지, 그리고 App Store Connect에 붙여 넣을 글. 지난 경위는 `drafts/ios-launch.md`.
> 범위: 배우는 언어는 영어만(앱 언어는 14개), 하단 탭은 시험 · 회화 둘, 상단 공지·제보 게시판. 영상 학습·사용법·다른 학습 언어·문장 고치기·사람 기능·AI 채팅 화면·광고·Google 로그인 없음, 준비 중인 시험 유형과 모의고사 줄은 안 보임. 앱 ID 6824542951.
> **아직 안 정해진 것: 요금 구성.** 아래에서 "상품" 줄만 바뀐다.

## 순서

| # | 누가 | 할 일 | 앞에 필요한 것 |
|---|---|---|---|
| 1 | 사람 | 애플 약관 동의 — developer.apple.com/account 와 App Store Connect 비즈니스에 뜨는 동의. 멤버십 기간도 같이 본다. 2026-11-21 올리기가 이것으로 막힘(403 REQUIRED_AGREEMENTS_MISSING_OR_EXPIRED) | 없음 |
| 2 | Claude | 진단 켠 TestFlight 빌드 | 1 |
| 3 | 사람 | 아이폰에서 아래 "기기에서 볼 것" | 2 |
| 4 | 사람 | 요금 구성 정하기 | 없음 |
| 5 | 사람 | 유료 앱 계약 · 세금 · 은행이 "활성"인지, Small Business Program(수수료 15%) 신청 | 1 |
| 6 | 사람 | 상품 만들기·고치기(App Store Connect) → RevenueCat 연결 | 4 · 5 |
| 7 | Claude | 스크린샷(아이폰 6.3인치 1206×2622 · 아이패드 13인치 2064×2752), 요금 반영, 버전 올리기 | 3 · 4 |
| 8 | Claude | 심사용 빌드(진단 끔) | 6 · 7 |
| 9 | 사람 | 아래 글 붙여 넣기 · 개인정보 라벨 · 연령 등급 · 빌드와 상품을 골라 제출 | 8 |

기간이 걸리는 것은 1·5(애플 확인)이므로 먼저 한다.

## 기기에서 볼 것 (3번)

0. 카카오·Apple 로그인(서버에 키를 넣은 뒤, 앱을 다시 빌드하지 않아도 버튼이 생김): 계정 창 → Apple로 계속하기 → 돌아와 로그인됨, 카카오도 같게. 로그아웃 → 같은 계정으로 다시. 계정 삭제 → 아이폰 설정의 Apple로 로그인 목록에서 빠짐. **Apple 키 없이 카카오만 켜면 iOS에는 둘 다 안 보인다**(심사 4.8).

1. 첫 실행: 검은 화면 없이 뜨나, AI 동의 창, 바로 영어 튜터 고르기(언어를 묻지 않음), 노치와 홈 표시줄 여백.
2. 통화: 마이크 허용 **직후 바로** 듣고 말하나. 앱을 껐다 켠 뒤도 한 번. 틀리게 말하면 코치 카드가 뜨나.
3. 오픽 문제 카드(기기 점검 없이 바로 문항): 재생을 눌러 질문 음성 → **질문이 끝난 뒤 뜨는 마이크 허용 창** → 허용하면 녹음이 시작되나 → 무료는 내 녹음, 모범답안, 답안 분석 🔒(→ 요금제 창), 다음 문제, 구독하면 분석 결과 → 다시 답변. 마이크를 처음 묻는 상태(새로 설치)에서 한 번. 아이폰에서 아직 한 번도 안 해 봄.
4. 오픽 모의고사 40분(1회는 무료): 화면이 안 꺼지는지, 다른 앱에 갔다 와도 이어지는지.
5. 토익·토플 문제 다섯 개 한 판. 계정 창에서 앱 언어 바꾸기.
6. 상단 💬 게시판: 제보 작성(사진 고르기·찍기), 게시판에 올리기, 신고, 차단, 내 글 삭제.
7. 결제(샌드박스): 상품 이름·가격, 구독, 포인트, 복원.

## App Store Connect 값

- 카테고리: 교육 (보조: 없음)
- 저작권: `2026 〔판매자 이름〕`
- 지원 URL · 마케팅 URL: `https://www.languagebank.net`
- 개인정보 처리방침: `https://www.languagebank.net/privacy`
- 이용약관(EULA): 애플 표준 약관
- 로그인 필요: 아니요
- 출시 지역: 한국 먼저. 유럽연합은 거래자(DSA) 등록 전에는 뺀다.
- 수출 규정: 표준 암호화만(앱에 이미 신고돼 있어 질문이 안 뜸)

### 한국어

이름(30자): `영어공부` — App Store Connect가 이미 쓰는 이름이라고 막으면 `영어공부 - 시험준비, 회화`(사용자 2027-01-01). 홈 화면 이름은 어느 쪽이든 `영어공부`

부제(30자):
```
AI 통화로 배우는 영어 회화
```

프로모션 텍스트(170자):
```
AI 튜터와 통화하고, 틀린 문장은 바로 고쳐 보세요. OPIc 말하기는 스크립트로 준비하고, 질문을 듣고 답해 볼 수 있어요.
```

키워드(100자, 쉼표로):
```
영어회화,말하기시험,전화영어,영어말하기,영어듣기,스피킹,문장교정,발화,모의고사,영어시험,AI튜터
```

설명:
```
읽기는 되는데 말이 막힌다면, 먼저 말해 보고 고쳐 보세요.

■ AI 튜터와 통화
주제를 고르지 않아도 튜터가 먼저 말을 겁니다. 틀린 문장은 통화가 끊기지 않게 화면에 조용히 고쳐 보여 주고, 따라 말하면 확인해 줍니다. 끝나면 고친 문장과 "이렇게도 말할 수 있었어요"를 다시 연습합니다.

■ 영어 시험 연습
OPIc은 문장 틀과 모범답안으로 내 스크립트를 만들고, 질문을 듣고 한 문제씩 말해 봅니다. 구독하면 답변마다 고칠 문장을 분석해 주고, 40분 모의고사도 모두 풀 수 있습니다. TOEIC은 단문 빈칸(Part 5), TOEFL은 문장 만들기를 풀고 까닭을 확인합니다. 문제는 모두 직접 만든 것입니다.

앱 화면과 설명은 한국어를 포함한 14개 언어로 볼 수 있습니다.

구독은 확인 시 Apple 계정으로 결제되며, 기간이 끝나기 24시간 전까지 해지하지 않으면 자동으로 갱신됩니다. 해지는 App Store 계정 설정에서 할 수 있습니다.

예상 등급은 앱의 자체 분석이며, 이 앱은 ACTFL이나 OPIc 시험 주관사와 관계가 없습니다. TOEIC® and TOEFL® are registered trademarks of ETS. This product is not endorsed or approved by ETS.

이용약관: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
개인정보 처리방침: https://www.languagebank.net/privacy
```

### 영어(미국)

부제: `Speak English with an AI tutor`

프로모션 텍스트:
```
Call an AI tutor and fix your sentences as you go. Prepare OPIc-style answers with sentence patterns, then hear the question and record your own.
```

키워드:
```
conversation,learn,practice,esl,speaking,fluency,listening,grammar,mock,test,exam,phone,call,prep
```

설명:
```
If you can read English but freeze when you speak it, speak first and fix it after.

CALL AN AI TUTOR
The tutor starts the conversation. When a sentence is wrong, the corrected version appears quietly on screen without stopping the call. Say it again and the app checks it.

ENGLISH TEST PRACTICE
OPIc: build your own script from sentence patterns and sample answers, then answer one question at a time. A subscription adds analysis of each answer and a 40-minute mock test with an estimated level range. TOEIC: incomplete sentences (Part 5). TOEFL: build a sentence. All questions are our own.

The app itself is available in 14 languages.

Payment is charged to your Apple Account at confirmation. Subscriptions renew automatically unless canceled at least 24 hours before the end of the period. Cancel in your App Store account settings.

Estimated levels are the app's own analysis. This app is not affiliated with ACTFL or the administrators of the OPIc test. TOEIC® and TOEFL® are registered trademarks of ETS. This product is not endorsed or approved by ETS.

Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://www.languagebank.net/privacy
```

상표: 오픽·토익·토플(OPIc·TOEIC·TOEFL)은 부제·키워드·앱 이름·프로모션 제목에 넣지 않고 설명에서 사실로만 쓴다(심사 지침 2.3.7). 토익·토플을 적은 글에는 ETS 안내 문장을 함께 둔다. 앱 안에서는 시작 화면(튜터 고르기)에 한 번.

### 심사 메모 (App Review Information → Notes)

```
No login is required. The app opens right after the AI data consent screen is accepted. Creating an account is optional.

How to review
1. Launch: accept the consent screen (it names the AI providers that receive text and voice: OpenAI, Anthropic, ElevenLabs, Mistral AI), then pick one of two English tutors.
2. AI call: second tab (speech bubble) > Call. Allow the microphone and speak. Corrections appear on screen during the call.
3. Tests: first tab. For OPIc, tap the question card, press play, then answer; microphone access is requested after the first question plays. The answer is recorded on the device. Analysis of answers and the 40-minute mock test (lock icon) require a subscription; without one, the app offers script practice and the plan screen. TOEIC and TOEFL are multiple-choice and word-order questions.
4. Subscriptions: "Plan" at the top right. Terms of Use, Privacy Policy and Restore Purchases are on the same screen.
5. Account deletion: profile icon in the top bar > Edit > Delete account.

User-generated content is limited to one notices and reports board (speech bubble in the top bar). Members can post text reports about the app; names, profiles, images and direct messages are not shown or available there. Posts are checked by automated moderation before they appear, every post can be reported, its author can be blocked, a post reported by three people is hidden until we review it, and the operator can remove any post. Reading needs no account; posting needs one.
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
| 구입 내역 | 예 | RevenueCat |
| 오디오 데이터 | 아니요 | 통화·시험 답 받아쓰기(우리 서버에 안 남김, 제공사가 잠시 보관할 수 있음) |
| 사진 | 예 | 프로필 사진, 제보에 붙인 사진 |
| 기타 사용자 콘텐츠 | 예 | 통화에서 고친 문장, 게시판에 올린 제보, 로그인한 경우 시험 답의 글과 내 스크립트 |
| 고객 지원 | 예 | 운영자에게 보낸 제보 |
| 제품 상호 작용 | 예 | 사용 횟수, 학습 기록 |

### 광고를 넣을 때

첫 제출은 광고 없이(워크플로 `ads` 끔). 광고를 넣은 빌드(`ads` 켬)를 올리기 전에 위 표와 아래를 같이 고친다([Google 안내](https://developers.google.com/admob/ios/privacy/data-disclosure), 2026-12-31 확인).

| 항목 | 연결 | 목적 |
|---|---|---|
| 기기 ID · 광고 데이터 · 제품 상호 작용 · 대략적 위치(IP에서) | 아니요 | 타사 광고 |
| 충돌 데이터 · 성능 데이터 | 아니요 | 분석 |

추적은 그대로 아니요(동의를 묻지 않고 개인 맞춤이 아닌 광고만 요청). 연령 등급 설문의 광고는 예로 바꾼다. 심사 메모의 "광고 없음"도 지운다.

### 연령 등급

설문을 새로 답한다(2026-01-31부터 새 질문). 사용자 간 메시지 · 광고: 아니요. **사용자 제작 콘텐츠: 예**(공지·제보 게시판 — 신고·차단·자동 검사 있음). AI 대화가 있다고 답한다. 폭력·선정·도박: 없음. 처리방침이 14세 미만을 대상으로 하지 않는다고 적으므로 결과가 그보다 낮으면 더 높은 등급을 고른다.

### 상품

요금 구성이 정해지면 채운다. 오픽 모의고사 4회부터와 답안 분석이 구독에 들어 있어(한 달 답변 60 · 120 · 300개) 구독 상품 없이는 iOS에서 열 수 없다. 지금 만들어져 있는 것: 구독 `lite_monthly` 4,900원 · `plus_monthly` 6,500원 · `premium_monthly` 12,900원, 소모품 `points_30` · `points_60` · `points_200` · `points_500`. App Store Connect의 실제 가격은 사람이 확인.
- 모의고사권(1회 구매)을 넣으면 새 소모품 id, 서버 지급, 결제 화면이 필요하다.
- 첫 상품은 앱 버전과 **같이** 제출해야 한다. 빠지면 결제 화면이 비어 거절된다(지침 2.1(b)).
- 쓰지 않을 상품은 제출에서 뺀다.
