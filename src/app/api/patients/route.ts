import { connection, type NextRequest } from "next/server";
import { listPatients, memoryBackendKind, parseOrThrow, patientRegistryStorageKind } from "@/lib/geniffy";
import { requireAccount } from "@/lib/accounts";
import { readBody, respond } from "@/lib/http";
import { createPatientRecord } from "@/lib/patientsStore";
import { createPatientSchema } from "@/lib/schemas";

/** GET /api/patients: the patients this visitor may see (basic profile + optional photo) and storage backends. */
export async function GET() {
  await connection(); // Read the environment and database at request time, not build time.
  return respond(async () => ({
    patients: await listPatients(),
    backend: memoryBackendKind(),
    storage: patientRegistryStorageKind(),
  }));
}

/** POST /api/patients: register a patient in the signed-in account (only name is required; photo optional). */
export async function POST(request: NextRequest) {
  await connection();
  return respond(async () => {
    const { id: ownerId } = await requireAccount();
    const input = parseOrThrow(createPatientSchema, await readBody(request));
    const patient = await createPatientRecord({ ...input, ownerId });
    return { patient, storage: patientRegistryStorageKind() };
  }, 201);
}
