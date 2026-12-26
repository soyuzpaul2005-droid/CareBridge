import { z } from "zod";
import { requireAccount } from "@/lib/accounts";
import { CareBridgeError } from "@/lib/errors";
import { answerJson, bodyOf, ownerFrom, queryOf } from "@/lib/whatsapp/http";
import { deleteReportFile, findPatient, readReportFile, saveReportFile } from "@/lib/whatsapp/vault";

const docId = z.string().regex(/^[\w-]{1,100}$/);
/** Fits in one request to the server: about 3 MB before encoding. */
const dataUrl = z
  .string()
  .max(4_200_000)
  .regex(/^data:(?:image\/(?:jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/]+={0,2}$/);

/** POST { vaultId, patientId, docId, dataUrl }: keeps the photo or PDF of a report. Accounts only. */
export async function POST(request: Request) {
  return answerJson("file", async () => {
    await requireAccount();
    const { docId: id, dataUrl: file, ...owner } = await ownerFrom({ docId, dataUrl }, await bodyOf(request));
    if (!(await findPatient(owner))) throw new CareBridgeError("not_found", "This vault is not saved on the server yet.");
    await saveReportFile(owner, id, file);
    return { ok: true };
  });
}

/** GET ?vaultId=&patientId=&docId=: the kept photo or PDF. */
export async function GET(request: Request) {
  const query = queryOf(request);
  return answerJson("file", async () => {
    await requireAccount();
    const { docId: id, ...owner } = await ownerFrom({ docId }, query);
    const file = await readReportFile(owner, id);
    if (!file) throw new CareBridgeError("not_found", "No photo or PDF was kept with this report.");
    return { dataUrl: file };
  });
}

/** DELETE ?vaultId=&patientId=&docId=: erases the kept photo or PDF. */
export async function DELETE(request: Request) {
  const query = queryOf(request);
  return answerJson("file", async () => {
    await requireAccount();
    const { docId: id, ...owner } = await ownerFrom({ docId }, query);
    await deleteReportFile(owner, id);
    return { ok: true };
  });
}
