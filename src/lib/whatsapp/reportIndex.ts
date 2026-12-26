// The searchable details of each document, and finding the one a patient means.
// Pure functions: the server uses them to answer WhatsApp messages, the browser
// to name uploads and to suggest messages in the simulator.

import { isIsoDate } from "@/lib/dates";
import type { DocumentRecord, ExtractedPayload } from "@/lib/digilocker/types";
import { toEnglish } from "./bengali";

export type ReportType = DocumentRecord["type"];

/** What is indexed for each document. The server adds the owner's phone hash. */
export interface ReportMeta {
  docId: string;
  documentType: ReportType;
  /** e.g. "Serum Creatinine" or "SSKM Cardiology Rx". */
  testOrTitle: string;
  /** Empty when the document names no doctor, as on many lab reports. */
  doctorName: string;
  hospitalOrLab: string;
  /** YYYY-MM-DD */
  recordDate: string;
  /** Test, medicine and diagnosis names, so "my Telma prescription" works too. */
  keywords: string[];
}

/** What a patient asked for. Empty fields were not mentioned. */
export interface ReportQuery {
  type?: ReportType;
  words: string[];
  doctor: string[];
  day?: number;
  month?: number;
  year?: number;
  /** "my latest prescription" */
  newest?: boolean;
}

// ---------------------------------------------------------------------------
// Describing a document
// ---------------------------------------------------------------------------

/** What the upload flow writes when a document names no hospital or no doctor. */
const NO_PLACE = /^(?:clinic(?: \/ hospital)?|unknown|n\/?a|-)?$/i;
const NO_DOCTOR = /^(?:lab report|doctor|unknown|n\/?a|-)?$/i;

/** A short name for an uploaded document, made from what was read on it. */
export function reportTitle(type: ReportType, payload: ExtractedPayload): string {
  const place = NO_PLACE.test(payload.facility.trim()) ? "" : payload.facility.trim();
  if (type === "lab_report") {
    const names = payload.labs.map((l) => l.name);
    if (names.length === 0) return place ? `${place} lab report` : "Lab report";
    return names.length <= 3 ? names.join(" + ") : `${names.slice(0, 2).join(" + ")} + ${names.length - 2} more`;
  }
  if (type === "discharge_summary") return place ? `${place} discharge summary` : "Discharge summary";
  return place ? `${place} Rx` : "Prescription";
}

export function reportMeta(doc: DocumentRecord): ReportMeta {
  const { labs, medications, diagnoses, doctor } = doc.extractedPayload;
  return {
    docId: doc.id,
    documentType: doc.type,
    // Older uploads were titled after their file, which says nothing about the report.
    testOrTitle: doc.title.startsWith("Scanned: ") ? reportTitle(doc.type, doc.extractedPayload) : doc.title,
    doctorName: NO_DOCTOR.test(doctor.trim()) ? "" : doctor.trim(),
    hospitalOrLab: NO_PLACE.test(doc.facility.trim()) ? "" : doc.facility.trim(),
    recordDate: isIsoDate(doc.date) ? doc.date : doc.uploadedAt.slice(0, 10),
    keywords: [
      ...labs.map((l) => l.name),
      ...medications.flatMap((m) => [m.brandName, m.genericName]),
      ...diagnoses.map((d) => d.condition),
    ],
  };
}

/** Describes each document. One without the expected fields is left out, so it cannot block the others. */
export function reportMetas(docs: DocumentRecord[]): ReportMeta[] {
  return docs.flatMap((doc) => {
    try {
      return [reportMeta(doc)];
    } catch {
      return [];
    }
  });
}

// ---------------------------------------------------------------------------
// Comparing words
// ---------------------------------------------------------------------------

/** English in lower case, with the common ways of typing a test name made the same. */
export function normalize(text: string): string {
  return toEnglish(text)
    .toLowerCase()
    .replace(/\b(?:hb\s*)?a1\s*c\b/g, "hba1c")
    .replace(/\bx[\s-]*ray\b/g, "xray")
    .replace(/\be[\s-]*gfr\b/g, "egfr");
}

export function wordsOf(text: string): string[] {
  return normalize(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter((w) => w.length > 1);
}

/** Everyday words for a test, and what the report itself is likely to say. */
const ALSO_CALLED: Record<string, string[]> = {
  sugar: ["hba1c", "glucose"],
  diabetes: ["hba1c", "glucose"],
  kidney: ["renal", "creatinine", "egfr"],
  kft: ["renal", "creatinine", "egfr"],
  rft: ["renal", "creatinine", "egfr"],
  heart: ["cardiology", "cardiac", "cardiologist"],
  thyroid: ["tsh", "t3", "t4"],
  cholesterol: ["lipid", "ldl", "hdl"],
  lipid: ["cholesterol", "ldl", "hdl"],
  liver: ["sgpt", "sgot", "alt", "ast", "bilirubin"],
  lft: ["liver", "sgpt", "sgot", "bilirubin"],
  cbc: ["hemoglobin", "haemoglobin", "platelets"],
};

function editDistance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

type Same = (asked: string, word: string) => boolean;

const identical: Same = (asked, word) => asked === word;

/** Shortened words ("cardio"), plurals and spelling slips ("creatinin"). */
function spelledLike(asked: string, word: string, slips: number): boolean {
  if (asked === word) return true;
  if (asked.length >= 4 && word.startsWith(asked)) return true;
  if (word.length >= 4 && asked.startsWith(word)) return true;
  // Short words must be exact: HBsAg and HBeAg are different tests.
  if (Math.max(asked.length, word.length) < 6) return false;
  return Math.abs(asked.length - word.length) <= slips && editDistance(asked, word) <= slips;
}

/** One slip only, because two would take creatine for creatinine. */
const sameTest: Same = (asked, word) => spelledLike(asked, word, 1);
/** Names have more spellings: Banerji and Banerjee. */
const sameName: Same = (asked, word) => spelledLike(asked, word, 2);
const sameMeaning: Same = (asked, word) => sameTest(asked, word) || ALSO_CALLED[asked]?.includes(word) === true;

/** Words in a test's name that patients leave out. */
const TITLE_FILLER = new Set(["serum", "blood", "plasma", "total", "level", "levels", "test", "report", "rx"]);

/** Whether the words are the report's whole name, not just part of it. */
function isNamed(row: ReportMeta, asked: string[]): boolean {
  const title = wordsOf(row.testOrTitle).filter((w) => !TITLE_FILLER.has(w));
  const words = asked.filter((w) => !TITLE_FILLER.has(w));
  return (
    title.length > 0 &&
    title.every((t) => words.some((w) => sameTest(w, t))) &&
    words.every((w) => title.some((t) => sameTest(w, t)))
  );
}

// ---------------------------------------------------------------------------
// Finding
// ---------------------------------------------------------------------------

function fits(row: ReportMeta, q: ReportQuery, sameWord: Same, sameDoctor: Same): boolean {
  if (q.type && row.documentType !== q.type) return false;
  const [year, month, day] = row.recordDate.split("-").map(Number);
  if (q.day && q.day !== day) return false;
  if (q.month && q.month !== month) return false;
  if (q.year && q.year !== year) return false;

  const isDoctor = (asked: string) => wordsOf(row.doctorName).some((w) => sameDoctor(asked, w));
  if (q.doctor.length && !q.doctor.some(isDoctor)) return false;
  const about = [row.testOrTitle, row.hospitalOrLab, ...row.keywords].flatMap(wordsOf);
  return q.words.every((asked) => isDoctor(asked) || about.some((w) => sameWord(asked, w)));
}

/**
 * The documents that fit, newest first. Exact words win over look-alikes, and
 * a report with exactly the name asked for ("Creatinine" for "Serum
 * Creatinine") wins over a panel that only includes it.
 */
export function findReports<T extends ReportMeta>(rows: T[], q: ReportQuery): T[] {
  let found = rows.filter((r) => fits(r, q, identical, identical));
  if (found.length === 0) found = rows.filter((r) => fits(r, q, sameMeaning, sameName));

  const named = q.words.length ? found.filter((r) => isNamed(r, q.words)) : [];
  if (named.length) found = named;

  found.sort((a, b) => b.recordDate.localeCompare(a.recordDate));
  return q.newest ? found.filter((r) => r.recordDate === found[0].recordDate) : found;
}
