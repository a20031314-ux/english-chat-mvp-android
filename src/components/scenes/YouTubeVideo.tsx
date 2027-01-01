"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { SceneVideoHandle } from "@/components/scenes/SceneParts";
import { RelayPlayer } from "@/components/videoLearning/relayPlayer";
import { loadYouTubeApi, type YtPlayer } from "@/components/videoLearning/VideoPlayer";
import { isIosApp } from "@/lib/platform";
import type { Span } from "@/lib/scenes/scenes";

const ENDED = 0;
const PLAYING = 1;

/**
 * YouTube에 있는 CC BY 영상 — SceneVideo와 같은 손잡이로 구간만 튼다. 내려받지 않고 YouTube 플레이어 그대로 쓰며, 플레이어 위에는 아무것도 얹지 않는다.
 * 재생이 막힌 영상이면 까닭은 플레이어가 보여 주고 대사는 그대로 읽을 수 있다. 플레이어를 못 불러왔을 때만 onFail.
 */
export function YouTubeVideo({ id, ref, onTime, onMore, onFail }: { id: string; ref: Ref<SceneVideoHandle>; onTime: (seconds: number) => void; onMore: () => void; onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YtPlayer | null>(null);
  const ready = useRef(false);
  /** 지금 틀 구간들. seek = 옮겨 가는 중인 곳 — 도착하기 전의 시간은 옛 자리라 보지 않는다. */
  const run = useRef<{ spans: Span[]; at: number; seek: number | null; since: number; onEnd?: () => void; again?: () => boolean } | null>(null);
  const stopped = useRef(0);
  const tell = useRef({ onTime, onMore, onFail });
  useEffect(() => {
    tell.current = { onTime, onMore, onFail };
  }, [onTime, onMore, onFail]);

  const go = useCallback((at: number) => {
    const now = run.current;
    if (!now || !ready.current) return;
    now.at = at;
    now.seek = now.spans[at]![0];
    now.since = Date.now();
    player.current?.seekTo(now.seek, true);
    player.current?.playVideo();
  }, []);
  useImperativeHandle(
    ref,
    () => ({
      play: (spans, onEnd, again) => {
        if (!spans.length) return;
        run.current = { spans, at: 0, seek: null, since: 0, onEnd, again };
        go(0);
      },
      pause: () => {
        if (ready.current) player.current?.pauseVideo();
      },
      time: () => (ready.current ? (player.current?.getCurrentTime() ?? 0) : 0),
    }),
    [go],
  );

  useEffect(() => {
    let live = true;
    // YouTube가 자리를 iframe으로 바꿔 끼우므로 React가 모르는 칸을 하나 만들어 준다.
    const seat = document.createElement("div");
    host.current!.replaceChildren(seat);
    const events = {
      onReady: () => {
        if (!live) return;
        ready.current = true;
        go(0);
      },
    };
    const open = async () => {
      // iOS 앱은 우리 https 페이지를 거쳐 띄운다(오류 153, relayPlayer.ts).
      if (isIosApp()) {
        player.current = new RelayPlayer(seat, { videoId: id, autoplay: false, events });
        return;
      }
      await loadYouTubeApi();
      if (!live) return;
      player.current = new window.YT!.Player(seat, { videoId: id, width: "100%", height: "100%", playerVars: { rel: 0, playsinline: 1, origin: window.location.origin, enablejsapi: 1, controls: 1 }, events });
    };
    open().catch(() => live && tell.current.onFail());

    const tick = () => {
      const node = player.current;
      if (!node || !ready.current) return;
      const state = node.getPlayerState();
      const time = node.getCurrentTime();
      const now = run.current;
      if (!now) {
        // 구간이 끝난 뒤 플레이어의 재생 버튼을 누르면 거기서부터 이어 본다.
        if (state === PLAYING && Date.now() - stopped.current > 800) tell.current.onMore();
        return;
      }
      if (now.seek !== null) {
        if (state !== PLAYING || (Math.abs(time - now.seek) > 1.5 && Date.now() - now.since < 5000)) return;
        now.seek = null;
      }
      if (state !== PLAYING && state !== ENDED) return;
      tell.current.onTime(time);
      if (time < now.spans[now.at]![1] && state !== ENDED) return;
      if (now.spans[now.at + 1]) go(now.at + 1);
      else if (now.again?.()) go(0);
      else {
        run.current = null;
        stopped.current = Date.now();
        node.pauseVideo();
        now.onEnd?.();
      }
    };
    const timer = setInterval(tick, 50);
    const away = () => {
      if (document.hidden && ready.current) player.current?.pauseVideo();
    };
    document.addEventListener("visibilitychange", away);
    return () => {
      live = false;
      ready.current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", away);
      try {
        player.current?.destroy();
      } catch {
        // 뜨기 전에 닫으면 치울 것이 없다.
      }
      player.current = null;
    };
  }, [id, go]);

  return <div ref={host} data-scene-youtube={id} className="relative aspect-video w-full overflow-hidden bg-black [&_iframe]:h-full [&_iframe]:w-full [&>div]:h-full" />;
}
