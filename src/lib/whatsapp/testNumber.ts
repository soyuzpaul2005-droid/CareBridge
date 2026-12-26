import "server-only";

// What the free test numbers of Kapso and 360dialog have in common: the website
// tells them itself where to send messages, they take Meta's kind of text
// message, and only text is answered.

import { answerText, refuse } from "./agent";
import { chatWith } from "./chat";
import { logFailure } from "./http";
import type { IncomingMessage } from "./meta";
import { REPLY } from "./replies";
import { store } from "./store";
import type { WhatsAppSender } from "./vault";

// ---------------------------------------------------------------------------
// Connecting
// ---------------------------------------------------------------------------

const RETRY_MS = 30_000;

/**
 * Runs `connect` with the webhook's address once per server start, and again
 * after a failure. Null while it fails, so the website does not show a number
 * that cannot answer.
 * @param connect Gives the number patients write to.
 */
export function connectOnce(name: string, path: string, connect: (to: string) => Promise<string>) {
  let connection: { to: string; at: number; number: Promise<string | null> } | null = null;
  return async (baseUrl: string): Promise<string | null> => {
    const to = baseUrl + path;
    const last = connection;
    if (last?.to === to && ((await last.number) || Date.now() - last.at < RETRY_MS)) return last.number;
    connection = { to, at: Date.now(), number: connect(to).catch((err) => (logFailure(`${name} setup`, err), null)) };
    return connection.number;
  };
}

/**
 * Vercel also gives a site addresses that ask for a login, which nobody else can
 * call. Only our own refusal (403) shows that this one is public.
 */
export async function isPublic(webhook: string): Promise<boolean> {
  const probe = await fetch(webhook, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000) });
  return probe.status === 403;
}

// ---------------------------------------------------------------------------
// Answering
// ---------------------------------------------------------------------------

export const textMessage = (to: WhatsAppSender, text: string) => ({
  messaging_product: "whatsapp",
  recipient_type: "individual",
  ...(to.phone ? { to: to.phone } : { recipient: to.userId }),
  type: "text",
  // No preview: a preview would fetch the secure link and show it in the chat.
  text: { preview_url: false, body: text.slice(0, 4096) },
});

/** No phone number and no message text: these lines are only for finding faults. */
export function logReports(name: string, reports: { status: string; error?: number }[]): void {
  for (const { status, error } of reports) console.info(`[${name}] reply is ${status}, error ${error ?? "none"}`);
}

const answered = store("whatsapp_seen_messages");
const REPEAT_MS = 8 * 24 * 60 * 60 * 1000;

/** Answers every message that was not answered before, one after the other. */
export async function answerAll(
  name: string,
  messages: IncomingMessage[],
  baseUrl: string,
  send: (to: WhatsAppSender, text: string) => Promise<void>,
): Promise<void> {
  for (const incoming of messages) {
    let text: string | null;
    try {
      text = await replyTo(name, incoming, baseUrl);
    } catch (err) {
      logFailure(`${name} webhook`, err);
      text = REPLY.failed.en;
    }
    if (text) await send(incoming.sender, text).catch((err) => logFailure(`${name} reply`, err));
  }
}

/** Null for a message that was answered before. */
async function replyTo(name: string, { id, sender, content }: IncomingMessage, baseUrl: string): Promise<string | null> {
  const isNew = await answered.insert({ _id: `${name}/${id}`, expiresAt: new Date(Date.now() + REPEAT_MS) });
  if (!isNew) return null;
  // Every provider gives the same person another user id, so the id only counts when the phone number is hidden.
  const chat = await chatWith(sender.phone ? { phone: sender.phone } : sender, baseUrl);
  console.info(`[${name}] answering: ${content.kind}, phone ${chat.owner ? "linked" : "not linked"}`);
  if (content.kind === "text") return (await answerText(chat, content.text)).text;
  return chat.owner ? REPLY.noPhotosHere[chat.lang] : (await refuse(chat)).text;
}
