import "server-only";

import { hasMongoConfigured } from "../mongo";
import type { MemoryBackend } from "./backend";
import { createGeniffyBackend } from "./geniffyBackend";
import { createMockBackend } from "./mockBackend";
import { createMongoBackend } from "./mongoBackend";

let backend: MemoryBackend | undefined;
let backendKey: string | undefined;

/**
 * Geniffy when GENIFFY_API_KEY is set, MongoDB Atlas when MONGODB_URI is set,
 * and the ephemeral local mock otherwise. GENIFFY_MODE=mock forces the mock.
 */
export function getMemoryBackend(): MemoryBackend {
  const apiKey = process.env.GENIFFY_API_KEY?.trim() ?? "";
  const forceMock = process.env.GENIFFY_MODE?.trim().toLowerCase() === "mock";
  const hasMongo = hasMongoConfigured();
  const key = forceMock ? "mock" : apiKey ? `geniffy:${apiKey.slice(-6)}` : hasMongo ? "mongo" : "mock";

  if (!backend || backendKey !== key) {
    backendKey = key;
    if (apiKey && !forceMock) {
      backend = createGeniffyBackend(apiKey);
    } else if (hasMongo && !forceMock) {
      backend = createMongoBackend();
    } else {
      backend = createMockBackend();
    }
  }
  return backend;
}

export type { MemoryBackend } from "./backend";
