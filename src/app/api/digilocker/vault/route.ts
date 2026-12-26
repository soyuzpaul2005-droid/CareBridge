import { NextResponse } from "next/server";
import { getVaultFromMongo, saveVaultToMongo } from "@/lib/digilocker/mongoRepo";
import type { FamilyVault } from "@/lib/digilocker/types";
import { vaultSaved } from "@/lib/whatsapp/vault";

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

    const result = await saveVaultToMongo(vault);
    const erased = Array.isArray(body.erasedPatientIds) ? body.erasedPatientIds : [];
    await vaultSaved(vault, result.mongoAvailable, erased.filter((id): id is string => typeof id === "string"));
    if (!result.mongoAvailable) {
      return NextResponse.json(
        { ok: false, persisted: "local", message: "MongoDB not configured." },
        { status: 200 },
      );
    }

    return NextResponse.json({ ok: result.ok, persisted: "mongo" });
  } catch (err) {
    console.error("[digilocker] PUT vault failed:", err);
    return NextResponse.json(
      { error: "Could not save vault to database.", persisted: "local" },
      { status: 503 },
    );
  }
}
