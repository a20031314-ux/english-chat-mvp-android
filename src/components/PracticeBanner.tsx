"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useAdLayer } from "@/components/FullScreenLayer";
import { useKeyboardOpen } from "@/components/NativeAdSlot";
import { BANNER_HEIGHT, dropPracticeBanner, subscribeAdLayers, topAdLayer, wantPracticeBanner } from "@/lib/ads";
import { bannerRoom, type Room } from "@/lib/bannerRoom";
import { adsAvailable } from "@/lib/platform";

const LOOK_MS = 250;

/**
 * 문제 풀이 화면의 빈 아래쪽 배너(무료만). 글의 맨 끝에 두면 그 자리부터 화면 끝까지를 재서, 넉넉할 때만 배너를 띄운다(lib/bannerRoom.ts).
 * 다른 층이 덮거나 키보드가 올라오면 숨기고, 나가면 지운다. 시간을 재는 모의고사에는 쓰지 않는다.
 */
export function PracticeBanner({ questionKey }: { questionKey: string }) {
  const mark = useRef<HTMLDivElement>(null);
  const layer = useAdLayer();
  const top = useSyncExternalStore(subscribeAdLayers, topAdLayer, () => 0);
  const keyboard = useKeyboardOpen();
  const clear = top === layer && !keyboard;
  const room = useRef<Room | null>(null);
  useEffect(() => {
    if (!adsAvailable()) return;
    const look = () => {
      const box = mark.current?.closest<HTMLElement>("[data-exam-scroll]");
      if (!box) return;
      if (clear) room.current = bannerRoom(room.current, questionKey, { free: box.getBoundingClientRect().bottom - mark.current!.getBoundingClientRect().top, scrolls: box.scrollHeight > box.clientHeight + 1 }, BANNER_HEIGHT);
      wantPracticeBanner(clear && room.current?.on === true);
    };
    // 답하면 그 순간 [다음]이 생기니 글이 바뀔 때 바로 재고, 사진·글꼴처럼 늦게 커지는 것은 이따금 잰다.
    const box = mark.current?.closest<HTMLElement>("[data-exam-scroll]");
    const watch = new MutationObserver(look);
    if (box) watch.observe(box, { childList: true, subtree: true, characterData: true });
    const timer = window.setInterval(look, LOOK_MS);
    return () => {
      watch.disconnect();
      window.clearInterval(timer);
    };
  }, [questionKey, clear]);
  useEffect(() => dropPracticeBanner, []);
  return <div ref={mark} aria-hidden data-practice-banner className="-mt-4" />;
}
