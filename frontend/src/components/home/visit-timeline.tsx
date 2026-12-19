import { useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import type { VisitRecord } from '@/data/carebridge';
import type { Translations } from '@/lib/i18n';

type TimelineFilter = 'all' | 'allergies' | 'labs' | 'corrections';

interface VisitTimelineProps {
  visits: VisitRecord[];
  onCorrectVisit: (
    visitId: string,
    memoryId: string,
    updatedDiagnosis: string,
    correctionNote: string,
  ) => Promise<void>;
  t: Translations;
}

export function VisitTimeline({
  visits,
  onCorrectVisit,
  t,
}: VisitTimelineProps) {
  const [query, setQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<TimelineFilter>('all');
  const [editingVisitId, setEditingVisitId] = useState<string | null>(null);
  const [diagnosisDraft, setDiagnosisDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');

  const filteredVisits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visits.filter((visit) => {
      if (activeFilter === 'allergies' && visit.allergies.length === 0) {
        return false;
      }
      if (activeFilter === 'labs' && visit.labTests.length === 0) {
        return false;
      }
      if (
        activeFilter === 'corrections' &&
        visit.status !== 'Superseded' &&
        visit.status !== 'Corrected' &&
        !visit.correctionNote
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        visit.hospital,
        visit.hospitalBadge,
        visit.date,
        visit.diagnosis,
        ...visit.medicines,
        ...visit.allergies,
        ...visit.labTests,
        visit.correctionNote ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [visits, query, activeFilter]);

  const startEditing = (visit: VisitRecord) => {
    setEditingVisitId(visit.id);
    setDiagnosisDraft(visit.diagnosis);
    setNoteDraft(visit.correctionNote ?? '');
  };

  const resetFilters = () => {
    setQuery('');
    setActiveFilter('all');
  };

  return (
    <section id="visit-timeline" className="section doctors">
      <div className="section-top">
        <div>
          <div className="eyebrow">{t.timeline.eyebrow}</div>
          <h2>
            {t.timeline.titleLine1}
            <br />
            <span className="serif">{t.timeline.titleLine2Serif}</span>
          </h2>
        </div>

        <div className="doctor-search">
          <label htmlFor="visit-search">{t.timeline.searchLabel}</label>
          <div className="doctor-search-input">
            <Search size={18} />
            <input
              id="visit-search"
              placeholder={t.timeline.searchPlaceholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="filter-row">
        {(
          [
            ['all', t.timeline.filters.all],
            ['allergies', t.timeline.filters.allergies],
            ['labs', t.timeline.filters.labs],
            ['corrections', t.timeline.filters.corrections],
          ] as [TimelineFilter, string][]
        ).map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={activeFilter === key}
            onClick={() => setActiveFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="doctor-list">
        {filteredVisits.map((visit) => {
          const isEditing = editingVisitId === visit.id;
          const summaryBits = [
            ...visit.medicines,
            ...visit.allergies,
            ...visit.labTests,
          ];

          return (
            <article className="visit-row-wrap" key={visit.id}>
              <div className="doctor-row visit-row">
                <div className="visit-date-col">
                  <span className="visit-date">{visit.date}</span>
                  <span className="hospital-pill">{visit.hospitalBadge}</span>
                </div>

                <div className="doctor-meta">
                  <h3>{visit.diagnosis}</h3>
                  {summaryBits.length > 0 && (
                    <p>{summaryBits.join(' · ')}</p>
                  )}
                  {visit.correctionNote && (
                    <p className="visit-correction-note">
                      {visit.correctionNote}
                    </p>
                  )}
                </div>

                <span
                  className={`specialty-tag status-tag-${visit.status
                    .toLowerCase()
                    .replace(/\s+/g, '-')}`}
                >
                  {t.timeline.statusLabels[visit.status]}
                </span>

                <button
                  type="button"
                  className="text-link"
                  onClick={() => startEditing(visit)}
                >
                  {t.timeline.editCorrectBtn} <ArrowUpRight size={16} />
                </button>
              </div>

              {isEditing && (
                <div className="visit-inline-editor">
                  <input
                    type="text"
                    value={diagnosisDraft}
                    onChange={(e) => setDiagnosisDraft(e.target.value)}
                    aria-label={t.addVisit.fields.diagnosis}
                  />
                  <input
                    type="text"
                    value={noteDraft}
                    placeholder={t.timeline.correctionLabel}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    aria-label={t.timeline.correctionLabel}
                  />
                  <div className="visit-inline-actions">
                    <button
                      type="button"
                      className="button button-green"
                      onClick={() => {
                        void onCorrectVisit(
                          visit.id,
                          visit.memoryId,
                          diagnosisDraft,
                          noteDraft,
                        );
                        setEditingVisitId(null);
                      }}
                    >
                      {t.timeline.saveCorrectionBtn}
                    </button>
                    <button
                      type="button"
                      className="mini-action-btn"
                      onClick={() => setEditingVisitId(null)}
                    >
                      {t.timeline.cancelEditBtn}
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}

        {!filteredVisits.length && (
          <div className="empty-state">
            <p>{t.timeline.emptyState}</p>
            <button
              type="button"
              className="text-link"
              onClick={resetFilters}
            >
              {t.timeline.clearFilters}
            </button>
          </div>
        )}
      </div>

      <p className="sample-note">{t.timeline.sampleNote}</p>
    </section>
  );
}
