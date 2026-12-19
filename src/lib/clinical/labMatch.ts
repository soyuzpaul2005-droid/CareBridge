// Does a test the doctor is about to order match one already on record?
// "HbA1c Test" should match "CBC & HbA1c Blood Test"; "Blood culture" should
// not match "Urine culture". A small rule set for the demo, like the allergy
// table: common Indian lab names and abbreviations, not a full lab catalogue.

/** Long names and spellings folded into one short token. */
const ALIASES: [RegExp, string][] = [
  [/\b(?:glycated|glycosylated)\s+ha?emoglobin\b|\bhb\s*a1c\b|\ba1c\b/g, "hba1c"],
  [/\bcomplete\s+blood\s+(?:count|picture)\b|\bcbp\b|\bha?emogram\b/g, "cbc"],
  [/\bfasting\s+blood\s+(?:sugar|glucose)\b/g, "fbs"],
  [/\bpost\s*prandial\s+blood\s+(?:sugar|glucose)\b/g, "ppbs"],
  [/\bthyroid\s+stimulating\s+hormone\b/g, "tsh"],
  [/\bliver\s+function\b/g, "lft"],
  [/\bkidney\s+function\b|\brenal\s+function\b/g, "kft"],
  [/\bchest\s+x\s*-?\s*ray\b|\bcxr\b/g, "cxr"],
];

/** Words that say nothing about which test it is. ("blood" is kept: blood vs urine culture.) */
const FILLER = new Set(["test", "tests", "level", "levels", "serum", "check", "report", "panel", "and", "the", "of", "for"]);

function tokens(name: string): string[] {
  let text = name.toLowerCase();
  for (const [pattern, token] of ALIASES) text = text.replace(pattern, ` ${token} `);
  return text
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t && !FILLER.has(t));
}

/**
 * The same test, ignoring filler words and spelling. A combined panel
 * ("CBC & HbA1c") matches either of its tests.
 */
export function sameLabTest(a: string, b: string): boolean {
  const x = tokens(a);
  const y = tokens(b);
  if (x.length === 0 || y.length === 0) return false;
  const ys = new Set(y);
  const xs = new Set(x);
  return x.every((t) => ys.has(t)) || y.every((t) => xs.has(t));
}
