import { ArrowUpRight, Plus } from 'lucide-react';

export function Header() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a href="#top" className="brand" aria-label="Everwell Hospital home">
          <span className="brand-mark" aria-hidden="true">
            <Plus size={20} strokeWidth={2.5} />
          </span>
          <span className="brand-wordmark">
            <span className="brand-name">everwell</span>
            <span className="brand-sub">HOSPITAL</span>
          </span>
        </a>

        <nav className="site-nav" aria-label="Primary">
          <a href="#our-hospital">Our hospital</a>
          <a href="#specialties">Specialties</a>
          <a href="#doctors">Find a doctor</a>
          <a href="#patient-information">Patient information</a>
        </nav>

        <a href="#appointment" className="button button-lime header-cta">
          Request an appointment
          <ArrowUpRight size={16} />
        </a>
      </div>
    </header>
  );
}
