import { after } from "next/server";
import { asMetaCall, d360KeyFor, sendD360Text } from "@/lib/whatsapp/d360";
import { siteUrl } from "@/lib/whatsapp/http";
import { deliveryReports, incomingMessages } from "@/lib/whatsapp/meta";
import { answerAll, logReports } from "@/lib/whatsapp/testNumber";

/**
 * POST /api/webhooks/d360?token=: messages through 360dialog's test number.
 * Nothing in the call is read until its token is checked. It is answered at
 * once, because 360dialog waits 5 seconds and then sends it again.
 */
export async function POST(request: Request) {
  const key = d360KeyFor(new URL(request.url).searchParams.get("token"));
  if (!key) return new Response("Forbidden", { status: 403 });

  let body: unknown;
  try {
    body = asMetaCall(await request.json());
  } catch {
    return new Response("Not JSON", { status: 400 });
  }

  logReports("d360", deliveryReports(body));
  const messages = incomingMessages(body);
  const baseUrl = siteUrl(request);
  after(() => answerAll("d360", messages, baseUrl, (to, text) => sendD360Text(key, to, text)));
  return new Response(null, { status: 200 });
}
