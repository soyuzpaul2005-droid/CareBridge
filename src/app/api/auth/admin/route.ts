import { cookies } from "next/headers";
import { connection, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminToken,
  isAdminAuthenticated,
  verifyAdminCredentials,
} from "@/lib/adminAuth";
import { CareBridgeError } from "@/lib/errors";
import { readBody, respond } from "@/lib/http";

export async function GET() {
  await connection();
  const authenticated = await isAdminAuthenticated();
  return Response.json({
    role: authenticated ? "admin" : "customer",
    authenticated,
  });
}

export async function POST(request: NextRequest) {
  await connection();
  return respond(async () => {
    const body = (await readBody(request)) as { username?: string; password?: string } | null;
    const username = String(body?.username ?? "");
    const password = String(body?.password ?? "");

    if (!verifyAdminCredentials(username, password)) {
      throw new CareBridgeError("consent_required", "Invalid admin username or password.");
    }

    const token = createAdminToken();
    const store = await cookies();
    store.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 12 * 60 * 60,
    });

    return { role: "admin" as const, authenticated: true };
  });
}

export async function DELETE() {
  await connection();
  const store = await cookies();
  store.delete(ADMIN_COOKIE_NAME);
  return Response.json({ role: "customer" as const, authenticated: false });
}
