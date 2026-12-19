import "server-only";

import { CareBridgeError, type ErrorBody } from "./errors";
import { parseOrThrow } from "./geniffy";
import { hospitalIdSchema, patientIdSchema } from "./schemas";
import type { HospitalId } from "./types";

/** Run a route's work and turn the result, or any error, into JSON. */
export async function respond<T>(work: () => Promise<T>, status = 200): Promise<Response> {
  try {
    return Response.json(await work(), { status });
  } catch (err) {
    if (err instanceof CareBridgeError) {
      const body: ErrorBody = { error: { code: err.code, message: err.message, issues: err.issues } };
      return Response.json(body, { status: err.status });
    }
    console.error("[carebridge] unexpected error:", err);
    const body: ErrorBody = { error: { code: "memory_unavailable", message: "Something went wrong on the server." } };
    return Response.json(body, { status: 500 });
  }
}

export async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new CareBridgeError("invalid_request", "The request body must be JSON.");
  }
}

export async function patientIdFrom(params: Promise<{ patientId: string }>): Promise<string> {
  return parseOrThrow(patientIdSchema, (await params).patientId);
}

/** The asking hospital, from ?hospitalId= (for GET and DELETE, which carry no body). */
export function hospitalFromQuery(request: Request): HospitalId {
  return parseOrThrow(hospitalIdSchema, new URL(request.url).searchParams.get("hospitalId"));
}
