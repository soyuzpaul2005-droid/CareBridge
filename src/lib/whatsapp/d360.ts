import "server-only";

// WhatsApp through 360dialog's free test number, for testing without a Meta
// business portfolio. Unlike Twilio's trial, it delivers our own text. Each
// phone gets its own key by sending START to the number, and a key only answers
// that phone. Its calls look like Meta's, so meta.ts reads them.
// https://docs.360dialog.com/docs/get-started/sandbox

import { createHmac } from "node:crypto";
import { logFailure } from "./http";
import { isSameSecret } from "./security";
import type { WhatsAppSender } from "./vault";

const API = "https://waba-sandbox.360dialog.io/v1";

/** 360dialog's test number, the same for everyone. */
export const D360_NUMBER = "551146733492";

/** D360_API_KEY can hold several keys, one for each test phone, separated by commas. */
const keys = () => (process.env.D360_API_KEY ?? "").split(/[\s,]+/).filter(Boolean);

/** Errors name the HTTP status only: the answer can repeat the phone number. */
async function post(key: string, path: string, body: unknown): Promise<void> {
  const res = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { "D360-API-KEY": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`360dialog answered HTTP ${res.status} to ${path}`);
}

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

/** 360dialog does not sign its calls. Instead, the address it calls holds a secret made from the key. */
const tokenFor = (key: string) => createHmac("sha256", key).update("carevault-webhook").digest("hex");

/** Whose key a webhook call belongs to. Undefined when the call does not hold the secret. */
export const d360KeyFor = (token: string | null) => keys().find((key) => isSameSecret(token, tokenFor(key)));

const RETRY_MS = 30_000;
let connection: { to: string; at: number; works: Promise<boolean> } | null = null;

/**
 * Tells 360dialog where to send messages, once per server start. False when no
 * key works, so the website does not show a number that cannot answer.
 */
export async function connectD360(baseUrl: string): Promise<boolean> {
  if (keys().length === 0) return false;
  const to = `${baseUrl}/api/webhooks/d360`;
  const last = connection;
  if (last?.to === to && ((await last.works) || Date.now() - last.at < RETRY_MS)) return last.works;
  connection = { to, at: Date.now(), works: connect(to).catch((err) => (logFailure("360dialog setup", err), false)) };
  return connection.works;
}

async function connect(to: string): Promise<boolean> {
  // Vercel also gives a site addresses that ask for a login, which 360dialog
  // cannot reach. Only our own refusal (403) shows that this one is public.
  const probe = await fetch(to, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000) });
  if (probe.status !== 403) return true; // The public address makes the connection.
  const results = await Promise.allSettled(
    keys().map((key) => post(key, "configs/webhook", { url: `${to}?token=${tokenFor(key)}` })),
  );
  for (const r of results) if (r.status === "rejected") logFailure("360dialog setup", r.reason);
  return results.some((r) => r.status === "fulfilled");
}

/** Older test numbers send Meta's inner part without its wrapping. */
export function asMetaCall(body: unknown): unknown {
  const isBare = typeof body === "object" && body !== null && !("entry" in body);
  return isBare ? { entry: [{ changes: [{ field: "messages", value: body }] }] } : body;
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

export async function sendD360Text(key: string, to: WhatsAppSender, text: string): Promise<void> {
  await post(key, "messages", {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    ...(to.phone ? { to: to.phone } : { recipient: to.userId }),
    type: "text",
    // No preview: a preview would fetch the secure link and show it in the chat.
    text: { preview_url: false, body: text.slice(0, 4096) },
  });
}
