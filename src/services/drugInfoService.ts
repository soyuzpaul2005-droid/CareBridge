// Medicine information for the drawer and for the explain_medicine MCP tool.
//
// The plain-language card comes from the app's own dictionary, so it is instant
// and works offline. The official sources are then looked up live, in two steps:
//   1. RxNorm turns the name into its standard id (RxCUI) and its US name, so
//      "paracetamol" becomes "acetaminophen".
//   2. openFDA gives the official US label for that name.
// Neither needs a key, and only the medicine's name is sent: never the patient,
// dose or record.
//
// Runs in the browser and on the server.

import {
  COMBINATION_BRANDS,
  DOUBLE_DOSE_RULE,
  DRUG_KNOWLEDGE,
  US_NAMES,
  type DrugKnowledge,
} from "@/data/drugKnowledgeFallback";
import type { Lang } from "@/lib/types";

const RXNORM_TIMEOUT_MS = 3000;
const FDA_TIMEOUT_MS = 8000;

export interface MedicineMatch {
  /** The ingredient the card is about, e.g. "aceclofenac". */
  generic: string;
  /** Other ingredients in the same tablet, e.g. ["paracetamol"]. */
  alsoContains: string[];
  /** CareVault's own card, or null for a medicine it has none for. */
  card: DrugKnowledge | null;
}

export interface RxNormEntry {
  rxcui: string;
  /** The name openFDA files its labels under. */
  usName: string;
}

/** One section of a label, under openFDA's own name for it. */
export interface LabelSection {
  field: string;
  text: string;
}

export interface FdaLabel {
  genericName: string;
  manufacturer?: string;
  /** YYYY-MM-DD */
  effectiveDate?: string;
  url?: string;
  purpose: LabelSection[];
  howToTake: LabelSection[];
  interactions: LabelSection[];
  sideEffects: LabelSection[];
  redFlags: LabelSection[];
}

/** found: live answer. not_found: the service answered, but has no entry. offline: no answer. */
export type Lookup<T> = { status: "found"; value: T } | { status: "not_found" } | { status: "offline" };

export interface LiveDrugInfo {
  rxNorm: Lookup<RxNormEntry>;
  label: Lookup<FdaLabel>;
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
  return DRUG_KNOWLEDGE.find((d) => d.generic === name || d.generic === US_NAMES[name] || d.brands.includes(name)) ?? null;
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
  // In a combination, guide on the other medicine: the drawer has its own warning about added paracetamol.
  const withCard = parts.filter((p) => cardFor(p));
  const main = withCard.find((p) => cardFor(p)?.generic !== "paracetamol") ?? withCard[0] ?? parts[0] ?? whole;
  const card = cardFor(main);
  return {
    generic: card?.generic ?? main,
    alsoContains: parts.filter((p) => p !== main).map((p) => cardFor(p)?.generic ?? p),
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

const RXNORM = "https://rxnav.nlm.nih.gov/REST";

/** Step 1: the RxNorm id for a medicine, and the US name it goes by. */
export async function fetchRxNorm(generic: string): Promise<Lookup<RxNormEntry>> {
  const res = await getJson(`${RXNORM}/rxcui.json?name=${encodeURIComponent(generic)}`, RXNORM_TIMEOUT_MS);
  if (res.status !== "found") return res;
  const id = (res.value as { idGroup?: { rxnormId?: string[] } }).idGroup?.rxnormId?.[0];
  if (!id) return { status: "not_found" };

  const related = await getJson(`${RXNORM}/rxcui/${encodeURIComponent(id)}/related.json?tty=IN`, RXNORM_TIMEOUT_MS);
  if (related.status !== "found") return { status: "offline" };
  const { relatedGroup } = related.value as {
    relatedGroup?: { conceptGroup?: Array<{ conceptProperties?: Array<{ rxcui: string; name: string }> }> };
  };
  const ingredients = relatedGroup?.conceptGroup?.flatMap((g) => g.conceptProperties ?? []) ?? [];
  // A brand with several ingredients has no single US name, so the name asked for is kept.
  const value =
    ingredients.length === 1
      ? { rxcui: ingredients[0].rxcui, usName: ingredients[0].name.toLowerCase() }
      : { rxcui: id, usName: US_NAMES[generic] ?? generic };
  return { status: "found", value };
}

interface RawLabel {
  set_id?: string;
  effective_time?: string;
  openfda?: { generic_name?: string[]; manufacturer_name?: string[] };
  [section: string]: unknown;
}

function sections(raw: RawLabel, ...fields: string[]): LabelSection[] {
  return fields.flatMap((field) => {
    const value = raw[field];
    if (!Array.isArray(value) || typeof value[0] !== "string") return [];
    return [{ field, text: value[0].replace(/\s+/g, " ").trim() }];
  });
}

async function searchLabels(search: string): Promise<Lookup<RawLabel>> {
  const res = await getJson(`https://api.fda.gov/drug/label.json?search=${encodeURIComponent(search)}&limit=1`, FDA_TIMEOUT_MS);
  if (res.status !== "found") return res;
  const raw = (res.value as { results?: RawLabel[] }).results?.[0];
  return raw ? { status: "found", value: raw } : { status: "not_found" };
}

/** Step 2: the official US label. */
export async function fetchFdaLabel(usName: string): Promise<Lookup<FdaLabel>> {
  const name = `openfda.generic_name:"${usName.replace(/["\\]/g, "")}"`;
  // Tablets with only this ingredient first, so metformin is not answered with
  // a combination. Then any label, for inhalers, drops and injections.
  let found = await searchLabels(
    `${name} AND _exists_:indications_and_usage AND openfda.route:"ORAL" AND NOT openfda.generic_name:"and"`,
  );
  if (found.status === "not_found") found = await searchLabels(name);
  if (found.status !== "found") return found;

  const raw = found.value;
  const date = raw.effective_time?.match(/^(\d{4})(\d{2})(\d{2})$/);
  return {
    status: "found",
    value: {
      genericName: raw.openfda?.generic_name?.[0] ?? usName,
      manufacturer: raw.openfda?.manufacturer_name?.[0],
      effectiveDate: date ? `${date[1]}-${date[2]}-${date[3]}` : undefined,
      url: raw.set_id
        ? `https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${encodeURIComponent(raw.set_id)}`
        : undefined,
      // Labels of medicines sold without a prescription have no adverse_reactions
      // or drug_interactions. They say it under stop_use and ask_doctor_or_pharmacist.
      purpose: sections(raw, "indications_and_usage"),
      howToTake: sections(raw, "dosage_and_administration"),
      interactions: sections(raw, "drug_interactions", "ask_doctor_or_pharmacist"),
      sideEffects: sections(raw, "adverse_reactions", "stop_use"),
      // Newer labels have "warnings_and_cautions" instead of "warnings".
      redFlags: sections(raw, "boxed_warning", "warnings", "warnings_and_cautions"),
    },
  };
}

const cache = new Map<string, LiveDrugInfo>();

/** Both steps. Never throws; answers are kept, failures are tried again next time. */
export async function fetchLiveDrugInfo(generic: string): Promise<LiveDrugInfo> {
  if (!generic) return { rxNorm: { status: "not_found" }, label: { status: "not_found" } };
  const hit = cache.get(generic);
  if (hit) return hit;
  const rxNorm = await fetchRxNorm(generic);
  // Without RxNorm the app's own list of US names still finds the label.
  const usName = rxNorm.status === "found" ? rxNorm.value.usName : (US_NAMES[generic] ?? generic);
  const info = { rxNorm, label: await fetchFdaLabel(usName) };
  if (info.label.status !== "offline" && rxNorm.status !== "offline") {
    if (cache.size >= 200) cache.clear();
    cache.set(generic, info);
  }
  return info;
}

// ---------------------------------------------------------------------------
// Where the answer came from
// ---------------------------------------------------------------------------

const BADGE = {
  live: { en: "Live: openFDA", bn: "লাইভ: openFDA" },
  cache: { en: "Saved offline copy", bn: "সংরক্ষিত অফলাইন কপি" },
  no_label: { en: "No US label found", bn: "আমেরিকার লেবেল পাওয়া যায়নি" },
  offline: { en: "Offline, no saved guide", bn: "অফলাইন, রাখা তথ্য নেই" },
} satisfies Record<string, Record<Lang, string>>;

/** The badge on the guide, e.g. "Live: openFDA + RxCUI 73494". An id is only shown when RxNorm gave it just now. */
export function sourceBadge(card: DrugKnowledge | null, live: LiveDrugInfo, lang: Lang): { kind: keyof typeof BADGE; text: string } {
  const kind =
    live.label.status === "found" ? "live" : card ? "cache" : live.label.status === "not_found" ? "no_label" : "offline";
  const rxcui = live.rxNorm.status === "found" ? `${kind === "live" ? " +" : " ·"} RxCUI ${live.rxNorm.value.rxcui}` : "";
  return { kind, text: `${BADGE[kind][lang]}${rxcui}` };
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
  /** From the official label, so always in English. */
  drugInteractions: string[];
  missedDoseRule: string | null;
  source: {
    badge: string;
    plainLanguage: "carevault-offline-card" | "openfda-label-text" | "none";
    rxNorm: Lookup<unknown>["status"];
    /** The US name RxNorm gave, e.g. "acetaminophen" for paracetamol. */
    usName: string | null;
    openFda: Lookup<unknown>["status"];
    openFdaLabel: {
      genericName: string;
      manufacturer?: string;
      effectiveDate?: string;
      url?: string;
      /** The start of each section, under openFDA's own section names. */
      sections: Record<string, string>;
    } | null;
    alsoContains: string[];
    note: string;
  };
}

const NOTE: Record<Lang, string> = {
  en: "General information, not a prescription. Follow your own doctor's instructions.",
  bn: "এটি সাধারণ তথ্য, প্রেসক্রিপশন নয়। আপনার ডাক্তারের নির্দেশ মেনে চলুন।",
};

const excerpt = (text: string, max = 600) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text);
const excerpts = (from: LabelSection[] = []) => from.map((s) => excerpt(s.text));

/** What the explain_medicine tool returns. */
export async function explainMedicine(genericName: string, lang: Lang): Promise<MedicineExplanation> {
  const { generic, card, alsoContains } = matchMedicine(genericName);
  const live = await fetchLiveDrugInfo(generic);
  const label = live.label.status === "found" ? live.label.value : null;
  const rxNorm = live.rxNorm.status === "found" ? live.rxNorm.value : null;
  return {
    rxcui: rxNorm?.rxcui ?? card?.rxcui ?? null,
    purpose: card?.purpose[lang] ?? excerpts(label?.purpose)[0] ?? null,
    howToTake: card?.howToTake[lang] ?? excerpts(label?.howToTake),
    commonSideEffects: card?.commonSideEffects[lang] ?? excerpts(label?.sideEffects),
    redFlagSymptoms: card?.redFlagSymptoms[lang] ?? excerpts(label?.redFlags),
    drugInteractions: excerpts(label?.interactions),
    missedDoseRule: card ? `${card.missedDoseRule[lang]} ${DOUBLE_DOSE_RULE[lang]}` : null,
    source: {
      badge: sourceBadge(card, live, lang).text,
      plainLanguage: card ? "carevault-offline-card" : label ? "openfda-label-text" : "none",
      rxNorm: live.rxNorm.status,
      usName: rxNorm?.usName ?? null,
      openFda: live.label.status,
      openFdaLabel: label && {
        genericName: label.genericName,
        manufacturer: label.manufacturer,
        effectiveDate: label.effectiveDate,
        url: label.url,
        sections: Object.fromEntries(
          [label.purpose, label.howToTake, label.interactions, label.sideEffects, label.redFlags]
            .flat()
            .map((s) => [s.field, excerpt(s.text, 300)]),
        ),
      },
      alsoContains,
      note: NOTE[lang],
    },
  };
}
