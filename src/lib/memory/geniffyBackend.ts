import "server-only";

import {
  AuthenticationError,
  Geniffy,
  GeniffyError,
  NotFoundError,
} from "geniffy";
import { CareBridgeError } from "../errors";
import type { MemoryBackend } from "./backend";

/** Turn SDK failures into one error the API reports as 502. */
function unavailable(err: unknown): never {
  if (err instanceof AuthenticationError) {
    throw new CareBridgeError("memory_unavailable", "Geniffy rejected the API key. Check GENIFFY_API_KEY.");
  }
  if (err instanceof GeniffyError) {
    throw new CareBridgeError("memory_unavailable", `Geniffy: ${err.message}`);
  }
  throw err;
}

export function createGeniffyBackend(apiKey: string): MemoryBackend {
  const client = new Geniffy({ apiKey, integration: "carebridge/0.1.0" });

  return {
    kind: "geniffy",

    async readFile(space, path) {
      try {
        return (await client.space(space).files.get(path)).text;
      } catch (err) {
        if (err instanceof NotFoundError) return null;
        unavailable(err);
      }
    },

    async writeFile(space, path, text, kind) {
      try {
        await client.space(space).files.put(path, text, { labels: { app: "carebridge", kind } });
      } catch (err) {
        unavailable(err);
      }
    },

    async recall(space, question) {
      try {
        const result = await client.space(space).contextFull(question, { limit: 8 });
        return { text: result.context, empty: result.empty };
      } catch (err) {
        unavailable(err);
      }
    },

    async setPerson(space, name) {
      try {
        await client.space(space).setPerson(name, {
          about: "A patient. Their doctors' notes, medicines, allergies and test results are stored here.",
        });
      } catch (err) {
        unavailable(err);
      }
    },

    async forgetSpace(space) {
      try {
        await client.forgetSpace(space);
      } catch (err) {
        if (err instanceof NotFoundError) return; // Nothing was ever stored.
        unavailable(err);
      }
    },
  };
}
