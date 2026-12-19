import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  HeartHandshake,
  Plus,
} from 'lucide-react';
import { heroImage } from '@/data/hospital';

export function Hero() {
  return (
    <section id="top" className="hero" aria-labelledby="hero-heading">
      <div className="hero-intro">
        <div>
          <div className="eyebrow">
            <span className="status-dot" aria-hidden="true" />
            <span>HERE FOR YOU. HERE FOR LIFE.</span>
          </div>
          <h1 id="hero-heading">
            Your health.
            <br />
            Our <span className="serif">whole heart.</span>
          </h1>
        </div>

        <div className="hero-copy">
          <p>
            Care that sees the person, not just the patient. Discover a more
            thoughtful approach to your health, at every stage of life.
          </p>
          <a href="#specialties" className="button button-green">
            Let’s find your care
            <ArrowUpRight size={17} />
          </a>
        </div>
      </div>

      <div className="hero-media">
        <img
          src={heroImage}
          alt="Physician speaking warmly with a patient in a bright consultation room"
        />

        <a href="#appointment" className="hero-floating-card">
          <span className="hero-floating-icon" aria-hidden="true">
            <HeartHandshake size={20} strokeWidth={1.75} />
          </span>
          <span className="hero-floating-text">
            Good care starts
            <br />
            with being heard.
          </span>
          <ArrowUpRight size={18} className="hero-floating-arrow" />
        </a>

        <div className="hero-badge">
          <Plus size={14} strokeWidth={2.25} />
          <span>A human approach to healthcare</span>
        </div>
      </div>

      <div className="care-shortcuts">
        <a href="#doctors" className="shortcut-item">
          <span className="shortcut-index">01</span>
          <div className="shortcut-body">
            <strong>Find your doctor</strong>
            <span>A good connection makes a difference.</span>
          </div>
          <ArrowUpRight size={17} className="shortcut-arrow" />
        </a>

        <a href="#specialties" className="shortcut-item">
          <span className="shortcut-index">02</span>
          <div className="shortcut-body">
            <strong>Explore our specialties</strong>
            <span>The right expertise, all in one place.</span>
          </div>
          <ArrowUpRight size={17} className="shortcut-arrow" />
        </a>

        <a href="#patient-information" className="shortcut-item">
          <span className="shortcut-index">03</span>
          <div className="shortcut-body">
            <strong>Plan your visit</strong>
            <span>A little guidance. More peace of mind.</span>
          </div>
          <ArrowRight size={17} className="shortcut-arrow" />
        </a>
      </div>

      <a className="scroll-label" href="#specialties">
        <span>CARE, BUILT AROUND YOU</span>
        <ArrowDown size={14} />
      </a>
    </section>
  );
}
