// Validation for everything that comes into the memory layer. The input types
// are inferred from these schemas, so they cannot drift apart.

import { z } from "zod";
import { HOSPITAL_IDS } from "./types";

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const patientIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9._-]{1,64}$/, "Patient IDs use letters, digits, dot, dash or underscore.");

/** Small JPEG/PNG/WebP/GIF data URL for patient profile photos (max ~330 KB decoded). */
export const photoDataUrlSchema = z
  .string()
  .max(450_000, "Patient photo must be under 330 KB.")
  .regex(
    /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/,
    "Patient photo must be a JPEG, PNG, WebP or GIF image.",
  );

export const createPatientSchema = z.object({
  id: patientIdSchema.optional(),
  name: text(120),
  age: z
    .union([z.number().int().min(0).max(130), z.literal(""), z.null()])
    .optional()
    .transform((v) => (typeof v === "number" ? v : undefined)),
  sex: z
    .union([z.enum(["M", "F", "Other"]), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : undefined)),
  bloodGroup: optionalText(10),
  photoDataUrl: z
    .union([photoDataUrlSchema, z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const updatePatientSchema = z.object({
  name: text(120).optional(),
  age: z
    .union([z.number().int().min(0).max(130), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === null ? null : v)),
  sex: z
    .union([z.enum(["M", "F", "Other"]), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === null ? null : v)),
  bloodGroup: z
    .union([z.string().trim().max(10), z.null()])
    .optional()
    .transform((v) => (v === "" || v === null ? null : v)),
  photoDataUrl: z.union([photoDataUrlSchema, z.literal(""), z.null()]).optional().transform((v) => (v === "" ? null : v)),
});

export type CreatePatientInput = z.input<typeof createPatientSchema>;
export type UpdatePatientInput = z.input<typeof updatePatientSchema>;

export const hospitalIdSchema = z.enum(HOSPITAL_IDS);
export const isoDateSchema = z.iso.date();

export const diagnosisInputSchema = z.object({
  name: text(200),
  chronic: z.boolean().default(false),
});

export const medicineInputSchema = z
  .object({
    name: text(120),
    /** Required to give a medicine; optional when stopping one. */
    dose: z.string().trim().max(60).default(""),
    frequency: z.string().trim().max(80).default(""),
    /** active: prescribe or continue. stopped: this visit stops it. */
    status: z.enum(["active", "stopped"]).default("active"),
  })
  .refine((m) => m.status === "stopped" || m.dose.length > 0, {
    message: "A medicine being given needs a dose.",
    path: ["dose"],
  });

export const allergyInputSchema = z.object({
  substance: text(120),
  reaction: optionalText(200),
  severity: z.enum(["severe", "moderate", "mild"]).default("moderate"),
});

export const labTestInputSchema = z.object({
  name: text(120),
  /** Defaults to the visit date. */
  date: isoDateSchema.optional(),
  result: optionalText(120),
  unit: optionalText(30),
  flag: z.enum(["normal", "high", "low", "critical"]).optional(),
});

export const visitInputSchema = z
  .object({
    hospitalId: hospitalIdSchema,
    doctor: text(120),
    /** Defaults to today in Kolkata. */
    date: isoDateSchema.optional(),
    department: optionalText(120),
    reason: optionalText(500),
    summary: z.string().trim().max(5000).default(""),
    source: z.enum(["text", "voice", "photo"]).default("text"),
    attachmentName: optionalText(255),
    attachmentDataUrl: z
      .union([photoDataUrlSchema, z.literal(""), z.null()])
      .optional()
      .transform((v) => (v ? v : undefined)),
    diagnoses: z.array(diagnosisInputSchema).max(20).default([]),
    medicines: z.array(medicineInputSchema).max(30).default([]),
    allergies: z.array(allergyInputSchema).max(20).default([]),
    labTests: z.array(labTestInputSchema).max(50).default([]),
  })
  .refine(
    (v) =>
      v.summary ||
      v.attachmentName ||
      v.diagnoses.length ||
      v.medicines.length ||
      v.allergies.length ||
      v.labTests.length,
    { message: "A visit needs notes, a photo, or at least one clinical entry." },
  );

export const correctionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("stopMedicine"),
    medicineId: text(80),
    reason: text(500),
    date: isoDateSchema.optional(),
  }),
  z.object({
    type: z.literal("changeDose"),
    medicineId: text(80),
    dose: text(60),
    /** Left out: the frequency stays as it was. */
    frequency: optionalText(80),
    reason: text(500),
    date: isoDateSchema.optional(),
  }),
]);

/** Who is asking: the hospital the request comes from. */
export const accessSchema = z.object({
  hospitalId: hospitalIdSchema,
  doctor: optionalText(120),
});

export const visitReasonSchema = z.string().trim().min(3).max(500);

export const briefingOptionsSchema = z.object({
  /** Medicines the doctor is thinking of giving, checked against allergies. */
  proposedMedicines: z.array(text(120)).max(20).default([]),
  /** Tests the doctor is thinking of ordering, checked against recent results. */
  proposedTests: z.array(text(120)).max(20).default([]),
});

/** A correction to a past visit. Leave diagnoses out to add a note only. */
export const visitAmendmentSchema = z.object({
  diagnoses: z.array(text(200)).min(1).max(20).optional(),
  note: text(500),
  date: isoDateSchema.optional(),
});

/** Demo only: put one demo patient back to their scripted history. */
export const restoreDemoSchema = z.object({ patientId: patientIdSchema });

/** Demo only: move the clinical date forward. */
export const demoClockSchema = z.object({ date: isoDateSchema });

// Request bodies for the API routes.
export const briefingRequestSchema = accessSchema.extend({
  visitReason: visitReasonSchema,
  proposedMedicines: briefingOptionsSchema.shape.proposedMedicines,
  proposedTests: briefingOptionsSchema.shape.proposedTests,
});
export const correctRequestSchema = accessSchema.extend({ correction: correctionSchema });
export const amendVisitRequestSchema = accessSchema.extend({ amendment: visitAmendmentSchema });
export const clashCheckRequestSchema = accessSchema.extend({
  medicines: z.array(text(120)).min(1).max(20),
});

export type VisitInput = z.input<typeof visitInputSchema>;
export type ParsedVisit = z.output<typeof visitInputSchema>;
export type MedicineInput = z.input<typeof medicineInputSchema>;
export type Correction = z.input<typeof correctionSchema>;
export type VisitAmendmentInput = z.input<typeof visitAmendmentSchema>;
export type ParsedVisitAmendment = z.output<typeof visitAmendmentSchema>;
export type ParsedCorrection = z.output<typeof correctionSchema>;
export type AccessContext = z.input<typeof accessSchema>;
export type BriefingOptions = z.input<typeof briefingOptionsSchema>;
