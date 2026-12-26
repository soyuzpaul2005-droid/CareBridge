import { answerJson, ownerFrom, queryOf } from "@/lib/whatsapp/http";
import { metaSettings } from "@/lib/whatsapp/meta";
import { twilioJoinText, twilioSettings } from "@/lib/whatsapp/twilio";
import { vaultActivity } from "@/lib/whatsapp/vault";

/** GET /api/whatsapp/status?vaultId=&patientId=: the linked phone, the PIN setting, new photos and the audit entries. */
export async function GET(request: Request) {
  // Read here, not inside answerJson: during a build Next throws at this point to mark the route as dynamic.
  const query = queryOf(request);
  return answerJson("status", async () => {
    const owner = await ownerFrom({}, query);
    const { number, appSecret, accessToken, phoneNumberId } = metaSettings();
    const twilio = twilioSettings();
    const metaNumber = number && appSecret && accessToken && phoneNumberId ? number : null;
    const twilioNumber = twilio.number && twilio.accountSid && twilio.authToken ? twilio.number : null;
    return {
      /** The number patients write to, once real WhatsApp is set up on this server. */
      number: metaNumber ?? twilioNumber,
      joinText: (!metaNumber && twilioNumber && twilioJoinText()) || null,
      ...(await vaultActivity(owner)),
    };
  });
}
