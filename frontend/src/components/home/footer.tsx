import { ArrowUp, Plus } from 'lucide-react';
import type { Translations } from '@/lib/i18n';

interface FooterProps {
  t: Translations;
}

export function Footer({ t }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-top">
          <a href="#overview" className="brand brand-light">
            <span className="brand-mark" aria-hidden="true">
              <Plus size={20} strokeWidth={2.5} />
            </span>
            <span className="brand-wordmark">
              <span className="brand-name">{t.brand.name}</span>
              <span className="brand-sub">{t.brand.subtitle}</span>
            </span>
          </a>

          <div className="footer-tagline-wrap">
            <p className="footer-tagline">
              {t.footer.taglineLine1}
              <br />
              <span className="serif">{t.footer.taglineLine2Serif}</span>
            </p>
            <a
              href="#overview"
              className="scroll-top-btn"
              aria-label="Back to top"
            >
              <ArrowUp size={17} />
            </a>
          </div>
        </div>

        <nav className="footer-nav" aria-label="Footer">
          <a href="#patient-memory">{t.footer.nav.patientMemory}</a>
          <a href="#doctor-briefing">{t.footer.nav.doctorBriefing}</a>
          <a href="#visit-timeline">{t.footer.nav.visitTimeline}</a>
          <a href="#add-visit">{t.footer.nav.addVisit}</a>
        </nav>

        <div className="footer-bottom">
          <span>{t.footer.copyright}</span>
          <span className="footer-bottom-right">{t.footer.demoNote}</span>
        </div>

        <p className="footer-disclaimer">{t.footer.disclaimer}</p>
      </div>
    </footer>
  );
}
