import type { NextRequest } from "next/server";
import { saveVisit } from "@/lib/geniffy";
import { patientIdFrom, readBody, respond } from "@/lib/http";
import type { AccessContext, VisitInput } from "@/lib/schemas";

/**
 * POST a visit: { hospitalId, visit: { hospitalId?, date?, doctor, diagnoses[],
 * medicines[], allergies[], labTests[], summary?, ... } }. The top-level
 * hospitalId is the hospital asking, whose consent is checked; visit.hospitalId
 * is where the visit happened and defaults to it. 201 with the saved visit and
 * any allergy clashes. Validated inside saveVisit.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/patients/[patientId]/visits">) {
  return respond(async () => {
    const body = (await readBody(request)) as (AccessContext & { visit?: VisitInput }) | null;
    return saveVisit(await patientIdFrom(ctx.params), body?.visit as VisitInput, body as AccessContext);
  }, 201);
}
