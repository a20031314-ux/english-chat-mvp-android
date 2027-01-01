# 앱 전체구조

> 모든 채팅이 시작할 때 자동으로 읽는다(CLAUDE.md). **고치기 전에** 여기서 바꿀 곳이 어느 영역이고 누가 같이 쓰는지 보고,
> **고친 커밋에서** 이 문서도 고친다. 기능 이름·코드 한 줄씩은 `hub/app/FEATURES.md`(기능 장부), 무엇을 지키는지는 `PRODUCT.md`, 서버가 저장하는 것은 `hub/app/data-map.md`.
>
> - 위쪽(손으로 씀): 지금 화면 흐름·들어가는 길·영역 사이 규칙. 화면·흐름·탭·영역이 바뀌면 그 줄을 새로 쓴다 — 예전 모양은 적지 않는다(경위는 `hub/chat/log/`, 2026-11-09까지의 판 `hub/archive/STRUCTURE-top-2026-11-09.md`).
> - 아래쪽(자동): 탭·영역별 코드·API·화면끼리 신호·안 쓰는 코드. `node scripts/structure.mjs`가 코드에서 만든다(main push 때 CI도 다시 만듦).
>   새 화면 파일·API·페이지는 `scripts/structure.json` 자리표에 영역을 정해 넣는다 — 빠지면 CI `structure`와 끝내기 훅이 막는다.
> - 구조가 안 바뀐 커밋(버그 수정·문구 등)은 그 채팅의 `hub/chat/log` 항목에 `- 구조: 변화 없음` 한 줄.

## 화면 흐름 (손으로 씀)

> **커뮤니티 숨김**(사용자 2026-12-29): 스위치 하나 `src/lib/community.ts` `COMMUNITY_OPEN`(지금 false) → `platform.ts` `socialFeaturesEnabled()`. 하단은 **홈 │ 시험 │ 회화 │ 영상 학습 │ 읽기 │ MY**(사용자 2027-01-01).
> **영어 밖의 언어 배우기도 숨김**(사용자 2026-12-31): 스위치 `src/lib/otherLanguages.ts` → 배우는 언어는 누구나 영어(`learningLanguages.ts` readStoredTargetLanguage). 아래에서 "시험이 없는 언어만"인 **홈 │ 기록**은 켠 빌드(`NEXT_PUBLIC_ALL_LANGUAGES=1`)에서만 보인다.
> 아래 그림의 1:1·단체방·사람·Room·친구 초대·창구는 코드와 서버만 남아 있고 화면에는 없다(점검용으로 켠 빌드: `NEXT_PUBLIC_COMMUNITY=1`).
> 옛 링크 `?screen=people·rooms·messages` → 회화, `vocab` → 기록, 영어면 기록(`log`·`vocab`) → MY. 창구 주소 첫 화면·`/door/…` → 본 앱(307, `next.config.ts`). 초대 링크 환영 시트와 초대 보상·소식도 커뮤니티와 같이 숨김(`socialFeaturesEnabled`).

```
앱 열기 ─ AI 동의(iOS만) ─ 시작 화면(처음 설치만 — [시작] 하나, 다른 언어를 열면(lib/otherLanguages.ts) 국기 여러 개 ✓가 앞에, LanguagePick·lib/firstLanguage.ts)
        ─ 새로워진 점(업데이트 뒤 한 번)
│
상단바   영어는 홈에만(AppHome topBar, 요금제를 팔지 않는 iOS에는 없음 platform.ts purchasesAvailable): 요금제 아이콘(BillingScreen, 남은 포인트가 있으면 포인트도) → 결제 화면. 계정 창은 어디서 부르든 뜨게 AccountCard host가 붙어 있다
│        시험이 없는 언어: (다른 언어를 열었을 때만 — 내 배울 언어 국기, LanguageSettingsButton·lib/myLanguages.ts) · 요금제 · 제보 ReportsButton · 계정 AccountCard compact(맨 위 앱 언어 줄)
공지 한 줄  NoticeBoard NoticeLine — 안 본 공지가 있으면 어느 탭이든 맨 위, 누르면 NoticePages(지난 공지도), ✕면 접힘. 제보는 MY의 ReportsButton(제보와 운영자 답변 · 제보 작성 FeedbackSheet), /api/notice-board, 운영자는 /ops 게시판
│        └ (숨김 lib/guideOpen.ts) ? 사용법 GuideSheet — 상단바·퀴즈·기록 머리의 ?, 새로워진 점 "자세히". 장마다 칸 칩 + 넘겨 보기 SlideDeck(lib/guide/slides.ts·/api/guide slides=1, 14개 앱 언어)
│        └ 업데이트 배너
하단 탭  영어 = 홈 │ 시험 │ 회화 │ 영상 학습 │ 읽기 │ MY · 그 밖 = 홈 │ 회화 │ 기록   (아이콘만, features.ts bottomTabs — 맨 앞이 첫 화면, 영어인지는 exams.ts hasExams. 새 탭은 bottomTabs에 id 하나 + AppHome labelOf·화면 한 칸)
│
├ 홈 map(영어) ─ 목표가 없으면 home/GoalCheck(준비하는 시험 여러 개 → 시험마다 지금 · 목표, lib/home/goals.ts learnGoals.v1 이 폰. TOEIC 목표 = points.ts goalScore) → home/HomeTab
│          ├ 오늘의 학습 home/TodayStudy — 가로 카드 셋(무엇을 낼지 lib/home/plan.ts planFor, 다 했나·이어 가기·시험 돌려 가기 today.ts, todayPlan.v1 이 폰) → ItemPractice only · 스크립트 · ScenePlayer · Reader · startCall. 다 한 것은 lib/studied.ts와 통화 기록으로 앎
│          ├ 최근에 한 것(오픽 결과 · 푼 문제 · 하던 글과 영상 · 내 스크립트)
│          └ 추천 줄 넷(시험 · 영상 · 회화 · 읽기) — 차례 lib/home/shelves.ts shelfOrder(homeOrder.v1 이 폰)
├ 홈 map(시험이 없는 언어) ─ StudyMapTab view="home"
│          처음(서버에 단계 없음) → 첫 측정 studyMap/FirstCheck(글자 → 단계 문단 [어려워요 · 딱 맞아요 · 쉬워요] → 시작 단계, curriculum/firstCheck.ts·spotLoad loadParas — 다시 재지 않고 퀴즈로 고쳐 감. 기록 탭도 같음)
│          본문 notes/NotebookSection HomeBody
│          ├ 퀴즈 칸(오늘 n/10 useAnsweredToday, 시작 | 계속) → QuizLayer 전체 화면(✕·?) → Quizbank → InlineQuiz → QuizPlayer — 한 흐름(hub/app/QUIZ.md)
│          │    10문제마다 끝 화면 QuizEnd(맞은 수 · 다시 볼 것 → 그 카드 · 다음 할 것 = 오늘의 학습 줄 · 계속)
│          │    다른 화면이 맡긴 열쇠(quizFocus.ts focusQuiz — 배운 것 부족한 칩·넘겨 보기 끝)면 홈으로 와서 바로 열림
│          ├ 오늘의 학습 studyMap/TodayCards: 넘겨 보기(BankFlip, 낱말은 useHomeFlipWords 퀴즈 구간)
│          │    · 글자부터(lettersFirst.ts)면 오늘의 글자 묶음 → 기록 탭 사전 글자 칸(lettersOpen.ts) · 튜터와 통화(→ 튜터 화면, 오늘 통화하면 빠짐)
│          └ 이어 보기(영상 학습 탭이 남은 사람만 — 마지막 저장 영상 videoStudySessions → 영상 탭 openVideo)
│
├ 시험 exam(영어만) ─ exam/ExamTab — 시험마다 한 묶음씩 한 화면에 이어짐(고른 시험 먼저, lib/exams.ts 목록·이름·열림), 묶음마다 제목 · 지금 풀 문제 · 기능 칸(수는 kit.amounts) — ExamKit(lib/exam/kit.ts, ExamTab KITS에 등록 — 토익·토플은 lib/exam/items.ts 문제 — 자료 toeic.json·toefl.json, 소리·사진 public/exam/<시험>/, 오픽은 opic/OpicExam)
│          ├ 지금 풀 문제 카드(kit.next, 실제 첫 화면 exam/QuestionFace) → Practice 전체 화면(exam/ItemPractice — 한 문장 문제는 QuestionView, 지문·소리·단어 완성은 exam/SetQuestion, 지문 하나는 끝까지 이어 풀고 다섯 문제가 넘으면 끝 화면 ✓·✗)
│          │    답한 뒤: 근거 칠하기와 주석, 틀리면 그 항목의 문법 카드 📕(lib/exam/notes.ts pieces — proof·notes, exam/NoteTag → 사전 시트·소재 수업) · 칠한 문장 → exam/SentenceLayer(exam/SentenceScreen SentenceBody — 뜻·듣기·DictNotes)
│          ├ 목표 범위(kit.goal이 있는 시험만 — 지금 TOEIC, 연필로 700·900·990점 고르기 points.ts goalScore examGoal.v1.<시험> 이 폰) → exam/GoalScreen [문제 유형 | 단어](확실히 익힌 수 · 항목 목록은 lib/exam/points.ts, 누르면 문법 카드 grammarBook/en.ts grammarOfPoint → openLesson · 단어는 lib/exam/words.ts → exam/WordPractice, examWords.v1.<시험>, 계정 열쇠 k:) → 지금 물을 것만 Practice(lib/exam/mastery.ts goalUnit, examPoints.v1.<시험>, 계정 열쇠 p:)
│          ├ 유형별 학습 → exam/TypeMap 유형 구조도(kit.groups) → exam/ItemList 그 유형의 문제들(첫 화면 · 학습함 표시와 날짜) → Practice
│          ├ 스크립트(kit.Study — 오픽만)
│          ├ 실전 모의고사(kit.Mock이 있는 시험만)
│          └ 기록(kit.Past — ItemPast [전체 | 틀린 문제] → 그 문제 다시 · 휴지통으로 삭제, examSolved.v1.<시험>)
│          오픽 = opic/OpicExam opicKit(유형 묶음·지금 풀 문제 lib/exam/opic/kit.ts) — 같은 화면이 들어온 곳만 다름
│              한 문제(카드·유형 하나): opic/QuestionScreen → 저절로 분석 → opic/Result → 다음 문제 · 유형별 학습 opic/Drill DrillSetup: 유형 하나 한 문항이면 바로, 그 밖은 유료, 1·3·5·10문항(drill.ts pickDrill) · 두 화면 위 난이도 "5-5" Setup LevelButton → 창에서 고름(levels.ts opicLevel.v1 이 폰, 문제마다 시험이 정한 범위와 우리가 판단한 어려움)
│              실전 모의고사: 회차 opic/Mock SetsScreen(sets.ts 1~15회, 끝까지 푼 회차에 학습함 표시, 아래 버튼 = 안 푼 첫 회차, 무료는 1~3회만 — 나머지와 내 설문은 🔒 → 요금제 창, 팔지 않는 iOS에는 1~3회만) 또는 내 설문으로 풀기 → SurveyScreen(survey.ts) → 말하기 수준·기기 점검 opic/Setup → 연습 문항 → 시작 안내 BeginScreen → 12·15문항(회차는 sets.ts setPlan, 설문은 mock.ts planMock — 비중은 /api/exam/opic/weights, 못 받으면 앱에 든 weights.json) · 7번 뒤 RelevelScreen → replanMock · 40분이면 끝 → opic/Result ResultScreen(문항 이동 · 질문 · 내 녹음 · 모범답안, 분석 없음)
│              분석(연습, 그리고 모의고사 분석을 빼기 전부터 구독 중인 사람의 모의고사 — OpicExam reads): client.ts → /api/exam/opic/listen 글로 옮기기 · analyze 문항마다 answer → report(등급만) → opic/Result ResultScreen(등급은 분석한 모의고사만 → 발화 분석 speech.ts → 추천 스크립트 ScriptAdvice → 문장 exam/SentenceScreen · 휴지통) · 같은 질문 재도전 again. 질문은 bank.ts
│              무료·유료: /api/exam/opic/access(서버 lib/server/opicAccess.ts — 한 달 몫). 무료의 한 문제도 같은 ResultScreen(질문 · 내 녹음 · 모범답안 · 답안 분석 🔒 → 요금제 창 · 다음 문제), 여러 개 고르기·재도전 → 요금제 창(팔지 않는 iOS에는 분석 줄·재도전이 없고 유형은 하나만 고름). keepsMock = plans.ts MOCK_ANALYSIS_HIDDEN_FROM 전부터 구독. 유료 몫이 모자라면 시작할 때 요금제 창
│              질문 → 모범답안: lib/exam/opic/models.ts modelFor(그 질문 → 같은 상황)·gradeFor → opic/Study start {model, grade}
│              스크립트 opic/Study: 등급 탭 → 먼저 볼 것 | 유형·주제 목록(순서는 situations.json) → 스크립트 전체(등급 탭, study.json) → 문장 하나(뜻·듣기·DictNotes·상황 문장 study.ts framesFor) → 내 스크립트(scripts.ts opicScripts.v1, 같은 두 화면)
│              기록: 모의고사 · 연습 목록 → 그 결과. IndexedDB opicExam(store.ts)
│          기록 저장: 이 폰 + 로그인했으면 계정(lib/exam/sync.ts → /api/exam/records, AppHome이 앱을 열 때 켬). 바꿀 때마다 marks.ts에 표시 → 계정에서 받으면 열린 화면이 다시 읽음(onExamRecords). 녹음은 이 폰에만, 로그아웃하면 이 폰에서 지움
│          한 번 학습한 것과 때: lib/studied.ts(studied.v1, 계정 열쇠 d:) — 푼 문제·모의고사·스크립트·영상·글·통화 상황·퀴즈 장부가 남기고, 화면은 useStudied로 읽고 날짜는 studiedDay. 전 기록에서 가져오기는 exam/studiedBefore.ts
│          ETS 상표 안내는 토익·토플이 열려 있으면 앱 시작 화면(LanguagePick)에 한 번만. 측정 표시 없음(목표 범위 화면과 분석한 모의고사만)
│
├ 영상 학습 scenes(영어만) ─ scenes/ScenesTab — 지금 볼 영상(scenePlace.v1 이 폰) · [장면 | 표현] 묶음 카드(scenes.ts GROUPS·clips.json, 배치·제목은 scripts/scenes/list.json) → 묶음의 영상 목록(Plain + ClipRow, 본 영상 ✓ = scenePlace.v1 seen)
│          └ ScenePlayer 전체 화면(public/scenes/<편>-<번호>.json, 영상은 VOA 서버, yt-는 YouTube 플레이어 scenes/YouTubeVideo) — 영상 + 대사 한 화면: 줄 누르기 = 그 줄만(spanOf) + 표현 설명·반복·책갈피(저장한 단어 vocabulary.ts SavedLine at "scene" → MY에서 openScene으로 그 줄에), 영상 누르기 = 이어 보기(restFrom), [번역](sceneKorean.v1)
│               끝: 그 상황의 통화(json의 c = scripts/scenes/talk.txt → talk.py, callScene → startCall scene) · 다음 영상
│          자료는 scripts/scenes/build.py(1분 안팎으로 자르기, 해석·표현 설명은 scripts/scenes/ko/)·minute.py(관용 표현 em-, 원본 minute.txt)·yt.py(YouTube CC BY yt-, 원본 yt.txt·yt-sources.json)·stills.py(그림)로 만든다.
│
├ 읽기 reading(영어만) ─ reading/ReadingTab — 읽던 글 카드(readPlace.v1 이 폰, readingNow) · [문학 | 독서 | 뉴스 | 논문] 표지 · 수준·주제·단어·문법 고르기(PeekLayer 시트, reading.ts findWorks·choicesOf)
│          ├ 여러 편인 작품 → 차례(Plain + GoRow) → Reader
│          └ Reader 전체 화면(public/reading/<작품>-<번호>.json) — 낱말 누르기 = 아래 작은 사전 WordCard(뜻 차례: 글에 써 둔 주석·낱말 뜻 → 단어 사전 lookup.ts → 서버 curriculum/words·vocab/gloss, 아래에 그 문장의 사전 주석 DictNotes) · [번역](readKorean.v1, 한국어 앱만) · 글 끝 출처(기사는 맨 위에도 Byline) → 다음 글
│               책갈피 = 저장한 단어 + 그 문장(vocabulary.ts SavedLine) → MY 저장한 단어 → openReading으로 그 문장에
│          뉴스는 서버가 하루 한 편(예약 작업 /api/reading/news/make → server/newsMake.ts → /api/reading/news, 목록 readNews.v1 이 폰, 운영자 /ops 뉴스)도 더한다. 그 밖의 자료는 scripts/reading/works/*.txt(영어·해석·낱말·주석) → scripts/reading/build.mjs가 만든다. 사전에 없는 낱말이 있으면 CI가 막는다(vocab-bank/missing.mjs --check).
│          뉴스의 새 낱말은 서버 wordGrow.ts가 카드로 더함(wordsgrow:v1) → /api/curriculum/words?grown=1 → curriculum/grownWords.ts가 사전·사전 주석·읽기 낱말 찾기에 붙임
│
├ MY my(영어만) ─ MyTab — 이 폰에 남은 것을 한 모양으로(gather → lib/myRecords.ts) · my/Records: 종류 아이콘 줄(ViewTabs icon — 있는 것만, 단어는 늘) → 전체 = 날짜순 카드(daysOf) · 시험 = 시험마다 틀린 문제·최근 셋·기록 · 스크립트 = 유형마다 · 통화 = CallRow · 영상 = 그림 · 단어 = 저장한 단어(다섯, 더 보기) 아래 사전 DictionaryBoard · 돋보기 → RecordSearch(findRecords)
│          여는 곳: kit.Past(openId · start 틀린 문제나 그날) · kit.Study(start script) · openCall · scenes/ScenePlayer · reading/Reader · SavedWord(저장할 때 읽던 문장 → openReading). 닫으면 목록. 오른쪽 위: 찾기 · 제보 ReportsButton · 설정 MySettings(계정 AccountCard row · 앱 언어 AppLanguageRow · 학습 목표 GoalCheck · 공지 NoticePages)
│          저장: 이 폰 + 로그인했으면 계정, 시험 기록과 같은 길(lib/exam/sync.ts) — 줄 열쇠 q: p: k: s: a: v: r: w: t: c: d:(lib/exam/records.ts)
│
│          ├ 사전 studyMap/DictionaryScreen — 단어 칸에 펼쳐 둠(기록이 하나도 없으면 MY 첫 화면) — 찾기(DictionaryHits, 셋을 한 번에) · 단어 · 표현 · 문법 카드(개수, 단계 막대) → 전체 화면 표(주제 | 품사, 문법은 종류 grammarBook/en.ts GRAMMAR_GROUPS × 단계 — 표현 단계 lib/curriculum/phraseStages.ts) → 고른 칸의 칩 → 단어·표현은 DictionarySheet, 문법은 openLesson
│          │    한 번 학습한 표시와 날짜 lib/curriculum/learned.ts(카드를 열면 noteOpened → lib/studied.ts, 푼 시험 문제는 그 주석과 항목의 카드로). 시험 항목 → 문법 카드는 grammarOfPoint
├ 회화 talk(iOS 첫 출시에는 탭째 없음 — platform.ts voiceCallAvailable, 홈의 통화 카드·회화 줄·영상 끝의 통화·통화 기록도) ─ SoloTalkTab: 마지막에 통화한 튜터 카드와 바로 통화(tutor/TutorList — 상황별 통화 · 다른 튜터 · +) · 통화 기록 줄(시험이 없는 언어는 지난 통화 다섯 CallRow도) → 통화 기록
│           │   ├ (숨김 lib/sentenceFixOpen.ts) 문장 고치기 SentenceFix(lib/sentenceFix.ts) — 학습 언어 줄 → /api/chat fixOnly(교정만, 채팅 한 통으로 셈) → 위험한 교정은 /api/chat/verify · 편한 말 줄 → 표현 보기(how_to_say) → 카드 LineTools(듣기·📕), 마지막 세 줄 + [고친 문장 ›] 전체(쉰 줄) fixedLines.v1 이 폰
│           │   ├ + → tutor/TutorMaker(누구 → 내 직업 → 어떤 사람 → 성격 → 말투 → 목소리 → 이름, 직접 쓴 글만 /api/roleplay/cast가 확인, lib/tutors/) → 저장 myTutors.v1(로그인하면 계정, exam/sync.ts 열쇠 t:)
│           │   ├ 튜터 이름 → tutor/TutorPage: 항목마다 연필 → TutorMaker 그 한 장 · 상황별 통화 TutorScenes(한국어 앱은 public/tutors/ko.json, 그 밖은 /api/roleplay/cast) · 말 빠르기·내 말 기다리기 · 삭제(기본 튜터는 처음 상태로) · 맨 아래 통화
│           │   └ (숨기기 전부터 구독 중인 사람에게만 — `lib/aiChat.ts` useAiChatOpen, 기본 튜터 화면에 채팅 줄. 그 밖에는 숨김, 점검용 빌드 `NEXT_PUBLIC_AI_CHAT=1` — 옛 링크 ?screen=chat·openTab chat은 회화로) 채팅 → ChatWindow(튜터별 대화방 — ⋮ 튜터 목소리·말 빠르기·튜터가 쓰는 말·고친 문장 보기·채팅 기록 · 편한 말 줄 → 표현 보기 ExpressionPeek → 같이 배우기 studyMap/StudyChips), 위에 ‹ 회화
│           (숨김 — 커뮤니티를 열면 이 자리에 rooms/MessagesTab: 튜터 목록 + 단체방(팀이면 "대화 | 워크스페이스", 📞 비공개 Room) + 1:1 메시지(📞 rooms/RoomCall))
├ (탭 아님) 옛 영상 학습 video(숨기기 전부터 구독 중인 사람만 — lib/videoOpen.ts, 영상 학습 탭 맨 아래 "가져온 영상" 줄) ─ 이달의 영상 · 링크 넣기 · 학습 언어 자막 · 지금 문장 카드 CurrentSubtitleCard([번역] LineMeaning · DictNotes)
├ 기록 log(시험이 없는 언어만) ─ StudyMapTab view="log" → NotebookSection LogBody [배운 것 | 단어 사전]
│          [배운 것 하늘] 오늘 학습 시간(Logbank TodayTimeline) → studyMap/Logbank
│              [주 | 월] ‹기간› → 배운 것 표(Learned — 단어 · 문법 · 표현 · 문장구조 요소 색 bankTone PartMark × 학습 · 활용, curriculum/growthView.ts)
│                → 쌓기 기둥(DayStacks, curriculum/learnedView.ts stacksOf) → 블록 누르면 그 카드 작은 창(낱말 DictionarySheet · 그 밖 openLesson peek → PeekLayer) · 누른 날 비율 막대(PartSplit)·요소 칩·↺ 다시 맞힘·✎✓ 고쳐 씀 칩
│                · 학습 곡선(활용 누적) · 대화 비교(TalkCompare, roleplay/talkMemory.ts answerGain) · 대화에서 처음 맞게 쓴 것(talkFirstsIn)
│              쌓기 아래 "학습 n ›" → 그날 = 학습 타임라인(DayTimeline → 학습 시간 → 카드 CardTimeline, curriculum/studyTimeline.ts) · ⏱ 학습 시간 막대
│              재료: 이 폰 사건 장부 logbank.v1.<언어>(curriculum/logLedger.ts) + 수업 결과 + 통화 카드 + 서버 /api/notebook logItems
│          [단어 사전 노랑] studyMap/LanguageBank — 찾기(Dictionary DictionaryBody) · 자주 쓴 말(대화 수) · 종류(칠하기 = 첫 측정에서 시작해 퀴즈로 고쳐 감 firstCheck.ts measuredNow·quizShade, 숫자 = 개수) → 묶음([퀴즈 | 대화] 순서, ▶ 넘겨 보기) → 단어 화면(마지막 틀림 ✗ · 대화 수, 같이 배우기 칩 → openLesson, curriculum/wordUse.ts) · 표현·문법 → openLesson
│              · 글자가 다른 언어면 첫 줄 글자·소리 칸(ScriptPractice LettersRow·LettersBank)
│
├ (숨김) 사람 people ─ 맨 위 AI 튜터(→ 튜터 화면)
│             · [👤 사람 | 📋 게시판] · 프로필 시트(팔로우·메시지·메이트·차단·신고) · 처음 "나를 소개해요" · ➕ 친구 초대
└ (숨김) Room room ─ 로비("열린 방" · + 새 방) → 방(자리 8칸·듣는 줄·자막·댓글) · 👥 이 방 사람들과 단체방 · 🎭 게임(라이어·마피아)

어디서나 뜨는 층
  AI 통화 CallHost(startCall · openCall) → RoleplayScreen
     통화 중: roleplay/CallParts CallStage(맨 위 📞 통화 ⓘ → CallModeInfo 설명창 · 위 튜터 이름·💬 자막 · 아래 내 사진) · CallControls(🙉 · 💡 — 막혔을 때만)
       튜터는 대화만(감독 free — 요즘 배운 것 lib/roleplay/recentLearned.ts 장부 최근 7일 퀴즈 낱말·표현 → recent 화제에 녹이기만)
       만든 튜터·상황(CallHost CallWho → turn·context의 cast): 감독이 그 사람과 상황으로 지시, 화제 제한 없음. 멈춘 화면에서 말 빠르기·성격·말투(TutorPickers) · 이어서 통화는 튜터마다 지난 이야기(tutorTalk, 이 폰)
       교정 = 코치 띠(CallParts CoachCardView — 카드만, 얼굴 없음·소리 없음, 뜨면 아래 반을 넓히고 내 얼굴을 줄임) — 채점 없음, 다음 차례가 지나면 흐려짐
     끝: roleplay/CallEnd(지난 통화 RoleplayPast와 같은 화면) — 튜터 메모 · 고친 문장(FixedLine, 시험 결과와 같은 모양 · DictNotes · 같이 배우기 studyMap/StudyChips → openLesson) · 대본 › (RoleplayLine을 CallPages로 넘겨 보기) · 대화 시뮬레이션 ›(roleplay/CallReplay — 장면 ReplayPlayer)
         · 이번 통화의 고쳐 씀(CallGrowthPairs) · 글자부터면 📝 글자·소리 숙제(openLettersBank)
     통화 기록 CallList(회화 탭 지난 통화 → 전체, 한 목록, lib/roleplay/callStore.ts 최근 20통 — 이 폰 + 로그인했으면 계정에 글만)
  소재 수업 studyMap/LessonHost(openLesson) → FrameLesson [설명 › 퀴즈 › 대화] · GrammarExplain(문법 한 장) · ExpressionCard(표현 카드) · FixedExplain(고정 수업)
  사전 시트 Dictionary DictionarySheet · 사전 주석 studyMap/DictNotes(낱말·표현 dictNotes.ts → 사전 시트, 문법 grammarNotes.ts → 문법 한 장 — 문장 화면 · 읽기 낱말 창 · 대화 줄 LineTools · 영상 자막 · 퀴즈 답 뒤 · 예문 옆 📕)
  다른 앱에서 보낸 글 SharedText(안드로이드 — 그 글 · 뜻 · 듣기 · DictNotes) · 표현 시트 · 결제 화면(바로 여는 곳은 홈 상단바뿐) · 요금제 창 PlanSheet(결제가 필요한 순간 useBillingUi().askPlan(한 줄) → 결제 화면)
```

- **사람 기능이 꺼지면**(지금 전체 — 커뮤니티 숨김, 열어도 iOS 1차는 꺼짐, `src/lib/platform.ts` `socialFeaturesEnabled`): 회화 탭은 AI 튜터와 지난 통화만, 사람·Room 탭·메시지·단체방 없음.
  플랫폼마다 다른 것은 `platform.ts`에만 둔다(결제 `purchasesAvailable` — iOS는 모두 무료, 서버에는 `x-free-only`로 알림 · AI 통화 `voiceCallAvailable` — iOS 첫 출시에는 회화 탭·MY 통화 기록 없음 · 광고 `adsAvailable`, Google 로그인, 영상 받기 등).
- **영어에서 옛 학습 기능을 가리는 곳은 `src/lib/exams.ts` `wordQuizOpen(언어)` 하나**: 퀴즈·첫 측정·기록·같이 배우기·수업의 문제 풀이·사전의 ✗/n번 씀/단계·통화의 배운 말 화제와 요약 숫자·퀴즈 예문 나누기. 새 화면에 퀴즈나 학습 수를 붙일 때 이것을 묻는다.
- **버튼은 `components/Controls.tsx` 한 벌**(할 일 `ACT_BUTTON` · 마이크·전화 `CALL_BUTTON` · 그 자리의 동작 `INLINE_BUTTON`·`ICON_BUTTON` · 첫 화면 메뉴 `MenuCard` · 들어가는 줄 `GoRow` · 보기 전환 `ViewTabs` · 맨 아래 자리 `BottomBar` · 아이콘 `LineIcon`), 규칙은 `hub/app/DESIGN.md`.
- **대화 화면 하나의 문법:** AI 대화·AI 통화·1:1·단체방·Room 줄은 **누르면** 할 일 한 줄(`conversation/LineTools` — 듣기·번역·📕 + 화면마다 `extra`). 통화 끝과 대본의 줄은 누르면 뜻(`conversation/LineMeaning` — 받은 뜻은 `lib/sentenceNotes.ts`에 남겨 다시 쓰고, 거기 든 예전 질문과 답은 지우지 않는다). 내 줄 교정은 어디서나 `CorrectionChip`/`CorrectionCard`. 줄에 버튼을 늘 달지 않는다.
  통화 화면 파일: `RoleplayScreen`은 차례 흐름만 — 튜터 줄 소리 `lib/roleplay/linePlayer.ts`, 대본 표시 `lib/roleplay/transcriptMarks.ts`, 남은 시간·통화 기록 저장 `roleplay/callHooks.ts`, 통화 중 조각 `roleplay/CallParts.tsx`, 끝 화면 `roleplay/CallEnd.tsx`. 한 줄 말해 보기(`sayLine`·`Attempt`)는 `lib/speech/sayLine.ts`·`components/speech/Attempt.tsx`(영역 speech).
- **안에서 쓰는 이름과 화면 이름이 다르다:** 홈 = `map`, 영상 학습 = `scenes`(옛 화면은 `video`), 회화 = `talk`(AI 채팅 `chat`·옛 `messages`도 이 탭 안), 통화 = `roleplay`, Room = `rooms`, 기록 = `log`, 퀴즈 코드 = `Quizbank`, 배운 것 = `Logbank`, 단어 사전 = `LanguageBank`.
  옛 링크 `?screen=…`는 `AppHome.tsx` `resolveTab`이 새 자리로 보낸다 — 탭을 바꾸면 여기와 새로워진 점 `guide` 칸·캡처 스크립트를 같이 본다.
- **탭끼리는 서로를 직접 부르지 않는다.** 이동은 `appIntents` 신호(아래 자동 표)로 하고, 받는 쪽이 처리한다. 퀴즈를 그 열쇠로 열기(`quizFocus.ts` focusQuiz → 홈)와 글자 칸 열기(`lettersOpen.ts` openLettersBank → 기록)는 탭 이동과 신호를 함께 보낸다.
- **표현 장부(`learner`)는 채팅·통화·사전 주석이 같이 쓴다.** 바꾸면 그 화면들을 다 본다. 채팅·통화 빈 화면에 할 것 카드는 두지 않는다 — 할 것은 홈 오늘의 학습 한 곳.
- **광고**(무료만, 자리·설정·손익 전체는 `hub/app/ADS.md` — 자동): 네이티브는 탭마다 맨 아래와 목록·글·한 판의 끝(`NativeAdSlot`, 층이 맨 위일 때만, 맨 아래 고정 버튼이 있는 화면에는 없음), 배너는 토익·토플 문제와 단어 풀이 화면의 아래가 넉넉히 비었을 때만(`PracticeBanner`), 전면은 끝 화면을 닫을 때만 하루 한 번. 앱을 열 때 광고는 없고, 모의고사·통화 중·채팅·영상을 보는 화면에는 두지 않는다. iOS는 `NEXT_PUBLIC_IOS_ADS=1` 빌드만. 웹은 같은 자리에 AdSense만(`WebAdSlot`).
- **창구(웹, `src/lib/doors.ts`):** 겉은 다른 서비스, 속은 같은 앱. `call.` = Moyeo(첫 화면 Room), `talk.` = Pingo(첫 화면 사람 "🟢 지금 접속 중"), `spin.` = Spin(🎲 랜덤 탭 `random`, 웹만, 서버 스위치 `RANDOM_ENABLED`). 창구 주소의 `/`·`/<언어>` → 소개 페이지(`app/door/…`), `?screen=`이 붙으면 창구 모드.
- **다시 켤 때 하던 자리로**(`lib/resumeSpot.ts` resumeSpot.v1 이 폰): 하단 탭·퀴즈 화면·기록의 보던 칸·열어 둔 소재 수업을 남겨, 1시간 안이면 그 자리로. 주소 ?screen·창구가 앞선다.
- **앱을 켠 직후에는 사용자 id가 아직 없다**(RevenueCat이 줌): 첫 화면에서 서버 기록을 읽는 곳은 `lib/billing/useIdentity.ts`가 null이면 기다린다. 기록을 못 읽으면 빈 화면이나 첫 측정이 아니라 [다시 시도](`NotebookSection` LoadAgain).
- **카카오·Apple 로그인**은 세 플랫폼이 같은 길(`server/socialLogin.ts`): start → 브라우저에서 go → callback → 앱으로 돌아와 finish. 안드로이드는 `LoginReturnActivity`(`languagebank://login`)가 받고, 그 문이 없는 옛 APK에는 버튼이 없다. iOS는 Apple이 켜져 있을 때만 카카오도 보인다(`platform.ts` `socialLoginOffer`).
- **로그인:** AI 기능(채팅·통화·영상·My)은 로그인 없이, 사람·Room·메시지·게시판은 로그인해야(안 했으면 계정 카드).
- **운영자 신고함 `/ops`(웹만, 앱 빌드에서 빠짐):** 운영자 키로 열고 `/api/ops/reports`. "사람 기능 정지"는 대화·사람·Room·게시판·사진·랜덤 API의 쓰기를 403 `SUSPENDED`로 막고(`server/suspension.ts`), 앱 틀의 `SuspendedNotice`가 한 줄 띄운다 — 사람 기능 API에 쓰기 동작을 새로 만들면 그 라우트의 정지 목록에도 넣는다.
- **옛 앱이 부르는 서버:** Play에 남은 옛 빌드(2.79 이하 Stagebank 등)가 쓰는 API는 아래 자동 표 "밖에서 부르는 API"와 `hub/app/FEATURES.md` "옛 앱 전용"에 지울 조건과 함께.

## 고칠 때 순서

1. 바꿀 기능을 `hub/app/FEATURES.md`에서 찾고(같은 일을 하는 기능이 이미 있나), 영역을 아래 자동 표에서 찾아 "다른 영역이 씀"·API 괄호·신호 표로 같이 영향받는 곳을 본다.
2. 지키는 것은 `PRODUCT.md`, 퀴즈는 `hub/app/QUIZ.md`.
3. 코드를 고치고, 같은 커밋에서: 흐름·탭·영역이 바뀌었으면 위 "화면 흐름"을 새로 쓰고, 새 파일이면 `scripts/structure.json`, 그다음 `node scripts/structure.mjs`. 기능이 생기거나 빠지면 `scripts/features.json` → `node scripts/features.mjs`.
4. 구조가 그대로면 `hub/chat/log` 항목에 `- 구조: 변화 없음`.

<!-- 자동: scripts/structure.mjs가 아래를 다시 쓴다. 손으로 고치지 않는다. -->

## 자동: 하단 탭 (`src/lib/features.ts` bottomTabs)

- 지금(커뮤니티 숨김 `lib/community.ts`): 시험이 없는 언어 홈`map` · 회화`talk` · 영상 학습`video` · 기록`log` — 영어(`lib/exams.ts` hasExams) 홈`map` · 시험`exam` · 회화`talk` · 영상 학습`scenes` · 읽기`reading` · MY`my`
- 커뮤니티를 열면 더해짐: 사람`people` · Room`rooms`

## 자동: 영역별 코드

> 화면 = `src/components/`, API = `src/app/api/`. API 뒤 괄호는 이 영역 밖에서 그 API를 부르는 영역,
> "다른 영역이 씀"은 이 영역 화면 코드를 가져다 쓰는 다른 영역. 고치기 전에 여기서 영향 범위를 본다.

### 앱 틀 — 상단바·하단 탭·업데이트·새로워진 점·사용법 `shell`
- 화면: `AiConsentGate` · `AppHome` · `Controls` · `FullScreenLayer` · `GuideSheet` · `LanguagePick` · `LearningLanguageFlag` · `Providers` · `ShellUpdate` · `TabIcons` · `UpdateNotice` · `WhatsNewSheet`
- API: `guide` · `whats-new`
- 웹 페이지: `/`
- 다른 영역이 씀: `AppHome` ← 사람 탭, 웹 전용 페이지 · `Controls` ← 여러 영역 15곳 · `FullScreenLayer` ← 여러 영역 14곳 · `LanguagePick` ← MY 탭 · `TabIcons` ← 여러 영역 7곳

### 회화 탭 — 튜터 목록·만들기·상황별 통화·통화 기록 (숨긴 커뮤니티: 1:1 메시지·단체방·팀) `talk`
- 화면: `SentenceFix` · `SoloTalkTab` · `rooms/MateAsk` · `rooms/MessagesTab` · `rooms/RoomDm` · `rooms/RoomGroups` · `rooms/TeamSpace` · `tutor/TutorList` · `tutor/TutorMaker` · `tutor/TutorPage` · `tutor/TutorPickers` · `tutor/TutorScenes`
- API: `dm`(사람 탭, Room 탭, 계정·로그인) · `groups`(사람 탭, Room 탭, 계정·로그인)
- 다른 영역이 씀: `SoloTalkTab` ← 앱 틀 · `rooms/MateAsk` ← 사람 탭, Room 탭 · `rooms/MessagesTab` ← 앱 틀 · `rooms/RoomDm` ← 앱 틀, Room 탭 · `rooms/RoomGroups` ← 앱 틀, 사람 탭 · `tutor/TutorList` ← 앱 틀, 사람 탭 · `tutor/TutorPage` ← 홈·기록 탭 · `tutor/TutorPickers` ← AI 통화

### AI 채팅 (회화 → 튜터 목록) `chat`
- 화면: `ChatHistoryPanel` · `ChatWindow` · `ExpressionPeek` · `MessageBubble` · `ReportContentDialog` · `conversation/LineTools`
- API: `chat`(회화 탭, 사람 탭, Room 탭, 계정·로그인) · `chat/verify`(회화 탭, 사람 탭, Room 탭, 계정·로그인) · `report`
- 다른 영역이 씀: `ChatWindow` ← 앱 틀 · `ReportContentDialog` ← AI 통화 · `conversation/LineTools` ← 회화 탭, Room 탭

### AI 통화 (어디서나 뜨는 층 CallHost — 회화 탭·튜터 화면) `call`
- 화면: `CallHost` · `CallList` · `RoleplayPast` · `RoleplayReview` · `RoleplayScreen` · `roleplay/CallEnd` · `roleplay/CallParts` · `roleplay/CallReplay` · `roleplay/TurnDiagBox` · `roleplay/callHooks`
- API: `roleplay/cast`(회화 탭, 홈 탭(영어)) · `roleplay/context`(홈·기록 탭, 시험 탭) · `roleplay/listen`(여러 영역 6곳) · `roleplay/practice`(홈·기록 탭, 시험 탭) · `roleplay/replay` · `roleplay/review`(홈·기록 탭, 시험 탭) · `roleplay/turn`(홈·기록 탭, 시험 탭)
- 다른 영역이 씀: `CallHost` ← 앱 틀 · `CallList` ← 회화 탭, MY 탭 · `RoleplayReview` ← 홈·기록 탭 · `roleplay/CallParts` ← 홈·기록 탭

### 말하기·통화 공용 부품 — 한 줄 말해 보기, 통화 화면 조각·말풍선 얼굴 자리 (AI 통화·사람 통화·채팅·My가 같이 씀) `speech`
- 화면: `TutorSettings` · `conversation/FixedLine` · `speech/Attempt` · `speech/CallKit`
- 다른 영역이 씀: `TutorSettings` ← 회화 탭, AI 채팅 · `conversation/FixedLine` ← AI 통화, 시험 탭 · `speech/Attempt` ← AI 통화, 홈·기록 탭 · `speech/CallKit` ← 회화 탭, AI 채팅, AI 통화, Room 탭

### 표현 시트·듣기·문장의 뜻 (여러 화면에서 열림) `sheet`
- 화면: `ExpressionInsightProvider` · `ExpressionInsightSheet` · `LearningText` · `SharedText` · `TTSButton` · `VocabSenseList` · `conversation/LineMeaning`
- API: `expression-ask` · `expression-insight` · `expression-units` · `learning-spans` · `translate`(여러 영역 8곳) · `tts`(여러 영역 10곳) · `vocab/gloss`(읽기 탭) · `vocab`(읽기 탭)
- 다른 영역이 씀: `ExpressionInsightProvider` ← 앱 틀 · `LearningText` ← 회화 탭, AI 채팅, 옛 영상 학습 화면 · `SharedText` ← 앱 틀 · `TTSButton` ← 여러 영역 7곳 · `VocabSenseList` ← MY 탭 · `conversation/LineMeaning` ← AI 통화, 옛 영상 학습 화면

### 학습 기록 공통 — 표현 장부·튜터 요약 (여러 화면이 같이 씀) `learner`
- API: `learner/brief` · `learner/comprehension`(옛 영상 학습 화면, 홈·기록 탭, 읽기 탭) · `learner/growth` · `learner/ledger`(회화 탭, AI 채팅, AI 통화) · `learner/next` · `learner/self-check`(홈·기록 탭)

### 옛 영상 학습 화면 (숨기기 전부터 구독 중인 사람만) `video`
- 화면: `contentDiscovery/ContentDiscoveryPanel` · `videoLearning/CatalogLibrary` · `videoLearning/CurrentSubtitleCard` · `videoLearning/SavedVideoSessions` · `videoLearning/SegmentPlayButton` · `videoLearning/StudyMaterialsList` · `videoLearning/SubtitleDebugPanel` · `videoLearning/SubtitleGenerationStatus` · `videoLearning/VideoLearningTab` · `videoLearning/VideoPlayer` · `videoLearning/VideoUrlInput` · `videoLearning/VideoWatchFullscreenDock` · `videoLearning/relayPlayer`
- API: `content-discovery/avatar` · `content-discovery/channels` · `content-discovery` · `video-library` · `video-subtitles/prepare` · `video-subtitles/prepare-from-stt` · `video-subtitles/transcribe-chunk`
- 다른 영역이 씀: `videoLearning/VideoLearningTab` ← 앱 틀 · `videoLearning/VideoPlayer` ← 영상 학습 탭 · `videoLearning/relayPlayer` ← 영상 학습 탭

### 사람 탭 — 프로필 목록·게시판·사진 `people`
- 화면: `ProfileFrame` · `SuspendedNotice` · `rooms/BoardView` · `rooms/IconEditor` · `rooms/IconPacks` · `rooms/MediaImage` · `rooms/PeopleTab` · `rooms/RoomPeople`
- API: `board`(회화 탭, Room 탭, 계정·로그인) · `icons`(회화 탭, Room 탭, 계정·로그인) · `media`(Room 탭) · `social`(회화 탭, Room 탭, 계정·로그인)
- 다른 영역이 씀: `ProfileFrame` ← Room 탭 · `SuspendedNotice` ← 앱 틀 · `rooms/IconPacks` ← 회화 탭, Room 탭 · `rooms/MediaImage` ← 회화 탭 · `rooms/PeopleTab` ← 앱 틀

### Room 탭 — 말하는 방 `room`
- 화면: `rooms/RoomCall` · `rooms/RoomGame` · `rooms/RoomParts` · `rooms/RoomView` · `rooms/RoomsScreen` · `rooms/VideoStage`
- API: `rooms/fix`(회화 탭, 사람 탭, 계정·로그인) · `rooms/game`(회화 탭, 사람 탭, 계정·로그인) · `rooms`(회화 탭, 사람 탭, 계정·로그인)
- 다른 영역이 씀: `rooms/RoomParts` ← 회화 탭, 사람 탭 · `rooms/RoomsScreen` ← 앱 틀

### 랜덤 연결 — 창구 Spin(성인인증·짝 맞추기, 웹만) `random`
- 화면: `rooms/RandomScreen`
- API: `random`(사람 탭, Room 탭)
- 다른 영역이 씀: `rooms/RandomScreen` ← 앱 틀

### 홈·기록 탭 — 계정 카드·퀴즈·오늘의 학습·배운 것·단어 사전·첫 측정·소재 수업 `my`
- 화면: `notes/NotebookSection` · `studyMap/BankFlip` · `studyMap/DictNotes` · `studyMap/Dictionary` · `studyMap/ExpressionCard` · `studyMap/FirstCheck` · `studyMap/FixedExplain` · `studyMap/FrameLesson` · `studyMap/GrammarExplain` · `studyMap/Growth` · `studyMap/InlineQuiz` · `studyMap/LanguageBank` · `studyMap/LessonHost` · `studyMap/LineParts` · `studyMap/Logbank` · `studyMap/QuizEnd` · `studyMap/QuizPlayer` · `studyMap/Quizbank` · `studyMap/ScriptPractice` · `studyMap/StudyChips` · `studyMap/StudyMapTab` · `studyMap/TodayCards` · `studyMap/bankTone`
- API: `curriculum/ask` · `curriculum/blank-note` · `curriculum/fixed-lesson` · `curriculum/frame-lesson` · `curriculum/item-lesson` · `curriculum/option-notes` · `curriculum/qbank` · `curriculum/quiz-stats` · `curriculum/recall` · `curriculum`(AI 통화, 시험 탭, 읽기 탭) · `curriculum/script` · `curriculum/scripts`(AI 통화) · `curriculum/spots` · `curriculum/stages` · `curriculum/typed-check` · `curriculum/words`(시험 탭, 읽기 탭) · `notebook`
- 다른 영역이 씀: `studyMap/DictNotes` ← 여러 영역 6곳 · `studyMap/Dictionary` ← 시험 탭, MY 탭 · `studyMap/Growth` ← AI 통화 · `studyMap/LessonHost` ← 앱 틀 · `studyMap/LineParts` ← AI 통화 · `studyMap/QuizPlayer` ← 시험 탭 · `studyMap/StudyChips` ← AI 채팅, AI 통화 · `studyMap/StudyMapTab` ← 앱 틀 · `studyMap/bankTone` ← 시험 탭

### 시험 탭 — 시험 목록과 시험 화면 `exam`
- 화면: `exam/ExamTab` · `exam/GoalScreen` · `exam/ItemList` · `exam/ItemPractice` · `exam/NoteTag` · `exam/QuestionFace` · `exam/SentenceLayer` · `exam/SentenceScreen` · `exam/SetQuestion` · `exam/TypeMap` · `exam/WordPractice` · `exam/opic/Drill` · `exam/opic/ExamParts` · `exam/opic/Mock` · `exam/opic/OpicExam` · `exam/opic/QuestionScreen` · `exam/opic/Result` · `exam/opic/Setup` · `exam/opic/Study` · `exam/opic/SwapLine`
- API: `exam/opic/access`(홈 탭(영어)) · `exam/opic/analyze` · `exam/opic/listen` · `exam/opic/weights`(홈 탭(영어)) · `exam/records`(앱 틀, 계정·로그인, 친구 초대·보상)
- 다른 영역이 씀: `exam/ExamTab` ← 앱 틀, 홈 탭(영어), MY 탭 · `exam/QuestionFace` ← 홈 탭(영어) · `exam/opic/ExamParts` ← 회화 탭, 영상 학습 탭, 읽기 탭, MY 탭, 공지·제보 게시판·반영 소식 · `exam/opic/OpicExam` ← 홈 탭(영어), MY 탭 · `exam/opic/Result` ← 홈 탭(영어), MY 탭 · `exam/opic/Study` ← MY 탭

### 영상 학습 탭 — VOA 대화 장면 `scenes`
- 화면: `scenes/SceneParts` · `scenes/ScenePlayer` · `scenes/ScenesTab` · `scenes/YouTubeVideo`
- 다른 영역이 씀: `scenes/SceneParts` ← 읽기 탭 · `scenes/ScenePlayer` ← 홈 탭(영어), MY 탭 · `scenes/ScenesTab` ← 앱 틀

### 읽기 탭 — 서적·논문 `reading`
- 화면: `reading/Reader` · `reading/ReadingTab` · `reading/WordCard`
- API: `reading/news`(홈 탭(영어), MY 탭)
- 다른 영역이 씀: `reading/Reader` ← 홈 탭(영어), MY 탭 · `reading/ReadingTab` ← 앱 틀

### 홈 탭(영어) — 첫 체크·오늘의 학습·최근에 한 것·추천 `home`
- 화면: `home/GoalCheck` · `home/HomeTab` · `home/TodayStudy`
- 다른 영역이 씀: `home/GoalCheck` ← 앱 틀, MY 탭 · `home/HomeTab` ← 앱 틀

### MY 탭 — 내가 남긴 것 다시 열기·설정 `keep`
- 화면: `MySettings` · `MyTab` · `my/Records` · `studyMap/DictionaryScreen`
- 다른 영역이 씀: `MyTab` ← 앱 틀, 홈 탭(영어)

### 계정·로그인 `account`
- 화면: `account/AccountCard` · `account/ProfileFacts`
- API: `account/config`(친구 초대·보상) · `account/delete`(친구 초대·보상) · `account/email/start`(친구 초대·보상) · `account/email/verify`(친구 초대·보상) · `account/google`(친구 초대·보상) · `account/me`(친구 초대·보상) · `account/password/change`(친구 초대·보상) · `account/password/login`(친구 초대·보상) · `account/password/signup`(친구 초대·보상) · `account/profile`(친구 초대·보상) · `account/social/apple-events` · `account/social/callback/[provider]` · `account/social/finish`(친구 초대·보상) · `account/social/go` · `account/social/start`(친구 초대·보상)
- 다른 영역이 씀: `account/AccountCard` ← 여러 영역 10곳 · `account/ProfileFacts` ← 회화 탭, 사람 탭, Room 탭

### 요금·포인트·광고 `billing`
- 화면: `BillingScreen` · `NativeAdSlot` · `PlanSheet` · `PointStore` · `PointsIcon` · `PracticeBanner` · `WebAdSlot`
- API: `ads/config`(여러 영역 6곳) · `ads/ssv` · `ads/txt` · `entitlement`(여러 영역 15곳) · `points/sync`(여러 영역 15곳)
- 웹 페이지: `/subscribe`
- 다른 영역이 씀: `BillingScreen` ← 여러 영역 7곳 · `NativeAdSlot` ← 여러 영역 10곳 · `PointsIcon` ← 옛 영상 학습 화면, 공지·제보 게시판·반영 소식 · `PracticeBanner` ← 시험 탭

### 친구 초대·보상 `invite`
- 화면: `invite/InviteButton` · `invite/InviteRewards` · `invite/InviteWelcome`
- API: `invite`(여러 영역 10곳)
- 웹 페이지: `/invite`
- 다른 영역이 씀: `invite/InviteButton` ← 사람 탭, Room 탭 · `invite/InviteRewards` ← 앱 틀, 사람 탭 · `invite/InviteWelcome` ← 앱 틀

### 공지·제보 게시판·반영 소식 `feedback`
- 화면: `FeedbackFixedSheet` · `FeedbackSheet` · `NoticeBoard`
- API: `feedback/fixed` · `feedback/image` · `feedback/news` · `feedback` · `notice-board`
- 다른 영역이 씀: `FeedbackFixedSheet` ← 앱 틀 · `NoticeBoard` ← 앱 틀, MY 탭

### 웹 전용 페이지 `web`
- 웹 페이지: `/door/[id]/[[...lang]]` · `/privacy`

### 예약 작업·점검·개발용 (앱 화면 아님) `ops`
- API: `account/purge` · `build` · `curriculum/fixed-lesson/seed` · `curriculum/qbank/seed` · `media/sweep` · `ops/board` · `ops/news` · `ops/reports` · `reading/news/make` · `simcheck/forget`
- 웹 페이지: `/dev/call-preview` · `/dev/roleplay-review` · `/dev/update-notice` · `/ops`

## 자동: 화면끼리 부르는 신호 (`src/lib/appIntents.ts`)

| 신호 | 보내는 영역 | 받는 영역 |
|---|---|---|
| `openTab` | 회화 탭, AI 통화, 홈·기록 탭 | 앱 틀 |
| `openVideo` | 홈·기록 탭 | 옛 영상 학습 화면 |
| `openReading` | — | 읽기 탭 |
| `openScene` | — | 영상 학습 탭 |
| `startCall` | 앱 틀, 회화 탭, AI 통화, 영상 학습 탭, 홈 탭(영어) | AI 통화 |
| `openCall` | 회화 탭, AI 통화, 홈·기록 탭, 홈 탭(영어), MY 탭 | AI 통화 |
| `openNotes` | 앱 틀 | 홈·기록 탭 |
| `openGuide` | 앱 틀, 홈·기록 탭 | 앱 틀 |
| `openLesson` | — | 홈·기록 탭 |

## 자동: 쓰지 않는 것 (지울지 확인)

- 아무도 안 가져다 쓰는 화면 코드: 없음
- 앱·스크립트 어디서도 안 부르는 API: `exam/opic/analyze` · `exam/opic/listen`
- 밖에서 부르는 API: `ops/news` 운영자 신고함 페이지 /ops 뉴스(운영자 키) · `reading/news/make` Vercel 예약 작업(vercel.json) — 읽기 탭 뉴스 하루 한 편 · `ops/board` 운영자 신고함 페이지 /ops 게시판(운영자 키) · `ops/reports` 운영자 신고함 페이지 /ops(운영자 키) · `ads/ssv` AdMob 서버가 보상 확인으로 부름 · `ads/txt` AdSense가 /ads.txt로 읽음(next.config.ts rewrites) · `account/purge` Vercel 예약 작업(vercel.json) · `account/social/go` 카카오·Apple 로그인 — 브라우저가 여는 주소(server/socialLogin.ts가 만듦) · `account/social/callback/[provider]` 카카오·Apple이 로그인 뒤 돌려보내는 주소(각 콘솔에 등록) · `account/social/apple-events` Apple이 계정 변경 알림을 보내는 주소(개발자 콘솔에 등록) · `media/sweep` Vercel 예약 작업(vercel.json) · `curriculum/qbank/seed` Vercel 예약 작업(vercel.json) — 출시 초반 문제은행 미리 채우기 · `curriculum/fixed-lesson/seed` Vercel 예약 작업(vercel.json) — Stagebank 고정 수업 미리 만들기(앱 언어 ko·en) · `feedback/fixed` 의견함 예약 작업(scripts/feedback-notify.mjs) · `feedback/image` 의견함 정리(scripts/feedback-pull.mjs) · `simcheck/forget` 가상 사용자 점검이 끝날 때 · `curriculum/spots` 퀴즈 다시 짜기 — 틀린 곳 고르기 문항 미리 만들기(server/spotMake.ts), 화면은 설계안 5단계에서 붙임. 지금은 운영 확인만 · `learner/growth` 옛 앱 2.48~2.74가 My 망·그래프(여섯 요소)에 씀 — 2.75부터 화면은 네 갈래(/api/notebook parts), 최소 지원 버전을 2.75 이상으로 올리면 화면용으로는 지움(점검 스크립트는 씀) · `learner/brief` 가상 사용자 점검(next·map 묶음)이 튜터 요약 확인에 씀 · `expression-ask` 옛 앱 2.80 이하 문장분석 창의 질문이 씀 — 새 앱은 창을 지움, 최소 지원 버전을 2.81 이상으로 올리면 지움(가상 사용자 점검 sheet 묶음도 같이) · `expression-units` 옛 앱 2.80 이하 문장분석 창의 표현 찾기가 씀 — 최소 지원 버전을 2.81 이상으로 올리면 지움(가상 사용자 점검 sheet 묶음도 같이) · `learning-spans` 옛 앱 2.80 이하 문장분석 창이 영어 밖 문장의 낱말·표현 나누기에 씀 — 최소 지원 버전을 2.81 이상으로 올리면 지움 · `learner/next` 옛 앱 2.80 이하 채팅 빈 화면 '오늘 해볼 것' 카드가 씀 — 새 앱은 카드를 지움, 최소 지원 버전을 2.81 이상으로 올리면 지움(가상 사용자 점검 next 묶음도 같이) · `build` 시험 앱 껍데기(운영 웹을 불러 쓰는 디버그 APK)의 ShellUpdate가 새 배포 확인에 씀 · `curriculum/recall` 꺼내 쓰기(RecallPlayer) — 옛 앱 2.79 이하 My Stagebank가 씀 — 2026-11-09 개편을 모두에게 켜며 새 앱 화면을 지움, 최소 지원 버전을 2.80 이상으로 올리면 지움 · `curriculum/ask` 오늘 배운 것 직접 묻기 — 옛 앱 2.79 이하 My Stagebank가 씀 — 2026-11-09 개편을 모두에게 켜며 새 앱 화면을 지움, 최소 지원 버전을 2.80 이상으로 올리면 지움 · `curriculum/fixed-lesson` 지나온 단계 돌아보기(StageReview) — 옛 앱 2.79 이하 My Stagebank가 씀 — 2026-11-09 개편을 모두에게 켜며 새 앱 화면을 지움, 최소 지원 버전을 2.80 이상으로 올리면 지움

<!-- 자동 끝 -->
