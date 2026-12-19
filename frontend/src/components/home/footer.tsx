import { ArrowUp, Plus } from 'lucide-react';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-top">
          <a href="#top" className="brand brand-light">
            <span className="brand-mark" aria-hidden="true">
              <Plus size={20} strokeWidth={2.5} />
            </span>
            <span className="brand-wordmark">
              <span className="brand-name">everwell</span>
              <span className="brand-sub">HOSPITAL</span>
            </span>
          </a>

          <div className="footer-tagline-wrap">
            <p className="footer-tagline">
              For your health.
              <br />
              <span className="serif">For your life.</span>
            </p>
            <a
              href="#top"
              className="scroll-top-btn"
              aria-label="Back to top"
            >
              <ArrowUp size={17} />
            </a>
          </div>
        </div>

        <nav className="footer-nav" aria-label="Footer">
          <a href="#specialties">Our specialties</a>
          <a href="#doctors">Find a doctor</a>
          <a href="#patient-information">Patient information</a>
          <a href="#appointment">Contact &amp; appointments</a>
        </nav>

        <div className="footer-bottom">
          <span>© 2026 Everwell Hospital</span>
          <span className="footer-bottom-right">
            Example hospital website. Replace sample details before launch.
          </span>
        </div>

        <p className="footer-disclaimer">
          Not a medical advice or emergency service. For urgent help, call your
          local emergency number. Hospital location and contact information have
          not yet been supplied.
        </p>
      </div>
    </footer>
  );
}
