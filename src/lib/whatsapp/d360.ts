import "server-only";

// WhatsApp through 360dialog's free test number, for testing without a Meta
// business portfolio. Unlike Twilio's trial, it delivers our own text. Each
// phone gets its own key by sending START to the number, and a key only answers
// that phone. Its calls look like Meta's, so meta.ts reads them.
// https://docs.360dialog.com/docs/get-started/sandbox

import { createHmac } from "node:crypto";
import { logFailure } from "./http";
import { isSameSecret } from "./security";
import { connectOnce, isPublic, textMessage } from "./testNumber";
import type { WhatsAppSender } from "./vault";

const API = "https://waba-sandbox.360dialog.io/v1";

/** 360dialog's test number, the same for everyone. */
const D360_NUMBER = "551146733492";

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

/** Tells 360dialog where to send messages, once for each phone's key. */
const connect = connectOnce("360dialog", "/api/webhooks/d360", async (to) => {
  if (!(await isPublic(to))) return D360_NUMBER; // The public address makes the connection.
  const results = await Promise.allSettled(
    keys().map((key) => post(key, "configs/webhook", { url: `${to}?token=${tokenFor(key)}` })),
  );
  const refused = results.flatMap((r) => (r.status === "rejected" ? [r.reason] : []));
  if (refused.length === results.length) throw refused[0];
  for (const reason of refused) logFailure("360dialog setup", reason);
  return D360_NUMBER;
});

/** The number patients write to. Null without a key that works. */
export const connectD360 = async (baseUrl: string) => (keys().length ? connect(baseUrl) : null);

/** Older test numbers send Meta's inner part without its wrapping. */
export function asMetaCall(body: unknown): unknown {
  const isBare = typeof body === "object" && body !== null && !("entry" in body);
  return isBare ? { entry: [{ changes: [{ field: "messages", value: body }] }] } : body;
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

export async function sendD360Text(key: string, to: WhatsAppSender, text: string): Promise<void> {
  await post(key, "messages", textMessage(to, text));
}
