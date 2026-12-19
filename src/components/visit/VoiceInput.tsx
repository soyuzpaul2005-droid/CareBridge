"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type Dispatch, type SetStateAction } from "react";
import { ArrowRight, Info, Mic, MicOff, Sparkles, Square } from "lucide-react";
import type { TranslationKey } from "@/lib/i18n";
import { SPEECH_LANGS, speechRecognizer, type SpeechLang, type SpeechRecognizer } from "@/lib/speech";
import { useI18n } from "../LanguageProvider";

const ERROR_KEY: Record<string, TranslationKey> = {
  "not-allowed": "micDenied",
  "service-not-allowed": "micDenied",
  "audio-capture": "micDenied",
  "no-speech": "noSpeech",
  network: "speechNetwork",
  "language-not-supported": "speechLangUnsupported",
};

const noSubscribe = () => () => {};

interface VoiceInputProps {
  notes: string;
  setNotes: Dispatch<SetStateAction<string>>;
  /** Called the first time speech is added, so the visit is marked as dictated. */
  onDictated: () => void;
  onDone: () => void;
}

/** Dictate a visit note with the browser's speech recognition, in English or Bengali. */
export function VoiceInput({ notes, setNotes, onDictated, onDone }: VoiceInputProps) {
  const { lang, t } = useI18n();
  const ids = useId();
  // Known only in the browser; false while rendering on the server.
  const supported = useSyncExternalStore(noSubscribe, () => speechRecognizer() !== null, () => false);
  const [speechLang, setSpeechLang] = useState<SpeechLang>(lang === "bn" ? "bn-IN" : "en-IN");
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<{ key: TranslationKey; code: string } | null>(null);
  const recognizer = useRef<SpeechRecognizer | null>(null);

  // Stop listening when the tab closes.
  useEffect(() => () => recognizer.current?.abort(), []);

  function start() {
    const Recognizer = speechRecognizer();
    if (!Recognizer) return;
    const rec = new Recognizer();
    rec.lang = speechLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      let spoken = "";
      let pending = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) spoken += result[0].transcript;
        else pending += result[0].transcript;
      }
      const text = spoken.trim();
      if (text) {
        setNotes((current) => (current.trim() ? `${current.trimEnd()} ${text}` : text));
        onDictated();
      }
      setInterim(pending.trim());
    };
    rec.onerror = (event) => {
      if (event.error === "aborted") return;
      setError({ key: ERROR_KEY[event.error] ?? "speechError", code: event.error });
    };
    rec.onend = () => {
      setListening(false);
      setInterim("");
      recognizer.current = null;
    };

    setError(null);
    recognizer.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch (err) {
      recognizer.current = null;
      setError({ key: "speechError", code: err instanceof Error ? err.name : "start" });
    }
  }

  const stop = () => recognizer.current?.stop();

  /** A TEST DATA line typed in for the speaker, for when there is no microphone. */
  function insertSample() {
    const text = t("voiceSampleText");
    setNotes((current) => (current.trim() ? `${current.trimEnd()} ${text}` : text));
    onDictated();
  }

  const sampleButton = (
    <button
      type="button"
      onClick={insertSample}
      disabled={listening}
      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800 disabled:opacity-50"
    >
      <Sparkles className="size-4" aria-hidden />
      {t("voiceSample")}
    </button>
  );

  if (!supported) {
    return (
      <div className="mt-4 space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-slate-300 bg-slate-50 p-4 text-slate-700">
          <MicOff className="mt-0.5 size-5 shrink-0 text-slate-500" aria-hidden />
          <p>{t("voiceUnsupported")}</p>
        </div>
        {sampleButton}
        {notes.trim() && (
          <>
            <p className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-3 text-slate-800">{notes}</p>
            <button
              type="button"
              onClick={onDone}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-4 py-2 font-semibold text-teal-800 hover:bg-teal-100"
            >
              {t("useInTextEntry")}
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-slate-800">{t("speechLang")}</span>
          <select
            value={speechLang}
            disabled={listening}
            onChange={(e) => setSpeechLang(e.target.value as SpeechLang)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 disabled:opacity-60"
          >
            {SPEECH_LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {t(l.label)} · {l.code}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={listening ? stop : start}
          aria-pressed={listening}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-3 font-bold text-white shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
            listening
              ? "bg-red-600 hover:bg-red-700 focus-visible:outline-red-600"
              : "bg-teal-700 hover:bg-teal-800 focus-visible:outline-teal-700"
          }`}
        >
          {listening ? <Square className="size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
          {listening ? t("stopDictation") : t("startDictation")}
        </button>

        {listening && (
          <span role="status" className="inline-flex items-center gap-2 text-sm font-semibold text-red-700">
            <span className="relative flex size-3">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex size-3 rounded-full bg-red-600" />
            </span>
            {t("listening")}
          </span>
        )}
        {sampleButton}
      </div>

      <div>
        <label htmlFor={`${ids}-transcript`} className="block text-sm font-semibold text-slate-800">
          {t("transcriptLabel")}
        </label>
        <textarea
          id={`${ids}-transcript`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={5}
          lang={speechLang}
          placeholder={t("notesPlaceholder")}
          className="mt-1 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
        />
        {interim && (
          <p aria-live="polite" className="mt-1 text-sm italic text-slate-500">
            {interim}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {t(error.key, { code: error.code })}
        </p>
      )}

      <p className="flex items-start gap-1.5 text-xs text-slate-500">
        <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        {t("voicePrivacy")}
      </p>

      <button
        type="button"
        onClick={() => {
          stop();
          onDone();
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 px-4 py-2 font-semibold text-teal-800 hover:bg-teal-100"
      >
        {t("useInTextEntry")}
        <ArrowRight className="size-4" aria-hidden />
      </button>
    </div>
  );
}
