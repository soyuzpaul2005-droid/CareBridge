import type { NextRequest } from "next/server";
import { correct, parseOrThrow } from "@/lib/geniffy";
import { patientIdFrom, readBody, respond } from "@/lib/http";
import { correctRequestSchema } from "@/lib/schemas";

/**
 * POST { hospitalId, doctor?, correction }, where correction is
 * { type: "stopMedicine", medicineId, reason } or
 * { type: "changeDose", medicineId, dose, frequency?, reason }.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/patients/[patientId]/corrections">) {
  return respond(async () => {
    const patientId = await patientIdFrom(ctx.params);
    const { correction, ...access } = parseOrThrow(correctRequestSchema, await readBody(request));
    return correct(patientId, correction, access);
  }, 201);
}
