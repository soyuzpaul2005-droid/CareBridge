// Medicine information for the drawer and for the explain_medicine MCP tool.
//
// The plain-language card comes from the app's own dictionary, so it is instant
// and works offline. openFDA (the official US label text) and RxNorm (the
// standard drug id) are then looked up live. Neither needs a key, and only the
// medicine's name is sent: never the patient, dose or record.
//
// Runs in the browser and on the server.

import {
  COMBINATION_BRANDS,
  DOUBLE_DOSE_RULE,
  DRUG_KNOWLEDGE,
  type DrugKnowledge,
} from "@/data/drugKnowledgeFallback";
import type { Lang } from "@/lib/types";

const FDA_TIMEOUT_MS = 8000;
/** Short, because the card already holds a saved id and openFDA should not wait for this. */
const RXNORM_TIMEOUT_MS = 3000;

export interface MedicineMatch {
  /** The ingredient the card is about, e.g. "aceclofenac". */
  generic: string;
  /** Other ingredients in the same tablet, e.g. ["paracetamol"]. */
  alsoContains: string[];
  /** CareVault's own card, or null for a medicine it has none for. */
  card: DrugKnowledge | null;
}

export interface FdaLabel {
  genericName: string;
  manufacturer?: string;
  /** YYYY-MM-DD */
  effectiveDate?: string;
  url?: string;
  indications?: string;
  dosage?: string;
  adverseReactions?: string;
  warnings?: string;
}

/** found: live answer. not_found: the service answered, but has no entry. offline: no answer. */
export type Lookup<T> = { status: "found"; value: T } | { status: "not_found" } | { status: "offline" };

export interface LiveDrugInfo {
  label: Lookup<FdaLabel>;
  rxcui: Lookup<string>;
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

const DOSE = /\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|ml|iu|units?|%)?(?![a-z])/g;
const FILLER =
  /\b(?:tab|tabs|tablets?|cap|caps|capsules?|sr|er|xr|xl|ec|hydrochloride|hcl|sodium|calcium|bisulfate|bisulphate|succinate|tartrate)\b/g;

function clean(name: string): string {
  return name
    .toLowerCase()
    .replace(DOSE, " ")
    .replace(FILLER, " ")
    .replace(/[^a-z]+/g, " ")
    .trim();
}

function cardFor(name: string): DrugKnowledge | null {
  // Whole names only: "Telma H" and "Glycomet GP" hold a second medicine, so
  // they must not be shown the card for plain Telma or Glycomet.
  return DRUG_KNOWLEDGE.find((d) => d.generic === name || d.brands.includes(name)) ?? null;
}

/** Work out which medicine a name on a prescription means. */
export function matchMedicine(name: string): MedicineMatch {
  const whole = clean(name.replace(/\([^)]*\)/g, " "));
  const parts =
    COMBINATION_BRANDS[whole] ??
    name
      .replace(/\([^)]*\)/g, " ")
      .split(/\s*(?:\+|\/|&|,|\band\b)\s*/i)
      .map(clean)
      .filter(Boolean);
  const main = parts.find((p) => cardFor(p)) ?? parts[0] ?? whole;
  const card = cardFor(main);
  return {
    generic: card?.generic ?? main,
    alsoContains: parts.filter((p) => p !== main),
    card,
  };
}

// ---------------------------------------------------------------------------
// Live lookups
// ---------------------------------------------------------------------------

async function getJson(url: string, timeoutMs: number): Promise<Lookup<unknown>> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.status === 404) return { status: "not_found" }; // openFDA's "no matches".
    if (!res.ok) return { status: "offline" };
    return { status: "found", value: await res.json() };
  } catch {
    return { status: "offline" };
  }
}

interface RawLabel {
  set_id?: string;
  effective_time?: string;
  openfda?: { generic_name?: string[]; manufacturer_name?: string[] };
  [section: string]: unknown;
}

function section(raw: RawLabel, ...names: string[]): string | undefined {
  for (const name of names) {
    const value = raw[name];
    if (Array.isArray(value) && typeof value[0] === "string") return value[0].replace(/\s+/g, " ").trim();
  }
  return undefined;
}

/** The official US label. Searches single-ingredient tablets only, so metformin is not answered with a combination. */
export async function fetchFdaLabel(generic: string): Promise<Lookup<FdaLabel>> {
  const search = [
    `openfda.generic_name:"${generic}"`,
    `_exists_:indications_and_usage`,
    `openfda.route:"ORAL"`,
    `NOT openfda.generic_name:"and"`,
  ].join(" AND ");
  const res = await getJson(`https://api.fda.gov/drug/label.json?search=${encodeURIComponent(search)}&limit=1`, FDA_TIMEOUT_MS);
  if (res.status !== "found") return res;

  const raw = (res.value as { results?: RawLabel[] }).results?.[0];
  if (!raw) return { status: "not_found" };
  const date = raw.effective_time?.match(/^(\d{4})(\d{2})(\d{2})$/);
  return {
    status: "found",
    value: {
      genericName: raw.openfda?.generic_name?.[0] ?? generic,
      manufacturer: raw.openfda?.manufacturer_name?.[0],
      effectiveDate: date ? `${date[1]}-${date[2]}-${date[3]}` : undefined,
      url: raw.set_id
        ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(raw.set_id)}`
        : undefined,
      indications: section(raw, "indications_and_usage"),
      dosage: section(raw, "dosage_and_administration"),
      adverseReactions: section(raw, "adverse_reactions"),
      // Newer labels carry a boxed warning or "warnings and cautions" instead of "warnings".
      warnings: section(raw, "boxed_warning", "warnings", "warnings_and_cautions"),
    },
  };
}

/** The RxNorm id (RxCUI) for a medicine name. */
export async function fetchRxCui(generic: string): Promise<Lookup<string>> {
  const res = await getJson(`https://rxnav.nlm.nih.gov/REST/rxcui.json?name=${encodeURIComponent(generic)}`, RXNORM_TIMEOUT_MS);
  if (res.status !== "found") return res;
  const id = (res.value as { idGroup?: { rxnormId?: string[] } }).idGroup?.rxnormId?.[0];
  return id ? { status: "found", value: id } : { status: "not_found" };
}

const cache = new Map<string, LiveDrugInfo>();

/** Both lookups together. Never throws; answers are kept, failures are tried again next time. */
export async function fetchLiveDrugInfo(generic: string): Promise<LiveDrugInfo> {
  if (!generic) return { label: { status: "not_found" }, rxcui: { status: "not_found" } };
  const hit = cache.get(generic);
  if (hit) return hit;
  const [label, rxcui] = await Promise.all([fetchFdaLabel(generic), fetchRxCui(generic)]);
  const info = { label, rxcui };
  if (label.status !== "offline" && rxcui.status !== "offline") {
    if (cache.size >= 200) cache.clear();
    cache.set(generic, info);
  }
  return info;
}

// ---------------------------------------------------------------------------
// explain_medicine
// ---------------------------------------------------------------------------

export interface MedicineExplanation {
  rxcui: string | null;
  purpose: string | null;
  howToTake: string[];
  commonSideEffects: string[];
  redFlagSymptoms: string[];
  missedDoseRule: string | null;
  source: {
    plainLanguage: "carevault-offline-card" | "openfda-label-text" | "none";
    openFda: Lookup<unknown>["status"];
    openFdaLabel: { genericName: string; effectiveDate?: string; url?: string } | null;
    rxNorm: Lookup<unknown>["status"];
    alsoContains: string[];
    note: string;
  };
}

const NOTE: Record<Lang, string> = {
  en: "General information, not a prescription. Follow your own doctor's instructions.",
  bn: "এটি সাধারণ তথ্য, প্রেসক্রিপশন নয়। আপনার ডাক্তারের নির্দেশ মেনে চলুন।",
};

function excerpt(text: string | undefined, max = 600): string[] {
  if (!text) return [];
  return [text.length > max ? `${text.slice(0, max).trimEnd()}…` : text];
}

/** What the explain_medicine tool returns. */
export async function explainMedicine(genericName: string, lang: Lang): Promise<MedicineExplanation> {
  const { generic, card, alsoContains } = matchMedicine(genericName);
  const live = await fetchLiveDrugInfo(generic);
  const label = live.label.status === "found" ? live.label.value : null;
  return {
    rxcui: live.rxcui.status === "found" ? live.rxcui.value : (card?.rxcui ?? null),
    purpose: card?.purpose[lang] ?? excerpt(label?.indications)[0] ?? null,
    howToTake: card?.howToTake[lang] ?? excerpt(label?.dosage),
    commonSideEffects: card?.commonSideEffects[lang] ?? excerpt(label?.adverseReactions),
    redFlagSymptoms: card?.redFlagSymptoms[lang] ?? excerpt(label?.warnings),
    missedDoseRule: card ? `${card.missedDoseRule[lang]} ${DOUBLE_DOSE_RULE[lang]}` : null,
    source: {
      plainLanguage: card ? "carevault-offline-card" : label ? "openfda-label-text" : "none",
      openFda: live.label.status,
      openFdaLabel: label && { genericName: label.genericName, effectiveDate: label.effectiveDate, url: label.url },
      rxNorm: live.rxcui.status,
      alsoContains,
      note: NOTE[lang],
    },
  };
}
