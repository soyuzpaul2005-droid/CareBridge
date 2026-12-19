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
