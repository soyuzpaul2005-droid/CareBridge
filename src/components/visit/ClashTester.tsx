"use client";

import { useId, useState, type FormEvent } from "react";
import { CircleCheck, LoaderCircle, OctagonAlert, ShieldAlert, TriangleAlert } from "lucide-react";
import { api } from "@/lib/api";
import type { ClashAlert, HospitalId } from "@/lib/types";
import { clashText, problemText, type UiProblem } from "@/lib/uiText";
import { useI18n } from "../LanguageProvider";

interface ClashTesterProps {
  patientId: string;
  hospitalId: HospitalId;
  onError: (err: unknown) => void;
}

/** Try a medicine against the patient's allergies before writing it down. Saves nothing. */
export function ClashTester({ patientId, hospitalId, onError }: ClashTesterProps) {
  const { lang, t } = useI18n();
  const ids = useId();
  const [medicine, setMedicine] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tested: string; alerts: ClashAlert[] } | null>(null);
  const [problem, setProblem] = useState<UiProblem | null>(null);

  async function check(e: FormEvent) {
    e.preventDefault();
    const names = medicine
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    setBusy(true);
    setProblem(null);
    try {
      const { clashAlerts } = await api.checkClashes(patientId, names, { hospitalId });
      setResult({ tested: names.join(", "), alerts: clashAlerts });
    } catch (err) {
      onError(err);
      setProblem({ cause: err });
    } finally {
      setBusy(false);
    }
  }

  return (
    // A form of its own, so Enter here checks instead of saving the visit.
    <form onSubmit={check} className="rounded-xl border-2 border-slate-200 bg-slate-50 p-4">
      <label htmlFor={`${ids}-med`} className="flex items-center gap-2 font-bold text-slate-900">
        <ShieldAlert className="size-5 text-teal-700" aria-hidden />
        {t("clashTester")}
      </label>
      <p className="mt-0.5 text-sm text-slate-600">{t("clashTesterHint")}</p>
      <div className="mt-3 flex flex-col gap-2 min-[420px]:flex-row">
        <input
          id={`${ids}-med`}
          value={medicine}
          onChange={(e) => {
            setMedicine(e.target.value);
            setResult(null);
          }}
          autoComplete="off"
          placeholder={t("clashTesterPlaceholder")}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30"
        />
        <button
          type="submit"
          disabled={busy || !medicine.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:bg-slate-300 disabled:text-slate-600"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
          {t("checkNow")}
        </button>
      </div>

      <div aria-live="polite">
        {result &&
          (result.alerts.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
              <CircleCheck className="size-4 shrink-0 text-emerald-600" aria-hidden />
              {t("noClashFor", { medicine: result.tested })}
            </p>
          ) : (
            <ul className="mt-3 space-y-1.5 rounded-md border-2 border-red-600 bg-red-50 p-3">
              {result.alerts.map((a) => {
                const red = a.level === "red";
                const Icon = red ? OctagonAlert : TriangleAlert;
                return (
                  <li key={a.id} className="flex items-start gap-2 text-sm font-medium text-red-950">
                    <Icon className={`mt-0.5 size-4 shrink-0 ${red ? "text-red-600" : "text-amber-600"}`} aria-hidden />
                    <span>
                      <span
                        className={`mr-1.5 rounded px-1 py-0.5 text-[11px] font-bold uppercase ${
                          red ? "bg-red-600 text-white" : "bg-amber-400 text-amber-950"
                        }`}
                      >
                        {red ? t("clashAvoid") : t("clashCaution")}
                      </span>
                      {clashText(a, lang)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ))}
        {problem && <p className="mt-2 text-sm font-semibold text-red-700">{problemText(problem, lang)}</p>}
      </div>
    </form>
  );
}
