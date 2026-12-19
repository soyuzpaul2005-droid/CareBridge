import type { MemoryBackendKind, MemoryRecall } from "../types";

/**
 * Storage for patient memory spaces. One space per patient; nothing in one
 * space is visible from another. Implemented by Geniffy and by a local mock
 * with the same behaviour.
 */
export interface MemoryBackend {
  readonly kind: MemoryBackendKind;
  /** A file's exact text, or null when the space has no such file. */
  readFile(space: string, path: string): Promise<string | null>;
  /** Create or replace a file, kept exactly as sent. */
  writeFile(space: string, path: string, text: string, kind: string): Promise<void>;
  /** What the space holds that bears on a question, written out as text. */
  recall(space: string, question: string): Promise<MemoryRecall>;
  /** Say who the space is about, so health details about them are kept. */
  setPerson(space: string, name: string): Promise<void>;
  /** Erase the whole space. It cannot be undone. */
  forgetSpace(space: string): Promise<void>;
}

/** The answer when nothing stored bears on a question. */
export function nothingStored(question: string): MemoryRecall {
  return { text: `There is nothing stored about "${question}" yet.`, empty: true };
}
