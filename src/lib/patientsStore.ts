import "server-only";

import crypto from "node:crypto";
import { DEMO_PATIENTS } from "@/data/demoPatients";
import { currentAccount } from "./accounts";
import { isAdminAuthenticated } from "./adminAuth";
import { CareBridgeError } from "./errors";
import { getMongoDb, hasMongoConfigured } from "./mongo";
import type { PatientProfile, PatientStorageKind, PatientSummary } from "./types";

interface PatientDoc {
  id: string;
  name: string;
  age?: number;
  sex?: "M" | "F" | "Other";
  bloodGroup?: string;
  photoDataUrl?: string;
  isDemo?: boolean;
  /** The account it belongs to. Patients added before accounts existed have none. */
  ownerId?: string;
  createdAt: string;
  updatedAt: string;
}

const globalPatients = globalThis as typeof globalThis & {
  __carebridgeMemoryPatients?: Map<string, PatientDoc>;
};
const memoryPatients = (globalPatients.__carebridgeMemoryPatients ??= new Map());

function toSummary(p: PatientProfile): PatientSummary {
  return {
    id: p.id,
    name: p.name,
    ...(p.age !== undefined ? { age: p.age } : {}),
    ...(p.sex !== undefined ? { sex: p.sex } : {}),
    ...(p.bloodGroup ? { bloodGroup: p.bloodGroup } : {}),
    ...(p.photoDataUrl ? { photoDataUrl: p.photoDataUrl } : {}),
    isDemo: Boolean(p.isDemo),
  };
}

function demoMap(): Map<string, PatientProfile> {
  const map = new Map<string, PatientProfile>();
  for (const p of DEMO_PATIENTS) {
    map.set(p.id, { ...p, isDemo: true });
  }
  return map;
}

function generatePatientId(): string {
  const n = crypto.randomInt(2000, 999999);
  return `CB-${n}`;
}

export function patientStorageKind(): PatientStorageKind {
  return hasMongoConfigured() ? "mongodb" : "memory";
}

/** Lists exactly the groups asked for. Whoever calls this decides who may see them. */
export async function listAllPatients(want: { ownerId?: string; demo?: boolean; unowned?: boolean }): Promise<PatientSummary[]> {
  const demo = demoMap();
  const db = await getMongoDb();
  let docs: PatientDoc[];

  if (db) {
    docs = await db
      .collection<PatientDoc>("patients")
      .find(
        want.ownerId ? { ownerId: want.ownerId } : want.unowned ? {} : { id: { $in: [...demo.keys()] } },
        { projection: { _id: 0 } },
      )
      .sort({ createdAt: -1 })
      .toArray();
  } else {
    docs = [...memoryPatients.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const realPatients: PatientSummary[] = [];
  const demoOverrides = new Map<string, PatientDoc>();

  for (const doc of docs) {
    if (demo.has(doc.id)) {
      demoOverrides.set(doc.id, doc);
    } else if (doc.ownerId ? doc.ownerId === want.ownerId : want.unowned) {
      realPatients.push(toSummary({ ...doc, isDemo: false }));
    }
  }

  if (!want.demo) {
    return realPatients;
  }

  const demoPatients = DEMO_PATIENTS.map((p) => {
    const ov = demoOverrides.get(p.id);
    if (!ov) return toSummary({ ...p, isDemo: true });
    return toSummary({
      ...p,
      ...(ov.photoDataUrl !== undefined ? { photoDataUrl: ov.photoDataUrl } : {}),
      isDemo: true,
    });
  });

  return [...realPatients, ...demoPatients];
}

async function findDoc(id: string): Promise<PatientDoc | null> {
  const db = await getMongoDb();
  if (db) return db.collection<PatientDoc>("patients").findOne({ id }, { projection: { _id: 0 } });
  return memoryPatients.get(id) ?? null;
}

/**
 * A patient the caller may use, or null. Every read and write of a record goes
 * through here: demo patients are open to all, an account's patients only to
 * that account, and patients without an owner only to the admin.
 */
export async function findPatientProfile(id: string): Promise<PatientProfile | null> {
  const demo = demoMap().get(id);
  const doc = await findDoc(id);
  if (doc && !demo) {
    const allowed = doc.ownerId ? (await currentAccount())?.id === doc.ownerId : await isAdminAuthenticated();
    if (!allowed) return null;
  }

  if (doc) {
    if (demo) {
      return {
        ...demo,
        ...(doc.photoDataUrl !== undefined ? { photoDataUrl: doc.photoDataUrl } : {}),
        isDemo: true,
      };
    }
    return {
      id: doc.id,
      name: doc.name,
      ...(doc.age !== undefined ? { age: doc.age } : {}),
      ...(doc.sex !== undefined ? { sex: doc.sex } : {}),
      ...(doc.bloodGroup ? { bloodGroup: doc.bloodGroup } : {}),
      ...(doc.photoDataUrl ? { photoDataUrl: doc.photoDataUrl } : {}),
      isDemo: false,
    };
  }

  return demo ?? null;
}

export async function createPatientRecord(input: {
  ownerId: string;
  id?: string;
  name: string;
  age?: number;
  sex?: "M" | "F" | "Other";
  bloodGroup?: string;
  photoDataUrl?: string;
}): Promise<PatientSummary> {
  const now = new Date().toISOString();
  const db = await getMongoDb();

  let id = input.id?.trim() || generatePatientId();
  if (!input.id) {
    // Retry once on rare collision.
    for (let i = 0; i < 4; i += 1) {
      if (!demoMap().has(id) && !(await findDoc(id))) break;
      id = generatePatientId();
    }
  } else if (demoMap().has(id) || (await findDoc(id))) {
    throw new CareBridgeError("conflict", `A patient with ID ${id} already exists.`);
  }

  const doc: PatientDoc = {
    id,
    name: input.name.trim(),
    ...(input.age !== undefined ? { age: input.age } : {}),
    ...(input.sex !== undefined ? { sex: input.sex } : {}),
    ...(input.bloodGroup ? { bloodGroup: input.bloodGroup } : {}),
    ...(input.photoDataUrl ? { photoDataUrl: input.photoDataUrl } : {}),
    isDemo: false,
    ownerId: input.ownerId,
    createdAt: now,
    updatedAt: now,
  };

  if (db) {
    try {
      await db.collection<PatientDoc>("patients").insertOne(doc);
    } catch (err) {
      const code = (err as { code?: number }).code;
      if (code === 11000) {
        throw new CareBridgeError("conflict", `A patient with ID ${id} already exists.`);
      }
      throw new CareBridgeError("memory_unavailable", "Could not save patient to MongoDB Atlas.");
    }
  } else {
    memoryPatients.set(id, doc);
  }

  return toSummary(doc);
}

export async function updatePatientRecord(
  id: string,
  patch: {
    name?: string;
    age?: number | null;
    sex?: "M" | "F" | "Other" | null;
    bloodGroup?: string | null;
    photoDataUrl?: string | null;
  },
): Promise<PatientSummary> {
  const current = await findPatientProfile(id);
  if (!current) {
    throw new CareBridgeError("not_found", `No patient ${id} in the directory.`);
  }

  if (current.isDemo && !(await isAdminAuthenticated())) {
    throw new CareBridgeError("consent_required", "Demo patients are shared by every visitor and cannot be changed.");
  }

  const now = new Date().toISOString();
  const next: PatientDoc = {
    id: current.id,
    name: patch.name !== undefined ? patch.name : current.name,
    age: patch.age === null ? undefined : patch.age !== undefined ? patch.age : current.age,
    sex: patch.sex === null ? undefined : patch.sex !== undefined ? patch.sex : current.sex,
    bloodGroup:
      patch.bloodGroup === null
        ? undefined
        : patch.bloodGroup !== undefined
          ? patch.bloodGroup
          : current.bloodGroup,
    photoDataUrl:
      patch.photoDataUrl === null
        ? undefined
        : patch.photoDataUrl !== undefined
          ? patch.photoDataUrl
          : current.photoDataUrl,
    isDemo: Boolean(current.isDemo),
    createdAt: now,
    updatedAt: now,
  };

  const db = await getMongoDb();
  if (db) {
    const $set: Partial<PatientDoc> = {
      id: next.id,
      name: next.name,
      isDemo: next.isDemo,
      updatedAt: now,
    };
    const $unset: Record<string, ""> = {};

    if (next.age !== undefined) $set.age = next.age;
    else $unset.age = "";
    if (next.sex !== undefined) $set.sex = next.sex;
    else $unset.sex = "";
    if (next.bloodGroup !== undefined) $set.bloodGroup = next.bloodGroup;
    else $unset.bloodGroup = "";
    if (next.photoDataUrl !== undefined) $set.photoDataUrl = next.photoDataUrl;
    else $unset.photoDataUrl = "";

    await db.collection<PatientDoc>("patients").updateOne(
      { id },
      {
        $set,
        ...(Object.keys($unset).length ? { $unset } : {}),
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );
  } else {
    memoryPatients.set(id, {
      ...next,
      ownerId: memoryPatients.get(id)?.ownerId,
      createdAt: memoryPatients.get(id)?.createdAt ?? now,
    });
  }

  return toSummary(next);
}

export async function deletePatientRecord(id: string): Promise<void> {
  const db = await getMongoDb();
  if (db) await db.collection<PatientDoc>("patients").deleteOne({ id });
  else memoryPatients.delete(id);
}
