import "server-only";

// WhatsApp through Twilio, for testing without a Meta business portfolio.
// Answers go through Twilio's API. The webhook's own response (TwiML) is only
// the fallback: Twilio's trial numbers accept it but never deliver it.
// https://www.twilio.com/docs/whatsapp/sandbox

import { EXTRACTION_IMAGE_TYPES, EXTRACTION_MAX_BYTES } from "@/lib/extraction/schema";
import type { ExtractionImageType } from "@/lib/extraction/extract";
import type { WhatsAppSender } from "./vault";

const API = "https://api.twilio.com";
/** Twilio refuses longer WhatsApp messages. */
const MAX_LENGTH = 1600;

const setting = (value: string | undefined) => value?.trim() || undefined;

export const twilioSettings = () => ({
  accountSid: setting(process.env.TWILIO_ACCOUNT_SID),
  authToken: setting(process.env.TWILIO_AUTH_TOKEN),
  /** The number patients write to: digits only, with the country code. */
  number: setting(process.env.TWILIO_WHATSAPP_NUMBER?.replace(/\D/g, "")),
});

/** On Twilio's test number, a phone has to send this once before anything else. Empty once a real number is used. */
export const twilioJoinText = () => process.env.TWILIO_JOIN_TEXT?.trim() ?? "join twilio-trial";

export interface TwilioMessage {
  id: string;
  sender: WhatsAppSender;
  content: { kind: "text"; text: string } | { kind: "photo"; mediaUrl: string } | { kind: "other" };
}

/**
 * Null when the call is not a WhatsApp message. Call this only after checking the
 * signature: it is made with our own Auth Token, so it proves the account.
 */
export function twilioMessage(params: URLSearchParams): TwilioMessage | null {
  const id = params.get("MessageSid");
  const phone = params.get("From")?.match(/^whatsapp:\+(\d{5,20})$/)?.[1];
  if (!id || !phone) return null;
  const text = params.get("Body")?.trim();
  const mediaUrl = params.get("MediaUrl0");
  return {
    id,
    sender: { phone },
    content: mediaUrl
      ? params.get("MediaContentType0")?.startsWith("image/")
        ? { kind: "photo", mediaUrl }
        : { kind: "other" }
      : text
        ? { kind: "text", text: text.slice(0, 1000) }
        : { kind: "other" },
  };
}

/** Splits a long answer at line breaks, so a secure link is never cut in half. */
export function inParts(text: string): string[] {
  const parts: string[] = [];
  let part = "";
  for (const line of text.split("\n")) {
    const longer = part ? `${part}\n${line}` : line;
    if (longer.length > MAX_LENGTH && part) {
      parts.push(part);
      part = line.slice(0, MAX_LENGTH);
    } else {
      part = longer.slice(0, MAX_LENGTH);
    }
  }
  return [...parts, part].filter((p) => p.trim());
}

const XML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** The webhook's response: Twilio sends each part to the patient. Without text, nothing is sent. */
export function twiml(text = ""): Response {
  const messages = inParts(text).map((p) => `<Message>${p.replace(/[&<>]/g, (c) => XML[c])}</Message>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${messages.join("")}</Response>`, {
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function authorization(): string {
  const { accountSid, authToken } = twilioSettings();
  if (!accountSid || !authToken) throw new Error("TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN is not set");
  return `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
}

/** Returns the ids of the messages, for checking whether they were delivered. */
export async function sendTwilioText(to: WhatsAppSender, text: string): Promise<string[]> {
  const { accountSid, number } = twilioSettings();
  if (!number) throw new Error("TWILIO_WHATSAPP_NUMBER is not set");
  const ids: string[] = [];
  for (const part of inParts(text)) {
    const res = await fetch(`${API}/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: authorization() },
      body: new URLSearchParams({ From: `whatsapp:+${number}`, To: `whatsapp:+${to.phone}`, Body: part }),
      signal: AbortSignal.timeout(8_000), // Twilio itself waits 15 seconds for the webhook.
    });
    const { code, sid } = ((await res.json().catch(() => null)) ?? {}) as { code?: number; sid?: string };
    if (!res.ok) throw new Error(`Twilio answered HTTP ${res.status}, error ${code ?? "unknown"}`);
    if (sid) ids.push(sid);
  }
  return ids;
}

/** Twilio can accept a message and fail to deliver it later. This logs which, without the number or the text. */
export async function logDelivery(ids: string[]): Promise<void> {
  await new Promise((done) => setTimeout(done, 5_000));
  for (const id of ids) {
    const res = await fetch(`${API}/2010-04-01/Accounts/${twilioSettings().accountSid}/Messages/${id}.json`, {
      headers: { Authorization: authorization() },
      signal: AbortSignal.timeout(8_000),
    });
    const sent = ((await res.json().catch(() => null)) ?? {}) as { status?: string; error_code?: number | null };
    console.info(`[twilio] reply is ${sent.status ?? `unknown (HTTP ${res.status})`}, error ${sent.error_code ?? "none"}`);
  }
}

/** Null when it is not a photo we can read, or too large. */
export async function downloadTwilioPhoto(mediaUrl: string): Promise<{ data: Buffer; mediaType: ExtractionImageType } | null> {
  // The account's credentials go with this request, so it may only go to Twilio.
  if (!URL.canParse(mediaUrl) || new URL(mediaUrl).origin !== API) return null;
  const res = await fetch(mediaUrl, { headers: { Authorization: authorization() }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Photo download answered HTTP ${res.status}`);
  const mediaType = EXTRACTION_IMAGE_TYPES.find((t) => res.headers.get("content-type")?.startsWith(t));
  if (!mediaType || Number(res.headers.get("content-length") ?? 0) > EXTRACTION_MAX_BYTES) return null;
  const data = Buffer.from(await res.arrayBuffer());
  return data.length > EXTRACTION_MAX_BYTES ? null : { data, mediaType };
}
