import type { NextRequest } from "next/server";
import { checkClashes, parseOrThrow } from "@/lib/geniffy";
import { patientIdFrom, readBody, respond } from "@/lib/http";
import { clashCheckRequestSchema } from "@/lib/schemas";

/** POST { hospitalId, medicines: string[] }: allergy clashes, before anything is saved. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/patients/[patientId]/clash-check">) {
  return respond(async () => {
    const patientId = await patientIdFrom(ctx.params);
    const { medicines, ...access } = parseOrThrow(clashCheckRequestSchema, await readBody(request));
    return { clashAlerts: await checkClashes(patientId, medicines, access) };
  });
}
