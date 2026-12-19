"use client";

import { useState, type Ref } from "react";
import { FlaskConical, LoaderCircle, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import { ConfirmDialog } from "./ConfirmDialog";
import { useI18n } from "./LanguageProvider";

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

interface ConsentCardProps {
  patientName: string;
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
export function ConsentCard({ patientName, hospitalName, loading = false, onGrant, checkboxRef }: ConsentCardProps) {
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
        <TestDataBadge />
      </div>

      <h3 id="consent-title" className="text-xl font-bold text-slate-900">
        {t("consentTitle")}
      </h3>
      <p className="mt-1 text-base font-semibold text-slate-800">{patientName}</p>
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
        className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-teal-700 px-4 py-3 font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <ShieldCheck className="size-5" aria-hidden />}
        {loading ? t("loading") : t("openRecord")}
      </button>

      <p className="mt-4 text-center text-xs text-slate-500">{t("testDataNote")}</p>
    </section>
  );
}

interface SessionToolbarProps {
  patientName: string;
  hospitalName: string;
  onEndSession: () => void;
  onRequestDelete: () => void;
}

/** Once the record is open: whose it is, the TEST DATA badge, End session and Delete My History. */
export function SessionToolbar({ patientName, hospitalName, onEndSession, onRequestDelete }: SessionToolbarProps) {
  const { t } = useI18n();
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium text-teal-800">
        <ShieldCheck className="size-5 shrink-0" aria-hidden />
        <span>
          {patientName} · {hospitalName}
        </span>
        <TestDataBadge />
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
