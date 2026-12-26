import { z } from "zod";
import { answerJson, parseWithOwner, queryOf } from "@/lib/whatsapp/http";
import { discardUpload } from "@/lib/whatsapp/vault";

/** DELETE /api/whatsapp/uploads?vaultId=&patientId=&docId=: drops a photo that waits for review. */
export async function DELETE(request: Request) {
  return answerJson("upload", async () => {
    const { docId, ...owner } = parseWithOwner({ docId: z.string().min(1).max(100) }, queryOf(request));
    await discardUpload(owner, docId);
    return { ok: true };
  });
}
