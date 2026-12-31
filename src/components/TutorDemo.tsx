"use client";

import { useRef, useState } from "react";
import type { UICopy } from "@/lib/copy";

/** AI 튜터 체험하기 — 미리 녹음한 영어 예시와 교정(교정은 4초부터). 아직 통화한 적이 없을 때 회화 탭에. */
export function TutorDemo({ ui }: { ui: UICopy }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [showSample, setShowSample] = useState(false);
  const [showCorrection, setShowCorrection] = useState(false);

  function play() {
    const player = audio.current;
    setShowSample(true);
    setShowCorrection(false);
    if (!player) {
      setShowCorrection(true);
      return;
    }
    player.currentTime = 0;
    void player.play().catch(() => setShowCorrection(true));
  }

  return (
    <section className="rounded-2xl border border-sky-300/25 bg-sky-950/40 p-4">
      <p className="mb-2 text-sm text-sky-200">{ui.tutorDemoSample}</p>
      <button
        type="button"
        onClick={play}
        className="min-h-12 w-full rounded-xl bg-sky-200 px-4 py-3 font-semibold text-slate-950 hover:bg-sky-100"
      >
        ▶ {ui.tutorDemoPlay}
      </button>
      <audio
        ref={audio}
        src="/audio/tutor-demo-en.mp3"
        preload="none"
        controls={showSample}
        className={showSample ? "mt-3 w-full" : "hidden"}
        onError={() => setShowCorrection(true)}
        onTimeUpdate={(event) => {
          if (event.currentTarget.currentTime >= 4) setShowCorrection(true);
        }}
      />
      {showSample ? (
        <div className="mt-4 space-y-2" aria-live="polite">
          <p lang="en" dir="ltr" className="rounded-xl bg-white/10 px-3 py-2 text-white">
            She go to school every day.
          </p>
          {showCorrection ? (
            <div className="rounded-xl border border-sky-300/25 px-3 py-2">
              <p lang="en" dir="ltr" className="text-white">
                She <strong className="text-sky-200">goes</strong> to school every day.
              </p>
              <p className="mt-1 text-sm text-slate-300">{ui.tutorDemoExplanation}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
