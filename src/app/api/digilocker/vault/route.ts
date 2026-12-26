import { NextResponse } from "next/server";
import { isAccountVault, requireVaultAccess } from "@/lib/accounts";
import { getVaultFromMongo, saveVaultToMongo } from "@/lib/digilocker/mongoRepo";
import { CareBridgeError } from "@/lib/errors";
import type { FamilyVault } from "@/lib/digilocker/types";
import { findVault, vaultSaved } from "@/lib/whatsapp/vault";

/** Signed out, or not the owner. */
const refusal = (err: unknown) =>
  err instanceof CareBridgeError && err.code !== "memory_unavailable"
    ? NextResponse.json({ error: err.message, persisted: "local" }, { status: err.status })
    : null;

function isValidVaultId(raw: string): boolean {
  return /^[a-zA-Z0-9_-]{3,80}$/.test(raw);
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vaultId = (searchParams.get("vaultId") ?? "").trim();
    if (!isValidVaultId(vaultId)) {
      return NextResponse.json(
        { error: "Provide a valid vaultId (3-80 alphanumeric, - or _)." },
        { status: 400 },
      );
    }

    await requireVaultAccess(vaultId);
    if (isAccountVault(vaultId)) {
      // Every failure must be an error here: an empty answer means "new account".
      return NextResponse.json({ vault: await findVault(vaultId), persisted: "account" }, { headers: { "Cache-Control": "no-store" } });
    }

    const result = await getVaultFromMongo(vaultId);
    if (!result.mongoAvailable) {
      return NextResponse.json(
        { vault: null, persisted: "local", message: "MongoDB not configured." },
        { status: 200 },
      );
    }

    return NextResponse.json({
      vault: result.vault,
      persisted: "mongo",
    });
  } catch (err) {
    const refused = refusal(err);
    if (refused) return refused;
    console.error("[digilocker] GET vault failed:", err);
    return NextResponse.json(
      { error: "Could not load vault from database.", persisted: "local" },
      { status: 503 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { vault?: FamilyVault; erasedPatientIds?: unknown };
    const vault = body?.vault;
    if (!vault || !isValidVaultId(vault.vaultId) || !Array.isArray(vault.profiles)) {
      return NextResponse.json(
        { error: "Invalid vault payload." },
        { status: 400 },
      );
    }

    await requireVaultAccess(vault.vaultId);
    const result = await saveVaultToMongo(vault);
    const erased = Array.isArray(body.erasedPatientIds) ? body.erasedPatientIds : [];
    await vaultSaved(vault, result.mongoAvailable, erased.filter((id): id is string => typeof id === "string"));
    if (!result.mongoAvailable && !isAccountVault(vault.vaultId)) {
      return NextResponse.json(
        { ok: false, persisted: "local", message: "MongoDB not configured." },
        { status: 200 },
      );
    }

    return NextResponse.json({ ok: true, persisted: "mongo" });
  } catch (err) {
    const refused = refusal(err);
    if (refused) return refused;
    console.error("[digilocker] PUT vault failed:", err);
    return NextResponse.json(
      { error: "Could not save vault to database.", persisted: "local" },
      { status: 503 },
    );
  }
}
