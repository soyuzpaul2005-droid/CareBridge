"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { whatsapp, type WhatsAppStatus } from "@/lib/whatsapp/client";

const POLL_MS = 5000;

/**
 * What the server knows about a patient's WhatsApp vault: the linked phone,
 * the PIN setting, photos that wait for review and the audit entries.
 * @param live Keep it up to date, while the WhatsApp Vault is open.
 */
export function useWhatsAppVault(vaultId: string | undefined, patientId: string | undefined, live: boolean) {
  const key = `${vaultId}/${patientId}`;
  const [state, setState] = useState<{ key: string; status: WhatsAppStatus | null; failed: boolean } | null>(null);
  const shown = useRef<{ vaultId?: string; patientId?: string }>({});
  const requests = useRef(0);

  // Always asks about the patient on screen, also when a caller kept it from before the vault changed.
  const refresh = useCallback(async () => {
    const { vaultId, patientId } = shown.current;
    if (!vaultId || !patientId) return;
    const key = `${vaultId}/${patientId}`;
    const request = ++requests.current;
    const answer = await whatsapp.status(vaultId, patientId).catch(() => null);
    // A slow answer must not undo a newer one.
    if (request !== requests.current) return;
    setState((last) => ({
      key,
      status: answer ?? (last?.key === key ? last.status : null),
      failed: answer === null,
    }));
  }, []);

  useEffect(() => {
    shown.current = { vaultId, patientId };
    void refresh();
    // Opening a report happens in another tab, so look again on coming back.
    window.addEventListener("focus", refresh);
    const poll = () => {
      if (navigator.onLine) void refresh();
    };
    const timer = live ? window.setInterval(poll, POLL_MS) : undefined;
    return () => {
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [vaultId, patientId, refresh, live]);

  const current = state?.key === key ? state : null;
  return { status: current?.status ?? null, failed: current?.failed ?? false, refresh };
}
