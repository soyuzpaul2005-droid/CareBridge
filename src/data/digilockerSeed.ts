import type { DocumentRecord, FamilyVault } from "@/lib/digilocker/types";

/** The vault every new visitor starts with. It holds made-up patients only. */
export const SAMPLE_VAULT_ID = "vault-kolkata-family-01";

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

const SAMPLE_PATIENT_ID = "abha-subrata-64m";

/**
 * The prescription to fetch over WhatsApp with "Give my prescription", then
 * "12 Dec Dr. Sen". Always from the most recent 12 December. It continues
 * medicines the patient already takes, so it changes nothing in their list.
 */
function sampleSskmRx(): DocumentRecord {
  const today = daysAgoIso(0);
  const thisYear = `${today.slice(0, 4)}-12-12`;
  const date = thisYear <= today ? thisYear : `${Number(today.slice(0, 4)) - 1}-12-12`;
  const facility = "SSKM Cardiology OPD";
  return {
    id: "doc-sskm-cardio-12dec",
    patientId: SAMPLE_PATIENT_ID,
    type: "prescription",
    title: "SSKM Cardiology Rx",
    facility,
    date,
    fileName: "sskm-cardiology-rx.jpg",
    confidenceScore: 0.95,
    reconciled: true,
    uploadedAt: date,
    extractedPayload: {
      facility,
      doctor: "Dr. R. Sen",
      date,
      diagnoses: [{ condition: "Coronary artery disease, stent in place" }],
      medications: [
        {
          genericName: "Aspirin",
          brandName: "Ecosprin 75",
          dose: "75 mg",
          frequency: "Once daily",
          timing: ["afternoon", "after-food"],
          therapeuticClass: "antiplatelet",
        },
        {
          genericName: "Clopidogrel",
          brandName: "Clopilet 75",
          dose: "75 mg",
          frequency: "Once daily",
          timing: ["morning", "after-food"],
          therapeuticClass: "antiplatelet",
        },
      ],
      labs: [],
      allergies: [],
    },
  };
}

/** Adds that prescription to sample vaults saved before it existed. Any other vault comes back unchanged. */
export function withSampleRx(vault: FamilyVault): FamilyVault {
  const rx = sampleSskmRx();
  const patient = vault.profiles.find((p) => p.id === SAMPLE_PATIENT_ID);
  if (!patient || patient.documents.some((d) => d.id === rx.id)) return vault;
  return {
    ...vault,
    profiles: vault.profiles.map((p) => (p === patient ? { ...p, documents: [...p.documents, rx] } : p)),
  };
}

/**
 * Realistic Kolkata seed data (fictional sample for demo):
 * - 64-year-old male from Kolkata (T2DM, Hypertension, Post-Stent CAD)
 *   moving between SSKM Hospital OPD and a private cardiologist.
 * - Demonstrates: Superseded dose (Telmisartan 20mg -> 40mg),
 *   30-day duplicate lab (Serum Creatinine 14 days ago),
 *   Pre-Visit Test Gap (HbA1c 4 months ago),
 *   2+ high-severity Safety Alerts (Aceclofenac + Aspirin/Clopidogrel bleeding risk,
 *   and Metformin / Aceclofenac vs low eGFR + elevated Creatinine).
 */
export function createSeedFamilyVault(): FamilyVault {
  const d14 = daysAgoIso(14);
  const d28 = daysAgoIso(28);
  const d45 = daysAgoIso(45);
  const d122 = daysAgoIso(122); // ~4 months ago
  const d10 = daysAgoIso(10);
  const d5 = daysAgoIso(5);
  const nowIso = new Date().toISOString();

  return {
    vaultId: SAMPLE_VAULT_ID,
    caregiverName: "Anirban Chatterjee (Caregiver)",
    profiles: [
      {
        id: "abha-subrata-64m",
        abhaAddress: "subrata.chatterjee@abdm",
        name: "Subrata Chatterjee",
        nameBn: "সুব্রত চ্যাটার্জি",
        age: 64,
        sex: "M",
        bloodGroup: "B+",
        city: "Kolkata",
        relationship: "Father",
        emergencyNote: "Post-PCI stent (2023) · Penicillin allergy",
        primaryHospitals: ["SSKM Hospital OPD", "Private Cardiologist (Salt Lake)", "NRS Clinic"],
        healthStatus: {
          activeDiagnoses: [
            {
              id: "dx-t2dm",
              condition: "Type 2 Diabetes Mellitus",
              conditionBn: "টাইপ ২ ডায়াবেটিস",
              icd10Code: "E11",
              onsetYear: 2016,
              status: "active",
              recordedAt: "SSKM Hospital OPD",
            },
            {
              id: "dx-htn",
              condition: "Essential Hypertension",
              conditionBn: "উচ্চ রক্তচাপ",
              icd10Code: "I10",
              onsetYear: 2018,
              status: "active",
              recordedAt: "Private Cardiologist (Salt Lake)",
            },
            {
              id: "dx-cad",
              condition: "Coronary Artery Disease (Post-Stent)",
              conditionBn: "হৃদরোগ (স্টেন্ট বসানো)",
              icd10Code: "I25.1",
              onsetYear: 2023,
              status: "active",
              recordedAt: "SSKM Cardiology",
            },
          ],
          activeMedications: [
            {
              id: "med-telmi-40",
              genericName: "Telmisartan",
              brandName: "Telma 40",
              therapeuticClass: "arb",
              dose: "40 mg",
              frequency: "Once daily",
              timing: ["morning", "after-food"],
              startDate: d45,
              sourcePrescriptionId: "doc-cardio-02",
              prescribedBy: "Dr. R. Sen (Cardiologist)",
              facility: "Private Cardiologist (Salt Lake)",
              status: "active",
            },
            {
              id: "med-metformin-500",
              genericName: "Metformin",
              brandName: "Glycomet 500",
              therapeuticClass: "biguanide",
              dose: "500 mg",
              frequency: "Twice daily",
              timing: ["morning", "night", "after-food"],
              startDate: d122,
              sourcePrescriptionId: "doc-sskm-01",
              prescribedBy: "Dr. S. Banerjee",
              facility: "SSKM Hospital OPD",
              status: "active",
            },
            {
              id: "med-aspirin-75",
              genericName: "Aspirin",
              brandName: "Ecosprin 75",
              therapeuticClass: "antiplatelet",
              dose: "75 mg",
              frequency: "Once daily",
              timing: ["afternoon", "after-food"],
              startDate: d122,
              sourcePrescriptionId: "doc-cardio-02",
              prescribedBy: "Dr. R. Sen (Cardiologist)",
              facility: "Private Cardiologist (Salt Lake)",
              status: "active",
            },
            {
              id: "med-clopi-75",
              genericName: "Clopidogrel",
              brandName: "Clopilet 75",
              therapeuticClass: "antiplatelet",
              dose: "75 mg",
              frequency: "Once daily",
              timing: ["morning", "after-food"],
              startDate: d122,
              sourcePrescriptionId: "doc-cardio-02",
              prescribedBy: "Dr. R. Sen (Cardiologist)",
              facility: "Private Cardiologist (Salt Lake)",
              status: "active",
            },
            {
              id: "med-aceclo",
              genericName: "Aceclofenac + Paracetamol",
              brandName: "Zerodol-P",
              therapeuticClass: "nsaid",
              dose: "100 mg + 325 mg",
              frequency: "Twice daily (knee pain)",
              timing: ["morning", "night", "after-food"],
              startDate: d5,
              sourcePrescriptionId: "doc-local-03",
              prescribedBy: "Local Clinic Chamber",
              facility: "Private Clinic (Behala)",
              status: "active",
            },
            {
              id: "med-panto-40",
              genericName: "Pantoprazole",
              brandName: "Pan 40",
              therapeuticClass: "ppi",
              dose: "40 mg",
              frequency: "Once daily",
              timing: ["morning", "before-food"],
              startDate: d10,
              sourcePrescriptionId: "doc-local-03",
              prescribedBy: "Local Clinic Chamber",
              facility: "Private Clinic (Behala)",
              status: "active",
            },
          ],
          supersededMedications: [
            {
              id: "med-telmi-20",
              genericName: "Telmisartan",
              brandName: "Telma 20",
              therapeuticClass: "arb",
              dose: "20 mg",
              frequency: "Once daily",
              timing: ["morning", "after-food"],
              startDate: d122,
              sourcePrescriptionId: "doc-sskm-01",
              prescribedBy: "Dr. S. Banerjee",
              facility: "SSKM Hospital OPD",
              status: "superseded",
              replacedByMedicationId: "med-telmi-40",
              supersededDate: d45,
              supersededNote: "Up-titrated from 20 mg to 40 mg at Salt Lake Cardiology review",
            },
          ],
          verifiedAllergies: [
            {
              id: "alg-pen",
              substance: "Penicillin",
              reaction: "Severe rash & wheezing",
              severity: "severe",
              verifiedDate: d122,
              sourceFacility: "SSKM Hospital OPD",
            },
          ],
          keyVitalsAndLabs: [
            {
              id: "lab-creat-14",
              name: "Serum Creatinine",
              numericValue: 1.7,
              value: "1.7",
              unit: "mg/dL",
              date: d14,
              labSource: "Suraksha Diagnostics (Kolkata)",
              referenceFlag: "high",
              loincCode: "2160-0",
            },
            {
              id: "lab-egfr-14",
              name: "eGFR",
              numericValue: 28,
              value: "28",
              unit: "mL/min/1.73m²",
              date: d14,
              labSource: "Suraksha Diagnostics (Kolkata)",
              referenceFlag: "critical",
              loincCode: "33914-3",
            },
            {
              id: "lab-hba1c-122",
              name: "HbA1c",
              numericValue: 7.8,
              value: "7.8",
              unit: "%",
              date: d122,
              labSource: "SSKM Pathology Lab",
              referenceFlag: "high",
              loincCode: "4548-4",
            },
            {
              id: "lab-bp-10",
              name: "BP",
              value: "142/88",
              unit: "mmHg",
              date: d10,
              labSource: "Private Cardiologist (Salt Lake)",
              referenceFlag: "high",
              loincCode: "85354-9",
            },
            {
              id: "lab-plt-28",
              name: "Platelets",
              numericValue: 185,
              value: "185",
              unit: "×10³/µL",
              date: d28,
              labSource: "Apollo Diagnostics",
              referenceFlag: "normal",
              loincCode: "777-3",
            },
            {
              id: "lab-inr-28",
              name: "INR",
              numericValue: 1.1,
              value: "1.1",
              unit: "ratio",
              date: d28,
              labSource: "Apollo Diagnostics",
              referenceFlag: "normal",
              loincCode: "6301-6",
            },
            {
              id: "lab-wt-10",
              name: "Weight",
              numericValue: 72,
              value: "72",
              unit: "kg",
              date: d10,
              labSource: "Private Cardiologist (Salt Lake)",
              referenceFlag: "normal",
              loincCode: "29463-7",
            },
          ],
          lastReconciledAt: d5,
        },
        documents: [
          {
            id: "doc-local-03",
            patientId: "abha-subrata-64m",
            type: "prescription",
            title: "Knee Pain Chamber Slip",
            facility: "Private Clinic (Behala)",
            date: d5,
            fileName: "behala-clinic-rx.jpg",
            confidenceScore: 0.91,
            reconciled: true,
            uploadedAt: d5,
            extractedPayload: {
              facility: "Private Clinic (Behala)",
              doctor: "Dr. M. Ghosh",
              date: d5,
              diagnoses: [{ condition: "Osteoarthritis knee pain" }],
              medications: [
                {
                  genericName: "Aceclofenac + Paracetamol",
                  brandName: "Zerodol-P",
                  dose: "100 mg + 325 mg",
                  frequency: "Twice daily",
                  timing: ["morning", "night", "after-food"],
                  therapeuticClass: "nsaid",
                },
              ],
              labs: [],
              allergies: [],
            },
          },
          {
            id: "doc-lab-14",
            patientId: "abha-subrata-64m",
            type: "lab_report",
            title: "Renal Function Panel (Creatinine & eGFR)",
            facility: "Suraksha Diagnostics (Kolkata)",
            date: d14,
            fileName: "suraksha-rft-report.pdf",
            confidenceScore: 0.97,
            reconciled: true,
            uploadedAt: d14,
            extractedPayload: {
              facility: "Suraksha Diagnostics (Kolkata)",
              doctor: "Lab Report",
              date: d14,
              diagnoses: [],
              medications: [],
              labs: [
                { name: "Serum Creatinine", value: "1.7", numericValue: 1.7, unit: "mg/dL", referenceFlag: "high" },
                { name: "eGFR", value: "28", numericValue: 28, unit: "mL/min/1.73m²", referenceFlag: "critical" },
              ],
              allergies: [],
            },
          },
          {
            id: "doc-cardio-02",
            patientId: "abha-subrata-64m",
            type: "prescription",
            title: "Cardiology Follow-up & Telmisartan Dose Increase",
            facility: "Private Cardiologist (Salt Lake)",
            date: d45,
            fileName: "saltlake-cardio-rx.jpg",
            confidenceScore: 0.94,
            reconciled: true,
            uploadedAt: d45,
            extractedPayload: {
              facility: "Private Cardiologist (Salt Lake)",
              doctor: "Dr. R. Sen",
              date: d45,
              diagnoses: [{ condition: "Essential Hypertension" }],
              medications: [
                {
                  genericName: "Telmisartan",
                  brandName: "Telma 40",
                  dose: "40 mg",
                  frequency: "Once daily",
                  timing: ["morning", "after-food"],
                  therapeuticClass: "arb",
                },
              ],
              labs: [],
              allergies: [],
            },
          },
          sampleSskmRx(),
        ],
        consent: {
          patientId: "abha-subrata-64m",
          coreStorage: true,
          doctorSharing: true,
          anonymizedAIImprovement: false,
          shareToken: "DEMO-SUBRATA-QR",
          shareTtl: "24h",
          shareExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: nowIso,
        },
      },
      {
        id: "abha-maya-60f",
        abhaAddress: "maya.chatterjee@abdm",
        name: "Maya Chatterjee",
        nameBn: "মায়া চ্যাটার্জি",
        age: 60,
        sex: "F",
        bloodGroup: "O+",
        city: "Kolkata",
        relationship: "Mother",
        primaryHospitals: ["NRS Medical College OPD"],
        healthStatus: {
          activeDiagnoses: [
            {
              id: "dx-hypo",
              condition: "Hypothyroidism",
              conditionBn: "থাইরয়েড সমস্যা",
              icd10Code: "E03.9",
              onsetYear: 2019,
              status: "active",
              recordedAt: "NRS Medical College OPD",
            },
          ],
          activeMedications: [
            {
              id: "med-thyro",
              genericName: "Levothyroxine",
              brandName: "Thyronorm 50",
              therapeuticClass: "other",
              dose: "50 mcg",
              frequency: "Once daily (empty stomach)",
              timing: ["morning", "before-food"],
              startDate: d122,
              sourcePrescriptionId: "doc-maya-01",
              prescribedBy: "Dr. P. Roy",
              facility: "NRS Medical College OPD",
              status: "active",
            },
          ],
          supersededMedications: [],
          verifiedAllergies: [],
          keyVitalsAndLabs: [
            {
              id: "lab-maya-bp",
              name: "BP",
              value: "124/78",
              unit: "mmHg",
              date: d28,
              labSource: "NRS OPD",
              referenceFlag: "normal",
            },
          ],
          lastReconciledAt: d28,
        },
        documents: [],
        consent: {
          patientId: "abha-maya-60f",
          coreStorage: true,
          doctorSharing: false,
          anonymizedAIImprovement: false,
          updatedAt: nowIso,
        },
      },
    ],
    auditLogs: [
      {
        id: "aud-01",
        patientId: "abha-subrata-64m",
        who: "Anirban Chatterjee (Caregiver)",
        when: nowIso,
        action: "consent_updated",
        detail: "Core Storage ON · Doctor Sharing ON · AI Improvement OFF (opt-in)",
      },
      {
        id: "aud-02",
        patientId: "abha-subrata-64m",
        who: "CareVault Reconciler",
        when: d45,
        action: "document_reconciled",
        detail: "Superseded Telmisartan 20 mg → Telmisartan 40 mg (Salt Lake Cardiology)",
      },
    ],
  };
}
