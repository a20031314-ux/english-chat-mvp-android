"use client";

import { useMemo, useState } from "react";
import {
  INTEREST_IDS,
  INTERESTS_MAX,
  MEET_MODES,
  MEET_TIMES,
  LANGS_MAX,
  WORK_IDS,
  type ProfileFacts,
  type ProfileShow,
  type ShowKey,
} from "@/lib/account/profileFacts";
import { chipLabel, fillCount, profileCopy, seeInLanguage, type ProfileCopy } from "@/lib/account/profileCopy";
import type { ProfileBadges } from "@/lib/rooms/contribution";
import { SUPPORTED_LEARNING_LANGUAGES, isLearningLanguageCode, learningLanguageUiLabel } from "@/lib/learningLanguages";
import { offeredLanguages } from "@/lib/myLanguages";
import { COUNTRY_CODES, countryFlag, countryName } from "@/lib/account/countries";
import { RoomApiError, aiFailText, boardLike, sendThank, translateLine, type ThankTarget } from "@/lib/rooms/client";
import type { RoomCopy } from "@/lib/rooms/copy";
import { useLearningLanguageOptional } from "@/contexts/LearningLanguageContext";
import type { BoardPost } from "@/lib/rooms/board";

/**
 * 프로필 사실·칸·도움됐어요 화면 부품(hub/work/drafts/profile-2026-10-23.md, 서버는 1단계에 들어감).
 * 칸 이름·칩·스위치·상태만 보이고, 쓰는 법 설명은 사용법(?) 칸에만(hub/app/DESIGN.md "안내 글").
 */

function Chip({ label, on, disabled, onClick }: { label: string; on: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled && !on}
      onClick={onClick}
      className={`rounded-full px-3 py-1 text-caption disabled:opacity-40 ${
        on ? "bg-violet-500 text-white" : "border border-line text-slate-200 hover:bg-white/10"
      }`}
    >
      {label}
    </button>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <p className="flex justify-between text-caption text-slate-400">
        {title}
        {aside ? <span className="text-slate-500">{aside}</span> : null}
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function toggle<T extends string>(list: readonly T[], id: T, max: number): T[] {
  if (list.includes(id)) return list.filter((item) => item !== id);
  return list.length >= max ? [...list] : [...list, id];
}

/** 나에 대한 사실 고르기. `compact`면 로그인 직후 화면용(나라·모국어·할 수 있는 언어·관심사·대화 방식만 — 배우는 언어는 처음 실행에서 정함). */
export function FactsEditor({
  locale,
  facts,
  onChange,
  compact = false,
}: {
  locale: string;
  facts: ProfileFacts;
  onChange: (next: ProfileFacts) => void;
  compact?: boolean;
}) {
  const t = profileCopy(locale);
  const langs = SUPPORTED_LEARNING_LANGUAGES.map((language) => language.code);
  // 배우는 언어 칩은 고를 수 있는 언어만(다른 언어를 숨긴 동안 영어 + 이미 고른 것, lib/otherLanguages.ts).
  const [learnable] = useState(() => offeredLanguages([], [], facts.learns));
  // 나라 이름은 앱 언어로, 그 언어의 가나다(알파벳) 순.
  const countries = useMemo(() => {
    const collator = new Intl.Collator(locale);
    return COUNTRY_CODES.map((code) => ({ code, name: countryName(code, locale) })).sort((a, b) => collator.compare(a.name, b.name));
  }, [locale]);
  return (
    <div>
      <Section title={t.country}>
        <select
          value={facts.country ?? ""}
          onChange={(event) => onChange({ ...facts, country: event.target.value || null })}
          aria-label={t.country}
          className="w-full rounded-lg border border-line bg-surface-sunk px-3 py-2 text-body text-ink"
        >
          <option value="">{t.countryNone}</option>
          {countries.map(({ code, name }) => (
            <option key={code} value={code}>
              {countryFlag(code)} {name}
            </option>
          ))}
        </select>
      </Section>
      <Section title={t.native}>
        {langs.map((code) => (
          <Chip
            key={code}
            label={learningLanguageUiLabel(code, locale)}
            on={facts.native === code}
            onClick={() =>
              onChange({
                ...facts,
                native: facts.native === code ? null : code,
                speaks: facts.speaks.filter((item) => item !== code),
                learns: facts.learns.filter((item) => item !== code),
              })
            }
          />
        ))}
      </Section>
      {/* 할 수 있는 언어는 여러 개 — 로그인 직후 화면에도(2026-10-31, 사람끼리 짝을 찾는 데 쓴다). */}
      <Section title={t.speaks}>
        {langs
          .filter((code) => code !== facts.native)
          .map((code) => (
            <Chip
              key={code}
              label={learningLanguageUiLabel(code, locale)}
              on={facts.speaks.includes(code)}
              onClick={() => onChange({ ...facts, speaks: toggle(facts.speaks, code, LANGS_MAX) })}
            />
          ))}
      </Section>
      {/* 배우는 언어는 처음 실행에서 이미 골랐고 저절로 쌓인다(LearnsSync) — 소개 화면에서는 다시 묻지 않고 편집 시트에서만(2026-10-31). */}
      {!compact ? (
        <Section title={t.learns}>
          {learnable
            .filter((code) => code !== facts.native)
            .map((code) => (
              <Chip
                key={code}
                label={learningLanguageUiLabel(code, locale)}
                on={facts.learns.includes(code)}
                onClick={() => onChange({ ...facts, learns: toggle(facts.learns, code, LANGS_MAX) })}
              />
            ))}
        </Section>
      ) : null}
      <Section title={t.interests} aside={fillCount(t.interestsLimit, INTERESTS_MAX)}>
        {INTEREST_IDS.map((id) => (
          <Chip
            key={id}
            label={chipLabel(t, "i", id)}
            on={facts.interests.includes(id)}
            disabled={facts.interests.length >= INTERESTS_MAX}
            onClick={() => onChange({ ...facts, interests: toggle(facts.interests, id, INTERESTS_MAX) })}
          />
        ))}
      </Section>
      {!compact ? (
        <Section title={t.work}>
          {WORK_IDS.map((id) => (
            <Chip
              key={id}
              label={chipLabel(t, "w", id)}
              on={facts.work === id}
              onClick={() => onChange({ ...facts, work: facts.work === id ? null : id })}
            />
          ))}
        </Section>
      ) : null}
      <Section title={t.meet}>
        {MEET_MODES.map((id) => (
          <Chip
            key={id}
            label={chipLabel(t, "m", id)}
            on={facts.meetModes.includes(id)}
            onClick={() => onChange({ ...facts, meetModes: toggle(facts.meetModes, id, MEET_MODES.length) })}
          />
        ))}
      </Section>
      {!compact ? (
        <Section title={t.times}>
          {MEET_TIMES.map((id) => (
            <Chip
              key={id}
              label={chipLabel(t, "t", id)}
              on={facts.meetTimes.includes(id)}
              onClick={() => onChange({ ...facts, meetTimes: toggle(facts.meetTimes, id, MEET_TIMES.length) })}
            />
          ))}
        </Section>
      ) : null}
    </div>
  );
}

/** 프로필에 보일 칸 켬/끔. 사람 목록에서 숨기기도 같은 묶음에(있던 스위치를 옮김). 주제·표현 칸은 아직 화면이 없어 스위치도 없다. */
export function ShowToggles({
  locale,
  show,
  onShow,
  hidden,
  onHidden,
  hiddenLabel,
  receipts,
  onReceipts,
  receiptsLabel,
}: {
  locale: string;
  show: ProfileShow;
  onShow: (next: ProfileShow) => void;
  hidden?: boolean;
  onHidden?: (next: boolean) => void;
  hiddenLabel?: string;
  /** 1:1·단체방 읽음 표시(켬 = 체크). */
  receipts?: boolean;
  onReceipts?: (next: boolean) => void;
  receiptsLabel?: string;
}) {
  const t = profileCopy(locale);
  // 사람 기능이 없으면(onHidden 없음) 남에게 보이는 칸은 뜻이 없다 — 튜터가 관심사를 쓰는 것만 남긴다.
  const social = Boolean(onHidden);
  const all: [ShowKey, string][] = [
    ["help", t.showHelp],
    ["streak", t.showStreak],
    ["study", t.showStudy],
    ["goal", t.showGoal],
    ["maker", t.showMaker],
    ["posts", t.posts],
    ["follows", t.showFollows],
    ["tutor", t.showTutor],
  ];
  const rows = social ? all : all.filter(([key]) => key === "tutor");
  return (
    <div className="mt-5">
      {social ? <p className="text-caption text-slate-400">{t.showTitle}</p> : null}
      <div className="mt-1.5 divide-y divide-white/[0.06] rounded-xl border border-line">
        {rows.map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 px-3 py-2.5 text-note text-slate-200">
            <span className="min-w-0 flex-1">{label}</span>
            <input
              type="checkbox"
              checked={show[key]}
              onChange={(event) => onShow({ ...show, [key]: event.target.checked })}
              className="accent-white"
            />
          </label>
        ))}
        {onHidden && hiddenLabel ? (
          <label className="flex items-center gap-2 px-3 py-2.5 text-note text-slate-200">
            <span className="min-w-0 flex-1">{hiddenLabel}</span>
            <input type="checkbox" checked={hidden === true} onChange={(event) => onHidden(event.target.checked)} className="accent-white" />
          </label>
        ) : null}
        {onReceipts && receiptsLabel ? (
          <label className="flex items-center gap-2 px-3 py-2.5 text-note text-slate-200">
            <span className="min-w-0 flex-1">{receiptsLabel}</span>
            <input type="checkbox" checked={receipts !== false} onChange={(event) => onReceipts(event.target.checked)} className="accent-white" />
          </label>
        ) : null}
      </div>
    </div>
  );
}

function goalText(t: ProfileCopy, goal: { use: string | null; focus: string[] }): string {
  const parts = [goal.use ? chipLabel(t, "u", goal.use) : null, ...goal.focus.map((id) => chipLabel(t, "f", id))].filter(Boolean);
  return parts.length ? `🎯 ${parts.join(" · ")}` : "";
}

/**
 * 국적은 사진 모서리에 국기 하나 — 사진 옆 국기는 국적뿐이다(사용자 2026-10-31 "사진옆에 국적만, 학습 언어랑 구분").
 * 언어(모국어·쓰는 말·배우는 말)는 국기 없이 이름 칩으로만.
 */
export function CountryMark({ country, locale, small = false }: { country: string | null | undefined; locale: string; small?: boolean }) {
  if (!country) return null;
  const name = countryName(country, locale);
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      data-country-mark={country}
      className={`absolute -bottom-0.5 -start-0.5 flex items-center justify-center rounded-full border-2 border-canvas bg-surface leading-none ${
        small ? "h-5 w-5 text-meta" : "h-6 w-6 text-body"
      }`}
    >
      {countryFlag(country)}
    </span>
  );
}

/** 언어 이름 칩(국기 없음 — 국기는 국적에만). */
function LangFlagChip({ code, locale }: { code: string; locale: string }) {
  if (!isLearningLanguageCode(code)) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-1.5 py-0.5 text-slate-200">
      {learningLanguageUiLabel(code, locale)}
    </span>
  );
}

/** 남의 프로필 시트에 붙는 사실·칸(켠 것만 서버가 보냄). 아무것도 없으면 그리지 않는다. */
export function FactsView({
  locale,
  facts,
  badges,
  goal,
}: {
  locale: string;
  facts?: ProfileFacts;
  badges?: ProfileBadges;
  goal?: { use: string | null; focus: string[] };
}) {
  const t = profileCopy(locale);
  const lines: string[] = [];
  if (badges?.help) lines.push(fillCount(t.badgeHelp, badges.help.count) + (badges.help.lang ? ` · ${learningLanguageUiLabel(badges.help.lang, locale)}` : ""));
  if (badges?.streak) lines.push(fillCount(t.badgeWeek, badges.streak.week) + (badges.streak.run > 1 ? ` · ${fillCount(t.badgeRun, badges.streak.run)}` : ""));
  if (badges?.maker) lines.push(fillCount(t.badgeMaker, badges.maker.count));
  if (badges?.study) {
    const parts = [
      badges.study.frames ? fillCount(t.badgeFrames, badges.study.frames) : "",
      badges.study.lines ? fillCount(t.badgeLines, badges.study.lines) : "",
    ].filter(Boolean);
    if (parts.length) lines.push(parts.join(" · "));
  }
  const goalLine = goal ? goalText(t, goal) : "";
  if (goalLine) lines.push(goalLine);
  const langs = facts ? [facts.native, ...facts.speaks, ...facts.learns].filter((code): code is string => Boolean(code)) : [];
  const hasCountry = Boolean(facts?.country);
  const chips = facts ? [...facts.interests.map((id) => chipLabel(t, "i", id)), ...(facts.work ? [chipLabel(t, "w", facts.work)] : [])] : [];
  const meet = facts ? [...facts.meetModes.map((id) => chipLabel(t, "m", id)), ...facts.meetTimes.map((id) => chipLabel(t, "t", id))] : [];
  if (!lines.length && !langs.length && !chips.length && !meet.length && !hasCountry) return null;
  return (
    <div className="mt-3 space-y-2">
      {facts?.country ? (
        <p className="text-caption text-slate-300">
          <span className="text-slate-500">{t.country}</span>{" "}
          <span className="text-body" aria-hidden>
            {countryFlag(facts.country)}
          </span>{" "}
          {countryName(facts.country, locale)}
        </p>
      ) : null}
      {langs.length ? (
        <div className="flex flex-wrap items-center gap-1.5 text-caption text-slate-300">
          {facts?.native ? (
            <>
              <span className="text-slate-500">{t.native}</span>
              <LangFlagChip code={facts.native} locale={locale} />
            </>
          ) : null}
          {facts && facts.speaks.length ? (
            <>
              <span className="ms-1 text-slate-500">{t.speaks}</span>
              {facts.speaks.map((code) => (
                <LangFlagChip key={code} code={code} locale={locale} />
              ))}
            </>
          ) : null}
          {facts && facts.learns.length ? (
            <>
              <span className="ms-1 text-slate-500">{t.learns}</span>
              {facts.learns.map((code) => (
                <LangFlagChip key={code} code={code} locale={locale} />
              ))}
            </>
          ) : null}
        </div>
      ) : null}
      {chips.length ? (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((label) => (
            <span key={label} className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-caption text-slate-200">
              {label}
            </span>
          ))}
        </div>
      ) : null}
      {meet.length ? <p className="text-caption text-slate-400">{t.meet} · {meet.join(", ")}</p> : null}
      {lines.length ? (
        <div className="flex flex-wrap gap-1.5">
          {lines.map((line) => (
            <span key={line} className="rounded-lg border border-line px-2 py-0.5 text-caption text-slate-200">
              {line}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* 이 실행 동안 누른 답(같은 화면에 다시 그려도 "전했어요"로). 서버가 진짜 중복을 막는다. */
const thankedHere = new Set<string>();
const keyOf = (target: ThankTarget) =>
  target.kind === "board" ? `b:${target.postId}:${target.commentId}` : `${target.kind}:${target.kind === "room" ? target.roomId : target.threadId}:${target.seq}`;

/** 답 아래 "도움됐어요" — 질문한 사람에게만 그린다(부르는 쪽이 정함). */
export function ThankButton({ locale, target, learn }: { locale: string; target: ThankTarget; learn: string }) {
  const t = profileCopy(locale);
  const key = keyOf(target);
  const [state, setState] = useState<"idle" | "busy" | "sent" | "today" | "failed">(() => (thankedHere.has(key) ? "sent" : "idle"));
  const send = async () => {
    if (state === "busy" || state === "sent") return;
    setState("busy");
    try {
      await sendThank(target, learn);
      thankedHere.add(key);
      setState("sent");
    } catch (error) {
      const code = error instanceof RoomApiError ? error.code : "";
      if (code === "ALREADY") {
        thankedHere.add(key);
        setState("sent");
      } else setState(code === "TODAY" ? "today" : "failed");
    }
  };
  if (state === "sent") return <span className="mt-1 inline-block text-meta text-emerald-300">{t.thanked}</span>;
  return (
    <span className="mt-1 inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void send()}
        disabled={state === "busy" || state === "today"}
        className="rounded-full border border-amber-300/50 px-2.5 py-0.5 text-meta text-amber-100 hover:bg-amber-300/10 disabled:opacity-50"
      >
        {t.thank}
      </button>
      {state === "today" ? <span className="text-meta text-slate-500">{t.thankToday}</span> : null}
      {state === "failed" ? <span className="text-meta text-rose-300">{t.thankFailed}</span> : null}
    </span>
  );
}

/** 게시글 좋아요(♥ 수). 누르면 바로 바뀌고, 서버 답으로 맞춘다(실패하면 되돌림). */
export function LikeButton({
  locale,
  postId,
  likes,
  liked,
  onChange,
}: {
  locale: string;
  postId: string;
  likes: number;
  liked: boolean;
  onChange?: (next: { likes: number; liked: boolean }) => void;
}) {
  const t = profileCopy(locale);
  const [state, setState] = useState({ likes, liked });
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (busy) return;
    const before = state;
    const optimistic = { liked: !state.liked, likes: Math.max(0, state.likes + (state.liked ? -1 : 1)) };
    setState(optimistic);
    setBusy(true);
    try {
      const { like } = await boardLike(postId, optimistic.liked);
      setState(like);
      onChange?.(like);
    } catch {
      setState(before);
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      aria-pressed={state.liked}
      aria-label={t.like}
      onClick={() => void toggle()}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-meta ${state.liked ? "text-bad" : "text-slate-400 hover:text-slate-200"}`}
    >
      <span aria-hidden>{state.liked ? "♥" : "♡"}</span>
      <span>{state.likes}</span>
    </button>
  );
}

/** 프로필 시트의 올린 글(최근 5개). 누르면 글 전체가 펼쳐지고, 좋아요는 그 자리에서. */
export function ProfilePosts({ t: roomT, locale, posts }: { t: RoomCopy; locale: string; posts?: BoardPost[] }) {
  const t = profileCopy(locale);
  const [open, setOpen] = useState<string | null>(null);
  if (!posts?.length) return null;
  const when = (at: number) => new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(at);
  return (
    <div className="mt-3">
      <p className="text-caption text-slate-400">{t.posts}</p>
      <ul className="mt-1.5 space-y-1.5">
        {posts.map((post) => (
          <li key={post.id} className="rounded-xl bg-white/[0.04] px-3 py-2">
            <button type="button" onClick={() => setOpen((id) => (id === post.id ? null : post.id))} className="block w-full text-start">
              <span dir="auto" className={`block whitespace-pre-wrap text-note text-ink ${open === post.id ? "" : "line-clamp-2"}`}>
                {post.text || (post.images?.length ? `📷 ${post.images.length}` : "")}
              </span>
            </button>
            {post.text ? <TranslateToggle t={roomT} locale={locale} text={post.text} language={post.language} /> : null}
            <span className="mt-1 flex items-center gap-2 text-meta text-slate-500">
              <LikeButton locale={locale} postId={post.id} likes={post.likes ?? 0} liked={post.liked === true} />
              <span>💬 {post.comments}</span>
              {post.images?.length && post.text ? <span>📷 {post.images.length}</span> : null}
              <span className="ms-auto">{when(post.at)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * 남이 직접 쓴 글(자기소개·올린 글)을 내 앱 언어로 — 게시판의 "내 언어로 보기"와 같은 버튼·같은 번역(AI 도움 한도에 들어감).
 * `language`를 알면(글을 쓸 때의 언어) 앱 언어와 같을 때 버튼을 숨긴다. 다시 누르면 접는다.
 */
export function TranslateToggle({ t, locale, text, language }: { t: RoomCopy; locale: string; text: string; language?: string }) {
  const targetLanguage = useLearningLanguageOptional()?.targetLanguage ?? "en";
  const [shown, setShown] = useState<string | null>(null);
  if (!text.trim() || language === locale) return null;
  const toggle = async () => {
    if (shown !== null) {
      setShown(null);
      return;
    }
    setShown(t.translating);
    const value = await translateLine({ text, context: [], locale, targetLanguage }).catch((error: unknown) => aiFailText(t, error));
    setShown(value || t.translateFailed);
  };
  return (
    <span className="block">
      <button type="button" onClick={() => void toggle()} className="mt-1 text-caption text-info">
        {seeInLanguage(locale)}
      </button>
      {shown !== null ? <span className="mt-1 block whitespace-pre-wrap text-note text-slate-300">{shown}</span> : null}
    </span>
  );
}
