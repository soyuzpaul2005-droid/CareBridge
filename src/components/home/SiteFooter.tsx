"use client";

import { ArrowUp, Plus } from "lucide-react";
import { useI18n } from "../LanguageProvider";

export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-top">
          <a href="#overview" className="brand brand-light" aria-label={t("homeLink")}>
            <span className="brand-mark" aria-hidden="true">
              <Plus size={20} strokeWidth={2.5} />
            </span>
            <span className="brand-wordmark">
              <span className="brand-name">{t("appName")}</span>
              <span className="brand-sub">{t("brandSub")}</span>
            </span>
          </a>

          <div className="footer-tagline-wrap">
            <p className="footer-tagline">
              {t("footTagline1")}
              <br />
              <span className="serif">{t("footTagline2")}</span>
            </p>
            <a href="#overview" className="scroll-top-btn" aria-label={t("backToTop")}>
              <ArrowUp size={17} aria-hidden />
            </a>
          </div>
        </div>

        <nav className="footer-nav" aria-label="Footer">
          <a href="#patient-memory">{t("navPatientMemory")}</a>
          <a href="#doctor-briefing">{t("navDoctorBriefing")}</a>
          <a href="#visit-timeline">{t("navVisitTimeline")}</a>
          <a href="#add-visit">{t("navAddVisit")}</a>
        </nav>

        <div className="footer-bottom">
          <span>{t("footCopyright")}</span>
          <span className="footer-bottom-right">{t("footDemoNote")}</span>
        </div>

        <p className="footer-disclaimer">{t("footDisclaimer")}</p>
      </div>
    </footer>
  );
}
