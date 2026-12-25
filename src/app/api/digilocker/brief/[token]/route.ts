import { NextResponse } from "next/server";
import { getBriefByShareTokenFromMongo } from "@/lib/digilocker/mongoRepo";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  try {
    const { token: rawToken } = await context.params;
    const token = decodeURIComponent(rawToken ?? "").trim();
    if (!token || token.length > 100) {
      return NextResponse.json({ status: "denied" }, { status: 400 });
    }

    const result = await getBriefByShareTokenFromMongo(token);
    if (result.status === "unavailable") {
      return NextResponse.json({ status: "unavailable" }, { status: 503 });
    }
    if (result.status === "not_found") {
      return NextResponse.json({ status: "not_found" }, { status: 404 });
    }
    if (result.status === "denied") {
      return NextResponse.json({ status: "denied" }, { status: 403 });
    }
    if (result.status === "expired") {
      return NextResponse.json({ status: "expired" }, { status: 410 });
    }

    return NextResponse.json({
      status: "ok",
      profile: result.profile,
      shareExpiresAt: result.shareExpiresAt,
    });
  } catch (err) {
    console.error("[digilocker] GET brief failed:", err);
    return NextResponse.json({ status: "unavailable" }, { status: 503 });
  }
}
