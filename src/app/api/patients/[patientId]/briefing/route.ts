import type { NextRequest } from "next/server";
import { briefing, parseOrThrow } from "@/lib/geniffy";
import { patientIdFrom, readBody, respond } from "@/lib/http";
import { briefingRequestSchema } from "@/lib/schemas";

/**
 * POST { hospitalId, visitReason, proposedMedicines?, proposedTests? }: the
 * 30-second briefing. POST because the visit reason and proposals are input,
 * and the answer must never be cached.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/patients/[patientId]/briefing">) {
  return respond(async () => {
    const patientId = await patientIdFrom(ctx.params);
    const body = parseOrThrow(briefingRequestSchema, await readBody(request));
    return briefing(patientId, body.visitReason, body, {
      proposedMedicines: body.proposedMedicines,
      proposedTests: body.proposedTests,
    });
  });
}
