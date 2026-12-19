import { useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { patientQuestions } from '@/data/hospital';

export function PatientInformation() {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section id="patient-information" className="section patient-information">
      <div className="patient-info-left">
        <div className="eyebrow">05 / BEFORE YOUR VISIT</div>
        <h2>
          A little clarity.
          <br />
          <span className="serif">A lot of reassurance.</span>
        </h2>
        <p className="patient-info-sub">Answers to help you feel prepared.</p>
        <a href="#appointment" className="text-link">
          Still have a question? Get in touch <ArrowUpRight size={17} />
        </a>
      </div>

      <div className="faq-list">
        {patientQuestions.map((item) => {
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
