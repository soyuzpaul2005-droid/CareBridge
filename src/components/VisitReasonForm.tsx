"use client";

import { useId, useState, type FormEvent } from "react";
import { ClipboardList, LoaderCircle, Plus, Sparkles } from "lucide-react";
import type { TranslationKey } from "@/lib/i18n";
import type { Proposals } from "@/lib/types";
import { useI18n } from "./LanguageProvider";

const QUICK_REASONS: TranslationKey[] = ["chipThroat", "chipFever", "chipFollowUp", "chipChestPain", "chipBloodCheck"];

interface VisitReasonFormProps {
  initialReason?: string;
  initialProposed?: Proposals;
  loading: boolean;
  onSubmit: (reason: string, proposed: Proposals) => void;
}

/** "Amoxicillin 500mg, HbA1c" -> ["Amoxicillin 500mg", "HbA1c"] */
function splitList(text: string): string[] {
  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Step one after consent: why the patient came today, and what you might prescribe. */
export function VisitReasonForm({ initialReason = "", initialProposed, loading, onSubmit }: VisitReasonFormProps) {
  const { t } = useI18n();
  const ids = useId();
  const [reason, setReason] = useState(initialReason);
  const [medicines, setMedicines] = useState(initialProposed?.medicines.join(", ") ?? "");
  const [tests, setTests] = useState(initialProposed?.tests.join(", ") ?? "");
  const [tooShort, setTooShort] = useState(false);

  /** A chip adds its words to the reason, so several can be combined. */
  function addChip(text: string) {
    setTooShort(false);
    setReason((current) => {
      const trimmed = current.trim();
      if (!trimmed) return text;
      if (trimmed.toLowerCase().includes(text.toLowerCase())) return current;
      return `${trimmed}, ${text}`;
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) return setTooShort(true);
    onSubmit(reason.trim(), { medicines: splitList(medicines), tests: splitList(tests) });
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <span className="mb-4 flex size-12 items-center justify-center rounded-full bg-teal-50 text-teal-700">
        <ClipboardList className="size-7" aria-hidden />
      </span>
      <label htmlFor={`${ids}-reason`} className="block text-2xl font-bold text-slate-900">
        {t("reasonTitle")}
      </label>
      <p className="mt-1 text-slate-600">{t("reasonHint")}</p>

      <input
        id={`${ids}-reason`}
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          setTooShort(false);
        }}
        autoFocus
        autoComplete="off"
        maxLength={500}
        placeholder={t("reasonPlaceholder")}
        aria-invalid={tooShort}
        aria-describedby={tooShort ? `${ids}-error` : undefined}
        className="mt-4 w-full rounded-lg border-2 border-slate-300 px-4 py-3 text-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
      />

      <div className="mt-3" role="group" aria-label={t("quickReasons")}>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">{t("quickReasons")}</p>
        <div className="flex flex-wrap gap-2">
          {QUICK_REASONS.map((key) => {
            const text = t(key);
            const picked = reason.toLowerCase().includes(text.toLowerCase());
            return (
              <button
                key={key}
                type="button"
                aria-pressed={picked}
                onClick={() => addChip(text)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                  picked
                    ? "border-teal-700 bg-teal-700 text-white"
                    : "border-slate-300 bg-white text-slate-800 hover:border-teal-600 hover:bg-teal-50"
                }`}
              >
                {!picked && <Plus className="size-3.5" aria-hidden />}
                {text}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${ids}-medicines`} className="block text-sm font-semibold text-slate-800">
            {t("proposedLabel")}
          </label>
          <input
            id={`${ids}-medicines`}
            value={medicines}
            onChange={(e) => setMedicines(e.target.value)}
            autoComplete="off"
            placeholder={t("proposedPlaceholder")}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
          />
        </div>
        <div>
          <label htmlFor={`${ids}-tests`} className="block text-sm font-semibold text-slate-800">
            {t("proposedTestsLabel")}
          </label>
          <input
            id={`${ids}-tests`}
            value={tests}
            onChange={(e) => setTests(e.target.value)}
            autoComplete="off"
            placeholder={t("proposedTestsPlaceholder")}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
          />
        </div>
      </div>

      {tooShort && (
        <p id={`${ids}-error`} role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {t("reasonTooShort")}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-teal-700 px-4 py-3.5 text-lg font-bold text-white shadow-sm transition-colors hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
      >
        {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Sparkles className="size-5" aria-hidden />}
        {loading ? t("loading") : t("getBriefing")}
      </button>
    </form>
  );
}
