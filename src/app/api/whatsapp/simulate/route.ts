import { z } from "zod";
import { CareBridgeError } from "@/lib/errors";
import type { ExtractionImageType } from "@/lib/extraction/extract";
import { EXTRACTION_IMAGE_TYPES, EXTRACTION_MAX_BYTES } from "@/lib/extraction/schema";
import { answerText, receivePhoto, type Chat } from "@/lib/whatsapp/agent";
import { answerJson, parseWithOwner, siteUrl } from "@/lib/whatsapp/http";
import { maskSender } from "@/lib/whatsapp/security";
import { findPatient } from "@/lib/whatsapp/vault";

/** Reading a photo can take most of a minute. */
export const maxDuration = 60;

/**
 * POST /api/whatsapp/simulate (form data): the demo chat on the website.
 * It runs the same agent as the real webhook, on the vault that is open in this
 * browser. It gives no access that opening the vault does not already give.
 */
export async function POST(request: Request) {
  return answerJson("simulator", async () => {
    const form = await request.formData();
    const photo = form.get("photo");
    const { as, lang, text, chat: chatId, ...owner } = parseWithOwner(
      {
        /** One per browser: visitors to the shared sample vault each have their own conversation. */
        chat: z.string().regex(/^[\w-]{8,60}$/),
        /** The linked phone, or someone else's, to see it refused. */
        as: z.enum(["owner", "stranger"]),
        lang: z.enum(["en", "bn"]),
        text: z.string().max(1000).optional(),
      },
      Object.fromEntries([...form].filter(([key]) => key !== "photo")),
    );
    if (!(await findPatient(owner))) throw new CareBridgeError("not_found", "This vault is not saved on the server yet.");

    const linked = as === "owner";
    const chat: Chat = {
      id: `simulator/${owner.vaultId}/${owner.patientId}/${chatId}`,
      who: "WhatsApp simulator",
      maskedSender: maskSender(linked ? "4321" : "9876"),
      owner: linked ? owner : null,
      refusedFor: linked ? undefined : owner,
      lang,
      baseUrl: siteUrl(request),
    };
    if (!(photo instanceof File)) return answerText(chat, text ?? "");

    if (!(EXTRACTION_IMAGE_TYPES as readonly string[]).includes(photo.type) || photo.size > EXTRACTION_MAX_BYTES) {
      throw new CareBridgeError("invalid_request", "Use a JPG, PNG or WebP photo under 5 MB.");
    }
    return receivePhoto(chat, {
      data: Buffer.from(await photo.arrayBuffer()),
      mediaType: photo.type as ExtractionImageType,
    });
  });
}
