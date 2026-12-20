"use client";

import { useId, useState, type FormEvent } from "react";
import {
  Camera,
  CircleCheck,
  Keyboard,
  LoaderCircle,
  Mic,
  OctagonAlert,
  Paperclip,
  Plus,
  Save,
  TriangleAlert,
  X,
} from "lucide-react";
import { HOSPITALS } from "@/data/hospitals";
import { api } from "@/lib/api";
import type { PrescriptionExtraction } from "@/lib/extraction/schema";
import { formatDate, localize, type TranslationKey } from "@/lib/i18n";
import type { VisitInput } from "@/lib/schemas";
import type { ClashAlert, HospitalId, IsoDate, LabFlag, SaveVisitResult } from "@/lib/types";
import { clashText, problemText, type UiProblem } from "@/lib/uiText";
import { EntryRows, type Column } from "./EntryRows";
import { useI18n } from "./LanguageProvider";
import { ClashTester } from "./visit/ClashTester";
import { PhotoScan } from "./visit/PhotoScan";
import { VoiceInput } from "./visit/VoiceInput";

type Tab = "text" | "voice" | "photo";

const TABS: { id: Tab; label: TranslationKey; icon: typeof Keyboard; beta?: boolean }[] = [
  { id: "text", label: "tabText", icon: Keyboard },
  { id: "voice", label: "tabVoice", icon: Mic },
  { id: "photo", label: "tabPhoto", icon: Camera, beta: true },
];

type DiagnosisRow = { name: string; chronic: boolean };
type MedicineRow = { name: string; dose: string; frequency: string; status: string };
type AllergyRow = { substance: string; reaction: string; severity: string };
type LabRow = { name: string; result: string; unit: string; flag: string };

const DIAGNOSIS_COLUMNS: Column<DiagnosisRow>[] = [
  { key: "name", label: "name" },
  { key: "chronic", label: "chronic", kind: "checkbox" },
];
const MEDICINE_COLUMNS: Column<MedicineRow>[] = [
  { key: "name", label: "name", width: "flex-1 basis-32" },
  { key: "dose", label: "dose", width: "w-24" },
  { key: "frequency", label: "frequency", width: "flex-1 basis-40" },
  {
    key: "status",
    label: "statusActive",
    kind: "select",
    options: [
      { value: "active", label: "statusActive" },
      { value: "stopped", label: "statusStopped" },
    ],
  },
];
const ALLERGY_COLUMNS: Column<AllergyRow>[] = [
  { key: "substance", label: "substance", width: "flex-1 basis-28" },
  { key: "reaction", label: "reaction", width: "w-32" },
  {
    key: "severity",
    label: "severity",
    kind: "select",
    options: [
      { value: "severe", label: "severe" },
      { value: "moderate", label: "moderate" },
      { value: "mild", label: "mild" },
    ],
  },
];
const LAB_COLUMNS: Column<LabRow>[] = [
  { key: "name", label: "testName", width: "flex-1 basis-28" },
  { key: "result", label: "result", width: "w-28" },
  { key: "unit", label: "unit", width: "w-20" },
  {
    key: "flag",
    label: "flagLabel",
    kind: "select",
    options: [
      { value: "", label: "flagUnset" },
      { value: "normal", label: "flagNormal" },
      { value: "high", label: "flagHigh" },
      { value: "low", label: "flagLow" },
      { value: "critical", label: "flagCritical" },
    ],
  },
];

const field =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30";

/** Which demo hospital a name on a document refers to, if any. */
function matchHospital(name: string | null): HospitalId | null {
  const n = (name ?? "").toLowerCase();
  if (!n) return null;
  if (n.includes("sskm") || n.includes("pg hospital")) return "sskm";
  if (n.includes("nrs") || n.includes("nil ratan")) return "nrs";
  if (n.includes("medical college") || n.includes("cmc")) return "mck";
  if (n.includes("clinic") || n.includes("nursing home") || n.includes("chamber")) return "private";
  return null;
}

interface VisitFormProps {
  patientId: string;
  /** The hospital using CareBridge now: its consent covers the save. */
  hospitalId: HospitalId;
  hospitalName: string;
  /** Today on the clinical clock: the default, and latest, visit date. */
  date: IsoDate;
  onSaved: (result: SaveVisitResult) => void;
  /** Called with every API error, so lost consent can end the session. */
  onError: (err: unknown) => void;
}

type Status =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "saved" }
  | { kind: "clash"; alerts: ClashAlert[] }
  | { kind: "error"; problem: UiProblem };

/**
 * Record a visit. Text Entry holds every field and is where the visit is
 * saved; Voice Input and Photo Scan fill those fields for review.
 */
export function VisitForm({ patientId, hospitalId, hospitalName, date: today, onSaved, onError }: VisitFormProps) {
  const { lang, t } = useI18n();
  const ids = useId();
  const formId = `${ids}-visit`;
  const [tab, setTab] = useState<Tab>("text");
  const [visitHospitalId, setVisitHospitalId] = useState<HospitalId>(hospitalId);
  const [date, setDate] = useState<IsoDate>(today);
  const [doctor, setDoctor] = useState("");
  const [notes, setNotes] = useState("");
  const [diagnoses, setDiagnoses] = useState<DiagnosisRow[]>([]);
  const [medicines, setMedicines] = useState<MedicineRow[]>([]);
  const [allergies, setAllergies] = useState<AllergyRow[]>([]);
  const [labs, setLabs] = useState<LabRow[]>([]);
  const [dictated, setDictated] = useState(false);
  const [photo, setPhoto] = useState<{ name: string; dataUrl?: string; uncertain: string[] } | null>(null);
  const [notice, setNotice] = useState<TranslationKey | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  /** The doctor confirms the patient agreed to this visit being recorded (TEST DATA only). */
  const [consented, setConsented] = useState(false);

  /** Any edit clears a pending clash warning, so the check runs again. */
  const edit =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      if (status.kind !== "busy") setStatus({ kind: "idle" });
    };

  function addFromPhoto(x: PrescriptionExtraction, fileName: string, imageDataUrl?: string) {
    setDiagnoses((rows) => [...rows, ...x.diagnoses]);
    setMedicines((rows) => [...rows, ...x.medicines]);
    setAllergies((rows) => [
      ...rows,
      ...x.allergies.map((a) => ({ substance: a.substance, reaction: a.reaction ?? "", severity: a.severity })),
    ]);
    setLabs((rows) => [
      ...rows,
      ...x.labTests.map((l) => ({ name: l.name, result: l.result ?? "", unit: l.unit ?? "", flag: l.flag ?? "" })),
    ]);
    if (x.notes) setNotes((n) => (n.trim() ? `${n.trimEnd()}\n${x.notes}` : x.notes));
    if (x.doctor && !doctor.trim()) setDoctor(x.doctor);
    if (x.visitDate && x.visitDate <= today) setDate(x.visitDate);
    const where = matchHospital(x.hospitalOrClinic);
    if (where) setVisitHospitalId(where);
    setPhoto({ name: fileName, dataUrl: imageDataUrl, uncertain: x.uncertain });
    setNotice("addedFromPhoto");
    setStatus({ kind: "idle" });
    setTab("text");
  }

  function buildVisit(): VisitInput | TranslationKey {
    if (date > today) return "futureDate";
    const meds = medicines.filter((m) => m.name.trim());
    if (meds.some((m) => m.status === "active" && !m.dose.trim())) return "missingDose";
    const visit: VisitInput = {
      hospitalId: visitHospitalId,
      date,
      doctor,
      source: photo ? "photo" : dictated ? "voice" : "text",
      summary: notes,
      attachmentName: photo?.name,
      attachmentDataUrl: photo?.dataUrl,
      diagnoses: diagnoses.filter((d) => d.name.trim()),
      medicines: meds.map((m) => ({ ...m, status: m.status === "stopped" ? "stopped" : "active" })),
      allergies: allergies
        .filter((a) => a.substance.trim())
        .map((a) => ({ ...a, severity: a.severity as "severe" | "moderate" | "mild" })),
      labTests: labs
        .filter((l) => l.name.trim())
        .map((l) => ({ name: l.name, result: l.result, unit: l.unit, flag: (l.flag || undefined) as LabFlag | undefined })),
    };
    const hasContent =
      notes.trim() || visit.attachmentName || visit.diagnoses?.length || visit.medicines?.length ||
      visit.allergies?.length || visit.labTests?.length;
    return hasContent ? visit : "missingContent";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!consented) return setStatus({ kind: "error", problem: { key: "avConsentRequired" } });
    if (!doctor.trim()) return setStatus({ kind: "error", problem: { key: "missingDoctor" } });
    const visit = buildVisit();
    if (typeof visit === "string") return setStatus({ kind: "error", problem: { key: visit } });

    const confirmed = status.kind === "clash";
    setStatus({ kind: "busy" });
    try {
      // Check new medicines against allergies first; a second click saves anyway.
      const given = (visit.medicines ?? []).filter((m) => m.status !== "stopped").map((m) => m.name);
      if (!confirmed && given.length > 0) {
        const { clashAlerts } = await api.checkClashes(patientId, given, { hospitalId, doctor });
        if (clashAlerts.length > 0) return setStatus({ kind: "clash", alerts: clashAlerts });
      }

      const result = await api.saveVisit(patientId, visit, { hospitalId, doctor });
      setNotes("");
      setDiagnoses([]);
      setMedicines([]);
      setAllergies([]);
      setLabs([]);
      setPhoto(null);
      setDictated(false);
      setNotice(null);
      setDate(today);
      setVisitHospitalId(hospitalId);
      setConsented(false);
      setStatus({ kind: "saved" });
      onSaved(result);
    } catch (err) {
      setStatus({ kind: "error", problem: { cause: err } });
      onError(err);
    }
  }

  const busy = status.kind === "busy";
  const elsewhere = visitHospitalId !== hospitalId;

  return (
    <section aria-labelledby={`${ids}-title`} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 id={`${ids}-title`} className="text-lg font-bold text-slate-900">
        {t("recordVisit")}
      </h3>
      <p className="mt-0.5 text-sm text-slate-600">
        {t("recordingAt", { hospital: hospitalName, date: formatDate(today, lang) })}
      </p>

      <div role="tablist" aria-label={t("recordVisit")} className="mt-4 grid grid-cols-3 gap-1 rounded-full bg-slate-100 p-1">
        {TABS.map(({ id, label, icon: Icon, beta }) => (
          <button
            key={id}
            id={`${ids}-tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`${ids}-panel`}
            onClick={() => setTab(id)}
            className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-sm font-semibold transition-colors ${
              tab === id ? "bg-white text-teal-800 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {t(label)}
            {beta && (
              <span className="rounded bg-amber-100 px-1 text-[10px] font-bold uppercase text-amber-900">{t("betaTag")}</span>
            )}
          </button>
        ))}
      </div>

      <div id={`${ids}-panel`} role="tabpanel" aria-labelledby={`${ids}-tab-${tab}`}>
        {status.kind === "saved" && (
          <div role="status" className="form-success mt-5">
            <CircleCheck className="size-7 text-teal-700" aria-hidden />
            <h3>{t("avSuccessTitle")}</h3>
            <p>{t("avSuccessDesc")}</p>
            <button
              type="button"
              onClick={() => {
                setTab("text");
                setStatus({ kind: "idle" });
              }}
              className="button button-green mt-4"
            >
              <Plus className="size-4" aria-hidden />
              {t("avAddAnother")}
            </button>
          </div>
        )}

        {status.kind !== "saved" && tab === "voice" && (
          <VoiceInput
            notes={notes}
            setNotes={(v) => {
              setNotes(v);
              if (status.kind !== "busy") setStatus({ kind: "idle" });
            }}
            onDictated={() => setDictated(true)}
            onDone={() => setTab("text")}
          />
        )}

        {status.kind !== "saved" && tab === "photo" && <PhotoScan patientId={patientId} hospitalId={hospitalId} onAdd={addFromPhoto} onError={onError} />}

        {status.kind !== "saved" && tab === "text" && (
          <>
            {notice && (
              <p role="status" className="mt-4 rounded-lg border border-teal-300 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900">
                {t(notice)}
              </p>
            )}

            <form id={formId} onSubmit={handleSubmit} noValidate>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">{t("visitHospital")}</span>
                  <select
                    value={visitHospitalId}
                    onChange={(e) => edit(setVisitHospitalId)(e.target.value as HospitalId)}
                    className={field}
                  >
                    {HOSPITALS.map((h) => (
                      <option key={h.id} value={h.id}>
                        {localize(h.name, lang)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">{t("visitDate")}</span>
                  <input
                    type="date"
                    value={date}
                    max={today}
                    onChange={(e) => edit(setDate)(e.target.value)}
                    className={field}
                  />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">{t("doctor")}</span>
                  <input
                    value={doctor}
                    onChange={(e) => edit(setDoctor)(e.target.value)}
                    placeholder={t("doctorPlaceholder")}
                    autoComplete="off"
                    className={field}
                  />
                </label>
              </div>
              {elsewhere && (
                <p className="mt-2 text-sm text-slate-600">
                  {t("otherHospitalNote", {
                    visitHospital: localize(HOSPITALS.find((h) => h.id === visitHospitalId)!.name, lang),
                    hospital: hospitalName,
                  })}
                </p>
              )}

              <label htmlFor={`${ids}-notes`} className="mt-4 block text-sm font-semibold text-slate-800">
                {t("notes")}
                {dictated && <Mic className="ml-1.5 inline size-3.5 text-teal-700" aria-label={t("tabVoice")} />}
              </label>
              <textarea
                id={`${ids}-notes`}
                value={notes}
                onChange={(e) => edit(setNotes)(e.target.value)}
                rows={3}
                placeholder={t("notesPlaceholder")}
                className={`${field} resize-y`}
              />

              {photo && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-slate-800">
                    <Paperclip className="size-4 text-teal-700" aria-hidden />
                    {photo.name}
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      className="ml-auto rounded p-1 text-slate-400 hover:bg-white hover:text-red-700"
                    >
                      <X className="size-4" aria-hidden />
                      <span className="sr-only">{t("remove")}</span>
                    </button>
                  </p>
                  {photo.uncertain.length > 0 && (
                    <div className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-amber-950">
                      <p className="font-bold">{t("uncertainTitle")}</p>
                      <ul className="mt-1 list-disc pl-5">
                        {photo.uncertain.map((u) => (
                          <li key={u}>{u}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <EntryRows title="diagnosisSection" rows={diagnoses} columns={DIAGNOSIS_COLUMNS} blank={{ name: "", chronic: false }} onChange={edit(setDiagnoses)} />
              <EntryRows
                title="medicinesSection"
                rows={medicines}
                columns={MEDICINE_COLUMNS}
                blank={{ name: "", dose: "", frequency: "", status: "active" }}
                onChange={edit(setMedicines)}
              />
              <EntryRows
                title="allergiesSection"
                rows={allergies}
                columns={ALLERGY_COLUMNS}
                blank={{ substance: "", reaction: "", severity: "moderate" }}
                onChange={edit(setAllergies)}
              />
              <EntryRows
                title="labsSection"
                rows={labs}
                columns={LAB_COLUMNS}
                blank={{ name: "", result: "", unit: "", flag: "" }}
                onChange={edit(setLabs)}
              />
            </form>

            {/* Outside the visit form: it is a small form of its own. */}
            <div className="mt-5">
              <ClashTester patientId={patientId} hospitalId={hospitalId} onError={onError} />
            </div>

            {status.kind === "clash" && (
              <div role="alert" className="mt-4 space-y-2 rounded-lg border border-red-300 bg-red-50 p-3">
                <p className="font-bold text-red-900">{t("clashWarning")}</p>
                {status.alerts.map((a) => {
                  const Icon = a.level === "red" ? OctagonAlert : TriangleAlert;
                  return (
                    <p key={a.id} className={`flex gap-2 text-sm ${a.level === "red" ? "text-red-900" : "text-amber-900"}`}>
                      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
                      {clashText(a, lang)}
                    </p>
                  );
                })}
              </div>
            )}
            {status.kind === "error" && (
              <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
                {problemText(status.problem, lang)}
              </p>
            )}
            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm font-semibold text-slate-800 has-checked:border-teal-600 has-checked:bg-teal-50">
              <input
                type="checkbox"
                checked={consented}
                onChange={(e) => {
                  setConsented(e.target.checked);
                  if (status.kind === "error") setStatus({ kind: "idle" });
                }}
                className="mt-0.5 size-5 shrink-0 accent-teal-700"
              />
              <span>{t("avConsentLabel")}</span>
            </label>

            <button
              type="submit"
              form={formId}
              disabled={busy}
              className={`mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 ${
                status.kind === "clash"
                  ? "bg-red-700 hover:bg-red-800 focus-visible:outline-red-700"
                  : "bg-teal-700 hover:bg-teal-800 focus-visible:outline-teal-700"
              }`}
            >
              {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Save className="size-5" aria-hidden />}
              {busy ? t("saving") : status.kind === "clash" ? t("saveAnyway") : t("saveVisit")}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
