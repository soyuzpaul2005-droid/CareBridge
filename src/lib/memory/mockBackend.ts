// Local stand-in for Geniffy, used when no API key is set. Spaces live in
// server memory: they survive page reloads and reset when the server restarts.
// Recall is a simple keyword match over the stored text, where Geniffy
// matches by meaning.

import type { MemoryRecall } from "../types";
import { nothingStored, type MemoryBackend } from "./backend";

interface MockSpace {
  files: Map<string, string>;
  person?: string;
}

// Kept on globalThis so dev-server hot reloads do not wipe it.
const globalStore = globalThis as typeof globalThis & {
  __carebridgeMockSpaces?: Map<string, MockSpace>;
};
const spaces = (globalStore.__carebridgeMockSpaces ??= new Map());

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "has", "have", "was", "are", "her", "his", "patient",
  "today", "visit", "came", "comes", "about", "from", "this", "that", "since",
]);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/** Words match on their first five letters, so "kidney" finds "kidneys". */
function stem(word: string): string {
  return word.slice(0, 5);
}

export function createMockBackend(): MemoryBackend {
  function space(name: string): MockSpace {
    let s = spaces.get(name);
    if (!s) {
      s = { files: new Map() };
      spaces.set(name, s);
    }
    return s;
  }

  return {
    kind: "mock",

    async readFile(name, path) {
      return spaces.get(name)?.files.get(path) ?? null;
    },

    async writeFile(name, path, text) {
      space(name).files.set(path, text);
    },

    async recall(name, question): Promise<MemoryRecall> {
      const asked = new Set(words(question).map(stem));
      const stored = spaces.get(name);
      if (!stored || asked.size === 0) return nothingStored(question);

      const lines = [...stored.files.entries()]
        .filter(([path]) => path.endsWith(".md"))
        .flatMap(([, text]) => text.split("\n"))
        .filter((line) => line && !line.startsWith("#"));

      const scored = lines
        .map((line) => ({ line, score: new Set(words(line).map(stem).filter((w) => asked.has(w))).size }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 6);

      if (scored.length === 0) return nothingStored(question);
      return {
        text: scored.map((x) => `- ${x.line}`).join("\n"),
        empty: false,
      };
    },

    async setPerson(name, person) {
      space(name).person = person;
    },

    async forgetSpace(name) {
      spaces.delete(name);
    },
  };
}
