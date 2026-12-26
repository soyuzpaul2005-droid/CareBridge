"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Camera, Database, LockKeyhole, Plus, RotateCcw, UserPlus, UserRound } from "lucide-react";
import { AddPatientDialog } from "./AddPatientDialog";
import { AdminSheet } from "./AdminSheet";
import { useAuth } from "./AuthProvider";
import { BriefingCard } from "./BriefingCard";
import { ConfirmDialog } from "./ConfirmDialog";
import { ConsentCard, DeleteHistoryDialog, SessionToolbar } from "./ConsentGate";
import { useHackathonDemoHandler } from "./DemoControl";
import { Hero } from "./home/Hero";
import { MemoryCards } from "./home/MemoryCards";
import { PatientInformation } from "./home/PatientInformation";
import { VisitTimeline } from "./home/VisitTimeline";
import { HospitalContext } from "./HospitalContext";
import { useI18n } from "./LanguageProvider";
import { PatientAvatar } from "./PatientAvatar";
import { VisitForm } from "./VisitForm";
import { VisitReasonForm } from "./VisitReasonForm";
import { HACKATHON_DEMO } from "@/data/hackathonDemo";
import { getHospital } from "@/data/hospitals";
import { api, ApiError } from "@/lib/api";
import { formatDate, localize, type TranslationKey } from "@/lib/i18n";
import { compressPatientPhoto } from "@/lib/image";
import type { Correction, VisitAmendmentInput } from "@/lib/schemas";
import type {
  Briefing,
  DemoClock,
  HospitalId,
  IsoDate,
  MemoryBackendKind,
  Passport,
  PatientStorageKind,
  PatientSummary,
  Proposals,
} from "@/lib/types";
import { problemText, type UiProblem } from "@/lib/uiText";

/** Consent given for one patient at one hospital, and what has been read since. */
interface Session {
  key: string;
  reason?: { text: string; proposed: Proposals };
  briefing?: Briefing;
  /** The memory cards and timeline; loaded right after consent. */
  passport?: Passport;
}

/** A status line. Kept as a key, so it follows the language toggle. */
interface Notice {
  key: TranslationKey;
  date?: IsoDate;
}

/** Starts afresh when someone signs in or out, so nothing on screen carries over to the next person. */
export function Dashboard({ patients }: { patients: PatientSummary[] }) {
  const { account, loading } = useAuth();
  return <DashboardView key={loading ? "loading" : (account?.id ?? "guest")} patients={patients} />;
}

function DashboardView({ patients: initialPatients }: { patients: PatientSummary[] }) {
  const { lang, t } = useI18n();
  const { account, isAdmin, loading } = useAuth();
  const router = useRouter();
  const [patients, setPatients] = useState<PatientSummary[]>(initialPatients);
  const [hospitalId, setHospitalId] = useState<HospitalId>("sskm");
  const [patientId, setPatientId] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [passportLoading, setPassportLoading] = useState(false);
  const [problem, setProblem] = useState<UiProblem | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [backend, setBackend] = useState<MemoryBackendKind | null>(null);
  const [storage, setStorage] = useState<PatientStorageKind | null>(null);
  const [clock, setClock] = useState<DemoClock | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [addingPatient, setAddingPatient] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [adminRefresh, setAdminRefresh] = useState(0);
  /** Whose memory space was just erased, so the restore banner can offer it back. */
  const [deletedPatientId, setDeletedPatientId] = useState<string | null>(null);
  const [scrollToBriefing, setScrollToBriefing] = useState(0);
  const consentCheckbox = useRef<HTMLInputElement>(null);
  const quickPhotoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (loading) return;
    api.listPatients().then(
      (r) => {
        setBackend(r.backend);
        setStorage(r.storage);
        setPatients(r.patients);
      },
      (err: unknown) => {
        setBackend(null);
        setStorage(null);
        setProblem({ cause: err });
      },
    );
    // Only the demo runs on a movable date.
    const showClock = (c: DemoClock) => setClock(account ? { ...c, today: c.realToday, offsetDays: 0 } : c);
    api.clock().then(showClock, (err: unknown) => setProblem({ cause: err }));
  }, [account, loading]);

  // Switching hospital or patient starts a new session, so consent is asked again.
  const sessionKey = `${hospitalId}:${patientId}`;
  const active = session?.key === sessionKey ? session : null;
  const hospitalName = localize(getHospital(hospitalId).name, lang);
  const activePatient = patients.find((p) => p.id === patientId);
  const patientName = activePatient?.name ?? patientId;
  const patientPhoto = activePatient?.photoDataUrl;
  const isDemoPatient = activePatient?.isDemo ?? false;
  const access = { hospitalId };

  /** Update the session only if it is still the one the work started in. */
  const patchSession = (key: string, patch: Partial<Session>) =>
    setSession((s) => (s && s.key === key ? { ...s, ...patch } : s));

  /** Lost consent sends the doctor back to the consent screen. Returns true if it did. */
  function consentLost(err: unknown): boolean {
    if (!(err instanceof ApiError && err.code === "consent_required")) return false;
    setSession(null);
    setNotice({ key: "consentExpired" });
    return true;
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (err) {
      if (!consentLost(err)) setProblem({ cause: err });
    } finally {
      setBusy(false);
    }
  }

  /** Read the record for the memory cards and timeline. Errors go to the caller. */
  async function loadPassport(key: string, pid: string, hid: HospitalId) {
    setPassportLoading(true);
    try {
      patchSession(key, { passport: await api.passport(pid, hid) });
    } finally {
      setPassportLoading(false);
    }
  }

  const grant = () =>
    run(async () => {
      await api.grantConsent(patientId, access);
      setNotice(null);
      setDeletedPatientId(null);
      setSession({ key: sessionKey });
      await loadPassport(sessionKey, patientId, hospitalId);
    });

  const loadBriefing = (reason: string, proposed: Proposals) =>
    run(async () => {
      const briefing = await api.briefing(patientId, reason, access, proposed);
      setNotice(null);
      patchSession(sessionKey, { reason: { text: reason, proposed }, briefing });
    });

  /** Reload after a change, keeping today's reason. Errors go to the caller. */
  async function refresh() {
    const reloads: Promise<void>[] = [loadPassport(sessionKey, patientId, hospitalId)];
    if (active?.reason) {
      const reason = active.reason;
      reloads.push(
        api.briefing(patientId, reason.text, access, reason.proposed).then((briefing) => patchSession(sessionKey, { reason, briefing })),
      );
    }
    await Promise.all(reloads);
  }

  /** Errors after a save are shown on the page; lost consent ends the session. */
  const refreshAfterChange = () =>
    refresh().catch((err: unknown) => {
      if (!consentLost(err)) setProblem({ cause: err });
    });

  async function handleCorrect(correction: Correction) {
    try {
      await api.correct(patientId, correction, access);
    } catch (err) {
      consentLost(err);
      throw err; // The medicine row shows what went wrong.
    }
    // Saved. The row stays busy until the briefing has reloaded without it.
    await refreshAfterChange();
    setNotice({ key: "correctionSaved" });
  }

  async function handleAmend(visitId: string, amendment: VisitAmendmentInput) {
    try {
      await api.amendVisit(patientId, visitId, amendment, access);
    } catch (err) {
      consentLost(err);
      throw err; // The timeline editor shows what went wrong.
    }
    await refreshAfterChange();
    setNotice({ key: "tlCorrectionSaved" });
  }

  const endSession = () =>
    run(async () => {
      await api.revokeConsent(patientId, hospitalId);
      setSession(null);
    });

  /** Confirmed in the delete dialog. */
  const deleteHistory = () =>
    run(async () => {
      await api.deletePatientHistory(patientId, hospitalId);
      setSession(null); // Consent went with the memory space.
      setDeletedPatientId(patientId);
      setNotice({ key: "historyDeleted" });
    });

  /** Put the erased demo patient back to their scripted TEST DATA history. */
  const restorePatient = () =>
    run(async () => {
      const r = await api.restoreDemo(patientId);
      setBackend(r.backend);
      setClock(r.clock);
      setSession(null);
      setDeletedPatientId(null);
      setNotice({ key: "memRestored" });
    });

  const resetDemo = () =>
    run(async () => {
      const r = await api.resetDemo();
      setBackend(r.backend);
      setClock(r.clock);
      setSession(null);
      setDeletedPatientId(null);
      setNotice({ key: "demoReset" });
    }).finally(() => setConfirmingReset(false)); // Errors show on the page, so close either way.

  /**
   * The header's "Load Hackathon Demo": Ramesh Das back to his one SSKM visit,
   * then straight to today's NRS briefing with a proposed prescription that
   * trips both alerts. Consent is recorded for this test patient so the demo
   * is one click; any other patient still goes through the consent screen.
   */
  useHackathonDemoHandler(() => {
    const { patientId: demoPatient, hospitalId: demoHospital, visitReason, proposed } = HACKATHON_DEMO;
    const demoAccess = { hospitalId: demoHospital };
    const demoKey = `${demoHospital}:${demoPatient}`;
    return run(async () => {
      setSession(null);
      setNotice(null);
      setConfirmingReset(false);
      setDeletedPatientId(null);
      const r = await api.loadHackathonDemo();
      const listRes = await api.listPatients();
      setPatients(listRes.patients);
      setBackend(r.backend);
      setClock(r.clock);
      setHospitalId(demoHospital);
      setPatientId(demoPatient);
      await api.grantConsent(demoPatient, demoAccess);
      const [briefing, passport] = await Promise.all([
        api.briefing(demoPatient, visitReason, demoAccess, proposed),
        api.passport(demoPatient, demoHospital),
      ]);
      setSession({ key: demoKey, reason: { text: visitReason, proposed }, briefing, passport });
      setNotice({ key: "demoLoaded" });
      setAdminRefresh((n) => n + 1);
      setScrollToBriefing((n) => n + 1);
    });
  });

  // After the demo loads, bring both alert banners into view.
  useEffect(() => {
    if (scrollToBriefing) document.getElementById("briefing")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [scrollToBriefing]);

  /** Days pass: earlier consent lapses on the server, so start again at the consent screen. */
  const moveClock = (date: IsoDate) =>
    run(async () => {
      const next = await api.moveClock(date);
      setClock(next);
      setSession(null);
      setNotice({ key: "clockMoved", date: next.today });
    });

  function switchTo(next: { hospitalId?: HospitalId; patientId?: string }) {
    if (next.hospitalId) setHospitalId(next.hospitalId);
    if (next.patientId) setPatientId(next.patientId);
    setNotice(null);
    setProblem(null);
  }

  /** "Enable Sharing" on the consent card: only the patient's tick opens the record. */
  function focusConsent() {
    const box = consentCheckbox.current;
    if (!box) return;
    box.closest("section")?.scrollIntoView({ behavior: "smooth", block: "center" });
    box.focus({ preventScroll: true });
  }

  function handlePatientCreated(created: PatientSummary, nextStorage: PatientStorageKind) {
    setStorage(nextStorage);
    setPatients((prev) => [created, ...prev.filter((p) => p.id !== created.id)]);
    setPatientId(created.id);
    setSession(null);
    setDeletedPatientId(null);
    setProblem(null);
    setAdminRefresh((n) => n + 1);
    setNotice({ key: "patientAdded" });
  }

  async function handleQuickPhotoPick(file: File | null | undefined) {
    if (!file || !activePatient) return;
    setPhotoBusy(true);
    setProblem(null);
    try {
      const photoDataUrl = await compressPatientPhoto(file);
      const { patient: updated, storage: nextStorage } = await api.updatePatient(activePatient.id, { photoDataUrl });
      setStorage(nextStorage);
      setPatients((prev) => prev.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)));
      setSession((prev) => {
        if (!prev || prev.key !== sessionKey) return prev;
        return {
          ...prev,
          ...(prev.briefing
            ? {
                briefing: {
                  ...prev.briefing,
                  snapshot: { ...prev.briefing.snapshot, photoDataUrl: updated.photoDataUrl },
                },
              }
            : {}),
          ...(prev.passport
            ? {
                passport: {
                  ...prev.passport,
                  snapshot: { ...prev.passport.snapshot, photoDataUrl: updated.photoDataUrl },
                },
              }
            : {}),
        };
      });
      setNotice({ key: "patientPhotoSaved" });
    } catch (err) {
      setProblem({ cause: err });
    } finally {
      setPhotoBusy(false);
      if (quickPhotoInput.current) quickPhotoInput.current.value = "";
    }
  }

  const today = active?.briefing?.asOf ?? clock?.today;
  const deleted = deletedPatientId === patientId && !active;

  return (
    <main className="main-content flex-1">
      <Hero />

      {/* 01 Patient memory: where, who, consent, and what travels with them */}
      <section id="patient-memory" className="section" aria-labelledby="memory-heading">
        <div className="section-top">
          <div>
            <div className="eyebrow">{t("memEyebrow")}</div>
            <h2 id="memory-heading">
              {t("memTitle1")}
              <br />
              <span className="serif">{t("memTitle2")}</span>
            </h2>
          </div>
          <p className="section-aside">{t("memAside")}</p>
        </div>

        <div className="space-y-5">
          <HospitalContext
            hospitalId={hospitalId}
            onHospitalChange={(id) => switchTo({ hospitalId: id })}
            clock={clock}
            onMoveClock={account ? undefined : moveClock}
            busy={busy}
          />

          {/* Patient selector with avatar beside name + Add Patient + quick photo upload */}
          <div className="hospital-switcher-bar !mb-0">
            <div className="flex w-full min-w-0 flex-wrap items-center gap-2.5 sm:w-auto">
              <span className="hospital-switcher-meta shrink-0">
                <UserRound className="size-4" aria-hidden />
                {t("patient")}
              </span>
              <PatientAvatar name={patientName || "?"} photoDataUrl={patientPhoto} size="sm" />
              <select
                aria-label={t("patient")}
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="min-h-10 min-w-0 flex-1 rounded-full border border-[#dedad0] bg-[#faf8f3] px-4 py-2 font-semibold text-[#183428] sm:flex-none focus:border-[#183428] focus:outline-none"
              >
                <option value="">None (select a patient)</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.id})
                  </option>
                ))}
              </select>

              <input
                ref={quickPhotoInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => void handleQuickPhotoPick(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={photoBusy || !activePatient || (isDemoPatient && !isAdmin)}
                onClick={() => quickPhotoInput.current?.click()}
                title={t("patientPhotoHint")}
                className="mini-action-btn min-h-10"
              >
                <Camera className="size-3.5" aria-hidden />
                {patientPhoto ? t("patientChangePhoto") : t("patientAddPhoto")}
              </button>

              <button
                type="button"
                onClick={() => (account ? setAddingPatient(true) : router.push("/account"))}
                aria-haspopup="dialog"
                className="button button-green !px-4 !py-2 !text-xs min-h-10"
              >
                <UserPlus className="size-4" aria-hidden />
                {t("addPatientBtn")}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 ml-auto">
              {(storage || backend) && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                  <Database className="size-3.5" aria-hidden />
                  {storage === "mongodb" ? t("storageMongo") : t("storageMemory")}
                  {backend && (
                    <span>
                      ·{" "}
                      {backend === "geniffy"
                        ? t("backendGeniffy")
                        : backend === "mongo"
                          ? t("backendMongo")
                          : t("backendMock")}
                    </span>
                  )}
                </p>
              )}
              {isAdmin && !account && (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  aria-haspopup="dialog"
                  disabled={busy}
                  className="mini-action-btn min-h-10"
                >
                  <RotateCcw className="size-4" aria-hidden />
                  {t("resetDemo")}
                </button>
              )}
            </div>
          </div>

          {notice && (
            <p role="status" className="rounded-[20px] border border-teal-300 bg-teal-50 px-4 py-2.5 text-sm font-semibold text-teal-900">
              {t(notice.key, notice.date ? { date: formatDate(notice.date, lang) } : undefined)}
            </p>
          )}
          {problem && (
            <p role="alert" className="rounded-[20px] border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-800">
              {problemText(problem, lang)}
            </p>
          )}

          {deleted && isDemoPatient && (
            <div className="memory-cleared-banner !mb-0" role="status">
              <span>{t("memDeletedBanner")}</span>
              <button type="button" className="button button-green" onClick={restorePatient} disabled={busy}>
                <RotateCcw size={15} aria-hidden />
                {t("memRestore")}
              </button>
            </div>
          )}

          {!patientId ? (
            <div className="rounded-[24px] border border-[#e6e3da] bg-[#f4f2ec] px-5 py-6 text-center text-sm text-[#4f6459]">
              {!account && "These are demo patients. Sign in to add your own. "}
              No patient selected. Choose a patient from the dropdown above or click{" "}
              <strong className="text-[#183428]">Add patient</strong> to create a new record.
            </div>
          ) : active ? (
            <SessionToolbar
              patientName={patientName}
              patientPhoto={patientPhoto}
              isDemo={isDemoPatient}
              hospitalName={hospitalName}
              onEndSession={endSession}
              onRequestDelete={() => setConfirmingDelete(true)}
            />
          ) : (
            <ConsentCard
              key={sessionKey}
              patientName={patientName}
              patientPhoto={patientPhoto}
              isDemo={isDemoPatient}
              hospitalName={hospitalName}
              loading={busy}
              onGrant={grant}
              checkboxRef={consentCheckbox}
            />
          )}

          <MemoryCards
            passport={active?.passport ?? null}
            loading={Boolean(active) && passportLoading}
            consentActive={Boolean(active)}
            busy={busy}
            onEnableSharing={focusConsent}
            onPauseSharing={endSession}
            onRequestDelete={() => setConfirmingDelete(true)}
          />

          {isAdmin && !account && <AdminSheet refreshTrigger={adminRefresh} />}
        </div>
      </section>

      {/* 02 Live briefing */}
      <section id="doctor-briefing" className="hospital-story briefing-panel" aria-labelledby="briefing-heading">
        <div className="briefing-panel-head">
          <div>
            <div className="eyebrow">{t("brEyebrow")}</div>
            <h2 id="briefing-heading">
              {t("brTitle1")}
              <br />
              <span className="serif">{t("brTitle2")}</span>
            </h2>
            <p className="briefing-lead">{t("brSubtitle")}</p>
          </div>
          <div className="flex items-center gap-3">
            {backend && (
              <span className="briefing-mode-pill font-semibold text-teal-900">
                {backend === "geniffy"
                  ? t("brSourceLive")
                  : backend === "mongo"
                    ? t("backendMongo")
                    : t("brSourceMock")}
              </span>
            )}
            <span className="story-cross hidden md:flex" aria-hidden="true">
              <Plus size={96} strokeWidth={2.2} />
            </span>
          </div>
        </div>

        <div className="min-w-0">
          {!active && (
            <div className="briefing-locked">
              <LockKeyhole className="size-5 shrink-0" aria-hidden />
              <p>{t("brConsentBlocked")}</p>
              <a href="#patient-memory" className="button button-green">
                {t("openRecord")}
              </a>
            </div>
          )}
          {active && !active.briefing && (
            <VisitReasonForm
              initialReason={active.reason?.text}
              initialProposed={active.reason?.proposed}
              loading={busy}
              onSubmit={loadBriefing}
            />
          )}
          {active?.briefing && (
            <BriefingCard
              briefing={active.briefing}
              currentHospitalId={hospitalId}
              onCorrect={handleCorrect}
              onChangeReason={() => patchSession(sessionKey, { briefing: undefined })}
            />
          )}
        </div>
      </section>

      {/* 03 Visit timeline */}
      <VisitTimeline passport={active?.passport ?? null} loading={Boolean(active) && passportLoading} onAmend={handleAmend} />

      {/* 04 Add a visit */}
      <section id="add-visit" className="appointment-section add-visit-panel" aria-labelledby="add-visit-heading">
        <div className="appointment-copy">
          <div className="eyebrow">{t("avEyebrow")}</div>
          <h2 id="add-visit-heading">
            {t("avTitle1")}
            <br />
            {t("avTitle2Prefix")} <span className="serif">{t("avTitle2Serif")}</span>
          </h2>
          <p>{t("avDescription")}</p>

          <div className="privacy-note">
            <LockKeyhole size={18} className="shrink-0" aria-hidden />
            <span>
              {t("avPrivacy1")}
              <br />
              {t("avPrivacy2")}
            </span>
          </div>

          <p className="request-note">{t("avDisclaimer")}</p>
        </div>

        <div className="appointment-form-wrap min-w-0">
          {active && today ? (
            <VisitForm
              key={`${sessionKey}:${today}`}
              patientId={patientId}
              hospitalId={hospitalId}
              hospitalName={hospitalName}
              date={today}
              onError={consentLost}
              onSaved={() => {
                setNotice(null);
                setAdminRefresh((n) => n + 1);
                void refreshAfterChange();
              }}
            />
          ) : (
            <div className="briefing-locked briefing-locked-light">
              <LockKeyhole className="size-5 shrink-0" aria-hidden />
              <p>{t("avLocked")}</p>
              <a href="#patient-memory" className="button button-green">
                {t("openRecord")}
              </a>
            </div>
          )}
          <p className="form-footnote">{t("avFootnote")}</p>
        </div>
      </section>

      {/* 05 Guide */}
      <PatientInformation />

      <ConfirmDialog
        open={confirmingReset}
        title={t("resetTitle")}
        confirmLabel={t("resetDemo")}
        onClose={() => setConfirmingReset(false)}
        onConfirm={resetDemo}
      >
        <p>{t("resetConfirm")}</p>
      </ConfirmDialog>

      <DeleteHistoryDialog
        open={confirmingDelete}
        patientName={patientName}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={deleteHistory}
      />

      <AddPatientDialog
        open={addingPatient}
        onClose={() => setAddingPatient(false)}
        onCreated={handlePatientCreated}
      />
    </main>
  );
}
