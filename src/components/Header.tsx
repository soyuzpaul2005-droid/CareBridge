"use client";

import { ArrowUpRight, FlaskConical, LoaderCircle, Plus, ShieldCheck } from "lucide-react";
import { LANGUAGES } from "@/lib/i18n";
import { useDemoControl } from "./DemoControl";
import { useI18n } from "./LanguageProvider";

const NAV = [
  { href: "#overview", key: "navOverview" },
  { href: "#patient-memory", key: "navPatientMemory" },
  { href: "#doctor-briefing", key: "navDoctorBriefing" },
  { href: "#visit-timeline", key: "navVisitTimeline" },
  { href: "#add-visit", key: "navAddVisit" },
] as const;

/**
 * Sticky top bar. The TEST DATA strip is part of it, so the warning stays on
 * screen on every page and at every scroll position, phones included.
 */
export function Header() {
  const { lang, setLang, t } = useI18n();
  const demo = useDemoControl();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a href="#overview" className="brand" aria-label={t("homeLink")}>
          <span className="brand-mark" aria-hidden="true">
            <Plus size={20} strokeWidth={2.5} />
          </span>
          {/* On the narrowest phones the name stays for screen readers only, so the controls fit. */}
          <span className="brand-wordmark max-[359px]:sr-only">
            <span className="brand-name">{t("appName")}</span>
            <span className="brand-sub">{t("brandSub")}</span>
          </span>
        </a>

        <nav className="site-nav" aria-label={t("navPrimary")}>
          {NAV.map(({ href, key }) => (
            <a key={href} href={href}>
              {t(key)}
            </a>
          ))}
        </nav>

        <div className="header-controls">
          <div role="radiogroup" aria-label="Language / ভাষা" className="lang-toggle">
            {LANGUAGES.map(({ code, label, short }) => (
              <button
                key={code}
                type="button"
                role="radio"
                lang={code}
                aria-checked={code === lang}
                aria-label={label}
                onClick={() => setLang(code)}
              >
                <span className="sm:hidden">{short}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <span className="demo-badge">{t("demoBadge")}</span>

          {demo.available && (
            <button
              type="button"
              onClick={demo.load}
              disabled={demo.loading}
              aria-label={demo.loading ? t("loadingDemo") : t("loadDemo")}
              title={t("loadDemoHint")}
              className="button button-lime header-cta"
            >
              <span className="sm:hidden">{t("loadDemoShort")}</span>
              <span className="hidden sm:inline">{demo.loading ? t("loadingDemo") : t("loadDemo")}</span>
              {demo.loading ? (
                <LoaderCircle size={16} className="animate-spin" aria-hidden />
              ) : (
                <ArrowUpRight size={16} aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>

      <p
        role="note"
        title={t("testDataNote")}
        className="border-y border-amber-300 bg-amber-100 px-3 py-1 text-center text-xs font-bold text-amber-950 sm:text-sm"
      >
        <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
          <FlaskConical className="size-4 shrink-0 text-amber-700" aria-hidden />
          <span>{t("testDataBanner")}</span>
          <ShieldCheck className="size-4 shrink-0 text-amber-700" aria-hidden />
          <span className="hidden font-medium text-amber-900 md:inline">· {t("testDataNote")}</span>
        </span>
      </p>
    </header>
  );
}
