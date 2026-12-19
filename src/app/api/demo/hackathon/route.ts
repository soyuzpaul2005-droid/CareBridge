import { loadHackathonDemo } from "@/lib/geniffy";
import { respond } from "@/lib/http";

/**
 * POST: the one-click judge walkthrough. Resets Ramesh Das (TEST DATA) to his
 * SSKM visit four weeks ago. The browser then opens his NRS visit today.
 */
export async function POST() {
  return respond(loadHackathonDemo);
}
