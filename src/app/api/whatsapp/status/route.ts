import { answerJson, parseWithOwner, queryOf } from "@/lib/whatsapp/http";
import { metaSettings } from "@/lib/whatsapp/meta";
import { vaultActivity } from "@/lib/whatsapp/vault";

/** GET /api/whatsapp/status?vaultId=&patientId=: the linked phone, the PIN setting, new photos and the audit entries. */
export async function GET(request: Request) {
  // Read here, not inside answerJson: during a build Next throws at this point to mark the route as dynamic.
  const query = queryOf(request);
  return answerJson("status", async () => {
    const owner = parseWithOwner({}, query);
    const { number, appSecret, accessToken, phoneNumberId } = metaSettings();
    return {
      /** The number patients write to, once real WhatsApp is set up on this server. */
      number: number && appSecret && accessToken && phoneNumberId ? number : null,
      ...(await vaultActivity(owner)),
    };
  });
}
