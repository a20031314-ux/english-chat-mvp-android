"use client";

import { useEffect, useState } from "react";
import { BottomBar, CALL_BUTTON, ChoiceRow, GoRow, ICON_BUTTON, IconButton, LineIcon } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { usePremium } from "@/contexts/PremiumContext";
import { TWISTS, type Twist } from "@/lib/roleplay/cast";
import type { UICopy } from "@/lib/copy";
import { scenesFor } from "@/lib/tutors/client";
import { tutorCopy } from "@/lib/tutors/copy";
import type { MyTutor } from "@/lib/tutors/myTutors";
import { studiedDay } from "@/lib/studied";
import { sceneStudyId, type TutorScene } from "@/lib/tutors/scenes";
import { useStudied } from "@/lib/useStudied";

const ALL = Object.keys(TWISTS) as Twist[];
type Pick = "any" | "none" | Twist;

/** 상황별 통화 — 이 튜터와 있을 법한 상황 하나를 골라 그 장면으로 통화. */
export function TutorScenes({ ui, locale, tutor, onClose, onCall }: { ui: UICopy; locale: string; tutor: MyTutor; onClose: () => void; onCall: (scene: TutorScene, twist?: Twist) => void }) {
  const t = tutorCopy(locale);
  const { isPremium } = usePremium();
  const studied = useStudied();
  /** 그 상황으로 통화한 날 — 한 적이 없으면 빈 글. */
  const dayOf = (scene: TutorScene) => studiedDay(studied("scene", sceneStudyId(scene), tutor.lang)?.last ?? 0, locale);
  const [list, setList] = useState<TutorScene[] | "refused" | "offline" | null>(null);
  const [tries, setTries] = useState(0);
  const [picked, setPicked] = useState<TutorScene | null>(null);
  const [twist, setTwist] = useState<Pick>("any");
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    let gone = false;
    void scenesFor(tutor, locale, isPremium).then((answer) => {
      if (!gone) setList(answer);
    });
    return () => {
      gone = true;
    };
  }, [tutor, locale, isPremium, tries]);
  const twistName = (one: Pick) => (one === "any" ? t.twistAny : one === "none" ? t.twistNone : t[`twist_${one}`]);

  if (picked) {
    return (
      <FullScreenLayer>
        <Plain title={picked.title} back={t.back} inner onBack={() => setPicked(null)}>
          <dl className="flex flex-col gap-6" data-tutor-scene-card>
            <Part name={t.place}><p><bdi>{picked.scene}</bdi></p></Part>
            <Part name={t.goals}>{picked.goals.map((goal) => <p key={goal}><bdi>{goal}</bdi></p>)}</Part>
            {picked.facts ? <Part name={t.facts}><p><bdi>{picked.facts}</bdi></p></Part> : null}
            <div className="flex items-center">
              <div className="min-w-0 flex-1"><Part name={t.twist}><p>{twistName(twist)}</p></Part></div>
              <button type="button" data-tutor-twist aria-label={`${t.twist} ${t.edit}`} aria-expanded={choosing} onClick={() => setChoosing(!choosing)} className={ICON_BUTTON}><LineIcon name="edit" /></button>
            </div>
          </dl>
          {choosing ? (
            <div role="radiogroup" aria-label={t.twist}>
              {(["any", "none", ...ALL] as const).map((one) => <ChoiceRow key={one} label={twistName(one)} on={twist === one} onClick={() => { setTwist(one); setChoosing(false); }} />)}
            </div>
          ) : null}
          <BottomBar>
            <button type="button" data-call-door onClick={() => onCall(picked, twist === "any" ? ALL[Math.floor(Math.random() * ALL.length)] : twist === "none" ? undefined : twist)} className={CALL_BUTTON}>{t.call}</button>
          </BottomBar>
        </Plain>
      </FullScreenLayer>
    );
  }
  return (
    <FullScreenLayer>
      <Plain title={t.scenes} back={t.back} inner onBack={onClose}>
        {list === null ? <span role="status" aria-label={t.scenes} className="composing-dots inline-flex gap-1 self-center py-10 text-slate-400"><span>•</span><span>•</span><span>•</span></span> : null}
        {typeof list === "string" ? (
          <div className="flex items-center gap-3">
            <p role="alert" className="min-w-0 flex-1 text-chat text-bad">{t[list]}</p>
            {list === "offline" ? <IconButton name="again" label={t.scenes} onClick={() => { setList(null); setTries(tries + 1); }} /> : null}
          </div>
        ) : null}
        {Array.isArray(list) ? <div data-tutor-scenes={list.length}>{list.map((one) => <GoRow key={one.id} data-tutor-scene={one.id} learned={studied("scene", sceneStudyId(one), tutor.lang) ? ui.learnedMark : undefined} label={dayOf(one) ? <>{one.title}<span className="block text-note font-normal text-slate-400">{dayOf(one)}</span></> : one.title} onClick={() => setPicked(one)} />)}</div> : null}
      </Plain>
    </FullScreenLayer>
  );
}

function Part({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-note text-slate-400">{name}</dt>
      <dd className="mt-1 flex flex-col gap-1 text-chat text-ink">{children}</dd>
    </div>
  );
}
