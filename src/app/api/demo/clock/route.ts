import { connection } from "next/server";
import { demoClock, moveDemoClockTo } from "@/lib/geniffy";
import { readBody, respond } from "@/lib/http";

/** GET /api/demo/clock: the clinical date the demo is running on. */
export async function GET() {
  await connection(); // The date is read at request time, never at build time.
  return respond(async () => demoClock());
}

/** POST /api/demo/clock { date }: move the clinical date forward (demo only). */
export async function POST(request: Request) {
  return respond(async () => moveDemoClockTo(await readBody(request)));
}
