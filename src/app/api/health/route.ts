import { connection } from "next/server";
import { memoryBackendKind } from "@/lib/geniffy";
import { respond } from "@/lib/http";

/** GET: is the API up, and which memory backend is it using? Holds no patient data. */
export async function GET() {
  await connection();
  return respond(async () => ({ status: "ok" as const, backend: memoryBackendKind() }));
}
