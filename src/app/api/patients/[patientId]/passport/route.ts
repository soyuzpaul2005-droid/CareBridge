import type { NextRequest } from "next/server";
import { passport } from "@/lib/geniffy";
import { hospitalFromQuery, patientIdFrom, respond } from "@/lib/http";

/**
 * GET ?hospitalId=: the record at a glance (allergies, current medicines,
 * recent tests, visits and corrections) for the memory cards and the visit
 * timeline. Needs the patient's consent for that hospital.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/patients/[patientId]/passport">) {
  return respond(async () => passport(await patientIdFrom(ctx.params), { hospitalId: hospitalFromQuery(request) }));
}
