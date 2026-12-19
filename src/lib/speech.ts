// The browser's Web Speech API (SpeechRecognition). TypeScript's DOM library
// does not describe it, so the parts used here are typed by hand.
// Chrome and Edge ship it as webkitSpeechRecognition and send the audio to
// their own speech service; Firefox has none.

export interface SpeechAlternative {
  readonly transcript: string;
  readonly confidence: number;
}

export interface SpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechAlternative;
}

export interface SpeechResultEvent extends Event {
  readonly resultIndex: number;
  readonly results: { readonly length: number; readonly [index: number]: SpeechResult };
}

export interface SpeechErrorEvent extends Event {
  /** e.g. not-allowed, no-speech, network, language-not-supported, aborted. */
  readonly error: string;
}

export interface SpeechRecognizer {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognizerConstructor = new () => SpeechRecognizer;

/** The browser's recognizer, or null where there is none (and on the server). */
export function speechRecognizer(): SpeechRecognizerConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognizerConstructor;
    webkitSpeechRecognition?: SpeechRecognizerConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Languages offered for dictation: Indian English and Bengali as spoken in India and Bangladesh. */
export const SPEECH_LANGS = [
  { code: "en-IN", label: "langEnIN" },
  { code: "bn-IN", label: "langBnIN" },
  { code: "bn-BD", label: "langBnBD" },
] as const;

export type SpeechLang = (typeof SPEECH_LANGS)[number]["code"];
