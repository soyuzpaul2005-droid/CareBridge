// The website's calls to the WhatsApp vault API.

import { syncVaultToRemote, vaultSavesDone } from "@/lib/digilocker/store";
import type { FamilyVault } from "@/lib/digilocker/types";
import type { ErrorBody } from "@/lib/errors";
import type { Lang } from "@/lib/types";
import type { Reply } from "./agent";
import type { Owner, VaultActivity } from "./vault";

export interface WhatsAppStatus extends VaultActivity {
  /** The number patients write to, digits only. Null until real WhatsApp is set up on the server. */
  number: string | null;
  /** What a new phone must send to a test number first. */
  joinText: string | null;
  /** A test number that only answers phones whose key is on the server. */
  isLimitedTest: boolean;
}

export interface SimulatedMessage {
  /** Keeps this browser's conversation apart from others on the same vault. */
  chat: string;
  /** From the linked phone, or from one that is not linked. */
  as: "owner" | "stranger";
  lang: Lang;
  text?: string;
  photo?: Blob;
}

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/whatsapp/${path}`, { cache: "no-store", ...init });
  const body = (await res.json().catch(() => null)) as T | ErrorBody | null;
  if (!res.ok) throw new ApiError((body as ErrorBody | null)?.error?.message ?? `HTTP ${res.status}`, res.status);
  return body as T;
}

const send = (method: "POST" | "PUT", body: object): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const query = (fields: Record<string, string>) => new URLSearchParams(fields).toString();

/**
 * For calls that read the vault on the server: waits until it is saved there.
 * A server without a database forgets it on a restart, so it is then saved again.
 */
async function withSavedVault<T>(vault: FamilyVault, run: () => Promise<T>): Promise<T> {
  await vaultSavesDone();
  try {
    return await run();
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 404) throw err;
    await syncVaultToRemote(vault);
    return run();
  }
}

const ownerIn = (vault: FamilyVault, patientId: string): Owner => ({ vaultId: vault.vaultId, patientId });

export const whatsapp = {
  status: (vaultId: string, patientId: string) => call<WhatsAppStatus>(`status?${query({ vaultId, patientId })}`),

  createCode: (vault: FamilyVault, patientId: string, lang: Lang) =>
    withSavedVault(vault, () =>
      call<{ code: string; expiresAt: string }>("link", send("POST", { ...ownerIn(vault, patientId), lang })),
    ),

  unlink: (owner: Owner) => call(`link?${query({ ...owner })}`, { method: "DELETE" }),

  /** @param pin Four digits, or null to stop asking for one. */
  setPin: (owner: Owner, pin: string | null) => call("pin", send("PUT", { ...owner, pin })),

  removeUpload: (owner: Owner, docId: string) => call(`uploads?${query({ ...owner, docId })}`, { method: "DELETE" }),

  simulate: (vault: FamilyVault, patientId: string, message: SimulatedMessage) =>
    withSavedVault(vault, () => {
      const form = new FormData();
      for (const [name, value] of Object.entries({ ...ownerIn(vault, patientId), ...message })) {
        if (value !== undefined) form.append(name, value);
      }
      return call<Reply>("simulate", { method: "POST", body: form });
    }),
};
