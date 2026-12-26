// Shared domain types for CareBridge. Safe to import from client and server.

export type Lang = "en" | "bn";

/** A string available in every supported UI language. */
export type Localized = Record<Lang, string>;

export const HOSPITAL_IDS = ["sskm", "nrs", "mck", "private"] as const;
export type HospitalId = (typeof HOSPITAL_IDS)[number];

export interface Hospital {
  id: HospitalId;
  name: Localized;
  shortName: Localized;
  area: Localized;
}

/** ISO calendar date, YYYY-MM-DD, in Asia/Kolkata. */
export type IsoDate = string;
/** ISO timestamp. */
export type IsoDateTime = string;

export type VisitSource = "text" | "voice" | "photo";
export type MedicineStatus = "active" | "stopped" | "superseded";
export type AllergySeverity = "severe" | "moderate" | "mild";
export type LabFlag = "normal" | "high" | "low" | "critical";
export type AlertLevel = "red" | "amber";

/** Drug classes the allergy clash rules know; the UI names them in each language. */
export const DRUG_CLASS_IDS = [
  "penicillin",
  "cephalosporin",
  "sulfonamide",
  "nsaid",
  "fluoroquinolone",
  "macrolide",
  "tetracycline",
] as const;
export type DrugClassId = (typeof DRUG_CLASS_IDS)[number];

// ---------------------------------------------------------------------------
// The patient record: what one patient's memory space holds
// ---------------------------------------------------------------------------

/** Someone who signed up. Their patients and vault are theirs alone. */
export interface Account {
  id: string;
  email: string;
  name: string;
  phone?: string;
  vaultId: string;
}

export interface PatientProfile {
  id: string;
  name: string;
  age?: number;
  sex?: "M" | "F" | "Other";
  bloodGroup?: string;
  photoDataUrl?: string;
  isDemo?: boolean;
}

export interface VisitRecord {
  id: string;
  date: IsoDate;
  hospitalId: HospitalId;
  doctor: string;
  department?: string;
  reason?: string;
  summary: string;
  source: VisitSource;
  attachmentName?: string;
  recordedAt: IsoDateTime;
  /** Set when one hospital enters a visit that happened at another (a paper slip). */
  recordedBy?: HospitalId;
}

export interface DiagnosisRecord {
  id: string;
  visitId: string;
  name: string;
  /** Long-term conditions stay on the briefing's active list. */
  chronic: boolean;
  date: IsoDate;
  hospitalId: HospitalId;
  /** Set when a later correction of the visit replaced this diagnosis (the amendment id). */
  retiredBy?: string;
}

/**
 * A correction to a past visit: what was wrong and what it should say. The
 * original stays on record; replaced diagnoses are retired, not erased.
 */
export interface VisitAmendment {
  id: string;
  visitId: string;
  at: IsoDateTime;
  date: IsoDate;
  /** The hospital that made the correction. */
  hospitalId: HospitalId;
  doctor?: string;
  note: string;
  /** The visit's diagnoses before, and after when they were changed. */
  previousDiagnoses: string[];
  diagnoses?: string[];
}

export interface MedicineRecord {
  id: string;
  /** The visit that prescribed it; absent when a correction created it. */
  visitId?: string;
  name: string;
  dose: string;
  frequency: string;
  status: MedicineStatus;
  startedOn: IsoDate;
  hospitalId: HospitalId;
  /** When it stopped or was superseded. */
  endedOn?: IsoDate;
  endedAt?: HospitalId;
  /** The visit that stopped it, when a visit did. */
  endedByVisitId?: string;
  /** Why it stopped or changed. */
  statusReason?: string;
  /** The instruction that replaced this one. */
  supersededBy?: string;
  /** The instruction this one replaced. */
  supersedes?: string;
}

export interface AllergyRecord {
  id: string;
  visitId?: string;
  substance: string;
  reaction?: string;
  severity: AllergySeverity;
  recordedOn: IsoDate;
  hospitalId: HospitalId;
}

export interface LabTestRecord {
  id: string;
  visitId: string;
  name: string;
  date: IsoDate;
  result?: string;
  unit?: string;
  flag?: LabFlag;
  hospitalId: HospitalId;
}

export type CorrectionType = "stopMedicine" | "changeDose";

export interface CorrectionRecord {
  id: string;
  type: CorrectionType;
  at: IsoDateTime;
  date: IsoDate;
  hospitalId: HospitalId;
  doctor?: string;
  reason: string;
  /** Every instruction this correction retired. */
  retiredMedicineIds: string[];
  /** The new instruction, for a dose change. */
  newMedicineId?: string;
}

export interface PatientRecord {
  schemaVersion: 1;
  profile: PatientProfile;
  visits: VisitRecord[];
  diagnoses: DiagnosisRecord[];
  medicines: MedicineRecord[];
  allergies: AllergyRecord[];
  labTests: LabTestRecord[];
  corrections: CorrectionRecord[];
  /** Corrections to past visits. Records saved before this field existed read as []. */
  amendments: VisitAmendment[];
  updatedAt: IsoDateTime;
}

export interface ConsentGrant {
  hospitalId: HospitalId;
  grantedAt: IsoDateTime;
  expiresAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Results returned to the UI
// ---------------------------------------------------------------------------

export interface ClashAlert {
  id: string;
  level: AlertLevel;
  /** proposed: a medicine the doctor is about to give. active: one already being taken. */
  origin: "proposed" | "active";
  medicine: string;
  allergy: string;
  /** The drug class behind the match, when it came from one. */
  drugClass?: string;
  /** The same class as an id, for showing it in the reader's language. */
  drugClassId?: DrugClassId;
  kind: "same-drug" | "same-class" | "cross-reactive";
  message: string;
}

export interface PatientSummary {
  id: string;
  name: string;
  age?: number;
  sex?: "M" | "F" | "Other";
  bloodGroup?: string;
  photoDataUrl?: string;
  isDemo?: boolean;
}

export type PatientStorageKind = "mongodb" | "memory";

/**
 * corrected: the visit itself was corrected later. superseded: something given
 * at this visit was later stopped or replaced. allergy: an allergy was recorded.
 */
export type VisitStatus = "active" | "superseded" | "allergy" | "corrected";

export interface VisitTimelineEntry extends VisitRecord {
  /** Current diagnoses: a corrected visit shows the corrected ones. */
  diagnoses: string[];
  /** Medicine instructions given at this visit, e.g. "Metformin 500 mg (stopped)". */
  medicines: string[];
  labTests: string[];
  /** Allergies recorded at this visit, e.g. "Penicillin (anaphylaxis)". */
  allergies: string[];
  status: VisitStatus;
  /** Oldest first. */
  amendments: VisitAmendment[];
}

/** A medicine correction (stop or dose change), as the visit timeline shows it. */
export interface TimelineCorrection {
  id: string;
  type: CorrectionType;
  date: IsoDate;
  hospitalId: HospitalId;
  doctor?: string;
  reason: string;
  /** The instruction it retired, e.g. "Metformin 1000 mg twice daily". */
  retired: string[];
  /** The new instruction, for a dose change. */
  replacement?: string;
}

export interface BriefingCondition {
  name: string;
  since: IsoDate;
  hospitalId: HospitalId;
}

export interface BriefingAllergy extends AllergyRecord {
  critical: boolean;
}

export interface RecentLabTest extends LabTestRecord {
  daysAgo: number;
  /** Done within the duplicate window, so repeating it may be unnecessary. */
  duplicateRisk: boolean;
  /** How many earlier results of the same test are on record. */
  earlierCount: number;
}

/** What the doctor is thinking of prescribing and ordering today, before deciding. */
export interface Proposals {
  medicines: string[];
  tests: string[];
}

/** A test the doctor is thinking of ordering today, checked against recent results. */
export interface ProposedTest {
  name: string;
  /** The newest recorded result of the same test within the last year, if any. */
  lastDone: RecentLabTest | null;
  /** lastDone is within the duplicate window, so ordering it again may be unnecessary. */
  duplicateRisk: boolean;
}

export interface MemoryRecall {
  /** What the memory layer recalls about today's visit reason. Never empty. */
  text: string;
  /** True when nothing stored bears on the reason. */
  empty: boolean;
}

export type MemoryBackendKind = "geniffy" | "mongo" | "mock";

/** The demo's clinical date. In normal use offsetDays is 0 and today is the real date. */
export interface DemoClock {
  today: IsoDate;
  realToday: IsoDate;
  offsetDays: number;
  /** The furthest date the clock can be moved to. */
  maxDate: IsoDate;
}

/** The 30-second summary a doctor reads before seeing the patient. */
export interface Briefing {
  patientId: string;
  visitReason: string;
  asOf: IsoDate;
  generatedAt: IsoDateTime;
  backend: MemoryBackendKind;
  snapshot: PatientProfile & {
    visitCount: number;
    hospitalsSeen: HospitalId[];
    lastVisit: VisitRecord | null;
  };
  activeConditions: BriefingCondition[];
  /** Every recorded allergy, most severe first. */
  criticalAllergies: BriefingAllergy[];
  /** Medicines being taken now: stopped and superseded ones are left out. */
  activeMedicines: MedicineRecord[];
  /** Latest result of each test, newest first. */
  recentLabTests: RecentLabTest[];
  clashAlerts: ClashAlert[];
  /** What the doctor said they are thinking of giving or ordering today. */
  proposed: { medicines: string[]; tests: ProposedTest[] };
  recall: MemoryRecall;
  /** Newest first. */
  timeline: VisitTimelineEntry[];
}

/**
 * The patient's record at a glance, with no visit reason: what the memory
 * cards and the visit timeline show once the patient has given consent.
 */
export type Passport = Pick<
  Briefing,
  | "patientId"
  | "asOf"
  | "backend"
  | "snapshot"
  | "activeConditions"
  | "criticalAllergies"
  | "activeMedicines"
  | "recentLabTests"
  | "timeline"
> & {
  /** Medicine corrections, newest first. */
  corrections: TimelineCorrection[];
};

export interface AmendVisitResult {
  amendment: VisitAmendment;
}

export interface SaveVisitResult {
  visit: VisitRecord;
  /** Clashes between medicines in this visit and the patient's allergies. */
  clashAlerts: ClashAlert[];
  /** Earlier instructions this visit retired. */
  retiredMedicineIds: string[];
}

export interface CorrectResult {
  correction: CorrectionRecord;
  /** The new active instruction, for a dose change. */
  medicine?: MedicineRecord;
}

export interface ConsentStatus {
  patientId: string;
  hospitalId: HospitalId;
  granted: boolean;
  expiresAt?: IsoDateTime;
}

export interface AdminSpreadsheetRow {
  rowKey: string;
  patientId: string;
  patientName: string;
  patientPhoto?: string;
  age?: number;
  sex?: string;
  bloodGroup?: string;
  visitId?: string;
  visitDate?: string;
  hospitalId?: HospitalId;
  doctor?: string;
  diagnoses: string;
  medicines: string;
  allergies: string;
  labTests: string;
  notes: string;
  attachmentName?: string;
  prescriptionImage?: string;
  isDemo: boolean;
}
