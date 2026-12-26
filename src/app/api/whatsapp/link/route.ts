import { z } from "zod";
import { SAMPLE_VAULT_ID } from "@/data/digilockerSeed";
import { CareBridgeError } from "@/lib/errors";
import { answerJson, bodyOf, parseWithOwner, queryOf } from "@/lib/whatsapp/http";
import { createLinkCode, findPatient, unlink } from "@/lib/whatsapp/vault";

/** POST /api/whatsapp/link: a one-time code the patient sends from their own WhatsApp. */
export async function POST(request: Request) {
  return answerJson("link", async () => {
    const { lang, ...owner } = parseWithOwner({ lang: z.enum(["en", "bn"]) }, await bodyOf(request));
    // Every visitor opens the same sample vault, so a real phone linked to it would share its records with all of them.
    if (owner.vaultId === SAMPLE_VAULT_ID) {
      throw new CareBridgeError("conflict", "The sample vault is shared by every visitor. Create a private vault first.");
    }
    if (!(await findPatient(owner))) throw new CareBridgeError("not_found", "This vault is not saved on the server yet.");
    return createLinkCode(owner, lang);
  });
}

/** DELETE /api/whatsapp/link?vaultId=&patientId=: disconnects the phone. */
export async function DELETE(request: Request) {
  return answerJson("unlink", async () => {
    await unlink(parseWithOwner({}, queryOf(request)));
    return { ok: true };
  });
}
