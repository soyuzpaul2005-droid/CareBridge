import { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  FileText,
  LockKeyhole,
  Mic,
  MicOff,
  Upload,
} from 'lucide-react';
import { HOSPITALS, type HospitalId } from '@/data/carebridge';
import { carebridgeApi, type NewVisitPayload } from '@/lib/api-client';
import type { Locale, Translations } from '@/lib/i18n';

type CaptureTab = 'text' | 'voice' | 'scan';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AddVisitProps {
  patientId: string;
  activeHospital: HospitalId;
  locale: Locale;
  onSaveVisit: (payload: NewVisitPayload) => Promise<void>;
  t: Translations;
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AddVisit({
  patientId,
  activeHospital,
  locale,
  onSaveVisit,
  t,
}: AddVisitProps) {
  const [activeTab, setActiveTab] = useState<CaptureTab>('text');
  const [hospital, setHospital] = useState<HospitalId>(activeHospital);
  const [date, setDate] = useState(getTodayIso);
  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState('');
  const [allergies, setAllergies] = useState('');
  const [labTests, setLabTests] = useState('');
  const [consent, setConsent] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice Note state
  const [speechLang, setSpeechLang] = useState<'en-IN' | 'bn-IN'>(
    locale === 'bn' ? 'bn-IN' : 'en-IN',
  );
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Scan Prescription state
  const [scanFileName, setScanFileName] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  useEffect(() => {
    setHospital(activeHospital);
  }, [activeHospital]);

  useEffect(() => {
    setSpeechLang(locale === 'bn' ? 'bn-IN' : 'en-IN');
  }, [locale]);

  const speechSupported =
    typeof window !== 'undefined' &&
    ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const toggleVoiceRecording = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const recognition = new SpeechRec();
    recognition.lang = speechLang;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const pieces: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const item = event.results[i][0];
        if (item?.transcript) pieces.push(item.transcript);
      }
      setTranscript(pieces.join(' '));
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  const applyTranscriptToForm = () => {
    if (!transcript.trim()) return;
    setDiagnosis(transcript.trim());
    setActiveTab('text');
  };

  const runPrescriptionExtraction = async (file?: File) => {
    setIsExtracting(true);
    setScanNotice(null);
    if (file) setScanFileName(file.name);
    try {
      const extracted = await carebridgeApi.extractPrescription(file);
      setHospital(extracted.hospital);
      setDiagnosis(extracted.diagnosis);
      setMedicines(extracted.medicines);
      setAllergies(extracted.allergies);
      setLabTests(extracted.labTests);
      setScanNotice(t.addVisit.scan.extractedNotice);
      setActiveTab('text');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);

    if (!diagnosis.trim()) {
      setErrorMsg(t.addVisit.errorDiagnosis);
      return;
    }
    if (!consent) {
      setErrorMsg(t.addVisit.errorConsent);
      return;
    }

    const splitList = (value: string) =>
      value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    setIsSubmitting(true);
    try {
      await onSaveVisit({
        patient_id: patientId,
        hospital,
        date,
        diagnosis: diagnosis.trim(),
        medicines: splitList(medicines),
        allergies: splitList(allergies),
        labTests: splitList(labTests),
        consent,
      });
      setIsSuccess(true);
      setDiagnosis('');
      setMedicines('');
      setAllergies('');
      setLabTests('');
      setTranscript('');
      setScanFileName(null);
      setScanNotice(null);
      setConsent(false);
    } catch {
      setErrorMsg(t.addVisit.errorGeneric);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="add-visit" className="appointment-section">
      <div className="appointment-copy">
        <div className="eyebrow">{t.addVisit.eyebrow}</div>
        <h2>
          {t.addVisit.titleLine1}
          <br />
          {t.addVisit.titleLine2Prefix}{' '}
          <span className="serif">{t.addVisit.titleLine2Serif}</span>
        </h2>
        <p>{t.addVisit.description}</p>

        <div className="privacy-note">
          <LockKeyhole size={18} />
          <span>
            {t.addVisit.privacyNoteLine1}
            <br />
            {t.addVisit.privacyNoteLine2}
          </span>
        </div>

        <p className="request-note">{t.addVisit.disclaimerNote}</p>
      </div>

      <div className="appointment-form-wrap">
        {isSuccess ? (
          <div className="form-success" role="status">
            <CheckCircle2 size={42} />
            <h3>{t.addVisit.successTitle}</h3>
            <p>{t.addVisit.successDesc}</p>
            <button
              type="button"
              className="button button-green"
              onClick={() => setIsSuccess(false)}
            >
              {t.addVisit.addAnotherBtn} <ArrowUpRight size={17} />
            </button>
          </div>
        ) : (
          <div>
            <div className="capture-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'text'}
                onClick={() => setActiveTab('text')}
              >
                <FileText size={15} />
                {t.addVisit.tabs.text}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'voice'}
                onClick={() => setActiveTab('voice')}
              >
                <Mic size={15} />
                {t.addVisit.tabs.voice}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'scan'}
                onClick={() => setActiveTab('scan')}
              >
                <Camera size={15} />
                {t.addVisit.tabs.scan}
              </button>
            </div>

            {activeTab === 'voice' && (
              <div className="capture-panel">
                <h3>{t.addVisit.voice.title}</h3>
                <p>{t.addVisit.voice.subtitle}</p>

                <div className="voice-controls">
                  <div className="lang-toggle" role="group">
                    <button
                      type="button"
                      aria-pressed={speechLang === 'en-IN'}
                      onClick={() => setSpeechLang('en-IN')}
                    >
                      en-IN
                    </button>
                    <button
                      type="button"
                      aria-pressed={speechLang === 'bn-IN'}
                      onClick={() => setSpeechLang('bn-IN')}
                    >
                      bn-IN (বাংলা)
                    </button>
                  </div>

                  {speechSupported ? (
                    <button
                      type="button"
                      className="button button-green"
                      onClick={toggleVoiceRecording}
                    >
                      {isListening ? <MicOff size={16} /> : <Mic size={16} />}
                      {isListening
                        ? t.addVisit.voice.stopBtn
                        : t.addVisit.voice.startBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="mini-action-btn"
                      onClick={() =>
                        setTranscript(
                          speechLang === 'bn-IN'
                            ? 'এসএসকেএম হাসপাতালে গলা ব্যথা ও জ্বরের জন্য দেখানো হয়েছে।'
                            : 'Visited NRS OPD for persistent throat infection and fever.',
                        )
                      }
                    >
                      {t.addVisit.voice.samplePhraseBtn}
                    </button>
                  )}
                </div>

                {!speechSupported && (
                  <p className="capture-hint">{t.addVisit.voice.unsupported}</p>
                )}

                <textarea
                  rows={3}
                  className="capture-textarea"
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder={t.addVisit.voice.transcriptPlaceholder}
                />

                <button
                  type="button"
                  className="mini-action-btn mini-action-active"
                  onClick={applyTranscriptToForm}
                  disabled={!transcript.trim()}
                >
                  {t.addVisit.voice.applyToFormBtn}
                </button>
              </div>
            )}

            {activeTab === 'scan' && (
              <div className="capture-panel">
                <h3>{t.addVisit.scan.title}</h3>
                <p>{t.addVisit.scan.subtitle}</p>

                <label className="scan-dropzone">
                  <Upload size={22} />
                  <span>{t.addVisit.scan.dropHint}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void runPrescriptionExtraction(file);
                    }}
                  />
                </label>

                {scanFileName && (
                  <p className="capture-hint">
                    {t.addVisit.scan.fileSelected} {scanFileName}
                  </p>
                )}
                {isExtracting && (
                  <p className="capture-hint">{t.addVisit.scan.extracting}</p>
                )}

                <button
                  type="button"
                  className="mini-action-btn"
                  onClick={() => void runPrescriptionExtraction()}
                  disabled={isExtracting}
                >
                  {t.addVisit.scan.noFileBtn}
                </button>
              </div>
            )}

            {scanNotice && (
              <p className="scan-success-note" role="status">
                {scanNotice}
              </p>
            )}

            <form onSubmit={(e) => void handleSubmit(e)}>
              <div className="form-grid">
                <label>
                  <span>{t.addVisit.fields.hospital}</span>
                  <select
                    value={hospital}
                    onChange={(e) => setHospital(e.target.value as HospitalId)}
                  >
                    {HOSPITALS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {locale === 'bn' ? item.labelBn : item.id}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>{t.addVisit.fields.date}</span>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </label>

                <label className="form-span-2">
                  <span>{t.addVisit.fields.diagnosis}</span>
                  <input
                    type="text"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder={t.addVisit.fields.diagnosisPlaceholder}
                    required
                  />
                </label>

                <label className="form-span-2">
                  <span>{t.addVisit.fields.medicines}</span>
                  <input
                    type="text"
                    value={medicines}
                    onChange={(e) => setMedicines(e.target.value)}
                    placeholder={t.addVisit.fields.medicinesPlaceholder}
                  />
                </label>

                <label>
                  <span>{t.addVisit.fields.allergies}</span>
                  <input
                    type="text"
                    value={allergies}
                    onChange={(e) => setAllergies(e.target.value)}
                    placeholder={t.addVisit.fields.allergiesPlaceholder}
                  />
                </label>

                <label>
                  <span>{t.addVisit.fields.labTests}</span>
                  <input
                    type="text"
                    value={labTests}
                    onChange={(e) => setLabTests(e.target.value)}
                    placeholder={t.addVisit.fields.labTestsPlaceholder}
                  />
                </label>
              </div>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>{t.addVisit.consentLabel}</span>
              </label>

              <button
                type="submit"
                className="button button-green submit-button"
                disabled={isSubmitting}
              >
                {isSubmitting ? t.addVisit.savingBtn : t.addVisit.saveBtn}
                <ArrowUpRight size={18} />
              </button>

              <p className="form-footnote">{t.addVisit.footnote}</p>

              {errorMsg && (
                <p className="field-error" role="alert">
                  {errorMsg}
                </p>
              )}
            </form>
          </div>
        )}
      </div>
    </section>
  );
}
