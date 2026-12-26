import { z } from "zod";
import { CareBridgeError } from "@/lib/errors";
import { answerJson, bodyOf } from "@/lib/whatsapp/http";
import { openReport, peekReport } from "@/lib/whatsapp/vault";

const reportRequest = z.object({
  token: z.string().min(1).max(200),
  pin: z.string().max(10).optional(),
  /** Only asks whether the link still works, without using it up. */
  peek: z.boolean().optional(),
});

/**
 * POST /api/whatsapp/report: opens the report behind a secure link, once.
 * A POST, so that link previews and scanners cannot use the link up, and so
 * that the token and PIN stay out of server logs.
 */
export async function POST(request: Request) {
  return answerJson("report", async () => {
    const parsed = reportRequest.safeParse(await bodyOf(request));
    if (!parsed.success) throw new CareBridgeError("invalid_request", "The link is not valid.");
    const { token, pin, peek } = parsed.data;
    return peek ? peekReport(token) : openReport(token, pin);
  });
}
