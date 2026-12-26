// CareBridge patient memory, server side.
//
// Every patient has one isolated memory space ("patient-<id>"). It holds:
//   /carebridge/record.json   the structured record, kept verbatim (source of truth)
//   /carebridge/summary.md    a plain-English summary of what is true now, for recall
//   /carebridge/consent.json  which hospitals the patient has allowed to read and write
//
// The space lives in Geniffy when GENIFFY_API_KEY is set, and in a local mock
// otherwise; the clinical logic (src/lib/careRecord.ts) is the same for both.
// Nothing is read or written without a current consent grant for the hospital
// making the request.

import "server-only";

import { DEMO_PATIENTS, demoHistory } from "@/data/demoPatients";
import { HACKATHON_DEMO } from "@/data/hackathonDemo";
import { currentAccount } from "./accounts";
import { isAdminAuthenticated } from "./adminAuth";
import {
  activeMedicines,
  applyCorrection,
  applyVisit,
  applyVisitAmendment,
  buildBriefing,
  buildPassport,
  emptyRecord,
  proposedClashes,
  renderSummary,
} from "./careRecord";
import { clinicalNow, getDemoClock, moveDemoClock, resetDemoClock } from "./clock";
import { CareBridgeError, type ErrorIssue } from "./errors";
import { deleteVisitAttachmentsForPatient, listVisitAttachments, saveVisitAttachment } from "./attachmentsStore";
import { getMemoryBackend, type MemoryBackend } from "./memory";
import { deletePatientRecord, findPatientProfile, listAllPatients, patientStorageKind } from "./patientsStore";
import {
  accessSchema,
  briefingOptionsSchema,
  correctionSchema,
  demoClockSchema,
  patientIdSchema,
  restoreDemoSchema,
  visitAmendmentSchema,
  visitInputSchema,
  visitReasonSchema,
  type AccessContext,
  type BriefingOptions,
  type Correction,
  type VisitAmendmentInput,
  type VisitInput,
} from "./schemas";
import type {
  AdminSpreadsheetRow,
  AmendVisitResult,
  Briefing,
  ClashAlert,
  ConsentGrant,
  ConsentStatus,
  CorrectResult,
  DemoClock,
  HospitalId,
  MemoryBackendKind,
  MemoryRecall,
  Passport,
  PatientProfile,
  PatientRecord,
  PatientStorageKind,
  PatientSummary,
  SaveVisitResult,
} from "./types";
import type { z } from "zod";

const RECORD_PATH = "/carebridge/record.json";
const SUMMARY_PATH = "/carebridge/summary.md";
const CONSENT_PATH = "/carebridge/consent.json";

/** How long a consent grant lasts: one clinic session. */
export const CONSENT_TTL_HOURS = 12;

interface ConsentFile {
  grants: ConsentGrant[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Parse with a schema, turning failures into a 400 that lists each problem. */
export function parseOrThrow<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issues: ErrorIssue[] = result.error.issues.map((i) => ({
    path: i.path.join("."),
    message: i.message,
  }));
  throw new CareBridgeError("invalid_request", issues.map((i) => (i.path ? `${i.path}: ${i.message}` : i.message)).join("; "), issues);
}

function spaceOf(patientId: string): string {
  return `patient-${patientId}`;
}

async function profileOf(patientId: string): Promise<PatientProfile> {
  const id = parseOrThrow(patientIdSchema, patientId);
  const profile = await findPatientProfile(id);
  if (!profile) throw new CareBridgeError("not_found", `No patient ${id} in the directory.`);
  return profile;
}

// One write at a time per patient, so two hospitals saving together cannot
// overwrite each other's changes. (Per server process; enough for the demo.)
const globalLocks = globalThis as typeof globalThis & {
  __carebridgeLocks?: Map<string, Promise<unknown>>;
  __carebridgeMockSeeded?: Promise<void>;
  __carebridgeNamedSpaces?: Set<string>;
};
const locks = (globalLocks.__carebridgeLocks ??= new Map());
const namedSpaces = (globalLocks.__carebridgeNamedSpaces ??= new Set());

async function withLock<T>(patientId: string, fn: () => Promise<T>): Promise<T> {
  const previous = locks.get(patientId) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(fn);
  locks.set(patientId, run);
  try {
    return await run;
  } finally {
    if (locks.get(patientId) === run) locks.delete(patientId);
  }
}

/** The backend, with the demo history loaded the first time the mock is used. */
async function memory(): Promise<MemoryBackend> {
  const backend = getMemoryBackend();
  if (backend.kind === "mock") {
    globalLocks.__carebridgeMockSeeded ??= seed(backend);
    await globalLocks.__carebridgeMockSeeded;
  }
  return backend;
}

async function readJson<T>(backend: MemoryBackend, space: string, path: string): Promise<T | null> {
  const text = await backend.readFile(space, path);
  if (text === null) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new CareBridgeError("memory_unavailable", `${path} in ${space} is not valid JSON.`);
  }
}

async function ensureNamed(backend: MemoryBackend, profile: PatientProfile) {
  const space = spaceOf(profile.id);
  if (namedSpaces.has(space)) return;
  // Named spaces keep health details about the person; unnamed ones hold them back.
  await backend.setPerson(space, profile.name);
  namedSpaces.add(space);
}

async function loadRecord(backend: MemoryBackend, profile: PatientProfile): Promise<PatientRecord> {
  const record = await readJson<PatientRecord>(backend, spaceOf(profile.id), RECORD_PATH);
  if (!record) return emptyRecord(profile, nowFor(profile));
  if (record.schemaVersion !== 1) {
    throw new CareBridgeError("memory_unavailable", `Unsupported record version ${record.schemaVersion}.`);
  }
  // Keep latest profile metadata (including photoDataUrl stored in MongoDB)
  // merged onto the loaded record without writing binary/base64 images into Geniffy.
  return {
    ...record,
    profile: { ...record.profile, ...profile },
    amendments: record.amendments ?? [],
  };
}

async function storeRecord(backend: MemoryBackend, record: PatientRecord) {
  const space = spaceOf(record.profile.id);
  const profileWithoutPhoto: PatientProfile = { ...record.profile };
  delete profileWithoutPhoto.photoDataUrl;
  const storable: PatientRecord = { ...record, profile: profileWithoutPhoto };
  await ensureNamed(backend, record.profile);
  await backend.writeFile(space, RECORD_PATH, JSON.stringify(storable, null, 2), "record");
  await backend.writeFile(space, SUMMARY_PATH, renderSummary(storable), "summary");
}

/** Only demo patients follow the demo clock, which any visitor can move. Real records use the real date. */
const nowFor = (patient: { isDemo?: boolean }) => (patient.isDemo ? clinicalNow() : new Date());

function liveGrants(file: ConsentFile | null, now: Date): ConsentGrant[] {
  return (file?.grants ?? []).filter((g) => new Date(g.expiresAt) > now);
}

async function findGrant(backend: MemoryBackend, profile: PatientProfile, hospitalId: HospitalId) {
  const file = await readJson<ConsentFile>(backend, spaceOf(profile.id), CONSENT_PATH);
  return liveGrants(file, nowFor(profile)).find((g) => g.hospitalId === hospitalId);
}

async function requireConsent(backend: MemoryBackend, profile: PatientProfile, hospitalId: HospitalId) {
  if (!(await findGrant(backend, profile, hospitalId))) {
    throw new CareBridgeError(
      "consent_required",
      `The patient has not given ${hospitalId} consent to use their record. Ask them first.`,
    );
  }
}

async function safeRecall(backend: MemoryBackend, patientId: string, question: string): Promise<MemoryRecall> {
  try {
    return await backend.recall(spaceOf(patientId), question);
  } catch (err) {
    // Recall adds context; the structured briefing must not fail without it.
    console.error("[carebridge] recall failed:", err);
    return { text: "Memory recall is unavailable right now. The briefing below is complete.", empty: true };
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function memoryBackendKind(): MemoryBackendKind {
  return getMemoryBackend().kind;
}

export function patientRegistryStorageKind(): PatientStorageKind {
  return patientStorageKind();
}

/**
 * The patients the caller may see: basic profile and optional photo, no
 * clinical data. Someone signed in sees only their own, never the demo ones.
 */
export async function listPatients(): Promise<PatientSummary[]> {
  const account = await currentAccount();
  if (account) return listAllPatients({ ownerId: account.id });
  return listAllPatients({ demo: true, unowned: await isAdminAuthenticated() });
}

/** Erases every patient of an account, when it is deleted: memory, photos and profile. */
export async function eraseAccountPatients(accountId: string): Promise<void> {
  const backend = await memory();
  for (const { id } of await listAllPatients({ ownerId: accountId })) {
    await withLock(id, async () => {
      await backend.forgetSpace(spaceOf(id));
      await deleteVisitAttachmentsForPatient(id);
      await deletePatientRecord(id);
      namedSpaces.delete(spaceOf(id));
    });
  }
}

export async function getConsentStatus(patientId: string, hospitalId: HospitalId): Promise<ConsentStatus> {
  const profile = await profileOf(patientId);
  const grant = await findGrant(await memory(), profile, hospitalId);
  return { patientId: profile.id, hospitalId, granted: Boolean(grant), expiresAt: grant?.expiresAt };
}

/** Record the patient's consent for one hospital, for one clinic session. */
export async function grantConsent(patientId: string, access: AccessContext): Promise<ConsentStatus> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  const backend = await memory();

  return withLock(profile.id, async () => {
    const now = nowFor(profile);
    const space = spaceOf(profile.id);
    const file = await readJson<ConsentFile>(backend, space, CONSENT_PATH);
    const grant: ConsentGrant = {
      hospitalId,
      grantedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + CONSENT_TTL_HOURS * 3_600_000).toISOString(),
    };
    const grants = [...liveGrants(file, now).filter((g) => g.hospitalId !== hospitalId), grant];
    await ensureNamed(backend, profile);
    await backend.writeFile(space, CONSENT_PATH, JSON.stringify({ grants }, null, 2), "consent");
    return { patientId: profile.id, hospitalId, granted: true, expiresAt: grant.expiresAt };
  });
}

/** Withdraw one hospital's consent (end of session, or the patient changed their mind). */
export async function revokeConsent(patientId: string, access: AccessContext): Promise<ConsentStatus> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  const backend = await memory();

  return withLock(profile.id, async () => {
    const space = spaceOf(profile.id);
    const file = await readJson<ConsentFile>(backend, space, CONSENT_PATH);
    if (file) {
      const grants = liveGrants(file, nowFor(profile)).filter((g) => g.hospitalId !== hospitalId);
      await backend.writeFile(space, CONSENT_PATH, JSON.stringify({ grants }, null, 2), "consent");
    }
    return { patientId: profile.id, hospitalId, granted: false };
  });
}

/**
 * Save a visit: date, hospital, diagnoses, medicines (active or stopped),
 * allergies and lab tests. Returns any clash between the medicines given and
 * the patient's allergies; the visit is saved either way, because the doctor
 * decides.
 */
export async function saveVisit(patientId: string, visit: VisitInput, access: AccessContext): Promise<SaveVisitResult> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  // The visit may have happened elsewhere (a paper slip); consent is the asking hospital's.
  const input = parseOrThrow(visitInputSchema, { hospitalId, ...(visit as object) });
  const backend = await memory();
  await requireConsent(backend, profile, hospitalId);

  return withLock(profile.id, async () => {
    const { attachmentDataUrl, ...visitForMemory } = input;
    const { record, result } = applyVisit(
      await loadRecord(backend, profile),
      visitForMemory as typeof input,
      nowFor(profile),
      hospitalId,
    );
    await storeRecord(backend, record);
    if (attachmentDataUrl) {
      await saveVisitAttachment({
        patientId: profile.id,
        visitId: result.visit.id,
        attachmentName: result.visit.attachmentName,
        imageDataUrl: attachmentDataUrl,
        createdAt: new Date().toISOString(),
      });
    }
    return result;
  });
}

/**
 * The 30-second briefing. The reason for today's visit comes first: it is
 * required, and it steers what the memory layer recalls. Proposed medicines
 * are checked against the patient's allergies.
 */
export async function briefing(
  patientId: string,
  visitReason: string,
  access: AccessContext,
  options: BriefingOptions = {},
): Promise<Briefing> {
  const profile = await profileOf(patientId);
  const reason = parseOrThrow(visitReasonSchema, visitReason);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  const { proposedMedicines, proposedTests } = parseOrThrow(briefingOptionsSchema, options);
  const backend = await memory();
  await requireConsent(backend, profile, hospitalId);

  const [record, recall] = await Promise.all([
    loadRecord(backend, profile),
    safeRecall(backend, profile.id, reason),
  ]);
  const proposed = { medicines: proposedMedicines, tests: proposedTests };
  return buildBriefing(record, reason, proposed, { now: nowFor(profile), backend: backend.kind, recall });
}

/** Throws consent_required unless this hospital may use the patient's record now. */
export async function assertConsent(patientId: string, access: AccessContext): Promise<void> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  await requireConsent(await memory(), profile, hospitalId);
}

/** Check medicines before prescribing them, without saving anything. */
export async function checkClashes(
  patientId: string,
  medicines: string[],
  access: AccessContext,
): Promise<ClashAlert[]> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  const backend = await memory();
  await requireConsent(backend, profile, hospitalId);
  return proposedClashes(await loadRecord(backend, profile), medicines);
}

/**
 * Stop a medicine or change its dose. The old instruction, and any other
 * active instruction for the same medicine, is marked stopped or superseded
 * so it no longer shows as current. Nothing is erased: the history stays.
 */
export async function correct(
  patientId: string,
  correction: Correction,
  access: AccessContext,
): Promise<CorrectResult> {
  const profile = await profileOf(patientId);
  const fix = parseOrThrow(correctionSchema, correction);
  const who = parseOrThrow(accessSchema, access);
  const backend = await memory();
  await requireConsent(backend, profile, who.hospitalId);

  return withLock(profile.id, async () => {
    const { record, result } = applyCorrection(await loadRecord(backend, profile), fix, who, nowFor(profile));
    await storeRecord(backend, record);
    return result;
  });
}

/**
 * Correct a past visit (a note, and optionally its diagnoses). The original is
 * kept: replaced diagnoses are retired and the correction is shown with it.
 */
export async function amendVisit(
  patientId: string,
  visitId: string,
  amendment: VisitAmendmentInput,
  access: AccessContext,
): Promise<AmendVisitResult> {
  const profile = await profileOf(patientId);
  const fix = parseOrThrow(visitAmendmentSchema, amendment);
  const who = parseOrThrow(accessSchema, access);
  const backend = await memory();
  await requireConsent(backend, profile, who.hospitalId);

  return withLock(profile.id, async () => {
    const { record, result } = applyVisitAmendment(await loadRecord(backend, profile), visitId, fix, who, nowFor(profile));
    await storeRecord(backend, record);
    return result;
  });
}

/**
 * The record at a glance, with no visit reason: allergies, current medicines,
 * recent tests, every visit and every correction. Consent is checked first.
 */
export async function passport(patientId: string, access: AccessContext): Promise<Passport> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  const backend = await memory();
  await requireConsent(backend, profile, hospitalId);
  return buildPassport(await loadRecord(backend, profile), { now: nowFor(profile), backend: backend.kind });
}

/**
 * Permanently erase the patient's memory space: visits, medicines, allergies,
 * tests, corrections and consent grants. It cannot be undone. Needs consent
 * from the hospital asking, so the patient is present when it happens.
 */
export async function deletePatientHistory(patientId: string, access: AccessContext): Promise<{ deleted: true }> {
  const profile = await profileOf(patientId);
  const { hospitalId } = parseOrThrow(accessSchema, access);
  const backend = await memory();
  await requireConsent(backend, profile, hospitalId);

  return withLock(profile.id, async () => {
    await backend.forgetSpace(spaceOf(profile.id));
    await deleteVisitAttachmentsForPatient(profile.id);
    namedSpaces.delete(spaceOf(profile.id));
    return { deleted: true as const };
  });
}

/**
 * Admin-only: demo patients and patients added before accounts existed, with
 * visits and images, as spreadsheet rows. Records that belong to an account are
 * private and left out.
 */
export async function listAdminSpreadsheetRows(): Promise<AdminSpreadsheetRow[]> {
  const [patients, attachments, backend] = await Promise.all([
    listAllPatients({ demo: true, unowned: true }),
    listVisitAttachments(),
    memory(),
  ]);

  const attMap = new Map<string, string>();
  for (const att of attachments) {
    attMap.set(`${att.patientId}:${att.visitId}`, att.imageDataUrl);
  }

  const rows: AdminSpreadsheetRow[] = [];
  for (const p of patients) {
    let record: PatientRecord;
    try {
      record = await loadRecord(backend, p);
    } catch {
      record = emptyRecord(p, nowFor(p));
    }

    if (record.visits.length === 0) {
      rows.push({
        rowKey: `${p.id}:none`,
        patientId: p.id,
        patientName: p.name,
        patientPhoto: p.photoDataUrl,
        age: p.age,
        sex: p.sex,
        bloodGroup: p.bloodGroup,
        diagnoses: "",
        medicines: "",
        allergies: record.allergies.map((a) => `${a.substance} (${a.severity})`).join(", "),
        labTests: "",
        notes: "",
        isDemo: Boolean(p.isDemo),
      });
      continue;
    }

    const sortedVisits = [...record.visits].sort((a, b) => (a.date < b.date ? 1 : -1));
    for (const v of sortedVisits) {
      const diagnoses = record.diagnoses
        .filter((d) => d.visitId === v.id && !d.retiredBy)
        .map((d) => d.name)
        .join(", ");
      const meds = record.medicines
        .filter((m) => m.visitId === v.id)
        .map((m) => `${m.name} ${m.dose}`.trim())
        .join(", ");
      const algs = record.allergies
        .filter((a) => a.visitId === v.id)
        .map((a) => `${a.substance}${a.reaction ? ` (${a.reaction})` : ""}`)
        .join(", ");
      const labs = record.labTests
        .filter((l) => l.visitId === v.id)
        .map((l) => `${l.name}${l.result ? `: ${l.result}` : ""}`)
        .join(", ");

      rows.push({
        rowKey: `${p.id}:${v.id}`,
        patientId: p.id,
        patientName: p.name,
        patientPhoto: p.photoDataUrl,
        age: p.age,
        sex: p.sex,
        bloodGroup: p.bloodGroup,
        visitId: v.id,
        visitDate: v.date,
        hospitalId: v.hospitalId,
        doctor: v.doctor,
        diagnoses,
        medicines: meds,
        allergies: algs,
        labTests: labs,
        notes: v.summary,
        attachmentName: v.attachmentName,
        prescriptionImage: attMap.get(`${p.id}:${v.id}`),
        isDemo: Boolean(p.isDemo),
      });
    }
  }

  return rows;
}

/** Demo only: erase every demo patient and load the TEST DATA history again. */
export async function resetDemoData(): Promise<{ patients: number; backend: MemoryBackendKind; clock: DemoClock }> {
  const clock = resetDemoClock(); // The seed history is dated relative to the real today.
  const backend = getMemoryBackend();
  const run = seed(backend);
  if (backend.kind === "mock") globalLocks.__carebridgeMockSeeded = run;
  await run;
  return { patients: DEMO_PATIENTS.length, backend: backend.kind, clock };
}

/** Demo only: the clinical date, which the demo can move forward between visits. */
export function demoClock(): DemoClock {
  return getDemoClock();
}

/** Demo only: move the clinical date forward. Consent given before then lapses as usual. */
export function moveDemoClockTo(body: unknown): DemoClock {
  return moveDemoClock(parseOrThrow(demoClockSchema, body).date);
}

/**
 * Demo only: the one-click judge walkthrough. Puts Ramesh Das back to his
 * single SSKM visit four weeks before the clinical date, and nothing else.
 * Other patients and the clock are left alone. His consent goes with the old
 * memory space, so the caller asks for it again.
 */
export async function loadHackathonDemo(): Promise<{ patientId: string; backend: MemoryBackendKind; clock: DemoClock }> {
  return restoreDemoPatient({ patientId: HACKATHON_DEMO.patientId });
}

/**
 * Demo only: put one demo patient back to their scripted history (after
 * "Delete my history", say). Other patients and the clock are left alone.
 * Their consent goes with the old memory space, so it is asked again.
 */
export async function restoreDemoPatient(body: unknown): Promise<{ patientId: string; backend: MemoryBackendKind; clock: DemoClock }> {
  const id = parseOrThrow(restoreDemoSchema, body).patientId;
  const profile = DEMO_PATIENTS.find((p) => p.id === id);
  if (!profile) throw new CareBridgeError("not_found", `No demo patient ${id}.`);
  const backend = await memory();
  // Dated from the clinical date, so "4 weeks ago" holds even after the clock was moved.
  await seedPatient(backend, profile, clinicalNow());
  return { patientId: profile.id, backend: backend.kind, clock: getDemoClock() };
}

async function seed(backend: MemoryBackend): Promise<void> {
  for (const profile of DEMO_PATIENTS) await seedPatient(backend, profile, new Date());
}

/** Wipes one patient's space and replays their scripted history, dated back from now. */
async function seedPatient(backend: MemoryBackend, profile: PatientProfile, now: Date): Promise<void> {
  const events = demoHistory(now)[profile.id] ?? [];
  await withLock(profile.id, async () => {
    await backend.forgetSpace(spaceOf(profile.id));
    namedSpaces.delete(spaceOf(profile.id));

    let record = emptyRecord(profile, now);
    for (const event of events) {
      if (event.kind === "visit") {
        record = applyVisit(record, parseOrThrow(visitInputSchema, event.visit), now).record;
      } else {
        const target = activeMedicines(record).find((m) => m.name === event.medicine);
        if (!target) throw new Error(`Seed: no active ${event.medicine} for ${profile.id}`);
        const fix = parseOrThrow(correctionSchema, { ...event.correction, medicineId: target.id });
        record = applyCorrection(record, fix, event.access, now).record;
      }
    }
    await storeRecord(backend, record);
  });
}
