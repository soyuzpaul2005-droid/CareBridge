// Typed browser client for the CareVault API routes. Mirrors src/lib/geniffy.ts,
// which only runs on the server.

import type { CareBridgeErrorCode, ErrorBody, ErrorIssue } from "./errors";
import type { ExtractionResult } from "./extraction/schema";
import type { AccessContext, Correction, CreatePatientInput, UpdatePatientInput, VisitAmendmentInput, VisitInput } from "./schemas";
import type {
  AdminSpreadsheetRow,
  AmendVisitResult,
  Briefing,
  Account,
  ClashAlert,
  ConsentStatus,
  CorrectResult,
  DemoClock,
  HospitalId,
  IsoDate,
  MemoryBackendKind,
  Passport,
  PatientStorageKind,
  PatientSummary,
  Proposals,
  SaveVisitResult,
} from "./types";

export interface SignUpInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  consent: boolean;
}

export class ApiError extends Error {
  constructor(
    readonly code: CareBridgeErrorCode | "network",
    message: string,
    readonly status: number,
    readonly issues?: ErrorIssue[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    const form = init?.body instanceof FormData ? init.body : null;
    res = await fetch(`/api${path}`, {
      method: init?.method ?? "GET",
      // FormData sets its own multipart content type.
      headers: init?.body === undefined || form ? undefined : { "content-type": "application/json" },
      body: form ?? (init?.body === undefined ? undefined : JSON.stringify(init.body)),
      cache: "no-store",
    });
  } catch {
    throw new ApiError("network", "Could not reach the CareVault server.", 0);
  }
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as ErrorBody | null)?.error;
    throw new ApiError(err?.code ?? "memory_unavailable", err?.message ?? res.statusText, res.status, err?.issues);
  }
  return data as T;
}

const patient = (id: string) => `/patients/${encodeURIComponent(id)}`;
const query = (hospitalId: HospitalId) => `?hospitalId=${encodeURIComponent(hospitalId)}`;

export const api = {
  listPatients: () =>
    call<{ patients: PatientSummary[]; backend: MemoryBackendKind; storage: PatientStorageKind }>("/patients"),

  account: () => call<{ account: Account | null }>("/auth/account"),

  signUp: (input: SignUpInput) => call<{ account: Account }>("/auth/account", { method: "POST", body: input }),

  signIn: (input: { email: string; password: string }) =>
    call<{ account: Account }>("/auth/account", { method: "PUT", body: input }),

  signOut: () => call<{ account: null }>("/auth/account", { method: "DELETE" }),

  /** Erases the account and everything in it. */
  deleteAccount: (password: string) => call<{ account: null }>("/auth/account", { method: "DELETE", body: { password } }),

  adminStatus: () => call<{ role: "admin" | "customer"; authenticated: boolean }>("/auth/admin"),

  adminLogin: (username: string, password: string) =>
    call<{ role: "admin"; authenticated: true }>("/auth/admin", {
      method: "POST",
      body: { username, password },
    }),

  adminLogout: () =>
    call<{ role: "customer"; authenticated: false }>("/auth/admin", { method: "DELETE" }),

  adminRecords: () => call<{ rows: AdminSpreadsheetRow[] }>("/admin/records"),

  createPatient: (input: CreatePatientInput) =>
    call<{ patient: PatientSummary; storage: PatientStorageKind }>("/patients", { method: "POST", body: input }),

  updatePatient: (patientId: string, patch: UpdatePatientInput) =>
    call<{ patient: PatientSummary; storage: PatientStorageKind }>(patient(patientId), { method: "PATCH", body: patch }),

  consentStatus: (patientId: string, hospitalId: HospitalId) =>
    call<ConsentStatus>(`${patient(patientId)}/consent${query(hospitalId)}`),

  grantConsent: (patientId: string, access: AccessContext) =>
    call<ConsentStatus>(`${patient(patientId)}/consent`, { method: "POST", body: access }),

  revokeConsent: (patientId: string, hospitalId: HospitalId) =>
    call<ConsentStatus>(`${patient(patientId)}/consent${query(hospitalId)}`, { method: "DELETE" }),

  /** access is the hospital asking; visit.hospitalId is where the visit happened. */
  saveVisit: (patientId: string, visit: VisitInput, access: AccessContext) =>
    call<SaveVisitResult>(`${patient(patientId)}/visits`, { method: "POST", body: { ...access, visit } }),

  briefing: (
    patientId: string,
    visitReason: string,
    access: AccessContext,
    proposed: Partial<Proposals> = {},
  ) =>
    call<Briefing>(`${patient(patientId)}/briefing`, {
      method: "POST",
      body: { ...access, visitReason, proposedMedicines: proposed.medicines ?? [], proposedTests: proposed.tests ?? [] },
    }),

  checkClashes: (patientId: string, medicines: string[], access: AccessContext) =>
    call<{ clashAlerts: ClashAlert[] }>(`${patient(patientId)}/clash-check`, {
      method: "POST",
      body: { ...access, medicines },
    }),

  /** The record without a visit reason: memory cards and timeline. Needs consent. */
  passport: (patientId: string, hospitalId: HospitalId) => call<Passport>(`${patient(patientId)}/passport${query(hospitalId)}`),

  /** Correct a past visit's diagnosis or note. The original stays on record. */
  amendVisit: (patientId: string, visitId: string, amendment: VisitAmendmentInput, access: AccessContext) =>
    call<AmendVisitResult>(`${patient(patientId)}/visits/${encodeURIComponent(visitId)}/amendments`, {
      method: "POST",
      body: { ...access, amendment },
    }),

  correct: (patientId: string, correction: Correction, access: AccessContext) =>
    call<CorrectResult>(`${patient(patientId)}/corrections`, { method: "POST", body: { ...access, correction } }),

  deletePatientHistory: (patientId: string, hospitalId: HospitalId) =>
    call<{ deleted: true }>(`${patient(patientId)}/history${query(hospitalId)}`, { method: "DELETE" }),

  resetDemo: () =>
    call<{ patients: number; backend: MemoryBackendKind; clock: DemoClock }>("/demo/reset", { method: "POST" }),

  /** Reset Ramesh Das to his SSKM visit four weeks ago. Consent must be asked again. */
  loadHackathonDemo: () =>
    call<{ patientId: string; backend: MemoryBackendKind; clock: DemoClock }>("/demo/hackathon", { method: "POST" }),

  /** Put one demo patient back to their scripted history. Consent must be asked again. */
  restoreDemo: (patientId: string) =>
    call<{ patientId: string; backend: MemoryBackendKind; clock: DemoClock }>("/demo/restore", {
      method: "POST",
      body: { patientId },
    }),

  /** The built-in TEST DATA prescription, read as if scanned. Needs consent; no image. */
  sampleExtraction: (patientId: string, hospitalId: HospitalId) => {
    const form = new FormData();
    form.set("patientId", patientId);
    form.set("hospitalId", hospitalId);
    form.set("sample", "1");
    return call<ExtractionResult>("/extract-prescription", { method: "POST", body: form });
  },

  /** Read a photo into fields to review. Saves nothing. */
  extractPrescription: (patientId: string, hospitalId: HospitalId, image: Blob, fileName: string) => {
    const form = new FormData();
    form.set("patientId", patientId);
    form.set("hospitalId", hospitalId);
    form.set("image", image, fileName);
    return call<ExtractionResult>("/extract-prescription", { method: "POST", body: form });
  },

  clock: () => call<DemoClock>("/demo/clock"),

  moveClock: (date: IsoDate) => call<DemoClock>("/demo/clock", { method: "POST", body: { date } }),
};
