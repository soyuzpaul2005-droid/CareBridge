"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/types";

export type ReadAloudProblem = "unsupported" | "noBengaliVoice" | "failed";

/** Reads sentences aloud with the browser's own voices. Falls back to English when there is no Bengali voice. */
export function useReadAloud() {
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<ReadAloudProblem | null>(null);
  // Each start or stop gets a new number, so late events from an old readout are ignored.
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  /** Browsers load voices late; asking early means they are ready by the first tap. */
  const prepare = useCallback(() => {
    setProblem(null);
    if ("speechSynthesis" in window) window.speechSynthesis.getVoices();
  }, []);

  const speak = useCallback((text: Record<Lang, string[]>, lang: Lang) => {
    setProblem(null);
    if (!("speechSynthesis" in window)) return setProblem("unsupported");
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const id = ++run.current;
      const voices = synth.getVoices();
      const find = (code: string) => voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(code));
      const bengali = find("bn-in") ?? find("bn");
      const spoken: Lang = lang === "bn" && !bengali ? "en" : lang;
      if (spoken !== lang) setProblem("noBengaliVoice");
      const voice = spoken === "bn" ? bengali : (find("en-in") ?? find("en"));

      // One utterance per sentence: Chrome cuts off long ones.
      const lines = text[spoken];
      lines.forEach((line, i) => {
        const u = new SpeechSynthesisUtterance(line);
        if (voice) u.voice = voice;
        u.lang = voice?.lang ?? (spoken === "bn" ? "bn-IN" : "en-IN");
        u.rate = 0.88;
        u.onerror = () => {
          if (run.current !== id) return;
          run.current += 1;
          synth.cancel();
          setSpeaking(false);
          setProblem("failed");
        };
        if (i === lines.length - 1) u.onend = () => run.current === id && setSpeaking(false);
        synth.speak(u);
      });
      setSpeaking(true);
    } catch {
      setSpeaking(false);
      setProblem("failed");
    }
  }, []);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  return { speaking, problem, speak, stop, prepare };
}
