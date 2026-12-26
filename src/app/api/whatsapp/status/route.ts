import { connectD360 } from "@/lib/whatsapp/d360";
import { answerJson, ownerFrom, queryOf, siteUrl } from "@/lib/whatsapp/http";
import { connectKapso } from "@/lib/whatsapp/kapso";
import { metaSettings } from "@/lib/whatsapp/meta";
import { twilioJoinText, twilioSettings } from "@/lib/whatsapp/twilio";
import { vaultActivity } from "@/lib/whatsapp/vault";

/** GET /api/whatsapp/status?vaultId=&patientId=: the linked phone, the PIN setting, new photos and the audit entries. */
export async function GET(request: Request) {
  // Read here, not inside answerJson: during a build Next throws at this point to mark the route as dynamic.
  const query = queryOf(request);
  return answerJson("status", async () => {
    const owner = await ownerFrom({}, query);
    const meta = metaSettings();
    const twilio = twilioSettings();
    const metaNumber = meta.number && meta.appSecret && meta.accessToken && meta.phoneNumberId ? meta.number : null;
    const site = siteUrl(request);
    const testNumber = metaNumber ? null : ((await connectKapso(site)) ?? (await connectD360(site)));
    const twilioNumber = twilio.number && twilio.accountSid && twilio.authToken ? twilio.number : null;
    const number = metaNumber ?? testNumber ?? twilioNumber;
    return {
      /** The number patients write to, once real WhatsApp is set up on this server. */
      number,
      joinText: (number && number === twilioNumber && twilioJoinText()) || null,
      isLimitedTest: testNumber !== null,
      ...(await vaultActivity(owner)),
    };
  });
}
