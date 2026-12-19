import { resetDemoData } from "@/lib/geniffy";
import { respond } from "@/lib/http";

/** POST: erase the demo patients and load their TEST DATA history again. */
export async function POST() {
  return respond(resetDemoData);
}
