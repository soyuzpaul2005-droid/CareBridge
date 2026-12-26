"use client";

import Link from "next/link";
import { ArrowUpRight, LoaderCircle, Plus, ShieldCheck, UserRound } from "lucide-react";
import { LANGUAGES } from "@/lib/i18n";
import { useAuth } from "./AuthProvider";
import { useDemoControl } from "./DemoControl";
import { useI18n } from "./LanguageProvider";

const NAV = [
  { href: "/#overview", key: "navOverview" },
  { href: "/#patient-memory", key: "navPatientMemory" },
  { href: "/#doctor-briefing", key: "navDoctorBriefing" },
  { href: "/#visit-timeline", key: "navVisitTimeline" },
  { href: "/#add-visit", key: "navAddVisit" },
] as const;

/**
 * Sticky top bar. The TEST DATA strip is part of it, so the warning stays on
 * screen on every page and at every scroll position, phones included.
 */
export function Header() {
  const { lang, setLang, t } = useI18n();
  const { account, isAdmin, openModal } = useAuth();
  const demo = useDemoControl();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/#overview" className="brand" aria-label={t("homeLink")}>
          <span className="brand-mark" aria-hidden="true">
            <Plus size={20} strokeWidth={2.5} />
          </span>
          {/* On the narrowest phones the name stays for screen readers only, so the controls fit. */}
          <span className="brand-wordmark max-[359px]:sr-only">
            <span className="brand-name">{t("appName")}</span>
            <span className="brand-sub">{t("brandSub")}</span>
          </span>
        </Link>

        <nav className="site-nav" aria-label={t("navPrimary")}>
          {NAV.map(({ href, key }) => (
            <Link key={href} href={href}>
              {t(key)}
            </Link>
          ))}
          <Link
            href="/digilocker"
            className="rounded-full bg-[#e3f26f] px-3 py-1 font-semibold text-[#183428] transition-colors hover:bg-[#daf058]"
          >
            DigiLocker
          </Link>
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

          {isAdmin && !account && demo.available && (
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

          {isAdmin && (
          <button
            type="button"
            onClick={openModal}
            aria-label={isAdmin ? "Admin account" : "Customer / Admin login"}
            title={isAdmin ? "Signed in as Admin" : "Customer / Admin Login"}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-all duration-150 ${
              isAdmin
                ? "border-[#183428] bg-[#183428] text-[#e3f26f]"
                : "border-[#dedad0] bg-[#f4f2ec] text-[#183428] hover:bg-[#efece4]"
            }`}
          >
            <UserRound size={15} aria-hidden />
            <span className="hidden sm:inline">{isAdmin ? "Admin" : "Login"}</span>
          </button>
          )}
          <Link
            href="/account"
            title={account?.name}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#dedad0] bg-[#f4f2ec] px-3 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
          >
            <UserRound size={15} aria-hidden />
            <span className="truncate max-sm:sr-only">
              {account ? account.name.split(" ")[0] : lang === "bn" ? "লগইন / সাইন আপ" : "Login / Sign up"}
            </span>
          </Link>
        </div>
      </div>

      <p
        role="note"
        className="border-y border-[#e4e1d8] bg-[#f4f2ec] px-3 py-1 text-center text-xs font-medium text-[#364f42]"
      >
        <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5">
          <ShieldCheck className="size-3.5 shrink-0 text-[#183428]" aria-hidden />
          <span>{t("tagline")}</span>
        </span>
      </p>
    </header>
  );
}
