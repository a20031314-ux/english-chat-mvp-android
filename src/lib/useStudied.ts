"use client";

import { useSyncExternalStore } from "react";
import { onStudied, studiedOn, studiedVersion } from "./studied.ts";

/** 학습한 때 읽기 — 학습하거나 계정에서 받으면 다시 그린다. `const studied = useStudied(); studied("clip", id)?.last` */
export function useStudied(): typeof studiedOn {
  useSyncExternalStore(onStudied, studiedVersion, () => 0);
  return studiedOn;
}
