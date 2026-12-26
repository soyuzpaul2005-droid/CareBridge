"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { CheckCircle2, Clock, FileText, LoaderCircle, Lock, ShieldAlert, WifiOff } from "lucide-react";
import { isFullPin, PinInput } from "@/components/digilocker/PinInput";
import { clock, useSecondsLeft } from "@/components/digilocker/useSecondsLeft";
import { useI18n } from "@/components/LanguageProvider";
import { MedicineButton } from "@/components/medicine/MedicineDrawer";
import { formatDate } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import type { OpenedReport, ReportLinkState, SharedReport } from "@/lib/whatsapp/vault";

const TEXT = {
  checking: { en: "Checking your link…", bn: "লিংকটি দেখা হচ্ছে…" },
  readyTitle: { en: "Your report is ready", bn: "আপনার রিপোর্ট তৈরি আছে" },
  readyHelp: { en: "This link opens the report once.", bn: "এই লিংকে রিপোর্টটি একবারই খুলবে।" },
  timeLeft: { en: "Link expires in", bn: "লিংকের মেয়াদ বাকি" },
  pin: { en: "Vault PIN", bn: "ভল্ট PIN" },
  pinHelp: { en: "The 4 digits chosen on the CareVault website.", bn: "CareVault ওয়েবসাইটে বেছে নেওয়া ৪টি সংখ্যা।" },
  pinWrong: {
    en: "That PIN is not right. After 5 wrong tries it locks for 15 minutes.",
    bn: "PIN ঠিক হয়নি। ৫ বার ভুল হলে ১৫ মিনিট বন্ধ থাকবে।",
  },
  open: { en: "Open report", bn: "রিপোর্ট খুলুন" },
  lockedTitle: { en: "Too many wrong PINs", bn: "অনেকবার ভুল PIN দেওয়া হয়েছে" },
  lockedHelp: {
    en: "Please wait 15 minutes, then ask for the report again in WhatsApp. You can choose a new PIN on the CareVault website.",
    bn: "১৫ মিনিট অপেক্ষা করে WhatsApp-এ রিপোর্টটি আবার চান। CareVault ওয়েবসাইটে নতুন PIN বেছে নিতে পারেন।",
  },
  expiredTitle: { en: "This link has expired", bn: "লিংকের মেয়াদ শেষ" },
  expiredHelp: {
    en: "Links work for 10 minutes. Ask for the report again in WhatsApp to get a new one.",
    bn: "লিংক ১০ মিনিট কাজ করে। নতুন লিংক পেতে WhatsApp-এ রিপোর্টটি আবার চান।",
  },
  goneTitle: { en: "This link no longer works", bn: "এই লিংকটি আর কাজ করে না" },
  goneHelp: {
    en: "It was already opened, or part of it is missing. Ask for the report again in WhatsApp to get a new one.",
    bn: "এটি আগেই খোলা হয়েছে, অথবা লিংকের কিছু অংশ নেই। নতুন লিংক পেতে WhatsApp-এ রিপোর্টটি আবার চান।",
  },
  failedTitle: { en: "CareVault could not be reached", bn: "CareVault-এর সঙ্গে যোগাযোগ করা যায়নি" },
  failedHelp: { en: "Check your internet connection and try again.", bn: "ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।" },
  retry: { en: "Try again", bn: "আবার চেষ্টা করুন" },
  for: { en: "For", bn: "রোগী" },
  sample: { en: "This is sample data, not read from a real document.", bn: "এটি নমুনা তথ্য, আসল কাগজ থেকে পড়া নয়।" },
  original: { en: "The original", bn: "আসল কাগজ" },
  openPdf: { en: "Save the PDF", bn: "PDF সেভ করুন" },
  labs: { en: "Test results", bn: "পরীক্ষার ফল" },
  medicines: { en: "Medicines on this paper", bn: "এই কাগজে লেখা ওষুধ" },
  medicinesHelp: {
    en: "This is what was written that day. Your medicines today may be different.",
    bn: "এটি সেদিনের লেখা। আপনার এখনকার ওষুধ আলাদা হতে পারে।",
  },
  diagnoses: { en: "Diagnoses", bn: "রোগ" },
  allergies: { en: "Allergies", bn: "অ্যালার্জি" },
  readBySoftware: {
    en: "These details were read or typed from the paper. If something looks wrong, trust the paper.",
    bn: "এই তথ্য কাগজ থেকে পড়ে বা দেখে লেখা। কিছু ভুল মনে হলে কাগজের লেখাই ঠিক ধরবেন।",
  },
  onlyOnce: {
    en: "This page will not open again. Ask in WhatsApp whenever you need the report.",
    bn: "এই পাতা আর খুলবে না। রিপোর্ট দরকার হলে WhatsApp-এ আবার চেয়ে নিন।",
  },
} satisfies Record<string, Record<Lang, string>>;

const TYPE = {
  prescription: { en: "Prescription", bn: "প্রেসক্রিপশন" },
  lab_report: { en: "Lab report", bn: "ল্যাব রিপোর্ট" },
  discharge_summary: { en: "Discharge summary", bn: "ডিসচার্জ সামারি" },
} satisfies Record<SharedReport["documentType"], Record<Lang, string>>;

const FLAG = {
  normal: { en: "Normal", bn: "স্বাভাবিক" },
  high: { en: "High", bn: "বেশি" },
  low: { en: "Low", bn: "কম" },
  critical: { en: "Critical", bn: "বিপজ্জনক" },
} satisfies Record<string, Record<Lang, string>>;

type View =
  | { at: "checking" | "expired" | "gone" | "locked" | "failed" }
  /** until: when the link stops working, by this device's clock. */
  | { at: "ready"; pinNeeded: boolean; pinWrong: boolean; until: number }
  | { at: "open"; report: SharedReport };

async function ask<T>(body: { token: string; peek?: true; pin?: string }): Promise<T> {
  const res = await fetch("/api/whatsapp/report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

/** Looks at the link without using it up, so previews and reloads do no harm. */
async function check(token: string): Promise<View> {
  if (!token) return { at: "gone" };
  try {
    const link = await ask<ReportLinkState>({ token, peek: true });
    if (link.status !== "ready") return { at: link.status };
    return { at: "ready", pinNeeded: link.pinNeeded, pinWrong: false, until: Date.now() + link.secondsLeft * 1000 };
  } catch {
    return { at: "failed" };
  }
}

function onHashChange(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

/** The page behind the one-time link in a WhatsApp reply. The token is in the part after #. */
export function SecureReport() {
  const token = useSyncExternalStore<string | null>(onHashChange, () => window.location.hash.slice(1), () => null);
  return (
    <main className="main-content flex-1">
      <div className="mx-auto max-w-xl pt-8 sm:pt-14">{token === null ? <Checking /> : <LinkedReport key={token} token={token} />}</div>
    </main>
  );
}

function LinkedReport({ token }: { token: string }) {
  const { lang, setLang } = useI18n();
  const [view, setView] = useState<View>({ at: "checking" });

  useEffect(() => {
    let left = false;
    void check(token).then((next) => {
      if (left) return;
      // The language of the chat that the link came from.
      if (new URLSearchParams(window.location.search).get("lang") === "bn") setLang("bn");
      setView(next);
    });
    return () => {
      left = true;
    };
  }, [token, setLang]);

  const openReport = async (pin: string) => {
    if (view.at !== "ready") return;
    try {
      const result = await ask<OpenedReport>({ token, ...(pin && { pin }) });
      if (result.status === "ok") setView({ at: "open", report: result.report });
      else if (result.status === "pin_needed" || result.status === "pin_wrong") {
        setView({ ...view, pinNeeded: true, pinWrong: result.status === "pin_wrong" });
      } else setView({ at: result.status === "pin_locked" ? "locked" : result.status });
    } catch {
      setView({ at: "failed" });
    }
  };

  switch (view.at) {
    case "checking":
      return <Checking />;
    case "ready":
      return <Ready {...view} onOpen={openReport} onExpired={() => setView({ at: "expired" })} />;
    case "open":
      return <Report report={view.report} />;
    case "failed":
      return (
        <Notice icon={<WifiOff className="size-7" aria-hidden />} title={TEXT.failedTitle[lang]} help={TEXT.failedHelp[lang]}>
          <button
            type="button"
            onClick={() => {
              setView({ at: "checking" });
              void check(token).then(setView);
            }}
            className="mt-5 min-h-11 cursor-pointer rounded-full bg-[#183428] px-6 text-sm font-semibold text-[#faf8f3] hover:bg-[#214536]"
          >
            {TEXT.retry[lang]}
          </button>
        </Notice>
      );
    default:
      return (
        <Notice
          icon={view.at === "expired" ? <Clock className="size-7" aria-hidden /> : <ShieldAlert className="size-7" aria-hidden />}
          title={TEXT[`${view.at}Title`][lang]}
          help={TEXT[`${view.at}Help`][lang]}
        />
      );
  }
}

function Checking() {
  const { lang } = useI18n();
  return (
    <p role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-[#4f6459]">
      <LoaderCircle className="size-5 animate-spin" aria-hidden />
      {TEXT.checking[lang]}
    </p>
  );
}

function Notice({ icon, title, help, children }: { icon: ReactNode; title: string; help: string; children?: ReactNode }) {
  return (
    <section role="alert" className="rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-8 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-white text-[#183428]">{icon}</span>
      <h1 className="mt-4 text-xl font-bold">{title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-[15px] text-[#4f6459]">{help}</p>
      {children}
    </section>
  );
}

function Ready({
  pinNeeded,
  pinWrong,
  until,
  onOpen,
  onExpired,
}: {
  pinNeeded: boolean;
  pinWrong: boolean;
  until: number;
  onOpen: (pin: string) => Promise<void>;
  onExpired: () => void;
}) {
  const { lang } = useI18n();
  const secondsLeft = useSecondsLeft(until);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (secondsLeft === 0) onExpired();
  }, [secondsLeft, onExpired]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await onOpen(pin);
    setPin("");
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-6 text-center sm:p-8">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-[#183428] text-[#e3f26f]">
        {pinNeeded ? <Lock className="size-6" aria-hidden /> : <FileText className="size-6" aria-hidden />}
      </span>
      <h1 className="mt-4 text-2xl font-bold">{TEXT.readyTitle[lang]}</h1>
      <p className="mt-1 text-[15px] text-[#4f6459]">{TEXT.readyHelp[lang]}</p>
      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-950">
        <Clock className="size-4" aria-hidden />
        {TEXT.timeLeft[lang]} <span className="font-mono">{clock(secondsLeft, lang)}</span>
      </p>

      {pinNeeded && (
        <div className="mt-6">
          <label htmlFor="vault-pin" className="block text-sm font-bold">
            {TEXT.pin[lang]}
          </label>
          <div className="mt-2">
            <PinInput id="vault-pin" value={pin} onChange={setPin} hidden invalid={pinWrong && pin === ""} describedBy="vault-pin-help" />
          </div>
          <p id="vault-pin-help" className="mt-2 text-sm text-[#4f6459]">
            {TEXT.pinHelp[lang]}
          </p>
          {pinWrong && (
            <p role="alert" className="mx-auto mt-2 max-w-sm rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-900">
              {TEXT.pinWrong[lang]}
            </p>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={busy || (pinNeeded && !isFullPin(pin))}
        className="mt-6 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#e3f26f] px-6 text-base font-bold hover:bg-[#daf058] disabled:cursor-default disabled:opacity-50"
      >
        {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
        {TEXT.open[lang]}
      </button>
    </form>
  );
}

function Report({ report }: { report: SharedReport }) {
  const { lang } = useI18n();
  const { diagnoses, medications, labs, allergies } = report.details;
  const card = "rounded-2xl border border-[#e4e1d8] bg-white p-4";
  return (
    <article className="overflow-hidden rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3]">
      <header className="bg-[#183428] px-5 py-6 text-[#faf8f3] sm:px-7">
        <p className="text-xs font-semibold text-[#e3f26f]">{TYPE[report.documentType][lang]}</p>
        <h1 className="mt-1 text-2xl leading-tight font-bold [overflow-wrap:anywhere]">{report.testOrTitle}</h1>
        <p className="mt-2 text-sm text-[#dfe5d9]">
          {[formatDate(report.recordDate, lang), report.doctorName, report.hospitalOrLab].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-1 text-sm text-[#dfe5d9]">
          {TEXT.for[lang]}: {report.patient}
        </p>
      </header>

      <div className="space-y-6 p-5 sm:p-7">
        {report.isSample && (
          <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">{TEXT.sample[lang]}</p>
        )}

        {report.file && (
          <section>
            <h2 className="text-lg font-bold">{TEXT.original[lang]}</h2>
            {report.file.startsWith("data:application/pdf") ? (
              <a
                href={report.file}
                download="CareVault-report.pdf"
                className="mt-3 inline-flex min-h-12 items-center gap-2 rounded-full bg-[#183428] px-6 font-semibold text-[#faf8f3]"
              >
                <FileText className="size-5" aria-hidden />
                {TEXT.openPdf[lang]}
              </a>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={report.file} alt={report.testOrTitle} className="mt-3 w-full rounded-2xl border border-[#e4e1d8]" />
            )}
          </section>
        )}

        {labs.length > 0 && (
          <Section title={TEXT.labs[lang]}>
            {labs.map((lab, i) => (
              <li key={i} className={`flex items-center justify-between gap-3 ${card}`}>
                <div>
                  <p className="text-sm text-[#4f6459]">{lab.name}</p>
                  <p className="text-xl font-bold">
                    {lab.value} <span className="text-sm font-medium text-[#4f6459]">{lab.unit}</span>
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    lab.referenceFlag === "critical"
                      ? "bg-red-600 text-white"
                      : lab.referenceFlag === "normal"
                        ? "bg-[#f4f2ec] text-[#364f42]"
                        : "bg-amber-100 text-amber-950"
                  }`}
                >
                  {FLAG[lab.referenceFlag][lang]}
                </span>
              </li>
            ))}
          </Section>
        )}

        {medications.length > 0 && (
          <Section title={TEXT.medicines[lang]} help={TEXT.medicinesHelp[lang]}>
            {medications.map((m, i) => (
              <li key={i} className={card}>
                <p className="font-bold">
                  <MedicineButton medicine={m}>{m.brandName}</MedicineButton>
                  <span className="font-semibold text-[#4f6459]"> · {m.dose}</span>
                </p>
                <p className="mt-0.5 text-sm text-[#4f6459]">
                  {[m.genericName !== m.brandName && m.genericName, m.frequency].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </Section>
        )}

        {diagnoses.length > 0 && (
          <Section title={TEXT.diagnoses[lang]}>
            {diagnoses.map((d, i) => (
              <li key={i} className={card}>
                {d.condition}
              </li>
            ))}
          </Section>
        )}

        {allergies.length > 0 && (
          <Section title={TEXT.allergies[lang]}>
            {allergies.map((a, i) => (
              <li key={i} className="rounded-2xl border border-red-300 bg-red-50 p-4 font-semibold text-red-950">
                {a.substance} · {a.reaction}
              </li>
            ))}
          </Section>
        )}

        <div className="space-y-2 border-t border-[#e4e1d8] pt-5 text-sm text-[#4f6459]">
          {!report.isSample && <p>{TEXT.readBySoftware[lang]}</p>}
          <p className="flex gap-2 font-semibold text-[#183428]">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            {TEXT.onlyOnce[lang]}
          </p>
        </div>
      </div>
    </article>
  );
}

function Section({ title, help, children }: { title: string; help?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-bold">{title}</h2>
      {help && <p className="mt-0.5 text-sm text-[#4f6459]">{help}</p>}
      <ul className="mt-3 space-y-2.5">{children}</ul>
    </section>
  );
}
