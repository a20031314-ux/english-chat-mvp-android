import { isIosApp } from "@/lib/platform";
import { analysisContext, preferredMimeType } from "@/lib/roleplay/listen";

/**
 * 답 하나를 통째로 녹음 — 통화의 한 마디 녹음(roleplay/listen.ts, 20초·말이 끊기면 끝)과 달리 [다음]을 누를 때까지 이어진다.
 * 마이크는 문항마다 열고 닫는다. 아이폰 녹음 형식·조각·분석용 복사본은 통화에서 겪은 것 그대로 따른다.
 */

export type Recording = { bytes: ArrayBuffer; mimeType: string; seconds: number };
export type AnswerRecorder = {
  /** 지금 소리 크기 0~1. */
  level: () => number;
  stop: () => Promise<Recording>;
  cancel: () => void;
};

/** 한 답의 끝 — 이보다 길면 녹음은 여기까지(요청 크기 한도 안). */
export const MAX_ANSWER_S = 240;
const BITS_PER_SECOND = 32_000;

export async function recordAnswer(): Promise<AnswerRecorder> {
  const ios = isIosApp();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: ios
      ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      : { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const release = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  let recorder: MediaRecorder;
  const chunks: Blob[] = [];
  const asked = preferredMimeType();
  try {
    recorder = new MediaRecorder(stream, { ...(asked ? { mimeType: asked } : {}), audioBitsPerSecond: BITS_PER_SECOND });
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    });
    if (ios) recorder.start(250);
    else recorder.start();
  } catch (error) {
    release();
    throw error;
  }
  const startedAt = performance.now();
  let endedAt = 0;

  // 음량 막대 — 없어도 녹음은 된다.
  let analyser: AnalyserNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  const listened = ios ? stream.clone() : stream;
  try {
    const ctx = analysisContext();
    source = ctx.createMediaStreamSource(listened);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
  } catch {
    analyser = null;
  }
  const samples = new Float32Array(1024);

  const close = () => {
    window.clearTimeout(limit);
    source?.disconnect();
    if (listened !== stream) for (const track of listened.getTracks()) track.stop();
    release();
  };
  const stopped = new Promise<void>((resolve) => {
    recorder.addEventListener("stop", () => {
      endedAt ||= performance.now();
      close();
      resolve();
    }, { once: true });
  });
  const end = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  const limit = window.setTimeout(end, MAX_ANSWER_S * 1000);

  return {
    level: () => {
      if (!analyser || endedAt) return 0;
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      return Math.min(1, Math.sqrt(sum / samples.length) * 6);
    },
    stop: async () => {
      end();
      await stopped;
      const mimeType = (recorder.mimeType || asked || "audio/webm").split(";")[0]!;
      return { bytes: await new Blob(chunks).arrayBuffer(), mimeType, seconds: Math.round((endedAt - startedAt) / 1000) };
    },
    cancel: end,
  };
}

/** 녹음 듣기 — 끝나거나 멈추면 done. 돌려준 함수로 멈춘다. */
export function playRecording(recording: Recording, done: () => void): () => void {
  const url = URL.createObjectURL(new Blob([recording.bytes], { type: recording.mimeType }));
  const audio = new Audio(url);
  let over = false;
  const finish = () => {
    if (over) return;
    over = true;
    audio.pause();
    URL.revokeObjectURL(url);
    done();
  };
  audio.addEventListener("ended", finish);
  audio.addEventListener("error", finish);
  void audio.play().catch(finish);
  return finish;
}
