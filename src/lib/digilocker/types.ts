// HL7 FHIR R4 / ABDM-aligned schemas for CareBridge Health DigiLocker.
// Designed for ABHA interoperability and DPDP Act 2023 granular consent.

export type MedicationTiming =
  | "morning"
  | "afternoon"
  | "night"
  | "before-food"
  | "after-food";

export type MedicationStatus = "active" | "superseded" | "stopped";

export interface BilingualText {
  en: string;
  bn: string;
}

export interface DiagnosisEntry {
  id: string;
  condition: string;
  conditionBn?: string;
  /** Optional SNOMED CT / ICD-10 code for ABDM FHIR Condition mapping. */
  icd10Code?: string;
  onsetYear: number;
  status: "active" | "resolved" | "history";
  recordedAt: string;
}

export interface MedicationEntry {
  id: string;
  genericName: string;
  brandName: string;
  /** Normalized therapeutic class used by the deterministic safety engine. */
  therapeuticClass?:
    | "nsaid"
    | "antiplatelet"
    | "anticoagulant"
    | "biguanide"
    | "sglt2i"
    | "arb"
    | "statin"
    | "steroid"
    | "ppi"
    | "macrolide"
    | "fluoroquinolone"
    | "antiemetic_qt"
    | "ssri"
    | "tca"
    | "other";
  dose: string;
  frequency: string;
  timing: MedicationTiming[];
  startDate: string;
  sourcePrescriptionId: string;
  prescribedBy?: string;
  facility?: string;
  status: MedicationStatus;
  /** Populated when status === "superseded". */
  replacedByMedicationId?: string;
  supersededDate?: string;
  supersededNote?: string;
}

export interface VerifiedAllergy {
  id: string;
  substance: string;
  reaction: string;
  severity: "severe" | "moderate" | "mild";
  verifiedDate: string;
  sourceFacility?: string;
}

export type LabVitalName =
  | "BP"
  | "HbA1c"
  | "Serum Creatinine"
  | "eGFR"
  | "Platelets"
  | "INR"
  | "Weight"
  | (string & {});

export interface LabVitalEntry {
  id: string;
  name: LabVitalName;
  /** Numeric value when applicable (used by renal / INR / platelet checks). */
  numericValue?: number;
  value: string;
  unit: string;
  /** ISO date YYYY-MM-DD */
  date: string;
  labSource: string;
  referenceFlag: "normal" | "high" | "low" | "critical";
  loincCode?: string;
}

/** Single Source of Truth for a patient's reconciled clinical state. */
export interface LivingHealthStatus {
  activeDiagnoses: DiagnosisEntry[];
  activeMedications: MedicationEntry[];
  supersededMedications: MedicationEntry[];
  verifiedAllergies: VerifiedAllergy[];
  keyVitalsAndLabs: LabVitalEntry[];
  lastReconciledAt: string;
}

export interface ExtractedPayload {
  facility: string;
  doctor: string;
  date: string;
  diagnoses: Array<{ condition: string; onsetYear?: number }>;
  medications: Array<{
    genericName: string;
    brandName: string;
    dose: string;
    frequency: string;
    timing: MedicationTiming[];
    therapeuticClass?: MedicationEntry["therapeuticClass"];
  }>;
  labs: Array<{
    name: LabVitalName;
    value: string;
    numericValue?: number;
    unit: string;
    referenceFlag: LabVitalEntry["referenceFlag"];
  }>;
  allergies: Array<{
    substance: string;
    reaction: string;
    severity: VerifiedAllergy["severity"];
  }>;
}

export interface DocumentRecord {
  id: string;
  patientId: string;
  type: "prescription" | "lab_report" | "discharge_summary";
  title: string;
  facility: string;
  date: string;
  fileName: string;
  /** Confidence score 0..1 from OCR/extraction pipeline. */
  confidenceScore: number;
  reconciled: boolean;
  extractedPayload: ExtractedPayload;
  uploadedAt: string;
  /** Where it came in; the website when absent. */
  source?: "website" | "whatsapp";
  /** The photo or PDF is kept on the server. */
  hasFile?: boolean;
  /** True for built-in sample values that were not read from the patient's own document. */
  isSample?: boolean;
}

export type ShareTtlOption = "15m" | "24h";

/** DPDP Act 2023 granular, unbundled consent artifact. */
export interface ConsentArtifact {
  patientId: string;
  coreStorage: boolean;
  doctorSharing: boolean;
  /** Strictly opt-in; withdrawing never blocks access to the patient's own passport. */
  anonymizedAIImprovement: boolean;
  shareToken?: string;
  shareTtl?: ShareTtlOption;
  shareExpiresAt?: string;
  updatedAt: string;
}

/** Immutable audit entry recorded on every brief/record access or consent change. */
export interface AuditLogEntry {
  id: string;
  patientId: string;
  who: string;
  when: string;
  action:
    | "brief_viewed_qr"
    | "qr_token_generated"
    | "consent_updated"
    | "document_reconciled"
    | "pill_voice_played"
    | "whatsapp_fetch_sent"
    | "whatsapp_fetch_needs_details"
    | "whatsapp_fetch_denied"
    | "whatsapp_listed"
    | "whatsapp_report_opened"
    | "whatsapp_uploaded"
    | "whatsapp_link_changed"
    | "whatsapp_pin_changed";
  detail: string;
  consentTokenId?: string;
  /** WhatsApp entries: the sender with all but the last digits hidden. */
  maskedSender?: string;
  /** WhatsApp entries: when the secure link that was sent stops working. */
  tokenExpiry?: string;
}

/** Family / Caregiver multi-profile vault patient record (FHIR Patient / ABHA-ready). */
export interface DigiLockerPatientProfile {
  id: string;
  abhaAddress?: string;
  name: string;
  nameBn?: string;
  age: number;
  sex: "M" | "F" | "Other";
  bloodGroup: string;
  city: string;
  relationship: "Self" | "Father" | "Mother" | "Spouse" | "Child";
  caregiverPhone?: string;
  emergencyNote?: string;
  primaryHospitals: string[];
  healthStatus: LivingHealthStatus;
  documents: DocumentRecord[];
  consent: ConsentArtifact;
}

export interface FamilyVault {
  vaultId: string;
  caregiverName: string;
  profiles: DigiLockerPatientProfile[];
  auditLogs: AuditLogEntry[];
}

export type SafetyRuleId =
  | "duplicate_class"
  | "renal_med_risk"
  | "anticoag_bleeding"
  | "steroid_accumulation"
  | "qt_serotonin_combo";

export interface SafetyAlert {
  id: string;
  ruleId: SafetyRuleId;
  severity: "critical" | "warning";
  title: BilingualText;
  message: BilingualText;
  evidence: string[];
  recommendation: BilingualText;
}

export interface PreVisitTestGap {
  id: string;
  kind: "due" | "done_recent";
  testName: string;
  daysSince: number;
  lastDate?: string;
  labSource?: string;
  lastValue?: string;
  message: BilingualText;
}
