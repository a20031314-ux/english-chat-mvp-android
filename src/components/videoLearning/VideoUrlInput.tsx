"use client";

import { FormEvent, type ReactNode } from "react";
import type { UICopy } from "@/lib/copy";

export function VideoUrlInput({
  ui,
  value,
  error,
  left,
  onChange,
  onSubmit,
  library,
  children,
  allowImport = true,
}: {
  ui: UICopy;
  value: string;
  error: string | null;
  /** 남은 가져오기 포인트 한 줄(가져오기가 요금제에 든 사람만). */
  left?: string | null;
  onChange: (value: string) => void;
  onSubmit: () => void;
  library?: ReactNode;
  children?: ReactNode;
  /** false면 링크 붙여 가져오기(입력창·남은 포인트)를 빼고 라이브러리만(iOS 1차, platform.ts videoImportAvailable). */
  allowImport?: boolean;
}) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col px-4 py-10">
      <p className="text-center text-lg font-semibold text-white">
        {ui.videoLearnHeadline}
      </p>
      {library}
      {allowImport ? (
      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={ui.videoLearnUrlPlaceholder}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          className="w-full rounded-xl border border-white/15 bg-[#101010] px-3 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-white/40"
        />
        <button
          type="submit"
          className="w-full rounded-xl bg-[#e8e8e4] px-4 py-2.5 text-sm font-medium text-neutral-900 shadow-[0_0_16px_rgba(255,255,255,0.28)] hover:bg-[#f5f5f3]"
        >
          {ui.videoLearnLoad}
        </button>
        {left ? <p className="text-center text-caption text-slate-400">{left}</p> : null}
      </form>
      ) : null}
      {error ? (
        <p className="mt-3 text-center text-sm text-rose-300">{error}</p>
      ) : null}
      {children}
    </div>
  );
}
