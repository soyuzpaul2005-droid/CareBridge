import "server-only";

import { MongoClient, type Db } from "mongodb";
import { CareBridgeError } from "./errors";

const DEFAULT_DB_NAME = "carebridge";

const globalMongo = globalThis as typeof globalThis & {
  __carebridgeMongoPromise?: Promise<MongoClient>;
  __carebridgeMongoIndexesReady?: Promise<void>;
};

export function hasMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

function getDbName(): string {
  return process.env.MONGODB_DB?.trim() || DEFAULT_DB_NAME;
}

async function ensureIndexes(db: Db): Promise<void> {
  if (!globalMongo.__carebridgeMongoIndexesReady) {
    globalMongo.__carebridgeMongoIndexesReady = Promise.all([
      db.collection("patients").createIndex({ id: 1 }, { unique: true }),
      db.collection("memory_spaces").createIndex({ space: 1, path: 1 }, { unique: true }),
    ])
      .then(() => undefined)
      .catch((err) => {
        globalMongo.__carebridgeMongoIndexesReady = undefined;
        throw err;
      });
  }
  await globalMongo.__carebridgeMongoIndexesReady;
}

/**
 * Return the shared MongoDB database handle when MONGODB_URI is configured,
 * or null otherwise. Never prints or exposes the connection string.
 */
export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  try {
    if (!globalMongo.__carebridgeMongoPromise) {
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
      globalMongo.__carebridgeMongoPromise = client.connect().catch((err) => {
        globalMongo.__carebridgeMongoPromise = undefined;
        throw err;
      });
    }
    const client = await globalMongo.__carebridgeMongoPromise;
    const db = client.db(getDbName());
    await ensureIndexes(db);
    return db;
  } catch {
    throw new CareBridgeError(
      "memory_unavailable",
      "Could not connect to MongoDB Atlas. Check MONGODB_URI and network access.",
    );
  }
}
