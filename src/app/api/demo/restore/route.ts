import { restoreDemoPatient } from "@/lib/geniffy";
import { readBody, respond } from "@/lib/http";

/**
 * POST { patientId }: put one demo patient (TEST DATA) back to their scripted
 * history, for instance after "Delete my history". Their consent is cleared.
 */
export async function POST(request: Request) {
  return respond(async () => restoreDemoPatient(await readBody(request)));
}
