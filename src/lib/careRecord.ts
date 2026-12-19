// Pure logic over one patient's record: no storage, no network. Both memory
// backends (Geniffy and the mock) run through exactly this code.

import { getHospital } from "@/data/hospitals";
import { findAllergyClashes, sameMedicine } from "./clinical/allergyClash";
import { sameLabTest } from "./clinical/labMatch";
import { addDays, daysBetween, todayInKolkata } from "./dates";
import { CareBridgeError } from "./errors";
import type { AccessContext, ParsedCorrection, ParsedVisit, ParsedVisitAmendment } from "./schemas";
import type {
  AllergySeverity,
  Briefing,
  BriefingAllergy,
  BriefingCondition,
  AmendVisitResult,
  ClashAlert,
  CorrectResult,
  HospitalId,
  IsoDate,
  MedicineRecord,
  MemoryBackendKind,
  MemoryRecall,
  Passport,
  PatientProfile,
  PatientRecord,
  Proposals,
  ProposedTest,
  RecentLabTest,
  SaveVisitResult,
  TimelineCorrection,
  VisitAmendment,
  VisitRecord,
  VisitStatus,
  VisitTimelineEntry,
} from "./types";

/** A test repeated within this many days is flagged as a possible duplicate. */
export const DUPLICATE_LAB_WINDOW_DAYS = 30;
/** Lab results older than this are left out of the briefing. */
export const RECENT_LAB_WINDOW_DAYS = 365;

const SEVERITY_RANK: Record<AllergySeverity, number> = { severe: 0, moderate: 1, mild: 2 };

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replaceAll("-", "").slice(0, 12)}`;
}

export function emptyRecord(profile: PatientProfile, now: Date): PatientRecord {
  return {
    schemaVersion: 1,
    profile: { ...profile },
    visits: [],
    diagnoses: [],
    medicines: [],
    allergies: [],
    labTests: [],
    corrections: [],
    amendments: [],
    updatedAt: now.toISOString(),
  };
}

function retire(
  medicine: MedicineRecord,
  status: "stopped" | "superseded",
  on: { date: IsoDate; hospitalId: HospitalId; reason: string; visitId?: string; supersededBy?: string },
) {
  medicine.status = status;
  medicine.endedOn = on.date;
  medicine.endedAt = on.hospitalId;
  medicine.statusReason = on.reason;
  if (on.visitId) medicine.endedByVisitId = on.visitId;
  if (on.supersededBy) medicine.supersededBy = on.supersededBy;
}

function activeNamed(record: PatientRecord, name: string): MedicineRecord[] {
  return record.medicines.filter((m) => m.status === "active" && sameMedicine(m.name, name));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/**
 * Add a visit. A medicine given again with a new dose supersedes the older
 * instruction; one marked stopped retires every active instruction for it.
 */
export function applyVisit(
  current: PatientRecord,
  input: ParsedVisit,
  now: Date,
  /** The hospital that typed it in, when that is not where the visit happened. */
  recordedBy?: HospitalId,
): { record: PatientRecord; result: SaveVisitResult } {
  const record = structuredClone(current);
  const today = todayInKolkata(now);
  const date = input.date ?? today;
  if (date > today) throw new CareBridgeError("invalid_request", `A visit cannot be dated after today (${today}).`);
  if (input.labTests.some((l) => l.date && l.date > today)) {
    throw new CareBridgeError("invalid_request", `A lab test cannot be dated after today (${today}).`);
  }
  const { hospitalId } = input;

  const visit: VisitRecord = {
    id: newId("visit"),
    date,
    hospitalId,
    doctor: input.doctor,
    department: input.department,
    reason: input.reason,
    summary: input.summary,
    source: input.source,
    attachmentName: input.attachmentName,
    recordedAt: now.toISOString(),
    recordedBy: recordedBy && recordedBy !== hospitalId ? recordedBy : undefined,
  };
  record.visits.push(visit);

  for (const d of input.diagnoses) {
    record.diagnoses.push({ id: newId("dx"), visitId: visit.id, name: d.name, chronic: d.chronic, date, hospitalId });
  }

  // Allergies before medicines, so a clash with one recorded today is caught.
  for (const a of input.allergies) {
    const existing = record.allergies.find((x) => sameMedicine(x.substance, a.substance));
    if (!existing) {
      record.allergies.push({
        id: newId("allergy"),
        visitId: visit.id,
        substance: a.substance,
        reaction: a.reaction,
        severity: a.severity,
        recordedOn: date,
        hospitalId,
      });
    } else if (SEVERITY_RANK[a.severity] < SEVERITY_RANK[existing.severity]) {
      existing.severity = a.severity;
      existing.reaction = a.reaction ?? existing.reaction;
    }
  }

  const retiredMedicineIds: string[] = [];
  for (const m of input.medicines) {
    // A visit entered late (an old paper slip) only changes instructions that
    // started on or before it. A newer instruction stays current.
    const all = activeNamed(record, m.name);
    const active = all.filter((x) => x.startedOn <= date);
    const newer = all.filter((x) => x.startedOn > date);

    if (m.status === "stopped") {
      if (active.length === 0) {
        // Stopped somewhere we have no record of: keep it as history.
        record.medicines.push({
          id: newId("med"),
          visitId: visit.id,
          name: m.name,
          dose: m.dose,
          frequency: m.frequency,
          status: "stopped",
          startedOn: date,
          hospitalId,
          endedOn: date,
          endedAt: hospitalId,
          endedByVisitId: visit.id,
          statusReason: "Recorded as stopped",
        });
      }
      for (const old of active) {
        retire(old, "stopped", { date, hospitalId, reason: `Stopped at visit on ${date}`, visitId: visit.id });
        retiredMedicineIds.push(old.id);
      }
      continue;
    }

    if (newer.length > 0) {
      // Already replaced by a later instruction: keep it as history only.
      record.medicines.push({
        id: newId("med"),
        visitId: visit.id,
        name: m.name,
        dose: m.dose,
        frequency: m.frequency,
        status: "superseded",
        startedOn: date,
        hospitalId,
        endedOn: newer[0].startedOn,
        endedAt: newer[0].hospitalId,
        supersededBy: newer[0].id,
        statusReason: `Older record; ${newer[0].dose} from ${newer[0].startedOn} is current`,
      });
      continue;
    }

    const unchanged =
      active.length === 1 &&
      sameMedicine(active[0].dose, m.dose) &&
      sameMedicine(active[0].frequency, m.frequency);
    if (unchanged) continue; // Continued as before: nothing to retire.

    const fresh: MedicineRecord = {
      id: newId("med"),
      visitId: visit.id,
      name: m.name,
      dose: m.dose,
      frequency: m.frequency,
      status: "active",
      startedOn: date,
      hospitalId,
      supersedes: active[0]?.id,
    };
    for (const old of active) {
      retire(old, "superseded", {
        date,
        hospitalId,
        reason: `Replaced by ${m.dose}${m.frequency ? ` ${m.frequency}` : ""} on ${date}`,
        visitId: visit.id,
        supersededBy: fresh.id,
      });
      retiredMedicineIds.push(old.id);
    }
    record.medicines.push(fresh);
  }

  for (const t of input.labTests) {
    record.labTests.push({
      id: newId("lab"),
      visitId: visit.id,
      name: t.name,
      date: t.date ?? date,
      result: t.result,
      unit: t.unit,
      flag: t.flag,
      hospitalId,
    });
  }

  record.updatedAt = now.toISOString();
  // Clash check on what this visit gives, whatever became current.
  const given = input.medicines.filter((m) => m.status === "active").map((m) => m.name);
  return {
    record,
    result: {
      visit,
      clashAlerts: findAllergyClashes(given, record.allergies, "proposed"),
      retiredMedicineIds,
    },
  };
}

/**
 * Stop a medicine or change its dose. Every active instruction for the same
 * medicine is retired, so older conflicting instructions from other
 * hospitals cannot linger.
 */
export function applyCorrection(
  current: PatientRecord,
  correction: ParsedCorrection,
  access: AccessContext,
  now: Date,
): { record: PatientRecord; result: CorrectResult } {
  const record = structuredClone(current);
  const today = todayInKolkata(now);
  const date = correction.date ?? today;
  if (date > today) throw new CareBridgeError("invalid_request", `A correction cannot be dated after today (${today}).`);
  const { hospitalId } = access;

  const target = record.medicines.find((m) => m.id === correction.medicineId);
  if (!target) throw new CareBridgeError("not_found", `No medicine ${correction.medicineId} on record.`);
  if (target.status !== "active") {
    throw new CareBridgeError(
      "conflict",
      `${target.name} ${target.dose} is already ${target.status}; correct the active instruction instead.`,
    );
  }
  const conflicting = activeNamed(record, target.name);

  let fresh: MedicineRecord | undefined;
  if (correction.type === "changeDose") {
    const frequency = correction.frequency ?? target.frequency;
    if (sameMedicine(correction.dose, target.dose) && sameMedicine(frequency, target.frequency)) {
      throw new CareBridgeError("invalid_request", "The new dose and frequency are the same as the current ones.");
    }
    fresh = {
      id: newId("med"),
      name: target.name,
      dose: correction.dose,
      frequency,
      status: "active",
      startedOn: date,
      hospitalId,
      supersedes: target.id,
      statusReason: correction.reason,
    };
  }

  for (const old of conflicting) {
    if (fresh) {
      retire(old, "superseded", { date, hospitalId, reason: correction.reason, supersededBy: fresh.id });
    } else {
      retire(old, "stopped", { date, hospitalId, reason: correction.reason });
    }
  }
  if (fresh) record.medicines.push(fresh);

  const entry = {
    id: newId("fix"),
    type: correction.type,
    at: now.toISOString(),
    date,
    hospitalId,
    doctor: access.doctor,
    reason: correction.reason,
    retiredMedicineIds: conflicting.map((m) => m.id),
    newMedicineId: fresh?.id,
  };
  record.corrections.push(entry);
  record.updatedAt = now.toISOString();

  return { record, result: { correction: entry, medicine: fresh } };
}

/**
 * Correct a past visit: a note, and optionally its diagnoses. Replaced
 * diagnoses are retired, not erased, so the history shows what was believed
 * before. A corrected diagnosis keeps "long-term" if it had the same name.
 */
export function applyVisitAmendment(
  current: PatientRecord,
  visitId: string,
  amendment: ParsedVisitAmendment,
  access: AccessContext,
  now: Date,
): { record: PatientRecord; result: AmendVisitResult } {
  const record = structuredClone(current);
  const today = todayInKolkata(now);
  const date = amendment.date ?? today;
  if (date > today) throw new CareBridgeError("invalid_request", `A correction cannot be dated after today (${today}).`);

  const visit = record.visits.find((v) => v.id === visitId);
  if (!visit) throw new CareBridgeError("not_found", `No visit ${visitId} on record.`);
  if (date < visit.date) {
    throw new CareBridgeError("invalid_request", `A correction cannot be dated before the visit (${visit.date}).`);
  }

  const currentDiagnoses = record.diagnoses.filter((d) => d.visitId === visitId && !d.retiredBy);
  const before = currentDiagnoses.map((d) => d.name);
  const after = amendment.diagnoses;
  const changed =
    after !== undefined &&
    (after.length !== before.length || after.some((name, i) => name.toLowerCase() !== before[i]?.toLowerCase()));

  const entry: VisitAmendment = {
    id: newId("amend"),
    visitId,
    at: now.toISOString(),
    date,
    hospitalId: access.hospitalId,
    doctor: access.doctor,
    note: amendment.note,
    previousDiagnoses: before,
    diagnoses: changed ? after : undefined,
  };

  if (changed && after) {
    for (const d of currentDiagnoses) d.retiredBy = entry.id;
    for (const name of after) {
      const same = currentDiagnoses.find((d) => d.name.toLowerCase() === name.toLowerCase());
      record.diagnoses.push({
        id: newId("dx"),
        visitId,
        name,
        chronic: same?.chronic ?? false,
        date: visit.date,
        hospitalId: visit.hospitalId,
      });
    }
  }

  record.amendments.push(entry);
  record.updatedAt = now.toISOString();
  return { record, result: { amendment: entry } };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

function newestFirst<T extends { date: IsoDate }>(a: T, b: T): number {
  return b.date.localeCompare(a.date);
}

/** Medicines being taken now. */
export function activeMedicines(record: PatientRecord): MedicineRecord[] {
  return record.medicines
    .filter((m) => m.status === "active")
    .sort((a, b) => b.startedOn.localeCompare(a.startedOn));
}

/** Check medicines the doctor proposes against the patient's allergies. */
export function proposedClashes(record: PatientRecord, medicines: string[]): ClashAlert[] {
  return findAllergyClashes(medicines, record.allergies, "proposed");
}

function activeConditions(record: PatientRecord): BriefingCondition[] {
  const byName = new Map<string, BriefingCondition>();
  for (const d of [...record.diagnoses].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!d.chronic || d.retiredBy) continue;
    const key = d.name.toLowerCase().trim();
    if (!byName.has(key)) byName.set(key, { name: d.name, since: d.date, hospitalId: d.hospitalId });
  }
  return [...byName.values()];
}

function recentLabTests(record: PatientRecord, asOf: IsoDate): RecentLabTest[] {
  const byName = new Map<string, typeof record.labTests>();
  for (const t of record.labTests) {
    const daysAgo = daysBetween(t.date, asOf);
    if (daysAgo > RECENT_LAB_WINDOW_DAYS) continue;
    const key = t.name.toLowerCase().trim();
    byName.set(key, [...(byName.get(key) ?? []), t]);
  }
  return [...byName.values()]
    .map((tests) => {
      const [latest, ...earlier] = [...tests].sort(newestFirst);
      const daysAgo = Math.max(0, daysBetween(latest.date, asOf));
      return {
        ...latest,
        daysAgo,
        duplicateRisk: daysAgo <= DUPLICATE_LAB_WINDOW_DAYS,
        earlierCount: earlier.length,
      };
    })
    .sort(newestFirst);
}

const medicineText = (m: MedicineRecord) => `${m.name} ${m.dose}${m.frequency ? `, ${m.frequency}` : ""}`;

function visitStatus(record: PatientRecord, v: VisitRecord): VisitStatus {
  if (record.amendments.some((a) => a.visitId === v.id)) return "corrected";
  // Given here, then stopped or replaced by a later visit or correction.
  if (record.medicines.some((m) => m.visitId === v.id && m.status !== "active" && m.endedByVisitId !== v.id)) {
    return "superseded";
  }
  if (record.allergies.some((a) => a.visitId === v.id)) return "allergy";
  return "active";
}

function timeline(record: PatientRecord, visits: VisitRecord[]): VisitTimelineEntry[] {
  return visits.map((v) => ({
    ...v,
    diagnoses: record.diagnoses.filter((d) => d.visitId === v.id && !d.retiredBy).map((d) => d.name),
    medicines: [
      ...record.medicines
        .filter((m) => m.visitId === v.id && !(m.status === "stopped" && m.endedByVisitId === v.id))
        .map(medicineText),
      ...record.medicines
        .filter((m) => m.endedByVisitId === v.id && m.status === "stopped")
        .map((m) => `${m.name}: stopped`),
    ],
    labTests: record.labTests
      .filter((t) => t.visitId === v.id)
      .map((t) => (t.result ? `${t.name}: ${t.result}${t.unit ? ` ${t.unit}` : ""}` : t.name)),
    allergies: record.allergies
      .filter((a) => a.visitId === v.id)
      .map((a) => (a.reaction ? `${a.substance} (${a.reaction})` : a.substance)),
    status: visitStatus(record, v),
    amendments: record.amendments.filter((a) => a.visitId === v.id).sort((x, y) => x.at.localeCompare(y.at)),
  }));
}

function timelineCorrections(record: PatientRecord): TimelineCorrection[] {
  const byId = new Map(record.medicines.map((m) => [m.id, m]));
  return record.corrections
    .map((c) => {
      const replacement = c.newMedicineId ? byId.get(c.newMedicineId) : undefined;
      return {
        id: c.id,
        type: c.type,
        date: c.date,
        hospitalId: c.hospitalId,
        doctor: c.doctor,
        reason: c.reason,
        retired: c.retiredMedicineIds.flatMap((id) => {
          const m = byId.get(id);
          return m ? [medicineText(m)] : [];
        }),
        replacement: replacement ? medicineText(replacement) : undefined,
      };
    })
    .sort((a, b) => newestFirst(a, b) || b.id.localeCompare(a.id));
}

function checkProposedTests(names: string[], recent: RecentLabTest[]): ProposedTest[] {
  // recent is newest first, so the first match is the latest result.
  return names.map((name) => {
    const lastDone = recent.find((t) => sameLabTest(name, t.name)) ?? null;
    return { name, lastDone, duplicateRisk: lastDone?.duplicateRisk ?? false };
  });
}

/** Everything the passport and the briefing share. */
function overview(record: PatientRecord, context: { now: Date; backend: MemoryBackendKind }): Omit<Passport, "corrections"> {
  const asOf = todayInKolkata(context.now);
  const visits = [...record.visits].sort(
    (a, b) => newestFirst(a, b) || b.recordedAt.localeCompare(a.recordedAt),
  );

  const criticalAllergies: BriefingAllergy[] = [...record.allergies]
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
    .map((a) => ({ ...a, critical: a.severity === "severe" }));

  return {
    patientId: record.profile.id,
    asOf,
    backend: context.backend,
    snapshot: {
      ...record.profile,
      visitCount: visits.length,
      hospitalsSeen: [...new Set(visits.map((v) => v.hospitalId))],
      lastVisit: visits[0] ?? null,
    },
    activeConditions: activeConditions(record),
    criticalAllergies,
    activeMedicines: activeMedicines(record),
    recentLabTests: recentLabTests(record, asOf),
    timeline: timeline(record, visits),
  };
}

/** The record at a glance, with no visit reason: the memory cards and the visit timeline. */
export function buildPassport(record: PatientRecord, context: { now: Date; backend: MemoryBackendKind }): Passport {
  return { ...overview(record, context), corrections: timelineCorrections(record) };
}

export function buildBriefing(
  record: PatientRecord,
  visitReason: string,
  proposed: Proposals,
  context: { now: Date; backend: MemoryBackendKind; recall: MemoryRecall },
): Briefing {
  const passport = overview(record, context);
  const labs = passport.recentLabTests;

  const clashAlerts = [
    ...findAllergyClashes(proposed.medicines, record.allergies, "proposed"),
    ...findAllergyClashes(passport.activeMedicines.map((m) => m.name), record.allergies, "active"),
  ];

  return {
    ...passport,
    visitReason,
    generatedAt: context.now.toISOString(),
    clashAlerts,
    proposed: { medicines: proposed.medicines, tests: checkProposedTests(proposed.tests, labs) },
    recall: context.recall,
  };
}

// ---------------------------------------------------------------------------
// Plain-English summary, stored beside the record so the memory layer can
// recall it. It states only what is true now; retired instructions are
// written as retired, so recall never offers them as current.
// ---------------------------------------------------------------------------

function hospitalName(id: HospitalId): string {
  return getHospital(id).name.en;
}

export function renderSummary(record: PatientRecord): string {
  const p = record.profile;
  const profileBits = [
    p.age !== undefined ? `${p.age} years old` : "",
    p.sex === "F" ? "female" : p.sex === "M" ? "male" : p.sex === "Other" ? "other" : "",
    p.bloodGroup ? `blood group ${p.bloodGroup}` : "",
  ].filter(Boolean);
  const lines: string[] = [
    `# ${p.name} (CareBridge ID ${p.id})`,
    profileBits.length ? `${p.name} is ${profileBits.join(", ")}.` : `${p.name} is a CareBridge patient.`,
    "",
    "## Allergies",
  ];

  if (record.allergies.length === 0) lines.push(`${p.name} has no known drug allergies on record.`);
  for (const a of record.allergies) {
    lines.push(
      `${p.name} is allergic to ${a.substance}${a.reaction ? ` (reaction: ${a.reaction})` : ""}, severity ${a.severity}, recorded at ${hospitalName(a.hospitalId)} on ${a.recordedOn}.`,
    );
  }

  lines.push("", "## Long-term conditions");
  const conditions = activeConditions(record);
  if (conditions.length === 0) lines.push("No long-term conditions on record.");
  for (const c of conditions) {
    lines.push(`${p.name} has ${c.name}, first recorded at ${hospitalName(c.hospitalId)} on ${c.since}.`);
  }

  lines.push("", "## Medicines taken now");
  const current = activeMedicines(record);
  if (current.length === 0) lines.push(`${p.name} is not taking any medicines on record.`);
  for (const m of current) {
    lines.push(
      `${p.name} currently takes ${m.name} ${m.dose}${m.frequency ? ` ${m.frequency}` : ""}, since ${m.startedOn} (${hospitalName(m.hospitalId)}).`,
    );
  }

  const retired = record.medicines.filter((m) => m.status !== "active");
  if (retired.length) {
    lines.push("", "## Retired instructions (no longer taken at these doses)");
    for (const m of retired) {
      lines.push(
        `${m.name} ${m.dose}${m.frequency ? ` ${m.frequency}` : ""} is ${m.status} since ${m.endedOn ?? "an unknown date"}${m.statusReason ? `: ${m.statusReason}` : ""}.`,
      );
    }
  }

  lines.push("", "## Lab tests");
  if (record.labTests.length === 0) lines.push("No lab tests on record.");
  for (const t of [...record.labTests].sort(newestFirst)) {
    lines.push(
      `${t.name} on ${t.date} at ${hospitalName(t.hospitalId)}${t.result ? `: ${t.result}${t.unit ? ` ${t.unit}` : ""}` : ""}${t.flag && t.flag !== "normal" ? ` (${t.flag})` : ""}.`,
    );
  }

  lines.push("", "## Visits");
  if (record.visits.length === 0) lines.push("No visits on record.");
  for (const v of timeline(record, [...record.visits].sort(newestFirst))) {
    const parts = [
      `On ${v.date} ${p.name} visited ${hospitalName(v.hospitalId)}${v.department ? ` (${v.department})` : ""} and saw ${v.doctor}.`,
      v.reason && `Reason: ${v.reason}.`,
      v.diagnoses.length > 0 && `Diagnosis: ${v.diagnoses.join("; ")}.`,
      v.summary,
      v.medicines.length > 0 && `Medicines: ${v.medicines.join("; ")}.`,
      v.labTests.length > 0 && `Tests: ${v.labTests.join("; ")}.`,
      ...v.amendments.map(
        (a) =>
          `Corrected on ${a.date} at ${hospitalName(a.hospitalId)}: ${a.note}${
            a.diagnoses ? ` (diagnosis was recorded as ${a.previousDiagnoses.join("; ") || "nothing"})` : ""
          }.`,
      ),
    ];
    lines.push(parts.filter(Boolean).join(" "));
  }

  return `${lines.join("\n")}\n`;
}

/** A date `days` before today in Kolkata: used to keep demo data current. */
export function daysAgo(days: number, now: Date = new Date()): IsoDate {
  return addDays(todayInKolkata(now), -days);
}
