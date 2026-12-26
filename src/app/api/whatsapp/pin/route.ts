import { z } from "zod";
import { answerJson, bodyOf, parseWithOwner } from "@/lib/whatsapp/http";
import { setPin } from "@/lib/whatsapp/vault";

/** PUT /api/whatsapp/pin: turns "Require PIN on WhatsApp Fetch" on with a 4-digit PIN, or off with null. */
export async function PUT(request: Request) {
  return answerJson("pin", async () => {
    const pin = z.string().regex(/^\d{4}$/).nullable();
    const { pin: next, ...owner } = parseWithOwner({ pin }, await bodyOf(request));
    await setPin(owner, next);
    return { ok: true };
  });
}
