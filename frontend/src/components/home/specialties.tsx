import { useState } from 'react';
import {
  Baby,
  Bone,
  Brain,
  Flower2,
  HeartPulse,
  Minus,
  Plus,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import { specialties } from '@/data/hospital';

const specialtyIcons: Record<string, LucideIcon> = {
  'general-medicine': Stethoscope,
  'heart-care': HeartPulse,
  'bone-joint-care': Bone,
  'womens-health': Flower2,
  'childrens-health': Baby,
  neurology: Brain,
};

export function Specialties() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <section id="specialties" className="section specialties">
      <div className="section-top">
        <div>
          <div className="eyebrow">01 / OUR SPECIALTIES</div>
          <h2>
            Expertise for every
            <br />
            <span className="serif">part of you.</span>
          </h2>
        </div>

        <p className="section-aside">
          From everyday check-ups to specialist care, take the next step with
          confidence.
        </p>
      </div>

      <div className="specialties-grid">
        {specialties.map((specialty) => {
          const Icon = specialtyIcons[specialty.id] ?? Stethoscope;
          const isOpen = expandedId === specialty.id;

          return (
            <button
              key={specialty.id}
              type="button"
              className="specialty-card"
              aria-expanded={isOpen}
              onClick={() =>
                setExpandedId((current) =>
                  current === specialty.id ? null : specialty.id,
                )
              }
            >
              <div className="specialty-card-head">
                <span className="specialty-icon" aria-hidden="true">
                  <Icon size={24} strokeWidth={1.6} />
                </span>
                <span className="specialty-toggle" aria-hidden="true">
                  {isOpen ? <Minus size={18} /> : <Plus size={18} />}
                </span>
              </div>

              <h3>{specialty.name}</h3>
              <p>{specialty.summary}</p>
              {isOpen && (
                <p className="specialty-details">{specialty.details}</p>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
