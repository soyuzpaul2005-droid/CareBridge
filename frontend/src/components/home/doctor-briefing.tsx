import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FlaskConical,
  Pencil,
  Pill,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type { HospitalId, PatientPassportState } from '@/data/carebridge';
import type { BriefingResponse } from '@/lib/api-client';
import type { Translations } from '@/lib/i18n';

interface DoctorBriefingProps {
  passport: PatientPassportState;
  activeHospital: HospitalId;
  reason: string;
  proposed: string;
  onReasonChange: (value: string) => void;
  onProposedChange: (value: string) => void;
  briefing: BriefingResponse | null;
  isGenerating: boolean;
  onGenerate: (overrideReason?: string, overrideProposed?: string) => Promise<void>;
  onCorrectMedicine: (
    medicineId: string,
    memoryId: string,
    newDose: string,
    markStopped: boolean,
  ) => Promise<void>;
  t: Translations;
}

export function DoctorBriefing({
  passport,
  activeHospital,
  reason,
  proposed,
  onReasonChange,
  onProposedChange,
  briefing,
  isGenerating,
  onGenerate,
  onCorrectMedicine,
  t,
}: DoctorBriefingProps) {
  const [editingMedId, setEditingMedId] = useState<string | null>(null);
  const [doseDraft, setDoseDraft] = useState('');

  useEffect(() => {
    setEditingMedId(null);
  }, [briefing]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void onGenerate();
  };

  return (
    <section id="doctor-briefing" className="hospital-story briefing-section">
      <div className="hospital-story-left">
        <div>
          <div className="eyebrow">{t.briefing.eyebrow}</div>
          <h2>
            {t.briefing.titleLine1}
            <br />
            <span className="serif">{t.briefing.titleLine2Serif}</span>
          </h2>
          <p className="briefing-lead">{t.briefing.subtitle}</p>
        </div>

        <div className="story-cross" aria-hidden="true">
          <Plus size={112} strokeWidth={2.2} />
        </div>
      </div>

      <div className="hospital-story-right">
        <form className="briefing-form" onSubmit={handleSubmit}>
          <div className="briefing-input-group">
            <label htmlFor="briefing-reason">{t.briefing.reasonLabel}</label>
            <input
              id="briefing-reason"
              type="text"
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              placeholder={t.briefing.reasonPlaceholder}
            />
            <div className="briefing-chips">
              {t.briefing.quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  className={reason === chip ? 'chip-active' : ''}
                  onClick={() => onReasonChange(chip)}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div className="briefing-input-group">
            <label htmlFor="briefing-proposed">
              {t.briefing.proposedLabel}
            </label>
            <div className="briefing-action-row">
              <input
                id="briefing-proposed"
                type="text"
                value={proposed}
                onChange={(e) => onProposedChange(e.target.value)}
                placeholder={t.briefing.proposedPlaceholder}
              />
              <button
                type="submit"
                className="button button-green"
                disabled={isGenerating || !passport.consentActive}
              >
                {isGenerating
                  ? t.briefing.generatingBtn
                  : t.briefing.generateBtn}
                <ArrowUpRight size={17} />
              </button>
            </div>
          </div>
        </form>

        {!passport.consentActive && (
          <div className="briefing-alert briefing-alert-amber" role="alert">
            <AlertTriangle size={18} />
            <div>
              <strong>{t.memory.cards.consentPaused}</strong>
              <p>{t.briefing.consentBlockedMsg}</p>
            </div>
          </div>
        )}

        {briefing && passport.consentActive && (
          <div className="briefing-output" aria-live="polite">
            <div className="briefing-output-meta">
              <span>
                {activeHospital} · {briefing.reason || t.briefing.quickChips[0]}
              </span>
              <span className="briefing-mode-pill">
                {briefing.mode === 'live'
                  ? t.briefing.sourceTagLive
                  : t.briefing.sourceTagDemo}
              </span>
            </div>

            {briefing.allergyAlerts.map((alert) => (
              <div
                key={alert.title}
                className="briefing-alert briefing-alert-red"
                role="alert"
              >
                <ShieldAlert size={19} />
                <div>
                  <strong>
                    {t.briefing.redAlertTitle}: {alert.title}
                  </strong>
                  <p>{alert.detail}</p>
                </div>
              </div>
            ))}

            {briefing.duplicateTestAlerts.map((alert) => (
              <div
                key={alert.title}
                className="briefing-alert briefing-alert-amber"
                role="status"
              >
                <AlertTriangle size={19} />
                <div>
                  <strong>
                    {t.briefing.amberAlertTitle}: {alert.title}
                  </strong>
                  <p>{alert.detail}</p>
                </div>
              </div>
            ))}

            {briefing.allergyAlerts.length === 0 &&
              briefing.duplicateTestAlerts.length === 0 &&
              Boolean(briefing.proposed?.trim()) && (
                <div className="briefing-alert briefing-alert-ok" role="status">
                  <CheckCircle2 size={18} />
                  <div>
                    <p>{t.briefing.noClashNote}</p>
                  </div>
                </div>
              )}

            <div className="briefing-columns">
              {/* Column 1: Allergies */}
              <div className="briefing-col">
                <div className="briefing-col-head">
                  <ShieldAlert size={15} />
                  <h4>{t.briefing.colAllergies}</h4>
                </div>
                {briefing.allergies.length === 0 ? (
                  <p className="briefing-empty">{t.briefing.emptyColumn}</p>
                ) : (
                  <ul>
                    {briefing.allergies.map((alg) => (
                      <li key={alg.id} className="briefing-item-danger">
                        <strong>{alg.substance}</strong>
                        <span>
                          {alg.reaction} · {alg.recordedAt}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Column 2: Active Meds with Stop / Change Dose */}
              <div className="briefing-col">
                <div className="briefing-col-head">
                  <Pill size={15} />
                  <h4>{t.briefing.colActiveMeds}</h4>
                </div>
                {briefing.activeMeds.length === 0 ? (
                  <p className="briefing-empty">{t.briefing.emptyColumn}</p>
                ) : (
                  <ul>
                    {briefing.activeMeds.map((med) => (
                      <li key={med.id}>
                        <div className="briefing-med-row">
                          <div>
                            <strong>{med.name}</strong>
                            <span>
                              {med.dose} · {med.prescribedAt}
                            </span>
                          </div>
                          {editingMedId !== med.id && (
                            <button
                              type="button"
                              className="dose-btn"
                              onClick={() => {
                                setEditingMedId(med.id);
                                setDoseDraft(med.dose);
                              }}
                            >
                              <Pencil size={12} />
                              {t.briefing.stopChangeDoseBtn}
                            </button>
                          )}
                        </div>

                        {editingMedId === med.id && (
                          <div className="dose-editor">
                            <input
                              type="text"
                              value={doseDraft}
                              aria-label={t.briefing.editDosePrompt}
                              onChange={(e) => setDoseDraft(e.target.value)}
                            />
                            <div className="dose-editor-actions">
                              <button
                                type="button"
                                className="dose-btn dose-btn-primary"
                                onClick={() => {
                                  void onCorrectMedicine(
                                    med.id,
                                    med.memoryId,
                                    doseDraft,
                                    false,
                                  );
                                  setEditingMedId(null);
                                }}
                              >
                                {t.briefing.saveDoseBtn}
                              </button>
                              <button
                                type="button"
                                className="dose-btn dose-btn-danger"
                                onClick={() => {
                                  void onCorrectMedicine(
                                    med.id,
                                    med.memoryId,
                                    `${med.dose} (stopped)`,
                                    true,
                                  );
                                  setEditingMedId(null);
                                }}
                              >
                                {t.briefing.stopDoseBtn}
                              </button>
                              <button
                                type="button"
                                className="dose-btn"
                                onClick={() => setEditingMedId(null)}
                              >
                                {t.briefing.cancelBtn}
                              </button>
                            </div>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Column 3: Recent Lab Tests */}
              <div className="briefing-col">
                <div className="briefing-col-head">
                  <FlaskConical size={15} />
                  <h4>{t.briefing.colRecentTests}</h4>
                </div>
                {briefing.recentTests.length === 0 ? (
                  <p className="briefing-empty">{t.briefing.emptyColumn}</p>
                ) : (
                  <ul>
                    {briefing.recentTests.map((lab) => (
                      <li key={lab.id}>
                        <strong>
                          {lab.name} — {lab.result}
                        </strong>
                        <span>
                          {lab.facility} · {lab.date} (
                          {t.briefing.within30DaysBadge})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
