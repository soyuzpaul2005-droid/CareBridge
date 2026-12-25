import type {
  LabVitalEntry,
  LivingHealthStatus,
  MedicationEntry,
  PreVisitTestGap,
  SafetyAlert,
} from "./types";

const NSAID_TERMS = [
  "aceclofenac",
  "diclofenac",
  "ibuprofen",
  "naproxen",
  "etoricoxib",
  "ketorolac",
  "nimesulide",
  "piroxicam",
  "mefenamic",
  "indomethacin",
  "aspirin",
];

const ANTIPLATELET_TERMS = ["clopidogrel", "aspirin", "ticagrelor", "prasugrel", "ecosprin"];
const ANTICOAGULANT_TERMS = ["warfarin", "rivaroxaban", "apixaban", "dabigatran", "enoxaparin", "acitrom"];
const STEROID_TERMS = [
  "prednisolone",
  "dexamethasone",
  "methylprednisolone",
  "hydrocortisone",
  "betamethasone",
  "deflazacort",
];
const SGLT2I_TERMS = ["dapagliflozin", "empagliflozin", "canagliflozin", "remogliflozin"];
const QT_ACUTE_TERMS = ["azithromycin", "ondansetron", "levofloxacin", "domperidone", "ciprofloxacin", "moxifloxacin"];
const CNS_SEROTONIN_QT_TERMS = ["escitalopram", "citalopram", "sertraline", "fluoxetine", "amitriptyline", "nortriptyline"];

function norm(med: MedicationEntry): string {
  return `${med.genericName} ${med.brandName}`.toLowerCase();
}

function hasAny(med: MedicationEntry, terms: string[]): boolean {
  const hay = norm(med);
  return terms.some((t) => hay.includes(t));
}

function latestLab(labs: LabVitalEntry[], matcher: (name: string) => boolean): LabVitalEntry | undefined {
  return [...labs]
    .filter((l) => matcher(l.name.toLowerCase()))
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime();
  const b = new Date(`${toIso}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

function inferredClass(med: MedicationEntry): string | null {
  if (med.therapeuticClass && med.therapeuticClass !== "other") return med.therapeuticClass;
  const hay = norm(med);
  if (hay.includes("metformin")) return "biguanide";
  if (SGLT2I_TERMS.some((t) => hay.includes(t))) return "sglt2i";
  if (ANTICOAGULANT_TERMS.some((t) => hay.includes(t))) return "anticoagulant";
  if (ANTIPLATELET_TERMS.some((t) => hay.includes(t))) return "antiplatelet";
  if (NSAID_TERMS.some((t) => hay.includes(t))) return "nsaid";
  if (STEROID_TERMS.some((t) => hay.includes(t))) return "steroid";
  if (hay.includes("telmisartan") || hay.includes("losartan") || hay.includes("olmesartan")) return "arb";
  if (hay.includes("atorvastatin") || hay.includes("rosuvastatin")) return "statin";
  if (hay.includes("pantoprazole") || hay.includes("omeprazole") || hay.includes("rabeprazole")) return "ppi";
  if (hay.includes("azithromycin") || hay.includes("clarithromycin")) return "macrolide";
  if (hay.includes("levofloxacin") || hay.includes("ciprofloxacin")) return "fluoroquinolone";
  if (hay.includes("escitalopram") || hay.includes("sertraline") || hay.includes("fluoxetine")) return "ssri";
  if (hay.includes("amitriptyline") || hay.includes("nortriptyline")) return "tca";
  return null;
}

const CLASS_LABEL: Record<string, string> = {
  nsaid: "NSAID painkiller",
  antiplatelet: "Antiplatelet",
  anticoagulant: "Anticoagulant",
  biguanide: "Biguanide (Metformin)",
  sglt2i: "SGLT2 inhibitor",
  arb: "ARB blood-pressure drug",
  statin: "Statin",
  steroid: "Systemic steroid",
  ppi: "Acid suppressor (PPI)",
  macrolide: "Macrolide antibiotic",
  fluoroquinolone: "Fluoroquinolone antibiotic",
  ssri: "SSRI antidepressant",
  tca: "Tricyclic antidepressant",
};

/**
 * Deterministic, pure safety rules engine checking ONLY 5 high-severity
 * cross-hospital Indian OPD edge cases to prevent alert fatigue.
 */
export function runSafetyChecks(healthStatus: LivingHealthStatus): SafetyAlert[] {
  const alerts: SafetyAlert[] = [];
  const active = healthStatus.activeMedications.filter((m) => m.status === "active");

  // 1. Duplicate therapeutic class across different brand names
  const byClass = new Map<string, MedicationEntry[]>();
  for (const med of active) {
    const cls = inferredClass(med);
    if (!cls) continue;
    // Skip antiplatelet stacking here so Rule 3 handles dual-antiplatelet cleanly;
    // still catch duplicate NSAIDs, ARBs, statins, PPIs, etc.
    if (cls === "antiplatelet") continue;
    const list = byClass.get(cls) ?? [];
    list.push(med);
    byClass.set(cls, list);
  }
  for (const [cls, meds] of byClass.entries()) {
    if (meds.length < 2) continue;
    const label = CLASS_LABEL[cls] ?? cls.toUpperCase();
    const names = meds.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`);
    alerts.push({
      id: `dup-${cls}`,
      ruleId: "duplicate_class",
      severity: cls === "nsaid" || cls === "anticoagulant" || cls === "steroid" ? "critical" : "warning",
      title: {
        en: `Duplicate Class: Multiple ${label}s`,
        bn: `একই গোত্রের দ্বৈত ওষুধ: একাধিক ${label}`,
      },
      message: {
        en: `Active prescriptions include ${meds.length} drugs in the ${label} class under different brand names.`,
        bn: `ভিন্ন ব্র্যান্ড নামে একই ${label} গোত্রের ${meds.length}টি ওষুধ একসাথে চালু আছে।`,
      },
      evidence: names,
      recommendation: {
        en: "Reconcile to a single agent to avoid overdose and organ toxicity.",
        bn: "অতিরিক্ত ডোজ ও পার্শ্বপ্রতিক্রিয়া এড়াতে যেকোনো একটি ওষুধ রাখার বিষয়ে ডাক্তারের সঙ্গে মিলিয়ে নিন।",
      },
    });
  }

  // 2. Renal function (eGFR / Serum Creatinine) vs Metformin / NSAIDs / SGLT2i
  const egfrLab = latestLab(healthStatus.keyVitalsAndLabs, (n) => n.includes("egfr"));
  const creatLab = latestLab(healthStatus.keyVitalsAndLabs, (n) => n.includes("creatinine"));
  const egfr = egfrLab?.numericValue;
  const creat = creatLab?.numericValue;
  const lowEgfr = egfr !== undefined && egfr < 45;
  const criticalEgfr = egfr !== undefined && egfr < 30;
  const highCreat = creat !== undefined && creat >= 1.4;

  if (lowEgfr || highCreat) {
    const renalRiskMeds = active.filter(
      (m) =>
        norm(m).includes("metformin") ||
        hasAny(m, SGLT2I_TERMS) ||
        (hasAny(m, NSAID_TERMS) && !norm(m).includes("aspirin")),
    );
    if (renalRiskMeds.length > 0) {
      const labSummary = [
        egfrLab ? `eGFR ${egfrLab.value} ${egfrLab.unit} (${egfrLab.date})` : "",
        creatLab ? `Creatinine ${creatLab.value} ${creatLab.unit} (${creatLab.date})` : "",
      ].filter(Boolean);
      const severe =
        criticalEgfr ||
        renalRiskMeds.some((m) => hasAny(m, NSAID_TERMS) && !norm(m).includes("aspirin"));
      alerts.push({
        id: "renal-risk",
        ruleId: "renal_med_risk",
        severity: severe ? "critical" : "warning",
        title: {
          en: "Renal Caution: Reduced Kidney Function vs Active Drugs",
          bn: "কিডনি সতর্কতা: কম eGFR / বেশি ক্রিয়েটিনিন ও চলমান ওষুধ",
        },
        message: {
          en: criticalEgfr
            ? "eGFR is below 30 — Metformin is contraindicated and NSAIDs risk acute kidney injury."
            : "Kidney markers are impaired — review Metformin dose ceiling, SGLT2i suitability, and avoid NSAIDs.",
          bn: criticalEgfr
            ? "eGFR ৩০-এর নিচে — মেটফরমিন ও NSAID ব্যথানাশক কিডনির জন্য মারাত্মক ঝুঁকিপূর্ণ।"
            : "কিডনির মান দুর্বল — মেটফরমিনের ডোজ যাচাই করুন এবং NSAID ব্যথানাশক এড়িয়ে চলুন।",
        },
        evidence: [
          ...labSummary,
          ...renalRiskMeds.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`),
        ],
        recommendation: {
          en: "Confirm renal dose adjustment or switch NSAIDs to safer analgesics during this OPD visit.",
          bn: "এই ভিজিটে কিডনি অনুযায়ী ডোজ ঠিক করুন অথবা ব্যথানাশক পরিবর্তনের পরামর্শ নিন।",
        },
      });
    }
  }

  // 3. Anticoagulant / Antiplatelet stacking + NSAID bleeding risk
  const anticoagMeds = active.filter((m) => hasAny(m, ANTICOAGULANT_TERMS));
  const antiplateletMeds = active.filter((m) => hasAny(m, ANTIPLATELET_TERMS));
  const nonAspirinNsaids = active.filter(
    (m) => hasAny(m, NSAID_TERMS) && !norm(m).includes("aspirin") && !norm(m).includes("ecosprin"),
  );
  const bloodThinners = [...anticoagMeds, ...antiplateletMeds];

  const hasBleedingRiskStack =
    (bloodThinners.length >= 1 && nonAspirinNsaids.length >= 1) ||
    (anticoagMeds.length >= 1 && antiplateletMeds.length >= 1) ||
    anticoagMeds.length >= 2;

  if (hasBleedingRiskStack) {
    const inrLab = latestLab(healthStatus.keyVitalsAndLabs, (n) => n.includes("inr"));
    const pltLab = latestLab(healthStatus.keyVitalsAndLabs, (n) => n.includes("platelet"));
    const evidence = [
      ...bloodThinners.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`),
      ...nonAspirinNsaids.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`),
    ];
    if (inrLab) evidence.push(`Latest INR: ${inrLab.value} (${inrLab.date})`);
    if (pltLab) evidence.push(`Latest Platelets: ${pltLab.value} ${pltLab.unit} (${pltLab.date})`);

    alerts.push({
      id: "bleeding-stack",
      ruleId: "anticoag_bleeding",
      severity: "critical",
      title: {
        en: "High Bleeding Risk: Blood Thinner + NSAID / Anticoagulant Stack",
        bn: "রক্তপাতের উচ্চ ঝুঁকি: ব্লাড থিনার ও NSAID / অ্যান্টিকোয়াগুলেন্ট একসাথে",
      },
      message: {
        en: "Concurrent blood thinners with NSAID painkillers markedly increase GI and post-stent bleeding risk.",
        bn: "রক্ত পাতলা করার ওষুধের সাথে NSAID ব্যথানাশক একসাথে খেলে পাকস্থলী ও রক্তপাতের ঝুঁকি বহুগুণ বাড়ে।",
      },
      evidence,
      recommendation: {
        en: "Stop non-essential NSAIDs immediately and check latest INR / Platelet count before prescribing.",
        bn: "অপ্রয়োজনীয় ব্যথানাশক অবিলম্বে বন্ধ করুন এবং প্রেসক্রিপশনের আগে INR ও প্লেটলেট দেখে নিন।",
      },
    });
  }

  // 4. Systemic steroid accumulation & abrupt-stop risk
  const steroidMeds = active.filter((m) => hasAny(m, STEROID_TERMS));
  if (steroidMeds.length >= 2) {
    alerts.push({
      id: "steroid-stack",
      ruleId: "steroid_accumulation",
      severity: "critical",
      title: {
        en: "Overlapping Systemic Steroids",
        bn: "একাধিক স্টেরয়েড একসাথে চালু আছে",
      },
      message: {
        en: `${steroidMeds.length} systemic steroids are active simultaneously — high risk of hyperglycemia, GI bleed, and adrenal suppression.`,
        bn: `${steroidMeds.length}টি স্টেরয়েড একসাথে চালু রয়েছে — সুগার বৃদ্ধি ও পার্শ্বপ্রতিক্রিয়ার ঝুঁকি বেশি।`,
      },
      evidence: steroidMeds.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`),
      recommendation: {
        en: "Consolidate steroids under one doctor and taper gradually rather than stopping abruptly.",
        bn: "হঠাৎ বন্ধ না করে ডাক্তারের তত্ত্বাবধানে ধীরে ধীরে মাত্রা কমান।",
      },
    });
  } else if (steroidMeds.length === 1) {
    const start = steroidMeds[0].startDate;
    const daysOnSteroid = daysBetweenIso(start, new Date().toISOString().slice(0, 10));
    if (daysOnSteroid >= 14) {
      alerts.push({
        id: "steroid-taper",
        ruleId: "steroid_accumulation",
        severity: "warning",
        title: {
          en: "Long-Term Steroid — Do Not Stop Abruptly",
          bn: "দীর্ঘমেয়াদী স্টেরয়েড — হঠাৎ বন্ধ করবেন না",
        },
        message: {
          en: `${steroidMeds[0].genericName} has been active for ${daysOnSteroid} days; abrupt cessation risks adrenal crisis.`,
          bn: `${steroidMeds[0].genericName} ${daysOnSteroid} দিন ধরে চলছে; হঠাৎ বন্ধ করলে মারাত্মক সমস্যা হতে পারে।`,
        },
        evidence: [`${steroidMeds[0].brandName} (${steroidMeds[0].dose}) since ${start}`],
        recommendation: {
          en: "Follow a supervised tapering schedule before stopping.",
          bn: "বন্ধ করার আগে চিকিৎসকের পরামর্শে ধাপে ধাপে কমান।",
        },
      });
    }
  }

  // 5. QT-prolongation / Serotonin syndrome combinations
  const qtAcute = active.filter((m) => hasAny(m, QT_ACUTE_TERMS));
  const cnsChronic = active.filter((m) => hasAny(m, CNS_SEROTONIN_QT_TERMS));
  if (qtAcute.length > 0 && cnsChronic.length > 0) {
    alerts.push({
      id: "qt-serotonin",
      ruleId: "qt_serotonin_combo",
      severity: "critical",
      title: {
        en: "QT-Prolongation / Serotonin Risk Combination",
        bn: "হৃদস্পন্দন (QT) / সেরোটোনিন ঝুঁকিপূর্ণ ওষুধের সংমিশ্রণ",
      },
      message: {
        en: "An acute OPD medicine is combined with a chronic CNS/cardiac drug known to prolong QT or raise serotonin risk.",
        bn: "জরুরি/স্বল্পমেয়াদী ওষুধের সাথে দীর্ঘমেয়াদী মানসিক/হৃদরোগের ওষুধ মিলে QT-বৃদ্ধি বা সেরোটোনিন ঝুঁকি তৈরি করছে।",
      },
      evidence: [
        ...qtAcute.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`),
        ...cnsChronic.map((m) => `${m.brandName} (${m.genericName} ${m.dose})`),
      ],
      recommendation: {
        en: "Consider a non-QT-prolonging alternative or monitor ECG closely.",
        bn: "বিকল্প নিরাপদ ওষুধ বিবেচনা করুন বা প্রয়োজনে ECG পর্যবেক্ষণ করুন।",
      },
    });
  }

  return alerts;
}

/** Return true if a lab test was performed within the last 30 days. */
export function isRecentDuplicateLab(dateIso: string, referenceDateIso: string): {
  isRecent: boolean;
  daysAgo: number;
} {
  const daysAgo = daysBetweenIso(dateIso, referenceDateIso);
  return { isRecent: daysAgo <= 30, daysAgo };
}

/**
 * Checks activeDiagnoses against latest lab dates to surface:
 * - green "Already Done — Show Report" for tests done <= 30 days ago
 * - amber "Pre-Visit Test Gap" when a chronic-disease lab is overdue (> 90 days)
 */
export function computePreVisitTestGaps(
  healthStatus: LivingHealthStatus,
  referenceDateIso: string,
): PreVisitTestGap[] {
  const gaps: PreVisitTestGap[] = [];
  const dxText = healthStatus.activeDiagnoses
    .filter((d) => d.status === "active")
    .map((d) => d.condition.toLowerCase())
    .join(" ");

  const checkLab = (
    id: string,
    testName: string,
    matcher: (name: string) => boolean,
    overdueDays: number,
  ) => {
    const lab = latestLab(healthStatus.keyVitalsAndLabs, matcher);
    if (!lab) {
      gaps.push({
        id: `${id}-missing`,
        kind: "due",
        testName,
        daysSince: 999,
        message: {
          en: `No ${testName} on record yet — your doctor may request one for this visit.`,
          bn: `${testName}-এর কোনো রিপোর্ট নেই — ডাক্তার এই ভিজিটে এটি করাতে বলতে পারেন।`,
        },
      });
      return;
    }
    const days = daysBetweenIso(lab.date, referenceDateIso);
    if (days <= 30) {
      gaps.push({
        id: `${id}-recent`,
        kind: "done_recent",
        testName: lab.name,
        daysSince: days,
        lastDate: lab.date,
        labSource: lab.labSource,
        lastValue: `${lab.value} ${lab.unit}`.trim(),
        message: {
          en: `Your ${lab.name} is only ${days} days old (${lab.value} ${lab.unit}) — bring this report instead of repeating it.`,
          bn: `আপনার ${lab.name} মাত্র ${days} দিন আগের (${lab.value} ${lab.unit}) — নতুন করে না করিয়ে এই রিপোর্টটি দেখান।`,
        },
      });
    } else if (days >= overdueDays) {
      const months = Math.max(1, Math.round(days / 30));
      gaps.push({
        id: `${id}-due`,
        kind: "due",
        testName: lab.name,
        daysSince: days,
        lastDate: lab.date,
        labSource: lab.labSource,
        lastValue: `${lab.value} ${lab.unit}`.trim(),
        message: {
          en: `Your last ${lab.name} was ${months} months ago (${lab.value} ${lab.unit}); your doctor may ask for a new one.`,
          bn: `আপনার শেষ ${lab.name} ছিল ${months} মাস আগে (${lab.value} ${lab.unit}); ডাক্তার নতুন পরীক্ষা চাইতে পারেন।`,
        },
      });
    }
  };

  if (dxText.includes("diabetes")) {
    checkLab("hba1c", "HbA1c", (n) => n.includes("hba1c"), 90);
  }
  if (dxText.includes("diabetes") || dxText.includes("hypertension") || dxText.includes("kidney")) {
    checkLab("creat", "Serum Creatinine", (n) => n.includes("creatinine"), 120);
  }
  if (dxText.includes("coronary") || dxText.includes("stent") || dxText.includes("hypertension")) {
    checkLab("inr", "INR", (n) => n.includes("inr"), 180);
  }

  return gaps;
}
