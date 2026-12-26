import "server-only";

import type { Chat } from "./agent";
import { maskSender } from "./security";
import { checkSender, type WhatsAppSender } from "./vault";

/** Who is writing and whose records they may reach, for a message from a real phone. */
export async function chatWith(sender: WhatsAppSender, baseUrl: string): Promise<Chat> {
  const known = await checkSender(sender);
  const maskedSender = maskSender(sender.phone ?? sender.userId ?? "");
  return {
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
}
