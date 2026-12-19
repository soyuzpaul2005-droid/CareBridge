import { connection } from "next/server";
import { listPatients, memoryBackendKind } from "@/lib/geniffy";
import { respond } from "@/lib/http";

/** GET /api/patients: the directory (names only) and which memory backend is live. */
export async function GET() {
  await connection(); // Read the environment at request time, not at build time.
  return respond(async () => ({ patients: listPatients(), backend: memoryBackendKind() }));
}
