import { useEffect, useState } from 'react';
import { ArrowUpRight, CheckCircle2, LockKeyhole } from 'lucide-react';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { apiClient } from '@/lib/api-client';
import { specialties } from '@/data/hospital';

interface AppointmentProps {
  selectedSpecialty?: string;
}

export function Appointment({ selectedSpecialty = '' }: AppointmentProps) {
  const [specialtyValue, setSpecialtyValue] = useState(selectedSpecialty);

  useEffect(() => {
    if (selectedSpecialty) {
      setSpecialtyValue(selectedSpecialty);
    }
  }, [selectedSpecialty]);

  const form = useFormSubmission({
    submit: (_values, data) => apiClient.createAppointment(data),
  });

  return (
    <section id="appointment" className="appointment-section">
      <div className="appointment-copy">
        <div className="eyebrow">04 / YOUR NEXT STEP</div>
        <h2>
          Let’s take care
          <br />
          of <span className="serif">you.</span>
        </h2>
        <p>
          Not sure where to start? Tell us how to reach you and which care
          you’re looking for.
        </p>

        <div className="privacy-note">
          <LockKeyhole size={18} />
          <span>
            Your contact details are stored privately.
            <br />
            Please don’t include medical information.
          </span>
        </div>

        <p className="request-note">
          This example site saves your request but does not arrange real
          clinical care. An appointment is only confirmed after the hospital
          contacts you.
        </p>
      </div>

      <div className="appointment-form-wrap">
        {form.isSuccess ? (
          <div className="form-success" role="status">
            <CheckCircle2 size={42} />
            <h3>Your request has been saved.</h3>
            <p>
              Your details were submitted privately. This is not a confirmed
              appointment. This demonstration site does not provide clinical
              follow-up.
            </p>
            <button
              type="button"
              className="button button-green"
              onClick={form.reset}
            >
              Send another request <ArrowUpRight size={17} />
            </button>
          </div>
        ) : (
          <form onSubmit={form.onSubmit}>
            <input {...form.honeypotProps} />

            <div className="form-grid">
              <label>
                <span>Full name</span>
                <input
                  name="name"
                  autoComplete="name"
                  placeholder="Your full name"
                  required
                  maxLength={100}
                />
                {form.fieldErrors.name && (
                  <span className="field-error">Please enter your name.</span>
                )}
              </label>

              <label>
                <span>Email address</span>
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
                {form.fieldErrors.email && (
                  <span className="field-error">
                    Please enter a valid email address.
                  </span>
                )}
              </label>

              <label>
                <span>
                  Phone number <span className="optional">(optional)</span>
                </span>
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Your contact number"
                  maxLength={40}
                />
              </label>

              <label>
                <span>Care you’re looking for</span>
                <select
                  name="specialty"
                  required
                  value={specialtyValue}
                  onChange={(event) => setSpecialtyValue(event.target.value)}
                >
                  <option value="" disabled>
                    Select a specialty
                  </option>
                  {specialties.map((specialty) => (
                    <option key={specialty.id} value={specialty.name}>
                      {specialty.name}
                    </option>
                  ))}
                  <option value="Not sure yet">Not sure yet</option>
                </select>
                {form.fieldErrors.specialty && (
                  <span className="field-error">
                    Please select a specialty.
                  </span>
                )}
              </label>
            </div>

            <label className="checkbox-label">
              <input type="checkbox" name="consent" value="true" required />
              <span>
                I agree to my contact details being stored and used to respond
                to this request.
              </span>
            </label>

            <button
              type="submit"
              className="button button-green submit-button"
              disabled={form.isSubmitting}
            >
              {form.isSubmitting
                ? 'Saving your request…'
                : 'Request an appointment'}
              <ArrowUpRight size={18} />
            </button>

            <p className="form-footnote">
              For routine enquiries only. For an emergency, call your local
              emergency number.
            </p>

            {form.isError && (
              <p className="field-error" role="alert">
                {form.errorStatus === 429
                  ? 'Too many requests. Please wait a moment and try again.'
                  : 'We couldn’t save your request. Check your details and backend connection, then try again.'}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
