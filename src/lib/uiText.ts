// Text the UI builds from data at render time, so it follows the language
// toggle: API errors and allergy clash alerts.

import { ApiError } from "./api";
import { DRUG_CLASS_NAMES, localize, translate, type TranslationKey } from "./i18n";
import type { CareBridgeErrorCode } from "./errors";
import type { ClashAlert, Lang } from "./types";

/** A problem to show: a known message, or an error to describe. */
export type UiProblem = { key: TranslationKey } | { cause: unknown };

const ERROR_KEY: Record<CareBridgeErrorCode | "network", TranslationKey> = {
  invalid_request: "errInvalid",
  consent_required: "consentExpired",
  not_found: "errNotFound",
  sign_in_required: "errSignIn",
  too_many_tries: "errTooMany",
  conflict: "errConflict",
  memory_unavailable: "errMemory",
  extraction_failed: "errExtraction",
  network: "errNetwork",
};

/** Server messages written for people; shown as they are in English. */
const PRECISE: ReadonlySet<CareBridgeErrorCode | "network"> = new Set([
  "invalid_request",
  "not_found",
  "conflict",
  "extraction_failed",
  "sign_in_required",
  "too_many_tries",
]);

export function problemText(problem: UiProblem, lang: Lang): string {
  if ("key" in problem) return translate(lang, problem.key);
  const err = problem.cause;
  if (!(err instanceof ApiError)) return translate(lang, "errUnexpected");
  // The server writes its messages in English. In English they say exactly
  // what is wrong; in Bengali the message for the error code is shown instead.
  if (lang === "en" && PRECISE.has(err.code) && err.message) return err.message;
  return translate(lang, ERROR_KEY[err.code]);
}

export function clashText(alert: ClashAlert, lang: Lang): string {
  const vars = {
    medicine: alert.medicine,
    allergy: alert.allergy,
    drugClass: alert.drugClassId ? localize(DRUG_CLASS_NAMES[alert.drugClassId], lang) : (alert.drugClass ?? ""),
  };
  const key: TranslationKey =
    alert.kind === "same-drug" ? "clashSameDrug" : alert.kind === "same-class" ? "clashSameClass" : "clashCross";
  return translate(lang, key, vars);
}
