import "server-only";

import { z } from "zod";
import { requireVaultAccess } from "@/lib/accounts";
import { CareBridgeError, type ErrorBody } from "@/lib/errors";

/** Says what failed without the message, which can hold a phone number, a name or report text. */
export function logFailure(where: string, err: unknown): void {
  const { name, code } = (err ?? {}) as { name?: string; code?: string | number };
  const ours = err instanceof Error && /^(?:Meta answered|Twilio answered|360dialog answered|Kapso answered|WHATSAPP_|TWILIO_|Photo download)/.test(err.message);
  console.error(`[whatsapp] ${where} failed:`, ours ? err.message : [name ?? "Error", code].filter(Boolean).join(" "));
}

/** Runs a route's work and answers in JSON. Never cached: these answers are about one patient. */
export async function answerJson(where: string, work: () => Promise<unknown>): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await work(), { headers });
  } catch (err) {
    if (err instanceof CareBridgeError && err.code !== "memory_unavailable") {
      return Response.json({ error: { code: err.code, message: err.message } } satisfies ErrorBody, { status: err.status, headers });
    }
    logFailure(where, err);
    const body: ErrorBody = { error: { code: "memory_unavailable", message: "The WhatsApp vault cannot be reached right now. Please try again." } };
    return Response.json(body, { status: 503, headers });
  }
}

const ownerSchema = z.object({
  vaultId: z.string().regex(/^[a-zA-Z0-9_-]{3,80}$/),
  patientId: z.string().min(1).max(100),
});

/**
 * Checks what a caller sent against a schema that always includes whose vault
 * it is about, and that the caller may use that vault.
 */
export async function ownerFrom<T extends z.ZodRawShape>(shape: T, data: unknown) {
  const parsed = ownerSchema.extend(shape).safeParse(data);
  if (!parsed.success) throw new CareBridgeError("invalid_request", "The request is missing something or is not valid.");
  await requireVaultAccess((parsed.data as { vaultId: string }).vaultId);
  return parsed.data;
}

export const queryOf = (request: Request) => Object.fromEntries(new URL(request.url).searchParams);

export async function bodyOf(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new CareBridgeError("invalid_request", "The request body must be JSON.");
  }
}

/** Where links to the secure page point. APP_BASE_URL is for tunnels, which hide the public address. */
export function siteUrl(request: Request): string {
  return (process.env.APP_BASE_URL?.trim() || new URL(request.url).origin).replace(/\/+$/, "");
}
