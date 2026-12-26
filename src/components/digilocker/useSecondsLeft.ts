"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/types";

/** Seconds until a moment (in milliseconds, like Date.now), counting down. 0 once it has passed. */
export function useSecondsLeft(until: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((until - now) / 1000));
}

/** "9:41", or "৯:৪১" in Bengali. */
export function clock(seconds: number, lang: Lang): string {
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return lang === "bn" ? text.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]) : text;
}
