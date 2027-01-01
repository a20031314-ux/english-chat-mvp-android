"use client";

import { noteSpot, takeSpotPart, touchSpot } from "@/lib/resumeSpot";
import { AiConsentGate } from "@/components/AiConsentGate";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { aiChatOpen } from "@/lib/aiChat";
import { useAiChatOpen } from "@/lib/useAiChatOpen";
import { warmUpAds } from "@/lib/ads";
import { entitlementHeaders } from "@/lib/billing/billingService";
import { ChatWindow } from "@/components/ChatWindow";
import { AppLanguageRow, FirstLanguagePick, LanguageSettingsButton } from "@/components/LanguagePick";
import { AccountCard, LearnsSync } from "@/components/account/AccountCard";
import { SharedText } from "@/components/SharedText";
import { ExpressionInsightProvider } from "@/components/ExpressionInsightProvider";
import { TAB_ICON_META } from "@/components/TabIcons";
import { deviceUiLocale, languagePickPending, subscribeLanguagePick } from "@/lib/firstLanguage";
import { UpdateNotice } from "@/components/UpdateNotice";
import { ShellUpdate } from "@/components/ShellUpdate";
import { WhatsNewSheet } from "@/components/WhatsNewSheet";
import { CallHost, hasRoleplay } from "@/components/CallHost";
import { LessonHost } from "@/components/studyMap/LessonHost";
import { ExamTab } from "@/components/exam/ExamTab";
import { MyTab } from "@/components/MyTab";
import { ReadingTab } from "@/components/reading/ReadingTab";
import { ScenesTab } from "@/components/scenes/ScenesTab";
import { hasExams } from "@/lib/exams";
import { SoloTalkTab } from "@/components/SoloTalkTab";
import { StudyMapTab } from "@/components/studyMap/StudyMapTab";
import { onAppIntent, sendAppIntent } from "@/lib/appIntents";
import { VideoLearningTab } from "@/components/videoLearning/VideoLearningTab";
import { BillingUiProvider, BillingOpenButton } from "@/components/BillingScreen";
import { GuideButton } from "@/components/GuideSheet";
import type { GuideGo } from "@/lib/guide/content";
import { NoticeLine, ReportsButton } from "@/components/NoticeBoard";
import { GoalCheck } from "@/components/home/GoalCheck";
import { HomeTab } from "@/components/home/HomeTab";
import { readGoals, subscribeGoals } from "@/lib/home/goals";
import { readEntryDoor } from "@/lib/doors";
import { FeedbackFixedSheet } from "@/components/FeedbackFixedSheet";
import { SuspendedNotice } from "@/components/SuspendedNotice";
import { RoomsScreen } from "@/components/rooms/RoomsScreen";
import { RandomScreen } from "@/components/rooms/RandomScreen";
import { PeopleTab } from "@/components/rooms/PeopleTab";
import { InviteWelcome } from "@/components/invite/InviteWelcome";
import { InviteNewsSheet } from "@/components/invite/InviteRewards";
import { requestGroup } from "@/lib/rooms/openDm";
import { MessagesTab } from "@/components/rooms/MessagesTab";
import { TutorList } from "@/components/tutor/TutorList";
import { useInbox } from "@/components/rooms/RoomDm";
import { useGroups } from "@/components/rooms/RoomGroups";
import { readCachedAccount, subscribeSession } from "@/lib/account/session";
import { readMiniRoom, subscribeMiniRoom } from "@/lib/rooms/miniRoom";
import { isIosApp, purchasesAvailable, socialFeaturesEnabled, voiceCallAvailable } from "@/lib/platform";
import { bottomTabs } from "@/lib/features";
import { guideOpen } from "@/lib/guideOpen";
import { useVideoOpen, videoOpen } from "@/lib/videoOpen";
import { LearningLanguageProvider, useLearningLanguage } from "@/contexts/LearningLanguageContext";
import { useUiCopy } from "@/hooks/useUiCopy";
import { APP_LOCALE_STORAGE_KEY, isLocale, readAppLocale, type Locale } from "@/lib/copy";
import {
  DEFAULT_LEARNING_LANGUAGE_CODE,
  isLearningLanguageCode,
  learningLanguageTextDir,
} from "@/lib/learningLanguages";

/** 방 입장 코드는 이 기기의 저장값이라 바뀌었다고 알려 주는 곳이 없다. */
const noSubscribe = () => () => {};

/**
 * 화면 id. `roleplay`(통화)는 2026-10-23부터 탭이 아니다 — 여기 남은 것은 옛 링크(`?screen=roleplay`)·사용법 장의 이름이라서다. `openTab("roleplay")`는 탭을 바꾸지 않고 `startCall`을 보내고, 통화는 `CallHost`가 띄운다.
 */
export type AppTab = "map" | "chat" | "roleplay" | "video" | "vocab" | "rooms" | "people" | "messages" | "talk" | "random" | "exam" | "log" | "scenes" | "reading" | "my";

const TABS: AppTab[] = ["map", "chat", "roleplay", "video", "vocab", "rooms", "people", "messages", "talk", "random", "exam", "log", "scenes", "reading", "my"];
/**
 * 하단 탭(사용자 2027-01-01): 영어는 홈(map) · 시험(exam) · 회화(talk) · 영상 학습(scenes) · 읽기(reading) · MY(my), 시험이 없는 언어는 홈 · 회화 · 기록(log) — lib/features.ts bottomTabs. 옛 영상 학습(video)은 남은 사람만(lib/videoOpen.ts), 영상 학습 맨 위 줄에서.
 * 회화는 튜터 목록·숙제·지난 통화(SoloTalkTab), 커뮤니티를 다시 열면 1:1·단체방까지 있는 대화 목록(MessagesTab).
 * AI 채팅은 회화 안에서 열리는 화면이라 하단에서는 회화가 켜져 보이고, 위에 "‹ 회화"가 생긴다.
 */
const PEOPLE_TABS: AppTab[] = ["people", "rooms", "messages", "random"];
/** 회화 탭 안에서 열리는 화면들: 하단에서는 "회화"가 켜져 보인다. */
const TALK_SCREENS: AppTab[] = ["talk", "messages", "chat", "roleplay"];

function isAppTab(value: string | null): value is AppTab {
  return TABS.includes(value as AppTab);
}

/** 옛 링크·다시 켠 자리의 화면. AI 채팅을 숨긴 동안(lib/aiChat.ts) 채팅으로 가던 것은 모두 회화로. */
function resolveTab(raw: string | null | undefined): AppTab {
  const tab = tabOfLink(raw);
  return tab === "chat" && !aiChatOpen() ? "talk" : tab;
}

function tabOfLink(raw: string | null | undefined): AppTab {
  // 첫 화면은 홈.
  if (!raw) return "map";
  if (raw === "home" || raw === "saved") return "chat";
  if (raw === "reports" || raw === "sessions" || raw === "monthly") return "chat";
  if (raw === "quiz" || raw === "explore") return "chat";
  // Retired tabs: web reading and study materials both fall back to chat.
  if (raw === "read" || raw === "web" || raw === "reader") return "chat";
  if (raw === "study" || raw === "materials" || raw === "library") return "chat";
  if (raw === "watch" || raw === "youtube") return "video";
  // 옛 단어장 링크: 기록 탭의 사전.
  if (raw === "vocab") return "log";
  // AI 통화는 탭이 아니다(2026-10-23): 옛 링크는 AI 대화로(마이크는 사람이 📞를 눌렀을 때만 연다).
  if (raw === "roleplay") return "chat";
  if (isAppTab(raw)) return raw;
  return "chat";
}

type HistoryState = { talkbankScreen?: AppTab };

function AppHomeInner({
  locale,
  setLocale,
}: {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}) {
  const [tab, setTab] = useState<AppTab>("map");
  const ui = useUiCopy(locale);
  const { targetLanguage } = useLearningLanguage();
  // Hidden rather than shown empty: only English has scenarios written, so a
  // learner of anything else would get a tab with nothing behind it.
  const roleplayAvailable = hasRoleplay(targetLanguage);
  const door = useSyncExternalStore(noSubscribe, readEntryDoor, () => null);
  // 처음 설치: 배울 언어를 고르기 전에는 앱 화면을 그리지 않는다(영어로 미리 불러오지 않게, lib/firstLanguage.ts).
  const pickPending = useSyncExternalStore(subscribeLanguagePick, languagePickPending, () => false);

  // Derived rather than synced back into state. Switching the target language
  // can pull the tab out from under the person standing on it — including via
  // ?screen=roleplay on a language that has none — and correcting that in an
  // effect would render the empty tab once before replacing it.
  // 예전 메시지 탭은 대화 목록이 됐다(링크·초대·새로워진 점이 아직 "messages"로 연다).
  // 말하는 방: 하단 탭. 커뮤니티를 숨긴 동안(`lib/community.ts`)과 iOS 1차엔 방·메시지를 통째로 끈다
  // (`lib/platform.ts`) — 그때는 탭도 ?screen=rooms도 채팅으로.
  const socialOn = useSyncExternalStore(noSubscribe, socialFeaturesEnabled, () => false);
  const examOn = hasExams(targetLanguage);
  const chatOpen = useAiChatOpen();
  const videoTab = useVideoOpen();
  // iOS 첫 출시에는 통화가 없다 — 채팅도 사람도 없으면 회화 탭에 열 것이 없어 탭째 없앤다(lib/platform.ts).
  const callsOn = useSyncExternalStore(noSubscribe, voiceCallAvailable, () => true);
  const talkOn = callsOn || socialOn || chatOpen;
  const tabHidden = (value: AppTab): boolean => {
    if (value === "talk" && !talkOn) return true;
    if (value === "roleplay" && !roleplayAvailable) return true;
    if (PEOPLE_TABS.includes(value) && !socialFeaturesEnabled()) return true;
    if ((value === "exam" || value === "scenes" || value === "reading" || value === "my") && !examOn) return true;
    if (value === "chat" && !chatOpen) return true;
    if (value === "video" && !videoTab) return true;
    // 시험이 있는 언어의 기록은 MY에(lib/exams.ts wordQuizOpen).
    if (value === "log" && examOn) return true;
    return false;
  };
  const shownTab: AppTab = tabHidden(tab) ? (tab === "exam" ? "map" : tab === "log" ? "my" : tab === "video" ? "scenes" : talkOn ? "talk" : "map") : tab === "messages" ? "talk" : tab;

  const miniRoom = useSyncExternalStore(subscribeMiniRoom, readMiniRoom, () => null);
  const signedIn = useSyncExternalStore(subscribeSession, () => readCachedAccount() !== null, () => false);
  // 메시지 목록과 안 읽음 수: 메시지 탭을 보는 동안은 8초, 아니면 30초마다(로그인했을 때만).
  const inbox = useInbox(socialOn && signedIn, shownTab === "talk" ? 8_000 : 30_000);
  // 단체방(받은 초대·안 읽음 포함)도 같은 배지에.
  const groups = useGroups(socialOn && signedIn, shownTab === "talk" ? 8_000 : 30_000);
  const messagesUnread = inbox.unread + groups.unread;
  // 하단에서 켜져 보일 칸: 채팅·통화는 대화 안의 화면, 옛 영상 학습은 영상 학습 안의 화면.
  const bottomTab: AppTab = TALK_SCREENS.includes(shownTab) ? "talk" : shownTab === "video" && examOn ? "scenes" : shownTab;
  // 영어는 위쪽 줄이 홈에만 — 나머지 탭은 화면 전체를 쓴다. 옛 영상 학습은 포인트를 쓰는 화면이라 그대로.
  // 요금제를 팔지 않는 앱(iOS 첫 출시)은 홈 위에 둘 것이 없다.
  const sellsPlans = useSyncExternalStore(noSubscribe, purchasesAvailable, () => true);
  const topBar = Boolean(door) || !examOn || (shownTab === "map" && sellsPlans) || shownTab === "video";
  // 첫 체크(영어의 홈에서 한 번, lib/home/goals.ts) — undefined는 이 폰을 아직 안 읽은 첫 그림.
  const goals = useSyncExternalStore(subscribeGoals, readGoals, () => undefined);

  // 광고(lib/ads.ts, 무료·안드로이드만): 첫 화면이 뜬 뒤 조용히 준비만 한다. 앱을 열 때·탭을 옮길 때 띄우는 광고는 없다(hub/app/ADS.md).
  useEffect(() => {
    const timer = window.setTimeout(() => void warmUpAds(), 8_000);
    return () => window.clearTimeout(timer);
  }, []);
  // 로그인했으면 시험 기록·내 스크립트를 계정과 맞춘다(lib/exam/sync.ts).
  useEffect(() => {
    let gone = false;
    let stop: (() => void) | undefined;
    void import("@/lib/exam/sync").then(({ watchExamRecords }) => {
      if (!gone) stop = watchExamRecords(entitlementHeaders);
    });
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  const insideTalk = shownTab === "chat";
  const talkLabel = socialOn ? ui.homeTabTalk : ui.homeTabSpeak;

  useEffect(() => {
    // iOS: 화면은 1배로 고정 — 글자가 16px보다 작은 입력칸을 누르면 WebKit이 확대하고
    // 돌아오지 않는다. 안드로이드는 손대지 않는다.
    if (!isIosApp()) return;
    const meta = document.querySelector('meta[name="viewport"]');
    meta?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no");
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = learningLanguageTextDir(locale);
  }, [locale]);

  // 지금 하단 탭을 이 폰에 남기고, 다른 앱으로 갈 때 시각을 새로(다시 켤 때 오래 떠났는지 재려고, lib/resumeSpot.ts).
  useEffect(() => {
    noteSpot({ tab });
  }, [tab]);
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") touchSpot();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get("screen") ?? params.get("tab");
      // 창구(lib/doors.ts)로 들어오면 그 창구의 첫 화면.
      // 앱을 나갔다 다시 켜면 마지막 하단 탭(lib/resumeSpot.ts, 2026-11-02) — 주소·창구가 정한 첫 화면이 앞선다.
      const resumeTab = takeSpotPart("tab");
      const initial = fromQuery
        ? resolveTab(fromQuery)
        : (readEntryDoor()?.start ?? resolveTab(resumeTab ?? null));
      // 옛 단어장 탭 링크: 기록 탭의 사전을 연다.
      if (fromQuery === "vocab") sendAppIntent("openNotes", { section: "words" });
      setTab(initial);
      window.history.replaceState(
        { talkbankScreen: initial } satisfies HistoryState,
        "",
      );
    } catch {
      // ignore
    }
  }, []);

  const syncUrl = useCallback((next: AppTab) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("tab");
      if (next === "chat") {
        url.searchParams.delete("screen");
      } else {
        url.searchParams.set("screen", next);
      }
      window.history.pushState(
        { talkbankScreen: next } satisfies HistoryState,
        "",
        url.toString(),
      );
    } catch {
      // ignore
    }
  }, []);

  const openTab = useCallback(
    (asked: AppTab) => {
      // 사람 기능이 없는 앱에서 옛 버튼·링크가 그 탭을 부르면 회화로(사용법에도 그 장이 없다).
      const closed = (PEOPLE_TABS.includes(asked) && !socialFeaturesEnabled()) || (asked === "chat" && !aiChatOpen());
      const requested: AppTab = closed ? "talk" : asked === "video" && !videoOpen() ? (hasExams(targetLanguage) ? "scenes" : "talk") : asked;
      // AI 통화는 탭이 아니다(2026-10-23): 📞·"통화 해보기"는 바로 통화(CallHost), 화면은 그대로.
      if (requested === "roleplay") {
        sendAppIntent("startCall", {});
        return;
      }
      // 단어장은 탭이 아니다: 기록 탭의 사전을 연다.
      const next: AppTab = requested === "vocab" ? "log" : requested;
      if (requested === "vocab") sendAppIntent("openNotes", { section: "words" });
      setTab(next);
      syncUrl(next);
    },
    [syncUrl, targetLanguage],
  );

  // The study map sends learners to the tab a topic is practised in.
  useEffect(() => onAppIntent("openTab", ({ tab: next }) => openTab(next)), [openTab]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const raw = (event.state as { talkbankScreen?: string } | null)
        ?.talkbankScreen;
      setTab(resolveTab(raw));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // 하단 탭 이름. 안에서 쓰는 id는 그대로 — map = 홈, talk = 회화, log = 기록(링크·신호·캡처가 이 이름으로 부른다).
  const labelOf: Partial<Record<AppTab, string>> = {
    map: ui.homeTabProfile,
    exam: ui.examTitle,
    scenes: ui.homeTabVideo,
    reading: ui.discoverTypeReading,
    talk: talkLabel,
    video: ui.homeTabVideo,
    log: ui.fillRecords,
    my: ui.homeTabMy,
    people: ui.homeTabPeople,
    rooms: ui.homeTabRooms,
    random: ui.homeTabRandom,
  };
  // 창구 모드(lib/doors.ts, 웹의 창구 주소): 하단은 그 창구의 탭만, 그 순서로. 아니면 lib/features.ts bottomTabs.
  const tabIds: AppTab[] = door ? door.tabs : bottomTabs({ social: socialOn, talk: talkOn, exam: examOn, video: videoTab });
  const shownItems = tabIds.filter((id) => !tabHidden(id)).map((id) => ({ id, label: labelOf[id] ?? "" }));
  // 창구 모드면 브라우저 탭·홈 화면 이름도 그 창구. Next가 머리말 제목을 다시 쓰면 다시 맞춘다.
  useEffect(() => {
    if (!door) return;
    const apply = () => {
      if (document.title !== door.name) document.title = door.name;
    };
    apply();
    const watcher = new MutationObserver(apply);
    watcher.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => watcher.disconnect();
  }, [door]);
  // 사용법(?): 대화 목록은 채팅 안내, 사람은 말하는 방 안내를 같이 쓴다.
  // 사용법 창: "?"는 지금 화면의 기능 칸으로 열고(GuideSheet SCREEN_CHAPTER), 묶음마다 "이 화면으로 가기".
  const guideGo: GuideGo[] = [
    ...(chatOpen ? (["chat"] as const) : []),
    ...(roleplayAvailable ? (["roleplay"] as const) : []),
    ...(videoTab ? (["video"] as const) : []),
    "map",
    ...(socialOn ? (["talk", "people", "rooms"] as const) : []),
  ];
  const goFromGuide = (go: GuideGo) => openTab(go === "notes" ? "log" : go);

  if (pickPending) {
    return (
      <>
        <AiConsentGate ui={ui} dir={learningLanguageTextDir(locale)} />
        <FirstLanguagePick ui={ui} locale={locale} onPicked={() => openTab("map")} />
      </>
    );
  }

  return (
    <BillingUiProvider locale={locale} ui={ui}>
    <AiConsentGate ui={ui} dir={learningLanguageTextDir(locale)} />
    {/* 로그인했으면 배울 언어를 프로필의 배우는 언어에 더한다(2026-10-31). */}
    <LearnsSync />
    <ExpressionInsightProvider locale={locale} ui={ui}>
      <SharedText locale={locale} ui={ui}>
          <div
            className="mx-auto flex h-[100dvh] w-full max-w-4xl flex-col bg-transparent"
            dir={learningLanguageTextDir(locale)}
            lang={locale}
          >
            {topBar ? <div data-app-chrome className="relative z-[60] flex shrink-0 flex-wrap items-center gap-2 overflow-visible border-b border-white/10 bg-[#050505]/80 px-3 py-1.5 backdrop-blur-md sm:px-4">
              {door ? (
                <span data-door={door.theme} className="me-1 text-body font-bold text-door-accent">
                  {door.name}
                </span>
              ) : null}
              {/* 배울 언어 국기 — 다른 언어를 숨긴 동안(lib/otherLanguages.ts)은 없다. 앱 언어는 계정 창(AppLanguageRow). */}
              <LanguageSettingsButton ui={ui} locale={locale} />
              <BillingOpenButton ui={ui} />
              {/* 사람 탭은 말하는 방의 일부라 사용법도 말하는 방 것을 연다. */}
              {guideOpen() ? <GuideButton ui={ui} locale={locale} tab={shownTab} availableGo={guideGo} onGo={goFromGuide} /> : null}
              {/* 영어는 계정·앱 언어·제보가 MY에 있다(MySettings). */}
              {examOn ? null : (
                <span className="ms-auto flex items-center">
                  <ReportsButton ui={ui} locale={locale} tab={shownTab} />
                  <AccountCard ui={ui} locale={locale} compact settings={<AppLanguageRow ui={ui} locale={locale} onLocale={setLocale} />} />
                </span>
              )}
            </div> : null}
            {examOn ? <AccountCard ui={ui} locale={locale} host /> : null}
            {/* Above everything, because it is about everything: this is the
                only way anyone gets told their build has to be replaced. */}
            <UpdateNotice ui={ui} locale={locale} />
            {/* 시험 앱 껍데기만: main이 새로 배포되면 다시 불러오기(ShellUpdate). */}
            <ShellUpdate ui={ui} />
            {/* Once, on the first launch after an update. */}
            <WhatsNewSheet ui={ui} locale={locale} onOpenTab={openTab} />
            {shownTab === "map" && goals !== undefined ? <NoticeLine ui={ui} locale={locale} /> : null}
            {/* 앱을 열 때 한 번: 내가 보낸 의견이 반영됐다는 소식(고치기 전·후 그림). */}
            <FeedbackFixedSheet locale={locale} />
            {/* 운영자가 사람 기능을 정지한 계정이 쓰려 할 때(lib/rooms/suspended.ts). */}
            <SuspendedNotice locale={locale} />
            <div
              className="relative z-0 min-h-0 flex-1 overflow-hidden p-2 pb-0 sm:p-4 sm:pb-0"
            >
              {chatOpen ? <div
                className={
                  shownTab === "chat"
                    ? "h-full"
                    : "pointer-events-none invisible absolute inset-0 -z-10 overflow-hidden opacity-0"
                }
                aria-hidden={shownTab !== "chat"}
              >
                <ChatWindow
                  tabMode
                  locale={locale}
                  back={insideTalk ? { label: talkLabel, unread: messagesUnread, onBack: () => openTab("talk") } : null}
                  onCall={roleplayAvailable ? () => openTab("roleplay") : null}
                  callLabel={ui.talkAiCall}
                />
              </div> : null}

              {videoTab ? <div
                className={
                  shownTab === "video"
                    ? "h-full"
                    : "pointer-events-none invisible absolute inset-0 -z-10 overflow-hidden opacity-0"
                }
                aria-hidden={shownTab !== "video"}
              >
                <VideoLearningTab
                  key={targetLanguage}
                  locale={locale}
                  ui={ui}
                  active={shownTab === "video"}
                />
              </div> : null}

              {shownTab === "map" && examOn && goals ? <HomeTab ui={ui} locale={locale} goals={goals} /> : null}
              {shownTab === "map" && examOn && goals === null ? <GoalCheck ui={ui} onDone={() => undefined} /> : null}

              {shownTab === "map" && !examOn ? (
                <StudyMapTab
                  key={`home-${targetLanguage}`}
                  view="home"
                  ui={ui}
                  locale={locale}
                  targetLanguage={targetLanguage}
                />
              ) : null}

              {shownTab === "log" ? (
                <StudyMapTab key={`log-${targetLanguage}`} view="log" ui={ui} locale={locale} targetLanguage={targetLanguage} />
              ) : null}

              {shownTab === "exam" ? <ExamTab ui={ui} locale={locale} /> : null}

              {shownTab === "scenes" ? <ScenesTab ui={ui} locale={locale} onOld={videoTab ? () => openTab("video") : undefined} /> : null}
              {shownTab === "reading" ? <ReadingTab ui={ui} locale={locale} /> : null}

              {shownTab === "my" ? <MyTab ui={ui} locale={locale} targetLanguage={targetLanguage} onLocale={setLocale} /> : null}

              {shownTab === "talk" && !socialOn ? (
                <SoloTalkTab
                  key={targetLanguage}
                  ui={ui}
                  locale={locale}
                  targetLanguage={targetLanguage}
                  canCall={roleplayAvailable}
                />
              ) : null}

              {shownTab === "talk" && socialOn ? (
                <MessagesTab
                  ui={ui}
                  locale={locale}
                  targetLanguage={targetLanguage}
                  threads={inbox.threads}
                  groups={groups.groups}
                  onGroupsChanged={groups.refresh}
                  onThreadsChanged={inbox.refresh}
                  title={ui.homeTabTalk}
                  top={
                    <TutorList ui={ui} locale={locale} language={targetLanguage} canCall={roleplayAvailable} />
                  }
                />
              ) : null}

              {shownTab === "people" && socialOn ? (
                <PeopleTab
                  ui={ui}
                  locale={locale}
                  targetLanguage={targetLanguage}
                  teams={groups.groups.filter((row) => row.group.team && !row.invite)}
                  canCall={roleplayAvailable}
                  onOpenGroup={(groupId) => {
                    openTab("talk");
                    requestGroup(groupId);
                  }}
                />
              ) : null}

              {shownTab === "random" && socialOn ? <RandomScreen ui={ui} locale={locale} targetLanguage={targetLanguage} /> : null}

              {/* 다른 탭에서도 떠 있어야 접어 둔 방이 끊기지 않는다(로비는 이 탭일 때만 그린다). */}
              {socialOn ? (
                <RoomsScreen ui={ui} locale={locale} targetLanguage={targetLanguage} visible={shownTab === "rooms"} />
              ) : null}
              {/* Stagebank item lessons, opened from anywhere when the learner is unsure (openLesson). */}
              <LessonHost ui={ui} locale={locale} />
              {/* AI 튜터와 통화: 어디서나 떠 있는 층(📞·오늘의 팩·지도의 말로 하기). */}
              <CallHost
                targetLanguage={targetLanguage}
                nativeLanguage={isLearningLanguageCode(locale) ? locale : DEFAULT_LEARNING_LANGUAGE_CODE}
                ui={ui}
                enabled={roleplayAvailable}
              />
              {/* 커뮤니티가 열려 있을 때만: 초대 링크로 열었을 때 한 번(설치 직후 첫 실행 포함). */}
              {/* 처음 설치면 기능 고르기를 마친 뒤에. */}
              {socialOn ? <InviteWelcome ui={ui} locale={locale} onOpenTab={openTab} /> : null}
              {/* 친구 초대 보상 소식(지급·단계 보상)을 앱을 열 때 한 번. 이때 서버가 사용한 날도 센다. */}
              {socialOn && signedIn ? <InviteNewsSheet ui={ui} locale={locale} /> : null}
            </div>

            {miniRoom ? (
              <div className="shrink-0 px-3 pb-1.5 pt-1">
                {/* 접어 둔 말하는 방: 누르면 방으로(연결·마이크는 그대로였다). */}
                <button
                  type="button"
                  onClick={miniRoom.open}
                  className="mx-auto flex w-full max-w-2xl items-center gap-2 rounded-2xl border border-emerald-400/40 bg-[#0c1a14] px-4 py-2.5 text-start"
                >
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-white" dir="auto">
                    🎙 {miniRoom.title}
                  </span>
                  <span className="shrink-0 text-xs text-emerald-200">{miniRoom.back}</span>
                </button>
              </div>
            ) : null}

            <nav
              data-app-chrome
              className="shrink-0 border-t border-white/10 bg-[#050505]/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-md"
              aria-label="Main"
            >
              <div className="mx-auto flex max-w-4xl gap-0.5">
                {shownItems.map((item) => {
                  const active = bottomTab === item.id;
                  const meta = TAB_ICON_META[item.id];
                  const Icon = meta.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openTab(item.id)}
                      aria-label={item.label}
                      title={item.label}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex min-h-[3rem] flex-1 basis-0 flex-col items-center justify-center rounded-xl px-1 py-1.5 transition ${
                        active ? meta.activeBg : meta.idleBg
                      }`}
                    >
                      {/* 아이콘만(사용자 2026-10-23) — 이름은 aria-label·title로만. */}
                      <Icon active={active} />
                      {item.id === "talk" && messagesUnread > 0 ? (
                        <span className="absolute end-[22%] top-1 min-w-[1.1rem] rounded-full bg-violet-500 px-1 text-center text-[10px] font-semibold leading-4 text-white">
                          {Math.min(messagesUnread, 99)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        </SharedText>
    </ExpressionInsightProvider>
    </BillingUiProvider>
  );
}

export function AppHome() {
  const [locale, setLocale] = useState<Locale>("ko");

  // The stored choice cannot be read during the first render. This page is
  // built ahead of time and shipped inside the APK, so the render that HTML
  // came from knew nothing about this reader; starting anywhere but "ko" here
  // would disagree with it and tear the hydration. It is read once the page
  // is alive instead.
  useEffect(() => {
    // 처음 설치는 앱 언어를 묻지 않고 기기 언어로(14개 중, 없으면 영어) — 배울 언어 고르기 화면도 그 언어로 뜬다.
    if (languagePickPending()) {
      const tags = typeof navigator === "undefined" ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
      const next = deviceUiLocale(tags, isLocale, "en" as Locale);
      setLocale(next);
      try {
        localStorage.setItem(APP_LOCALE_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return;
    }
    setLocale(readAppLocale());
  }, []);

  /**
   * Store the language when somebody picks one, and at no other moment.
   *
   * This used to be an effect that wrote `locale` whenever it changed, which
   * sounds like the same thing and is not: on the very first commit it wrote
   * the initial "ko" — and children run their effects before their parent, so
   * ChatWindow's copy of that effect wrote "ko" before the read above had even
   * run. The read then found the "ko" it had just written. Every start of the
   * app overwrote the language the learner had chosen, which is why setting
   * the app to Italian never survived closing it.
   */
  const chooseLocale = useCallback((next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem(APP_LOCALE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  return (
    <LearningLanguageProvider>
      <AppHomeInner locale={locale} setLocale={chooseLocale} />
    </LearningLanguageProvider>
  );
}
