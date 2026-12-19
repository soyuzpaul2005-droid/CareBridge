import type { NextRequest } from "next/server";
import { amendVisit, parseOrThrow } from "@/lib/geniffy";
import { patientIdFrom, readBody, respond } from "@/lib/http";
import { amendVisitRequestSchema } from "@/lib/schemas";

type Ctx = RouteContext<"/api/patients/[patientId]/visits/[visitId]/amendments">;

/**
 * POST { hospitalId, doctor?, amendment: { note, diagnoses?, date? } }:
 * correct a past visit. The original stays on record.
 */
export async function POST(request: NextRequest, ctx: Ctx) {
  return respond(async () => {
    const patientId = await patientIdFrom(ctx.params);
    const { visitId } = await ctx.params;
    const body = parseOrThrow(amendVisitRequestSchema, await readBody(request));
    return amendVisit(patientId, visitId, body.amendment, body);
  }, 201);
}
