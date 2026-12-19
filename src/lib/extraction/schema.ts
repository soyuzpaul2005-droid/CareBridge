// What a scanned prescription or lab report is read into. Shared by the
// server (as the model's output format) and the browser (to review it).
//
// Kept to plain strings, enums, nulls and arrays: the model fills this schema
// through structured outputs, which do not take length or pattern limits.

import { z } from "zod";

export const extractionSchema = z.object({
  documentType: z.enum(["prescription", "lab_report", "discharge_summary", "other", "unreadable"]),
  /** The date written on the document, YYYY-MM-DD, or null. */
  visitDate: z.string().nullable(),
  hospitalOrClinic: z.string().nullable(),
  doctor: z.string().nullable(),
  diagnoses: z.array(z.object({ name: z.string(), chronic: z.boolean() })),
  medicines: z.array(
    z.object({
      name: z.string(),
      dose: z.string(),
      frequency: z.string(),
      status: z.enum(["active", "stopped"]),
    }),
  ),
  allergies: z.array(
    z.object({
      substance: z.string(),
      reaction: z.string().nullable(),
      severity: z.enum(["severe", "moderate", "mild"]),
    }),
  ),
  labTests: z.array(
    z.object({
      name: z.string(),
      result: z.string().nullable(),
      unit: z.string().nullable(),
      flag: z.enum(["normal", "high", "low", "critical"]).nullable(),
    }),
  ),
  /** One or two sentences in English: what the document is about. */
  notes: z.string(),
  /** Anything the reader could not make out or is unsure of, for the doctor to check. */
  uncertain: z.array(z.string()),
});

export type PrescriptionExtraction = z.infer<typeof extractionSchema>;

/** claude: read from the photo. mock: sample data, because no model is configured. */
export type ExtractionEngine = "claude" | "mock";

export interface ExtractionResult {
  extraction: PrescriptionExtraction;
  engine: ExtractionEngine;
  /** The model that read it, when engine is claude. */
  model?: string;
}

export const EXTRACTION_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
/** The Claude API takes images up to 5 MB; the browser shrinks photos well below this. */
export const EXTRACTION_MAX_BYTES = 5 * 1024 * 1024;
