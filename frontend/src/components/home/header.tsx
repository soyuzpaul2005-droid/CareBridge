import { ArrowUpRight, Plus } from 'lucide-react';
import type { Locale, Translations } from '@/lib/i18n';

interface HeaderProps {
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onRunDemo: () => void;
  t: Translations;
}

export function Header({
  locale,
  onLocaleChange,
  onRunDemo,
  t,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a
          href="#overview"
          className="brand"
          aria-label="CareBridge Continuity of Care home"
        >
          <span className="brand-mark" aria-hidden="true">
            <Plus size={20} strokeWidth={2.5} />
          </span>
          <span className="brand-wordmark">
            <span className="brand-name">{t.brand.name}</span>
            <span className="brand-sub">{t.brand.subtitle}</span>
          </span>
        </a>

        <nav className="site-nav" aria-label="Primary">
          <a href="#overview">{t.nav.overview}</a>
          <a href="#patient-memory">{t.nav.patientMemory}</a>
          <a href="#doctor-briefing">{t.nav.doctorBriefing}</a>
          <a href="#add-visit">{t.nav.addVisit}</a>
        </nav>

        <div className="header-controls">
          <div
            className="lang-toggle"
            role="group"
            aria-label="Language switch"
          >
            <button
              type="button"
              aria-pressed={locale === 'en'}
              onClick={() => onLocaleChange('en')}
            >
              {t.nav.langEn}
            </button>
            <button
              type="button"
              aria-pressed={locale === 'bn'}
              onClick={() => onLocaleChange('bn')}
            >
              {t.nav.langBn}
            </button>
          </div>

          <span className="demo-badge">{t.nav.demoBadge}</span>

          <button
            type="button"
            onClick={onRunDemo}
            className="button button-lime header-cta"
          >
            {t.nav.runDemoCta}
            <ArrowUpRight size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
