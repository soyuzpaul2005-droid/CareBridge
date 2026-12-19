import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { ApiError, type AppointmentPayload } from '@/lib/api-client';

interface UseFormSubmissionOptions<TResult> {
  submit: (
    values: Record<string, string>,
    data: AppointmentPayload,
  ) => Promise<TResult>;
}

export function useFormSubmission<TResult>({
  submit,
}: UseFormSubmissionOptions<TResult>) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isError, setIsError] = useState(false);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, boolean>>({});
  const [honeypot, setHoneypot] = useState('');

  const reset = () => {
    setIsSubmitting(false);
    setIsSuccess(false);
    setIsError(false);
    setErrorStatus(null);
    setFieldErrors({});
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (honeypot.trim() !== '') {
      setIsSuccess(true);
      return;
    }

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get('name') ?? '').trim();
    const email = String(formData.get('email') ?? '').trim();
    const phone = String(formData.get('phone') ?? '').trim();
    const specialty = String(formData.get('specialty') ?? '').trim();
    const consent = formData.get('consent') === 'true';

    const errors: Record<string, boolean> = {};
    if (!name) errors.name = true;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = true;
    if (!specialty) errors.specialty = true;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    setIsError(false);
    setErrorStatus(null);

    const payload: AppointmentPayload = {
      name,
      email,
      ...(phone ? { phone } : {}),
      specialty,
      consent,
    };

    try {
      await submit({ name, email, phone, specialty }, payload);
      setIsSuccess(true);
    } catch (error) {
      setIsError(true);
      if (error instanceof ApiError) {
        setErrorStatus(error.status);
        if (error.fieldErrors) {
          const nextFieldErrors: Record<string, boolean> = {};
          for (const key of Object.keys(error.fieldErrors)) {
            nextFieldErrors[key] = true;
          }
          setFieldErrors(nextFieldErrors);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const honeypotProps: InputHTMLAttributes<HTMLInputElement> = {
    type: 'text',
    name: 'website',
    tabIndex: -1,
    autoComplete: 'off',
    'aria-hidden': true,
    value: honeypot,
    onChange: (event) => setHoneypot(event.target.value),
    style: {
      position: 'absolute',
      left: '-9999px',
      width: '1px',
      height: '1px',
      opacity: 0,
      pointerEvents: 'none',
    },
  };

  return {
    onSubmit,
    reset,
    isSubmitting,
    isSuccess,
    isError,
    errorStatus,
    fieldErrors,
    honeypotProps,
  };
}
