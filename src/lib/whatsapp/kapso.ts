import "server-only";

// WhatsApp through Kapso's free test number, for testing without a Meta
// business portfolio. Unlike Twilio's trial, it delivers our own text, to every
// phone that is added in the Kapso project.
// https://docs.kapso.ai/docs/how-to/whatsapp/use-sandbox-for-testing

import { createHmac } from "node:crypto";
import { z } from "zod";
import type { IncomingMessage } from "./meta";
import { isSignedByMeta } from "./security";
import { connectOnce, isPublic, textMessage } from "./testNumber";
import type { WhatsAppSender } from "./vault";

const API = "https://api.kapso.ai";

/** Kapso's test number, the same for everyone, and Kapso's id for it. */
const KAPSO_NUMBER = "56920403095";
const KAPSO_NUMBER_ID = "597907523413541";

const apiKey = () => process.env.KAPSO_API_KEY?.trim() || undefined;

/** Errors name the HTTP status only: the answer can repeat the phone number. */
async function call(method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<unknown> {
  const res = await fetch(`${API}/${path}`, {
    method,
    headers: { "X-API-Key": apiKey() ?? "", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Kapso answered HTTP ${res.status} to ${method} ${path.split("?")[0]}`);
  return res.json();
}

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

/** What Kapso signs its calls with. Made from the key, so there is no second secret to set. */
const webhookSecret = (key: string) => createHmac("sha256", key).update("carevault-webhook").digest("hex");

/** Kapso signs like Meta, but without Meta's "sha256=" in front. */
export function isSignedByKapso(rawBody: Buffer, header: string | null): boolean {
  const key = apiKey();
  return isSignedByMeta(rawBody, `sha256=${header}`, key && webhookSecret(key));
}

const WEBHOOKS = `platform/v1/whatsapp/phone_numbers/${KAPSO_NUMBER_ID}/webhooks`;
const savedWebhooks = z.object({ data: z.array(z.object({ id: z.string(), url: z.string() })) });

/** Tells Kapso where to send messages. A webhook from an earlier start is updated, so each message arrives once. */
const connect = connectOnce("Kapso", "/api/webhooks/kapso", async (to) => {
  if (!(await isPublic(to))) return KAPSO_NUMBER; // The public address makes the connection.
  const { data } = savedWebhooks.parse(await call("GET", `${WEBHOOKS}?${new URLSearchParams({ url_contains: to })}`));
  const saved = data.find((webhook) => webhook.url === to);
  await call(saved ? "PATCH" : "POST", saved ? `${WEBHOOKS}/${saved.id}` : WEBHOOKS, {
    whatsapp_webhook: {
      url: to,
      secret_key: webhookSecret(apiKey() ?? ""),
      events: ["whatsapp.message.received", "whatsapp.message.delivered", "whatsapp.message.failed"],
      active: true,
    },
  });
  return KAPSO_NUMBER;
});

/** The number patients write to. Null without a key that works. */
export const connectKapso = async (baseUrl: string) => (apiKey() ? connect(baseUrl) : null);

const event = z.object({
  message: z.object({
    id: z.string().min(1).max(500),
    type: z.string(),
    from: z.string().nullish(),
    from_user_id: z.string().max(200).nullish(),
    text: z.object({ body: z.string() }).nullish(),
    kapso: z.object({
      direction: z.string(),
      status: z.string().nullish(),
      statuses: z.array(z.object({ errors: z.array(z.object({ code: z.number() })).nullish() })).nullish(),
    }),
  }),
  conversation: z.object({ phone_number: z.string().nullish(), business_scoped_user_id: z.string().max(200).nullish() }).nullish(),
});

/** The patients' messages in a webhook call, and what became of our own. */
export function readKapsoCall(body: unknown): { messages: IncomingMessage[]; reports: { status: string; error?: number }[] } {
  const batch = z.object({ batch: z.literal(true), data: z.array(z.unknown()) }).safeParse(body);
  const events = (batch.success ? batch.data.data : [body]).flatMap((raw) => event.safeParse(raw).data ?? []);
  const isReport = (e: (typeof events)[number]) => e.message.kapso.direction === "outbound";

  return {
    reports: events.filter(isReport).map(({ message: { kapso } }) => ({
      status: kapso.status?.match(/^[a-z_]{1,20}$/)?.[0] ?? "unknown",
      error: kapso.statuses?.at(-1)?.errors?.[0]?.code,
    })),
    messages: events.flatMap(({ message, conversation }): IncomingMessage[] => {
      const { id, type, from, from_user_id, text, kapso } = message;
      if (kapso.direction !== "inbound" || type === "system" || type === "reaction") return [];
      const phone = (from ?? conversation?.phone_number)?.replace(/\D/g, "") || undefined;
      const userId = from_user_id ?? conversation?.business_scoped_user_id ?? undefined;
      if (!phone && !userId) return [];
      return [{ id, sender: { phone, userId }, content: text ? { kind: "text", text: text.body.slice(0, 1000) } : { kind: "other" } }];
    }),
  };
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

export async function sendKapsoText(to: WhatsAppSender, text: string): Promise<void> {
  await call("POST", `meta/whatsapp/v24.0/${KAPSO_NUMBER_ID}/messages`, textMessage(to, text));
}
