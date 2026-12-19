import { ArrowUpRight, Check, Plus } from 'lucide-react';

export function OurHospital() {
  return (
    <section id="our-hospital" className="hospital-story">
      <div className="hospital-story-left">
        <div className="eyebrow">02 / THE EVERWELL APPROACH</div>
        <div className="story-cross" aria-hidden="true">
          <Plus size={112} strokeWidth={2.2} />
        </div>
      </div>

      <div className="hospital-story-right">
        <h2>
          More than medicine.
          <br />
          <span className="serif">A connection that cares.</span>
        </h2>

        <p className="story-body">
          Healthcare should feel personal. Our approach brings together
          thoughtful listening, clear conversations and coordinated care — so
          you feel informed, supported and involved in every decision.
        </p>

        <div className="story-divider" />

        <ul className="story-pillars">
          <li>
            <Check size={16} strokeWidth={2} />
            <span>Your questions, welcomed</span>
          </li>
          <li>
            <Check size={16} strokeWidth={2} />
            <span>Your choices, respected</span>
          </li>
          <li>
            <Check size={16} strokeWidth={2} />
            <span>Your care, connected</span>
          </li>
        </ul>

        <a href="#appointment" className="text-link story-link">
          Take the first step <ArrowUpRight size={17} />
        </a>
      </div>
    </section>
  );
}
