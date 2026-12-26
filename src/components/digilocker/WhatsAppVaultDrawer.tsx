"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, ExternalLink, FileText, History, Inbox, LoaderCircle, MessageCircle, Smartphone, WifiOff, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { SAMPLE_VAULT_ID } from "@/data/digilockerSeed";
import type { AuditLogEntry, DigiLockerPatientProfile, DocumentRecord, FamilyVault } from "@/lib/digilocker/types";
import { formatDate, formatNumber } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { whatsapp, type WhatsAppStatus } from "@/lib/whatsapp/client";
import { findReports, reportMeta, reportMetas, type ReportMeta } from "@/lib/whatsapp/reportIndex";
import { useI18n } from "../LanguageProvider";
import { PinSetting } from "./PinSetting";
import { clock, useSecondsLeft } from "./useSecondsLeft";
import { WhatsAppSimulator } from "./WhatsAppSimulator";

const TEXT = {
  title: { en: "WhatsApp Vault", bn: "WhatsApp ভল্ট" },
  close: { en: "Close", bn: "বন্ধ করুন" },
  language: { en: "Language", bn: "ভাষা" },
  serverDown: {
    en: "The WhatsApp vault cannot be reached right now. It is tried again every few seconds.",
    bn: "WhatsApp ভল্টের সঙ্গে এখন যোগাযোগ করা যাচ্ছে না। কয়েক সেকেন্ড পরপর আবার চেষ্টা হচ্ছে।",
  },
  phone: { en: "Your WhatsApp", bn: "আপনার WhatsApp" },
  open: { en: "Open WhatsApp Vault", bn: "WhatsApp ভল্ট খুলুন" },
  notConnected: {
    en: "This website has no WhatsApp number yet, so this button is off. The simulator runs the same agent.",
    bn: "এই ওয়েবসাইটের এখনও কোনো WhatsApp নম্বর নেই, তাই বোতামটি বন্ধ। সিমুলেটরে একই এজেন্ট চলে।",
  },
  limitedTest: {
    en: "This is a test number. It only answers phones that the site owner has set up.",
    bn: "এটি একটি পরীক্ষামূলক নম্বর। সাইটের মালিক যে ফোনগুলো চালু করেছেন, শুধু সেগুলোরই উত্তর দেয়।",
  },
  link: { en: "Link my phone", bn: "আমার ফোন যুক্ত করুন" },
  unlink: { en: "Unlink", bn: "সংযোগ বন্ধ করুন" },
  sampleVault: {
    en: "This is the sample vault that every visitor opens, so a real phone cannot be linked to it. Make a private copy first.",
    bn: "এটি নমুনা ভল্ট, সবাই এটাই খোলেন। তাই এতে আসল ফোন যুক্ত করা যায় না। আগে নিজের একটি কপি তৈরি করুন।",
  },
  makePrivate: { en: "Create my private vault", bn: "আমার নিজের ভল্ট তৈরি করুন" },
  sendCode: { en: "Send this message from the patient's WhatsApp:", bn: "রোগীর WhatsApp থেকে এই মেসেজটি পাঠান:" },
  sendInWhatsApp: { en: "Send it in WhatsApp", bn: "WhatsApp-এ পাঠান" },
  scan: { en: "On a computer? Scan this with the phone's camera.", bn: "কম্পিউটারে আছেন? ফোনের ক্যামেরায় এটি স্ক্যান করুন।" },
  codeLeft: { en: "Code expires in", bn: "কোডের মেয়াদ বাকি" },
  codeExpired: { en: "This code has expired.", bn: "এই কোডের মেয়াদ শেষ।" },
  newCode: { en: "Make a new code", bn: "নতুন কোড তৈরি করুন" },
  copy: { en: "Copy", bn: "কপি" },
  copied: { en: "Copied", bn: "কপি হয়েছে" },
  offline: { en: "No signal in the hospital?", bn: "হাসপাতালে সিগন্যাল নেই?" },
  offlineHelp: {
    en: "Send your message or photo anyway. WhatsApp keeps it on your phone and sends it once you are back online. Turn on No signal in the simulator to see this.",
    bn: "তবুও মেসেজ বা ছবি পাঠিয়ে দিন। WhatsApp তা ফোনেই রেখে দেয়, আর সিগন্যাল ফিরলে নিজেই পাঠায়। দেখতে চাইলে সিমুলেটরে 'সিগন্যাল নেই' চালু করুন।",
  },
  waiting: { en: "Photos to check", bn: "যে ছবিগুলো দেখে নিতে হবে" },
  waitingHelp: {
    en: "These came in over WhatsApp. Nothing from them joins the medicine list until you add it.",
    bn: "এগুলো WhatsApp থেকে এসেছে। আপনি যোগ না করলে এর কিছুই ওষুধের তালিকায় ঢুকবে না।",
  },
  isSample: { en: "Sample data", bn: "নমুনা তথ্য" },
  add: { en: "Add to health record", bn: "স্বাস্থ্য রেকর্ডে যোগ করুন" },
  fileOnly: { en: "Keep the paper only", bn: "শুধু কাগজটি রাখুন" },
  remove: { en: "Remove", bn: "মুছে দিন" },
  reports: { en: "Reports you can ask for", bn: "যে রিপোর্টগুলো চাইতে পারেন" },
  noReports: {
    en: "None yet. Upload one on this website, or send a photo in the chat.",
    bn: "এখনও নেই। এই ওয়েবসাইটে আপলোড করুন, বা চ্যাটে ছবি পাঠান।",
  },
  audit: { en: "WhatsApp in the Audit Log", bn: "অডিট লগে WhatsApp" },
  noAudit: {
    en: "Nothing yet. Every request is recorded, including refused ones.",
    bn: "এখনও কিছু নেই। প্রতিটি অনুরোধ এখানে লেখা থাকে, নাকচ হওয়াগুলোও।",
  },
  failed: { en: "That did not work. Please try again.", bn: "কাজটি হয়নি। আবার চেষ্টা করুন।" },
} satisfies Record<string, Record<Lang, string>>;

interface WhatsAppVaultDrawerProps {
  open: boolean;
  onClose: () => void;
  vault: FamilyVault;
  profile: DigiLockerPatientProfile;
  /** Null until the server has answered. */
  status: WhatsAppStatus | null;
  /** The last try to reach the server failed. */
  failed: boolean;
  /** Photos from WhatsApp that are not in the vault yet. */
  uploads: DocumentRecord[];
  refresh: () => Promise<void>;
  onAddUpload: (doc: DocumentRecord) => void;
  onFileUpload: (doc: DocumentRecord) => void;
  onCreatePrivateVault: () => void;
}

export function WhatsAppVaultDrawer({
  open,
  onClose,
  vault,
  profile,
  status,
  failed,
  uploads,
  refresh,
  onAddUpload,
  onFileUpload,
  onCreatePrivateVault,
}: WhatsAppVaultDrawerProps) {
  const { lang, setLang } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const owner = { vaultId: vault.vaultId, patientId: profile.id };
  const key = `${vault.vaultId}/${profile.id}`;
  const name = lang === "bn" && profile.nameBn ? profile.nameBn : profile.name;
  const reports = findReports(reportMetas([...profile.documents, ...uploads]), { words: [], doctor: [] });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-lenis-prevent
      aria-labelledby="whatsapp-vault-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-0 ml-auto h-dvh max-h-none w-full max-w-[58rem] overflow-hidden border-l border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-3 border-b border-[#e4e1d8] bg-[#f4f2ec] p-4 sm:px-6">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#183428] text-[#e3f26f]">
            <MessageCircle className="size-5" aria-hidden />
          </span>
          <div className="mr-auto min-w-0">
            <h2 id="whatsapp-vault-title" className="text-lg leading-tight font-bold sm:text-xl">
              {TEXT.title[lang]}
            </h2>
            <p className="truncate text-sm text-[#4f6459]">{name}</p>
          </div>
          <div role="group" aria-label={TEXT.language[lang]} className="inline-flex rounded-full border border-[#d3cfc3] bg-white p-0.5">
            {(["en", "bn"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLang(code)}
                className={`min-h-9 cursor-pointer rounded-full px-3 text-xs font-semibold sm:px-4 sm:text-sm ${lang === code ? "bg-[#183428] text-[#faf8f3]" : "text-[#4f6459]"}`}
              >
                {code === "en" ? "EN" : "বাংলা"}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} aria-label={TEXT.close[lang]} className="cursor-pointer rounded-full p-2.5 text-[#4f6459] hover:bg-[#e4e1d8]">
            <X className="size-5" aria-hidden />
          </button>
        </header>

        {/* relative: keeps visually hidden inputs inside this scroll area, so focusing one cannot push the header away. */}
        <div className="relative flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {failed && (
            <p role="alert" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
              {TEXT.serverDown[lang]}
            </p>
          )}
          {/* On a phone the simulator comes second; on a wide screen it stays beside the rest. */}
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[auto_1fr] lg:gap-6">
            <ConnectCard
              key={key}
              vault={vault}
              patientId={profile.id}
              name={name}
              status={status}
              refresh={refresh}
              onCreatePrivateVault={onCreatePrivateVault}
            />
            <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <div className="lg:sticky lg:top-0">
                <WhatsAppSimulator key={key} vault={vault} patientId={profile.id} patientName={name} reports={reports} onAnswer={refresh} />
              </div>
            </div>
            <div className="space-y-4">
              {uploads.length > 0 && (
                <Card icon={<Inbox className="size-5" aria-hidden />} title={`${TEXT.waiting[lang]} (${formatNumber(uploads.length, lang)})`} help={TEXT.waitingHelp[lang]}>
                  <ul className="mt-3 space-y-3">
                    {uploads.map((doc) => (
                      <WaitingPhoto
                        key={doc.id}
                        doc={doc}
                        onAdd={() => onAddUpload(doc)}
                        onFile={() => onFileUpload(doc)}
                        onRemove={async () => {
                          await whatsapp.removeUpload(owner, doc.id);
                          await refresh();
                        }}
                      />
                    ))}
                  </ul>
                </Card>
              )}
              <PinSetting key={key} owner={owner} required={status?.pinRequired ?? null} onChanged={refresh} />
              <Card icon={<WifiOff className="size-5" aria-hidden />} title={TEXT.offline[lang]} help={TEXT.offlineHelp[lang]} />
              <Card icon={<FileText className="size-5" aria-hidden />} title={`${TEXT.reports[lang]} (${formatNumber(reports.length, lang)})`} help={reports.length ? undefined : TEXT.noReports[lang]}>
                {reports.length > 0 && (
                  <ul className="mt-3 divide-y divide-[#e4e1d8]">
                    {reports.map((r) => (
                      <li key={r.docId} className="py-2 first:pt-0 last:pb-0">
                        <ReportLines report={r} lang={lang} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              <Card icon={<History className="size-5" aria-hidden />} title={TEXT.audit[lang]} help={status?.audit.length ? undefined : TEXT.noAudit[lang]}>
                {status !== null && status.audit.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {status.audit.slice(0, 5).map((log) => (
                      <li key={log.id} className="rounded-2xl bg-[#f4f2ec] px-3 py-2 text-xs">
                        <p className="flex flex-wrap justify-between gap-x-3 text-[#4f6459]">
                          <strong className="text-[#183428]">{log.who}</strong>
                          {new Date(log.when).toLocaleTimeString()}
                        </p>
                        <p className="mt-0.5">{log.detail}</p>
                        <AuditTags log={log} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** Who a WhatsApp entry is about and when the link it sent stops working. Nothing for other entries. */
export function AuditTags({ log }: { log: AuditLogEntry }) {
  if (!log.maskedSender && !log.tokenExpiry) return null;
  const tag = "inline-block rounded-full border border-[#e4e1d8] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4f6459]";
  return (
    <p className="mt-1 flex flex-wrap gap-1">
      {log.maskedSender && <span className={tag}>phone: {log.maskedSender}</span>}
      {log.tokenExpiry && <span className={tag}>link expires: {new Date(log.tokenExpiry).toLocaleTimeString()}</span>}
    </p>
  );
}

function Card({ icon, title, help, children }: { icon: ReactNode; title: string; help?: string; children?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e4e1d8] bg-white p-4">
      <h3 className="flex items-center gap-2 font-bold">
        {icon}
        {title}
      </h3>
      {help && <p className="mt-1 text-sm text-[#4f6459]">{help}</p>}
      {children}
    </section>
  );
}

function ReportLines({ report, lang }: { report: ReportMeta; lang: Lang }) {
  return (
    <>
      <p className="text-sm font-semibold">{report.testOrTitle}</p>
      <p className="text-xs text-[#4f6459]">
        {[formatDate(report.recordDate, lang), report.doctorName, report.hospitalOrLab].filter(Boolean).join(" · ")}
      </p>
    </>
  );
}

const PRIMARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#e3f26f] px-5 text-sm font-bold hover:bg-[#daf058] disabled:cursor-default disabled:bg-[#e4e1d8] disabled:text-[#4f6459]";
const SECONDARY =
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#183428] bg-white px-4 text-sm font-semibold hover:bg-[#efece4] disabled:cursor-default disabled:opacity-50";

/** wa.me opens the chat with a message typed in, ready to send. */
const chatLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;

/** Opens the real chat, and links or unlinks the patient's phone. */
function ConnectCard({
  vault,
  patientId,
  name,
  status,
  refresh,
  onCreatePrivateVault,
}: {
  vault: FamilyVault;
  patientId: string;
  name: string;
  status: WhatsAppStatus | null;
  refresh: () => Promise<void>;
  onCreatePrivateVault: () => void;
}) {
  const { lang } = useI18n();
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const number = status?.number ?? null;
  const link = status?.link ?? null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    await work().catch(() => setFailed(true));
    setBusy(false);
  };
  const makeCode = () => run(async () => setCode(await whatsapp.createCode(vault, patientId, lang)));
  const unlink = () =>
    run(async () => {
      await whatsapp.unlink({ vaultId: vault.vaultId, patientId });
      setCode(null);
      await refresh();
    });

  return (
    <section className="rounded-2xl border border-[#e4e1d8] bg-white p-4">
      <h3 className="flex items-center gap-2 font-bold">
        <Smartphone className="size-5" aria-hidden />
        {TEXT.phone[lang]}
      </h3>

      <div className="mt-3">
        {number ? (
          <a href={chatLink(number, "Hi CareVault")} target="_blank" rel="noopener noreferrer" className={PRIMARY}>
            {TEXT.open[lang]}
            <ExternalLink className="size-4" aria-hidden />
          </a>
        ) : (
          <button type="button" disabled className={PRIMARY}>
            {TEXT.open[lang]}
          </button>
        )}
        {status && !number && <p className="mt-2 text-sm text-[#4f6459]">{TEXT.notConnected[lang]}</p>}
        {status?.isLimitedTest && <p className="mt-2 text-sm text-[#4f6459]">{TEXT.limitedTest[lang]}</p>}
      </div>

      {link && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950">
          <p className="flex items-center gap-2 font-semibold">
            <Check className="size-4 shrink-0" aria-hidden />
            {lang === "bn" ? `ফোন ${link.maskedSender} যুক্ত আছে` : `Linked to phone ${link.maskedSender}`}
          </p>
          <button type="button" onClick={unlink} disabled={busy} className="cursor-pointer text-sm font-semibold underline underline-offset-4 disabled:opacity-50">
            {TEXT.unlink[lang]}
          </button>
        </div>
      )}

      {number && !link && vault.vaultId === SAMPLE_VAULT_ID && (
        <div className="mt-4 border-t border-[#e4e1d8] pt-4">
          <p className="text-sm text-[#4f6459]">{TEXT.sampleVault[lang]}</p>
          <button type="button" onClick={onCreatePrivateVault} className={`mt-3 ${SECONDARY}`}>
            {TEXT.makePrivate[lang]}
          </button>
        </div>
      )}

      {number && !link && vault.vaultId !== SAMPLE_VAULT_ID && (
        <div className="mt-4 border-t border-[#e4e1d8] pt-4">
          {code ? (
            <LinkCode key={code.code} code={code.code} expiresAt={code.expiresAt} number={number} busy={busy} onNewCode={makeCode} />
          ) : (
            <>
              <p className="text-sm text-[#4f6459]">
                {lang === "bn"
                  ? `এখনও কোনো ফোন যুক্ত নেই। শুধু যুক্ত ফোন থেকেই ${name}-এর রিপোর্ট চাওয়া যায়।`
                  : `No phone is linked yet. Only a linked phone can ask for ${name}'s reports.`}
              </p>
              {status?.joinText && (
                <p className="mt-3 rounded-xl bg-[#f4f2ec] px-3 py-2 text-sm">
                  {lang === "bn" ? "এটি একটি পরীক্ষামূলক নম্বর। আগে সেই ফোন থেকে এটি পাঠান: " : "This is a test number. From that phone, send this first: "}
                  <a href={chatLink(number, status.joinText)} target="_blank" rel="noopener noreferrer" className="font-mono font-semibold underline underline-offset-4">
                    {status.joinText}
                  </a>
                </p>
              )}
              <button type="button" onClick={makeCode} disabled={busy} className={`mt-3 ${SECONDARY}`}>
                {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
                {TEXT.link[lang]}
              </button>
            </>
          )}
        </div>
      )}

      {failed && (
        <p role="alert" className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm font-semibold text-red-900">
          {TEXT.failed[lang]}
        </p>
      )}
    </section>
  );
}

function LinkCode({ code, expiresAt, number, busy, onNewCode }: { code: string; expiresAt: string; number: string; busy: boolean; onNewCode: () => void }) {
  const { lang } = useI18n();
  const secondsLeft = useSecondsLeft(Date.parse(expiresAt));
  const [copied, setCopied] = useState(false);
  const message = `LINK ${code}`;

  if (secondsLeft === 0) {
    return (
      <>
        <p className="text-sm font-semibold">{TEXT.codeExpired[lang]}</p>
        <button type="button" onClick={onNewCode} disabled={busy} className={`mt-3 ${SECONDARY}`}>
          {TEXT.newCode[lang]}
        </button>
      </>
    );
  }
  return (
    <>
      <p className="text-sm">{TEXT.sendCode[lang]}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <code className="rounded-xl border border-[#d3cfc3] bg-[#f4f2ec] px-3 py-2 font-mono text-lg font-bold">{message}</code>
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(message).then(() => setCopied(true))}
          className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
        >
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? TEXT.copied[lang] : TEXT.copy[lang]}
        </button>
      </div>
      <p className="mt-2 text-sm text-[#4f6459]">
        {TEXT.codeLeft[lang]} <span className="font-mono font-semibold">{clock(secondsLeft, lang)}</span>
      </p>
      <a href={chatLink(number, message)} target="_blank" rel="noopener noreferrer" className={`mt-3 ${SECONDARY}`}>
        {TEXT.sendInWhatsApp[lang]}
        <ExternalLink className="size-4" aria-hidden />
      </a>
      <div className="mt-4 hidden items-center gap-4 sm:flex">
        <QRCodeSVG value={chatLink(number, message)} size={132} level="M" marginSize={2} fgColor="#183428" bgColor="#ffffff" />
        <p className="max-w-[12rem] text-sm text-[#4f6459]">{TEXT.scan[lang]}</p>
      </div>
    </>
  );
}

/** A photo sent over WhatsApp, for the patient or caregiver to check before it changes anything. */
function WaitingPhoto({ doc, onAdd, onFile, onRemove }: { doc: DocumentRecord; onAdd: () => void; onFile: () => void; onRemove: () => Promise<void> }) {
  const { lang } = useI18n();
  const [failed, setFailed] = useState(false);
  const { medications, labs } = doc.extractedPayload;
  return (
    <li className="rounded-2xl border border-[#e4e1d8] bg-[#faf8f3] p-3">
      <ReportLines report={reportMeta(doc)} lang={lang} />
      {doc.isSample && (
        <span className="mt-1.5 inline-block rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
          {TEXT.isSample[lang]}
        </span>
      )}
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">
        {medications.map((m, i) => (
          <li key={`m${i}`}>{[m.brandName, m.dose, m.frequency].join(" · ")}</li>
        ))}
        {labs.map((l, i) => (
          <li key={`l${i}`}>{`${l.name}: ${l.value} ${l.unit}`}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onAdd} className="min-h-10 cursor-pointer rounded-full bg-[#183428] px-4 text-xs font-semibold text-[#faf8f3] hover:bg-[#214536]">
          {TEXT.add[lang]}
        </button>
        <button type="button" onClick={onFile} className="min-h-10 cursor-pointer rounded-full border border-[#d3cfc3] bg-white px-4 text-xs font-semibold hover:bg-[#efece4]">
          {TEXT.fileOnly[lang]}
        </button>
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            onRemove().catch(() => setFailed(true));
          }}
          className="min-h-10 cursor-pointer px-2 text-xs font-semibold text-red-800 underline underline-offset-4"
        >
          {TEXT.remove[lang]}
        </button>
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-xs font-semibold text-red-800">
          {TEXT.failed[lang]}
        </p>
      )}
    </li>
  );
}
