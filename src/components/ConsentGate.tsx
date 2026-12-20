"use client";

import { useState, type Ref } from "react";
import { Database, FlaskConical, LoaderCircle, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import { useI18n } from "./LanguageProvider";
import { PatientAvatar } from "./PatientAvatar";

export function TestDataBadge() {
  const { t } = useI18n();
  return (
    <span
      title={t("testDataNote")}
      className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-amber-100 px-2.5 py-1 text-xs font-bold tracking-wide text-amber-900"
    >
      <FlaskConical className="size-3.5" aria-hidden />
      {t("testData")}
    </span>
  );
}

export function LivePatientBadge() {
  const { t } = useI18n();
  return (
    <span
      title={t("realPatientNote")}
      className="inline-flex items-center gap-1.5 rounded-full border border-teal-400 bg-teal-50 px-2.5 py-1 text-xs font-bold tracking-wide text-teal-900"
    >
      <Database className="size-3.5" aria-hidden />
      {t("realPatient")}
    </span>
  );
}

interface ConsentCardProps {
  patientName: string;
  patientPhoto?: string;
  isDemo?: boolean;
  hospitalName: string;
  loading?: boolean;
  onGrant: () => void;
  /** The checkbox, so "Enable Sharing" on the memory card can bring it into view. */
  checkboxRef?: Ref<HTMLInputElement>;
}

/**
 * Nothing from the shared record is shown until the patient agrees. Remount
 * it (by key) for each hospital and patient, so the box starts unticked.
 */
export function ConsentCard({
  patientName,
  patientPhoto,
  isDemo = true,
  hospitalName,
  loading = false,
  onGrant,
  checkboxRef,
}: ConsentCardProps) {
  const { t } = useI18n();
  const [agreed, setAgreed] = useState(false);

  return (
    <section
      aria-labelledby="consent-title"
      className="mx-auto mb-6 max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <span className="flex size-12 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <ShieldCheck className="size-7" aria-hidden />
        </span>
        {isDemo ? <TestDataBadge /> : <LivePatientBadge />}
      </div>

      <h3 id="consent-title" className="text-xl font-bold text-slate-900">
        {t("consentTitle")}
      </h3>
      <div className="mt-2 flex items-center gap-3">
        <PatientAvatar name={patientName} photoDataUrl={patientPhoto} size="md" />
        <p className="text-base font-bold text-slate-900">{patientName}</p>
      </div>
      <p className="mt-3 text-slate-700">{t("consentBody", { hospital: hospitalName })}</p>

      <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-300 bg-slate-50 p-4 text-slate-800 has-checked:border-teal-600 has-checked:bg-teal-50">
        <input
          ref={checkboxRef}
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-teal-700"
        />
        <span>{t("consentCheckbox")}</span>
      </label>

      <button
        type="button"
        disabled={!agreed || loading}
        onClick={onGrant}
        className="mt-5 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#183428] px-4 py-3 font-semibold text-[#faf8f3] transition-colors hover:bg-[#214536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#183428] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <ShieldCheck className="size-5" aria-hidden />}
        {loading ? t("loading") : t("openRecord")}
      </button>

      <p className="mt-4 text-center text-xs text-slate-500">
        {isDemo ? t("testDataNote") : t("realPatientNote")}
      </p>
    </section>
  );
}

interface SessionToolbarProps {
  patientName: string;
  patientPhoto?: string;
  isDemo?: boolean;
  hospitalName: string;
  onEndSession: () => void;
  onRequestDelete: () => void;
}

/** Once the record is open: whose it is, badge, End session and Delete My History. */
export function SessionToolbar({
  patientName,
  patientPhoto,
  isDemo = true,
  hospitalName,
  onEndSession,
  onRequestDelete,
}: SessionToolbarProps) {
  const { t } = useI18n();
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5 text-sm font-medium text-teal-800">
        <PatientAvatar name={patientName} photoDataUrl={patientPhoto} size="sm" />
        <span className="font-semibold text-slate-900">
          {patientName} · <span className="font-medium text-teal-800">{hospitalName}</span>
        </span>
        {isDemo ? <TestDataBadge /> : <LivePatientBadge />}
      </div>
      <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        <button
          type="button"
          onClick={onEndSession}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-2 text-sm font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50 sm:flex-none"
        >
          <LogOut className="size-4" aria-hidden />
          {t("endSession")}
        </button>
        <button
          type="button"
          onClick={onRequestDelete}
          aria-haspopup="dialog"
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full border border-red-300 bg-white px-3 py-2 text-sm font-semibold whitespace-nowrap text-red-700 hover:bg-red-50 sm:flex-none"
        >
          <Trash2 className="size-4" aria-hidden />
          {t("deleteMyHistory")}
        </button>
      </div>
    </div>
  );
}

interface DeleteHistoryDialogProps {
  open: boolean;
  patientName: string;
  onClose: () => void;
  /** Erase the patient's whole history. */
  onConfirm: () => Promise<void>;
}

/** Clear / Delete My History, confirmed by ticking a box first. */
export function DeleteHistoryDialog({ open, patientName, onClose, onConfirm }: DeleteHistoryDialogProps) {
  const { t } = useI18n();
  return (
    <ConfirmDialog
      open={open}
      tone="danger"
      title={t("deleteTitle", { name: patientName })}
      confirmLabel={t("deletePermanently")}
      busyLabel={t("deleting")}
      acknowledge={t("deleteAck")}
      onClose={onClose}
      onConfirm={async () => {
        await onConfirm();
        onClose();
      }}
    >
      <p>{t("deleteBody")}</p>
      <p className="font-semibold text-red-800">{t("deleteIrreversible")}</p>
    </ConfirmDialog>
  );
}
