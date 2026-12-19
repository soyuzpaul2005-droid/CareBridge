export type HospitalId =
  | 'SSKM Hospital'
  | 'NRS Medical College'
  | 'Calcutta Medical College'
  | 'Private Clinic';

export const HOSPITALS: { id: HospitalId; shortLabel: string; labelBn: string }[] = [
  { id: 'SSKM Hospital', shortLabel: 'SSKM', labelBn: 'এসএসকেএম হাসপাতাল' },
  {
    id: 'NRS Medical College',
    shortLabel: 'NRS',
    labelBn: 'এনআরএস মেডিকেল কলেজ',
  },
  {
    id: 'Calcutta Medical College',
    shortLabel: 'Medical College',
    labelBn: 'কলকাতা মেডিকেল কলেজ',
  },
  {
    id: 'Private Clinic',
    shortLabel: 'Private Clinic',
    labelBn: 'প্রাইভেট ক্লিনিক',
  },
];

export interface AllergyRecord {
  id: string;
  substance: string;
  reaction: string;
  recordedAt: HospitalId;
  date: string;
  memoryId: string;
}

export interface MedicineRecord {
  id: string;
  name: string;
  dose: string;
  status: 'Active' | 'Superseded';
  prescribedAt: HospitalId;
  date: string;
  memoryId: string;
}

export interface LabTestRecord {
  id: string;
  name: string;
  result: string;
  date: string;
  daysAgo: number;
  facility: HospitalId;
  memoryId: string;
}

export type VisitStatus =
  | 'Active'
  | 'Superseded'
  | 'Allergy Recorded'
  | 'Corrected';

export interface VisitRecord {
  id: string;
  memoryId: string;
  date: string;
  hospital: HospitalId;
  hospitalBadge: string;
  diagnosis: string;
  medicines: string[];
  allergies: string[];
  labTests: string[];
  status: VisitStatus;
  correctionNote?: string;
}

export interface PatientPassportState {
  patientId: string;
  consentActive: boolean;
  allergies: AllergyRecord[];
  medicines: MedicineRecord[];
  labTests: LabTestRecord[];
  visits: VisitRecord[];
}

export const heroImage = '/hero-care.jpg';

export function createDemoPassportState(): PatientPassportState {
  return {
    patientId: 'demo_kolkata_patient_01',
    consentActive: true,
    allergies: [
      {
        id: 'alg-penicillin',
        substance: 'Penicillin',
        reaction: 'Severe rash & facial swelling',
        recordedAt: 'SSKM Hospital',
        date: '2026-11-12',
        memoryId: 'mem_alg_01',
      },
    ],
    medicines: [
      {
        id: 'med-metformin',
        name: 'Metformin',
        dose: '500mg BD after meals',
        status: 'Active',
        prescribedAt: 'Calcutta Medical College',
        date: '2026-12-04',
        memoryId: 'mem_med_01',
      },
      {
        id: 'med-amlodipine',
        name: 'Amlodipine',
        dose: '5mg OD morning',
        status: 'Active',
        prescribedAt: 'Private Clinic',
        date: '2026-11-28',
        memoryId: 'mem_med_02',
      },
      {
        id: 'med-glimepiride',
        name: 'Glimepiride',
        dose: '1mg OD (stopped after hypoglycemia)',
        status: 'Superseded',
        prescribedAt: 'SSKM Hospital',
        date: '2026-10-15',
        memoryId: 'mem_med_03',
      },
    ],
    labTests: [
      {
        id: 'lab-hba1c',
        name: 'HbA1c Test',
        result: '7.1%',
        date: '2026-12-04',
        daysAgo: 15,
        facility: 'Calcutta Medical College',
        memoryId: 'mem_lab_01',
      },
      {
        id: 'lab-lipid',
        name: 'Lipid Profile',
        result: 'LDL 112 mg/dL',
        date: '2026-12-01',
        daysAgo: 18,
        facility: 'Private Clinic',
        memoryId: 'mem_lab_02',
      },
      {
        id: 'lab-creatinine',
        name: 'Serum Creatinine',
        result: '0.9 mg/dL',
        date: '2026-09-20',
        daysAgo: 90,
        facility: 'SSKM Hospital',
        memoryId: 'mem_lab_03',
      },
    ],
    visits: [
      {
        id: 'vis-cmc-01',
        memoryId: 'mem_vis_03',
        date: '2026-12-04',
        hospital: 'Calcutta Medical College',
        hospitalBadge: 'Medical College',
        diagnosis: 'Type 2 Diabetes follow-up & glycemic review',
        medicines: ['Metformin 500mg BD after meals'],
        allergies: [],
        labTests: ['HbA1c Test (7.1%)'],
        status: 'Active',
      },
      {
        id: 'vis-priv-01',
        memoryId: 'mem_vis_02',
        date: '2026-11-28',
        hospital: 'Private Clinic',
        hospitalBadge: 'Private Clinic',
        diagnosis: 'Mild essential hypertension management',
        medicines: ['Amlodipine 5mg OD morning'],
        allergies: [],
        labTests: ['Lipid Profile'],
        status: 'Active',
      },
      {
        id: 'vis-sskm-01',
        memoryId: 'mem_vis_01',
        date: '2026-11-12',
        hospital: 'SSKM Hospital',
        hospitalBadge: 'SSKM',
        diagnosis: 'Acute drug hypersensitivity reaction to beta-lactam',
        medicines: ['Glimepiride 1mg OD (stopped)'],
        allergies: ['Penicillin — Severe rash & facial swelling'],
        labTests: [],
        status: 'Allergy Recorded',
      },
      {
        id: 'vis-nrs-00',
        memoryId: 'mem_vis_00',
        date: '2026-10-15',
        hospital: 'NRS Medical College',
        hospitalBadge: 'NRS',
        diagnosis: 'Dose adjustment after mild morning dizziness',
        medicines: ['Glimepiride 1mg OD (superseded)'],
        allergies: [],
        labTests: ['Serum Creatinine (0.9 mg/dL)'],
        status: 'Superseded',
        correctionNote: 'Glimepiride discontinued; switched to Metformin monotherapy.',
      },
    ],
  };
}
