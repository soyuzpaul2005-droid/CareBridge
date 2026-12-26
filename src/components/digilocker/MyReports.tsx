"use client";

import { useState } from "react";
import { FileText, LoaderCircle, Trash2 } from "lucide-react";
import type { DigiLockerPatientProfile, DocumentRecord } from "@/lib/digilocker/types";
import { formatDate } from "@/lib/i18n";
import { reportMeta } from "@/lib/whatsapp/reportIndex";
import { useI18n } from "../LanguageProvider";

interface MyReportsProps {
  vaultId: string;
  profile: DigiLockerPatientProfile;
  onAdd: () => void;
  onDelete: (doc: DocumentRecord) => void;
}

/** The signed-in person's saved reports, newest first. */
export function MyReports({ vaultId, profile, onAdd, onDelete }: MyReportsProps) {
  const { lang } = useI18n();
  const bn = lang === "bn";
  const docs = [...profile.documents].sort((a, b) => b.date.localeCompare(a.date));
  const [opening, setOpening] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const open = async (doc: DocumentRecord) => {
    setOpening(doc.id);
    setFailed(false);
    try {
      const query = new URLSearchParams({ vaultId, patientId: profile.id, docId: doc.id });
      const res = await fetch(`/api/digilocker/file?${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const { dataUrl } = (await res.json()) as { dataUrl: string };
      const url = URL.createObjectURL(await (await fetch(dataUrl)).blob());
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      setFailed(true);
    }
    setOpening(null);
  };

  return (
    <section className="rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">{bn ? "আমার রিপোর্ট" : "My reports"}</h2>
        <button type="button" onClick={onAdd} className="min-h-11 cursor-pointer rounded-full bg-[#183428] px-5 text-sm font-semibold text-[#faf8f3] hover:bg-[#214536]">
          {bn ? "রিপোর্ট যোগ করুন" : "Add a report"}
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-800">
          {bn ? "ফাইলটি খোলা যায়নি। আবার চেষ্টা করুন।" : "The file could not be opened. Try again."}
        </p>
      )}
      {docs.length === 0 ? (
        <p className="mt-4 text-[#4f6459]">
          {bn
            ? "এখনও কোনো রিপোর্ট নেই। একটি যোগ করলে WhatsApp-এ চাইতে পারবেন।"
            : "No reports yet. Add one, and you can ask for it in WhatsApp."}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-[#e4e1d8]">
          {docs.map((doc) => {
            const meta = reportMeta(doc);
            return (
              <li key={doc.id} className="flex flex-wrap items-center gap-3 py-3">
                <FileText className="size-5 shrink-0" aria-hidden />
                <div className="mr-auto min-w-0">
                  <p className="font-semibold [overflow-wrap:anywhere]">{meta.testOrTitle}</p>
                  <p className="text-sm text-[#4f6459]">
                    {[formatDate(meta.recordDate, lang), meta.doctorName, meta.hospitalOrLab].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {doc.hasFile && (
                  <button
                    type="button"
                    disabled={opening !== null}
                    onClick={() => void open(doc)}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-[#183428] px-4 text-sm font-semibold hover:bg-[#efece4]"
                  >
                    {opening === doc.id && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                    {bn ? "ফাইল দেখুন" : "View file"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(doc)}
                  aria-label={`${bn ? "মুছুন" : "Delete"}: ${meta.testOrTitle}`}
                  className="flex size-10 cursor-pointer items-center justify-center rounded-full text-red-800 hover:bg-red-50"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
