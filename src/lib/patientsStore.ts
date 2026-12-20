import "server-only";

import crypto from "node:crypto";
import { DEMO_PATIENTS } from "@/data/demoPatients";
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

export async function listAllPatients(options?: { includeDemo?: boolean }): Promise<PatientSummary[]> {
  const demo = demoMap();
  const db = await getMongoDb();
  let docs: PatientDoc[];

  if (db) {
    docs = await db
      .collection<PatientDoc>("patients")
      .find({}, { projection: { _id: 0 } })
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
    } else {
      realPatients.push(toSummary({ ...doc, isDemo: false }));
    }
  }

  if (!options?.includeDemo) {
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

export async function findPatientProfile(id: string): Promise<PatientProfile | null> {
  const demo = demoMap().get(id);
  const db = await getMongoDb();
  let doc: PatientDoc | null = null;

  if (db) {
    doc = await db.collection<PatientDoc>("patients").findOne({ id }, { projection: { _id: 0 } });
  } else {
    doc = memoryPatients.get(id) ?? null;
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
      const existing = await findPatientProfile(id);
      if (!existing) break;
      id = generatePatientId();
    }
  } else if (await findPatientProfile(id)) {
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
      createdAt: memoryPatients.get(id)?.createdAt ?? now,
    });
  }

  return toSummary(next);
}
