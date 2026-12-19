import { useEffect, useState } from 'react';
import { Header } from '@/components/home/header';
import { Hero } from '@/components/home/hero';
import { PatientMemory } from '@/components/home/patient-memory';
import { DoctorBriefing } from '@/components/home/doctor-briefing';
import { VisitTimeline } from '@/components/home/visit-timeline';
import { AddVisit } from '@/components/home/add-visit';
import { PatientInformation } from '@/components/home/patient-information';
import { Footer } from '@/components/home/footer';
import {
  createDemoPassportState,
  type HospitalId,
  type PatientPassportState,
} from '@/data/carebridge';
import {
  buildLocalBriefing,
  carebridgeApi,
  type BriefingResponse,
  type NewVisitPayload,
} from '@/lib/api-client';
import { translations, type Locale } from '@/lib/i18n';

export function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [activeHospital, setActiveHospital] = useState<HospitalId>(
    'NRS Medical College',
  );
  const [passport, setPassport] = useState<PatientPassportState>(() =>
    createDemoPassportState(),
  );
  const [historyDeleted, setHistoryDeleted] = useState(false);

  const [reason, setReason] = useState('Throat infection & fever');
  const [proposed, setProposed] = useState('Amoxicillin 500mg, HbA1c Test');
  const [briefing, setBriefing] = useState<BriefingResponse | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const t = translations[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const handleGenerateBriefing = async (
    overrideReason?: string,
    overrideProposed?: string,
    overrideHospital?: HospitalId,
    overridePassport?: PatientPassportState,
  ) => {
    const targetPassport = overridePassport ?? passport;
    if (!targetPassport.consentActive) return;

    setIsGenerating(true);
    try {
      const nextBriefing = await carebridgeApi.generateBriefing(
        {
          patient_id: targetPassport.patientId,
          hospital: overrideHospital ?? activeHospital,
          reason:
            (overrideReason ?? reason).trim() || t.briefing.quickChips[0],
          proposed: overrideProposed ?? proposed,
        },
        targetPassport,
      );
      setBriefing(nextBriefing);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRunDemo = () => {
    const demoPassport = passport.visits.length
      ? passport
      : createDemoPassportState();
    if (!passport.visits.length) {
      setPassport(demoPassport);
      setHistoryDeleted(false);
    }

    const demoReason =
      locale === 'bn' ? 'গলা ব্যথা ও জ্বর' : 'Throat infection & fever';
    const demoProposed = 'Amoxicillin 500mg, HbA1c Test';

    setActiveHospital('NRS Medical College');
    setReason(demoReason);
    setProposed(demoProposed);

    void handleGenerateBriefing(
      demoReason,
      demoProposed,
      'NRS Medical College',
      demoPassport,
    );

    const el = document.getElementById('doctor-briefing');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleToggleConsent = () => {
    setPassport((prev) => ({
      ...prev,
      consentActive: !prev.consentActive,
    }));
  };

  const handleDeleteHistory = async () => {
    await carebridgeApi.forgetHistory(passport.patientId);
    setPassport((prev) => ({
      ...prev,
      allergies: [],
      medicines: [],
      labTests: [],
      visits: [],
    }));
    setBriefing(null);
    setHistoryDeleted(true);
  };

  const handleResetDemo = () => {
    const fresh = createDemoPassportState();
    setPassport(fresh);
    setHistoryDeleted(false);
    setBriefing(null);
  };

  const handleCorrectMedicine = async (
    medicineId: string,
    memoryId: string,
    newDose: string,
    markStopped: boolean,
  ) => {
    await carebridgeApi.correctMemory({
      patient_id: passport.patientId,
      memory_id: memoryId,
      target_type: 'medicine',
      target_id: medicineId,
      updated_text: newDose,
      mark_stopped: markStopped,
    });

    setPassport((prev) => {
      const updatedMeds = prev.medicines.map((med) =>
        med.id === medicineId
          ? {
              ...med,
              dose: newDose,
              status: markStopped ? ('Superseded' as const) : ('Active' as const),
            }
          : med,
      );
      const targetMed = prev.medicines.find((m) => m.id === medicineId);
      const updatedVisits = targetMed
        ? [
            {
              id: `vis-corr-${Date.now()}`,
              memoryId,
              date: new Date().toISOString().slice(0, 10),
              hospital: activeHospital,
              hospitalBadge:
                activeHospital === 'SSKM Hospital'
                  ? 'SSKM'
                  : activeHospital === 'NRS Medical College'
                    ? 'NRS'
                    : activeHospital === 'Calcutta Medical College'
                      ? 'Medical College'
                      : 'Private Clinic',
              diagnosis: `${targetMed.name} dose corrected`,
              medicines: [`${targetMed.name} ${newDose}`],
              allergies: [],
              labTests: [],
              status: markStopped
                ? ('Superseded' as const)
                : ('Corrected' as const),
              correctionNote: `Updated via correct(): ${targetMed.name} → ${newDose}`,
            },
            ...prev.visits,
          ]
        : prev.visits;

      const nextState: PatientPassportState = {
        ...prev,
        medicines: updatedMeds,
        visits: updatedVisits,
      };

      if (briefing) {
        setBriefing(
          buildLocalBriefing(
            {
              patient_id: nextState.patientId,
              hospital: activeHospital,
              reason,
              proposed,
            },
            nextState,
          ),
        );
      }

      return nextState;
    });
  };

  const handleCorrectVisit = async (
    visitId: string,
    memoryId: string,
    updatedDiagnosis: string,
    correctionNote: string,
  ) => {
    await carebridgeApi.correctMemory({
      patient_id: passport.patientId,
      memory_id: memoryId,
      target_type: 'visit',
      target_id: visitId,
      updated_text: `${updatedDiagnosis}${correctionNote ? ` — ${correctionNote}` : ''}`,
    });

    setPassport((prev) => ({
      ...prev,
      visits: prev.visits.map((visit) =>
        visit.id === visitId
          ? {
              ...visit,
              diagnosis: updatedDiagnosis,
              correctionNote: correctionNote || visit.correctionNote,
              status: 'Corrected',
            }
          : visit,
      ),
    }));
  };

  const handleSaveVisit = async (payload: NewVisitPayload) => {
    const { visit } = await carebridgeApi.saveVisit(payload);

    setPassport((prev) => {
      const nextAllergies = [...prev.allergies];
      for (const item of payload.allergies) {
        const [substancePart, reactionPart] = item.split('—').map((s) => s.trim());
        nextAllergies.unshift({
          id: `alg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          substance: substancePart || item,
          reaction: reactionPart || 'Recorded during OPD visit',
          recordedAt: payload.hospital,
          date: payload.date,
          memoryId: visit.memoryId,
        });
      }

      const nextMeds = [...prev.medicines];
      for (const item of payload.medicines) {
        const [namePart, ...rest] = item.split(' ');
        nextMeds.unshift({
          id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: namePart || item,
          dose: rest.join(' ') || 'As prescribed',
          status: 'Active',
          prescribedAt: payload.hospital,
          date: payload.date,
          memoryId: visit.memoryId,
        });
      }

      const nextLabs = [...prev.labTests];
      for (const item of payload.labTests) {
        nextLabs.unshift({
          id: `lab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: item,
          result: 'Ordered / Recorded',
          date: payload.date,
          daysAgo: 0,
          facility: payload.hospital,
          memoryId: visit.memoryId,
        });
      }

      const nextState: PatientPassportState = {
        ...prev,
        allergies: nextAllergies,
        medicines: nextMeds,
        labTests: nextLabs,
        visits: [visit, ...prev.visits],
      };

      if (briefing) {
        setBriefing(
          buildLocalBriefing(
            {
              patient_id: nextState.patientId,
              hospital: activeHospital,
              reason,
              proposed,
            },
            nextState,
          ),
        );
      }

      return nextState;
    });

    setHistoryDeleted(false);
  };

  return (
    <div className={`page-shell ${locale === 'bn' ? 'locale-bn' : ''}`}>
      <Header
        locale={locale}
        onLocaleChange={setLocale}
        onRunDemo={handleRunDemo}
        t={t}
      />
      <main className="main-content">
        <Hero t={t} />
        <PatientMemory
          passport={passport}
          activeHospital={activeHospital}
          onHospitalChange={setActiveHospital}
          onToggleConsent={handleToggleConsent}
          onDeleteHistory={handleDeleteHistory}
          onResetDemo={handleResetDemo}
          locale={locale}
          onLocaleChange={setLocale}
          historyDeleted={historyDeleted}
          t={t}
        />
        <DoctorBriefing
          passport={passport}
          activeHospital={activeHospital}
          reason={reason}
          proposed={proposed}
          onReasonChange={setReason}
          onProposedChange={setProposed}
          briefing={briefing}
          isGenerating={isGenerating}
          onGenerate={(r, p) => handleGenerateBriefing(r, p)}
          onCorrectMedicine={handleCorrectMedicine}
          t={t}
        />
        <VisitTimeline
          visits={passport.visits}
          onCorrectVisit={handleCorrectVisit}
          t={t}
        />
        <AddVisit
          patientId={passport.patientId}
          activeHospital={activeHospital}
          locale={locale}
          onSaveVisit={handleSaveVisit}
          t={t}
        />
        <PatientInformation t={t} />
      </main>
      <Footer t={t} />
    </div>
  );
}

export default App;
