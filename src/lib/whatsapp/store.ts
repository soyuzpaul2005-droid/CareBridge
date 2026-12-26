import "server-only";

// Small server-side records behind the WhatsApp vault: links, codes, PINs,
// one-time report links, the report index and the audit trail. Kept in MongoDB
// when it is configured, otherwise in memory (for local demos; a restart
// clears it).

import type { Collection, Db, Filter, OptionalUnlessRequiredId, WithId, WithoutId } from "mongodb";
import { getMongoDb } from "@/lib/mongo";

export interface Row {
  _id: string;
  /** The row is treated as gone after this, and MongoDB deletes it soon after. */
  expiresAt?: Date;
}

export interface Store<T extends Row> {
  find(match: Partial<T>, newest?: { by: keyof T & string; limit: number }): Promise<T[]>;
  get(id: string): Promise<T | null>;
  /** False when the id is already taken. */
  insert(row: T): Promise<boolean>;
  put(row: T): Promise<void>;
  /** Removes the row and returns it, so only one caller can ever have it. */
  take(id: string): Promise<T | null>;
  remove(match: Partial<T>): Promise<void>;
  /** Makes the matching rows exactly these, with no moment where they are missing. */
  replace(match: Partial<T>, rows: T[]): Promise<void>;
}

const isLive = (row: Row) => !row.expiresAt || row.expiresAt.getTime() > Date.now();

// ---------------------------------------------------------------------------
// MongoDB
// ---------------------------------------------------------------------------

function mongoStore<T extends Row>(collection: Collection<T>): Store<T> {
  // The rows are plain objects with a string _id; the driver's types cannot see that through T.
  const where = (match: Partial<T>) => match as Filter<T>;
  const live = (found: WithId<T> | null) => {
    const row = found as T | null;
    return row && isLive(row) ? row : null;
  };
  const byId = (id: string) => ({ _id: id }) as Filter<T>;
  return {
    async find(match, newest) {
      let cursor = collection.find(where(match));
      if (newest) cursor = cursor.sort({ [newest.by]: -1 }).limit(newest.limit);
      return ((await cursor.toArray()) as T[]).filter(isLive);
    },
    get: async (id) => live(await collection.findOne(byId(id))),
    async insert(row) {
      // An expired row can wait up to a minute for MongoDB to delete it.
      await collection.deleteOne({ _id: row._id, expiresAt: { $lte: new Date() } } as unknown as Filter<T>);
      try {
        await collection.insertOne(row as OptionalUnlessRequiredId<T>);
        return true;
      } catch (err) {
        if ((err as { code?: number }).code === 11000) return false;
        throw err;
      }
    },
    // The whole row is replaced, so nothing from an older one is left behind.
    async put(row) {
      await collection.replaceOne(byId(row._id), row as WithoutId<T>, { upsert: true });
    },
    take: async (id) => live(await collection.findOneAndDelete(byId(id))),
    async remove(match) {
      await collection.deleteMany(where(match));
    },
    async replace(match, rows) {
      if (rows.length) {
        await collection.bulkWrite(
          rows.map((row) => ({ replaceOne: { filter: byId(row._id), replacement: row as WithoutId<T>, upsert: true } })),
        );
      }
      await collection.deleteMany({ ...match, _id: { $nin: rows.map((r) => r._id) } } as unknown as Filter<T>);
    },
  };
}

// ---------------------------------------------------------------------------
// Memory
// ---------------------------------------------------------------------------

const memory = ((globalThis as typeof globalThis & { __carevaultRows?: Map<string, Map<string, Row>> }).__carevaultRows ??=
  new Map());

function memoryStore<T extends Row>(name: string): Store<T> {
  if (!memory.has(name)) memory.set(name, new Map());
  const rows = memory.get(name) as Map<string, T>;
  const fits = (row: T, match: Partial<T>) => Object.entries(match).every(([k, v]) => row[k as keyof T] === v);
  const all = (match: Partial<T>) => {
    for (const row of rows.values()) if (!isLive(row)) rows.delete(row._id);
    return [...rows.values()].filter((row) => fits(row, match));
  };
  return {
    async find(match, newest) {
      const found = all(match);
      if (newest) found.sort((a, b) => String(b[newest.by]).localeCompare(String(a[newest.by])));
      return structuredClone(newest ? found.slice(0, newest.limit) : found);
    },
    get: async (id) => structuredClone(all({ _id: id } as Partial<T>)[0] ?? null),
    async insert(row) {
      if (all({ _id: row._id } as Partial<T>).length) return false;
      rows.set(row._id, structuredClone(row));
      return true;
    },
    async put(row) {
      rows.set(row._id, structuredClone(row));
    },
    async take(id) {
      const row = all({ _id: id } as Partial<T>)[0] ?? null;
      rows.delete(id);
      return row;
    },
    async remove(match) {
      for (const row of all(match)) rows.delete(row._id);
    },
    async replace(match, next) {
      for (const row of all(match)) rows.delete(row._id);
      for (const row of next) rows.set(row._id, structuredClone(row));
    },
  };
}

// ---------------------------------------------------------------------------

const indexesReady = new Map<string, Promise<unknown>>();

/** Indexes are made once per server, the first time a collection is used. */
function ensureIndexes(db: Db, name: string, fields: string[]): Promise<unknown> {
  let ready = indexesReady.get(name);
  if (!ready) {
    const collection = db.collection(name);
    ready = Promise.all([
      collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      ...fields.map((f) => collection.createIndex({ [f]: 1 })),
    ]);
    indexesReady.set(name, ready);
    ready.catch(() => indexesReady.delete(name));
  }
  return ready;
}

/** @param fields Fields that rows are looked up by. */
export function store<T extends Row>(name: string, fields: string[] = []): Store<T> {
  const open = async (): Promise<Store<T>> => {
    const db = await getMongoDb();
    if (!db) return memoryStore<T>(name);
    await ensureIndexes(db, name, fields);
    return mongoStore(db.collection<T>(name, { ignoreUndefined: true }));
  };
  return {
    find: async (match, newest) => (await open()).find(match, newest),
    get: async (id) => (await open()).get(id),
    insert: async (row) => (await open()).insert(row),
    put: async (row) => (await open()).put(row),
    take: async (id) => (await open()).take(id),
    remove: async (match) => (await open()).remove(match),
    replace: async (match, rows) => (await open()).replace(match, rows),
  };
}
