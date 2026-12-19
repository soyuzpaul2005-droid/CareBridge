import { useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import type { Translations } from '@/lib/i18n';

interface PatientInformationProps {
  t: Translations;
}

export function PatientInformation({ t }: PatientInformationProps) {
  const [openId, setOpenId] = useState<string | null>('sskm-nrs');

  return (
    <section id="patient-information" className="section patient-information">
      <div className="patient-info-left">
        <div className="eyebrow">{t.faq.eyebrow}</div>
        <h2>
          {t.faq.titleLine1}
          <br />
          <span className="serif">{t.faq.titleLine2Serif}</span>
        </h2>
        <p className="patient-info-sub">{t.faq.subtitle}</p>
        <a href="#add-visit" className="text-link">
          {t.faq.cta} <ArrowUpRight size={17} />
        </a>
      </div>

      <div className="faq-list">
        {t.faq.items.map((item) => {
          const isOpen = openId === item.id;
          return (
            <div className="faq-item" key={item.id}>
              <button
                type="button"
                className="faq-trigger"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpenId((current) => (current === item.id ? null : item.id))
                }
              >
                <span>{item.question}</span>
                {isOpen ? <Minus size={18} /> : <Plus size={18} />}
              </button>
              {isOpen && <p className="faq-answer">{item.answer}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
