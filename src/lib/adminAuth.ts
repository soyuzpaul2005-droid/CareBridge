import "server-only";

import crypto from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE_NAME = "carebridge_admin_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// There is no built-in password: without ADMIN_PASSWORD, admin login is off.
function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD?.trim() || null;
}

function sign(payload: string, password: string): string {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim() || password;
  return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.ADMIN_USERNAME?.trim() || "admin";
  const expectedPass = adminPassword();
  return expectedPass !== null && username.trim() === expectedUser && password === expectedPass;
}

export function createAdminToken(): string {
  const password = adminPassword();
  if (!password) throw new Error("ADMIN_PASSWORD is not set.");
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = `admin:${exp}`;
  const sig = sign(payload, password);
  return `${payload}:${sig}`;
}

export function verifyAdminToken(token: string | undefined): boolean {
  const password = adminPassword();
  if (!token || !password) return false;
  const parts = token.split(":");
  if (parts.length !== 3 || parts[0] !== "admin") return false;
  const exp = Number.parseInt(parts[1], 10);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const payload = `${parts[0]}:${parts[1]}`;
  const expectedSig = sign(payload, password);
  const a = Buffer.from(parts[2], "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminToken(token);
}
