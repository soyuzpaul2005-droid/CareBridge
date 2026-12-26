import { after } from "next/server";
import { answerText, receivePhoto, refuse } from "@/lib/whatsapp/agent";
import { chatWith } from "@/lib/whatsapp/chat";
import { logFailure, siteUrl } from "@/lib/whatsapp/http";
import { REPLY } from "@/lib/whatsapp/replies";
import { isSignedByTwilio } from "@/lib/whatsapp/security";
import { store } from "@/lib/whatsapp/store";
import type { WhatsAppSender } from "@/lib/whatsapp/vault";
import { downloadTwilioPhoto, logDelivery, sendTwilioText, twilioMessage, twilioSettings, twiml } from "@/lib/whatsapp/twilio";

/** Reading a photo can take most of a minute. */
export const maxDuration = 60;

const answered = store("whatsapp_seen_messages");
const REPEAT_MS = 24 * 60 * 60 * 1000;

/** Sends the answer through Twilio's API, or in the webhook's own response when the API refuses it. */
async function reply(to: WhatsAppSender, text: string): Promise<Response> {
  try {
    const ids = await sendTwilioText(to, text);
    after(() => logDelivery(ids).catch((err) => logFailure("twilio delivery check", err)));
    return twiml();
  } catch (err) {
    logFailure("twilio reply", err);
    return twiml(text);
  }
}

/**
 * POST /api/webhooks/twilio: WhatsApp messages that arrive through Twilio.
 * Nothing in the call is trusted until Twilio's signature is checked.
 */
export async function POST(request: Request) {
  const params = new URLSearchParams(await request.text());
  const baseUrl = siteUrl(request);
  const { pathname, search } = new URL(request.url);
  const signature = request.headers.get("x-twilio-signature");
  if (!isSignedByTwilio(`${baseUrl}${pathname}${search}`, params, signature, twilioSettings().authToken)) {
    return new Response("Invalid signature", { status: 403 });
  }

  const incoming = twilioMessage(params);
  if (!incoming) {
    console.warn("[twilio] ignored: not a WhatsApp message");
    return twiml();
  }
  if (params.get("AccountSid") !== twilioSettings().accountSid) {
    // Text is still answered. Photos need the right SID, to be downloaded and answered.
    console.warn("[twilio] TWILIO_ACCOUNT_SID is not the account this message came from");
  }
  const { sender, content } = incoming;

  try {
    const isNew = await answered.insert({ _id: `twilio/${incoming.id}`, expiresAt: new Date(Date.now() + REPEAT_MS) });
    if (!isNew) return twiml();

    const chat = await chatWith(sender, baseUrl);
    // No phone number and no message text: this log is only for finding faults.
    console.info(`[twilio] answering: ${content.kind}, phone ${chat.owner ? "linked" : "not linked"}`);
    if (content.kind === "text") return await reply(sender, (await answerText(chat, content.text)).text);
    if (!chat.owner) return await reply(sender, (await refuse(chat)).text); // Before any photo is downloaded.
    if (content.kind === "other") return await reply(sender, REPLY.photoOnly[chat.lang]);

    after(async () => {
      try {
        const photo = await downloadTwilioPhoto(content.mediaUrl);
        await sendTwilioText(sender, photo ? (await receivePhoto(chat, photo)).text : REPLY.photoOnly[chat.lang]);
      } catch (err) {
        logFailure("twilio photo", err);
        await sendTwilioText(sender, REPLY.failed[chat.lang]).catch((e) => logFailure("twilio reply", e));
      }
    });
    return await reply(sender, REPLY.readingPhoto[chat.lang]);
  } catch (err) {
    logFailure("twilio webhook", err);
    return twiml(REPLY.failed.en);
  }
}
