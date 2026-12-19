import "server-only";

import type { MemoryBackend } from "./backend";
import { createGeniffyBackend } from "./geniffyBackend";
import { createMockBackend } from "./mockBackend";

let backend: MemoryBackend | undefined;

/**
 * Geniffy when GENIFFY_API_KEY is set (in .env.local), the local mock
 * otherwise. GENIFFY_MODE=mock forces the mock even with a key.
 */
export function getMemoryBackend(): MemoryBackend {
  if (!backend) {
    const apiKey = process.env.GENIFFY_API_KEY?.trim();
    const forceMock = process.env.GENIFFY_MODE?.trim().toLowerCase() === "mock";
    backend = apiKey && !forceMock ? createGeniffyBackend(apiKey) : createMockBackend();
  }
  return backend;
}

export type { MemoryBackend } from "./backend";
