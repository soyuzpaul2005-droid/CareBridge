import "server-only";

// Meta's WhatsApp Cloud API: reading webhook calls, sending replies and
// downloading photos. https://developers.facebook.com/docs/whatsapp/cloud-api

import { z } from "zod";
import { EXTRACTION_IMAGE_TYPES, EXTRACTION_MAX_BYTES } from "@/lib/extraction/schema";
import type { ExtractionImageType } from "@/lib/extraction/extract";
import type { WhatsAppSender } from "./vault";

const GRAPH = "https://graph.facebook.com/v27.0";

const setting = (value: string | undefined) => value?.trim() || undefined;

export const metaSettings = () => ({
  appSecret: setting(process.env.META_APP_SECRET),
  verifyToken: setting(process.env.WHATSAPP_VERIFY_TOKEN),
  accessToken: setting(process.env.WHATSAPP_ACCESS_TOKEN),
  phoneNumberId: setting(process.env.WHATSAPP_PHONE_NUMBER_ID),
  /** The number patients write to, as wa.me wants it: digits only, with the country code. */
  number: setting(process.env.WHATSAPP_NUMBER?.replace(/\D/g, "")),
});

// ---------------------------------------------------------------------------
// Webhook calls
// ---------------------------------------------------------------------------

export interface IncomingMessage {
  id: string;
  sender: WhatsAppSender;
  content: { kind: "text"; text: string } | { kind: "photo"; mediaId: string } | { kind: "other" };
}

const webhookBody = z.object({
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          field: z.string(),
          value: z.object({
            metadata: z.object({ phone_number_id: z.string() }).optional(),
            // Checked one by one below, so one unknown kind does not lose the others.
            messages: z.array(z.unknown()).optional(),
            statuses: z.array(z.unknown()).optional(),
          }),
        }),
      ),
    }),
  ),
});

const message = z.object({
  id: z.string().min(1).max(500),
  /** The phone number. Missing when the person hides it behind a username. */
  from: z.string().regex(/^\d{5,20}$/).optional(),
  from_user_id: z.string().min(1).max(200).optional(),
  type: z.string(),
  text: z.object({ body: z.string() }).optional(),
  image: z.object({ id: z.string().regex(/^[\w-]+$/) }).optional(),
});

/**
 * The messages in a webhook call. Delivery receipts and other events are left out.
 * @param phoneNumberId Leaves out messages to any other number on the same Meta app.
 */
export function incomingMessages(body: unknown, phoneNumberId?: string): IncomingMessage[] {
  const parsed = webhookBody.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.entry
    .flatMap((e) => e.changes)
    .filter((c) => c.field === "messages" && (!phoneNumberId || c.value.metadata?.phone_number_id === phoneNumberId))
    .flatMap((c) => c.value.messages ?? [])
    .flatMap((raw): IncomingMessage[] => {
      const m = message.safeParse(raw);
      // "system" messages report a changed number. The new number has to be linked again, so there is nothing to do.
      if (!m.success || m.data.type === "system" || m.data.type === "reaction") return [];
      const { id, from, from_user_id, text, image } = m.data;
      if (!from && !from_user_id) return [];
      return [
        {
          id,
          sender: { phone: from, userId: from_user_id },
          content: text
            ? { kind: "text", text: text.body.slice(0, 1000) }
            : image
              ? { kind: "photo", mediaId: image.id }
              : { kind: "other" },
        },
      ];
    });
}

const deliveryReport = z.object({
  status: z.string().regex(/^[a-z_]{1,20}$/),
  errors: z.array(z.object({ code: z.number() })).optional(),
});

/** What became of our own messages: "delivered", or "failed" with Meta's error number. */
export function deliveryReports(body: unknown): { status: string; error?: number }[] {
  const parsed = webhookBody.safeParse(body);
  if (!parsed.success) return [];
  return parsed.data.entry
    .flatMap((e) => e.changes)
    .flatMap((c) => c.value.statuses ?? [])
    .flatMap((raw) => {
      const s = deliveryReport.safeParse(raw);
      return s.success ? [{ status: s.data.status, error: s.data.errors?.[0]?.code }] : [];
    });
}

// ---------------------------------------------------------------------------
// Calls to Meta
// ---------------------------------------------------------------------------

/** Errors name the HTTP status and Meta's error number only: its messages can repeat the phone number. */
async function graph(path: string, init?: { body: unknown }): Promise<unknown> {
  const { accessToken } = metaSettings();
  if (!accessToken) throw new Error("WHATSAPP_ACCESS_TOKEN is not set");
  const res = await fetch(`${GRAPH}/${path}`, {
    method: init ? "POST" : "GET",
    headers: { Authorization: `Bearer ${accessToken}`, ...(init && { "Content-Type": "application/json" }) },
    body: init && JSON.stringify(init.body),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => null)) as { error?: { code?: number } } | null;
  if (!res.ok) throw new Error(`Meta answered HTTP ${res.status}, error ${body?.error?.code ?? "unknown"}`);
  return body;
}

export async function sendText(to: WhatsAppSender, text: string): Promise<void> {
  const { phoneNumberId } = metaSettings();
  if (!phoneNumberId) throw new Error("WHATSAPP_PHONE_NUMBER_ID is not set");
  await graph(`${phoneNumberId}/messages`, {
    body: {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      ...(to.phone ? { to: `+${to.phone}` } : { recipient: to.userId }),
      type: "text",
      // No preview: a preview would fetch the secure link and show it in the chat.
      text: { preview_url: false, body: text.slice(0, 4096) },
    },
  });
}

/** Null when it is not a photo we can read, or too large. */
export async function downloadPhoto(mediaId: string): Promise<{ data: Buffer; mediaType: ExtractionImageType } | null> {
  const { accessToken, phoneNumberId } = metaSettings();
  const query = phoneNumberId ? `?phone_number_id=${encodeURIComponent(phoneNumberId)}` : "";
  const media = z
    .object({ url: z.url(), mime_type: z.string(), file_size: z.coerce.number().optional() })
    .parse(await graph(`${encodeURIComponent(mediaId)}${query}`));
  const mediaType = EXTRACTION_IMAGE_TYPES.find((t) => media.mime_type.startsWith(t));
  if (!mediaType || (media.file_size ?? 0) > EXTRACTION_MAX_BYTES) return null;

  const res = await fetch(media.url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Photo download answered HTTP ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  return data.length > EXTRACTION_MAX_BYTES ? null : { data, mediaType };
}
