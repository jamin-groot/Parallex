"use client";

import { useSyncExternalStore } from "react";

/** True when map screens use the stacked layout (panels below the map), matching the 1100 px breakpoint in globals.css. */
const QUERY = "(max-width: 1100px)";
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
export const useNarrow = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
