import { ArrowUpRight, Search } from 'lucide-react';
import { doctors } from '@/data/hospital';
import { useListFilter } from '@/hooks/use-list-filter';

interface DoctorsProps {
  onSelectSpecialty?: (specialty: string) => void;
}

export function Doctors({ onSelectSpecialty }: DoctorsProps) {
  const filter = useListFilter({
    items: doctors,
    searchText: (doctor) => `${doctor.name} ${doctor.specialty} ${doctor.role}`,
    categoryOf: (doctor) => doctor.specialty,
  });

  return (
    <section id="doctors" className="section doctors">
      <div className="section-top">
        <div>
          <div className="eyebrow">03 / FIND A DOCTOR</div>
          <h2>
            Good care.
            <br />
            <span className="serif">Great people.</span>
          </h2>
        </div>

        <div className="doctor-search">
          <label htmlFor="doctor-search">Find a name or specialty</label>
          <div className="doctor-search-input">
            <Search size={18} />
            <input
              id="doctor-search"
              placeholder="Search our directory"
              value={filter.query}
              onChange={(event) => filter.setQuery(event.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="filter-row">
        <button
          type="button"
          aria-pressed={!filter.category}
          onClick={() => filter.setCategory(null)}
        >
          All specialties
        </button>
        {filter.categories.map((category) => (
          <button
            type="button"
            key={category}
            aria-pressed={filter.category === category}
            onClick={() => filter.setCategory(category)}
          >
            {category}
          </button>
        ))}
      </div>

      <div className="doctor-list">
        {filter.results.map((doctor) => (
          <article className="doctor-row" key={doctor.id}>
            <span className="doctor-avatar">{doctor.initials}</span>
            <div className="doctor-meta">
              <h3>{doctor.name}</h3>
              <p>{doctor.role}</p>
            </div>
            <span className="specialty-tag">{doctor.specialty}</span>
            <a
              className="text-link"
              href="#appointment"
              aria-label={`Request ${doctor.specialty} care`}
              onClick={() => onSelectSpecialty?.(doctor.specialty)}
            >
              Request care <ArrowUpRight size={17} />
            </a>
          </article>
        ))}

        {!filter.results.length && (
          <div className="empty-state">
            <p>
              No doctors match your search. Try another name or specialty.
            </p>
            <button type="button" className="text-link" onClick={filter.reset}>
              Clear filters
            </button>
          </div>
        )}
      </div>

      <p className="sample-note">
        Illustrative directory. Clinician names and specialties are sample
        content, not verified hospital staff.
      </p>
    </section>
  );
}
