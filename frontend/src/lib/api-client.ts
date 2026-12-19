import type {
  AllergyRecord,
  HospitalId,
  LabTestRecord,
  MedicineRecord,
  PatientPassportState,
  VisitRecord,
} from '@/data/carebridge';

export interface BriefingRequest {
  patient_id: string;
  hospital: HospitalId;
  reason: string;
  proposed?: string;
}

export interface BriefingAlert {
  severity: 'red' | 'amber';
  title: string;
  detail: string;
}

export interface BriefingResponse {
  mode: 'live' | 'demo';
  hospital: HospitalId;
  reason: string;
  proposed?: string;
  allergies: AllergyRecord[];
  activeMeds: MedicineRecord[];
  recentTests: LabTestRecord[];
  allergyAlerts: BriefingAlert[];
  duplicateTestAlerts: BriefingAlert[];
  summaryText: string;
}

export interface NewVisitPayload {
  patient_id: string;
  hospital: HospitalId;
  date: string;
  diagnosis: string;
  medicines: string[];
  allergies: string[];
  labTests: string[];
  consent: boolean;
}

export interface CorrectionPayload {
  patient_id: string;
  memory_id: string;
  target_type: 'medicine' | 'visit';
  target_id: string;
  updated_text: string;
  mark_stopped?: boolean;
}

export interface ExtractedPrescription {
  hospital: HospitalId;
  diagnosis: string;
  medicines: string;
  allergies: string;
  labTests: string;
  mode: 'live' | 'demo';
}

const CONFIGURED_API_URL = (import.meta.env.VITE_API_URL || '').trim();
const API_BASE_URL = CONFIGURED_API_URL.replace(/\/+$/, '');
const HAS_LIVE_BACKEND = Boolean(API_BASE_URL);

const PENICILLIN_CLASS = [
  'amoxicillin',
  'ampicillin',
  'penicillin',
  'augmentin',
  'co-amoxiclav',
  'piperacillin',
  'cloxacillin',
];

const NSAID_CLASS = ['ibuprofen', 'diclofenac', 'naproxen', 'aceclofenac'];

function detectClashes(
  proposedText: string,
  passport: PatientPassportState,
): {
  allergyAlerts: BriefingAlert[];
  duplicateTestAlerts: BriefingAlert[];
} {
  const allergyAlerts: BriefingAlert[] = [];
  const duplicateTestAlerts: BriefingAlert[] = [];
  const normalized = proposedText.trim().toLowerCase();

  if (!normalized) {
    return { allergyAlerts, duplicateTestAlerts };
  }

  for (const allergy of passport.allergies) {
    const substance = allergy.substance.toLowerCase();
    const isPenicillinAllergy = substance.includes('penicillin');
    const isNsaidAllergy =
      substance.includes('nsaid') || substance.includes('ibuprofen');

    const matchedPenicillin =
      isPenicillinAllergy &&
      PENICILLIN_CLASS.find((drug) => normalized.includes(drug));
    const matchedNsaid =
      isNsaidAllergy && NSAID_CLASS.find((drug) => normalized.includes(drug));
    const directMatch = normalized.includes(substance);

    if (matchedPenicillin || matchedNsaid || directMatch) {
      const matchedDrug = matchedPenicillin || matchedNsaid || allergy.substance;
      allergyAlerts.push({
        severity: 'red',
        title: `${allergy.substance} allergy vs. "${matchedDrug}"`,
        detail: `Recorded at ${allergy.recordedAt} (${allergy.date}): ${allergy.reaction}. Avoid ${matchedDrug} and choose a non-cross-reactive alternative.`,
      });
    }
  }

  for (const test of passport.labTests) {
    if (test.daysAgo > 30) continue;
    const testKey = test.name.toLowerCase().replace(/\s+test$/i, '');
    if (
      normalized.includes(testKey) ||
      normalized.includes(test.name.toLowerCase())
    ) {
      duplicateTestAlerts.push({
        severity: 'amber',
        title: `${test.name} already completed ${test.daysAgo} days ago`,
        detail: `Result at ${test.facility} (${test.date}): ${test.result}. Consider reviewing the existing report before reordering.`,
      });
    }
  }

  return { allergyAlerts, duplicateTestAlerts };
}

export function buildLocalBriefing(
  req: BriefingRequest,
  passport: PatientPassportState,
): BriefingResponse {
  const activeMeds = passport.medicines.filter((m) => m.status === 'Active');
  const recentTests = passport.labTests.filter((t) => t.daysAgo <= 30);
  const { allergyAlerts, duplicateTestAlerts } = detectClashes(
    req.proposed ?? '',
    passport,
  );

  return {
    mode: 'demo',
    hospital: req.hospital,
    reason: req.reason,
    proposed: req.proposed,
    allergies: passport.allergies,
    activeMeds,
    recentTests,
    allergyAlerts,
    duplicateTestAlerts,
    summaryText: `OPD Briefing for ${req.hospital} (${req.reason}): ${passport.allergies.length} critical allergy, ${activeMeds.length} active medicines, ${recentTests.length} recent lab tests within 30 days.`,
  };
}

export const carebridgeApi = {
  baseUrl: API_BASE_URL,

  async generateBriefing(
    req: BriefingRequest,
    passport: PatientPassportState,
  ): Promise<BriefingResponse> {
    if (HAS_LIVE_BACKEND) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/briefing`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
        });
        if (res.ok) {
          const data = (await res.json()) as Partial<BriefingResponse>;
          return {
            ...buildLocalBriefing(req, passport),
            ...data,
            mode: 'live',
          };
        }
      } catch {
        // Backend offline — fall back to Demo Mode memory engine
      }
    }
    return buildLocalBriefing(req, passport);
  },

  async saveVisit(payload: NewVisitPayload): Promise<{
    mode: 'live' | 'demo';
    visit: VisitRecord;
  }> {
    const hospitalBadgeMap: Record<HospitalId, string> = {
      'SSKM Hospital': 'SSKM',
      'NRS Medical College': 'NRS',
      'Calcutta Medical College': 'Medical College',
      'Private Clinic': 'Private Clinic',
    };

    const localVisit: VisitRecord = {
      id: `vis-${Date.now()}`,
      memoryId: `mem_${Date.now()}`,
      date: payload.date,
      hospital: payload.hospital,
      hospitalBadge: hospitalBadgeMap[payload.hospital],
      diagnosis: payload.diagnosis,
      medicines: payload.medicines,
      allergies: payload.allergies,
      labTests: payload.labTests,
      status: payload.allergies.length > 0 ? 'Allergy Recorded' : 'Active',
    };

    if (HAS_LIVE_BACKEND) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/visits`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = (await res.json()) as { memory_id?: string; id?: string };
          return {
            mode: 'live',
            visit: {
              ...localVisit,
              id: data.id ?? localVisit.id,
              memoryId: data.memory_id ?? localVisit.memoryId,
            },
          };
        }
      } catch {
        // Backend offline — continue in Demo Mode
      }
    }

    return { mode: 'demo', visit: localVisit };
  },

  async correctMemory(payload: CorrectionPayload): Promise<{ mode: 'live' | 'demo' }> {
    if (HAS_LIVE_BACKEND) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/memories/correct`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          return { mode: 'live' };
        }
      } catch {
        // Backend offline — continue in Demo Mode
      }
    }
    return { mode: 'demo' };
  },

  async forgetHistory(patientId: string): Promise<{ mode: 'live' | 'demo' }> {
    if (HAS_LIVE_BACKEND) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/forget`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patient_id: patientId }),
        });
        if (res.ok) {
          return { mode: 'live' };
        }
      } catch {
        // Backend offline — continue in Demo Mode
      }
    }
    return { mode: 'demo' };
  },

  async extractPrescription(file?: File): Promise<ExtractedPrescription> {
    if (file && HAS_LIVE_BACKEND) {
      try {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch(`${API_BASE_URL}/api/extract-prescription`, {
          method: 'POST',
          body: formData,
        });
        if (res.ok) {
          const data = (await res.json()) as Partial<ExtractedPrescription>;
          return {
            hospital: data.hospital ?? 'SSKM Hospital',
            diagnosis: data.diagnosis ?? '',
            medicines: data.medicines ?? '',
            allergies: data.allergies ?? '',
            labTests: data.labTests ?? '',
            mode: 'live',
          };
        }
      } catch {
        // Backend offline — fall back to demo extraction
      }
    }

    return {
      hospital: 'SSKM Hospital',
      diagnosis: 'Acute pharyngitis & mild fever (from prescription scan)',
      medicines: 'Azithromycin 500mg OD x 3 days, Paracetamol 650mg SOS',
      allergies: '',
      labTests: 'CBC',
      mode: 'demo',
    };
  },
};
