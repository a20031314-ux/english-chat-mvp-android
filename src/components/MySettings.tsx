"use client";

import { useEffect, useState } from "react";
import { AccountCard } from "@/components/account/AccountCard";
import { GoRow } from "@/components/Controls";
import { Plain } from "@/components/exam/opic/ExamParts";
import { FullScreenLayer } from "@/components/FullScreenLayer";
import { GoalCheck } from "@/components/home/GoalCheck";
import { AppLanguageRow } from "@/components/LanguagePick";
import { loadNotices, NoticePages } from "@/components/NoticeBoard";
import type { Locale, UICopy } from "@/lib/copy";
import { readGoals } from "@/lib/home/goals";
import type { NoticeItem } from "@/lib/noticeBoard";

/** 설정 — MY 오른쪽 위 톱니. 계정 · 앱 언어 · 학습 목표(첫 체크와 같은 두 화면) · 지난 공지. */
export function MySettings({ ui, locale, onLocale, onClose }: { ui: UICopy; locale: Locale; onLocale: (next: Locale) => void; onClose: () => void }) {
  const [open, setOpen] = useState<"goal" | "notices" | null>(null);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  useEffect(() => {
    let gone = false;
    loadNotices(locale).then((list) => gone || setNotices(list), () => undefined);
    return () => {
      gone = true;
    };
  }, [locale]);
  const close = () => setOpen(null);
  return (
    <FullScreenLayer>
      <Plain title={ui.settingsTitle} back={ui.guideClose} onBack={onClose}>
        <div data-my-settings className="flex flex-col">
          <AccountCard ui={ui} locale={locale} row />
          <AppLanguageRow ui={ui} locale={locale} onLocale={onLocale} />
          <GoRow data-my-row="goal" label={ui.goalTitle} onClick={() => setOpen("goal")} />
          {notices.length ? <GoRow data-my-row="notices" label={ui.noticeSection} onClick={() => setOpen("notices")} /> : null}
        </div>
      </Plain>
      {open === "goal" ? <GoalCheck ui={ui} start={readGoals()} onDone={close} onClose={close} /> : null}
      {open === "notices" ? <NoticePages ui={ui} locale={locale} notices={notices} onClose={close} /> : null}
    </FullScreenLayer>
  );
}
