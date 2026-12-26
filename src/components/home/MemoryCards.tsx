"use client";

import type { ReactNode } from "react";
import { MedicineButton } from "@/components/medicine/MedicineDrawer";
import { FlaskConical, Globe, History, LockKeyhole, Pill, ShieldAlert, Trash2 } from "lucide-react";
import { getHospital } from "@/data/hospitals";
import { formatNumber, LANGUAGES, localize } from "@/lib/i18n";
import type { Passport } from "@/lib/types";
import { useI18n } from "../LanguageProvider";

interface MemoryCardsProps {
  /** The record, once the patient has given consent here; null while locked. */
  passport: Passport | null;
  loading: boolean;
  consentActive: boolean;
  busy: boolean;
  /** Bring the consent card into view; only the patient can enable sharing. */
  onEnableSharing: () => void;
  onPauseSharing: () => void;
  onRequestDelete: () => void;
}

function Card({
  icon,
  title,
  pill,
  children,
}: {
  icon: ReactNode;
  title: string;
  pill?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="specialty-card memory-card">
      <div className="specialty-card-head">
        <span className="specialty-icon" aria-hidden="true">
          {icon}
        </span>
        {pill}
      </div>
      <h3>{title}</h3>
      {children}
    </article>
  );
}

/** 01: six cards summarising what travels with the patient. */
export function MemoryCards({
  passport,
  loading,
  consentActive,
  busy,
  onEnableSharing,
  onPauseSharing,
  onRequestDelete,
}: MemoryCardsProps) {
  const { lang, setLang, t } = useI18n();
  const n = (value: number) => formatNumber(value, lang);
  const hospitalShort = (id: Parameters<typeof getHospital>[0]) => localize(getHospital(id).shortName, lang);

  const locked = (
    <p className="flex items-start gap-1.5">
      <LockKeyhole className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {loading ? t("memLoading") : t("memLocked")}
    </p>
  );

  const recentLabs = passport?.recentLabTests.filter((l) => l.duplicateRisk) ?? [];

  return (
    <div className="specialties-grid" aria-busy={loading}>
      {/* 1. Critical allergies */}
      <Card
        icon={<ShieldAlert size={22} strokeWidth={1.7} />}
        title={t("memAllergiesTitle")}
        pill={
          passport && (
            <span className={`memory-pill-count ${passport.criticalAllergies.length ? "memory-pill-danger" : "memory-pill-ok"}`}>
              {t("memActiveCount", { n: n(passport.criticalAllergies.length) })}
            </span>
          )
        }
      >
        {!passport ? (
          locked
        ) : passport.criticalAllergies.length === 0 ? (
          <p>{t("memAllergiesEmpty")}</p>
        ) : (
          <ul className="memory-mini-list">
            {passport.criticalAllergies.map((a) => (
              <li key={a.id}>
                <strong>{a.substance}</strong>
                {a.reaction ? ` — ${a.reaction}` : ""} · {t(a.severity)}{" "}
                <span className="memory-meta-inline">({hospitalShort(a.hospitalId)})</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 2. Active medicines */}
      <Card
        icon={<Pill size={22} strokeWidth={1.7} />}
        title={t("memMedicinesTitle")}
        pill={passport && <span className="memory-pill-count">{n(passport.activeMedicines.length)}</span>}
      >
        {!passport ? (
          locked
        ) : passport.activeMedicines.length === 0 ? (
          <p>{t("memMedicinesEmpty")}</p>
        ) : (
          <>
            <ul className="memory-mini-list">
              {passport.activeMedicines.map((m) => (
                <li key={m.id}>
                  <strong>
                    <MedicineButton medicine={{ genericName: m.name, dose: m.dose }}>{m.name}</MedicineButton>
                  </strong>{" "}
                  · {[m.dose, m.frequency].filter(Boolean).join(" ")}
                </li>
              ))}
            </ul>
            <p className="memory-card-footnote">{t("memMedicinesNote")}</p>
          </>
        )}
      </Card>

      {/* 3. Recent lab tests */}
      <Card
        icon={<FlaskConical size={22} strokeWidth={1.7} />}
        title={t("memLabsTitle")}
        pill={
          passport && (
            <span className="memory-pill-count memory-pill-amber">{t("memLabsRecentTag", { n: n(recentLabs.length) })}</span>
          )
        }
      >
        {!passport ? (
          locked
        ) : passport.recentLabTests.length === 0 ? (
          <p>{t("memLabsEmpty")}</p>
        ) : (
          <ul className="memory-mini-list">
            {passport.recentLabTests.slice(0, 4).map((l) => (
              <li key={l.id}>
                <strong>{l.name}</strong>
                {l.result ? ` (${[l.result, l.unit].filter(Boolean).join(" ")})` : ""}{" "}
                <span className={l.duplicateRisk ? "lab-recent-dot" : "memory-meta-inline"}>
                  · {t("daysAgo", { n: n(l.daysAgo) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 4. Past visits and hospitals */}
      <Card
        icon={<History size={22} strokeWidth={1.7} />}
        title={t("memVisitsTitle")}
        pill={passport && <span className="memory-pill-count">{n(passport.snapshot.visitCount)}</span>}
      >
        {!passport ? (
          locked
        ) : (
          <>
            <p>{t("memVisitsSummary")}</p>
            <div className="hospital-chip-row">
              {passport.snapshot.hospitalsSeen.map((id) => (
                <span className="mini-tag" key={id}>
                  {hospitalShort(id)}
                </span>
              ))}
            </div>
          </>
        )}
      </Card>

      {/* 5. Consent and privacy: works while locked too */}
      <Card
        icon={<LockKeyhole size={22} strokeWidth={1.7} />}
        title={t("memConsentTitle")}
        pill={
          <span className={`memory-pill-count ${consentActive ? "memory-pill-ok" : "memory-pill-danger"}`}>
            {consentActive ? t("memOn") : t("memOff")}
          </span>
        }
      >
        <p>{consentActive ? t("memConsentGranted") : t("memConsentPaused")}</p>
        <div className="memory-card-actions">
          <button
            type="button"
            className="mini-action-btn"
            disabled={busy}
            onClick={consentActive ? onPauseSharing : onEnableSharing}
          >
            {consentActive ? t("memConsentPause") : t("memConsentEnable")}
          </button>
          <button
            type="button"
            className="mini-action-btn mini-action-danger"
            aria-haspopup="dialog"
            disabled={busy || !consentActive}
            title={consentActive ? undefined : t("memLocked")}
            onClick={onRequestDelete}
          >
            <Trash2 size={13} aria-hidden />
            {t("deleteMyHistory")}
          </button>
        </div>
      </Card>

      {/* 6. Language */}
      <Card
        icon={<Globe size={22} strokeWidth={1.7} />}
        title={t("memLanguageTitle")}
        pill={<span className="memory-pill-count">{LANGUAGES.find((l) => l.code === lang)?.short}</span>}
      >
        <p>{t("memLanguageSummary")}</p>
        <div className="memory-card-actions" role="group" aria-label={t("memLanguageTitle")}>
          {LANGUAGES.map(({ code, label }) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={lang === code}
              className={`mini-action-btn ${lang === code ? "mini-action-active" : ""}`}
              onClick={() => setLang(code)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="memory-card-footnote">{t("memLanguageHint")}</p>
      </Card>
    </div>
  );
}
