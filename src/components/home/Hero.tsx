"use client";

import Image from "next/image";
import { ArrowDown, ArrowRight, ArrowUpRight, Plus, ShieldCheck } from "lucide-react";
import type { TranslationKey } from "@/lib/i18n";
import { useI18n } from "../LanguageProvider";

const SHORTCUTS: { href: string; index: string; title: TranslationKey; sub: TranslationKey }[] = [
  { href: "#patient-memory", index: "01", title: "shortcut1Title", sub: "shortcut1Sub" },
  { href: "#doctor-briefing", index: "02", title: "shortcut2Title", sub: "shortcut2Sub" },
  { href: "#add-visit", index: "03", title: "shortcut3Title", sub: "shortcut3Sub" },
];

export function Hero() {
  const { t } = useI18n();
  return (
    <section id="overview" className="hero" aria-labelledby="hero-heading">
      <div className="hero-intro">
        <div>
          <div className="eyebrow">
            <span className="status-dot" aria-hidden="true" />
            <span>{t("heroEyebrow")}</span>
          </div>
          <h1 id="hero-heading">
            {t("heroTitle1")}
            <br />
            {t("heroTitle2Prefix")} <span className="serif">{t("heroTitle2Serif")}</span>
          </h1>
        </div>

        <div className="hero-copy">
          <p>{t("heroSubtext")}</p>
          <a href="#doctor-briefing" className="button button-green">
            {t("heroCta")}
            <ArrowUpRight size={17} aria-hidden />
          </a>
        </div>
      </div>

      <div className="hero-media">
        <Image src="/hero-care.jpg" alt={t("heroImageAlt")} width={1344} height={756} priority sizes="(max-width: 1200px) 100vw, 1144px" />

        <a href="#doctor-briefing" className="hero-floating-card">
          <span className="hero-floating-icon" aria-hidden="true">
            <ShieldCheck size={20} strokeWidth={1.75} />
          </span>
          <span className="hero-floating-text">{t("heroOverlayCard")}</span>
          <ArrowUpRight size={18} className="hero-floating-arrow" aria-hidden />
        </a>

        <div className="hero-badge">
          <Plus size={14} strokeWidth={2.25} aria-hidden />
          <span>{t("heroOverlayBadge")}</span>
        </div>
      </div>

      <div className="care-shortcuts">
        {SHORTCUTS.map((item, idx) => (
          <a key={item.href} href={item.href} className="shortcut-item">
            <span className="shortcut-index">{item.index}</span>
            <div className="shortcut-body">
              <strong>{t(item.title)}</strong>
              <span>{t(item.sub)}</span>
            </div>
            {idx === 2 ? (
              <ArrowRight size={17} className="shortcut-arrow" aria-hidden />
            ) : (
              <ArrowUpRight size={17} className="shortcut-arrow" aria-hidden />
            )}
          </a>
        ))}
      </div>

      <a className="scroll-label" href="#patient-memory">
        <span>{t("heroScrollLabel")}</span>
        <ArrowDown size={14} aria-hidden />
      </a>
    </section>
  );
}
