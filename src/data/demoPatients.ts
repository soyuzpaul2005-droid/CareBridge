// TEST DATA: these patients are fictional. Any resemblance to real people is
// coincidental. Never put real patient data in this file.
//
// The history is a script of visits and corrections, replayed through the
// same logic as live requests. Dates count back from today, so recent lab
// tests stay inside the 30-day duplicate window whenever the demo runs.

import { daysAgo } from "@/lib/careRecord";
import type { AccessContext, Correction, VisitInput } from "@/lib/schemas";
import type { PatientProfile } from "@/lib/types";

/** The patient directory. A real deployment would look patients up in a hospital registry. */
export const DEMO_PATIENTS: PatientProfile[] = [
  // The hackathon walkthrough patient (see hackathonDemo.ts). Listed first, so he is the default.
  { id: "CB-1003", name: "Ramesh Das", age: 54, sex: "M", bloodGroup: "A+" },
  { id: "CB-1001", name: "Rina Das", age: 58, sex: "F", bloodGroup: "B+" },
  { id: "CB-1002", name: "Sourav Mondal", age: 46, sex: "M", bloodGroup: "O+" },
];

/** Omit applied to each member of a union, so every correction type keeps its own fields. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export type SeedEvent =
  | { kind: "visit"; visit: VisitInput }
  /** `medicine` names the active medicine to correct; its id is looked up at seed time. */
  | { kind: "correct"; medicine: string; correction: DistributiveOmit<Correction, "medicineId">; access: AccessContext };

export function demoHistory(now: Date = new Date()): Record<string, SeedEvent[]> {
  const ago = (days: number) => daysAgo(days, now);

  return {
    // Visit 1, four weeks ago at SSKM. The demo then opens his next visit, at
    // NRS today, where Amoxicillin clashes with the penicillin allergy and the
    // HbA1c was done 28 days ago.
    "CB-1003": [
      {
        kind: "visit",
        visit: {
          hospitalId: "sskm",
          date: ago(28),
          doctor: "Dr. S. Banerjee",
          department: "General Medicine (OPD)",
          reason: "Cough with fever for 5 days",
          summary:
            "Productive cough, fever 38.6 °C, crackles at the right base. Treated as a lower respiratory tract infection. " +
            "Severe rash with penicillin in the past, so a macrolide was given. HbA1c 7.4%: raised, review with a repeat in 3 months.",
          diagnoses: [{ name: "Lower Respiratory Tract Infection" }],
          medicines: [{ name: "Azithromycin", dose: "500 mg", frequency: "once daily for 3 days" }],
          allergies: [{ substance: "Penicillin", reaction: "Severe rash", severity: "severe" }],
          labTests: [{ name: "CBC & HbA1c Blood Test", result: "HbA1c 7.4", unit: "%", flag: "high" }],
        },
      },
      {
        // The 3-day course ended, so Azithromycin is not a current medicine four weeks later.
        kind: "correct",
        medicine: "Azithromycin",
        correction: { type: "stopMedicine", reason: "3-day course completed", date: ago(25) },
        access: { hospitalId: "sskm", doctor: "Dr. S. Banerjee" },
      },
    ],

    "CB-1001": [
      {
        kind: "visit",
        visit: {
          hospitalId: "sskm",
          date: ago(280),
          doctor: "Dr. P. Chatterjee",
          department: "Endocrinology",
          reason: "Diabetes and blood pressure review",
          summary: "HbA1c 8.4%. BP 146/90. Started metformin and telmisartan. Reports anaphylaxis to penicillin in 2023.",
          diagnoses: [
            { name: "Type 2 diabetes", chronic: true },
            { name: "Hypertension", chronic: true },
          ],
          medicines: [
            { name: "Metformin", dose: "1000 mg", frequency: "twice daily" },
            { name: "Telmisartan", dose: "40 mg", frequency: "once daily" },
            { name: "Atorvastatin", dose: "10 mg", frequency: "at night" },
          ],
          allergies: [{ substance: "Penicillin", reaction: "anaphylaxis", severity: "severe" }],
          labTests: [
            { name: "HbA1c", result: "8.4", unit: "%", flag: "high" },
            { name: "Fasting blood sugar", result: "168", unit: "mg/dL", flag: "high" },
          ],
        },
      },
      {
        kind: "visit",
        visit: {
          hospitalId: "private",
          date: ago(135),
          doctor: "Dr. S. Ghosh",
          department: "General Practice",
          reason: "Fever and burning on urination for 3 days",
          source: "photo",
          attachmentName: "prescription-photo.jpg",
          summary:
            "Urinary infection suspected. Nitrofurantoin given; penicillin avoided because of the allergy. Says co-trimoxazole gave her a rash years ago.",
          diagnoses: [{ name: "Urinary tract infection" }],
          medicines: [{ name: "Nitrofurantoin", dose: "100 mg", frequency: "twice daily for 5 days" }],
          allergies: [{ substance: "Sulfonamides", reaction: "skin rash", severity: "moderate" }],
          labTests: [{ name: "Urine culture", result: "E. coli, sensitive to nitrofurantoin", flag: "high" }],
        },
      },
      {
        kind: "visit",
        visit: {
          hospitalId: "nrs",
          date: ago(60),
          doctor: "Dr. M. Roy",
          department: "Nephrology",
          reason: "Referred for rising creatinine",
          summary: "Chronic kidney disease stage 3a. Metformin reduced for kidney function. Avoid NSAIDs. Review in 3 months.",
          diagnoses: [{ name: "Chronic kidney disease, stage 3a", chronic: true }],
          medicines: [
            { name: "Metformin", dose: "500 mg", frequency: "twice daily" },
            { name: "Nitrofurantoin", dose: "100 mg", status: "stopped" },
          ],
          labTests: [
            { name: "Serum creatinine", result: "1.3", unit: "mg/dL", flag: "high" },
            { name: "eGFR", result: "52", unit: "mL/min/1.73m²", flag: "low" },
            { name: "Urine albumin-creatinine ratio", result: "62", unit: "mg/g", flag: "high" },
          ],
        },
      },
      {
        kind: "visit",
        visit: {
          hospitalId: "private",
          date: ago(17),
          doctor: "Dr. S. Ghosh",
          department: "General Practice",
          reason: "Routine sugar check",
          summary: "Sugar control better. No change to medicines.",
          labTests: [
            { name: "HbA1c", result: "7.4", unit: "%", flag: "high" },
            { name: "Serum creatinine", result: "1.3", unit: "mg/dL", flag: "high" },
          ],
        },
      },
      {
        kind: "correct",
        medicine: "Atorvastatin",
        correction: { type: "changeDose", dose: "20 mg", reason: "LDL above target", date: ago(10) },
        access: { hospitalId: "sskm", doctor: "Dr. P. Chatterjee" },
      },
    ],

    "CB-1002": [
      {
        kind: "visit",
        visit: {
          hospitalId: "mck",
          date: ago(335),
          doctor: "Dr. R. Sen",
          department: "Cardiology",
          reason: "Severe chest pain",
          summary: "Anterior wall heart attack. Stent placed in the LAD artery. Discharged on two blood thinners. Severe blistering rash with ciprofloxacin in the past.",
          diagnoses: [
            { name: "Coronary artery disease, stent placed", chronic: true },
            { name: "Hypertension", chronic: true },
          ],
          medicines: [
            { name: "Aspirin", dose: "75 mg", frequency: "once daily" },
            { name: "Clopidogrel", dose: "75 mg", frequency: "once daily" },
            { name: "Atorvastatin", dose: "80 mg", frequency: "at night" },
            { name: "Metoprolol", dose: "25 mg", frequency: "twice daily" },
          ],
          allergies: [{ substance: "Ciprofloxacin", reaction: "blistering skin rash", severity: "severe" }],
          labTests: [
            { name: "Troponin I", result: "4.2", unit: "ng/mL", flag: "critical" },
            { name: "ECG", result: "ST elevation V1-V4", flag: "critical" },
            { name: "Lipid profile", result: "LDL 162", unit: "mg/dL", flag: "high" },
          ],
        },
      },
      {
        kind: "visit",
        visit: {
          hospitalId: "mck",
          date: ago(320),
          doctor: "Dr. R. Sen",
          department: "Cardiology",
          reason: "Review after discharge",
          summary: "Clopidogrel switched to ticagrelor. Continue aspirin.",
          medicines: [
            { name: "Clopidogrel", dose: "75 mg", status: "stopped" },
            { name: "Ticagrelor", dose: "90 mg", frequency: "twice daily" },
          ],
        },
      },
      {
        kind: "visit",
        visit: {
          hospitalId: "private",
          date: ago(260),
          doctor: "Dr. A. Basu",
          department: "General Practice",
          reason: "Follow-up, muscle aches",
          summary: "No chest pain. BP 132/84. Muscle aches on high-dose atorvastatin; reduced to 40 mg. Has stopped smoking.",
          medicines: [{ name: "Atorvastatin", dose: "40 mg", frequency: "at night" }],
          labTests: [{ name: "Lipid profile", result: "LDL 88", unit: "mg/dL", flag: "normal" }],
        },
      },
      {
        kind: "visit",
        visit: {
          hospitalId: "sskm",
          date: ago(19),
          doctor: "Dr. K. Mukherjee",
          department: "Dental Surgery",
          reason: "Tooth extraction planned",
          source: "voice",
          summary:
            "Asked whether to stop blood thinners before the extraction. Advised not to stop them; local measures for bleeding. Cardiology informed.",
          diagnoses: [{ name: "Dental caries, lower molar" }],
          labTests: [
            { name: "Complete blood count", result: "Hb 13.8 g/dL, platelets 2.4 lakh", flag: "normal" },
            { name: "PT/INR", result: "1.1", flag: "normal" },
          ],
        },
      },
    ],
  };
}
