import { connection } from "next/server";
import { isAdminAuthenticated } from "@/lib/adminAuth";
import { listAdminSpreadsheetRows } from "@/lib/geniffy";
import { respond } from "@/lib/http";

/** GET /api/admin/records: admin-only spreadsheet rows of all patients, photos & prescriptions. */
export async function GET() {
  await connection();
  if (!(await isAdminAuthenticated())) {
    return Response.json(
      { error: { code: "consent_required", message: "Admin login required to view the database sheet." } },
      { status: 401 },
    );
  }
  return respond(async () => ({ rows: await listAdminSpreadsheetRows() }));
}
