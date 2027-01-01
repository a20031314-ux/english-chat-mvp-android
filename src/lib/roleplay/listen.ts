import type { Cast } from "@/lib/roleplay/cast";
import { readTopics } from "./talkStats.ts";
import { readTags, type OpeningLine, type TalkTags } from "./talkTags.ts";
import { findScenario } from "./catalog.ts";
import { resetTtsAudio } from "../ttsPlayer.ts";
import { PATIENT_SILENCE_MS, TURN_NOT_STARTED, hearFrame, makeLevelScaler, quietVoiceWorthSending } from "./hearFrame.ts";
import { isIosApp, turnDiagnosticsEnabled } from "@/lib/platform";
import { apiUrl } from "@/lib/apiBase";
import { entitlementHeaders } from "@/lib/billing/billingService";
import {
  ROLEPLAY_POINTS_CLIENT_HEADER,
  ROLEPLAY_SESSION_HEADER,
} from "@/lib/billing/config";
import {
  HISTORY_LINES,
  ROLEPLAY_BANK_CLIENT_HEADER,
  ROLEPLAY_MEANT_CLIENT_HEADER,
  ROLEPLAY_REACT_CLIENT_HEADER,
  ROLEPLAY_STREAM_CLIENT_HEADER,
  type Direction,
  type DirectorRequest,
  type SpokenLine,
} from "@/lib/roleplay/director";
import {
  REVIEW_LINES,
  type Review,
  type StuckTurn,
} from "@/lib/roleplay/review";
import type { Practice } from "@/lib/roleplay/practice";

/**
 * Recording a learner's turn and getting it back as text.
 *
 * The roleplay's half of listening. It is deliberately not the realtime call:
 * a scripted turn does not need a live session held open, and holding one is
 * what a call costs even when nobody is speaking. Record, send, get words back,
 * and pay for the seconds that had speech in them.
 *
 * Reuses the transcription route the video pipeline already had, because it
 * already does exactly this — bytes in, text out — and a second one would have
 * been the same route with a different name.
 */

export type Recorder = {
  /** Resolve with what was heard, or an empty string if nothing usable was. */
  stop: () => Promise<string>;
  /** Give up without transcribing, for a turn the learner abandoned. */
  cancel: () => void;
  /**
   * When the learner's voice began, or null if none was ever detected.
   *
   * This, not the moment the turn was sent, is where their hesitation ends.
   * Since the turn started ending itself, "sent" means speaking plus the pause
   * that closes it — and measured that way every ordinary sentence read as a
   * struggle, pulling the level down until the matcher waved through anything
   * sharing a word with an answer.
   */
  speechStartedAt: () => number | null;
};

/**
 * 한 턴에 무슨 일이 있었는지(진단 상자용, platform.ts `turnDiagnosticsEnabled`). 문장은 담지 않고 크기·상태만.
 * 녹음 파일은 이 기기 안에서만 다시 들어 보도록 object URL로 둔다(서버로 가지 않음).
 */
export type TurnDiag = {
  mime: string;
  chunks: number;
  bytes: number;
  peak: number;
  threshold: number;
  /** 말 시작부터 턴이 끝났다고 본 때까지(ms), 말을 못 들었으면 -1. */
  turnMs: number;
  spoke: boolean;
  heardNothing: boolean;
  track: string;
  status: string;
  textLength: number;
  audioUrl: string | null;
};

let lastDiag: TurnDiag | null = null;
const diagListeners = new Set<(diag: TurnDiag) => void>();
export function onTurnDiag(listener: (diag: TurnDiag) => void): () => void {
  diagListeners.add(listener);
  if (lastDiag) listener(lastDiag);
  return () => void diagListeners.delete(listener);
}

function reportDiag(diag: TurnDiag) {
  if (lastDiag?.audioUrl && lastDiag.audioUrl !== diag.audioUrl) URL.revokeObjectURL(lastDiag.audioUrl);
  lastDiag = diag;
  for (const listener of diagListeners) listener(diag);
}

/** 튜터 한 줄이 어떻게 재생되고 끝났는지(진단 상자용). */
export type TutorDiag = {
  source: "file" | "tts";
  ctx: string;
  started: boolean;
  end: string;
  ms: number;
};

let lastTutor: TutorDiag | null = null;
const tutorListeners = new Set<(diag: TutorDiag) => void>();
export function onTutorDiag(listener: (diag: TutorDiag) => void): () => void {
  tutorListeners.add(listener);
  if (lastTutor) listener(lastTutor);
  return () => void tutorListeners.delete(listener);
}

export function reportTutorDiag(diag: TutorDiag) {
  if (!turnDiagnosticsEnabled()) return;
  lastTutor = diag;
  for (const listener of tutorListeners) listener(diag);
}

/** Below this, the recording is a click or a breath rather than an answer. */
const MIN_AUDIO_BYTES = 1200;

export function preferredMimeType(): string {
  // Chrome and the Android WebView give webm/opus; Safari gives mp4. Asking for
  // something unsupported makes MediaRecorder throw rather than fall back.
  // 아이폰은 mp4를 먼저: 새 iOS가 webm/opus도 녹음한다고 답하지만, 조각(250ms)으로 받으면 첫 단어 뒤가
  // "iiiii"처럼 끊겨 되풀이되는 소리로 남아 받아쓰기가 첫 단어만 적었다(TestFlight 진단 2026-10-25). mp4는 10-20에 확인한 길.
  const order = isIosApp() ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"] : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  for (const type of order) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

const MIC_PRIMED_KEY = "micPrimed.v1";

/**
 * 아이폰: 통화를 열기 전에 마이크 권한을 먼저 받아 둔다. 통화 도중(튜터 첫마디가 나오는 사이) 권한 창이 뜨면
 * 오디오 세션이 바뀌면서 그 통화의 소리·마이크가 멈춰, 앱을 껐다 켜야 됐다(TestFlight 85.13, 2026-10-26 사용자).
 * 처음 한 번만 — 받은 뒤에는 바로 돌아온다. 거절해도 통화 화면은 열린다(마이크 오류는 거기서 보여 줌).
 */
export async function primeMicrophone(): Promise<void> {
  if (!isIosApp() || typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
  try {
    if (globalThis.localStorage?.getItem(MIC_PRIMED_KEY) === "1") return;
  } catch {
    // 저장소가 막혀 있으면 매번 묻는 쪽으로
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    try {
      globalThis.localStorage?.setItem(MIC_PRIMED_KEY, "1");
    } catch {
      // 다음에 한 번 더 물을 뿐
    }
    resetTtsAudio();
    if (analysisCtx) {
      void analysisCtx.close().catch(() => undefined);
      analysisCtx = null;
    }
    // 권한 창이 닫히며 바뀐 오디오 세션이 자리 잡을 때까지.
    await new Promise((resolve) => window.setTimeout(resolve, 600));
  } catch {
    // 거절·실패: 통화 화면이 마이크 오류를 보여 준다.
  }
}

export async function toBase64(blob: Blob): Promise<string> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  // Chunked, because spreading a whole recording into String.fromCharCode
  // overflows the argument limit on anything but the shortest turn.
  for (let i = 0; i < buffer.length; i += 8192) {
    binary += String.fromCharCode(...buffer.subarray(i, i + 8192));
  }
  return btoa(binary);
}

/**
 * 받아쓰기가 확신이 낮았던 말(서버 `unsure`, speechConfidence.ts). 말이 화면 줄이 되는 곳이 여러 갈래라
 * 반환형을 바꾸지 않고 글로 찾아 보게 둔다 — 최근 몇 개만.
 */
const unsureHeard: string[] = [];
export function heardUnsure(text: string): boolean {
  return Boolean(text) && unsureHeard.includes(text.trim());
}

/**
 * 낱말마다 받아쓰기 확신(서버 `clarity`, Scribe일 때) — 대본·문장구조에서 "조금 흐릿했던 낱말"을 짚는다(2026-10-28 사용자 "디테일하게 이 부분의 발음이 약간 어긋났다").
 * 확신이 낮은 낱말 = 받아쓰기가 망설인 낱말이라 소리가 또렷하지 않았을 가능성이 높다(발음 점수는 아님). 최근 몇 개만, 글로 찾는다.
 */
const clarityHeard: { text: string; words: [string, number | null][] }[] = [];
/** 이 아래면 흐릿했던 낱말(Scribe 낱말 확신, 0~1). */
export const UNCLEAR_BELOW = 0.8;
export function unclearWords(text: string, max = 3): string[] {
  const found = clarityHeard.find((entry) => entry.text === text.trim());
  if (!found) return [];
  return found.words
    .filter(([word, confidence]) => confidence !== null && confidence < UNCLEAR_BELOW && /[\p{L}\p{N}]/u.test(word))
    .sort((a, b) => (a[1] ?? 1) - (b[1] ?? 1))
    .slice(0, max)
    .map(([word]) => word.trim().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""))
    .filter(Boolean);
}

/**
 * 낱말 사이에 멈칫한 곳(서버 `pauses`, Scribe 낱말 시각 — 앞 낱말 끝과 이 낱말 시작 사이 0.7초 넘게, 2026-10-29 사용자 "망설인 부분을 디테일하게").
 * [그 뒤에 나온 낱말, 초]. 최근 몇 개만, 글로 찾는다.
 */
const pausesHeard: { text: string; pauses: [string, number][] }[] = [];
export function pausesIn(text: string): [string, number][] {
  return pausesHeard.find((entry) => entry.text === text.trim())?.pauses ?? [];
}

async function transcribe(
  blob: Blob,
  mimeType: string,
  language: string,
  isPremium: boolean,
  note?: (status: string) => void,
): Promise<string> {
  const response = await fetch(apiUrl("/api/roleplay/listen"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...entitlementHeaders(isPremium),
    },
    body: JSON.stringify({
      audioBase64: await toBase64(blob),
      filename: mimeType.includes("mp4") ? "turn.mp4" : "turn.webm",
      mimeType: mimeType || "audio/webm",
      language,
    }),
  });
  note?.(String(response.status));
  if (!response.ok) {
    console.error("[roleplay] transcribe failed with", response.status);
    return "";
  }
  const body = (await response.json()) as {
    segments?: { text?: unknown }[];
    text?: unknown;
    unsure?: unknown;
    clarity?: unknown;
    pauses?: unknown;
  };
  if (typeof body.text === "string" && body.text.trim() && Array.isArray(body.pauses)) {
    const pauses = (body.pauses as unknown[]).filter(
      (entry): entry is [string, number] => Array.isArray(entry) && typeof entry[0] === "string" && typeof entry[1] === "number",
    );
    if (pauses.length) {
      pausesHeard.push({ text: body.text.trim(), pauses });
      if (pausesHeard.length > 20) pausesHeard.shift();
    }
  }
  if (typeof body.text === "string" && body.text.trim() && Array.isArray(body.clarity)) {
    const words = (body.clarity as unknown[]).filter(
      (entry): entry is [string, number | null] => Array.isArray(entry) && typeof entry[0] === "string" && (entry[1] === null || typeof entry[1] === "number"),
    );
    clarityHeard.push({ text: body.text.trim(), words });
    if (clarityHeard.length > 20) clarityHeard.shift();
  }
  if (typeof body.text === "string" && body.text.trim()) {
    if (body.unsure === true) {
      unsureHeard.push(body.text.trim());
      if (unsureHeard.length > 20) unsureHeard.shift();
    }
    return body.text.trim();
  }
  return (body.segments ?? [])
    .map((segment) => (typeof segment.text === "string" ? segment.text : ""))
    .join(" ")
    .trim();
}

/**
 * Start recording the learner's turn.
 *
 * The microphone is opened per turn and closed again, rather than held for the
 * scenario. A scripted roleplay spends most of its time playing audio, and a
 * live microphone through all of it is a recording light on for no reason.
 */
/**
 * When a turn has started and when it has ended, worked out from the sound.
 *
 * The learner used to hold a button down while speaking, which is the one thing
 * on this screen that a conversation never asks of anybody. Listening for the
 * speech instead costs nothing — it is measured in the browser, and the turn
 * still leaves as a single transcription — and it removes the last obviously
 * mechanical step from a mode meant to read as a conversation that continues.
 *
 * A live session would also have removed the button, and would have cost about
 * fifty times as much: what is expensive about a call is the tutor generating
 * speech, not the microphone being open, so paying for one to avoid a button
 * would be buying the wrong thing.
 */

/** Nobody's single turn runs this long. A stuck detector should still send. */
const MAX_TURN_MS = 20000;
/** How long to wait for a first word before giving up and calling it silence. */
const NO_SPEECH_MS = 12000;

/**
 * One context for analysis, kept apart from the one the tutor's voice plays
 * through. Created on the first turn, which happens inside the tap that opened
 * the scenario — Safari will not run a context created outside a gesture.
 */
let analysisCtx: AudioContext | null = null;

export function analysisContext(): AudioContext {
  // iOS puts a context into "interrupted" (or closes it) when the audio session
  // switches between the tutor's voice and the microphone. An analyser on such a
  // context reads nothing but zeros, every turn then looks silent and is sent as
  // "…". A fresh one runs: Capacitor lets media start without a tap.
  const state = analysisCtx?.state as string | undefined;
  if (analysisCtx && (state === "closed" || state === "interrupted")) {
    void analysisCtx.close().catch(() => undefined);
    analysisCtx = null;
  }
  if (!analysisCtx) analysisCtx = new AudioContext();
  void analysisCtx.resume().catch(() => undefined);
  return analysisCtx;
}

type VoiceWatch = {
  stop: () => void;
  speechStartedAt: () => number | null;
  /** The whole wait for a first word passed with nothing loud enough to be one. */
  heardNothing: () => boolean;
  /** Loudest raw level the analyser heard (진단용). */
  peak: () => number;
  /** 말로 보는 기준 소리 크기(진단용). */
  threshold: () => number;
};

function watchForVoice(
  stream: MediaStream,
  on: { speaking: (yes: boolean) => void; settled: () => void; paused?: (yes: boolean) => void },
  noSpeechMs: number = NO_SPEECH_MS,
  trailingMs?: number,
): VoiceWatch {
  let source: MediaStreamAudioSourceNode;
  let analyser: AnalyserNode;
  // iOS(WebKit): 같은 마이크 스트림을 Web Audio 분석기와 MediaRecorder가 함께 쓰면 분석기는 말소리를
  // 듣는데 녹음 파일은 비거나 무음이 된다 — 받아쓰기가 매번 빈 줄("…")로 돌아왔다(TestFlight 83.3, 2026-10-20).
  // 분석기에는 복사본을 준다. 서버는 iPhone 녹음 형식(mp4·조각 mp4·webm)을 모두 제대로 받아 적는 것 확인.
  const listened = isIosApp() ? stream.clone() : stream;
  const dropCopy = () => {
    if (listened !== stream) for (const track of listened.getTracks()) track.stop();
  };
  try {
    const ctx = analysisContext();
    source = ctx.createMediaStreamSource(listened);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
  } catch {
    // No analysis available — the caller still has its own control, and a turn
    // that cannot be detected is better than a turn that cannot be spoken.
    dropCopy();
    return { stop: () => undefined, speechStartedAt: () => null, heardNothing: () => false, peak: () => -1, threshold: () => -1 };
  }

  const samples = new Float32Array(analyser.fftSize);
  const startedAt = Date.now();
  const scaler = makeLevelScaler(isIosApp());
  let turn = TURN_NOT_STARTED;
  let done = false;
  let silent = false;
  /** Any frame with sound in it at all. A real microphone is never exactly 0. */
  let anySignal = false;
  let peak = 0;
  let pausedNow = false;

  const finish = () => {
    if (done) return;
    done = true;
    window.clearInterval(timer);
    try {
      source.disconnect();
    } catch {
      // Already gone with the stream.
    }
    dropCopy();
    on.settled();
  };

  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const sample of samples) sum += sample * sample;
    const now = Date.now();
    const raw = Math.sqrt(sum / samples.length);
    if (raw > 0) anySignal = true;
    if (raw > peak) peak = raw;
    const level = scaler.scale(raw, now - startedAt);

    const wasSpeaking = turn.spoke;
    const heard = hearFrame(turn, level, now, trailingMs);
    turn = heard.turn;
    if (turn.spoke && !wasSpeaking) on.speaking(true);
    const pausing = Boolean(heard.paused) && !heard.finished;
    if (pausing !== pausedNow) {
      pausedNow = pausing;
      on.paused?.(pausing);
    }
    if (heard.finished) {
      on.speaking(false);
      finish();
      return;
    }

    if (turn.spoke && now - startedAt >= MAX_TURN_MS) {
      on.speaking(false);
      finish();
      return;
    }
    if (!turn.spoke && now - startedAt >= noSpeechMs) {
      // Silence only counts when the analyser was actually hearing the room.
      // All zeros means it was deaf (see analysisContext), and the recording
      // itself may well hold an answer — send it rather than throw it away.
      silent = anySignal;
      finish();
    }
  }, 60);

  return {
    stop: () => {
      if (done) return;
      done = true;
      window.clearInterval(timer);
      try {
        source.disconnect();
      } catch {
        // Already gone with the stream.
      }
      dropCopy();
    },
    speechStartedAt: () => turn.firstSpeechAt,
    heardNothing: () => silent,
    peak: () => peak,
    threshold: () => scaler.threshold(),
  };
}

export async function listenForTurn(input: {
  language: string;
  isPremium: boolean;
  /** Whether the learner is audibly speaking, so the screen can show it. */
  onSpeaking?: (speaking: boolean) => void;
  /** Their turn has plainly ended. The caller stops and sends. */
  onSettled?: () => void;
  /**
   * How long to wait for a first word. Shorter when this is the rest of a
   * sentence they were cut off in (unfinished.ts): either it comes quickly or
   * they had finished after all.
   */
  noSpeechMs?: number;
  /** 연습: 멈칫해도 끊지 않고(PATIENT_SILENCE_MS) onPaused로 알린다. */
  patient?: boolean;
  /** 이만큼 조용하면 차례 끝(기본 900ms — 통화는 내 말 기다리기 lib/turnWait.ts). patient가 앞선다. */
  trailingMs?: number;
  onPaused?: (paused: boolean) => void;
}): Promise<Recorder> {
  // iOS: 에코 제거를 켜면 애플 음성 처리(VoiceProcessingIO)를 거쳐 녹음이 기계음처럼 지직거렸다
  // (TestFlight 2.69 진단 상자 ▶로 들어 봄, 2026-10-20). 마이크는 튜터가 말을 마친 뒤 턴마다 열리니
  // 지울 메아리가 없다 — iOS에서는 끄고 원음을 받는다. 안드로이드는 그대로.
  const raw = isIosApp();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: raw
      ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const mimeType = preferredMimeType();
  const diagnose = turnDiagnosticsEnabled();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  recorder.addEventListener("dataavailable", (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  });
  // iOS: 조각 단위로 받아 두어야 멈출 때 녹음이 빠지지 않는다(멈춤 한 번에 넘겨받는 길이 빈 파일을 남김).
  if (isIosApp()) recorder.start(250);
  else recorder.start();

  const watch = watchForVoice(stream, {
    speaking: (yes) => input.onSpeaking?.(yes),
    settled: () => input.onSettled?.(),
    paused: (yes) => input.onPaused?.(yes),
  }, input.noSpeechMs, input.patient ? PATIENT_SILENCE_MS : input.trailingMs);

  const release = () => {
    watch.stop();
    for (const track of stream.getTracks()) track.stop();
  };

  return {
    stop: () =>
      new Promise<string>((resolve) => {
        recorder.addEventListener(
          "stop",
          () => {
            const firstTrack = stream.getAudioTracks()[0];
            const track = firstTrack
              ? `${firstTrack.readyState}${firstTrack.muted ? "/muted" : ""}${firstTrack.enabled ? "" : "/off"}`
              : "none";
            release();
            const blob = new Blob(chunks, { type: mimeType || "audio/webm" });
            const diag: TurnDiag = {
              mime: recorder.mimeType || mimeType || "?",
              chunks: chunks.length,
              bytes: blob.size,
              peak: watch.peak(),
              threshold: watch.threshold(),
              turnMs: watch.speechStartedAt() === null ? -1 : Date.now() - (watch.speechStartedAt() as number),
              spoke: watch.speechStartedAt() !== null,
              heardNothing: watch.heardNothing(),
              track,
              status: "-",
              textLength: 0,
              audioUrl: diagnose ? URL.createObjectURL(blob) : null,
            };
            const finish = (text: string) => {
              if (diagnose) reportDiag({ ...diag, textLength: text.length });
              resolve(text);
            };
            // Nothing worth sending: an empty answer reads as a miss, which is
            // what a turn nobody spoke in should be.
            if (blob.size < MIN_AUDIO_BYTES) {
              diag.status = "small";
              finish("");
              return;
            }
            // Twelve seconds of nothing is not sent to be written down: a
            // transcriber handed silence writes a sentence anyway, and told to
            // keep learners' mistakes it wrote one with a mistake in it ("I
            // have go to the store yesterday"), which went out as their turn.
            // Only when the wait ran out — a turn they ended themselves is
            // still sent, in case the meter missed a quiet voice.
            if (watch.heardNothing() && !(isIosApp() && quietVoiceWorthSending(watch.peak(), watch.threshold()))) {
              diag.status = "silent";
              finish("");
              return;
            }
            void transcribe(blob, mimeType, input.language, input.isPremium, (status) => {
              diag.status = status;
            })
              .then(finish)
              .catch(() => {
                diag.status = diag.status === "-" ? "net" : diag.status;
                finish("");
              });
          },
          { once: true },
        );
        if (recorder.state !== "inactive") recorder.stop();
        else release();
      }),
    cancel: () => {
      if (recorder.state !== "inactive") recorder.stop();
      release();
    },
    speechStartedAt: () => watch.speechStartedAt(),
  };
}

/**
 * Ask the director what the character says to a turn the script could not take.
 *
 * Null when it could not be reached or answered with nothing usable, so the
 * caller can fall back on the scene's recorded lines rather than showing a
 * failure the learner had nothing to do with.
 */
/**
 * A turn that could not be paid for, told apart from a turn that failed.
 *
 * They look the same over the wire and must not look the same on screen: a
 * failure is a dropped turn the learner should simply say again, and this is a
 * conversation that has to end. Returned rather than thrown so the caller
 * decides what the scene does about it.
 */
export type OutOfPoints = {
  outOfPoints: true;
  /** On a plan with daily free talk (billing/plans.ts): today's ran out, and tomorrow's comes back. */
  daily?: boolean;
};

/** What a refused turn says: whether it was a day's free talk that ran out. */
async function outOfPointsFrom(response: Response): Promise<OutOfPoints> {
  try {
    const body = (await response.json()) as { todayLeftMs?: unknown };
    return { outOfPoints: true, daily: typeof body.todayLeftMs === "number" };
  } catch {
    return { outOfPoints: true };
  }
}

export function isOutOfPoints(value: unknown): value is OutOfPoints {
  return typeof value === "object" && value !== null && "outOfPoints" in value;
}

/**
 * The answer, whichever way it arrived, checked before it is acted on.
 *
 * The server already held it to the scene; this only makes sure it has the
 * shape the session expects.
 */
function shapeDirection(raw: unknown): Direction | null {
  const body = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<Direction>;
  if (!body.say || !body.next || !body.assessment) return null;
  return {
    assessment: body.assessment,
    say: body.say,
    note: typeof body.note === "string" ? body.note : "",
    next: body.next,
    ...(typeof body.better === "string" && body.better.trim()
      ? { better: body.better.trim() }
      : {}),
    ...(typeof body.meant === "string" && body.meant.trim()
      ? { meant: body.meant.trim() }
      : {}),
    ...(typeof body.smoother === "string" && body.smoother.trim()
      ? { smoother: body.smoother.trim() }
      : {}),
    ...(typeof body.follow === "string" ? { follow: body.follow } : {}),
    ...(body.retry === "ask" || body.retry === "pass" || body.retry === "miss" ? { retry: body.retry } : {}),
    ...(body.offer === true ? { offer: true } : {}),
    ...(body.progress && typeof body.progress.answered === "number" && typeof body.progress.total === "number"
      ? { progress: { answered: body.progress.answered, total: body.progress.total } }
      : {}),
    ...(body.react && typeof body.react.text === "string" && body.react.text.trim()
      ? {
          react: {
            text: body.react.text.trim(),
            ...(typeof body.react.translation === "string" && body.react.translation
              ? { translation: body.react.translation }
              : {}),
          },
        }
      : {}),
  };
}

/**
 * A fetch that really streams, even inside the app.
 *
 * CapacitorHttp is on for the whole app, and it splits by method: a GET goes to
 * the WebView's own fetch and streams, while a POST is handed to the native
 * layer, which reads the entire body and hands back a Response built from a
 * string that is already complete. Every word of the director's answer would
 * therefore arrive at once on a phone, which is the thing being fixed here.
 *
 * The bridge keeps the untouched fetch on the window when it installs its own,
 * so the way around it is to use the one it saved. Nothing else in the app does
 * this, which is why the origin and the headers in server/cors.ts suddenly
 * matter: this call is a plain browser fetch from https://localhost and is held
 * to CORS like any other, where every other call the app makes is not.
 */
function streamingFetch(): typeof fetch {
  const saved = (globalThis as { CapacitorWebFetch?: typeof fetch }).CapacitorWebFetch;
  return saved ?? fetch;
}

/**
 * Whether the streaming path is worth trying again this run.
 *
 * Decided once. If going around the bridge fails — a preflight this server does
 * not answer, an origin it does not know — the turn is retried the ordinary
 * way and every turn after it skips straight there. The retry can in principle
 * pay for a turn twice, when the request reached the server and the answer did
 * not come back; a failed preflight, which is the way this actually breaks,
 * never sends the request at all. One turn, once, against a director that
 * would otherwise be dead on every phone.
 */
let streamingWorks = true;

export async function fetchDirection(input: {
  request: Omit<DirectorRequest, "targetLanguage" | "nativeLanguage">;
  nativeLanguage: string;
  isPremium: boolean;
  /** Names this conversation, so the server can keep its clock between turns. */
  sessionId: string;
  /**
   * What the app measured about the turn this answers: the silence before the
   * learner began (from the moment it started listening) and how many goes
   * the step has had. Kept by the server as measurements, never as words
   * (learnerMetrics.ts); a field of its own so an older server simply does not
   * read it.
   */
  signals?: { hesitationMs: number; attempts: number };
  /** 지난 차례 뒤로 일시정지해 둔 시간 — 서버가 통화 시간에서 뺀다(pauseClock.ts). */
  pausedMs?: number;
  /**
   * The ready line the turn will open with, as soon as the server names it and
   * before the rest of the answer exists. There to be fetched, not played: the
   * line is spoken from the finished answer like any other.
   */
  onLead?: (id: string) => void;
}): Promise<Direction | OutOfPoints | null> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...entitlementHeaders(input.isPremium),
    // Says this build will show the learner what a refusal means, which is
    // what makes it safe for the server to refuse (billing/config.ts).
    [ROLEPLAY_POINTS_CLIENT_HEADER]: "1",
    [ROLEPLAY_SESSION_HEADER]: input.sessionId,
    // Says this build knows the lines an open conversation reaches for, so
    // the server may answer with their ids and with a turn made of two of
    // them (director.ts).
    [ROLEPLAY_BANK_CLIENT_HEADER]: "1",
    // Says this build shows what they meant under their line (director.ts).
    [ROLEPLAY_MEANT_CLIENT_HEADER]: "1",
    // Says this build plays a reaction as its own line ahead of the rest of the
    // turn, so the server may send it in the bank's words (reactions.ts).
    [ROLEPLAY_REACT_CLIENT_HEADER]: "1",
  };
  const body = JSON.stringify({
    ...input.request,
    // The caller has already cut this to the lines the notes do not cover;
    // the ceiling is for when the notes have fallen behind.
    history: input.request.history.slice(-HISTORY_LINES),
    context: input.request.context ?? "",
    nativeLanguage: input.nativeLanguage,
    ...(input.signals ? { learnerSignals: input.signals } : {}),
    ...(input.pausedMs ? { pausedMs: input.pausedMs } : {}),
  });

  if (streamingWorks) {
    try {
      const response = await streamingFetch()(apiUrl("/api/roleplay/turn"), {
        method: "POST",
        headers: { ...headers, [ROLEPLAY_STREAM_CLIENT_HEADER]: "1" },
        body,
      });
      if (response.status === 402) return outOfPointsFrom(response);
      if (!response.ok) {
        console.error("[roleplay] direction failed with", response.status);
        return null;
      }
      return await readDirection(response, input.onLead);
    } catch (error) {
      // Never reached the server, or never came back from it. Either way this
      // path is not available here, so nothing tries it again.
      streamingWorks = false;
      console.error("[roleplay] streaming direction threw, falling back", error);
    }
  }

  try {
    const response = await fetch(apiUrl("/api/roleplay/turn"), {
      method: "POST",
      headers,
      body,
    });
    if (response.status === 402) return outOfPointsFrom(response);
    if (!response.ok) {
      console.error("[roleplay] direction failed with", response.status);
      return null;
    }
    return shapeDirection(await response.json());
  } catch (error) {
    console.error("[roleplay] direction threw", error);
    return null;
  }
}

/**
 * One answer written as several lines of JSON, read as they land.
 *
 * A transport that buffered the whole body anyway is not a failure: the same
 * lines are all there, and reading them costs nothing but the head start.
 */
async function readDirection(
  response: Response,
  onLead?: (id: string) => void,
): Promise<Direction | null> {
  let direction: unknown = null;
  const take = (line: string) => {
    if (!line.trim()) return;
    let parsed: { lead?: unknown; direction?: unknown; error?: unknown };
    try {
      parsed = JSON.parse(line);
    } catch {
      return;
    }
    if (typeof parsed.lead === "string" && parsed.lead) onLead?.(parsed.lead);
    if (parsed.direction) direction = parsed.direction;
    // A turn that failed part way through the answer. The caller reads null as
    // the dropped turn it is and the scene carries on with what it has.
    if (parsed.error) direction = null;
  };

  if (!response.body) {
    for (const line of (await response.text()).split("\n")) take(line);
    return shapeDirection(direction);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let at = buffer.indexOf("\n");
    while (at >= 0) {
      take(buffer.slice(0, at));
      buffer = buffer.slice(at + 1);
      at = buffer.indexOf("\n");
    }
  }
  take(buffer);
  return shapeDirection(direction);
}

/**
 * Fold lines the tutor no longer reads verbatim into its notes.
 *
 * Fired beside the conversation, not in front of it: nothing waits on this,
 * and null just means the notes stay as they were and the fold is tried again
 * on a later turn.
 */
export async function fetchContext(input: {
  scenarioId: string;
  previous: string;
  lines: SpokenLine[];
  isPremium: boolean;
  today: string;
  /** 통화가 끝난 접기 — 튜터 요약(summary)도 받는다(2026-11-06). */
  final?: { locale: string; tutorGender?: string; opening?: readonly OpeningLine[] };
  /** 만든 튜터·상황별 통화의 상대(cast.ts). */
  cast?: Cast;
}): Promise<{ notes: string; facts: string[]; summary?: string; opener?: string; topics?: string[]; tags?: TalkTags } | null> {
  try {
    const response = await fetch(apiUrl("/api/roleplay/context"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...entitlementHeaders(input.isPremium),
      },
      body: JSON.stringify({
        scenarioId: input.scenarioId,
        previous: input.previous,
        lines: input.lines,
        today: input.today,
        ...(input.cast ? { cast: input.cast } : {}),
        ...(input.final ? { final: true, locale: input.final.locale, ...(input.final.tutorGender ? { tutorGender: input.final.tutorGender } : {}), ...(input.final.opening?.length ? { opening: input.final.opening } : {}) } : {}),
      }),
    });
    if (!response.ok) {
      console.error("[roleplay] context failed with", response.status);
      return null;
    }
    const body = (await response.json()) as { notes?: unknown; facts?: unknown; summary?: unknown; opener?: unknown; topics?: unknown; uses?: unknown; asks?: unknown };
    const opener = typeof body.opener === "string" ? body.opener.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";
    const facts = Array.isArray(body.facts) ? body.facts.filter((fact): fact is string => typeof fact === "string" && fact.trim() !== "") : [];
    const summary = typeof body.summary === "string" ? body.summary.trim() : "";
    if (!notes && facts.length === 0 && !summary) return null;
    const topics = readTopics(body.topics);
    // 표시는 서버가 이미 걸렀지만 앱도 같은 규칙으로 한 번 더(옛 서버·이상한 답).
    const opening = input.final?.opening ?? [];
    const tags = opening.length && (body.uses || body.asks) ? readTags(findScenario(input.scenarioId)?.language ?? "en", opening, { uses: body.uses, asks: body.asks }) : null;
    return { notes, facts, ...(summary ? { summary } : {}), ...(opener ? { opener } : {}), ...(topics.length ? { topics } : {}), ...(tags ? { tags } : {}) };
  } catch (error) {
    console.error("[roleplay] context threw", error);
    return null;
  }
}

/**
 * Look back at a turn the learner got stuck on, because they asked to.
 *
 * Nothing in the scene waits on this — the conversation already carried on
 * without it — so a failure is simply nothing to show, and the button stays
 * where it was for them to try again.
 */
export async function fetchReview(input: {
  scenarioId: string;
  turn: StuckTurn;
  nativeLanguage: string;
  isPremium: boolean;
}): Promise<Review | null> {
  try {
    const response = await fetch(apiUrl("/api/roleplay/review"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...entitlementHeaders(input.isPremium),
      },
      body: JSON.stringify({
        scenarioId: input.scenarioId,
        asked: input.turn.asked,
        heard: input.turn.heard,
        attempts: input.turn.attempts,
        hesitationMs: input.turn.hesitationMs,
        history: input.turn.history.slice(-REVIEW_LINES),
        nativeLanguage: input.nativeLanguage,
        ...(input.turn.live ? { live: true } : {}),
      }),
    });
    if (!response.ok) {
      console.error("[roleplay] review failed with", response.status);
      return null;
    }
    const body = (await response.json()) as { why?: unknown };
    return typeof body.why === "string" && body.why.trim() ? (body as Review) : null;
  } catch (error) {
    console.error("[roleplay] review threw", error);
    return null;
  }
}

/**
 * Listen once and hand back the words, for a line said outside the scene.
 *
 * The scene's own microphone is closed while a review is open, on purpose —
 * reading is not answering, and whatever the room says while they read must not
 * be sent as their next turn. Saying a line back needs a microphone of its own,
 * opened and closed inside that moment, and this is it: one turn, one
 * transcript, nothing left running.
 */
export async function listenOnce(input: {
  language: string;
  isPremium: boolean;
  onSpeaking?: (speaking: boolean) => void;
  patient?: boolean;
  onPaused?: (paused: boolean) => void;
  /** 화면의 "다 말했어요"·"잘 모르겠어요": 지금 끝내고 들린 데까지 보낸다. */
  onReady?: (endNow: () => void) => void;
}): Promise<{ heard: string; cancel: () => void }> {
  // 대본 말하기·내 문장 말해보기도 통화처럼 권한부터(아이폰, 처음 한 번) — 말하는 도중 권한 창이 뜨면 그 녹음이 멈춤.
  await primeMicrophone();
  let settle: (() => void) | null = null;
  const settled = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const recorder = await listenForTurn({
    language: input.language,
    isPremium: input.isPremium,
    onSpeaking: input.onSpeaking,
    onSettled: () => settle?.(),
    patient: input.patient,
    onPaused: input.onPaused,
  });
  input.onReady?.(() => settle?.());
  let given = false;
  const cancel = () => {
    if (given) return;
    given = true;
    recorder.cancel();
    settle?.();
  };
  await settled;
  if (given) return { heard: "", cancel };
  given = true;
  return { heard: await recorder.stop(), cancel };
}

/**
 * Read one attempt at a line the review handed them.
 *
 * Null is nothing to show rather than a failure to report: the comparison the
 * learner can already see on screen stands on its own, and the sentence about
 * it is the part that did not arrive.
 */
export async function fetchPractice(input: {
  scenarioId: string;
  target: string;
  heard: string;
  nativeLanguage: string;
  isPremium: boolean;
  /** "내 말로": 보여 준 뜻과 바로 앞 상대 줄 — 있으면 낱말 비교 대신 뜻이 통하는지 본다. */
  meaning?: string;
  before?: string;
  /** 틀 "내 말로"(3단계~): 틀 모양 — 뜻 대신 이 틀을 맞게 썼는지 본다. */
  frame?: string;
  /** My 단계 대본의 줄이면 그 대본 id — 서버가 요금별 하루 한도를 센다. */
  scriptId?: string;
  /** 받아쓰기가 망설인 낱말(clarity) — 확인 한마디가 짚는다. */
  unclear?: string[];
  /** 대본 줄 보는 방식(따라 말하기 "shadow"면 원문 그대로, 그 밖엔 맞게 바꿔 말한 것도 통과 — 2026-10-28). */
  mode?: string;
  /** My 대본 따라 말하기(2026-11-01): 서버는 모델 없이 한도·기록만 — 판단은 앱의 낱말 대조(practice.ts shadowPasses). */
  compareOnly?: boolean;
  /** 오늘 대본 한도에 닿았을 때(429 SCRIPT_LIMIT). */
  onLimit?: () => void;
  /** 말이 아니라 쓴 줄(typedLine) — 서버가 받아쓰기 봐주기 없이 글 그대로 본다. */
  typed?: boolean;
}): Promise<Practice | null> {
  try {
    const response = await fetch(apiUrl("/api/roleplay/practice"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...entitlementHeaders(input.isPremium),
      },
      body: JSON.stringify({
        scenarioId: input.scenarioId,
        target: input.target,
        heard: input.heard,
        nativeLanguage: input.nativeLanguage,
        ...(input.meaning ? { meaning: input.meaning, before: input.before ?? "" } : {}),
        ...(input.frame ? { frame: input.frame } : {}),
        ...(input.scriptId ? { scriptId: input.scriptId } : {}),
        ...(input.mode ? { mode: input.mode } : {}),
        ...(input.compareOnly ? { check: "compare" } : {}),
        ...(input.unclear?.length ? { unclear: input.unclear } : {}),
        ...(input.typed ? { typed: true } : {}),
      }),
    });
    if (response.status === 429) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (body?.error === "SCRIPT_LIMIT") input.onLimit?.();
      return null;
    }
    if (!response.ok) {
      console.error("[roleplay] practice failed with", response.status);
      return null;
    }
    const body = (await response.json()) as { note?: unknown; good?: unknown; verdict?: unknown; better?: unknown; compareOnly?: unknown };
    if (body.compareOnly === true) return { good: body.good === true, note: "" };
    if (typeof body.note !== "string" || !body.note.trim()) return null;
    const verdict = body.verdict === "natural" || body.verdict === "awkward" || body.verdict === "wrong" ? body.verdict : undefined;
    const better = typeof body.better === "string" && body.better.trim() ? body.better.trim() : undefined;
    return { good: body.good === true, note: body.note.trim(), ...(verdict ? { verdict } : {}), ...(better ? { better } : {}) };
  } catch (error) {
    console.error("[roleplay] practice threw", error);
    return null;
  }
}
