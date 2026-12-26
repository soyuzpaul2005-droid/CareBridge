import { createSeedFamilyVault } from "@/data/digilockerSeed";
import type {
  AuditLogEntry,
  ConsentArtifact,
  DiagnosisEntry,
  DigiLockerPatientProfile,
  DocumentRecord,
  FamilyVault,
  LabVitalEntry,
  MedicationEntry,
  ShareTtlOption,
  VerifiedAllergy,
} from "./types";

const STORAGE_KEY = "carebridge_digilocker_vault_v1";
const VAULT_ID_KEY = "carebridge_digilocker_vault_id";
const ERASED_KEY = "carebridge_digilocker_erased_v1";

export function loadVault(): FamilyVault {
  if (typeof window === "undefined") {
    return createSeedFamilyVault();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedFamilyVault();
      const savedId = window.localStorage.getItem(VAULT_ID_KEY);
      if (savedId) seed.vaultId = savedId;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      window.localStorage.setItem(VAULT_ID_KEY, seed.vaultId);
      return seed;
    }
    const parsed = JSON.parse(raw) as FamilyVault;
    if (!parsed?.profiles?.length) throw new Error("invalid vault");
    return parsed;
  } catch {
    const seed = createSeedFamilyVault();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      window.localStorage.setItem(VAULT_ID_KEY, seed.vaultId);
    } catch {
      // Ignore storage quota errors
    }
    return seed;
  }
}

export function saveVault(vault: FamilyVault): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(vault));
    window.localStorage.setItem(VAULT_ID_KEY, vault.vaultId);
  } catch {
    // Ignore storage quota errors
  }
}

export function resetVault(keepVaultId?: string): FamilyVault {
  const seed = createSeedFamilyVault();
  if (keepVaultId && /^[a-zA-Z0-9_-]{3,80}$/.test(keepVaultId)) {
    seed.vaultId = keepVaultId;
  }
  saveVault(seed);
  return seed;
}

/** Keeps the photo or PDF of a report. Waits for the vault itself to be saved first. */
export async function saveReportFile(vault: FamilyVault, patientId: string, docId: string, dataUrl: string): Promise<void> {
  await lastSave;
  const res = await fetch("/api/digilocker/file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vaultId: vault.vaultId, patientId, docId, dataUrl }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

/** The signed-in person's own vault, or null when it is still empty. Throws when it cannot be read. */
export async function fetchAccountVault(vaultId: string): Promise<FamilyVault | null> {
  const res = await fetch(`/api/digilocker/vault?vaultId=${encodeURIComponent(vaultId)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return ((await res.json()) as { vault: FamilyVault | null }).vault;
}

export async function fetchRemoteVault(vaultId: string): Promise<{
  vault: FamilyVault | null;
  persisted: "mongo" | "local";
}> {
  try {
    const res = await fetch(
      `/api/digilocker/vault?vaultId=${encodeURIComponent(vaultId)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return { vault: null, persisted: "local" };
    const data = (await res.json()) as {
      vault?: FamilyVault | null;
      persisted?: "mongo" | "local";
    };
    return {
      vault: data.vault ?? null,
      persisted: data.persisted === "mongo" ? "mongo" : "local",
    };
  } catch {
    return { vault: null, persisted: "local" };
  }
}

// Patients whose WhatsApp link, PIN, photos and audit entries the server still
// has to erase. Kept until a save has gone through, so that deleting someone
// while offline is not forgotten.
type Erased = { vaultId: string; patientId: string };

function readErased(): Erased[] {
  try {
    return JSON.parse(window.localStorage.getItem(ERASED_KEY) ?? "[]") as Erased[];
  } catch {
    return [];
  }
}

function writeErased(list: Erased[]): void {
  try {
    window.localStorage.setItem(ERASED_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

let lastSave: Promise<"mongo" | "local"> = Promise.resolve("local");

/** Resolves when every save so far has finished, so the server is up to date. */
export const vaultSavesDone = () => lastSave;

/**
 * Saves the vault to the server. Saves go one after another, so an older copy
 * can never land on top of a newer one.
 * @param erasedPatientIds Patients who were just deleted or reset.
 */
export function syncVaultToRemote(vault: FamilyVault, erasedPatientIds: string[] = []): Promise<"mongo" | "local"> {
  const { vaultId } = vault;
  if (erasedPatientIds.length) {
    writeErased([...readErased(), ...erasedPatientIds.map((patientId) => ({ vaultId, patientId }))]);
  }
  lastSave = lastSave.then(() => putVault(vault, erasedPatientIds));
  return lastSave;
}

async function putVault(vault: FamilyVault, justErased: string[]): Promise<"mongo" | "local"> {
  const erasedPatientIds = [
    ...new Set([...justErased, ...readErased().filter((e) => e.vaultId === vault.vaultId).map((e) => e.patientId)]),
  ];
  try {
    const res = await fetch("/api/digilocker/vault", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ vault, erasedPatientIds }),
      // The next save waits for this one, so it must not hang.
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return "local";
    writeErased(readErased().filter((e) => e.vaultId !== vault.vaultId || !erasedPatientIds.includes(e.patientId)));
    const data = (await res.json()) as { ok?: boolean; persisted?: "mongo" | "local" };
    return data.ok ? "mongo" : "local";
  } catch {
    return "local";
  }
}

export async function fetchRemoteBrief(token: string): Promise<{
  status: "ok" | "expired" | "denied" | "not_found" | "unavailable";
  profile?: DigiLockerPatientProfile;
  shareExpiresAt?: string;
}> {
  try {
    const res = await fetch(`/api/digilocker/brief/${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    if (res.status === 410) return { status: "expired" };
    if (res.status === 403) return { status: "denied" };
    if (res.status === 404) return { status: "not_found" };
    if (!res.ok) return { status: "unavailable" };
    const data = (await res.json()) as {
      status: "ok" | "expired" | "denied" | "not_found" | "unavailable";
      profile?: DigiLockerPatientProfile;
      shareExpiresAt?: string;
    };
    return data;
  } catch {
    return { status: "unavailable" };
  }
}

function randomLetters(length: number): string {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (n) => letters[n % letters.length]).join("");
}

/** The id is all it takes to open a vault on another device, so it must be impossible to guess. */
export function generateNewVaultId(): string {
  const id = randomLetters(20);
  return `CB-FAMILY-${id.replace(/(.{5})(?=.)/g, "$1-")}`;
}

/**
 * A copy of a vault under a new id that nobody else knows. Doctor QR links and
 * the audit log stay with the old vault: a link shared from there must not open
 * this one.
 */
export function privateCopy(vault: FamilyVault): FamilyVault {
  return {
    ...vault,
    vaultId: generateNewVaultId(),
    profiles: vault.profiles.map((p) => ({
      ...p,
      consent: { ...p.consent, shareToken: undefined, shareTtl: undefined, shareExpiresAt: undefined },
    })),
    auditLogs: [],
  };
}

export function appendAudit(
  vault: FamilyVault,
  entry: Omit<AuditLogEntry, "id" | "when">,
): FamilyVault {
  const next: AuditLogEntry = {
    ...entry,
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    when: new Date().toISOString(),
  };
  return {
    ...vault,
    auditLogs: [next, ...vault.auditLogs].slice(0, 200),
  };
}

export function createShareToken(ttl: ShareTtlOption): {
  token: string;
  expiresAt: string;
} {
  const ms = ttl === "15m" ? 15 * 60 * 1000 : 24 * 60 * 60 * 1000;
  // The token is all it takes to read the brief, so it must be impossible to guess.
  const suffix = randomLetters(20);
  return {
    token: `CB-${ttl.toUpperCase()}-${suffix}`,
    expiresAt: new Date(Date.now() + ms).toISOString(),
  };
}

export function updateProfileConsent(
  vault: FamilyVault,
  patientId: string,
  patch: Partial<ConsentArtifact>,
  who: string,
  detail: string,
): FamilyVault {
  const updated: FamilyVault = {
    ...vault,
    profiles: vault.profiles.map((p) =>
      p.id === patientId
        ? {
            ...p,
            consent: {
              ...p.consent,
              ...patch,
              updatedAt: new Date().toISOString(),
            },
          }
        : p,
    ),
  };
  return appendAudit(updated, {
    patientId,
    who,
    action: "consent_updated",
    detail,
    consentTokenId: patch.shareToken,
  });
}

export function addProfileToVault(
  vault: FamilyVault,
  input: {
    name: string;
    nameBn?: string;
    age: number;
    sex: "M" | "F" | "Other";
    bloodGroup: string;
    city: string;
    relationship: DigiLockerPatientProfile["relationship"];
    abhaAddress?: string;
    caregiverPhone?: string;
    primaryHospitals: string[];
  },
): { vault: FamilyVault; newProfile: DigiLockerPatientProfile } {
  const now = new Date().toISOString();
  const id = `pat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const share = createShareToken("24h");
  const newProfile: DigiLockerPatientProfile = {
    id,
    name: input.name.trim(),
    nameBn: input.nameBn?.trim() || undefined,
    age: input.age,
    sex: input.sex,
    bloodGroup: input.bloodGroup.trim() || "Unknown",
    city: input.city.trim(),
    relationship: input.relationship,
    abhaAddress: input.abhaAddress?.trim() || undefined,
    caregiverPhone: input.caregiverPhone?.trim() || undefined,
    primaryHospitals: input.primaryHospitals,
    healthStatus: {
      activeDiagnoses: [],
      activeMedications: [],
      supersededMedications: [],
      verifiedAllergies: [],
      keyVitalsAndLabs: [],
      lastReconciledAt: now.slice(0, 10),
    },
    documents: [],
    consent: {
      patientId: id,
      coreStorage: true,
      doctorSharing: true,
      anonymizedAIImprovement: false,
      shareToken: share.token,
      shareTtl: "24h",
      shareExpiresAt: share.expiresAt,
      updatedAt: now,
    },
  };

  const nextVault = appendAudit(
    {
      ...vault,
      profiles: [...vault.profiles, newProfile],
    },
    {
      patientId: id,
      who: vault.caregiverName,
      action: "consent_updated",
      detail: `Created real patient profile for ${newProfile.name} (${newProfile.relationship})`,
      consentTokenId: share.token,
    },
  );
  return { vault: nextVault, newProfile };
}

export function removeProfileFromVault(
  vault: FamilyVault,
  patientId: string,
): FamilyVault {
  return {
    ...vault,
    profiles: vault.profiles.filter((p) => p.id !== patientId),
    auditLogs: vault.auditLogs.filter((l) => l.patientId !== patientId),
  };
}

export function stopMedicationInProfile(
  profile: DigiLockerPatientProfile,
  medicationId: string,
  reason = "Stopped by patient / caregiver",
): DigiLockerPatientProfile {
  const today = new Date().toISOString().slice(0, 10);
  const target = profile.healthStatus.activeMedications.find(
    (m) => m.id === medicationId,
  );
  if (!target) return profile;
  const stopped: MedicationEntry = {
    ...target,
    status: "stopped",
    supersededDate: today,
    supersededNote: reason,
  };
  return {
    ...profile,
    healthStatus: {
      ...profile.healthStatus,
      activeMedications: profile.healthStatus.activeMedications.filter(
        (m) => m.id !== medicationId,
      ),
      supersededMedications: [stopped, ...profile.healthStatus.supersededMedications],
      lastReconciledAt: today,
    },
  };
}

export function addDiagnosisToProfile(
  profile: DigiLockerPatientProfile,
  dx: Omit<DiagnosisEntry, "id">,
): DigiLockerPatientProfile {
  const entry: DiagnosisEntry = {
    ...dx,
    id: `dx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  };
  return {
    ...profile,
    healthStatus: {
      ...profile.healthStatus,
      activeDiagnoses: [entry, ...profile.healthStatus.activeDiagnoses],
      lastReconciledAt: new Date().toISOString().slice(0, 10),
    },
  };
}

export function addMedicationToProfile(
  profile: DigiLockerPatientProfile,
  med: Omit<MedicationEntry, "id" | "status" | "sourcePrescriptionId">,
): DigiLockerPatientProfile {
  const today = new Date().toISOString().slice(0, 10);
  const newId = `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const nextActive = [...profile.healthStatus.activeMedications];
  const nextSuperseded = [...profile.healthStatus.supersededMedications];

  const matchIdx = nextActive.findIndex(
    (m) => m.genericName.toLowerCase() === med.genericName.toLowerCase(),
  );
  if (matchIdx >= 0) {
    const old = nextActive[matchIdx];
    nextActive.splice(matchIdx, 1);
    nextSuperseded.unshift({
      ...old,
      status: "superseded",
      replacedByMedicationId: newId,
      supersededDate: med.startDate || today,
      supersededNote: `Replaced by ${med.brandName} (${med.genericName} ${med.dose}) on ${med.startDate || today}`,
    });
  }

  nextActive.unshift({
    ...med,
    id: newId,
    sourcePrescriptionId: "manual-entry",
    status: "active",
  });

  return {
    ...profile,
    healthStatus: {
      ...profile.healthStatus,
      activeMedications: nextActive,
      supersededMedications: nextSuperseded,
      lastReconciledAt: today,
    },
  };
}

export function addAllergyToProfile(
  profile: DigiLockerPatientProfile,
  allergy: Omit<VerifiedAllergy, "id">,
): DigiLockerPatientProfile {
  const entry: VerifiedAllergy = {
    ...allergy,
    id: `alg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  };
  return {
    ...profile,
    healthStatus: {
      ...profile.healthStatus,
      verifiedAllergies: [entry, ...profile.healthStatus.verifiedAllergies],
      lastReconciledAt: new Date().toISOString().slice(0, 10),
    },
  };
}

export function addLabToProfile(
  profile: DigiLockerPatientProfile,
  lab: Omit<LabVitalEntry, "id">,
): DigiLockerPatientProfile {
  const entry: LabVitalEntry = {
    ...lab,
    id: `lab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  };
  return {
    ...profile,
    healthStatus: {
      ...profile.healthStatus,
      keyVitalsAndLabs: [entry, ...profile.healthStatus.keyVitalsAndLabs],
      lastReconciledAt: new Date().toISOString().slice(0, 10),
    },
  };
}

/** Keeps a document without touching the health status, in place of an earlier copy. */
export function fileDocument(profile: DigiLockerPatientProfile, doc: DocumentRecord): DigiLockerPatientProfile {
  return { ...profile, documents: [doc, ...profile.documents.filter((d) => d.id !== doc.id)] };
}

/**
 * Reconcile a newly extracted DocumentRecord into the patient's LivingHealthStatus:
 * - Superseded meds sharing the same genericName are moved into supersededMedications
 *   with replacedByMedicationId & supersededDate.
 * - New diagnoses, labs, and allergies are merged cleanly.
 * - An older paper never replaces a newer dose.
 */
export function reconcileDocumentIntoProfile(
  profile: DigiLockerPatientProfile,
  doc: DocumentRecord,
): DigiLockerPatientProfile {
  const hs = profile.healthStatus;
  const nextActiveMeds = [...hs.activeMedications];
  const nextSuperseded = [...hs.supersededMedications];
  const payload = doc.extractedPayload;

  for (const newMed of payload.medications) {
    const newId = `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const matchIdx = nextActiveMeds.findIndex(
      (m) => m.genericName.toLowerCase() === newMed.genericName.toLowerCase(),
    );
    if (matchIdx >= 0) {
      const old = nextActiveMeds[matchIdx];
      if (old.startDate > payload.date) continue;
      nextActiveMeds.splice(matchIdx, 1);
      nextSuperseded.unshift({
        ...old,
        status: "superseded",
        replacedByMedicationId: newId,
        supersededDate: payload.date,
        supersededNote: `Replaced by ${newMed.brandName} (${newMed.genericName} ${newMed.dose}) on ${payload.date}`,
      });
    }
    nextActiveMeds.unshift({
      id: newId,
      genericName: newMed.genericName,
      brandName: newMed.brandName,
      therapeuticClass: newMed.therapeuticClass,
      dose: newMed.dose,
      frequency: newMed.frequency,
      timing: newMed.timing,
      startDate: payload.date,
      sourcePrescriptionId: doc.id,
      prescribedBy: payload.doctor,
      facility: payload.facility,
      status: "active",
    });
  }

  const nextDiagnoses = [...hs.activeDiagnoses];
  for (const dx of payload.diagnoses) {
    const exists = nextDiagnoses.some(
      (d) => d.condition.toLowerCase() === dx.condition.toLowerCase(),
    );
    if (!exists) {
      nextDiagnoses.unshift({
        id: `dx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        condition: dx.condition,
        onsetYear: dx.onsetYear ?? new Date().getFullYear(),
        status: "active",
        recordedAt: payload.facility,
      });
    }
  }

  const nextLabs = [
    ...payload.labs.map((l) => ({
      id: `lab-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: l.name,
      value: l.value,
      numericValue: l.numericValue,
      unit: l.unit,
      date: payload.date,
      labSource: payload.facility,
      referenceFlag: l.referenceFlag,
    })),
    ...hs.keyVitalsAndLabs,
  ];

  const nextAllergies = [...hs.verifiedAllergies];
  for (const alg of payload.allergies) {
    const exists = nextAllergies.some(
      (a) => a.substance.toLowerCase() === alg.substance.toLowerCase(),
    );
    if (!exists) {
      nextAllergies.unshift({
        id: `alg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        substance: alg.substance,
        reaction: alg.reaction,
        severity: alg.severity,
        verifiedDate: payload.date,
        sourceFacility: payload.facility,
      });
    }
  }

  return {
    ...fileDocument(profile, { ...doc, reconciled: true }),
    healthStatus: {
      activeDiagnoses: nextDiagnoses,
      activeMedications: nextActiveMeds,
      supersededMedications: nextSuperseded,
      verifiedAllergies: nextAllergies,
      // Newest first, also when an older report is added later.
      keyVitalsAndLabs: nextLabs.sort((a, b) => b.date.localeCompare(a.date)),
      lastReconciledAt: payload.date,
    },
  };
}
