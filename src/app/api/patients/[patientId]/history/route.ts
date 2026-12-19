import type { NextRequest } from "next/server";
import { deletePatientHistory } from "@/lib/geniffy";
import { hospitalFromQuery, patientIdFrom, respond } from "@/lib/http";

/** DELETE ?hospitalId=: permanently erase the patient's memory space. */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/patients/[patientId]/history">) {
  return respond(async () =>
    deletePatientHistory(await patientIdFrom(ctx.params), { hospitalId: hospitalFromQuery(request) }),
  );
}
