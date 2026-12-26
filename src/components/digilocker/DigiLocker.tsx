"use client";

import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { fetchAccountVault } from "@/lib/digilocker/store";
import type { FamilyVault } from "@/lib/digilocker/types";
import type { Account } from "@/lib/types";
import { useAuth } from "../AuthProvider";
import { useI18n } from "../LanguageProvider";
import { HealthLockerApp } from "./HealthLockerApp";

/** Signed in: the person's own vault. Signed out: the sample vault. */
export function DigiLocker() {
  const { account, loading } = useAuth();
  if (loading) return <Waiting />;
  return account ? <OwnVault key={account.id} account={account} /> : <HealthLockerApp key="sample" />;
}

function OwnVault({ account }: { account: Account }) {
  const { lang } = useI18n();
  const [vault, setVault] = useState<FamilyVault | "failed" | null>(null);

  // An empty vault is only shown when the server says there is none. After an
  // error it would look empty too, and saving it would wipe the real one.
  const load = useCallback(
    () =>
      fetchAccountVault(account.vaultId).then(
        (saved) => setVault(saved ?? { vaultId: account.vaultId, caregiverName: account.name, profiles: [], auditLogs: [] }),
        () => setVault("failed"),
      ),
    [account],
  );
  useEffect(() => void load(), [load]);

  if (vault === null) return <Waiting />;
  if (vault !== "failed") return <HealthLockerApp accountVault={vault} />;
  return (
    <main className="main-content flex-1 py-16">
      <div role="alert" className="mt-8 rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-10 text-center">
        <p className="font-semibold">
          {lang === "bn" ? "আপনার রেকর্ড এখন খোলা যাচ্ছে না।" : "Your records cannot be opened right now. Nothing was lost."}
        </p>
        <button
          type="button"
          onClick={() => {
            setVault(null);
            void load();
          }}
          className="mt-5 min-h-11 cursor-pointer rounded-full bg-[#183428] px-6 text-sm font-semibold text-[#faf8f3]"
        >
          {lang === "bn" ? "আবার চেষ্টা করুন" : "Try again"}
        </button>
      </div>
    </main>
  );
}

function Waiting() {
  return (
    <main className="main-content flex-1 py-24">
      <LoaderCircle role="status" aria-label="Loading" className="mx-auto mt-24 size-7 animate-spin text-[#183428]" />
    </main>
  );
}
