# 앱 광고 구조

> 광고를 바꾸는 채팅이 먼저 읽는다. **위쪽(손으로 씀)**: 원칙·넣지 않는 곳·보류·사람 할 일. **아래쪽(자동)**: 광고 자리·설정·단위·수익 —
> `npm run ads:map`이 코드(`src/lib/billing/ads.ts`, `src/lib/ads.ts`, `<NativeAdSlot`, `maybeShowInterstitial(`)에서 만들고, main push 때 CI `ads-map`도 다시 만든다.
> 화면·영역은 `hub/app/STRUCTURE.md`("요금·포인트·광고 `billing`"), 손익은 `hub/app/economics.md`, 비용은 `hub/app/costs.md`, 무엇을 지키는지는 `PRODUCT.md` 광고 절.

## 원칙 (손으로 씀)

- **무료·안드로이드만(웹은 카드 광고만).** 구독자·iOS는 광고 없음. "광고 없이 쓰기"가 구독 이유의 하나.
- **카드(네이티브)**(사용자 2026-12-29 시안 승인): 시험 유형 구조도 맨 아래 · 시험 한 판 끝 화면 · 홈 맨 아래 · 퀴즈(수업 퀴즈 포함) 문제 아래 · 끝 화면 · 영상 목록 세 번째 뒤 · 읽기 목록(읽기가 생기면) · 기록 끝. 이 밖에는 늘리지 않는다 — 새 화면은 끝 화면이나 목록일 때만 후보.
- **전면은 끝 화면을 닫을 때만, 하루 한 번**(`interstitialDailyMax`, 이 폰 날짜). 시험 문제 한 판 끝 · 퀴즈 10문제 끝 · 넘겨 보기 끝 · 통화 끝 · 숙제 끝. 들어서자마자·풀다가 닫을 때·이어서 하기처럼 다음 학습으로 가는 버튼에는 없음.
- **배너와 앱을 열 때 광고는 없다.** 설정과 단위는 Play의 옛 앱(2.80 이하)이 읽어서 서버에만 남아 있다 — 최소 지원 버전이 2.81 이상이면 지운다.
- **AdMob 전면 규칙**([AdMob 도움말](https://support.google.com/admob/answer/6201362), 2026-11-01 확인): 콘텐츠 사이 논리적 쉼에만 · 앱 켤 때·끌 때 금지 · 행동마다 금지 · 과제 중·페이지가 열린 직후 갑자기 금지 · 미리 받아 두기.
- **웹(`src/lib/webAds.ts`·`WebAdSlot`):** `NativeAdSlot`과 같은 자리에 AdSense 반응형 광고 하나, 무료만(`/api/ads/config` native.enabled). Vercel `NEXT_PUBLIC_ADSENSE_CLIENT`·`NEXT_PUBLIC_ADSENSE_SLOT_FEED`를 넣어야 켜짐(지금 꺼짐), `/ads.txt`는 서버가 만듦.
- **보상형은 오픽 답변 분석 하나**(사용자 2026-12-31): 무료가 한 문제를 말한 뒤 "광고 2편 보고 이 답 분석받기"를 누를 때만. 저절로 뜨지 않고, 누르기 전에 몇 편에 무엇을 받는지 보인다. 두 편이 채워지면 반드시 하나를 주고(서버가 AdMob 확인을 받은 것만 셈), 분석이 실패하면 돌려준다. 하루 2개까지. 웹·iOS에는 버튼이 없다. 채팅 보상형은 꺼 둠(사용자 2026-10-20 "광고 보고 더 주는 건 거부감").
- **값은 서버에서.** 하루 횟수·간격·켜고 끄기는 Vercel `ADS_*` → 앱 빌드 없이 조정. 자리 자체는 앱 빌드.
- **한 화면에 광고 하나, 맨 위 층만:** 그 자리가 든 층(`FullScreenLayer`·`BodyLayer`, 바닥 화면 0)이 맨 위일 때만 붙고, 위에 다른 층이 덮이거나 키보드가 올라오면 뗀다. 버튼과 한 줄 넘게 띄운다(`spaced`).
- **문제 아래 광고는 문제가 바뀔 때 60초 넘었으면 교체, 문제 도중에는 안 바꿈**(사용자 2026-11-01): `lib/ads.ts` `NATIVE_REFRESH_MS`, 새 광고는 다음 문제가 그려지고 0.5초 뒤.
- **손익이 기준.** 자리·값을 바꾸면 `scripts/sim-users/economics.json`(코드에 있는 자리만)을 맞추고 `npm run sim:economics -- --write`로 다시 계산한다.
- **커뮤니티 숨김**(`src/lib/community.ts`): `talk-list`·`people-tab`·`room-lobby` 카드와 `roomLeave` 전면은 자동 표에 코드로 남아 있지만 화면이 없어 뜨지 않는다.

## 넣지 않는 곳 (손으로 씀)

- **시험 탭 첫 화면·시험 문제를 푸는 화면·실전 모의고사**(설문·녹음·결과)·스크립트 공부, AI 통화 **도중**(사용자 2026-11-26 "그 광고자리는 빼줘"), AI 채팅(잠김 화면 포함), 1:1·단체방·말하는 방 안.
- 읽는 시트와 창: 사전·표현 카드·문장분석·그날 세부·숙제 화면·통화 기록·사용법.
- **소재 수업을 닫을 때 전면:** 어디서나 열려 원래 흐름으로 돌아가는 도중이라 — 끝 화면 카드만.
- **첫 측정:** 설치 직후 온보딩.
- 탭을 열 때·학습 언어 국기를 바꿀 때·영상이나 채팅에서 나올 때 전면. 누르는 버튼 줄 사이.
- 결제 화면: '광고 없이 쓰기'가 구독 이유.

## 보류·다음 (손으로 씀)

- **제휴 상품 카드**(쿠팡·Amazon·Klook 등, `hub/work/drafts/coupang-affiliate.md`): 보류. 그 문서의 "꺼낼 때" 조건이 보이면 사용자에게 먼저 알린다.
- **보상형 전면 광고**(한도에 닿을 때 자동, 건너뛸 수 있음): 플러그인에 있음, 단위 없음. 오픽 보상형 실적을 보고 검토.
- 실제 eCPM이 쌓이면(출시 1~2주) `ads.ts` `AD_REVENUE_USD`를 고치고 손익 다시.

## 사람이 할 일 (손으로 씀)

- 광고가 든 첫 빌드를 Play에 올리기 전: Play Console 앱 콘텐츠 → 광고 "포함", 데이터 보안(광고 ID·기기 식별자, 광고 목적, AdMob 공유). AdMob "개인정보 보호 및 메시지"에서 GDPR 메시지 게시.
- 웹 광고를 켜려면: AdSense 가입 → 사이트 `languagebank.net` 추가·승인 → 반응형 디스플레이 광고 단위 하나 → Vercel에 위 두 값 넣고 재배포. 유럽·영국 동의창은 AdSense "개인 정보 보호 및 메시지"에서 켠다.
- **오픽 광고 분석이 든 빌드를 내기 전:** AdMob 보상형 단위에 서버 측 확인 URL `https://english-chat-mvp.vercel.app/api/ads/ssv`. 시험 광고는 이 확인을 보내지 않아, 분석이 실제로 열리는지는 진짜 광고로만 볼 수 있다.
- 개발 중 실제 광고를 직접 누르지 않는다(계정 정지 위험) — 테스트는 `NEXT_PUBLIC_ADS_TEST=1` 빌드.

<!-- 자동: scripts/ads-map.mjs가 아래를 다시 쓴다. 손으로 고치지 않는다. -->

## 자동: 광고 자리 (코드에서)

### 전면 광고 (건너뛰기는 AdMob이 붙임)

| 순간 | 언제 | 부르는 곳 |
|---|---|---|
| `callEnd` | 끝까지 간 AI 통화(내가 한마디라도 함)의 끝 화면을 ✕·닫기로 닫을 때 — 끝 화면에 들어설 때·중단한 통화·포인트 없음·마이크 거부로 첫 차례에 끝난 통화·통화 정리·글자 숙제로 이어 갈 때는 없음(2026-11-09) | AI 통화 (어디서나 뜨는 층 CallHost `call` · `RoleplayScreen.tsx` |
| `flipEnd` | 단어 넘겨 보기를 끝까지 넘기고 끝 화면을 ✕·바깥으로 닫을 때 — ▶ 퀴즈로 이어 갈 때·도중에 닫을 때는 없음 | 홈·기록 탭 `my` · `studyMap/BankFlip.tsx` |
| `homeworkEnd` | 수업 통화 숙제(퀴즈·대화)의 남은 반쪽을 끝까지 하고 닫을 때(숙제를 다 끝낸 자리) — 한쪽만 했을 때·통화 끝 화면 안 장면은 없음(2026-11-09) | AI 통화 (어디서나 뜨는 층 CallHost `call` · `roleplay/CallReplay.tsx` ／ 홈·기록 탭 `my` · `studyMap/QuizPlayer.tsx` |
| `quizEnd` | 퀴즈 10문제를 다 풀고 나온 끝 화면을 닫을 때 — 이어서 하기를 누르거나 문제를 풀다 닫으면 없음 | 시험 탭 `exam` · `exam/ItemPractice.tsx` ／ 홈·기록 탭 `my` · `notes/NotebookSection.tsx` |
| `roomLeave` | 공개 말하는 방에 몇 분(설정 `roomLeaveMinutes`) 넘게 있다 나올 때 — 커뮤니티 숨김 동안 화면이 없어 안 뜸 | Room 탭 `room` · `rooms/RoomsScreen.tsx` |

전면 광고는 모두 합쳐 하루 1번(설정 `interstitialDailyMax`)까지, 서로 3분(설정 `interstitialMinGapSeconds`) 안에 다시 뜨지 않고, 미리 받아 둔 광고가 있을 때만 뜬다.

### 네이티브 광고 (목록 사이·빈 공간, 앱 카드 모양)

| 화면(피드) | 자리 | 설명 | 영역 · 파일 |
|---|---|---|---|
| `exam-types` | `exam-types-end` | 유형 구조도 맨 아래 네이티브 하나. | 시험 탭 `exam` · `exam/TypeMap.tsx` |
| `home` | `home-end` | 홈 맨 아래 네이티브 하나. | 홈·기록 탭 `my` · `notes/NotebookSection.tsx` |
| `log` | `log-end-${view}` | 기록 끝(배운 것·단어 사전 어느 쪽이든) 네이티브 하나. | 홈·기록 탭 `my` · `notes/NotebookSection.tsx` |
| `people-tab` | `board-after-3` | 세 번째 글 뒤에 네이티브 광고 하나(무료·안드로이드만, lib/ads.ts). 글을 열면 시트가 덮어 멈춘다. | 사람 탭 `people` · `rooms/BoardView.tsx` |
| `people-tab` | `people-after-4` | 네 번째 사람 뒤에 네이티브 광고 하나(무료·안드로이드만). 프로필을 열면 시트가 덮어 멈춘다. | 사람 탭 `people` · `rooms/RoomPeople.tsx` |
| `people-tab` | `people-login` | 로그인 전이면 로그인 카드 아래 빈 공간에 네이티브 하나(무료·안드로이드만) — 📞·로그인 버튼과 띄움. | 사람 탭 `people` · `rooms/PeopleTab.tsx` |
| `quiz-inline` | `${adKey}-${adRound}` | 퀴즈 문제 아래 빈 공간에 네이티브 하나 — 입력칸·버튼과 한 줄 넘게 띄우고, 키보드가 올라오면 숨김, 문제가 바뀔 때 60초 넘었으면 새 광고. | 홈·기록 탭 `my` · `studyMap/InlineQuiz.tsx` |
| `quiz-inline` | `lesson-${itemId}-${adRound}` | 수업 퀴즈 아래 빈 공간에 네이티브 하나(사용자 2026-11-01 ‘수업 퀴즈 단계에도’) — 버튼과 띄우고, 키보드가 올라오면 숨김, 문제가 바뀔 때 60초 넘었으면 새 광고. | 홈·기록 탭 `my` · `studyMap/FrameLesson.tsx` |
| `results` | `call-end` | — | AI 통화 (어디서나 뜨는 층 CallHost `call` · `RoleplayScreen.tsx` |
| `results` | `exam-end` | 시험 문제를 한 판 푼 끝 화면, 버튼 아래 네이티브 하나. | 시험 탭 `exam` · `exam/ItemPractice.tsx` |
| `results` | `flip-end` | — | 홈·기록 탭 `my` · `studyMap/BankFlip.tsx` |
| `results` | `lesson-end-${itemId}` | 끝 화면 점수 아래 네이티브 하나(닫을 때 전면 없음 — 수업은 다른 흐름으로 돌아가는 도중) — 버튼과 한 줄 넘게 띄움. | 홈·기록 탭 `my` · `studyMap/FrameLesson.tsx` |
| `results` | `letters-end` | 글자 퀴즈 끝 화면 아래 네이티브 하나(버튼과 한 줄 넘게 띄움). | 홈·기록 탭 `my` · `studyMap/ScriptPractice.tsx` |
| `results` | `quiz-end-${seed}` | 끝 화면 점수 아래 네이티브 하나(숙제를 다 끝낸 퀴즈면 닫을 때 전면 homeworkEnd) — 버튼과 한 줄 넘게 띄움. | 홈·기록 탭 `my` · `studyMap/QuizPlayer.tsx` |
| `results` | `quizbank-end` | 퀴즈 10문제 끝 화면, 버튼 아래 네이티브 하나(한 줄 넘게 띄움). | 홈·기록 탭 `my` · `studyMap/QuizEnd.tsx` |
| `results` | `replay-end-${scene.kind}` | — | AI 통화 (어디서나 뜨는 층 CallHost `call` · `roleplay/CallReplay.tsx` |
| `room-lobby` | `room-lobby-after-2` | 두 번째 방 뒤에 네이티브 광고 하나(무료·안드로이드만). 방에 들어가면 방 화면이 덮어 멈춘다. | Room 탭 `room` · `rooms/RoomsScreen.tsx` |
| `room-lobby` | `room-lobby-after-5` | 다섯 번째 방 뒤에 하나 더(같은 피드 3개 한도 안, 2026-11-01). | Room 탭 `room` · `rooms/RoomsScreen.tsx` |
| `room-lobby` | `room-lobby-login` | 로그인 전이면 로그인 카드 아래 빈 공간에 네이티브 하나(무료·안드로이드만, 방 밖) — 버튼과 띄움. | Room 탭 `room` · `rooms/RoomsScreen.tsx` |
| `talk-list` | `talk-after-account` | 로그인 전이면 계정 카드 아래에 네이티브 광고 하나(무료·안드로이드만). | 회화 탭 `talk` · `rooms/MessagesTab.tsx` |
| `talk-list` | `talk-between-lists` | — | 회화 탭 `talk` · `rooms/MessagesTab.tsx` |
| `video-library` | `video-library-after-3` | 세 번째 영상 뒤에 네이티브 광고 하나(무료·안드로이드만, lib/ads.ts). | 영상 학습 탭 `video` · `videoLearning/CatalogLibrary.tsx` |

피드 9개, 자리 22개. 플러그인 한도: 한 피드에 광고 3개, 동시에 피드 2개 — 그래서 보이는 탭·맨 위 층에서만 붙이고 키보드가 올라오면 뗀다(`NativeAdSlot` `active`·층).

### 배너 · 앱을 열 때 · 보상형

- **배너 · 앱을 열 때 광고**: 없음. 설정과 단위는 Play의 옛 앱(2.80 이하)만 읽는다.
- **보상형 — 채팅**: **꺼짐**(기본 하루 0번). 켜면 채팅 한도 안내에 "광고 보고 채팅 3번 더"(AdMob 서버 확인 `/api/ads/ssv`).
- **보상형 — 오픽 답변 분석**: 광고 2편 = 답 하나, 하루 2개까지. 시험 탭 · `exam/opic/Doors.tsx`, 서버 `lib/server/opicAccess.ts`.

## 자동: 설정 (서버 `/api/ads/config`, 앱 빌드 없이 Vercel 환경 변수로)

| 설정 | 기본값 | 환경 변수 | 뜻 |
|---|---|---|---|
| `enabled` | 켬 | `ADS_ENABLED` | 꺼 두면 앱은 어떤 광고도 띄우지 않고, 보상도 주지 않는다. |
| `rewardChats` | 3 | `ADS_REWARD_CHATS` | 보상형 광고 한 번 = 채팅 몇 번. |
| `rewardedDailyMax` | 0 | `ADS_REWARDED_DAILY_MAX` | 보상형 광고를 하루 몇 번까지. |
| `opicAdsPerAnswer` | 2 | `ADS_OPIC_ADS_PER_ANSWER` | 오픽 답 하나를 분석받는 데 보는 보상형 광고 수. |
| `opicDailyMax` | 2 | `ADS_OPIC_DAILY_MAX` | 광고로 받는 오픽 답 분석을 하루 몇 번까지. 0이면 끔. |
| `interstitialMinGapSeconds` | 180 | `ADS_INTERSTITIAL_GAP_SECONDS` | 전면 광고 사이 최소 간격(초). |
| `interstitialDailyMax` | 1 | `ADS_INTERSTITIAL_DAILY_MAX` | 한 사람(이 폰)에게 하루 전면 몇 번까지. 0이면 전면 없음. |
| `interstitialAfterChats` | 2 | `ADS_INTERSTITIAL_AFTER_CHATS` | 채팅 화면을 나갈 때 전면 광고를 띄우려면 그 화면에서 이만큼은 보냈어야 한다. |
| `appOpenEnabled` | 켬 | `ADS_APP_OPEN` | 앱을 열 때 광고(앱 오프닝 형식). |
| `appOpenAfterDays` | 3 | `ADS_APP_OPEN_AFTER_DAYS` | 설치(이 기기에서 처음 연 날) 뒤 며칠이 지나야 앱 오프닝 광고를 띄우나 — 처음 쓰는 사람을 바로 놓치지 않게. |
| `appOpenGapHours` | 4 | `ADS_APP_OPEN_GAP_HOURS` | 앱 오프닝 광고 사이 최소 간격(시간). |
| `appOpenAwayMinutes` | 30 | `ADS_APP_OPEN_AWAY_MINUTES` | 다른 앱에 갔다 돌아올 때는 이만큼(분) 넘게 떠나 있었을 때만. |
| `bannerEnabled` | 켬 | `ADS_BANNER` | 둘러보는 화면(My·영상·대화 목록) 아래쪽 배너. 채팅·통화·말하는 방에는 없음. |
| `nativeEnabled` | 켬 | `ADS_NATIVE` | 목록 사이 네이티브 광고(앱 카드 모양, 대화·영상·게시판·사람·방 목록). |
| `roomLeaveMinutes` | 3 | `ADS_ROOM_LEAVE_MINUTES` | 공개 말하는 방에 이만큼(분) 넘게 있다 나오면 전면 광고. 0이면 끔. |
| `videoLeaveMinutes` | 2 | `ADS_VIDEO_LEAVE_MINUTES` | 영상을 이만큼(분) 넘게 보고 나오면 전면 광고. 0이면 끔. |

구독자(라이트·플러스·프리미엄)·iOS는 광고 없음, 웹은 목록 자리에 AdSense만(`src/lib/webAds.ts`, 값 넣기 전엔 꺼짐) — 서버가 `enabled: false`, 앱은 `platform.ts` `adsAvailable()`.

## 자동: 광고 단위 (AdMob, `ads.ts` `ADMOB_UNITS`)

| 형식 | 단위 ID |
|---|---|
| interstitial | `ca-app-pub-8959652589063151/2248687484` |
| rewarded | `ca-app-pub-8959652589063151/3513667692` |
| appOpen | `ca-app-pub-8959652589063151/5222510193` |
| banner | `ca-app-pub-8959652589063151/9312789287` |
| native | `ca-app-pub-8959652589063151/5493440106` |

## 자동: 수익 가정과 손익 (1달러 1,400원)

| 형식 | 1번 수익 낮음 ~ 높음 |
|---|---|
| rewarded | 11.2원 ~ 28.0원 |
| interstitial | 4.2원 ~ 14.0원 |
| appOpen | 2.8원 ~ 11.2원 |
| banner | 0.42원 ~ 1.4원 |
| native | 1.4원 ~ 5.6원 |

출처: 한국 AdMob eCPM 대략값(보상형 $8~20, 전면 $3~10), 가정 2026-10-18. AdMob 실제 eCPM이 쌓이면 `ads.ts` `AD_REVENUE_USD`를 고친다.

가상 사용자 손익(`hub/app/economics.md`, 결제 전환 3%): 가입자 1,000명당 한 달 단가 낮음 **−137,463원** · 중간 **+188,305원** · 높음 **+514,074원**.
무료 한 사람 한 달: 원가 438원, 광고 572원(중간) → +134원.

<!-- 자동 끝 -->
