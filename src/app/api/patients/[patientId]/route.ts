import { connection, type NextRequest } from "next/server";
import { CareBridgeError } from "@/lib/errors";
import { parseOrThrow, patientRegistryStorageKind } from "@/lib/geniffy";
import { patientIdFrom, readBody, respond } from "@/lib/http";
import { findPatientProfile, updatePatientRecord } from "@/lib/patientsStore";
import { updatePatientSchema } from "@/lib/schemas";

type Ctx = RouteContext<"/api/patients/[patientId]">;

/** GET /api/patients/[patientId]: fetch basic patient profile and optional photo. */
export async function GET(_request: NextRequest, ctx: Ctx) {
  await connection();
  return respond(async () => {
    const id = await patientIdFrom(ctx.params);
    const patient = await findPatientProfile(id);
    if (!patient) throw new CareBridgeError("not_found", `No patient ${id} in the directory.`);
    return { patient, storage: patientRegistryStorageKind() };
  });
}

/** PATCH /api/patients/[patientId]: update patient photo or optional profile fields. */
export async function PATCH(request: NextRequest, ctx: Ctx) {
  await connection();
  return respond(async () => {
    const id = await patientIdFrom(ctx.params);
    const patch = parseOrThrow(updatePatientSchema, await readBody(request));
    const patient = await updatePatientRecord(id, patch);
    return { patient, storage: patientRegistryStorageKind() };
  });
}
