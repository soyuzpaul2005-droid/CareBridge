import { after } from "next/server";
import { siteUrl } from "@/lib/whatsapp/http";
import { isSignedByKapso, readKapsoCall, sendKapsoText } from "@/lib/whatsapp/kapso";
import { answerAll, logReports } from "@/lib/whatsapp/testNumber";

/**
 * POST /api/webhooks/kapso: messages through Kapso's test number.
 * Nothing in the call is read until its signature is checked. It is answered at
 * once, because Kapso waits 10 seconds and then sends it again.
 */
export async function POST(request: Request) {
  const rawBody = Buffer.from(await request.arrayBuffer());
  if (!isSignedByKapso(rawBody, request.headers.get("x-webhook-signature"))) {
    return new Response("Invalid signature", { status: 403 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return new Response("Not JSON", { status: 400 });
  }

  const { messages, reports } = readKapsoCall(body);
  if (messages.length + reports.length === 0) console.warn("[kapso] ignored: no message in this call");
  logReports("kapso", reports);
  const baseUrl = siteUrl(request);
  after(() => answerAll("kapso", messages, baseUrl, sendKapsoText));
  return new Response(null, { status: 200 });
}
