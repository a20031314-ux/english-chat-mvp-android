# 기능 장부

> **자동 생성 — 손으로 고치지 않는다.** 원본 `scripts/features.json` → `node scripts/features.mjs`. CI `languages`가 `--check`로 맞는지 본다.
> 기능 하나 = 이름 하나 = 줄 하나. **새 버튼·방식·탭을 만들기 전에 여기서 같은 일을 하는 줄을 찾는다** — 있으면 그 이름·문구 키를 그대로 쓰고, 없을 때만 줄을 더한다(RULES "하나의 이름·지금만 적기").
> **쓰는 탭**은 코드에서 자동(`node scripts/scope.mjs <기능 id>`로 파일까지) — 둘 이상인 기능을 고치면 끝내기 훅이 그 탭들에 확인 요청을 만들게 한다(`hub/chat/ASKS.md`).
> 기능을 빼면 줄을 지우고 코드·문구 14개 언어·사용법·문서를 같은 커밋에서 지운다. 옛 앱이 쓰는 서버만 "옛 앱 전용"으로 남기고 지울 조건을 적는다.

## 지금 앱 (64)

### 앱 틀 — 상단바·하단 탭·업데이트·새로워진 점·사용법

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 배울 언어 국기 줄 | 숨김(`lib/otherLanguages.ts`, 다른 언어 배우기 전체 — 배우는 언어는 누구나 영어) — 상단바에 내 배울 언어 국기 모두, 누르면 그 언어로, 지금 국기 → 배울 언어 고르기 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/LearningLanguageFlag.tsx` · `lib/myLanguages.ts` · `lib/otherLanguages.ts` |  |
| 시작 화면 | 처음 설치 때 [시작] 하나(다른 언어를 열면 국기 여러 개) | 1 메인 · 2 My · 3 AI · 4 사람 | `components/LanguagePick.tsx` · `lib/firstLanguage.ts` | 첫 튜터 고르기 |
| 사용법 `guideOpen` | 여는 버튼은 모두 숨김(`lib/guideOpen.ts`) — 상단 ? 지금 탭의 장, 장마다 넘겨 보기 장면만(14개 앱 언어, 칸 칩 → 첫 장 핵심, 넘기면 세부 — 기능 이름·설명은 그림 안), 장면 없는 장은 안 보임 | 1 메인 · 2 My | `components/GuideSheet.tsx` · `lib/guideOpen.ts` · `lib/guide/slides.ts` | 쓸 기능 고르기(사용함 \| 사용안함)·기능 구조도 · 학습 흐름 · 장마다 카드 둘·칸 글 · 노트·단어장 장 |
| 새로워진 점 `whatsNewTitle` | 업데이트 뒤 한 번, 앱 언어별 캡처 | 1 메인 | `components/WhatsNewSheet.tsx` · `lib/whatsNew.ts` |  |
| 업데이트 알림 | 새 빌드가 있으면 배너, 최소 지원 버전 밑이면 막는 화면 · 시험 앱 껍데기는 새 배포 줄 | 1 메인 | `components/UpdateNotice.tsx` · `components/ShellUpdate.tsx` |  |
| AI 데이터 동의 | iOS 처음 열 때 한 번 — 무엇을 누구에게 보내는지·동의(이 기기) | 1 메인 | `components/AiConsentGate.tsx` |  |

### 공지·제보 게시판·반영 소식

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 공지·제보 `noticeReports` (화면: 제보) | 공지(운영자)는 새로 올라왔을 때만 앱 맨 위 한 줄 — 누르면 공지 글, ✕면 접힘, 지난 공지는 MY의 설정. 제보는 MY 오른쪽 위 말풍선(숨긴 다른 언어는 상단바) — 모두에게 보임, 이름 없음, 운영자 답변, 남의 글 신고·차단 · 제보 작성(게시판에 올리기 / 운영자에게만, 화면 사진은 운영자만), 반영되면 소식 시트와 포인트. 운영자는 /ops 게시판 | 1 메인 | `components/NoticeBoard.tsx` · `components/FeedbackSheet.tsx` · `lib/noticeBoard.ts` · `components/FeedbackFixedSheet.tsx` | 의견 보내기 버튼 · 상단 💬 공지·제보 게시판 |

### 회화 탭 — 튜터 목록·만들기·상황별 통화·통화 기록 (숨긴 커뮤니티: 1:1 메시지·단체방·팀)

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 회화 첫 화면 | 마지막에 통화한 튜터(없으면 Emma) 카드에서 바로 [통화], 그 아래 상황별 통화 · 다른 튜터 · + (튜터 만들기) · 통화 기록. 튜터를 먼저 고르지 않아도 된다. iOS 첫 출시에는 통화와 함께 회화 탭째 없음(lib/platform.ts voiceCallAvailable) | 1 메인 · 2 My · 3 AI · 4 사람 | `components/tutor/TutorList.tsx` · `lib/tutors/myTutors.ts` · `lib/tutors/useTutors.ts` | 언어마다 튜터 둘·팔로우 · 튜터 카드를 골라야 통화하던 첫 화면 |
| 튜터 화면 | 튜터 하나의 설정 — 이름·관계·직업·성격·말투·목소리·상황 등을 항목마다 하나씩 바꿈, 통화 · 상황별 통화 · 지난 통화 메모 · 말 빠르기·내 말 기다리기. Emma도 바꿀 수 있고 처음 상태로 되돌림, 만든 튜터는 삭제 | 2 My · 3 AI · 4 사람 | `components/tutor/TutorPage.tsx` · `components/tutor/TutorPickers.tsx` · `lib/roleplay/tutorDesk.ts` | 튜터 프로필 · 튜터 목소리 고르기(언어마다 여자·남자) |
| 튜터 만들기 | 한 화면에 하나씩 골라 통화 상대를 만듦(직업은 묶음에서 고르거나 직접 입력, 목소리 13가지, 성격·말투, 랜덤) — 직접 쓴 글만 서버가 한 번 확인. 이 폰에 저장, 로그인하면 계정에도 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/tutor/TutorMaker.tsx` · `lib/tutors/copy.ts` · `lib/tutors/scenes.ts` · `lib/server/castCheck.ts` |  |
| 상황별 통화 | 그 튜터에게 어울리는 상황 목록 → 그 상황으로 통화. 고르지 않으면 설정 안에서 자유 대화 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/tutor/TutorScenes.tsx` · `lib/tutors/client.ts` · `lib/tutors/ready.ts` |  |
| 문장 고치기 `lineFixTitle` | 숨김(`lib/sentenceFixOpen.ts`) — 회화 탭에서 문장을 쓰면 고친 줄·까닭·더 자연스럽게(학습 언어), 편한 말이면 학습 언어로 어떻게 말하는지 → 듣기·분석·사전 주석. 마지막 세 줄과 [고친 문장 ›] 전체(쉰 줄까지)는 이 폰에만 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/SentenceFix.tsx` · `lib/sentenceFixOpen.ts` · `lib/sentenceFix.ts` · `lib/fixedLines.ts` · `lib/correctionResult.ts` |  |
| 1:1 메시지 `homeTabMessages` (화면: 메시지) | 숨김(`lib/community.ts`) — 요청 → 열림, 📞 둘만의 비공개 방 | 1 메인 · 4 사람 | `components/rooms/RoomDm.tsx` |  |
| 단체방 | 숨김(`lib/community.ts`) — 단체 대화 · 팀 워크스페이스 · 📞 단체방 통화 | 1 메인 · 4 사람 | `components/rooms/RoomGroups.tsx` · `components/rooms/TeamSpace.tsx` |  |

### AI 채팅 (회화 → 튜터 목록)

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| AI 채팅 `homeTabChat` (화면: 채팅) | 숨기기 전부터 구독 중인 사람에게만 보임(`lib/aiChat.ts`) — 튜터별 대화방, 입력창 하나(학습 언어면 대화, 편한 말이면 학습 언어로 이어감 + 표현 보기), 교정 칩 | 2 My · 3 AI · 4 사람 | `components/ChatWindow.tsx` · `components/MessageBubble.tsx` |  |

### AI 통화 (어디서나 뜨는 층 CallHost — 회화 탭·튜터 화면)

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 통화 설명 | 통화 중 맨 위 📞 통화 ⓘ → 설명창(튜터 · 코치 · 끝나면, 세 줄) | 1 메인 · 2 My · 3 AI | `components/roleplay/CallParts.tsx` |  |
| 통화 `homeTabCall` | 📞 하나 — 튜터 목록·튜터 화면에서 시작(만든 튜터는 그 설정과 상황 속 인물로), 튜터는 대화만(요즘 퀴즈로 배운 말이 나오는 화제), 고친 말은 코치(같은 언어 짝 튜터) 띠가 내 얼굴 아래 소리 없이, 내 말 기다리기(멈춘 뒤 0.9~2초, 튜터 화면·통화 ⓘ·일시정지 화면에서 고름, 기본 1.8초), 일시정지(마이크·튜터 소리·통화 시간이 멈춤, 멈춘 화면에서 말 빠르기·성격·말투를 바꾸고 계속, 앱을 나가면 저절로) | 1 메인 · 2 My · 3 AI | `components/CallHost.tsx` · `components/RoleplayScreen.tsx` · `lib/roleplay/pauseClock.ts` · `lib/roleplay/transcriptMarks.ts` · `lib/roleplay/recentLearned.ts` | 통화 문 넷(자유대화·🎓 수업·🎲 게임 스무고개·🧑‍🏫 가르치기) · 수업 튜터가 말로 짚고 다시 말해 보기 · 수업 계획(틀 셋·칠판 카드·⏭ 다음 문장·숙제 리뷰) · 따라 말하기 채점 ✓ |
| 통화 끝 화면 | 튜터 메모 · 고친 문장(틀린 말 옆에 맞는 말, 까닭, 듣기·말하기 연습) · 대본(따로 한 화면, 튜터 줄마다 듣기·신고) · 대화 시뮬레이션 · 이번 통화의 고쳐 씀. 지난 통화도 같은 화면 | 1 메인 · 3 AI | `components/roleplay/CallEnd.tsx` | 통화 정리 · 숙제 [퀴즈 \| 대화] · 사전 검색 |
| 대화 시뮬레이션 `replaySim` | 끝난 대본으로 대화 시뮬레이션 하나(통화 흐름 그대로 → 짧게 끝낸 곳에서 한 걸음 더) — 바뀐 조각만 빈칸 → 말하기 → 한 줄 전체 | 1 메인 · 3 AI | `components/roleplay/CallReplay.tsx` | 장면 둘(같은 흐름 · 한 걸음 더/다른 갈래) |
| 통화 기록 `callRecordsTitle` | 회화 탭 통화 기록 줄 → 전체(시험이 없는 언어는 지난 통화 다섯도) — 한 목록, 계속·돌아보기(최근 20통, 이 폰과 로그인하면 계정에도 글만) | 1 메인 · 2 My · 3 AI · 4 사람 | `components/CallList.tsx` · `lib/roleplay/callStore.ts` |  |

### 사람 탭 — 프로필 목록·게시판·사진

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 사람 `homeTabPeople` | 숨김(`lib/community.ts`) — 맨 위 AI 튜터 + 사람 카드·프로필(팔로우·메시지·메이트·차단·신고) | 1 메인 · 2 My · 4 사람 | `components/rooms/PeopleTab.tsx` · `components/rooms/RoomPeople.tsx` |  |
| 게시판 | 숨김(`lib/community.ts`) — 학습 언어별, 주제 칩 자유·질문·메이트·단체방 | 4 사람 | `components/rooms/BoardView.tsx` |  |
| 아이콘·짤 | 숨김(`lib/community.ts`) — 1:1·단체방·게시판 🙂 — 마켓(받기·신고)·편집기 | 4 사람 | `components/rooms/IconPacks.tsx` · `components/rooms/IconEditor.tsx` |  |

### 친구 초대·보상

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 친구 초대 | 초대 버튼은 숨김(`lib/community.ts`), 링크 환영 시트와 보상·소식도 같이 숨김(받은 포인트는 그대로) — ➕ → 초대 보상 카드 + 공유 | 4 사람 | `components/invite/InviteButton.tsx` · `components/invite/InviteRewards.tsx` |  |

### Room 탭 — 말하는 방

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| Room `homeTabRooms` | 숨김(`lib/community.ts`) — 로비 열린 방 → 방(자리 8칸·듣는 줄·자막·댓글), 👥 단체방으로 | 1 메인 · 4 사람 | `components/rooms/RoomsScreen.tsx` · `components/rooms/RoomView.tsx` |  |
| 방 게임 | 숨김(`lib/community.ts`) — 🎭 방장이 라이어 게임·마피아 | 4 사람 | `components/rooms/RoomGame.tsx` |  |

### 옛 영상 학습 화면 (숨기기 전부터 구독 중인 사람만)

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 옛 영상 학습 | 숨기기 전부터 구독 중인 사람에게만(`lib/videoOpen.ts`, 영상 학습 탭 맨 아래 줄), 구독이 끝나면 없음 — 이달의 영상·링크 넣기·학습 언어 자막·지금 문장 아래 [번역]과 사전 주석 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/videoLearning/VideoLearningTab.tsx` · `lib/videoOpen.ts` |  |

### 영상 학습 탭 — VOA 대화 장면

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 영상 학습 `homeTabVideo` | 영어를 배울 때만 — VOA Let's Learn English 82편을 1분 안팎의 대화 영상 245개로, English in a Minute 208편은 관용 표현으로, YouTube의 CC BY 대화 15편(면접 · 직장 · 학교)은 25개로 나눠 YouTube 플레이어로. 지금 볼 영상 그림 하나 → 분야마다(일상·문제 해결·정보·비즈니스·여행·면접·관용 표현) 묶음 카드 한 줄 → 그 묶음의 영상 목록(제목 = 나오는 말 영어 그대로, 본 영상은 학습함 표시) → 영상과 대사 한 화면. 줄을 누르면 그 줄만 재생되고 접혀 있던 해석 · 표현의 뜻·언제 쓰는 말 · 반복 · 저장(저장한 단어에, MY에서 그 줄로 돌아옴). 끝에 그 영상의 상황으로 통화 · 다음 영상. 점수·개수 없음. 옛 영상 학습이 남은 구독자에게는 맨 아래 줄로 그 화면 | 1 메인 · 2 My · 3 AI | `components/scenes/ScenesTab.tsx` · `components/scenes/ScenePlayer.tsx` · `components/scenes/SceneParts.tsx` · `components/scenes/YouTubeVideo.tsx` · `lib/scenes/scenes.ts` | 장면 보기 · 표현 · 역할 맡기 차례 · 다시 볼 표현 · 다른 장면에서 |

### 읽기 탭 — 서적·논문

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 읽기 `discoverTypeReading` | 영어를 배울 때만 — 저작권이 끝난 책과 CC BY 기사·논문을 짧은 글로. 읽던 글 카드 하나 → [문학 \| 독서 \| 뉴스 \| 논문] 표지 → 수준·주제·단어·문법으로 고르기 → 글 하나(번역은 문단마다, 처음엔 꺼짐). 낱말을 누르면 아래에 작은 사전(뜻·듣기·읽던 문장과 그 해석), 강조된 표현은 📕 뜻과 언제 쓰는 말. 책갈피를 누르면 그 문장이 저장한 단어의 예문으로 남고 MY에서 그 자리로 돌아옴. 점수·개수 없음, 다 읽은 글과 작품은 학습함 표시와 읽은 날. 뉴스는 서버가 하루 한 편씩 더함(지금은 시험 중이라 안 보임, newsStore.ts NEWS_OPEN) | 1 메인 · 3 AI | `components/reading/ReadingTab.tsx` · `components/reading/Reader.tsx` · `components/reading/WordCard.tsx` · `lib/reading/reading.ts` · `lib/reading/lookup.ts` · `lib/reading/newsText.ts` · `lib/server/newsMake.ts` · `lib/server/newsStore.ts` |  |
| 새 글의 단어 자동 추가 | 읽기 뉴스가 올라오면 사전에 없는 낱말과 표현을 서버가 찾아 카드(뜻·예문 둘)를 만들고, 따로 검사해 통과한 것만 사전에 더함(글 하나에 낱말 20 · 표현 5, 하루 글 8편까지) — 사전·사전 주석·읽기의 낱말 찾기에 바로 나옴. 문학·독서처럼 저장소에 넣는 글은 missing.mjs 검사(CI)가 카드 없는 낱말을 막음. 지우기는 /ops → 뉴스 | 1 메인 · 2 My · 3 AI | `lib/server/wordGrow.ts` · `lib/server/wordGrowStore.ts` · `lib/curriculum/grownWords.ts` · `lib/curriculum/missingWords.ts` |  |

### 홈 탭(영어) — 첫 체크·오늘의 학습·최근에 한 것·추천

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 첫 체크 | 영어 — 홈을 처음 열 때 한 번: 준비하는 시험(여러 개, 없으면 건너뜀) → 고른 시험마다 지금 수준과 목표. 이 폰에만(`learnGoals.v1`), 설정의 학습 목표에서 다시 고침. TOEIC 목표는 목표 범위와 하나 | 1 메인 | `components/home/GoalCheck.tsx` · `lib/home/goals.ts` |  |
| 홈 추천 줄 | 영어 홈 — 최근에 한 것(결과·기록·스크립트·하던 글과 영상)이 있으면 먼저, 그 아래 시험·영상 학습·회화·읽기 줄. 줄 차례는 고른 목표에서 시작해 최근 14일에 쓴 날이 많은 쪽으로 한 번에 한 칸씩 올라옴(이 폰의 기록만), 안 한 것 먼저 | 1 메인 | `components/home/HomeTab.tsx` · `lib/home/shelves.ts` |  |

### 시험 탭 — 시험 목록과 시험 화면

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 시험 `examTitle` | 영어 — 시험마다(OPIc·TOEIC·TOEFL, 첫 체크에서 고른 시험 먼저) 제목 아래 실제 문제 첫 화면 카드(누르면 전체 화면으로 풀기)와 기능 칸(유형별 학습·모의고사·스크립트·목표 범위·기록, 문제와 회차 수는 이 자리에만)을 한 화면에 이어 보임. 유형별 학습 → 유형 구조도 → 문제 목록(실제 첫 화면, 학습한 것은 표시와 날짜). 토익·토플은 다섯 문제 한 판(지문·소리 하나는 끝까지, 대본과 뜻은 마지막 문제 뒤), 답하면 근거를 칠하고 짧은 주석 📕, 칠한 문장을 누르면 문장 하나 화면, 오픽은 말하고 바로 교정. 잘함·막대 같은 측정 표시 없음(목표 범위와 분석한 모의고사만 예외) | 1 메인 · 2 My · 3 AI · 4 사람 | `components/exam/ExamTab.tsx` · `components/exam/TypeMap.tsx` · `components/exam/ItemPractice.tsx` · `components/exam/SetQuestion.tsx` · `components/exam/NoteTag.tsx` · `components/exam/SentenceScreen.tsx` · `components/exam/SentenceLayer.tsx` · `lib/exam/notes.ts` · `lib/exams.ts` · `lib/exam/kit.ts` · `lib/exam/items.ts` · `components/exam/ItemList.tsx` · `components/exam/QuestionFace.tsx` | 시험 고르기 정사각형 카드 화면 |
| 목표 범위 `examGoal` (화면: 목표 {n}점) | 시험 화면의 카드(지금 TOEIC만, 700·900·990점 고르기) — 그 점수를 목표로 확실히 익힐 항목(63·90·105개) · 단어와 익힌 수 → [문제 풀이]는 다시 물을 때가 된 항목, 그다음 새 항목. 서로 다른 날 서로 다른 문제로 세 번 맞히고 마지막은 7일 이상 뒤여야 확실히 익힘, 틀리면 처음부터, 익힌 것도 30일 뒤 다시. 범위는 points.ts 한 파일. 문법 카드가 있는 항목은 누르면 그 카드(틀린 답 아래 📕도 같음). 단어는 예문의 빈칸 고르기 — 처음 맞히면 7일 뒤 한 번 더, 틀리면 다른 날 세 번 | 1 메인 | `components/exam/GoalScreen.tsx` · `components/exam/WordPractice.tsx` · `lib/exam/words.ts` · `lib/exam/points.ts` · `lib/exam/mastery.ts` |  |
| 오픽 실전 모의고사 `examMock` (화면: 실전 모의고사) | 1~3회 무료, 4회부터와 내 설문은 유료(🔒 → 요금제 창, 팔지 않는 iOS에는 1~3회만) — 1~15회(가까운 회차끼리 같은 질문 없음, 난이도 3~6, 끝까지 푼 회차는 학습함 표시) 또는 내 설문으로 풀기(배경 설문) → 말하기 수준 → 기기 점검 → 연습 문항 → 시작 안내 → 40분 본시험(난이도 1~2는 12문항, 3~6은 15문항, 7번 뒤 난이도 다시 고르기, 40분이 되면 끝) → 결과: 문항 이동 · 시험 질문 · 내 녹음 · 모범답안(그 질문의 스크립트, 고른 난이도의 등급). 분석과 예상 등급 없음(분석을 빼기 전부터 구독 중인 사람만 구독이 끝날 때까지 그대로, 지난 분석 결과도 그대로 보임). 문항은 최근 출제 비중(weights.json, 서버가 내줌)대로, 지난 두 번의 주제는 피함. 기록 40개, 녹음 최근 3회는 이 폰에만 | 1 메인 · 3 AI · 4 사람 | `components/exam/opic/OpicExam.tsx` · `components/exam/opic/Mock.tsx` · `lib/exam/opic/mock.ts` · `lib/exam/opic/sets.ts` · `lib/exam/opic/survey.ts` · `lib/exam/opic/question.ts` · `lib/exam/opic/analysis.ts` · `lib/exam/opic/speech.ts` · `lib/exam/opic/rules.ts` · `lib/exam/opic/store.ts` | 오픽 짧은 진단(5문항) · 모의고사 답안 분석·예상 등급 |
| 오픽 유형 연습 | 분석과 여럿 고르기는 유료(무료는 한 문제를 말하고 내 녹음과 모범답안까지) — 문제 카드나 유형 하나 = 한 문제 말하고 바로 발화 분석(말한 글에 고친 말, 사전 이름) → 추천 스크립트(문장마다 상황·사전 주석, 책갈피로 저장) · 모범답안 → 다음 문제. 유형별 학습 한 화면에서 유형 일곱·설문 주제·돌발 주제를 고르고(고른 것 빼고도) 1·3·5·10문항 → 모의고사와 같은 문항 화면·분석. 위쪽 난이도(5-5)를 누르면 바꾸고, 그 난이도의 시험에 나오는 문제만 나옴(levels.ts). 등급·답한 정도·말한 시간 같은 재는 표시 없음. 기록 50개, 녹음 최근 5회는 이 폰에만 | 1 메인 | `components/exam/opic/Drill.tsx` · `lib/exam/opic/drill.ts` · `lib/exam/opic/levels.ts` · `lib/exam/opic/kit.ts` | 오픽 골라 연습 시작 칸 · 유형·주제 여러 개 고르기 화면 |
| 스크립트 `examStudy` | 무료 — 등급 고르기 → 먼저 볼 것(자주 나오는 질문) 또는 유형·주제 → 스크립트 전체(상황 415개, 등급마다, 문장마다 사전 주석) → 문장 하나(뜻 · 듣기 · 📕 · 쓸 표현, 점선 자리는 다른 말이나 내 말로). 상황마다 쓸 문장은 그 문장 아래 주석으로. 준비하지 않은 질문은 처음 보는 질문 12가지(첫마디와 본보기 답). 제목 옆 책갈피로 내 스크립트에 저장하면 같은 화면에서 고치기 · 순서 · 상황 문장 넣기 | 1 메인 | `components/exam/opic/Study.tsx` · `lib/exam/opic/study.ts` · `lib/exam/opic/rescue.ts` · `lib/exam/opic/models.ts` · `lib/exam/opic/scripts.ts` |  |
| 시험 기록 계정 저장 | 로그인하면 푼 문제, 목표 범위에서 익힌 정도, 오픽 결과(답의 글·분석), 내 스크립트, 본 영상, 읽은 글과 읽던 자리, 저장한 단어, 통화 기록의 글, 만든 튜터, 한 번 학습한 것과 학습한 날이 계정에 저장돼 다른 기기에서 이어짐 — 녹음은 이 폰에만. 로그인 전 기록은 합쳐지고, 로그아웃하면 계정에 넣은 뒤 이 폰에서 지움 | 1 메인 · 2 My · 3 AI · 4 사람 | `lib/exam/sync.ts` · `lib/exam/records.ts` · `lib/exam/marks.ts` |  |
| 학습한 것과 학습한 날 | 한 번 학습한 것을 한 가지로 남김 — 문제(답함) · 모의고사(끝냄) · 스크립트(끝까지 들음) · 영상(끝까지 봄) · 글(다 읽음) · 통화 상황(통화가 끝남) · 단어·표현·문법(퀴즈나 목표 범위에서 답함)마다 처음과 마지막 때. 전에 남은 기록에서도 가져오고, 로그인하면 계정에도(두 기기 것을 합침), 기록을 지워도 남음. 지금 보이는 곳은 스크립트 목록과 상황 목록(표시와 날짜) | 1 메인 · 2 My · 3 AI · 4 사람 | `lib/studied.ts` · `lib/useStudied.ts` · `lib/exam/studiedBefore.ts` |  |

### MY 탭 — 내가 남긴 것 다시 열기·설정

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| MY `homeTabMy` | 영어를 배울 때만 맨 끝 탭 — 내가 남긴 것을 다시 여는 곳. 시험 결과 · 푼 문제 · 내 스크립트 · 통화 · 본 영상 · 읽은 글 · 저장한 단어를 날짜순 한 목록으로(같은 날 푼 문제와 단어는 한 카드), 위의 아이콘으로 종류마다(있는 것만, 단어 칸은 저장한 단어 아래 사전), 돋보기로 모든 기록의 글까지 찾기. 누르면 그 기록이 바로 열리고 닫으면 목록. 개수·점수 없음. 오른쪽 위에 제보와 설정 | 1 메인 · 2 My · 3 AI | `components/MyTab.tsx` · `components/my/Records.tsx` · `lib/myRecords.ts` · `lib/vocabulary.ts` |  |
| 설정 `settingsTitle` | MY 오른쪽 위 톱니 — 계정(로그인·프로필) · 앱 언어 · 학습 목표(첫 체크 다시) · 지난 공지 | 1 메인 | `components/MySettings.tsx` | 영어의 상단바 계정 버튼 |
| 사전 `dictionaryTitle` | 영어를 배울 때 MY의 저장한 단어 칸에 펼쳐 둠(저장한 단어 아래, 기록이 하나도 없으면 MY 첫 화면) — 찾기 하나로 단어·표현·문법을 모두 찾고, 찾지 않으면 단어 · 표현 · 문법 카드(개수와 단계 막대) → 주제(품사 · 문법 종류) × 단계 표 → 낱말 칩으로 둘러봄. 단어와 표현은 사전 카드, 문법은 문법 한 장(93장, 한국어 설명은 앱에 들어 있음). 단어 카드의 책갈피로 저장한 단어에. 문제로 풀었거나 카드를 연 것에는 한 번 학습한 표시(찾기에서는 날짜도) | 1 메인 · 2 My · 3 AI | `components/studyMap/DictionaryScreen.tsx` · `components/studyMap/Dictionary.tsx` · `lib/curriculum/phraseStages.ts` · `lib/curriculum/grammarBook/en.ts` · `lib/curriculum/learned.ts` | [단어 \| 표현 \| 문법] 탭과 주제 목록 |

### 홈·기록 탭 — 계정 카드·퀴즈·오늘의 학습·배운 것·단어 사전·첫 측정·소재 수업

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 첫 측정 | (시험이 없는 학습 언어만) 학습 언어로 처음 홈·기록을 열면 — 글자(글자가 다른 언어) → 단계 문단 한 장씩 [어려워요 · 딱 맞아요 · 쉬워요] → 시작 단계(건너뛰기 = 1단계) | 2 My | `components/studyMap/FirstCheck.tsx` · `lib/curriculum/firstCheck.ts` | 단계 고르기(대화 예시) · 단계 오르내리기 시험(PlacementPlayer) · 초급·중급·고급 체크 · 낱말 예/아니오·뜻 고르기·표현·문법 오르기 |
| 배운 것 `itemsLearned` | (시험이 없는 학습 언어만) 기록 탭 — 오늘 학습 시간 · 배운 것 표 · 쌓기 기둥(날마다 요소 자리 순서로 블록 — 누르면 그 카드, 흐린 블록은 누른 날 앞날에 답함, 다시 맞힌 블록은 흰 점, 누른 날 비율 막대·요소 칩·↺ 다시 맞힘·✎✓ 고쳐 씀 칩 → 카드들) · 학습 곡선(활용 누적 — 점 › → 그날 새로 활용한 카드·쓴 문장) · 그날 세부 = 학습 타임라인(%·띠·육각형 없음) | 1 메인 · 2 My · 3 AI · 4 사람 | `components/studyMap/Logbank.tsx` · `lib/curriculum/logLedger.ts` | 복습 칸 · 📈 실력 기록 · 이번 주 확인 · 띠·육각형 %·부족한 점 · 날마다 한 줄 목록 · 학습 곡선 학습 막대 · ↺ 다시 맞힘·✎✓ 고쳐 씀·📞 통화 칩 줄(통화는 튜터 프로필 통화 기록) · Logbank 칸(My 안) |
| 오늘의 학습 `notebookToday` | 영어 홈 맨 위 — 시험마다 하루 카드 셋을 가로로(문제 다섯 · 스크립트 · 영상 · 통화 상황 · 글, 목표와 최근에 안 한 것으로 고름). 카드마다 종류 아이콘과 분량, 끝내면 한 번 학습한 표시와 다음 카드로. 시험이 여럿이면 오늘 차례인 시험 하나, 못 끝낸 것은 다음 날 이어감. 시험이 없는 언어의 홈은 단어 넘겨 보기 · 글자 묶음 · 튜터와 통화(오늘 통화하면 빠짐). 퀴즈 끝 화면의 다음 할 것도 같은 줄(넘겨 보기 빼고) | 1 메인 · 2 My · 3 AI | `components/studyMap/TodayCards.tsx` · `lib/curriculum/todayCards.ts` · `components/home/TodayStudy.tsx` · `lib/home/plan.ts` · `lib/home/today.ts` | 오늘 할 것(Stagebank) · 다음 추천 · 오늘 카드 셋(막힌 것·다시 학습·새로 학습·써 보기) · 📏 실력 확인(2주마다 다시 측정·Logbank 기록 표) |
| 이어 보기 `homeWatchNext` | (시험이 없는 학습 언어만) 홈 — 영상 학습 탭이 남은 사람에게만, 이 학습 언어로 마지막에 본 저장 영상 → 영상 탭에서 엶 | 2 My · 3 AI | `components/notes/NotebookSection.tsx` · `lib/videoStudySessions.ts` |  |
| 학습 타임라인 | (시험이 없는 학습 언어만) 기록 탭 맨 위(오늘)와 배운 것의 그날 세부 — 학습 시간(10분 쉼으로 끊음) → 요소별 카드 → 카드 지난 기록 | 1 메인 · 2 My · 3 AI | `lib/curriculum/studyTimeline.ts` |  |
| 학습 수 `lbFresh` (화면: 학습) | 그 기간에 퀴즈로 답한 서로 다른 것의 수 — 배운 것 표 열·쌓기 기둥·그날 칸. 낱말마다 붙는 학습 수 없음(사전에 마지막 틀림 ✗와 한 번 학습한 표시만) | 1 메인 · 2 My · 3 AI | `lib/curriculum/growthView.ts` · `lib/curriculum/studyTimeline.ts` | 체크 셋 이름(New·적용이 힘듦·알아요) 표시 · 점 셋 · 낱말 표시 학습 · n번 학습 · 새로 학습 · 다시 학습 · 학습 n번(공부 묶음 수) |
| 퀴즈 `quizTag` | (시험이 없는 학습 언어만) 홈 맨 위 칸(오늘 n/10) → 전체 화면. 한 흐름 퀴즈 — 다시 볼 것(막힌 것 먼저)과 새 묶음 번갈아, 낱말은 예문 속 뜻 고르기(보기가 안 모이면 그 낱말은 안 냄), 문법·표현은 사다리(고르기 — 맞는 꼴·문맥·대답 고르기·틀린 문장 → 빈칸 → 틀린 곳)를 유형 먼저(고르기 1~5단계 → 빈칸 → 틀린 곳), 문단 틀린 곳(P1~P4), 게이지(난이도 − 높아지는 막대 다섯 +)로 난이도, 종류 비율은 약한 쪽으로·연달아 다 맞힌 종류는 잠깐 줄임, 문법·표현은 퀴즈로 닿은 단계부터(그 단계 문법 칸을 다 끝내면 위로), 1~5단계 문법을 다 끝내면 다음 회차(같은 칸 새 문장 — 문제은행·튜터 줄), 대화 채우기(이 폰 채팅·통화에서 고침받은 내 줄·소재가 든 튜터 줄 — 한 곳 빈칸, 그 줄 뜻은 처음부터), 답 뒤 📕 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/studyMap/Quizbank.tsx` · `components/studyMap/InlineQuiz.tsx` · `lib/curriculum/quiz.ts` · `lib/curriculum/ladder.ts` | Quizbank 탭 [어휘 \| 다시 보기 \| 시험] · 📝 단어 시험 · 정기 시험 · 😴 쉬워요 줄 · ⚙ 어떤 낱말 · 낱말 쓰기·예문 없이 쓰기·맞나 틀리나 · 넣어 둔 영어 낱말 쓰기 문제(en-w) · 아는 확률로 모양 고르기(quizTier) · 맞나 틀리나(문법 실수 끼우기) · 낱말 스스로 체크(알아요 \| 모르겠어요) · Quizbank 칸(My 안 작게·전체 화면 두 모양) |
| 퀴즈 끝 화면 `quizReviewTitle` (화면: 다시 볼 것) | 10문제마다 — 맞은 수 · 다시 볼 것(틀린 것 → 그 카드) · 다음 할 것 · [계속] | 2 My | `components/studyMap/QuizEnd.tsx` |  |
| 단어 사전 | (시험이 없는 학습 언어만) 기록 탭 — 찾기 + 자주 쓴 말(대화 수) + 종류(품사\|주제 × 난이도) → 묶음([퀴즈 \| 대화] 순서) → 낱말 화면(마지막 틀림 ✗ · 대화에서 n번 씀, 같이 배우기), 표현·문법은 소재 수업, 칠하기 = 첫 측정에서 시작해 퀴즈로 고쳐 감, 숫자 = 개수 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/studyMap/LanguageBank.tsx` · `components/studyMap/Dictionary.tsx` · `lib/curriculum/wordUse.ts` · `lib/curriculum/firstCheck.ts` | Stagebank · 📕 단어 사전 버튼 · 📖 배울 수 있는 것 · Languagebank 칸(My 안) |
| 넘겨 보기 `flipStart` | 홈 "넘겨 보기" 줄(퀴즈 구간의 단어)과 사전 묶음 [▶ 넘겨 보기](그 묶음만) — 뜻·단어·예문 중 하나 가림 → [보기] → [나중에 다시 \| →] | 2 My | `components/studyMap/BankFlip.tsx` · `lib/curriculum/bankFlip.ts` · `lib/curriculum/homeFlip.ts` · `lib/curriculum/useHomeFlipWords.ts` | 찾기 아래 카드 한 장 |
| 글자·소리 `fcLetters` (화면: 글자) | 글자가 다른 학습 언어 — 단어 사전 첫 줄 칸, 글자부터면 홈 오늘의 학습에 글자 묶음 줄 | 2 My · 3 AI | `components/studyMap/ScriptPractice.tsx` · `lib/curriculum/lettersOpen.ts` |  |
| 소재 수업 | 어디서나 여는 층(openLesson) — 문장구조 수업 [설명 › 퀴즈 › 대화] · 문법 한 장 · 표현 카드, 배운 것 블록·칩에서는 작은 창(peek — 설명만, 문제 풀이를 누르면 전체 화면) | 2 My | `components/studyMap/LessonHost.tsx` · `components/studyMap/FrameLesson.tsx` · `components/studyMap/ExpressionCard.tsx` · `components/studyMap/GrammarExplain.tsx` |  |
| 같이 배우기 `lbStudyWith` | (시험이 없는 학습 언어만) 칩 최대 셋 → 소재 수업 — 사전 단어 화면(그 단어와 같이) · 채팅 표현 보기 아래 · 통화 대본의 내 줄(하고 싶었던 말에 든 문장구조·표현·문법), 덜 다진 것 먼저, 모델 없음 | 1 메인 · 2 My · 3 AI · 4 사람 | `components/studyMap/StudyChips.tsx` · `lib/curriculum/wordUse.ts` |  |
| 사전 주석 | 학습 언어 문장 아래 📕 + 그 문장의 단어·표현(pick it up처럼 떨어져 쓰인 것도) 칩 → 사전 시트·소재 수업, 그 문장의 문법 칩(영어, 셋까지) → 문법 한 장(스크립트·시험 해설·읽기 낱말 창·대화 줄·자막·퀴즈 답 뒤) | 1 메인 · 2 My · 3 AI | `components/studyMap/DictNotes.tsx` · `lib/curriculum/dictNotes.ts` · `lib/curriculum/grammarNotes.ts` | 문장분석 창(문장마다 AI 표현 찾기·질문) |
| 칸 설명 | 퀴즈·배운 것·단어 사전 머리 ? — 사용법 My 장의 그 칸 넘겨 보기로 엶 | 1 메인 · 2 My | `components/notes/NotebookSection.tsx` · `lib/guide/slides.ts` | 칸 설명 시트(옛 Quizbank 탭·단어 시험·Logbank 육각형 글) |

### 표현 시트·듣기·문장의 뜻 (여러 화면에서 열림)

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 다른 앱에서 보낸 글 | 안드로이드만 — 다른 앱에서 고르거나 공유한 글 → 아래 시트에 그 글 · 뜻 · 듣기 · 사전 주석 | 1 메인 | `components/SharedText.tsx` |  |
| 표현 시트 | 표현을 누르면 — 뜻·이 문장에서·쓰임 | 1 메인 | `components/ExpressionInsightSheet.tsx` · `components/ExpressionInsightProvider.tsx` |  |

### 요금·포인트·광고

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 결제 화면 `billingScreenTitle` (화면: 요금제 및 결제) | 요금제(라이트·플러스·프리미엄)·포인트 상점. iOS 첫 출시는 무료만이라 없음(lib/platform.ts purchasesAvailable) | 1 메인 · 3 AI · 4 사람 | `components/BillingScreen.tsx` · `components/PointStore.tsx` |  |
| 요금제 창 `planNeeded` (화면: {name}, 구독하면 쓸 수 있어요) | 결제가 필요한 순간에만(🔒을 누름·몫을 다 씀 — 오픽·통화·채팅·영상 학습) 뜨는 창 하나: 무엇이 유료인지 한 줄 + [요금제] → 결제 화면. 저절로 띄우지 않고, 화면에 요금제 버튼을 따로 두지 않는다(결제 화면을 바로 여는 곳은 상단바뿐). 여는 함수 useBillingUi().askPlan. 요금제를 팔지 않는 앱(iOS)에서는 구독 전용 줄이 없고, 통화 시간을 다 썼을 때 한 줄만 | 1 메인 · 3 AI · 4 사람 | `components/PlanSheet.tsx` | 화면마다 있던 [요금제 보기]·[프리미엄 업그레이드] 버튼 · 오픽 몫을 다 쓴 화면 |
| 광고 | 무료만(iOS는 광고를 넣어 만든 빌드) — 카드 · 문제 풀이의 빈 아래쪽 배너 · 하루 한 번 전면, 자리 전체는 hub/app/ADS.md | 1 메인 · 2 My · 3 AI · 4 사람 | `components/NativeAdSlot.tsx` · `components/PracticeBanner.tsx` · `lib/bannerRoom.ts` · `lib/ads.ts` |  |

### 계정·로그인

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 계정 카드·로그인 | 상단바·사람 기능 앞 — 로그인(카카오·Google·Apple·이메일 코드·아이디 — 서버에 설정된 것만)·사진·닉네임·나에 대해·앱 언어(상단바 카드). 자기소개와 프로필에 보일 칸은 커뮤니티와 같이 숨김 | 1 메인 · 3 AI · 4 사람 | `components/account/AccountCard.tsx` · `components/account/ProfileFacts.tsx` · `components/LanguagePick.tsx` · `lib/server/socialLogin.ts` |  |

### 랜덤 연결 — 창구 Spin(성인인증·짝 맞추기, 웹만)

| 기능 | 하는 일 | 쓰는 탭 | 코드 | 대신한 옛 기능 |
|---|---|---|---|---|
| 랜덤 연결 | 숨김(`lib/community.ts`) — 창구 Spin(웹만, 서버 스위치 꺼짐) — 성인인증·랜덤 채팅·영상 | 4 사람 | `components/rooms/RandomScreen.tsx` |  |

## 옛 앱 전용 서버 (5) — 새 앱 화면엔 없음

| 무엇 | 쓰는 앱 | 코드 | 지울 때 |
|---|---|---|---|
| Stagebank 서버(대본·단계 시험·꺼내 쓰기·돌아보기) | 옛 앱 2.79 이하 My Stagebank가 부름 — 새 앱은 Quizbank 익힘 기록(scripts check)만 씀 | `app/api/curriculum/recall/route.ts` · `app/api/curriculum/ask/route.ts` · `app/api/curriculum/fixed-lesson/route.ts` | 최소 지원 버전 2.80 이상 |
| 통화 튜터 수업 서버(말로 짚기·다시 말해 보기) | 옛 앱 2.79 이하 통화 🎓 튜터 수업이 coach: true로 부름 — 새 앱은 코치 띠(앱 채점), director.ts coachRules·spokenCoachFix·silent·study | `lib/roleplay/director.ts` | 최소 지원 버전 2.80 이상 |
| 사용법 글·칸 설명 서버(칸 글·학습 흐름·카드·? 설명) | 옛 앱 2.79 이하 사용법·Stagebank·Quizbank·Logbank ?가 /api/guide(overview·banks·칸 글)로 읽음 — 새 앱은 장면(slides)만 | `lib/guide/content.ts` · `lib/guide/overview.ts` · `lib/guide/banks.ts` | 최소 지원 버전 2.80 이상 |
| 문장분석 창 서버(질문·표현 찾기·낱말 나누기) | 옛 앱 2.80 이하 문장분석 창이 /api/expression-ask·expression-units·learning-spans로 부름 — 새 앱은 창과 질문을 지움(뜻은 그 자리에, 설명은 사전 주석) | `app/api/expression-ask/route.ts` · `app/api/expression-units/route.ts` · `app/api/learning-spans/route.ts` | 최소 지원 버전 2.81 이상 |
| 오늘 해볼 것 서버(채팅 빈 화면 카드·연습 목표) | 옛 앱 2.80 이하 채팅 빈 화면 '오늘 해볼 것' 카드가 /api/learner/next로 읽고, 고른 연습을 /api/chat·/api/roleplay/turn에 practice로 보냄 — 새 앱엔 카드·practice 신호 없음(할 것은 My 오늘의 학습) | `app/api/learner/next/route.ts` · `lib/learner/next.ts` · `lib/learner/practice.ts` | 최소 지원 버전 2.81 이상 |

## 지울 것 (0) — 화면은 없어졌는데 코드가 남음

| 무엇 | 왜 남았나 | 남은 코드 |
|---|---|---|

## 연결 묶음 (6) — 같은 일을 여러 기능이 함

> 한 기능 쪽만 바뀌면(고도화·변경) 나머지 기능을 같이 맞추거나 hub/chat/log에 `- 연결 <묶음>: <기능 id> 맞춤|일부러 다름 — 이유|해당 없음 — 이유`(`node scripts/links.mjs --diff <시작 커밋>` — 끝내기 훅·CI). 계속 다르게 둘 것은 differs에. 주 1회 예약 작업 "연결 맞춤 점검"이 묶음마다 두 코드를 비교해 한쪽에만 있는 개선을 `hub/work/reports.md`에.

| 묶음 | 맞출 것 | 기능 · 그 기능의 파일 | 일부러 다름 |
|---|---|---|---|
| 퀴즈 문제 만들기 `quiz-make` | 문제 모양·오답 보기·넣어 둔 문제·틀린 곳 이유·보기 설명·난이도 — 퀴즈를 고도화하면 다른 퀴즈도 같은 문제 재료·근거를 쓰는지 | 퀴즈 `components/studyMap/Quizbank.tsx`·`lib/curriculum/ladder.ts`·`lib/curriculum/ladderQuiz.ts` / 소재 수업 `components/studyMap/FrameLesson.tsx` / 첫 측정 `lib/curriculum/firstCheck.ts`·`components/studyMap/FirstCheck.tsx` / 공용 `components/studyMap/QuizPlayer.tsx`·`lib/curriculum/quiz.ts` |  |
| 따라 말하기 채점 `say-grade` | 말한 문장을 목표 문장과 대조해 ✓·한 번 더·틀린 낱말 표시 — 대화 시뮬레이션·수업·퀴즈 말하기가 같은 잣대인지 | 대화 시뮬레이션 `components/roleplay/CallReplay.tsx`·`lib/roleplay/replay.ts` / 소재 수업 `components/studyMap/LineParts.tsx` / 퀴즈 `components/studyMap/QuizPlayer.tsx` / 공용 `lib/roleplay/practice.ts`·`components/speech/Attempt.tsx` |  |
| 내 줄 교정 보이기 `correction-view` | 내가 쓴·말한 줄의 고친 꼴·이유 표시(CorrectionChip·CorrectionCard) — AI 채팅·문장 고치기·통화 돌아보기·사람 대화가 같은 모양인지 | AI 채팅 `components/MessageBubble.tsx`·`components/ChatWindow.tsx` / 문장 고치기 `components/SentenceFix.tsx`·`lib/sentenceFix.ts` / 통화 끝 화면 `components/RoleplayReview.tsx`·`components/roleplay/CallEnd.tsx` / Room `components/rooms/RoomParts.tsx` / 공용 `components/conversation/LineTools.tsx`·`lib/correctionResult.ts` |  |
| 튜터 문 `tutor-door` | 튜터 이름·💬·📞 줄로 들어가는 문 — 회화 탭 튜터 목록·튜터 화면·사람 탭 튜터·오늘의 학습 튜터 칸이 같은 문·같은 이름인지 | 회화 첫 화면 `components/tutor/TutorList.tsx` / 튜터 화면 `components/tutor/TutorPage.tsx` / 사람 `components/rooms/PeopleTab.tsx` / 오늘의 학습 `components/studyMap/TodayCards.tsx` |  |
| 통화 화면 `call-screen` | 얼굴 칸·자막·🙉·버튼 줄·끝내기 — AI 통화와 사람 통화(1:1·Room)가 같은 화면인지 | 통화 `components/roleplay/CallParts.tsx` / 1:1 메시지 `components/rooms/RoomCall.tsx` / Room `components/rooms/VideoStage.tsx`·`components/rooms/RoomView.tsx` / 공용 `components/speech/CallKit.tsx` |  |
| 사전 열기 `dict-open` | 낱말·표현을 누르면 사전 시트·소재 수업 — 사전 주석·단어 사전이 같은 시트·같은 순서인지 | 사전 주석 `components/studyMap/DictNotes.tsx`·`lib/curriculum/dictNotes.ts` / 사전 `components/studyMap/DictionaryScreen.tsx` / 단어 사전 `components/studyMap/LanguageBank.tsx` / 공용 `components/studyMap/Dictionary.tsx` |  |

## 부품 (54) — 기능 줄에 딸린 화면 코드

> 화면 코드는 모두 기능 줄 code나 여기에 있다(`--check`). 기능을 지우면 그 부품도 같이 지운다.

- 광고 — `WebAdSlot.tsx`
- AI 채팅 — `ChatHistoryPanel.tsx` · `ExpressionPeek.tsx` · `ReportContentDialog.tsx`
- 결제 화면 — `PointsIcon.tsx`
- 통화 끝 화면 — `RoleplayReview.tsx`
- 통화 — `roleplay/TurnDiagBox.tsx`
- 통화 기록 — `RoleplayPast.tsx`
- 1:1 메시지 — `rooms/MediaImage.tsx` · `rooms/MessagesTab.tsx` · `rooms/RoomCall.tsx`
- 친구 초대 — `invite/InviteWelcome.tsx`
- 소재 수업 — `studyMap/FixedExplain.tsx`
- 배운 것 — `studyMap/Growth.tsx`
- MY — `VocabSenseList.tsx`
- 오픽 실전 모의고사 — `exam/opic/ExamParts.tsx` · `exam/opic/QuestionScreen.tsx` · `exam/opic/Setup.tsx` · `exam/opic/Result.tsx`
- 스크립트 — `exam/opic/SwapLine.tsx`
- 사람 — `SuspendedNotice.tsx` · `rooms/MateAsk.tsx`
- 퀴즈 — `studyMap/QuizPlayer.tsx`
- Room — `rooms/RoomParts.tsx` · `rooms/VideoStage.tsx`
- 튜터 화면 — `TutorSettings.tsx`
- 회화 첫 화면 — `SoloTalkTab.tsx`
- 옛 영상 학습 — `contentDiscovery/ContentDiscoveryPanel.tsx` · `videoLearning/CatalogLibrary.tsx` · `videoLearning/CurrentSubtitleCard.tsx` · `videoLearning/SavedVideoSessions.tsx` · `videoLearning/SegmentPlayButton.tsx` · `videoLearning/StudyMaterialsList.tsx` · `videoLearning/SubtitleDebugPanel.tsx` · `videoLearning/SubtitleGenerationStatus.tsx` · `videoLearning/VideoPlayer.tsx` · `videoLearning/VideoUrlInput.tsx` · `videoLearning/VideoWatchFullscreenDock.tsx`
- 공용: 🔊 듣기 — `TTSButton.tsx`
- 공용: 고친 말 한 줄(시험 결과·통화 끝) — `conversation/FixedLine.tsx`
- 공용: 누른 문장의 뜻 한 줄 — `conversation/LineMeaning.tsx`
- 공용: 대화 줄 할 일 한 줄 — `conversation/LineTools.tsx`
- 공용: 버튼·줄·보기 전환·선 아이콘 — `Controls.tsx`
- 공용: 앱 틀 — `Providers.tsx`
- 공용: 앱 틀(상단바·하단 탭) — `AppHome.tsx`
- 공용: 퀴즈·기록 칸 색 — `studyMap/bankTone.tsx`
- 공용: 탭 아이콘 — `TabIcons.tsx`
- 공용: 통화 화면 조각(AI·사람) — `speech/CallKit.tsx`
- 공용: 프로필 시트 틀(사람·튜터) — `ProfileFrame.tsx`
- 공용: 학습 언어 글과 고친 곳 표시 — `LearningText.tsx`
- 공용: 한 줄 말하기 조각(수업·퀴즈) — `studyMap/LineParts.tsx`
- 공용: 한 줄 말해 보기 — `speech/Attempt.tsx`
- 공용: 홈·기록 탭 틀 — `studyMap/StudyMapTab.tsx`
- 공용: 화면 덮는 층 — `FullScreenLayer.tsx`

## 이름 정리할 것 — 같은 말을 쓰는 다른 문구 키 (18)

> `node scripts/check-copy-keys.mjs`가 찾는다. 같은 기능이면 한 키로 합치고, 다른 기능이면 이름을 바꾼다. 고치면 `--write`로 기준을 줄인다. 새로 생기면 CI가 실패한다.

- "{n}단계" — `dictionaryStage`, `stageNumber`
- "단계" — `myViewMap`, `vocabByStage`
- "단어" — `partVocab`, `vocabFilterWords`
- "랜덤" — `homeTabRandom`, `studyRandom`
- "로그인" — `accountCodeConfirm`, `accountLoginTitle`, `accountSignIn`
- "말하기" — `quizKindSay`, `selfFocusSpeaking`
- "문법" — `notebookGrammar`, `partGrammar`
- "문장" — `inspectTabSentence`, `videoLearnSessionLines`
- "문장구조" — `amountFrames`, `framesTitle`
- "번역" — `chatReading`, `translate`, `translation`
- "사람" — `homeTabPeople`, `topicPeople`
- "쓰기" — `replayType`, `tlWrite`
- "여행" — `discoverTopicTravel`, `selfUseTravel`
- "예문" — `dictionaryExample`, `example`
- "읽기" — `discoverOpenRead`, `discoverTypeReading`
- "자막" — `discoverCaptionsLabel`, `roleplayCaptions`
- "표현" — `partExpression`, `reportStatExpressions`, `vocabFilterPhrases`
- "확인" — `quizCheck`, `whatsNewDone`
