import { connection, type NextRequest } from "next/server";
import { listPatients, memoryBackendKind, parseOrThrow, patientRegistryStorageKind } from "@/lib/geniffy";
import { readBody, respond } from "@/lib/http";
import { createPatientRecord } from "@/lib/patientsStore";
import { createPatientSchema } from "@/lib/schemas";

/** GET /api/patients: the directory (basic profile + optional photo) and storage backends. */
export async function GET() {
  await connection(); // Read the environment and database at request time, not build time.
  return respond(async () => ({
    patients: await listPatients(),
    backend: memoryBackendKind(),
    storage: patientRegistryStorageKind(),
  }));
}

/** POST /api/patients: register a new real-life patient (only name is required; photo optional). */
export async function POST(request: NextRequest) {
  await connection();
  return respond(async () => {
    const input = parseOrThrow(createPatientSchema, await readBody(request));
    const patient = await createPatientRecord(input);
    return { patient, storage: patientRegistryStorageKind() };
  }, 201);
}
