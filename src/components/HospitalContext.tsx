"use client";

import { useState } from "react";
import { Building2, CalendarDays, FastForward } from "lucide-react";
import { HOSPITALS } from "@/data/hospitals";
import { addDays } from "@/lib/dates";
import { formatDate, formatNumber, localize } from "@/lib/i18n";
import type { DemoClock, HospitalId, IsoDate } from "@/lib/types";
import { useI18n } from "./LanguageProvider";

interface HospitalContextProps {
  hospitalId: HospitalId;
  onHospitalChange: (id: HospitalId) => void;
  clock: DemoClock | null;
  /** Demo only. Without it, the real date is shown. */
  onMoveClock?: (date: IsoDate) => void;
  busy: boolean;
}

const WEEK_STEPS = [1, 2, 4];

/** Pick a date, then confirm: typing into a date field changes it one part at a time. */
function DateJump({ clock, busy, onMoveClock }: Pick<HospitalContextProps, "busy"> & { clock: DemoClock; onMoveClock: (date: IsoDate) => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(clock.today);
  const valid = draft > clock.today && draft <= clock.maxDate;

  return (
    <form
      className="mt-2 flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) onMoveClock(draft);
      }}
    >
      <label className="min-w-0 flex-1">
        <span className="sr-only">{t("pickDate")}</span>
        <input
          type="date"
          value={draft}
          min={clock.today}
          max={clock.maxDate}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          className="min-h-9 w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 disabled:opacity-50"
        />
      </label>
      <button
        type="submit"
        disabled={busy || !valid}
        className="min-h-9 shrink-0 rounded-md bg-teal-700 px-3 py-1 text-sm font-semibold text-white hover:bg-teal-800 disabled:bg-slate-300 disabled:text-slate-600"
      >
        {t("go")}
      </button>
    </form>
  );
}

/**
 * Demo control: which hospital the doctor is at, and the clinical date. Moving
 * between hospitals weeks apart acts out a patient's journey across the city.
 */
export function HospitalContext({ hospitalId, onHospitalChange, clock, onMoveClock, busy }: HospitalContextProps) {
  const { lang, t } = useI18n();

  return (
    <section
      aria-labelledby="hospital-context"
      className="grid gap-4 rounded-3xl border border-slate-200 bg-slate-100 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_17rem]"
    >
      <fieldset>
        <legend id="hospital-context" className="mb-3 flex flex-wrap items-center gap-2">
          {onMoveClock && (
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">
              {t("demoMode")}
            </span>
          )}
          <span className="text-lg font-bold text-slate-900">{t("hospitalContext")}</span>
          <span className="text-sm text-slate-600">{t("hospitalContextHint")}</span>
        </legend>
        <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 xl:grid-cols-4">
          {HOSPITALS.map((h) => {
            const active = h.id === hospitalId;
            return (
              <button
                key={h.id}
                type="button"
                aria-pressed={active}
                onClick={() => onHospitalChange(h.id)}
                className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-2xl border-2 px-2.5 py-3 text-left sm:gap-3 sm:px-3 transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                  active
                    ? "border-teal-700 bg-teal-700 text-white shadow-md"
                    : "border-[#e6e3da] bg-[#faf8f3] text-slate-800 hover:-translate-y-0.5 hover:border-[#d2cdc0] hover:bg-[#efece4]"
                }`}
              >
                <Building2 className={`size-5 shrink-0 sm:size-6 ${active ? "text-teal-100" : "text-teal-700"}`} aria-hidden />
                <span className="min-w-0 leading-tight break-words">
                  <span className="block font-bold">
                    {localize(h.name, lang)}
                    {active && (
                      <span className="ml-1.5 inline-block rounded bg-white px-1.5 py-px align-middle text-xs font-bold uppercase tracking-wide text-teal-800">
                        <span className="sr-only">(</span>
                        {t("today")}
                        <span className="sr-only">)</span>
                      </span>
                    )}
                  </span>
                  <span className={`block text-xs ${active ? "text-teal-100" : "text-slate-500"}`}>
                    {localize(h.area, lang)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Clinical date */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          <CalendarDays className="size-4" aria-hidden />
          {t("clinicalDate")}
        </p>
        {clock ? (
          <>
            <p className="mt-1 text-xl font-bold text-slate-900" aria-live="polite">
              {formatDate(clock.today, lang)}
            </p>
            <p
              className={`mt-1 inline-block rounded px-1.5 py-0.5 text-xs font-semibold ${
                clock.offsetDays > 0 ? "bg-amber-100 text-amber-900" : "bg-slate-200 text-slate-700"
              }`}
            >
              {clock.offsetDays > 0
                ? t("simulatedAhead", { n: formatNumber(clock.offsetDays, lang) })
                : t("realDate")}
            </p>
            {onMoveClock && (
              <>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {WEEK_STEPS.map((weeks) => {
                const target = addDays(clock.today, weeks * 7);
                return (
                  <button
                    key={weeks}
                    type="button"
                    disabled={busy || target > clock.maxDate}
                    onClick={() => onMoveClock(target)}
                    className="inline-flex min-h-9 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800 disabled:opacity-50"
                  >
                    <FastForward className="size-3.5" aria-hidden />
                    {t("addWeeks", { n: formatNumber(weeks, lang) })}
                  </button>
                );
              })}
            </div>
            <DateJump key={clock.today} clock={clock} busy={busy} onMoveClock={onMoveClock} />
            <p className="mt-2 text-xs text-slate-500">{t("clockHint")}</p>
              </>
            )}
          </>
        ) : (
          <p className="mt-1 text-slate-500">{t("loading")}</p>
        )}
      </div>
    </section>
  );
}
