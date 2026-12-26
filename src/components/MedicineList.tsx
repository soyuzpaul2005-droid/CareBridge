"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle, PencilLine, Pill, Square } from "lucide-react";
import { MedicineButton } from "@/components/medicine/MedicineDrawer";
import { getHospital } from "@/data/hospitals";
import { formatDate, localize } from "@/lib/i18n";
import type { Correction } from "@/lib/schemas";
import { problemText, type UiProblem } from "@/lib/uiText";
import type { MedicineRecord } from "@/lib/types";
import { useI18n } from "./LanguageProvider";

export type CorrectHandler = (correction: Correction) => Promise<void>;

const input =
  "w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30";

function MedicineItem({ medicine, onCorrect }: { medicine: MedicineRecord; onCorrect: CorrectHandler }) {
  const { lang, t } = useI18n();
  const [mode, setMode] = useState<"dose" | "stop" | null>(null);
  const [dose, setDose] = useState(medicine.dose);
  const [frequency, setFrequency] = useState(medicine.frequency);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<UiProblem | null>(null);

  function open(next: "dose" | "stop") {
    setMode(next);
    setDose(medicine.dose);
    setFrequency(medicine.frequency);
    setReason("");
    setProblem(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return setProblem({ key: "reasonRequired" });
    if (mode === "dose" && !dose.trim()) return setProblem({ key: "doseRequired" });
    setBusy(true);
    setProblem(null);
    try {
      await onCorrect(
        mode === "dose"
          ? { type: "changeDose", medicineId: medicine.id, dose, frequency, reason }
          : { type: "stopMedicine", medicineId: medicine.id, reason },
      );
      // On success the briefing reloads and this item is replaced.
    } catch (err) {
      setProblem({ cause: err });
      setBusy(false);
    }
  }

  return (
    <li className="rounded-lg border border-slate-200 p-2.5">
      <p className="text-slate-900">
        <span className="font-semibold">
          <MedicineButton medicine={{ genericName: medicine.name, dose: medicine.dose }}>{medicine.name}</MedicineButton>
        </span> <span className="font-semibold text-teal-800">{medicine.dose}</span>
      </p>
      <p className="text-sm text-slate-600">
        {medicine.frequency && `${medicine.frequency} · `}
        {t("since", { date: formatDate(medicine.startedOn, lang) })} · {localize(getHospital(medicine.hospitalId).shortName, lang)}
      </p>
      {!mode && (
        <div className="mt-2 flex gap-1.5">
          <button
            type="button"
            onClick={() => open("stop")}
            aria-label={`${t("stop")}: ${medicine.name}`}
            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-50"
          >
            <Square className="size-3.5" aria-hidden />
            {t("stop")}
          </button>
          <button
            type="button"
            onClick={() => open("dose")}
            aria-label={`${t("changeDose")}: ${medicine.name}`}
            className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-white px-2 py-1 text-xs font-bold text-teal-800 hover:bg-teal-50"
          >
            <PencilLine className="size-3.5" aria-hidden />
            {t("changeDose")}
          </button>
        </div>
      )}

      {mode && (
        <form onSubmit={submit} className="mt-2 space-y-2 border-t border-slate-200 pt-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
            {mode === "dose" ? t("changeDose") : t("stop")}
          </p>
          {mode === "dose" && (
            <div className="grid grid-cols-2 gap-2">
              <input aria-label={t("newDose")} placeholder={t("newDose")} value={dose} onChange={(e) => setDose(e.target.value)} className={input} />
              <input aria-label={t("frequency")} placeholder={t("frequency")} value={frequency} onChange={(e) => setFrequency(e.target.value)} className={input} />
            </div>
          )}
          <input aria-label={t("reasonLabel")} placeholder={t("reasonLabel")} value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
          {problem && <p role="alert" className="text-sm font-semibold text-red-700">{problemText(problem, lang)}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMode(null)} className="rounded-md px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100">
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={busy}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-semibold text-white disabled:bg-slate-300 ${
                mode === "stop" ? "bg-red-700 hover:bg-red-800" : "bg-teal-700 hover:bg-teal-800"
              }`}
            >
              {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
              {t("confirm")}
            </button>
          </div>
        </form>
      )}
    </li>
  );
}

export function MedicineList({ medicines, onCorrect }: { medicines: MedicineRecord[]; onCorrect: CorrectHandler }) {
  const { t } = useI18n();
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-500">
        <Pill className="size-4" aria-hidden />
        {t("medications")}
      </h3>
      {medicines.length === 0 ? (
        <p className="text-slate-700">{t("noMedicines")}</p>
      ) : (
        <ul className="space-y-2">
          {medicines.map((m) => (
            <MedicineItem key={m.id} medicine={m} onCorrect={onCorrect} />
          ))}
        </ul>
      )}
    </section>
  );
}
