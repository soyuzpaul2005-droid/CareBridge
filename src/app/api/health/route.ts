import { connection } from "next/server";
import { memoryBackendKind, patientRegistryStorageKind } from "@/lib/geniffy";
import { getMongoDb, hasMongoConfigured } from "@/lib/mongo";
import { respond } from "@/lib/http";

/**
 * GET /api/health: uptime monitor endpoint (e.g. UptimeRobot).
 * Checks that the API is up and, when MONGODB_URI is set, pings MongoDB Atlas
 * to confirm the database is reachable. Holds no patient data or secrets.
 */
export async function GET() {
  await connection();
  const backend = memoryBackendKind();
  const storage = patientRegistryStorageKind();

  if (!hasMongoConfigured()) {
    return respond(async () => ({
      status: "ok" as const,
      backend,
      storage,
      mongo: "not_configured" as const,
    }));
  }

  try {
    const db = await getMongoDb();
    if (db) {
      await db.command({ ping: 1 });
    }
    return Response.json({
      status: "ok" as const,
      backend,
      storage,
      mongo: "ok" as const,
    });
  } catch {
    return Response.json(
      {
        status: "error" as const,
        backend,
        storage,
        mongo: "unreachable" as const,
      },
      { status: 503 },
    );
  }
}
