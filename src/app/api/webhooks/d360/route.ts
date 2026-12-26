import { after } from "next/server";
import { answerText, refuse } from "@/lib/whatsapp/agent";
import { chatWith } from "@/lib/whatsapp/chat";
import { asMetaCall, d360KeyFor, sendD360Text } from "@/lib/whatsapp/d360";
import { logFailure, siteUrl } from "@/lib/whatsapp/http";
import { deliveryReports, incomingMessages, type IncomingMessage } from "@/lib/whatsapp/meta";
import { REPLY } from "@/lib/whatsapp/replies";
import { store } from "@/lib/whatsapp/store";

const answered = store("whatsapp_seen_messages");
const REPEAT_MS = 8 * 24 * 60 * 60 * 1000;

/**
 * POST /api/webhooks/d360?token=: messages through 360dialog's test number.
 * Nothing in the call is read until its token is checked. It is answered at
 * once, because 360dialog waits 5 seconds and then sends it again.
 */
export async function POST(request: Request) {
  const key = d360KeyFor(new URL(request.url).searchParams.get("token"));
  if (!key) return new Response("Forbidden", { status: 403 });

  let body: unknown;
  try {
    body = asMetaCall(await request.json());
  } catch {
    return new Response("Not JSON", { status: 400 });
  }

  // No phone number and no message text: these lines are only for finding faults.
  for (const { status, error } of deliveryReports(body)) console.info(`[d360] reply is ${status}, error ${error ?? "none"}`);
  const baseUrl = siteUrl(request);
  const messages = incomingMessages(body);
  after(async () => {
    for (const incoming of messages) await answer(key, incoming, baseUrl);
  });
  return new Response(null, { status: 200 });
}

async function answer(key: string, incoming: IncomingMessage, baseUrl: string): Promise<void> {
  let text: string | null;
  try {
    text = await replyTo(incoming, baseUrl);
  } catch (err) {
    logFailure("d360 webhook", err);
    text = REPLY.failed.en;
  }
  if (text) await sendD360Text(key, incoming.sender, text).catch((err) => logFailure("d360 reply", err));
}

/** Null for a message that was answered before. */
async function replyTo({ id, sender, content }: IncomingMessage, baseUrl: string): Promise<string | null> {
  const isNew = await answered.insert({ _id: `d360/${id}`, expiresAt: new Date(Date.now() + REPEAT_MS) });
  if (!isNew) return null;
  const chat = await chatWith(sender, baseUrl);
  console.info(`[d360] answering: ${content.kind}, phone ${chat.owner ? "linked" : "not linked"}`);
  if (content.kind === "text") return (await answerText(chat, content.text)).text;
  return chat.owner ? REPLY.noPhotosHere[chat.lang] : (await refuse(chat)).text;
}
