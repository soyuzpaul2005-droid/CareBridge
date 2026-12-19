import type { NextRequest } from "next/server";
import { getConsentStatus, grantConsent, revokeConsent } from "@/lib/geniffy";
import { hospitalFromQuery, patientIdFrom, readBody, respond } from "@/lib/http";
import type { AccessContext } from "@/lib/schemas";

type Ctx = RouteContext<"/api/patients/[patientId]/consent">;

/** GET ?hospitalId=: has this hospital got consent right now? */
export async function GET(request: NextRequest, ctx: Ctx) {
  return respond(async () => getConsentStatus(await patientIdFrom(ctx.params), hospitalFromQuery(request)));
}

/** POST { hospitalId }: the patient agrees to share with this hospital. */
export async function POST(request: NextRequest, ctx: Ctx) {
  return respond(async () =>
    grantConsent(await patientIdFrom(ctx.params), (await readBody(request)) as AccessContext),
  );
}

/** DELETE ?hospitalId=: withdraw this hospital's consent. */
export async function DELETE(request: NextRequest, ctx: Ctx) {
  return respond(async () =>
    revokeConsent(await patientIdFrom(ctx.params), { hospitalId: hospitalFromQuery(request) }),
  );
}
