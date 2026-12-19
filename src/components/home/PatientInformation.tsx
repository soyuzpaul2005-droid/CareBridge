"use client";

import { useState } from "react";
import { ArrowUpRight, Minus, Plus } from "lucide-react";
import type { TranslationKey } from "@/lib/i18n";
import { useI18n } from "../LanguageProvider";

const FAQ: { id: string; q: TranslationKey; a: TranslationKey }[] = [
  { id: "clash", q: "faq1Q", a: "faq1A" },
  { id: "duplicate", q: "faq2Q", a: "faq2A" },
  { id: "corrections", q: "faq3Q", a: "faq3A" },
  { id: "consent", q: "faq4Q", a: "faq4A" },
];

/** 05: how CareBridge works, as an accordion. */
export function PatientInformation() {
  const { t } = useI18n();
  const [openId, setOpenId] = useState<string | null>(FAQ[0].id);

  return (
    <section id="patient-information" className="section patient-information" aria-labelledby="faq-heading">
      <div className="patient-info-left">
        <div className="eyebrow">{t("faqEyebrow")}</div>
        <h2 id="faq-heading">
          {t("faqTitle1")}
          <br />
          <span className="serif">{t("faqTitle2")}</span>
        </h2>
        <p className="patient-info-sub">{t("faqSubtitle")}</p>
        <a href="#add-visit" className="text-link">
          {t("faqCta")} <ArrowUpRight size={17} aria-hidden />
        </a>
      </div>

      <div className="faq-list">
        {FAQ.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div className="faq-item" key={item.id}>
              <h3 className="m-0 text-base font-normal">
                <button
                  type="button"
                  id={`faq-${item.id}`}
                  className="faq-trigger"
                  aria-expanded={isOpen}
                  aria-controls={`faq-${item.id}-answer`}
                  onClick={() => setOpenId((current) => (current === item.id ? null : item.id))}
                >
                  <span>{t(item.q)}</span>
                  {isOpen ? <Minus size={18} aria-hidden /> : <Plus size={18} aria-hidden />}
                </button>
              </h3>
              {isOpen && (
                <p id={`faq-${item.id}-answer`} role="region" aria-labelledby={`faq-${item.id}`} className="faq-answer">
                  {t(item.a)}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
