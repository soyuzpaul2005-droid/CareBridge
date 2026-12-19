"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { LoaderCircle, OctagonAlert, X } from "lucide-react";
import { useI18n } from "./LanguageProvider";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  /** danger: a red confirm button, for something that cannot be undone. */
  tone?: "danger" | "default";
  /** A box the user must tick before confirming. */
  acknowledge?: string;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}

/**
 * A modal confirmation built on <dialog>, which brings focus trapping, Escape
 * to close and an inert page behind it.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busyLabel,
  tone = "default",
  acknowledge,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function close() {
    if (busy) return;
    setTicked(false);
    onClose();
  }

  async function confirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
      setTicked(false);
    }
  }

  const danger = tone === "danger";

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${ids}-title`}
      aria-describedby={`${ids}-body`}
      onCancel={(e) => {
        e.preventDefault(); // Escape: close through React state.
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close(); // A click on the backdrop.
      }}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/60"
    >
      <div className="p-6">
        <div className="flex items-start gap-3">
          {danger && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
              <OctagonAlert className="size-6" aria-hidden />
            </span>
          )}
          <h2 id={`${ids}-title`} className="flex-1 pt-1.5 text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="-m-1 rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">{t("cancel")}</span>
          </button>
        </div>

        <div id={`${ids}-body`} className="mt-3 space-y-2 text-slate-700">
          {children}
        </div>

        {acknowledge && (
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-slate-300 bg-slate-50 p-3 has-checked:border-red-400 has-checked:bg-red-50">
            <input
              type="checkbox"
              checked={ticked}
              onChange={(e) => setTicked(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-red-700"
            />
            <span className="text-sm font-medium">{acknowledge}</span>
          </label>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            autoFocus
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={busy || (Boolean(acknowledge) && !ticked)}
            className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 ${
              danger ? "bg-red-700 hover:bg-red-800" : "bg-teal-700 hover:bg-teal-800"
            }`}
          >
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {busy ? (busyLabel ?? t("loading")) : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
