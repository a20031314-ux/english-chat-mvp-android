"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ACT_BUTTON, BottomBar, CheckRow, ChoiceRow, INLINE_BUTTON, LineIcon } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { SegmentRow } from "@/components/speech/CallKit";
import { TTSButton } from "@/components/TTSButton";
import { usePremium } from "@/contexts/PremiumContext";
import { learningLanguageSpeechTag, type LearningLanguageCode } from "@/lib/learningLanguages";
import { CAST_LIMITS, MANNERS, MAX_TRAITS, MOODS, TRAITS, type Manner, type Mood, type Trait } from "@/lib/roleplay/cast";
import { JUST_TALK_HELLO } from "@/lib/roleplay/justTalk";
import { sentencesFor } from "@/lib/roleplay/catalog";
import { playTts, stopTts } from "@/lib/ttsPlayer";
import { checkTutor } from "@/lib/tutors/client";
import { peopleFor, tutorCopy, type TutorCopy } from "@/lib/tutors/copy";
import { asksJob, baseTutor, forgetTutor, freshName, saveTutor, spokenVoice, TUTOR_TYPES, tutorVoices, voiceGender, type MyTutor, type TutorType } from "@/lib/tutors/myTutors";
import { hasReadyPeople, HELLO, loadReady, readyPeople, type Ready } from "@/lib/tutors/ready";
import { useTutors } from "@/lib/tutors/useTutors";

export type MakerStep = "type" | "own" | "job" | "who" | "traits" | "manner" | "voice" | "name" | "about";

const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

/** 상대에 어울리는 목소리 하나 — 성별이 정해진 상대(어머니·아들 등)는 그 성별로. */
function voiceFor(lang: string, role: string): string {
  const gender = /여자|어머니|엄마|딸|할머니/.test(role) ? "f" : /남자|아버지|아빠|아들|할아버지/.test(role) ? "m" : null;
  return any(tutorVoices(lang).filter((one) => !gender || one.gender === gender)).id;
}

function randomTraits(): Trait[] {
  const all = Object.keys(TRAITS) as Trait[];
  const first = any(all);
  const second = any(all.filter((one) => one !== first && !(first === "talkative" && one === "quiet") && !(first === "quiet" && one === "talkative")));
  return [first, second];
}

/**
 * 튜터 만들기 — 한 화면에 하나씩: 상대 유형 → 내 직업(직장·고객·면접관만) → 상대 → 성격 → 말투 → 목소리 → 이름·배경.
 * `only`면 그 항목만 바꾸고 저장한다(튜터 화면의 연필). 상대는 유형부터 다시 고른다.
 */
export function TutorMaker({ locale, lang, tutor, only, onClose, onSaved }: { locale: string; lang: LearningLanguageCode; tutor?: MyTutor; only?: MakerStep; onClose: () => void; onSaved: (tutor: MyTutor) => void }) {
  const t = tutorCopy(locale);
  const { isPremium } = usePremium();
  const taken = useTutors(lang).map((one) => one.name);
  const [draft, setDraft] = useState<MyTutor>(() => tutor ?? { ...baseTutor(lang), id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, name: "" });
  const [path, setPath] = useState<MakerStep[]>([only ?? "type"]);
  /** 직접 적은 글이 바뀌었으면 저장 전에 검사한다. */
  const [typed, setTyped] = useState(false);
  const [state, setState] = useState<"" | "busy" | "refused" | "offline">("");
  const [ready, setReady] = useState<Ready | null>(null);
  const useReady = hasReadyPeople(locale);
  useEffect(() => {
    if (!useReady) return;
    let gone = false;
    loadReady().then(
      (one) => !gone && setReady(one),
      () => !gone && setState("offline"),
    );
    return () => {
      gone = true;
    };
  }, [useReady]);
  useEffect(() => stopTts, []);

  const step = path.at(-1)!;
  const push = (next: MakerStep) => {
    setState("");
    setPath((list) => [...list, next]);
  };
  const back = () => {
    setState("");
    if (path.length > 1) setPath((list) => list.slice(0, -1));
    else onClose();
  };
  const finish = async (next: MyTutor, wrote = typed) => {
    if (wrote) {
      setState("busy");
      const answer = await checkTutor(next, isPremium);
      if (!answer.ok) return setState(answer.why);
    }
    // 다른 사람이 되면 그 전의 이야기는 이어지지 않는다.
    if (tutor && (tutor.role !== next.role || tutor.type !== next.type || tutor.me !== next.me || tutor.job !== next.job)) forgetTutor(next.id);
    saveTutor(next);
    onSaved(next);
  };
  const go = (next: MakerStep, value: MyTutor, wrote?: boolean) => {
    setDraft(value);
    if (wrote) setTyped(true);
    if (only) void finish(value, typed || wrote);
    else push(next);
  };
  const named = (value: MyTutor): MyTutor => ({ ...value, name: value.name || freshName(lang, voiceGender(value), taken) });

  const pickWho = (value: MyTutor, wrote?: boolean) => go("traits", only ? value : { ...value, voice: voiceFor(lang, value.role) }, wrote);
  const pickType = (type: TutorType) => {
    const next: MyTutor = type === draft.type ? { ...draft, me: "" } : { ...draft, type, me: "", job: undefined, role: "" };
    setDraft(next);
    push(asksJob(type) ? "job" : "who");
  };
  const groupsOf = (value: MyTutor) => (value.type ? (ready ? readyPeople(ready, value.type, value.job) : useReady ? [] : [{ group: "", people: peopleFor(value.type, locale) }]) : []);
  const pickJob = (job: string | undefined, wrote = false) => {
    const next = { ...draft, job };
    if (draft.type === "interview") return pickWho({ ...next, role: groupsOf(next)[0]?.people[0] ?? t.type_interview }, wrote);
    if (only && draft.role && groupsOf(next).some((group) => group.people.includes(draft.role))) return go("traits", next, wrote);
    setDraft(next);
    if (wrote) setTyped(true);
    push("who");
  };
  const random = () => {
    const left = { traits: 0, manner: 1, voice: 2 }[step as "traits" | "manner" | "voice"];
    const next: MyTutor = {
      ...draft,
      ...(left < 1 ? { traits: randomTraits() } : {}),
      ...(left < 2 ? { manner: any(Object.keys(MANNERS) as Manner[]) } : {}),
      voice: voiceFor(lang, draft.role),
      ...(lang === "en" ? { mood: any(["happy", "calm"] as const) } : {}),
    };
    setDraft(named(next));
    push("about");
  };

  const title = { type: t.type, own: t.who, job: draft.type === "interview" ? t.applyJob : t.job, who: t.who, traits: `${t.traits} ${draft.traits.length}/${MAX_TRAITS}`, manner: t.manner, voice: t.voice, name: t.name, about: only ? t.about : t.name }[step];
  const main = (next: MakerStep, value = draft) => (
    <BottomBar>
      <button type="button" data-tutor-next disabled={state === "busy"} onClick={() => go(next, value)} className={ACT_BUTTON}>
        {only ? t.save : t.next}
      </button>
    </BottomBar>
  );
  const rest = only ? null : (
    <button type="button" data-tutor-random onClick={random} className={INLINE_BUTTON}>
      {t.random}
    </button>
  );
  const write = (
    <button type="button" data-tutor-write onClick={() => push("own")} className={INLINE_BUTTON}>
      {t.write}
    </button>
  );
  const problem = state === "refused" || state === "offline" ? <p role="alert" className="text-chat text-bad">{t[state]}</p> : null;

  return (
    <FullScreenLayer>
      <Plain title={title} back={t.back} inner onBack={back}>
        {step === "type" ? (
          <>
            <div role="radiogroup" aria-label={t.type}>
              {TUTOR_TYPES.map((type) => (
                <ChoiceRow key={type} data-tutor-type={type} label={t[`type_${type}`]} on={draft.type === type} onClick={() => pickType(type)} />
              ))}
            </div>
            {write}
          </>
        ) : null}
        {step === "job" ? <JobStep key={draft.type} t={t} ready={ready} job={draft.job} onPick={pickJob} /> : null}
        {step === "who" ? (
          <>
            <div>{groupsOf(draft).map(({ group, people }) => {
              const rows = (
                <div role="radiogroup" aria-label={group || t.who}>
                  {people.map((role) => (
                    <ChoiceRow key={role} data-tutor-who label={role} on={draft.role === role} onClick={() => pickWho({ ...draft, role, me: "" })} />
                  ))}
                </div>
              );
              return group ? <Fold key={group} title={group} open={people.includes(draft.role)}>{rows}</Fold> : <div key="all">{rows}</div>;
            })}</div>
            {write}
          </>
        ) : null}
        {step === "own" ? <OwnStep t={t} draft={draft} busy={state === "busy"} save={Boolean(only)} onDone={(role, me) => pickWho({ ...draft, type: undefined, job: undefined, role, me }, true)} /> : null}
        {step === "traits" ? (
          <>
            <div>
              {(Object.keys(TRAITS) as Trait[]).map((id) => {
                const on = draft.traits.includes(id);
                return <CheckRow key={id} data-tutor-trait={id} label={t[`trait_${id}`]} on={on} onClick={() => (on || draft.traits.length < MAX_TRAITS) && setDraft({ ...draft, traits: on ? draft.traits.filter((one) => one !== id) : [...draft.traits, id] })} />;
              })}
            </div>
            {rest}
            {main("manner")}
          </>
        ) : null}
        {step === "manner" ? (
          <>
            <div role="radiogroup" aria-label={t.manner}>
              {(Object.keys(MANNERS) as Manner[]).map((id) => (
                <ChoiceRow key={id} data-tutor-manner={id} label={t[`manner_${id}`]} on={draft.manner === id} onClick={() => go("voice", { ...draft, manner: id })} />
              ))}
            </div>
            {rest}
          </>
        ) : null}
        {step === "voice" ? (
          <>
            <VoiceList t={t} draft={draft} onPick={(voice) => setDraft({ ...draft, voice })} />
            {lang === "en" ? <SegmentRow data-tutor-mood label={t.mood} value={draft.mood} options={(Object.keys(MOODS) as Mood[]).map((id) => ({ id, name: t[`mood_${id}`] }))} onPick={(mood) => setDraft({ ...draft, mood: mood === draft.mood ? undefined : mood })} /> : null}
            {rest}
            {main("about", only ? draft : named(draft))}
          </>
        ) : null}
        {step === "name" || step === "about" ? (
          <>
            {step === "name" || !only ? (
              <Field label={t.name}>
                <input data-tutor-name dir="auto" value={draft.name} maxLength={CAST_LIMITS.name} onChange={(event) => { setTyped(true); setDraft({ ...draft, name: event.target.value }); }} className={FIELD} />
              </Field>
            ) : null}
            {step === "about" ? (
              <Field label={t.about}>
                <textarea data-tutor-about dir="auto" rows={5} value={draft.about} maxLength={CAST_LIMITS.about} onChange={(event) => { setTyped(true); setDraft({ ...draft, about: event.target.value }); }} className={`${FIELD} py-3`} />
              </Field>
            ) : null}
            <BottomBar>
              <button type="button" data-tutor-save disabled={state === "busy"} onClick={() => void finish(named({ ...draft, name: draft.name.trim(), about: draft.about.trim() }))} className={ACT_BUTTON}>
                {t.save}
              </button>
            </BottomBar>
          </>
        ) : null}
        {problem}
      </Plain>
    </FullScreenLayer>
  );
}

const FIELD = "min-h-12 w-full rounded-xl bg-surface-raised px-3 text-chat text-ink outline-none focus-visible:ring-2 focus-visible:ring-info";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-note text-slate-400">
      {label}
      {children}
    </label>
  );
}

function Fold({ title, open, children }: { title: string; open: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 text-chat font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span dir="auto" className="min-w-0 flex-1">{title}</span>
        <LineIcon name="down" className="size-5 text-slate-400 group-open:rotate-180" />
      </summary>
      <div className="ps-4">{children}</div>
    </details>
  );
}

/** 내 직업 — 넣어 둔 목록(한국어 앱)에서 찾아 고르고, 없으면 적은 그대로. */
function JobStep({ t, ready, job, onPick }: { t: TutorCopy; ready: Ready | null; job?: string; onPick: (job: string | undefined, typed?: boolean) => void }) {
  const listed = ready?.jobs.some((one) => one.name === job);
  const [text, setText] = useState(listed ? "" : (job ?? ""));
  const find = text.trim();
  const row = (name: string) => <ChoiceRow key={name} data-tutor-job label={name} on={name === job} onClick={() => onPick(name)} />;
  const hits = ready && find ? ready.jobs.filter((one) => one.name.includes(find) || ready.groups[one.group]!.includes(find)) : [];
  const exact = hits.some((one) => one.name === find);
  return (
    <>
      <Field label={ready ? t.jobSearch : t.job}>
        <input data-tutor-job-text type={ready ? "search" : "text"} dir="auto" value={text} maxLength={CAST_LIMITS.me} onChange={(event) => setText(event.target.value)} className={FIELD} />
      </Field>
      {ready && !find ? <div>{ready.groups.map((group, index) => {
        const names = ready.jobs.filter((one) => one.group === index).map((one) => one.name);
        return <Fold key={group} title={group} open={Boolean(job && names.includes(job))}>{names.map(row)}</Fold>;
      })}</div> : <div>{hits.map((one) => row(one.name))}</div>}
      <button type="button" data-tutor-no-job onClick={() => onPick(undefined)} className={INLINE_BUTTON}>
        {t.none}
      </button>
      {find && !exact ? (
        <BottomBar>
          <button type="button" data-tutor-next onClick={() => onPick(find, true)} className={ACT_BUTTON}>
            {t.next}
          </button>
        </BottomBar>
      ) : null}
    </>
  );
}

function OwnStep({ t, draft, busy, save, onDone }: { t: TutorCopy; draft: MyTutor; busy: boolean; save: boolean; onDone: (role: string, me: string) => void }) {
  const [role, setRole] = useState(draft.type ? "" : draft.role);
  const [me, setMe] = useState(draft.me);
  return (
    <>
      <Field label={t.who}>
        <input data-tutor-own-who dir="auto" value={role} maxLength={CAST_LIMITS.role} onChange={(event) => setRole(event.target.value)} className={FIELD} />
      </Field>
      <Field label={t.me}>
        <input data-tutor-own-me dir="auto" value={me} maxLength={CAST_LIMITS.me} onChange={(event) => setMe(event.target.value)} className={FIELD} />
      </Field>
      <BottomBar>
        <button type="button" data-tutor-next disabled={busy || !role.trim()} onClick={() => onDone(role.trim(), me.trim())} className={ACT_BUTTON}>
          {save ? t.save : t.next}
        </button>
      </BottomBar>
    </>
  );
}

/** 목소리 이름 — 미국 · 높음처럼. 같은 이름이 둘이면 뒤에 차례. */
export function voiceLabels(t: TutorCopy, lang: string): { id: string; gender: "f" | "m"; name: string }[] {
  const base = tutorVoices(lang).map((one) => ({ ...one, name: one.place ? `${t[one.place]} · ${t[one.pitch!]}` : one.gender === "f" ? t.female : t.male }));
  return base.map((one, index) => {
    const same = base.filter((other) => other.gender === one.gender && other.name === one.name);
    return { id: one.id, gender: one.gender, name: same.length > 1 ? `${one.name} ${base.slice(0, index + 1).filter((other) => same.includes(other)).length}` : one.name };
  });
}

function VoiceList({ t, draft, onPick }: { t: TutorCopy; draft: MyTutor; onPick: (voice: string) => void }) {
  const tag = learningLanguageSpeechTag(draft.lang as LearningLanguageCode);
  const hello = draft.lang === "en" ? HELLO[draft.type ?? "own"] : (sentencesFor(draft.lang)[JUST_TALK_HELLO]?.text ?? "");
  const all = voiceLabels(t, draft.lang);
  const paired = all.length === 2;
  const row = (one: (typeof all)[number]) => (
    <ChoiceRow
      key={one.id}
      data-tutor-voice={one.id}
      label={one.name}
      on={draft.voice === one.id}
      onClick={() => onPick(one.id)}
      extra={<TTSButton text={hello} lang={tag} ariaLabel={`${t.preview} ${one.name}`} play={() => { stopTts(); return playTts(hello, tag, spokenVoice({ ...draft, voice: one.id })); }} />}
    />
  );
  if (paired) return <div role="radiogroup" aria-label={t.voice}>{all.map(row)}</div>;
  return (["f", "m"] as const).map((gender) => (
    <section key={gender}>
      <h2 className="text-note text-slate-400">{gender === "f" ? t.female : t.male}</h2>
      <div role="radiogroup" aria-label={gender === "f" ? t.female : t.male}>{all.filter((one) => one.gender === gender).map(row)}</div>
    </section>
  ));
}
