// Allergy clash detection.
//
// A small, hand-written rule set for the demo: drug classes with their common
// generic and Indian brand names, and the class pairs known to cross-react.
// It is NOT a complete or validated drug database and must not be used for
// real prescribing decisions.

import type { AllergyRecord, ClashAlert, DrugClassId } from "../types";

interface DrugClass {
  id: DrugClassId;
  label: string;
  /** Words an allergy entry may use for the whole class. */
  aliases: string[];
  /** Generic and brand names in the class. */
  members: string[];
}

const DRUG_CLASSES: DrugClass[] = [
  {
    id: "penicillin",
    label: "Penicillins",
    aliases: ["penicillin", "penicillins"],
    members: [
      "amoxicillin", "amoxycillin", "ampicillin", "cloxacillin", "flucloxacillin",
      "dicloxacillin", "piperacillin", "benzylpenicillin", "benzathine penicillin",
      "phenoxymethylpenicillin", "co-amoxiclav", "augmentin", "clavam", "moxikind",
      "novamox", "mox", "ampilox", "piptaz",
    ],
  },
  {
    id: "cephalosporin",
    label: "Cephalosporins",
    aliases: ["cephalosporin", "cephalosporins"],
    members: [
      "cephalexin", "cefalexin", "cefadroxil", "cefazolin", "cefuroxime", "cefixime",
      "cefpodoxime", "ceftriaxone", "cefotaxime", "ceftazidime", "cefepime",
      "taxim", "zifi", "monocef", "ceftum",
    ],
  },
  {
    id: "sulfonamide",
    label: "Sulfonamide antibiotics",
    aliases: ["sulfa", "sulpha", "sulfonamide", "sulfonamides", "sulphonamide", "sulphonamides"],
    members: [
      "sulfamethoxazole", "sulphamethoxazole", "cotrimoxazole", "co-trimoxazole",
      "sulfasalazine", "sulfadiazine", "septran", "bactrim",
    ],
  },
  {
    id: "nsaid",
    label: "NSAIDs",
    aliases: ["nsaid", "nsaids"],
    members: [
      "ibuprofen", "diclofenac", "aceclofenac", "naproxen", "aspirin", "ketorolac",
      "mefenamic acid", "piroxicam", "indomethacin", "etoricoxib",
      "combiflam", "brufen", "voveran", "meftal", "zerodol",
    ],
  },
  {
    id: "fluoroquinolone",
    label: "Fluoroquinolones",
    aliases: ["fluoroquinolone", "fluoroquinolones", "quinolone", "quinolones"],
    members: [
      "ciprofloxacin", "levofloxacin", "ofloxacin", "norfloxacin", "moxifloxacin",
      "ciplox", "levoflox", "zenflox", "norflox",
    ],
  },
  {
    id: "macrolide",
    label: "Macrolides",
    aliases: ["macrolide", "macrolides"],
    members: ["azithromycin", "clarithromycin", "erythromycin", "azee", "azithral"],
  },
  {
    id: "tetracycline",
    label: "Tetracyclines",
    aliases: ["tetracyclines"],
    members: ["tetracycline", "doxycycline", "minocycline"],
  },
];

/** Pairs that can cross-react: a caution, not a contraindication. */
const CROSS_REACTIVE: [DrugClassId, DrugClassId][] = [["penicillin", "cephalosporin"]];

/** Lower-case, words separated by single spaces, padded so whole words match. */
function normalize(value: string): string {
  return ` ${value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

function containsWord(haystack: string, word: string): boolean {
  return haystack.includes(normalize(word));
}

/** The classes a medicine belongs to. */
function classesOfMedicine(medicine: string): DrugClass[] {
  const name = normalize(medicine);
  return DRUG_CLASSES.filter((c) => c.members.some((m) => containsWord(name, m)));
}

/** The classes an allergy entry covers: named as a class, or naming a member. */
function classesOfAllergy(substance: string): DrugClass[] {
  const name = normalize(substance);
  return DRUG_CLASSES.filter(
    (c) =>
      c.aliases.some((a) => containsWord(name, a)) ||
      c.members.some((m) => containsWord(name, m)),
  );
}

function crossReactive(a: DrugClassId, b: DrugClassId): boolean {
  return CROSS_REACTIVE.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function allergyLabel(allergy: AllergyRecord): string {
  return allergy.reaction ? `${allergy.substance} (${allergy.reaction})` : allergy.substance;
}

/** The first word of an entry, without dose or strength: "Amoxicillin 500 mg" -> "amoxicillin". */
function coreName(value: string): string {
  return normalize(value).trim().split(" ")[0] ?? "";
}

/**
 * Check medicines against recorded allergies. Returns one alert per
 * medicine-allergy pair, the strongest match only.
 */
export function findAllergyClashes(
  medicines: string[],
  allergies: AllergyRecord[],
  origin: ClashAlert["origin"],
): ClashAlert[] {
  const alerts: ClashAlert[] = [];

  for (const medicine of medicines) {
    const medClasses = classesOfMedicine(medicine);

    for (const allergy of allergies) {
      const allergyClasses = classesOfAllergy(allergy.substance);
      const base = {
        id: `${origin}:${coreName(medicine)}:${allergy.id}`,
        origin,
        medicine,
        allergy: allergyLabel(allergy),
      };

      // 1. The allergy names this very drug (also catches drugs not in the table).
      const allergyCore = coreName(allergy.substance);
      if (allergyCore.length > 3 && containsWord(normalize(medicine), allergyCore)) {
        alerts.push({
          ...base,
          level: "red",
          kind: "same-drug",
          message: `${medicine}: patient is allergic to ${allergyLabel(allergy)}.`,
        });
        continue;
      }

      // 2. Same drug class.
      const shared = medClasses.find((mc) => allergyClasses.some((ac) => ac.id === mc.id));
      if (shared) {
        alerts.push({
          ...base,
          level: "red",
          kind: "same-class",
          drugClass: shared.label,
          drugClassId: shared.id,
          message: `${medicine} is one of the ${shared.label}. Patient is allergic to ${allergyLabel(allergy)}.`,
        });
        continue;
      }

      // 3. A class known to cross-react.
      const cross = medClasses.find((mc) => allergyClasses.some((ac) => crossReactive(mc.id, ac.id)));
      if (cross) {
        alerts.push({
          ...base,
          level: "amber",
          kind: "cross-reactive",
          drugClass: cross.label,
          drugClassId: cross.id,
          message: `${medicine} (${cross.label}) can cross-react with ${allergyLabel(allergy)}. Use with caution.`,
        });
      }
    }
  }

  // Red before amber, and only once per pair.
  const seen = new Set<string>();
  return alerts
    .sort((a, b) => (a.level === b.level ? 0 : a.level === "red" ? -1 : 1))
    .filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}

/** Same medicine, ignoring case and punctuation: "Metformin SR" matches "metformin sr". */
export function sameMedicine(a: string, b: string): boolean {
  return normalize(a) === normalize(b);
}
