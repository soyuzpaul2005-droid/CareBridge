import "server-only";

import { getMongoDb } from "@/lib/mongo";
import type {
  AuditLogEntry,
  DigiLockerPatientProfile,
  FamilyVault,
} from "./types";

const VAULTS_COLLECTION = "digilocker_vaults";
const SHARES_COLLECTION = "digilocker_shares";

interface VaultDoc extends FamilyVault {
  updatedAt: string;
}

interface ShareDoc {
  shareToken: string;
  vaultId: string;
  patientId: string;
  doctorSharing: boolean;
  shareExpiresAt?: string;
  updatedAt: string;
}

let indexesReady: Promise<void> | null = null;

async function ensureDigiLockerIndexes() {
  const db = await getMongoDb();
  if (!db) return null;
  if (!indexesReady) {
    indexesReady = Promise.all([
      db.collection(VAULTS_COLLECTION).createIndex({ vaultId: 1 }, { unique: true }),
      db.collection(SHARES_COLLECTION).createIndex({ shareToken: 1 }, { unique: true }),
      db.collection(SHARES_COLLECTION).createIndex({ vaultId: 1 }),
    ])
      .then(() => undefined)
      .catch((err) => {
        indexesReady = null;
        throw err;
      });
  }
  await indexesReady;
  return db;
}

export async function getVaultFromMongo(vaultId: string): Promise<{
  vault: FamilyVault | null;
  mongoAvailable: boolean;
}> {
  const db = await ensureDigiLockerIndexes();
  if (!db) return { vault: null, mongoAvailable: false };

  const doc = await db
    .collection<VaultDoc>(VAULTS_COLLECTION)
    .findOne({ vaultId }, { projection: { _id: 0, updatedAt: 0 } });
  return { vault: doc ?? null, mongoAvailable: true };
}

export async function saveVaultToMongo(vault: FamilyVault): Promise<{
  ok: boolean;
  mongoAvailable: boolean;
}> {
  const db = await ensureDigiLockerIndexes();
  if (!db) return { ok: false, mongoAvailable: false };

  const now = new Date().toISOString();
  await db.collection<VaultDoc>(VAULTS_COLLECTION).updateOne(
    { vaultId: vault.vaultId },
    {
      $set: {
        vaultId: vault.vaultId,
        caregiverName: vault.caregiverName,
        profiles: vault.profiles,
        auditLogs: vault.auditLogs.slice(0, 200),
        updatedAt: now,
      },
    },
    { upsert: true },
  );

  // Sync active QR share tokens so cross-device doctor scans always match latest consent.
  const activeTokens: string[] = [];
  for (const profile of vault.profiles) {
    const token = profile.consent.shareToken?.trim();
    if (!token) continue;
    activeTokens.push(token);
    await db.collection<ShareDoc>(SHARES_COLLECTION).updateOne(
      { shareToken: token },
      {
        $set: {
          shareToken: token,
          vaultId: vault.vaultId,
          patientId: profile.id,
          doctorSharing: Boolean(profile.consent.doctorSharing),
          shareExpiresAt: profile.consent.shareExpiresAt,
          updatedAt: now,
        },
      },
      { upsert: true },
    );
  }

  // Remove old tokens belonging to this vault that are no longer attached to any profile.
  await db.collection<ShareDoc>(SHARES_COLLECTION).deleteMany({
    vaultId: vault.vaultId,
    shareToken: { $nin: activeTokens },
  });

  return { ok: true, mongoAvailable: true };
}

export async function deleteVaultFromMongo(vaultId: string): Promise<void> {
  const db = await ensureDigiLockerIndexes();
  if (!db) return;
  await db.collection<ShareDoc>(SHARES_COLLECTION).deleteMany({ vaultId });
  await db.collection<VaultDoc>(VAULTS_COLLECTION).deleteOne({ vaultId });
}

export async function getBriefByShareTokenFromMongo(token: string): Promise<{
  status: "ok" | "expired" | "denied" | "not_found" | "unavailable";
  profile?: DigiLockerPatientProfile;
  shareExpiresAt?: string;
}> {
  const db = await ensureDigiLockerIndexes();
  if (!db) return { status: "unavailable" };

  const share = await db.collection<ShareDoc>(SHARES_COLLECTION).findOne({ shareToken: token });
  if (!share) return { status: "not_found" };
  if (!share.doctorSharing) return { status: "denied" };

  if (share.shareExpiresAt && new Date(share.shareExpiresAt).getTime() < Date.now()) {
    return { status: "expired" };
  }

  const vault = await db
    .collection<VaultDoc>(VAULTS_COLLECTION)
    .findOne({ vaultId: share.vaultId });
  const profile = vault?.profiles.find((p) => p.id === share.patientId);
  if (!vault || !profile) return { status: "not_found" };
  if (!profile.consent.doctorSharing) return { status: "denied" };

  const auditEntry: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    patientId: profile.id,
    who: "OPD Doctor (QR Scan)",
    when: new Date().toISOString(),
    action: "brief_viewed_qr",
    detail: "Opened 30-second Pre-Consultation Brief via QR token",
    consentTokenId: token,
  };

  await db.collection<VaultDoc>(VAULTS_COLLECTION).updateOne(
    { vaultId: vault.vaultId },
    {
      $push: {
        auditLogs: {
          $each: [auditEntry],
          $position: 0,
          $slice: 200,
        },
      },
      $set: { updatedAt: new Date().toISOString() },
    },
  );

  return {
    status: "ok",
    profile,
    shareExpiresAt: profile.consent.shareExpiresAt,
  };
}
