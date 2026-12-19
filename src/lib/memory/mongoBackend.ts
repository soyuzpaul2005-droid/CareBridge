import "server-only";

import { CareBridgeError } from "../errors";
import { getMongoDb } from "../mongo";
import type { MemoryRecall } from "../types";
import { nothingStored, type MemoryBackend } from "./backend";

interface SpaceFileDoc {
  space: string;
  path: string;
  text: string;
  kind: string;
  updatedAt: string;
}

const PERSON_PATH = "__meta__person__";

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

function stem(word: string): string {
  return word.slice(0, 5);
}

async function collection() {
  const db = await getMongoDb();
  if (!db) {
    throw new CareBridgeError("memory_unavailable", "MONGODB_URI is not configured.");
  }
  return db.collection<SpaceFileDoc>("memory_spaces");
}

/**
 * MongoDB-backed storage for patient memory spaces when GENIFFY_API_KEY is
 * absent. Keeps records, summaries, and consent grants persistent across
 * restarts and serverless cold starts.
 */
export function createMongoBackend(): MemoryBackend {
  return {
    kind: "mongo",

    async readFile(space, path) {
      const col = await collection();
      const doc = await col.findOne({ space, path }, { projection: { _id: 0, text: 1 } });
      return doc?.text ?? null;
    },

    async writeFile(space, path, text, kind) {
      const col = await collection();
      await col.updateOne(
        { space, path },
        { $set: { space, path, text, kind, updatedAt: new Date().toISOString() } },
        { upsert: true },
      );
    },

    async recall(space, question): Promise<MemoryRecall> {
      const asked = new Set(words(question).map(stem));
      if (asked.size === 0) return nothingStored(question);

      const col = await collection();
      const docs = await col
        .find({ space, path: { $regex: /\.md$/ } }, { projection: { _id: 0, text: 1 } })
        .toArray();

      const lines = docs
        .flatMap((d) => d.text.split("\n"))
        .filter((line) => line && !line.startsWith("#"));

      const scored = lines
        .map((line) => ({
          line,
          score: new Set(words(line).map(stem).filter((w) => asked.has(w))).size,
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 6);

      if (scored.length === 0) return nothingStored(question);
      return {
        text: scored.map((x) => `- ${x.line}`).join("\n"),
        empty: false,
      };
    },

    async setPerson(space, name) {
      const col = await collection();
      await col.updateOne(
        { space, path: PERSON_PATH },
        { $set: { space, path: PERSON_PATH, text: name, kind: "person", updatedAt: new Date().toISOString() } },
        { upsert: true },
      );
    },

    async forgetSpace(space) {
      const col = await collection();
      await col.deleteMany({ space });
    },
  };
}
