"use client";

import { useId, useMemo, useState, type FormEvent } from "react";
import { ArrowUpRight, LoaderCircle, LockKeyhole, Search } from "lucide-react";
import { getHospital } from "@/data/hospitals";
import { formatDate, localize, type TranslationKey } from "@/lib/i18n";
import type { VisitAmendmentInput } from "@/lib/schemas";
import type { Passport, TimelineCorrection, VisitStatus, VisitTimelineEntry } from "@/lib/types";
import { problemText, type UiProblem } from "@/lib/uiText";
import { useI18n } from "../LanguageProvider";

type Filter = "all" | "allergies" | "labs" | "corrections";

const FILTERS: [Filter, TranslationKey][] = [
  ["all", "tlFilterAll"],
  ["allergies", "tlFilterAllergies"],
  ["labs", "tlFilterLabs"],
  ["corrections", "tlFilterCorrections"],
];

const STATUS: Record<VisitStatus, { label: TranslationKey; className: string }> = {
  active: { label: "tlStatusActive", className: "" },
  superseded: { label: "tlStatusSuperseded", className: "status-tag-superseded" },
  allergy: { label: "tlStatusAllergy", className: "status-tag-allergy-recorded" },
  corrected: { label: "tlStatusCorrected", className: "status-tag-corrected" },
};

type Row = { kind: "visit"; date: string; entry: VisitTimelineEntry } | { kind: "correction"; date: string; fix: TimelineCorrection };

const splitList = (text: string) =>
  text
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter(Boolean);

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((x, i) => x.toLowerCase() === b[i].toLowerCase());

interface VisitTimelineProps {
  /** Null until the patient gives consent here. */
  passport: Passport | null;
  loading: boolean;
  /** Save a correction; rejects with the API error. */
  onAmend: (visitId: string, amendment: VisitAmendmentInput) => Promise<void>;
}

/** 03: every visit and medicine correction, newest first, searchable and correctable. */
export function VisitTimeline({ passport, loading, onAmend }: VisitTimelineProps) {
  const { lang, t } = useI18n();
  const ids = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<{ visitId: string; diagnoses: string; note: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<UiProblem | null>(null);

  const hospitalNames = (id: VisitTimelineEntry["hospitalId"]) => {
    const h = getHospital(id);
    return [h.shortName.en, h.shortName.bn, h.name.en, h.name.bn];
  };
  const hospitalShort = (id: VisitTimelineEntry["hospitalId"]) => localize(getHospital(id).shortName, lang);

  const rows = useMemo<Row[]>(() => {
    if (!passport) return [];
    const all: Row[] = [
      ...passport.timeline.map((entry) => ({ kind: "visit" as const, date: entry.date, entry })),
      ...passport.corrections.map((fix) => ({ kind: "correction" as const, date: fix.date, fix })),
    ];
    // Newest first; on the same day a correction comes after (above) the visit it followed.
    all.sort((a, b) => (a.date === b.date ? (a.kind === b.kind ? 0 : a.kind === "correction" ? -1 : 1) : a.date < b.date ? 1 : -1));

    const q = query.trim().toLowerCase();
    return all.filter((row) => {
      if (row.kind === "correction") {
        if (filter === "allergies" || filter === "labs") return false;
        const hay = [row.fix.date, row.fix.reason, row.fix.doctor ?? "", row.fix.replacement ?? "", ...row.fix.retired, ...hospitalNames(row.fix.hospitalId)];
        return !q || hay.join(" ").toLowerCase().includes(q);
      }
      const e = row.entry;
      if (filter === "allergies" && e.allergies.length === 0) return false;
      if (filter === "labs" && e.labTests.length === 0) return false;
      if (filter === "corrections" && e.status !== "superseded" && e.status !== "corrected") return false;
      if (!q) return true;
      const hay = [
        e.date,
        e.doctor,
        e.department ?? "",
        e.reason ?? "",
        e.summary,
        ...e.diagnoses,
        ...e.medicines,
        ...e.allergies,
        ...e.labTests,
        ...e.amendments.flatMap((a) => [a.note, ...a.previousDiagnoses]),
        ...hospitalNames(e.hospitalId),
      ];
      return hay.join(" ").toLowerCase().includes(q);
    });
  }, [passport, query, filter]);

  function startEditing(entry: VisitTimelineEntry) {
    setProblem(null);
    setEditing({ visitId: entry.id, diagnoses: entry.diagnoses.join(", "), note: "" });
  }

  async function save(e: FormEvent, entry: VisitTimelineEntry) {
    e.preventDefault();
    if (!editing) return;
    const note = editing.note.trim();
    if (!note) return setProblem({ key: "tlNoteRequired" });
    const diagnoses = splitList(editing.diagnoses);
    const amendment: VisitAmendmentInput = { note };
    if (diagnoses.length > 0 && !sameList(diagnoses, entry.diagnoses)) amendment.diagnoses = diagnoses;
    setSaving(true);
    setProblem(null);
    try {
      await onAmend(entry.id, amendment);
      setEditing(null);
    } catch (err) {
      setProblem({ cause: err });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="visit-timeline" className="section doctors" aria-labelledby={`${ids}-title`}>
      <div className="section-top">
        <div>
          <div className="eyebrow">{t("tlEyebrow")}</div>
          <h2 id={`${ids}-title`}>
            {t("tlTitle1")}
            <br />
            <span className="serif">{t("tlTitle2")}</span>
          </h2>
        </div>

        {passport && (
          <div className="doctor-search">
            <label htmlFor={`${ids}-search`}>{t("tlSearchLabel")}</label>
            <div className="doctor-search-input">
              <Search size={18} aria-hidden />
              <input
                id={`${ids}-search`}
                type="search"
                placeholder={t("tlSearchPlaceholder")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {!passport ? (
        <div className="empty-state">
          <p className="flex items-center justify-center gap-2">
            {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <LockKeyhole className="size-4" aria-hidden />}
            {loading ? t("memLoading") : t("tlLocked")}
          </p>
          {!loading && (
            <a href="#patient-memory" className="text-link">
              {t("navPatientMemory")} <ArrowUpRight size={16} aria-hidden />
            </a>
          )}
        </div>
      ) : (
        <>
          <div className="filter-row" role="group" aria-label={t("tlFilters")}>
            {FILTERS.map(([key, label]) => (
              <button type="button" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {t(label)}
              </button>
            ))}
          </div>

          <div className="doctor-list">
            {rows.map((row) => {
              if (row.kind === "correction") {
                const fix = row.fix;
                return (
                  <article className="visit-row-wrap" key={fix.id} data-testid="timeline-correction">
                    <div className="doctor-row visit-row">
                      <div className="visit-date-col">
                        <span className="visit-date">{formatDate(fix.date, lang)}</span>
                        <span className="hospital-pill">{hospitalShort(fix.hospitalId)}</span>
                      </div>
                      <div className="doctor-meta">
                        <h3>{t("tlMedicineCorrection")}</h3>
                        <p>
                          {fix.type === "changeDose" && fix.replacement
                            ? t("tlDoseChanged", { old: fix.retired.join(", "), new: fix.replacement })
                            : t("tlStopped", { medicine: fix.retired.join(", ") })}
                        </p>
                        <p className="visit-correction-note">
                          {fix.reason}
                          {fix.doctor ? ` — ${fix.doctor}` : ""}
                        </p>
                      </div>
                      <span className="specialty-tag status-tag-corrected">{t("tlStatusCorrected")}</span>
                    </div>
                  </article>
                );
              }

              const e = row.entry;
              const isEditing = editing?.visitId === e.id;
              const status = STATUS[e.status];
              const title = e.diagnoses.length ? e.diagnoses.join(", ") : e.reason || e.summary || t("tlNothing");
              const bits = [...e.medicines, ...e.allergies, ...e.labTests];
              return (
                <article className="visit-row-wrap" key={e.id} data-testid="timeline-visit">
                  <div className="doctor-row visit-row">
                    <div className="visit-date-col">
                      <span className="visit-date">{formatDate(e.date, lang)}</span>
                      <span className="hospital-pill">{hospitalShort(e.hospitalId)}</span>
                    </div>

                    <div className="doctor-meta">
                      <h3>{title}</h3>
                      <p>
                        {e.doctor}
                        {e.department ? ` · ${e.department}` : ""}
                      </p>
                      {bits.length > 0 && <p>{bits.join(" · ")}</p>}
                      {e.amendments.map((a) => (
                        <p className="visit-correction-note" key={a.id}>
                          {t("tlCorrectedOn", { date: formatDate(a.date, lang), hospital: hospitalShort(a.hospitalId) })}: {a.note}
                          {a.diagnoses && (
                            <>
                              <br />
                              {t("tlWas", { diagnoses: a.previousDiagnoses.join(", ") || t("tlNothing") })}
                            </>
                          )}
                        </p>
                      ))}
                    </div>

                    <span className={`specialty-tag ${status.className}`}>{t(status.label)}</span>

                    <button
                      type="button"
                      className="text-link"
                      aria-expanded={isEditing}
                      onClick={() => (isEditing ? setEditing(null) : startEditing(e))}
                    >
                      {t("tlEditCorrect")} <ArrowUpRight size={16} aria-hidden />
                    </button>
                  </div>

                  {isEditing && editing && (
                    <form className="visit-inline-editor" onSubmit={(ev) => save(ev, e)} noValidate>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">
                        {t("tlDiagnosisLabel")}
                        <input
                          type="text"
                          value={editing.diagnoses}
                          maxLength={400}
                          onChange={(ev) => setEditing({ ...editing, diagnoses: ev.target.value })}
                        />
                      </label>
                      <label className="grid gap-1 text-xs font-semibold text-slate-600">
                        {t("tlCorrectionNote")}
                        <input
                          type="text"
                          value={editing.note}
                          maxLength={500}
                          required
                          autoFocus
                          onChange={(ev) => setEditing({ ...editing, note: ev.target.value })}
                        />
                      </label>
                      {problem && (
                        <p role="alert" className="form-span-2 text-sm font-semibold text-red-700">
                          {problemText(problem, lang)}
                        </p>
                      )}
                      <div className="visit-inline-actions">
                        <button type="submit" className="button button-green" disabled={saving}>
                          {saving && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                          {t("tlSaveCorrection")}
                        </button>
                        <button type="button" className="mini-action-btn" onClick={() => setEditing(null)}>
                          {t("tlCancel")}
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              );
            })}

            {rows.length === 0 && (
              <div className="empty-state">
                <p>{t("tlEmpty")}</p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  {t("tlClearFilters")}
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <p className="sample-note">{t("tlSampleNote")}</p>
    </section>
  );
}
