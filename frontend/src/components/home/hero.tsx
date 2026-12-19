import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { heroImage } from '@/data/carebridge';
import type { Translations } from '@/lib/i18n';

interface HeroProps {
  t: Translations;
}

export function Hero({ t }: HeroProps) {
  return (
    <section id="overview" className="hero" aria-labelledby="hero-heading">
      <div className="hero-intro">
        <div>
          <div className="eyebrow">
            <span className="status-dot" aria-hidden="true" />
            <span>{t.hero.eyebrow}</span>
          </div>
          <h1 id="hero-heading">
            {t.hero.titleLine1}
            <br />
            {t.hero.titleLine2Prefix}{' '}
            <span className="serif">{t.hero.titleLine2Serif}</span>
          </h1>
        </div>

        <div className="hero-copy">
          <p>{t.hero.subtext}</p>
          <a href="#doctor-briefing" className="button button-green">
            {t.hero.cta}
            <ArrowUpRight size={17} />
          </a>
        </div>
      </div>

      <div className="hero-media">
        <img
          src={heroImage}
          alt="Physician reviewing patient continuity of care history with a patient"
        />

        <a href="#doctor-briefing" className="hero-floating-card">
          <span className="hero-floating-icon" aria-hidden="true">
            <ShieldCheck size={20} strokeWidth={1.75} />
          </span>
          <span className="hero-floating-text">{t.hero.overlayCard}</span>
          <ArrowUpRight size={18} className="hero-floating-arrow" />
        </a>

        <div className="hero-badge">
          <Plus size={14} strokeWidth={2.25} />
          <span>{t.hero.overlayBadge}</span>
        </div>
      </div>

      <div className="care-shortcuts">
        {t.hero.shortcuts.map((item, idx) => (
          <a key={item.href} href={item.href} className="shortcut-item">
            <span className="shortcut-index">{item.index}</span>
            <div className="shortcut-body">
              <strong>{item.title}</strong>
              <span>{item.subtitle}</span>
            </div>
            {idx === 2 ? (
              <ArrowRight size={17} className="shortcut-arrow" />
            ) : (
              <ArrowUpRight size={17} className="shortcut-arrow" />
            )}
          </a>
        ))}
      </div>

      <a className="scroll-label" href="#patient-memory">
        <span>{t.hero.scrollLabel}</span>
        <ArrowDown size={14} />
      </a>
    </section>
  );
}
