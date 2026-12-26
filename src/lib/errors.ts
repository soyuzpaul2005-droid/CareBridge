export type CareBridgeErrorCode =
  | "invalid_request"
  | "consent_required"
  | "not_found"
  | "sign_in_required"
  | "too_many_tries"
  | "conflict"
  | "memory_unavailable"
  | "extraction_failed";

const STATUS: Record<CareBridgeErrorCode, number> = {
  invalid_request: 400,
  consent_required: 403,
  not_found: 404,
  sign_in_required: 401,
  too_many_tries: 429,
  conflict: 409,
  memory_unavailable: 502,
  extraction_failed: 502,
};

export interface ErrorIssue {
  path: string;
  message: string;
}

/** An error the API turns into a JSON response with a matching HTTP status. */
export class CareBridgeError extends Error {
  readonly code: CareBridgeErrorCode;
  readonly status: number;
  readonly issues?: ErrorIssue[];

  constructor(code: CareBridgeErrorCode, message: string, issues?: ErrorIssue[]) {
    super(message);
    this.name = "CareBridgeError";
    this.code = code;
    this.status = STATUS[code];
    this.issues = issues;
  }
}

/** The JSON body of every error response. */
export interface ErrorBody {
  error: { code: CareBridgeErrorCode; message: string; issues?: ErrorIssue[] };
}
