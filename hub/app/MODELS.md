# 앱이 쓰는 AI 모델·외부 도구

> 앱 안에서 쓰는 AI 모델과 바깥 서비스를 한 장에 모은 문서입니다. 매주 월요일 예약 작업 **"AI 모델 살피기"**가 새 모델·종료 공지·가격을 찾아보고,
> 바꿀 만한 것이 생기면 이 문서의 "새 소식"과 `hub/work/reports.md`에 적고 폰으로 알립니다. 모델을 바꾸는 커밋도 이 문서를 같이 고칩니다.
> 모델 이름은 **코드 기본값**입니다. Vercel 환경변수(`OPENAI_*_MODEL`)가 있으면 그 값이 쓰이는데, 운영에 넣은 값은 저장소에서 볼 수 없습니다.
> 기능별로 글이 어떻게 지나가는지는 `hub/work/drafts/text-pipeline-map-2026-10-21.md`, 교정 모델 비교 시험은 `hub/work/drafts/correction-models-2026-10-21.md`에 있습니다.
> **교체 권유(2026-11-01):** 같은 예약 작업이 찾은 후보를 `hub/app/model-candidates.json`에 적고 `scripts/models/whatif.mjs`가 후보마다 비용표·손익을 다시 계산, 돈이 되거나 종료가 다가온 후보만 운영에서 품질 시험(점검 사용자, 한 번에 약 $2까지) → 결과는 `hub/app/model-swap.md`(허브 페이지 "모델 교체" 칸). "권함"이 생기거나 종료 90일 전이면 알림.
> 처음 정리: 2026-10-21.

## 0. 모델을 고르는 곳

- **코드 기본값은 `src/lib/aiDefaults.ts` 한 장**(2026-10-22): 글 기능별 OpenAI 기본·`DEFAULT_ROUTES`(Claude)·받아쓰기·목소리. 서버와 비용 표(`hub/app/costs.md`)가 같은 이름을 읽어, 여기만 고치면 push 뒤 비용 표가 저절로 바뀐다. 새 모델이면 단가를 `src/lib/billing/modelPrices.ts`에(없으면 CI 실패).
- 교체안(받아쓰기·목소리·통화 돌아보기): `hub/work/drafts/model-switch-2026-10-22.md`.
- **2026-10-22 지금 운영(코드 기본값, 점검 사용자 `x-sim-models`로 확인):** 글 기능 대부분 Claude Haiku 5.5, 교정 확인·통화 돌아보기 Claude Sonnet 5.5. OpenAI로 남은 것: 지도·미션 쓰기(gpt-4.1)·미션 확인(gpt-4.1-mini)·통화 튜터(gpt-4.1-mini, 스트리밍)·받아쓰기·목소리. 아래 표의 OpenAI 모델은 그 기능의 "대체(실패 때)" 모델.

- **글 모델**(아래 표의 받아쓰기·목소리·검사를 뺀 전부)은 `src/lib/server/llm.ts` 표(`TASKS`, 기능 18개 → 등급 basic·high)를 거칩니다.
  - Vercel `MODEL_ROUTES`로 기능별·등급별로 바꿉니다(예: `{"basic":"anthropic: claude-haiku-5-5","high":"anthropic: claude-sonnet-5-5"}`).
  - 값이 없으면 아래 표의 OpenAI 모델을 그대로 씁니다.
  - Claude 호출이 실패하면 그 기능의 OpenAI 모델로 한 번 더 시도합니다.
  - 사용자 결정(2026-10-21): **기본은 Haiku 5.5, 중요한 기능(high)만 고가 모델**. 2단계에 Vercel `ANTHROPIC_API_KEY`가 필요합니다.
  - **2026-10-22 전환:** 채팅·표현 카드가 Haiku 5.5(`llm.ts` `DEFAULT_ROUTES`). 되돌리기는 Vercel `MODEL_ROUTES`에 `{"chat":"openai: gpt-4o-mini","howToSay":"openai: gpt-4o-mini"}`.
- 주의: Claude가 실패했을 때 다시 시도하는 OpenAI 모델도 종료일이 지나면 같이 꺼집니다 — 대비 모델도 이 문서에서 같이 살핍니다.
- **받아쓰기·목소리·통화 턴 스트리밍**은 OpenAI만 씁니다(`llm.ts` 밖). 대체할 모델은 아래 표에 있습니다.

- **2026-10-27 확인(코드 기본값 `aiDefaults.ts`):** Claude로 안 옮긴 글 기능 셋 — 통화 튜터 `roleplayTutor`(gpt-4.1-mini, 스트리밍이 OpenAI만), 미션 쓰기·지도에 넣기·약점 미션 `curriculum`(gpt-4.1), 미션 확인 `mission`(gpt-4.1-mini). 셋 다 **2027-01-14** 종료. 미션·지도에 넣기는 같은 날 새 앱 화면에서 뺐다(2.74 이하 앱만 씀). 목소리·받아쓰기는 사용자 결정 대기 그대로.

## 0-0. 2026-10-27 전부 교체함 (사용자 "모델 전부 교체해줘", 서버만 — 앱 빌드 필요 없음)

| 무엇 | 예전 | 지금(코드 기본값 `aiDefaults.ts`) | 운영 확인 |
|---|---|---|---|
| 통화 튜터 | gpt-4.1-mini | **gpt-6-luna** | 점검 14명×3턴×4번: 오류 0(예전 4), 턴 중앙 1.1 → 1.7~2.1초, 팩 진행 4턴에 1.6 → 1.2문항(뒤따르는 질문을 더 고름) |
| 미션 쓰기·지도에 넣기·약점 미션·미션 확인 | gpt-4.1 / gpt-4.1-mini | **gpt-6-luna** | 오류 1(지도에 넣기 1/13), 미션 2~3초 → 3~4.5초. 2.74 이하 앱만 화면이 있음 |
| Claude 실패 때 대비(글 기능 전부) | gpt-4o-mini·4.1·4.1-mini | **gpt-6-luna** | 채팅 한 통 교정·답 정상 |
| 통화 돌아보기 대비 | gpt-5-mini(12-11 종료) | **gpt-5.6-terra** | 채팅으로 확인 정상 |
| 튜터 목소리 | gpt-4o-mini-tts | **gpt-realtime-2.1-mini**(realtime 엔진) → **2026-11-02 Voxtral**(id·th 빼고, 아래) | en·ja·es·th·ko 정상. 첫 소리 전 실패하면 오류(대비 없음) |
| 통화·Room 받아쓰기 | gpt-4o-mini-transcribe | **Scribe v2**, 실패하면 gpt-transcribe | ElevenLabs가 429 system_busy를 몇 분씩 냄(5번 중 5번, 2분 뒤 정상) → 429·5xx면 1분 쉬고 바로 gpt-transcribe |
| 영상 받아쓰기 | whisper-1 | **Scribe v2 일괄**(낱말 시간 → 줄 나누기 `tokensToLines`), 실패하면 gpt-transcribe(시간 없이 한 줄) | en Scribe로 줄·낱말 시간 정상, 나머지 4개 언어는 429로 gpt-transcribe 대비 정상 |

- **2026-11-02 목소리 → Mistral Voxtral(`voxtral-mini-tts-3-0`, 사용자 "인니어, 태국어 빼고 다 바꾸고")**: 12개 학습 언어(id·th는 Voxtral 미지원이라 realtime 그대로). 미리 만든 목소리 대신 **튜터의 지금 목소리를 흉내**(`ref_audio`, 참고 소리 약 8초 — `scripts/voice-refs.mjs` → `server/voiceRefs.generated.ts`): 언어마다 여자·남자가 다 생기고 앱에 녹음된 줄·캐시된 줄과 같은 사람처럼 들림(운영 24쌍: 받아쓰기 일치 미리 만든 목소리와 같음, 높이 차 대부분 ±15Hz). 흘려 받기(첫 소리 약 0.4~0.6초, float32 → s16le로 앱 형식 그대로, 처음 10% 느리게 했다가 같은 날 사용자 "그대로 돌려줘" → 기본 1, 사람마다 앱 ⋮ 말 빠르기 0.8~1.2 — /api/tts `speed`, `VOXTRAL_TTS_SPEED`는 기본값만), 첫 소리 전 실패하면 realtime. 끄기 Vercel `VOXTRAL_TTS=off`. 단가 100만 글자 $13 → 말한 1분 en $0.0131·fr $0.0141·es $0.0108·ko $0.0057·ja $0.0045·zh $0.0039(realtime $0.0264). 비용 표는 영어 값.
- 새 OpenAI 모델은 모두 **추론 모델**: temperature를 받지 않고(400), 생각 값은 gpt-6·gpt-5.5+는 `none`, 옛 gpt-5·o는 `minimal` — `server/llm.ts` `forOpenAIModel`·`fastestEffort`가 맞춘다.
- **비용:** 목소리 원가가 1.8배라 포인트 원가 약 35%↑ — 묶음 이윤 54~57% → 37~41%(하한 50 → 35%로 낮춤, 손해는 아님). 한도를 매일 다 쓰는 최악: 라이트 −973 → −1,847원, 8,900원 −3,726 → −5,644원/월(`hub/app/costs.md`). 포인트·요금 값 올릴지는 사용자 결정.
- 남은 OpenAI 기본: 실시간 통화(gpt-realtime-2.1, 비용 계산만), 화면 검사(omni-moderation). 점검 스크립트의 평가 모델(gpt-4.1-mini, 앱 밖)은 그대로.

## 0-1. 남은 GPT와 대체안 (2026-10-27 정리 — 사용자 "GPT 대체모델 제시해줘")

흩어져 있던 것(아래 표·`drafts/model-switch-2026-10-22.md`·`drafts/speech-models-2026-10-21.md`)을 한 표로. 바꾸는 곳은 모두 `src/lib/aiDefaults.ts`(통화 튜터만 코드 길 추가).

| 남은 GPT | 쓰는 곳 | 종료 | 제안 | 근거·할 일 |
|---|---|---|---|---|
| gpt-5-mini | 통화 돌아보기 **대비**(기본은 Sonnet) | **2026-12-11** | gpt-5.6-terra(OpenAI 권장) 또는 대비 없이 Haiku | 가장 급함. `OPENAI_TEXT_DEFAULTS.roleplayReview` 한 줄 |
| gpt-4.1-mini | 통화 튜터 말(스트리밍) | 2027-01-14 | **1안 gpt-6-luna**(같은 길, 모델 이름만, 더 쌈) · 2안 Haiku 스트리밍 길 새로 | 1안은 응답 첫 글자 시간·말투를 가상 사용자 통화로 비교 뒤. `turn/route.ts` 추론 모델 판별(`/^(gpt-5\|o\d)/`)에 새 이름이 맞는지 확인 |
| gpt-4.1 | 미션 쓰기·지도에 넣기·약점 미션(`curriculum`) | 2027-01-14 | 새 앱(2.75~)은 화면 없음 → **약점 미션은 새 앱 사용자에게 안 씀**, 옛 앱용은 gpt-6-luna 또는 01-14에 끔 | 약점 미션은 채팅·통화마다 서버가 지도 있는 사람 모두에게 써서 지금도 돈이 나감(보이지 않는 할 일) |
| gpt-4.1-mini | 미션 확인(`mission`) | 2027-01-14 | 옛 앱만 → gpt-6-luna 또는 01-14에 끔 | Haiku 시도는 점검에서 실패가 많았음(10-22) |
| gpt-4o-mini·4.1·4.1-mini | 나머지 글 기능의 **대비**(Claude 실패 때) | 2027-01-14 | gpt-6-luna 하나로 | `OPENAI_TEXT_DEFAULTS` 값만. 대비라 품질 시험은 짧게 |
| gpt-4o-mini-transcribe | 통화·Room 한 마디 받아쓰기 | 2027-02-26 | **Scribe v2**(ElevenLabs) | 학습자 영어 낱말 오류 25% → 17%, 분당 $0.0036. 실패 때 gpt-transcribe |
| whisper-1 | 영상 받아쓰기(자막 없을 때) | 2027-02-26 | Scribe v2 일괄 | 낱말 시간 필요 — 코드 작업 |
| gpt-realtime-2.1 | 비용 계산에만 | 공지 없음 | — | — |

후보 가격(100만 토큰): gpt-6-luna $0.10/$0.50(지금 gpt-4o-mini $0.15/$0.60), gpt-5.6-terra는 OpenAI 권장 대체(가격은 다음 "AI 모델 살피기"에서 확인).

## 1. OpenAI 모델 (글 기능은 Claude가 실패했을 때의 대비·`MODEL_ROUTES` 없을 때, 받아쓰기·목소리는 기본 — 키 `OPENAI_API_KEY`)

| 쓰는 곳 | 환경변수 | 기본 모델(`aiDefaults.ts`) | OpenAI 종료일 | 메모 |
|---|---|---|---|---|
| 글 기능 전부의 대비(Claude 실패 때)·통화 튜터(스트리밍)·미션 쓰기·미션 확인 | `OPENAI_*_MODEL` | gpt-6-luna | 공지 없음 | `OPENAI_TEXT_DEFAULTS` |
| 통화 돌아보기 대비(기본은 Sonnet 5.5) | `OPENAI_REVIEW_MODEL` | gpt-5.6-terra | 공지 없음 | |
| 통화·방 받아쓰기 · 방 두 번째 의견 · 영상 받아쓰기 | `OPENAI_TURN_TRANSCRIBE_MODEL`·`OPENAI_TRANSCRIBE_MODEL` | scribe_v2(ElevenLabs) | — | 실패하면 gpt-transcribe(공지 없음) |
| 튜터 목소리 | — | voxtral-mini-tts-3-0(Mistral, id·th 제외) | — | 실패·id·th는 아래 realtime |
| 튜터 목소리 대비·id·th 목소리 | `OPENAI_REALTIME_TTS_MODEL` | gpt-realtime-2.1-mini | 공지 없음 | 그 뒤 대비 없음 |
| 사진·랜덤 화면 검사 | — | omni-moderation-latest(무료) | 공지 없음 | |
| (비용 계산에만) 실시간 통화 | `OPENAI_REALTIME_MODEL` | gpt-realtime-2.1 | 공지 없음 | 2026-12-01 옛 gpt-realtime-2만 2027-06-01 종료(안 씀) |

- 지금 쓰는 모델은 **모두 종료 공지가 없습니다**(2026-12-28 확인). Claude Haiku 5.5는 2027-10-07, Sonnet 5.5는 2027-09-28 전엔 끝나지 않습니다.
- **폰의 기기 목소리**: `@capacitor-community/text-to-speech`가 폰에 들어 있는 목소리로 읽습니다(모델 비용 없음).
- **점검용(앱 밖)**: 가상 사용자 평가에 gpt-4.1-mini와 Claude(이 작업 공간의 에이전트)를 씁니다.

### 지금 알려진 대체 후보 (2026-10-21 조사)

| 후보 | 가격(입력/출력, 100만 토큰당) | 메모 |
|---|---|---|
| gpt-4o-mini (지금) | $0.15 / $0.60 | 비교 기준 |
| **gpt-6-luna** (2026-09-22 출시) | $0.10 / $0.50 | OpenAI 공식 대체이고 지금보다 쌉니다. 교정 품질은 아직 시험하지 않았습니다. |
| gpt-5.6-luna | $0.20 / $1.20 | gpt-4.1-nano의 대체 |
| **gpt-6.1-terra** (2026-10-26 출시) | $1 / $5 (공식, 2026-12-20) | Sonnet 5.5($2/$10) 자리 후보 — 2026-11-01 "권함" → 11-02 "지켜봄"(대본 원가가 줄어 +265원, `hub/app/model-swap.md`). gpt-5.6-terra($2/$12)보다도 쌈 |
| Gemini 3.8 Flash (2026-09-02) | $0.75 / $3.75 → 2027-01-01부터 $1.50 / $7.50 | 운영 길 없음(키 없음) — 시험 불가 |
| Claude Haiku 5.5 | 한 턴 약 0.49원(지금 0.67원) | 10-21 시험에서 교정 큰 문제 영어 1·한국어 2(지금은 2·6). **10-22 실제 API·196명 14개 언어: 큰 문제 9/630(1.4%) vs 지금 52/630(8.3%)**, 대신 섞은 낱말 안 바꿈·응답 2.8배 느림(`hub/work/drafts/haiku-live-2026-10-22.md`). |
| Gemini 2.5 Flash-Lite / 3.1 Flash-Lite | $0.10/$0.40 · $0.25/$1.50 | 품질은 시험하지 않았습니다(키 없음). 3.6·3.7 Flash는 2027-01-01부터 가격이 두 배가 됩니다. 2026-10-08 3.7·3.5 Flash 종료 → 3.8 Flash로 자동 연결(가격 확인 못 함). |
| gpt-live-transcribe | 분당 $0.017 | 받아쓰기 대체 후보. 지금(whisper 분당 약 $0.006, mini-transcribe 약 $0.003)보다 비쌀 수 있어 비용 표와 같이 봐야 합니다. |
| Voxtral Mini Transcribe 3 (Mistral, 2026-10-20) | 분당 $0.0035(일괄)·$0.004(Small)·$0.008(실시간) | 받아쓰기 후보. 50개 언어 — 14개 중 th는 일괄만, 실시간은 zh·th·vi 빠짐. 학습자 발음 품질은 시험 안 함. TTS(Mini TTS 3)는 100만 글자 $13, id·th 목록에 없음. |
| Claude Sonnet 5.6 (2026-12) | $2 / $10 (제3자 기준) | Sonnet 5.5와 같은 값 — 손익 0원, 같은 값에 나은지는 시험해야 앎(지켜봄) |
| Meta Muse Ember 1.1 (2026-12-08) | $0.07 / $0.35 (제3자 기준) | Haiku 5.5보다 30% 쌈, +287원 — 14개 언어 교정 품질 자료 없음, 운영 길·키 없음 |
| Microsoft MAI-Transcribe 2.5 (2026-12-03) | 분당 약 $0.0017(시간당 $0.10) — 2026-12-31까지 할인 값(제3자 기준), 그 뒤 값 공개 안 됨(12-28 확인, Azure의 MAI-Transcribe 2는 시간당 $0.54) | 받아쓰기 후보. 65개 언어·낱말 시간 있음. 운영 길 없음, 학습자 발음 시험 안 함 |
| Speechmatics Melia (2026-06-17, 미리보기) | 분당 약 $0.0022(시간당 $0.129부터) | 55개 언어·섞어 말하기, 일괄만(실시간 예정). 시험 안 함. |
| gpt-realtime-2.1-mini | 글 $0.60 / $2.40, 오디오 $10 / $20 (1M 토큰) | 목소리 대체. `/v1/audio/speech`로는 안 되고 Realtime으로 — `server/realtimeSpeech.ts`로 만들고 비교함(6초 약 3.7원, 지금 1.8배, `hub/work/drafts/speech-models-2026-10-21.md`). |

## 2. 바깥 서비스·도구

| 무엇 | 하는 일 | 키·설정 | 어디서 |
|---|---|---|---|
| Anthropic (Claude) | 채팅·표현 카드·방 교정 Haiku 5.5, 교정 확인 Sonnet 5.5(코드 기본값 `DEFAULT_ROUTES`, 2026-10-22), 나머지는 `MODEL_ROUTES`로 | `ANTHROPIC_API_KEY` (2026-10-21 넣음, 10-22 운영 호출 확인) | `lib/server/llm.ts` |
| ElevenLabs Scribe v2 | 받아쓰기 시험 후보(점검 사용자만) | `ELEVENLABS_API_KEY` (10-22 운영 호출 확인) | `lib/server/sttProviders.ts` |
| AssemblyAI | 받아쓰기 시험 후보(점검 사용자만) | `ASSEMBLYAI_API_KEY` (10-22 운영 호출 확인) | `lib/server/sttProviders.ts` |
| Vercel | 서버·웹 배포, 예약 작업(계정 정리·사진 정리·읽기 뉴스) | 프로젝트 설정 | `vercel.json` |
| Vercel Blob | 사진(대화·게시판) 저장 | `BLOB_READ_WRITE_TOKEN` | `@vercel/blob` |
| Upstash Redis (Vercel KV) | 모든 서버 데이터(계정·기록·방·메시지·한도) | `KV_REST_API_*` / `UPSTASH_REDIS_REST_*` | `lib/server/kv.ts`. 2026-10-21에 사용량 따라 내는 요금으로 바꿈 |
| RevenueCat | 구독·포인트 결제(Play·App Store) | `NEXT_PUBLIC_REVENUECAT_*`, `REVENUECAT_SECRET_KEY` | `@revenuecat/purchases-capacitor` |
| Google AdMob | 앱 광고(배너·전면·네이티브·앱 오프닝) | ad unit 값 | `@capacitor-community/admob`, `hub/app/ADS.md` |
| Google AdSense | 웹 광고(꺼짐, 값 넣으면 켜짐) | `NEXT_PUBLIC_ADSENSE_*` | `WebAdSlot` |
| Google 로그인 | 계정 | `GOOGLE_WEB_CLIENT_ID` | `@capgo/capacitor-social-login` |
| Resend | 로그인 이메일 코드 | `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | `lib/server/emailSender.ts` |
| Cloudflare TURN | 1:1·방 통화 중계 | `CLOUDFLARE_TURN_KEY_ID`·`_API_TOKEN` | `lib/server/turn.ts` |
| YouTube Data API | 영상 찾기·채널 | `YOUTUBE_API_KEY` | `content-discovery` |
| Brave Search / Google 맞춤 검색 | 영상 찾기 검색(둘 중 하나) | `BRAVE_SEARCH_API_KEY`, `GOOGLE_CSE_*` | `CONTENT_DISCOVERY_PROVIDER` |
| PortOne 본인인증 | Spin 성인인증(꺼짐, 계약 전) | `NEXT_PUBLIC_PORTONE_*` | `random` |
| ffmpeg | 영상 장면 자르기 | `FFMPEG_PATH` | `videoSubtitle` |
| Capacitor | 안드로이드·iOS 앱 틀, 앱 업데이트 확인 | — | `@capacitor/*`, `@capawesome/capacitor-app-update` |
| GitHub Actions + fastlane | Play·TestFlight 올리기, 점검(CI) | GitHub 비밀값(사람이 관리) | `.github/workflows/` |
| Next.js | 웹·API 틀 | — | `next` |

## 3. 새 소식 (예약 작업이 위에 더함)

- 2026-12-28 · 우리 모델 종료·가격 바뀐 것 없음, 새 후보 1(지켜봄, 시험 없음): **Claude Sonnet 5.6**(12월, $2/$10 — Sonnet 5.5와 같은 값이라 손익 0원, Anthropic 길이 있어 시험은 가능). MAI-Transcribe 2.5는 할인(12-31) 뒤 값이 아직 없음 — Azure 값표의 MAI-Transcribe 2는 시간당 $0.54(Scribe의 2.7배)라 할인이 끝나면 더 비쌀 수도. OpenAI 종료 목록 마지막 공지 12-01 그대로, Claude 마지막 공지 11-23(Opus 4.5, 안 씀), Haiku 5.5·Sonnet 5.5 Active. gpt-6.1-terra $1/$5·gpt-6-luna $0.10/$0.50 공식 그대로. 후보 아님: AssemblyAI STT-3.7 시간당 $0.21(32개 언어, Scribe보다 비쌈), Hydra 1 Flash $0.15/$0.50·Relic-Y2K $0.10/$0.30(운영 길 없음) — [OpenAI 종료](https://developers.openai.com/api/docs/deprecations) · [OpenAI 가격](https://developers.openai.com/api/docs/pricing) · [Claude 종료](https://platform.claude.com/docs/en/about-claude/model-deprecations) · [Sonnet 5.6 가격(제3자)](https://getdeploying.com/llms/claude-sonnet-5-6) · [MAI-Transcribe 2.5 값(제3자)](https://www.eesel.ai/blog/mai-transcribe-2-5-pricing) · [12월 모델 목록(제3자)](https://news.aibase.com/flash/413416455274983572)

- 2026-12-21 · 우리 모델 종료·가격 인상 없음, 새 후보 2(둘 다 지켜봄, 시험 없음): **Meta Muse Ember 1.1**(12-08, $0.07/$0.35 — Haiku 자리, 많아야 +287원, 운영 길 없음) · **Microsoft MAI-Transcribe 2.5**(12-03, 시간당 $0.10 — 12-31까지 할인 값이라 계산 전, 1월 값 확인할 것). 바로잡음: ElevenLabs가 11-17부터 Scribe v2도 시간당 $0.20(분당 $0.00333)로 내려 v3와 같은 값 — v3 후보의 +56원은 코드 단가($0.0036)가 옛 값이라 생긴 차이, 실제 0원. gpt-6.1-terra $1/$5·gpt-6-luna $0.10/$0.50는 이번에 공식 페이지로 확인. OpenAI 종료 목록 마지막 공지 12-01, Claude 11-23(둘 다 안 쓰는 모델). 후보 아님: Mistral 5 Nano $0.105/$0.30·Flash $0.21/$0.60(12-17 미리보기, 길 없음), Gemini Transcribe 1 분당 약 $0.0032(12-10, Scribe와 거의 같은 값), Gemini Helium $1.50/$7.50, GPT-Live-1.2 — [OpenAI 종료](https://developers.openai.com/api/docs/deprecations) · [OpenAI 가격](https://developers.openai.com/api/docs/pricing) · [Claude 종료](https://platform.claude.com/docs/en/about-claude/model-deprecations) · [Claude 가격](https://platform.claude.com/docs/en/about-claude/pricing) · [ElevenLabs 11-17](https://elevenlabs.io/docs/changelog/2026/11/17) · [ElevenLabs 가격](https://elevenlabs.io/pricing/api) · [Muse Ember 1.1(제3자)](https://vercel.com/ai-gateway/models/meta/muse-ember-1.1) · [MAI-Transcribe 2.5](https://microsoft.ai/news/mai-transcribe-2-5/) · [12월 가격 변화(제3자)](https://aitokencost.dev/ai-api-price-changes/)

- 2026-12-14 · 종료일·가격 바뀐 것 없음, 후보 3개 모두 지켜봄(시험 없음): 우리 모델 종료 공지 새로 없음 — OpenAI 11-18 이후 공지는 gpt-realtime-2·gpt-live-1(12-01, 2027-06-01 종료, 둘 다 안 씀), Claude는 11-23 Opus 4.5(2027-01-22, 안 씀), Haiku 5.5·Sonnet 5.5 Active. gpt-6.1-terra $1/$5·gpt-6-luna·Haiku 5.5 $0.10/$0.50 그대로(제3자). gpt-6.1-terra 후보에서 코드에 없는 지도 그리기 기능 이름을 빼고 다시 계산 +265원(500원 아래). 새 모델 GPT-6.2 Sol $2/$10·GPT-6.3 Astra $8/$40(12-11)·Mistral Small 4 $0.15/$0.60은 지금보다 비싸 후보 아님. 1절 표를 코드 기본값에 맞춰 다시 씀 — [OpenAI 종료](https://developers.openai.com/api/docs/deprecations) · [Claude 종료](https://platform.claude.com/docs/en/about-claude/model-deprecations) · [12월 가격 지수(제3자)](https://kingy.ai/ai-price-index/2026-12/) · [GPT-6.1 Terra 가격(제3자)](https://www.getmaxim.ai/bifrost/llm-cost-calculator/model/gpt-6.1-terra)

- 2026-11-23 · 종료일·가격 바뀐 것 없음, 후보 단계 그대로(지켜봄 3, 시험 없음): 후보 기능 묶음을 코드에 맞춤 — Sonnet 기능에서 scriptChoices 빼고 spotJudge 넣음, Haiku 기능에서 roleplayBranch 빼고 spotMake·roleplayHint 넣음(11-16 뒤 코드 변경). 다시 계산: gpt-6.1-terra +265원·Scribe v3 +56원(500원 기준 아래), gpt-6-luna 0원. 우리 모델 종료 공지 새로 없음 — Haiku 5.5(2027-10-07 전엔 안 끝남)·Sonnet 5.5(2027-09-28 전엔 안 끝남) Active, gpt-6-luna·gpt-5.6-terra·gpt-realtime-2.1(-mini)은 대체로 지정된 쪽. 2027-01-20 옛 realtime·gpt-realtime-mini·gpt-4o-mini-transcribe 스냅숏 종료(안 씀). 새 모델: GPT-6.2 Sol $2/$10(11-17, Sonnet과 같은 값 — 이득 없음), Claude Fable·Mythos 5.2 $8/$40(비쌈), Qwen4-Max·Hy4 flash 등은 운영 길 없음. OpenAI 종료 페이지는 이번에 직접 못 열어 제3자 정리로 확인 — [Claude 종료](https://platform.claude.com/docs/en/about-claude/model-deprecations) · [OpenAI 종료 정리(제3자, 11-16)](https://brco.dev/insights/updates/openai-api-deprecations-2026/) · [11월 새 모델(제3자, 11-22)](https://capitalandcompute.net/blog/new-ai-models-november-2026/)

- 2026-11-16 · **gpt-4o-mini-tts 지움**(사용자 "지금 쓰고 있지 않으면 지워줘" → 마지막 대비로만 쓰던 것을 지우기로): /api/tts는 Voxtral → Realtime(gpt-realtime-2.1-mini), Realtime이 첫 소리 전에 실패하면 오류. 장면 대사 녹음(`build-roleplay-audio.mjs`)·목소리 참고 소리(`voice-refs.mjs`)도 Realtime으로. Vercel `TTS_ENGINE`·`OPENAI_TTS_MODEL`은 이제 안 읽음.
- 2026-11-16 · 종료일·가격 바뀐 것 없음, 새 후보 1(지켜봄): **ElevenLabs Scribe v3**(11-10 출시, `scribe_v3`) — Scribe v2와 같은 시간당 $0.20(공식)에 낱말 오류 27% 적다고 발표, 받아쓰기 세 곳(통화·Room·영상) 모델 이름만 바꾸면 됨, 손익 +56원 안팎(500원 아래) — 학습자 발음은 사람이 샘플을 들어 볼 것. 그 밖: OpenAI 새 공지 11-10 gpt-image-2(안 씀), Haiku 5.5·Sonnet 5.5 Active(2027-10·09 전엔 안 끝남), gpt-6.1-terra $1/$5 그대로 +265원 지켜봄, Gemini 4 Hydrogen($1.50/$7.50)·Meta Muse Ember($0.10/$0.50)는 키 없고 이득 없어 후보 아님. 남은 종료: realtime 목소리 대비 gpt-4o-mini-tts 2027-01-06(51일, 대비만 — 이미 알려짐) — [OpenAI 종료](https://developers.openai.com/api/docs/deprecations) · [Claude 종료](https://platform.claude.com/en/docs/about-claude/model-deprecations) · [ElevenLabs 가격](https://elevenlabs.io/pricing/api) · [Scribe v3 출시(제3자)](https://letsdatascience.com/news/elevenlabs-launches-scribe-v3-and-v3-live-speech-to-text-mod-82ce234a) · [11월 가격 정리(제3자)](https://compareai.today/blog/ai-api-pricing-november-2026)

- 2026-11-09 · 종료일·가격 바뀐 것 없음, 후보 단계 그대로(지켜봄 2): 우리가 쓰는 모델의 종료 공지 새로 없음(OpenAI 새 공지는 11-05 gpt-5.5-cyber-preview 2027-02-01 하나 — 안 씀, Haiku 5.5·Sonnet 5.5 Active·2027-10·09 전엔 안 끝남). 후보 기능 묶음을 코드에 맞춤 — Sonnet 기능에 fixedLesson·wordSenses, Haiku 기능에 callReplay·roleplayBranch(11-02 뒤 새로 생김). 다시 계산: Sonnet 8개 기능 → gpt-6.1-terra 많이 쓰는 사람 한 달 +265원(그대로, 500원 기준 아래), 가입자 1,000명당 +123,000원 안팎. gpt-6.1-terra $1/$5 다시 확인(제3자). 새 모델 Gemini 4 Carbon(10-28, $2/$10 → $4/$20)은 키 없고 Sonnet보다 비싸 후보 아님. 남은 종료: realtime 목소리 대비 gpt-4o-mini-tts 2027-01-06(58일, 대비만 — 그 뒤 대비 없음, 이미 알려짐) — [OpenAI 종료](https://developers.openai.com/docs/deprecations) · [Claude 종료](https://platform.claude.com/en/docs/about-claude/model-deprecations) · [GPT-6.1 Terra 가격(제3자)](https://getdeploying.com/llms/gpt-6.1-terra)

- 2026-11-02 · 종료일·가격 바뀐 것 없음, **gpt-6.1-terra 권함 → 지켜봄**: 대본 줄이 채팅 입력이 되며(11-01) Sonnet 다시 보기 원가가 줄어, Sonnet 6개 기능 → gpt-6.1-terra가 많이 쓰는 사람 한 달 +529 → +265원(500원 기준 아래), 가입자 1,000명당 월 +123,007원. 품질 시험 결과(11-01)는 그대로. 새로 쓰기 시작한 목소리 Voxtral Mini TTS 3(11-02)은 종료·가격 공지 없음. 그 밖: OpenAI 10월 공지(10-01 gpt-5.1·5.4-nano 2027-04-01, 10-14 gpt-4o/4.1 2027-01-14) 안 바뀜, Claude 마지막 공지 09-30(Sonnet 4.5 11-30, 안 씀), AssemblyAI Universal-3.6 Pro 실시간 분당 약 $0.0075(Scribe v2 $0.0036보다 비쌈), GPT-6.1 Luna 가격 미공개 — [Claude 종료](https://platform.claude.com/docs/en/about-claude/model-deprecations) · [OpenAI 종료 정리(제3자, 10-26)](https://www.layer3labs.io/guides/openai-deprecated-models) · [GPT-6.1 등급(제3자, 10-28)](https://www.truefoundry.com/blog/gpt-6-1-sol-terra-luna) · [AssemblyAI 3.6](https://www.usagepricing.com/blueprint/activity/assemblyai-2026-10-25-universal-3-6-pro-realtime)

- 2026-11-01 · 권함 1: Sonnet 5.5 기능(교정 확인·대본 다시 보기·고르기 오답·통화 돌아보기·지도 그리기) → **gpt-6.1-terra**(10-26 출시, $1/$5 — Sonnet의 절반, 제3자 기준), 많이 쓰는 사람 요금마다 한 달 +529원. 운영 시험 28명(채팅 교정 대리 지표): 큰 문제 4.5% vs 지금 12.4%, 응답 2.6 vs 2.3초 — Sonnet이 맡은 기능 자체(대본 판단 등)는 시험 안 함. 종료일 바뀐 것 없음(OpenAI 마지막 공지 10-14, Haiku 5.5·Sonnet 5.5 Active — 2027-10·09 전엔 안 끝남). 그 밖: Claude Sonnet 4.5 11-30 종료(안 씀), Gemini 3.8 Flash $0.75/$3.75 → 2027-01-01부터 $1.50/$7.50, ElevenLabs TTS 20% 인하·Eleven v4(Flash $0.04/1천 글자 — 분당 환산 지금 목소리보다 비쌈). 시험 스크립트가 2.76+ 무료(채팅 없음)에 막혀 앱 버전 2.75로 돌림(inbox dev) — [OpenAI 종료](https://developers.openai.com/api/docs/deprecations) · [Claude 종료](https://platform.claude.com/docs/en/about-claude/model-deprecations) · [GPT-6.1 Terra](https://aiweekly.co/alerts/openai-ships-gpt-61-terra-at-15-per-million-half-of-sol) · [Gemini 3.8 Flash](https://tech-insider.org/gemini-3-8-flash-launch-pricing-2026/) · [ElevenLabs v4](https://www.usagepricing.com/blueprint/activity/elevenlabs-2026-10-05-v4-launch-tts-price-cut)

- 2026-10-26 · 종료일 바뀐 것 없음(OpenAI 종료 목록 10-14 공지가 마지막). 통화 돌아보기 대비 gpt-5-mini가 12-11까지 46일 — 기본은 Sonnet이지만 실패 때 꺼진 모델로 감, `OPENAI_TEXT_DEFAULTS.roleplayReview`(또는 Vercel `OPENAI_REVIEW_MODEL`)를 gpt-6-luna 등으로. 새 후보: Mistral Voxtral 3 받아쓰기 분당 $0.0035(10-20), Gemini 3.8 Flash(3.7·3.5 Flash 종료, 가격 확인 못 함), OpenAI 12시간 프롬프트 캐시(쓰기 2.5배). Claude 가격 변화 없음(Haiku 5.5 $0.10/$0.50, 제3자 기준 — 공식 페이지 열기 실패) — [OpenAI 종료](https://developers.openai.com/api/docs/deprecations) · [OpenAI 변경](https://developers.openai.com/api/docs/changelog) · [Voxtral 3](https://mistral.ai/news/voxtral-3/) · [Gemini 변경](https://ai.google.dev/gemini-api/docs/changelog)

- 2026-10-22 · Anthropic·ElevenLabs·AssemblyAI 키 운영에서 실제 호출 확인(점검 사용자로만). 실제 사용자는 아직 예전 모델 그대로.

- 2026-10-21 · 처음 정리. 위 표의 종료일과 대체 모델은 OpenAI 공식 종료 목록에서 확인했습니다. 남은 일: ① Vercel에 `ANTHROPIC_API_KEY`를 넣고 Haiku로 전환(같은 날 다른 채팅이 `llm.ts` 1단계 완료). 통화 돌아보기는 12-11 전에. ② 목소리(01-06)·받아쓰기(02-26) 대체 모델의 비용과 방식 확인. 이 둘은 Claude에 대체가 없습니다. ③ 비교용: OpenAI 쪽 대체는 gpt-6-luna로, 지금보다 쌉니다.
