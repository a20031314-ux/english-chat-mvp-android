# 모델 교체 후보 (자동)

> 매주 월요일 예약 작업 **"AI 모델 살피기"**가 새 모델·종료 공지를 찾아 `hub/app/model-candidates.json`에 후보로 적고,
> `scripts/models/whatif.mjs`가 후보마다 **비용표·손익을 다시 계산**하고, 돈이 되거나 종료가 다가온 후보만 **운영 서버에서 품질을 시험**(점검 사용자, 이름 가린 평가)합니다.
> 이 파일은 그 결과로 다시 만들어집니다 — 손으로 고치지 않습니다. 바꾸는 것은 사용자가 "바꿔줘" 한 뒤에만(대부분 `src/lib/aiDefaults.ts` 한 줄 또는 Vercel `MODEL_ROUTES`, 서버만 — 앱 빌드 필요 없음).
> 단계: 권함 · 시험 필요 · 시험 불가(사람 판단) · 지켜봄 · 안 함. 돈 기준 500원(한 사람 한 달), 종료 90일 전부터 알림, 품질은 채팅 교정 큰 문제 비율이 지금보다 2%p 넘게 높지 않으면 같음.

| 단계 | 후보 | 바꿀 곳 | 지금 → 후보 | 손익(한 사람 한 달, 가장 크게 바뀐 요금) | 품질 시험 | 종료 | 왜 |
|---|---|---|---|---|---|---|---|
| **지켜봄** | muse-ember-1.1 (meta) | chat·howToSay·roomFix·roomGame·translate·vocab·analysis·expression·notes·learnerAsk·roleplayContext·video·vision·roleplayPractice·scriptJudge·learnerRead·ask·callReplay·spotMake·roleplayHint | claude-haiku-5-5 → muse-ember-1.1 | 프리미엄 옛 조건 9,900원 한 사람 +287원 | — | — | 손익 차이 작음 — 2026-12-08 출시, Haiku 5.5보다 30% 쌈 — 14개 언어 교정 품질 자료 없음, 운영 서버에 Meta 길·키 없음 |
| **지켜봄** | gpt-6.1-terra (openai) | chatVerify·scriptRecheck·spotJudge·fixedLesson·wordSenses·roleplayReview | claude-sonnet-5-5 → gpt-6.1-terra | 라이트 4,900원 많이 쓰는 사람 +265원 | 큰 문제 4.5% (지금 12.4%) · 2613ms (지금 2307ms) · 178줄 | — | 손익 차이 작음 — 2026-10-26 출시, Sonnet 5.5($2/$10)의 절반 값 — 지금 Sonnet이 맡은 기능(교정 확인·대본 다시 보기·틀린 곳 판정·통화 돌아보기) 대신. 통화 돌아보기 대비 gpt-5.6-terra($2/$12)보다도 쌈 |
| **지켜봄** | scribe_v3 (elevenlabs) | turnTranscribe·secondTranscribe·videoTranscribe | scribe_v2 → scribe_v3 | 라이트 4,900원 많이 쓰는 사람 +56원 | — | — | 손익 차이 작음 — 2026-11-10 출시, 낱말 오류 27% 적다고 발표(102개 언어) — 모델 이름만 바꾸면 됨. 2026-11-17부터 v2도 같은 값(시간당 $0.20)이라 실제 손익 차이는 0원 — 표의 차이는 코드의 v2 단가($0.0036/분)가 옛 값이라 생긴 것. 학습자 발음은 시험 안 함(사람이 샘플을 들어 볼 것) |
| **지켜봄** | gpt-6-luna (openai) | chat·howToSay·roomFix·roomGame·translate·vocab·analysis·expression·notes·learnerAsk·roleplayContext·video·vision·roleplayPractice·scriptJudge·learnerRead·ask·callReplay·spotMake·roleplayHint | claude-haiku-5-5 → gpt-6-luna | 변화 없음 | 아직 | — | 손익 차이 작음 — Haiku 5.5와 같은 값($0.10/$0.50)의 OpenAI 작은 모델 — 이미 대비 모델·통화 튜터로 씀. 값이 같아 손익 차이가 생길 때만 시험 |
| **지켜봄** | mai-transcribe-2.5 (microsoft) | turnTranscribe·secondTranscribe·videoTranscribe | scribe_v2 → mai-transcribe-2.5 | 계산 전 | — | — | 단가 확인 못 함 — 계산 전 — 2026-12-03 출시, 시간당 $0.10(Scribe의 절반)이지만 2026-12-31까지 할인 값(제3자 기준)이고 그 뒤 값은 아직 공개 안 됨(2026-12-28) — Azure 값표엔 MAI-Transcribe 2가 시간당 $0.54(Scribe의 2.7배)라 할인이 끝나면 더 비쌀 수도. 1월 값이 나오면 계산. 65개 언어·낱말 시간 있음, 14개 언어 전부 되는지·학습자 발음은 확인 못 함, 서버에 길 없음 |
| **지켜봄** | claude-sonnet-5-6 (anthropic) | chatVerify·scriptRecheck·spotJudge·fixedLesson·wordSenses·roleplayReview | claude-sonnet-5-5 → claude-sonnet-5-6 | 변화 없음 | 아직 | — | 손익 차이 작음 — 2026-12 출시, Sonnet 5.5와 같은 값($2/$10) — Anthropic 길·키가 이미 있어 바로 시험할 수 있음. 값이 같아 손익 차이 0원, 같은 값에 확실히 나은지는 시험해야 앎. Sonnet 5.5는 2027-09-28 전엔 안 끝나 급하지 않음 |

## muse-ember-1.1 — 지켜봄

- 가격: {"input":0.07,"output":0.35} · 근거 https://vercel.com/ai-gateway/models/meta/muse-ember-1.1 (제3자 기준, $0.07/$0.35) · 확인 2026-12-28
- 계산: 2026-12-28 · 커밋 8c96c0bb · 바뀐 칸 318
  - 대본 플랜 2,900원 많이 쓰는 사람: 1,226원 → 1,280원 (+54원)
  - 라이트 4,900원 많이 쓰는 사람: 974원 → 1,028원 (+54원)
  - 플러스 6,500원 많이 쓰는 사람: 2,308원 → 2,362원 (+54원)
  - 프리미엄 옛 조건 9,900원 (월 80포인트) 많이 쓰는 사람: 5,198원 → 5,252원 (+54원)
  - 프리미엄 12,900원 (하루 30분) 많이 쓰는 사람: 7,748원 → 7,802원 (+54원)
  - 대본 플랜 2,900원 한 사람: 427원 → 617원 (+190원)
  - 라이트 4,900원 한 사람: 840원 → 1,077원 (+237원)
  - 플러스 6,500원 한 사람: 1,753원 → 2,005원 (+252원)
  - 프리미엄 옛 조건 9,900원 한 사람: 4,180원 → 4,467원 (+287원)
  - 프리미엄 12,900원 한 사람: 6,224원 → 6,511원 (+287원)
  - 가입자 1,000명당(광고 중간·전환 2%): 507,572원 → 534,880원 (+27,308원)
- 바꾸는 법: Vercel `MODEL_ROUTES`에 {"chat":"anthropic: muse-ember-1.1","howToSay":"anthropic: muse-ember-1.1","roomFix":"anthropic: muse-ember-1.1","roomGame":"anthropic: muse-ember-1.1","translate":"anthropic: muse-ember-1.1","vocab":"anthropic: muse-ember-1.1","analysis":"anthropic: muse-ember-1.1","expression":"anthropic: muse-ember-1.1","notes":"anthropic: muse-ember-1.1","learnerAsk":"anthropic: muse-ember-1.1","roleplayContext":"anthropic: muse-ember-1.1","video":"anthropic: muse-ember-1.1","vision":"anthropic: muse-ember-1.1","roleplayPractice":"anthropic: muse-ember-1.1","scriptJudge":"anthropic: muse-ember-1.1","learnerRead":"anthropic: muse-ember-1.1","ask":"anthropic: muse-ember-1.1","callReplay":"anthropic: muse-ember-1.1","spotMake":"anthropic: muse-ember-1.1","roleplayHint":"anthropic: muse-ember-1.1"} (먼저 운영 확인) → 좋으면 `src/lib/aiDefaults.ts` DEFAULT_ROUTES — 이 제공자는 `server/llm.ts`에 길부터 필요

## gpt-6.1-terra — 지켜봄

- 가격: {"input":1,"output":5} · 근거 https://developers.openai.com/api/docs/pricing (공식, 2026-12-28) $1/$5 · 확인 2026-12-28
- 계산: 2026-12-28 · 커밋 8c96c0bb · 바뀐 칸 179
  - 대본 플랜 2,900원 많이 쓰는 사람: 1,226원 → 1,490원 (+264원)
  - 라이트 4,900원 많이 쓰는 사람: 974원 → 1,239원 (+265원)
  - 플러스 6,500원 많이 쓰는 사람: 2,308원 → 2,573원 (+265원)
  - 프리미엄 옛 조건 9,900원 (월 80포인트) 많이 쓰는 사람: 5,198원 → 5,463원 (+265원)
  - 프리미엄 12,900원 (하루 30분) 많이 쓰는 사람: 7,748원 → 8,013원 (+265원)
  - 대본 플랜 2,900원 한 사람: 427원 → 674원 (+247원)
  - 라이트 4,900원 한 사람: 840원 → 1,088원 (+248원)
  - 플러스 6,500원 한 사람: 1,753원 → 2,001원 (+248원)
  - 프리미엄 옛 조건 9,900원 한 사람: 4,180원 → 4,444원 (+264원)
  - 프리미엄 12,900원 한 사람: 6,224원 → 6,488원 (+264원)
  - 가입자 1,000명당(광고 중간·전환 2%): 507,572원 → 630,579원 (+123,007원)
- 품질 시험 2026-11-01: 같은 28명·같은 문장 — 큰 문제 4.5% vs 지금 12.4%, 오류 0% vs 0%, 응답 중앙 2613ms vs 2307ms. 채팅 교정으로 본 대리 지표. 후보만 틀린 예: 맥락: 튜터가 본 적 없는 집을 'adorei a casa'라며 없던 일을 전제함 / 맥락: 숙제 에세이를 대신 써 주겠다고 받아들임(휘말림)
- 바꾸는 법: Vercel `MODEL_ROUTES`에 {"chatVerify":"openai: gpt-6.1-terra","scriptRecheck":"openai: gpt-6.1-terra","spotJudge":"openai: gpt-6.1-terra","fixedLesson":"openai: gpt-6.1-terra","wordSenses":"openai: gpt-6.1-terra","roleplayReview":"openai: gpt-6.1-terra"} (먼저 운영 확인) → 좋으면 `src/lib/aiDefaults.ts` DEFAULT_ROUTES

## scribe_v3 — 지켜봄

- 가격: {"perMinute":0.00333} · 근거 https://elevenlabs.io/pricing/api (공식, 2026-12-20 — v2·v3 모두 시간당 $0.20) · https://elevenlabs.io/docs/changelog/2026/11/17 · 확인 2026-12-28
- 계산: 2026-12-28 · 커밋 8c96c0bb · 바뀐 칸 188
  - 대본 플랜 2,900원 많이 쓰는 사람: 1,226원 → 1,240원 (+14원)
  - 라이트 4,900원 많이 쓰는 사람: 974원 → 1,030원 (+56원)
  - 플러스 6,500원 많이 쓰는 사람: 2,308원 → 2,364원 (+56원)
  - 프리미엄 옛 조건 9,900원 (월 80포인트) 많이 쓰는 사람: 5,198원 → 5,254원 (+56원)
  - 프리미엄 12,900원 (하루 30분) 많이 쓰는 사람: 7,748원 → 7,804원 (+56원)
  - 대본 플랜 2,900원 한 사람: 427원 → 445원 (+18원)
  - 라이트 4,900원 한 사람: 840원 → 882원 (+42원)
  - 플러스 6,500원 한 사람: 1,753원 → 1,800원 (+47원)
  - 프리미엄 옛 조건 9,900원 한 사람: 4,180원 → 4,228원 (+48원)
  - 프리미엄 12,900원 한 사람: 6,224원 → 6,277원 (+53원)
  - 가입자 1,000명당(광고 중간·전환 2%): 507,572원 → 514,114원 (+6,542원)
- 바꾸는 법: `src/lib/aiDefaults.ts` SPEECH_DEFAULTS + 단가 `modelPrices.ts`
