"use client";

import {
  BrainCircuit,
  Camera,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  Clock,
  Droplet,
  FlaskConical,
  History,
  Keyboard,
  Mic,
  OctagonAlert,
  Pill,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";
import { getHospital } from "@/data/hospitals";
import { formatDate, formatNumber, localize, type TranslationKey } from "@/lib/i18n";
import type { AllergySeverity, Briefing, HospitalId, LabFlag, RecentLabTest, VisitSource } from "@/lib/types";
import { clashText } from "@/lib/uiText";
import { useI18n } from "./LanguageProvider";
import { MedicineList, type CorrectHandler } from "./MedicineList";
import { PatientAvatar } from "./PatientAvatar";

const SOURCE: Record<VisitSource, { icon: typeof Keyboard; label: TranslationKey }> = {
  text: { icon: Keyboard, label: "modeText" },
  voice: { icon: Mic, label: "modeVoice" },
  photo: { icon: Camera, label: "modePhoto" },
};

const SEVERITY_LABEL: Record<AllergySeverity, TranslationKey> = {
  severe: "severe",
  moderate: "moderate",
  mild: "mild",
};

const FLAG: Record<LabFlag, { label: TranslationKey; style: string }> = {
  normal: { label: "flagNormal", style: "bg-slate-100 text-slate-700" },
  high: { label: "flagHigh", style: "bg-amber-100 text-amber-900" },
  low: { label: "flagLow", style: "bg-amber-100 text-amber-900" },
  critical: { label: "flagCritical", style: "bg-red-600 text-white" },
};

const heading = "mb-3 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wide text-slate-500";

interface BriefingCardProps {
  briefing: Briefing;
  currentHospitalId: HospitalId;
  onCorrect: CorrectHandler;
  onChangeReason: () => void;
}

/**
 * The 30-second briefing: alerts first, then allergies, medicines and recent
 * tests side by side. The full history is folded away underneath.
 */
export function BriefingCard({ briefing, currentHospitalId, onCorrect, onChangeReason }: BriefingCardProps) {
  const { lang, t } = useI18n();
  const { snapshot, clashAlerts, criticalAllergies, recentLabTests } = briefing;
  const hospitalName = (id: HospitalId) => localize(getHospital(id).name, lang);
  const shortName = (id: HospitalId) => localize(getHospital(id).shortName, lang);
  const ago = (l: RecentLabTest) => (l.daysAgo === 0 ? t("today") : t("daysAgo", { n: formatNumber(l.daysAgo, lang) }));
  const { proposed } = briefing;
  // Tests the doctor wants to order that were done recently: these lead the amber banner.
  const proposedRepeats = proposed.tests.flatMap((p) => (p.duplicateRisk && p.lastDone ? [{ name: p.name, done: p.lastDone }] : []));
  // A result already named against a proposed test is not listed twice.
  const namedAbove = new Set(proposedRepeats.map((p) => p.done.id));
  const repeats = recentLabTests.filter((l) => l.duplicateRisk && !namedAbove.has(l.id));
  const hasProposals = proposed.medicines.length > 0 || proposed.tests.length > 0;

  return (
    <article id="briefing" aria-label={t("briefingTitle")} className="scroll-mt-32 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      {/* Today's reason */}
      <div className="border-b border-teal-200 bg-teal-50 px-4 py-3 sm:px-5">
        <div className="flex items-start gap-3">
          <ClipboardList className="mt-0.5 hidden size-5 shrink-0 text-teal-700 sm:block" aria-hidden />
          <p className="min-w-0 flex-1 text-teal-950">
            <span className="text-xs font-bold uppercase tracking-wide text-teal-700">{t("todaysReason")}</span>
            <span className="block font-semibold [overflow-wrap:anywhere]">{briefing.visitReason}</span>
          </p>
          <button
            type="button"
            onClick={onChangeReason}
            className="min-h-9 shrink-0 rounded-md border border-teal-300 bg-white px-3 py-1.5 text-sm font-semibold text-teal-800 hover:bg-teal-100"
          >
            {t("changeReason")}
          </button>
        </div>
        {hasProposals && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:pl-8" aria-label={t("proposedToday")} role="group">
            <span className="text-xs font-bold uppercase tracking-wide text-teal-700">{t("proposedToday")}:</span>
            {proposed.medicines.map((m) => (
              <span key={`m-${m}`} className="inline-flex max-w-full items-center gap-1 rounded-full border border-teal-300 bg-white px-2 py-0.5 text-sm font-semibold text-teal-950">
                <Pill className="size-3.5 shrink-0 text-teal-700" aria-hidden />
                <span className="[overflow-wrap:anywhere]">{m}</span>
              </span>
            ))}
            {proposed.tests.map((p) => (
              <span key={`t-${p.name}`} className="inline-flex max-w-full flex-wrap items-center gap-x-1 rounded-2xl border border-teal-300 bg-white px-2 py-0.5 text-sm font-semibold text-teal-950">
                <FlaskConical className="size-3.5 shrink-0 text-teal-700" aria-hidden />
                <span className="[overflow-wrap:anywhere]">{p.name}</span>
                {p.lastDone && (
                  <span className="font-normal whitespace-nowrap text-slate-600">· {t("lastDoneAgo", { ago: ago(p.lastDone) })}</span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Snapshot */}
      <header className="border-b border-slate-200 px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">{t("briefingTitle")}</p>
          <p className="text-sm text-slate-500">
            {t("asOf", { date: formatDate(briefing.asOf, lang) })} · {t("patientId")}{" "}
            <span className="font-mono font-semibold text-slate-800">{snapshot.id}</span>
          </p>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <PatientAvatar name={snapshot.name} photoDataUrl={snapshot.photoDataUrl} size="lg" />
          <div className="min-w-0">
            <h3 className="text-2xl font-bold text-slate-900">{snapshot.name}</h3>
            {(snapshot.age !== undefined || snapshot.sex || snapshot.bloodGroup) && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-700">
                {snapshot.age !== undefined && (
                  <span>
                    {formatNumber(snapshot.age, lang)} {t("years")}
                  </span>
                )}
                {snapshot.sex && (
                  <span>
                    · {snapshot.sex === "F" ? t("female") : snapshot.sex === "M" ? t("male") : t("otherSex")}
                  </span>
                )}
                {snapshot.bloodGroup && (
                  <span className="inline-flex items-center gap-1">
                    · <Droplet className="size-4 text-red-600" aria-hidden />
                    {t("bloodGroup")} <strong>{snapshot.bloodGroup}</strong>
                  </span>
                )}
              </p>
            )}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-sm font-semibold text-slate-600">{t("conditions")}:</span>
          {briefing.activeConditions.length === 0 ? (
            <span className="text-sm text-slate-600">{t("noConditions")}</span>
          ) : (
            briefing.activeConditions.map((c) => (
              <span
                key={c.name}
                title={t("since", { date: formatDate(c.since, lang) })}
                className="rounded-full bg-slate-900 px-2.5 py-0.5 text-sm font-semibold text-white"
              >
                {c.name}
              </span>
            ))
          )}
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
          <Clock className="size-4" aria-hidden />
          {snapshot.lastVisit
            ? t("lastSeen", { hospital: hospitalName(snapshot.lastVisit.hospitalId), date: formatDate(snapshot.lastVisit.date, lang) })
            : t("neverSeen")}
        </p>
      </header>

      {/* Top banner */}
      <section aria-label={t("alerts")} className="space-y-3 border-b border-slate-200 p-5">
        {clashAlerts.length > 0 && (
          <div role="alert" className="rounded-lg border-2 border-red-600 bg-red-50 p-4 text-red-950">
            <p className="flex items-center gap-2 text-lg font-bold text-red-800">
              <OctagonAlert className="size-6 shrink-0 text-red-600" aria-hidden />
              {t("clashTitle")}
            </p>
            <ul className="mt-2 space-y-2">
              {clashAlerts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-start gap-x-2 gap-y-1">
                  <span
                    className={`rounded px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                      c.level === "red" ? "bg-red-600 text-white" : "bg-amber-400 text-amber-950"
                    }`}
                  >
                    {c.level === "red" ? t("clashAvoid") : t("clashCaution")}
                  </span>
                  <span className="rounded border border-red-300 bg-white px-1.5 py-0.5 text-xs font-semibold text-red-800">
                    {c.origin === "proposed" ? t("proposedTag") : t("activeTag")}
                  </span>
                  <span className="min-w-0 basis-full font-medium sm:basis-auto sm:flex-1">{clashText(c, lang)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {(proposedRepeats.length > 0 || repeats.length > 0) && (
          <div role="status" className="rounded-lg border-2 border-amber-500 bg-amber-50 p-4 text-amber-950">
            <p className="flex items-center gap-2 text-lg font-bold text-amber-900">
              <TriangleAlert className="size-6 shrink-0 text-amber-600" aria-hidden />
              {t("repeatTitle")}
            </p>
            {proposedRepeats.length > 0 && (
              <ul className="mt-2 space-y-2">
                {proposedRepeats.map(({ name, done: l }) => (
                  <li key={name} className="flex flex-wrap items-start gap-x-2 gap-y-1">
                    <span className="rounded border border-amber-400 bg-white px-1.5 py-0.5 text-xs font-semibold text-amber-900">
                      {t("proposedTag")}
                    </span>
                    <span className="min-w-0 basis-full font-medium sm:basis-auto sm:flex-1">
                      {t("repeatProposed", { test: name, done: l.name, ago: ago(l), hospital: hospitalName(l.hospitalId) })}
                      {l.result && (
                        <strong className="ml-1 rounded bg-white px-1.5 py-0.5 font-bold">
                          {l.result}
                          {l.unit && ` ${l.unit}`}
                        </strong>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {repeats.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {repeats.map((l) => (
                  <li key={l.id} className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-sm">
                    <span className="font-bold">{l.name}</span>
                    {l.result && (
                      <span>
                        {" "}
                        · {l.result}
                        {l.unit && ` ${l.unit}`}
                      </span>
                    )}
                    <span className="text-amber-900">
                      {" "}
                      · {ago(l)} · {shortName(l.hospitalId)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-sm font-medium">{t("repeatHint")}</p>
          </div>
        )}

        {clashAlerts.length === 0 && repeats.length === 0 && proposedRepeats.length === 0 && (
          <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 font-semibold text-emerald-900">
            <CircleCheck className="size-5 shrink-0 text-emerald-600" aria-hidden />
            {t("allClear")}
          </p>
        )}
      </section>

      {/* At a glance */}
      <div className="grid divide-y divide-slate-200 border-b border-slate-200 md:grid-cols-3 md:divide-x md:divide-y-0">
        <section className="p-5">
          <h3 className={heading}>
            <ShieldAlert className="size-4" aria-hidden />
            {t("activeAllergies")}
          </h3>
          {criticalAllergies.length === 0 ? (
            <p className="text-slate-700">{t("noAllergies")}</p>
          ) : (
            <ul className="space-y-2">
              {criticalAllergies.map((a) => (
                <li
                  key={a.id}
                  className={`rounded-lg border-l-4 px-3 py-2 ${
                    a.critical ? "border-red-600 bg-red-50 text-red-950" : "border-amber-500 bg-amber-50 text-amber-950"
                  }`}
                >
                  <p className="font-bold">{a.substance}</p>
                  {a.reaction && <p className="text-sm">{a.reaction}</p>}
                  <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide opacity-80">
                    {t(SEVERITY_LABEL[a.severity])} · {shortName(a.hospitalId)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="p-5">
          <MedicineList medicines={briefing.activeMedicines} onCorrect={onCorrect} />
        </div>

        <section className="p-5">
          <h3 className={heading}>
            <FlaskConical className="size-4" aria-hidden />
            {t("labsAndFindings")}
          </h3>
          {recentLabTests.length === 0 ? (
            <p className="text-slate-700">{t("noLabs")}</p>
          ) : (
            <ul className="space-y-2">
              {recentLabTests.map((l) => {
                const flag = l.flag ? FLAG[l.flag] : null;
                return (
                  <li
                    key={l.id}
                    className={`rounded-lg border px-3 py-2 ${l.duplicateRisk ? "border-amber-400 bg-amber-50/60" : "border-slate-200"}`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-slate-900">{l.name}</span>
                      {flag && (
                        <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-bold ${flag.style}`}>{t(flag.label)}</span>
                      )}
                    </div>
                    {l.result && (
                      <p className="font-semibold text-slate-800">
                        {l.result}
                        {l.unit && ` ${l.unit}`}
                      </p>
                    )}
                    <p className="text-xs text-slate-600">
                      {ago(l)} · {shortName(l.hospitalId)}
                      {l.earlierCount > 0 && ` · ${t("earlier", { n: formatNumber(l.earlierCount, lang) })}`}
                    </p>
                    {l.duplicateRisk && (
                      <p className="mt-1 inline-block rounded-full border border-amber-400 bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                        {t("repeatRisk")}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Everything else, one click away */}
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <History className="size-4" aria-hidden />
          <span className="min-w-0 flex-1">
            {t("fullHistory")}{" "}
            <span className="font-normal whitespace-nowrap text-slate-500">
              ·{" "}
              {snapshot.visitCount === 1
                ? t("visitCountOne")
                : t("visitCount", { n: formatNumber(snapshot.visitCount, lang) })}
            </span>
          </span>
          <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
        </summary>

        <section className="border-t border-slate-200 p-5">
          <h3 className={heading}>
            <BrainCircuit className="size-4" aria-hidden />
            {t("memoryRecall")}
            <span className="ml-auto rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold normal-case tracking-normal text-slate-600">
              {briefing.backend === "geniffy"
                ? t("backendGeniffy")
                : briefing.backend === "mongo"
                  ? t("backendMongo")
                  : t("backendMock")}
            </span>
          </h3>
          <p
            className={`whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm ${briefing.recall.empty ? "text-slate-500" : "text-slate-800"}`}
          >
            {briefing.recall.empty ? t("recallEmpty") : briefing.recall.text}
          </p>
        </section>

        <section className="border-t border-slate-200 p-5">
          <h3 className={heading}>
            <History className="size-4" aria-hidden />
            {t("timeline")}
          </h3>
          {briefing.timeline.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-slate-600">{t("noVisits")}</p>
          ) : (
            <ol className="space-y-3">
              {briefing.timeline.map((v) => {
                const here = v.hospitalId === currentHospitalId;
                const source = SOURCE[v.source];
                return (
                  <li key={v.id} className={`rounded-lg border p-3 ${here ? "border-teal-300 bg-teal-50/60" : "border-slate-200"}`}>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className="font-semibold text-slate-900">{formatDate(v.date, lang)}</span>
                      <span className={`rounded px-1.5 py-0.5 text-xs font-bold ${here ? "bg-teal-700 text-white" : "bg-slate-200 text-slate-800"}`}>
                        {hospitalName(v.hospitalId)}
                      </span>
                      <span className="text-slate-600">
                        {v.doctor}
                        {v.department && ` · ${v.department}`}
                      </span>
                      <source.icon className="ml-auto size-4 text-slate-400" role="img" aria-label={t(source.label)} />
                    </div>
                    {v.recordedBy && (
                      <p className="mt-1 text-xs font-semibold text-slate-500">{t("enteredBy", { hospital: hospitalName(v.recordedBy) })}</p>
                    )}
                    {v.reason && <p className="mt-1.5 text-sm font-semibold text-slate-700">{v.reason}</p>}
                    {v.diagnoses.length > 0 && <p className="mt-1 font-semibold text-teal-900">{v.diagnoses.join(" · ")}</p>}
                    {v.summary && <p className="mt-1 text-slate-800">{v.summary}</p>}
                    {(v.medicines.length > 0 || v.labTests.length > 0) && (
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {v.medicines.map((m) => (
                          <li key={m} className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 text-xs text-slate-700 ring-1 ring-slate-200">
                            <Pill className="size-3 text-teal-700" aria-hidden />
                            {m}
                          </li>
                        ))}
                        {v.labTests.map((l) => (
                          <li key={l} className="inline-flex items-center gap-1 rounded bg-white px-1.5 py-0.5 text-xs text-slate-700 ring-1 ring-slate-200">
                            <FlaskConical className="size-3 text-teal-700" aria-hidden />
                            {l}
                          </li>
                        ))}
                      </ul>
                    )}
                    {v.attachmentName && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <Camera className="size-3.5" aria-hidden />
                        {v.attachmentName}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </details>
    </article>
  );
}
