export interface AppointmentPayload {
  name: string;
  email: string;
  phone?: string;
  specialty: string;
  consent: boolean;
}

export interface AppointmentResponse {
  id?: string;
  status?: string;
  message?: string;
}

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(
    message: string,
    status: number,
    fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export const apiClient = {
  baseUrl: API_BASE_URL,

  async createAppointment(
    payload: AppointmentPayload,
  ): Promise<AppointmentResponse> {
    const response = await fetch(`${API_BASE_URL}/api/appointments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      let fieldErrors: Record<string, string> | undefined;
      let message = 'Request failed';
      try {
        const body = (await response.json()) as {
          message?: string;
          detail?: string;
          fieldErrors?: Record<string, string>;
        };
        fieldErrors = body.fieldErrors;
        message = body.message || body.detail || message;
      } catch {
        // Ignore non-JSON error payloads
      }
      throw new ApiError(message, response.status, fieldErrors);
    }

    return (await response.json()) as AppointmentResponse;
  },

  async healthCheck(): Promise<{ status: string }> {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    if (!response.ok) {
      throw new ApiError('Health check failed', response.status);
    }
    return (await response.json()) as { status: string };
  },
};
