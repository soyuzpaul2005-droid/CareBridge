import { after } from "next/server";
import { answerText, receivePhoto, refuse, type Chat } from "@/lib/whatsapp/agent";
import { logFailure, siteUrl } from "@/lib/whatsapp/http";
import { downloadPhoto, incomingMessages, metaSettings, sendText, type IncomingMessage } from "@/lib/whatsapp/meta";
import { REPLY } from "@/lib/whatsapp/replies";
import { isSameSecret, isSignedByMeta, maskSender } from "@/lib/whatsapp/security";
import { store } from "@/lib/whatsapp/store";
import { checkSender } from "@/lib/whatsapp/vault";

/** Reading a photo can take most of a minute. */
export const maxDuration = 60;

/** GET /api/webhooks/whatsapp: Meta's one-time check when the webhook is set up. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const verified =
    params.get("hub.mode") === "subscribe" && isSameSecret(params.get("hub.verify_token"), metaSettings().verifyToken);
  if (!verified) return new Response("Forbidden", { status: 403 });
  return new Response(params.get("hub.challenge") ?? "", { headers: { "Content-Type": "text/plain" } });
}

/** Meta repeats a delivery for up to 7 days until it gets a 200, so each message is answered once. */
const answered = store("whatsapp_seen_messages");
const REPEAT_MS = 8 * 24 * 60 * 60 * 1000;

/**
 * POST /api/webhooks/whatsapp: messages from patients.
 * Nothing in the call is read or trusted until Meta's signature is checked.
 * The older SHA-1 header (X-Hub-Signature) is ignored.
 */
export async function POST(request: Request) {
  const rawBody = Buffer.from(await request.arrayBuffer());
  if (!isSignedByMeta(rawBody, request.headers.get("x-hub-signature-256"), metaSettings().appSecret)) {
    return new Response("Invalid signature", { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return new Response("Not JSON", { status: 400 });
  }

  const baseUrl = siteUrl(request);
  let failed = false;
  for (const incoming of incomingMessages(body)) {
    try {
      const isNew = await answered.insert({ _id: incoming.id, expiresAt: new Date(Date.now() + REPEAT_MS) });
      if (!isNew) continue;
    } catch (err) {
      logFailure("webhook", err);
      failed = true;
      continue;
    }
    if (incoming.content.kind === "photo") {
      after(() => answer(incoming, baseUrl).catch((err) => apologise(incoming, err)));
      continue;
    }
    try {
      await answer(incoming, baseUrl);
    } catch (err) {
      logFailure("webhook", err);
      failed = true;
      await answered.remove({ _id: incoming.id }).catch(() => {}); // So that Meta's repeat is answered.
    }
  }
  return new Response(null, { status: failed ? 500 : 200 });
}

async function answer({ sender, content }: IncomingMessage, baseUrl: string): Promise<void> {
  const known = await checkSender(sender);
  const maskedSender = maskSender(sender.phone ?? sender.userId ?? "");
  const chat: Chat = {
    id: `wa/${known.status === "linked" ? known.ownerPhoneHash : maskedSender}`,
    who: "WhatsApp",
    maskedSender,
    owner: known.status === "linked" ? known.owner : null,
    ownerPhoneHash: known.status === "linked" ? known.ownerPhoneHash : undefined,
    refusedFor: known.status === "mismatch" ? known.owner : undefined,
    sender,
    lang: known.status === "linked" ? known.lang : "en",
    baseUrl,
  };

  if (content.kind === "text") return sendText(sender, (await answerText(chat, content.text)).text);
  if (!chat.owner) return sendText(sender, (await refuse(chat)).text); // Before any photo is downloaded.
  if (content.kind === "other") return sendText(sender, REPLY.photoOnly[chat.lang]);

  const photo = await downloadPhoto(content.mediaId);
  if (!photo) return sendText(sender, REPLY.photoOnly[chat.lang]);
  await sendText(sender, REPLY.readingPhoto[chat.lang]);
  await sendText(sender, (await receivePhoto(chat, photo)).text);
}

async function apologise({ sender }: IncomingMessage, err: unknown): Promise<void> {
  logFailure("webhook photo", err);
  await sendText(sender, REPLY.failed.en).catch((e) => logFailure("webhook reply", e));
}
