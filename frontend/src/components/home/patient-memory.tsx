import {
  Building2,
  FlaskConical,
  Globe,
  History,
  LockKeyhole,
  Pill,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  HOSPITALS,
  type HospitalId,
  type PatientPassportState,
} from '@/data/carebridge';
import type { Locale, Translations } from '@/lib/i18n';

interface PatientMemoryProps {
  passport: PatientPassportState;
  activeHospital: HospitalId;
  onHospitalChange: (hospital: HospitalId) => void;
  onToggleConsent: () => void;
  onDeleteHistory: () => Promise<void>;
  onResetDemo: () => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  historyDeleted: boolean;
  t: Translations;
}

export function PatientMemory({
  passport,
  activeHospital,
  onHospitalChange,
  onToggleConsent,
  onDeleteHistory,
  onResetDemo,
  locale,
  onLocaleChange,
  historyDeleted,
  t,
}: PatientMemoryProps) {
  const activeMeds = passport.medicines.filter((m) => m.status === 'Active');
  const recentLabs = passport.labTests.filter((lab) => lab.daysAgo <= 30);
  const distinctHospitals = Array.from(
    new Set(passport.visits.map((v) => v.hospitalBadge)),
  );

  return (
    <section id="patient-memory" className="section specialties">
      <div className="section-top">
        <div>
          <div className="eyebrow">{t.memory.eyebrow}</div>
          <h2>
            {t.memory.titleLine1}
            <br />
            <span className="serif">{t.memory.titleLine2Serif}</span>
          </h2>
        </div>

        <p className="section-aside">{t.memory.aside}</p>
      </div>

      <div className="hospital-switcher-bar">
        <div className="hospital-switcher-meta">
          <Building2 size={15} />
          <span>{t.memory.hospitalSwitcherLabel}:</span>
        </div>
        <div
          className="hospital-pills"
          role="group"
          aria-label={t.memory.hospitalSwitcherLabel}
        >
          {HOSPITALS.map((hospital) => (
            <button
              key={hospital.id}
              type="button"
              aria-pressed={activeHospital === hospital.id}
              onClick={() => onHospitalChange(hospital.id)}
            >
              {locale === 'bn' ? hospital.labelBn : hospital.id}
            </button>
          ))}
        </div>
      </div>

      {historyDeleted && (
        <div className="memory-cleared-banner" role="status">
          <span>{t.memory.deletedBanner}</span>
          <button
            type="button"
            className="button button-green"
            onClick={onResetDemo}
          >
            <RotateCcw size={15} />
            {t.memory.cards.resetDemoBtn}
          </button>
        </div>
      )}

      <div className="specialties-grid">
        {/* 1. Critical Allergies */}
        <article className="specialty-card memory-card">
          <div className="specialty-card-head">
            <span className="specialty-icon" aria-hidden="true">
              <ShieldAlert size={22} strokeWidth={1.7} />
            </span>
            <span className="memory-pill-count memory-pill-danger">
              {passport.allergies.length} {t.memory.cards.allergiesCountLabel}
            </span>
          </div>
          <h3>{t.memory.cards.allergiesTitle}</h3>
          {passport.allergies.length === 0 ? (
            <p>{t.memory.cards.allergiesEmpty}</p>
          ) : (
            <ul className="memory-mini-list">
              {passport.allergies.map((alg) => (
                <li key={alg.id}>
                  <strong>{alg.substance}</strong> — {alg.reaction}{' '}
                  <span className="memory-meta-inline">({alg.recordedAt})</span>
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* 2. Active Medicines */}
        <article className="specialty-card memory-card">
          <div className="specialty-card-head">
            <span className="specialty-icon" aria-hidden="true">
              <Pill size={22} strokeWidth={1.7} />
            </span>
            <span className="memory-pill-count">{activeMeds.length}</span>
          </div>
          <h3>{t.memory.cards.medicinesTitle}</h3>
          {activeMeds.length === 0 ? (
            <p>{t.memory.cards.medicinesEmpty}</p>
          ) : (
            <>
              <ul className="memory-mini-list">
                {activeMeds.map((med) => (
                  <li key={med.id}>
                    <strong>{med.name}</strong> · {med.dose}
                  </li>
                ))}
              </ul>
              <p className="memory-card-footnote">
                {t.memory.cards.medicinesActiveNote}
              </p>
            </>
          )}
        </article>

        {/* 3. Recent Lab Tests */}
        <article className="specialty-card memory-card">
          <div className="specialty-card-head">
            <span className="specialty-icon" aria-hidden="true">
              <FlaskConical size={22} strokeWidth={1.7} />
            </span>
            <span className="memory-pill-count memory-pill-amber">
              {recentLabs.length} · {t.memory.cards.labsRecentTag}
            </span>
          </div>
          <h3>{t.memory.cards.labsTitle}</h3>
          {passport.labTests.length === 0 ? (
            <p>{t.memory.cards.labsEmpty}</p>
          ) : (
            <ul className="memory-mini-list">
              {passport.labTests.slice(0, 3).map((lab) => (
                <li key={lab.id}>
                  <strong>{lab.name}</strong> ({lab.result}){' '}
                  {lab.daysAgo <= 30 && (
                    <span className="lab-recent-dot">· {lab.daysAgo}d</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </article>

        {/* 4. Past Visits & Hospitals */}
        <article className="specialty-card memory-card">
          <div className="specialty-card-head">
            <span className="specialty-icon" aria-hidden="true">
              <History size={22} strokeWidth={1.7} />
            </span>
            <span className="memory-pill-count">{passport.visits.length}</span>
          </div>
          <h3>{t.memory.cards.visitsTitle}</h3>
          <p>{t.memory.cards.visitsSummary}</p>
          <div className="hospital-chip-row">
            {distinctHospitals.map((hosp) => (
              <span className="mini-tag" key={hosp}>
                {hosp}
              </span>
            ))}
          </div>
        </article>

        {/* 5. Consent & Privacy */}
        <article className="specialty-card memory-card">
          <div className="specialty-card-head">
            <span className="specialty-icon" aria-hidden="true">
              <LockKeyhole size={22} strokeWidth={1.7} />
            </span>
            <span
              className={`memory-pill-count ${
                passport.consentActive ? 'memory-pill-ok' : 'memory-pill-danger'
              }`}
            >
              {passport.consentActive ? 'ON' : 'OFF'}
            </span>
          </div>
          <h3>{t.memory.cards.consentTitle}</h3>
          <p>
            {passport.consentActive
              ? t.memory.cards.consentGranted
              : t.memory.cards.consentPaused}
          </p>
          <div className="memory-card-actions">
            <button
              type="button"
              className="mini-action-btn"
              onClick={onToggleConsent}
            >
              {passport.consentActive
                ? t.memory.cards.consentTogglePause
                : t.memory.cards.consentToggleEnable}
            </button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  className="mini-action-btn mini-action-danger"
                >
                  <Trash2 size={13} />
                  {t.memory.cards.deleteHistoryBtn}
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {t.memory.cards.deleteConfirmTitle}
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    {t.memory.cards.deleteConfirmDesc}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>
                    {t.memory.cards.deleteCancelAction}
                  </AlertDialogCancel>
                  <AlertDialogAction onClick={() => void onDeleteHistory()}>
                    {t.memory.cards.deleteConfirmAction}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </article>

        {/* 6. Language Support */}
        <article className="specialty-card memory-card">
          <div className="specialty-card-head">
            <span className="specialty-icon" aria-hidden="true">
              <Globe size={22} strokeWidth={1.7} />
            </span>
            <span className="memory-pill-count">
              {locale === 'en' ? 'EN' : 'বাং'}
            </span>
          </div>
          <h3>{t.memory.cards.languageTitle}</h3>
          <p>{t.memory.cards.languageSummary}</p>
          <div className="memory-card-actions">
            <button
              type="button"
              className={`mini-action-btn ${
                locale === 'en' ? 'mini-action-active' : ''
              }`}
              onClick={() => onLocaleChange('en')}
            >
              {t.nav.langEn}
            </button>
            <button
              type="button"
              className={`mini-action-btn ${
                locale === 'bn' ? 'mini-action-active' : ''
              }`}
              onClick={() => onLocaleChange('bn')}
            >
              {t.nav.langBn}
            </button>
          </div>
          <p className="memory-card-footnote">{t.memory.cards.languageHint}</p>
        </article>
      </div>
    </section>
  );
}
