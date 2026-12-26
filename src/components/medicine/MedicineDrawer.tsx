"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AlertTriangle, Ban, CheckCircle2, Clock, ExternalLink, Info, LoaderCircle, Pill, ShieldAlert, Square, Volume2, WifiOff, X } from "lucide-react";
import { DOUBLE_DOSE_RULE } from "@/data/drugKnowledgeFallback";
import type { Lang } from "@/lib/types";
import { fetchLiveDrugInfo, matchMedicine, type FdaLabel, type LiveDrugInfo, type MedicineMatch } from "@/services/drugInfoService";
import { useI18n } from "../LanguageProvider";
import { useReadAloud } from "./useReadAloud";

const TEXT = {
  title: { en: "Medicine guide", bn: "ওষুধের তথ্য" },
  close: { en: "Close", bn: "বন্ধ করুন" },
  language: { en: "Language", bn: "ভাষা" },
  purpose: { en: "What it does", bn: "কী কাজ করে" },
  listen: { en: "Listen to the rules", bn: "নিয়ম শুনুন" },
  stop: { en: "Stop", bn: "থামান" },
  take: { en: "How to Take", bn: "কীভাবে খাবেন" },
  effects: { en: "Side Effects", bn: "পার্শ্বপ্রতিক্রিয়া" },
  todo: { en: "What To Do", bn: "কী করবেন" },
  source: { en: "Source / API", bn: "উৎস / API" },
  yourDose: { en: "Your prescribed dose and timing come first. If this guide differs, ask your doctor.", bn: "আপনার প্রেসক্রিপশনের ডোজ ও সময়ই আগে মানবেন। এখানে আলাদা কিছু থাকলে ডাক্তারকে জিজ্ঞেস করুন।" },
  common: { en: "Common, usually mild", bn: "সাধারণ, বেশিরভাগ হালকা" },
  commonHelp: { en: "Tell your doctor if these bother you or do not go away.", bn: "এগুলো কষ্ট দিলে বা না কমলে ডাক্তারকে জানান।" },
  redFlag: { en: "See a doctor immediately", bn: "সঙ্গে সঙ্গে ডাক্তার দেখান" },
  emergency: { en: "In an emergency, call 112.", bn: "জরুরি অবস্থায় ১১২ নম্বরে ফোন করুন।" },
  missed: { en: "If you miss a dose", bn: "ডোজ বাদ পড়লে" },
  double: { en: "Do not double up", bn: "দ্বিগুণ ডোজ নয়" },
  stopping: { en: "Before you stop taking it", bn: "ওষুধ বন্ধ করার আগে" },
  tooMuch: { en: "If you took too much", bn: "বেশি খেয়ে ফেললে" },
  tooMuchRule: { en: "Call your doctor or go to the nearest hospital, even if you feel well. Take the strip with you.", bn: "ভালো লাগলেও ডাক্তারকে ফোন করুন বা কাছের হাসপাতালে যান। ওষুধের পাতা সঙ্গে নিন।" },
  noCard: { en: "CareVault has no plain-language card for this medicine yet. Ask your doctor or pharmacist how to take it.", bn: "এই ওষুধের সহজ ভাষার কার্ড এখনও CareVault-এ নেই। কীভাবে খাবেন তা ডাক্তার বা ফার্মাসিস্টকে জিজ্ঞেস করুন।" },
  labelBelow: { en: "From the official US label:", bn: "আমেরিকার সরকারি লেবেল থেকে (ইংরেজিতে):" },
  genericMissed: { en: "Ask your doctor or pharmacist what to do for this medicine.", bn: "এই ওষুধের ক্ষেত্রে কী করবেন, ডাক্তার বা ফার্মাসিস্টকে জিজ্ঞেস করুন।" },
  genericStop: { en: "Do not stop a prescribed medicine suddenly without asking your doctor.", bn: "ডাক্তারকে না জিজ্ঞেস করে প্রেসক্রিপশনের ওষুধ হঠাৎ বন্ধ করবেন না।" },
  paracetamol: { en: "It also contains paracetamol. Do not take other paracetamol medicines with it, such as Crocin, Calpol, Dolo or cold remedies. Too much can damage the liver.", bn: "এতে প্যারাসিটামলও আছে। এর সঙ্গে ক্রোসিন, ক্যালপল, ডোলো বা সর্দির ওষুধের মতো অন্য প্যারাসিটামল খাবেন না। বেশি হলে লিভারের ক্ষতি হতে পারে।" },
  checking: { en: "Checking openFDA and RxNorm…", bn: "openFDA ও RxNorm দেখা হচ্ছে…" },
  badgeLive: { en: "openFDA label found", bn: "openFDA লেবেল পাওয়া গেছে" },
  badgeNone: { en: "No openFDA label", bn: "openFDA-তে লেবেল নেই" },
  badgeOffline: { en: "Offline guide", bn: "অফলাইন তথ্য" },
  srcCard: { en: "The simple text in this guide is a general summary written for CareVault and stored in the app. A doctor has not reviewed it, and it is not a prescription.", bn: "এই গাইডের সহজ লেখাটি CareVault-এর জন্য লেখা সাধারণ সারাংশ, যা অ্যাপেই রাখা আছে। কোনো ডাক্তার এটি যাচাই করেননি, এবং এটি প্রেসক্রিপশন নয়।" },
  srcLive: { en: "Below is the official US label, loaded live so you can compare. US brands, doses and uses can differ from India.", bn: "নিচে আমেরিকার সরকারি লেবেল সরাসরি আনা হয়েছে, যাতে মিলিয়ে দেখা যায়। ভারতের ব্র্যান্ড, ডোজ ও ব্যবহার আলাদা হতে পারে। লেবেলটি ইংরেজিতে।" },
  srcNone: { en: "openFDA only covers medicines sold in the US, and has no single-ingredient oral label for this one.", bn: "openFDA-তে শুধু আমেরিকায় বিক্রি হওয়া ওষুধ থাকে। এই ওষুধের আলাদা লেবেল সেখানে নেই।" },
  srcOffline: { en: "openFDA could not be reached, so its label is not shown. The guide stored in the app still works.", bn: "openFDA-র সঙ্গে যোগাযোগ করা যায়নি, তাই লেবেল দেখানো হচ্ছে না। অ্যাপে রাখা তথ্য দেখা যাবে।" },
  retry: { en: "Try again", bn: "আবার চেষ্টা করুন" },
  saved: { en: "saved in app", bn: "অ্যাপে রাখা" },
  live: { en: "live", bn: "লাইভ" },
  notAvailable: { en: "not available", bn: "পাওয়া যায়নি" },
  openLabel: { en: "Read the full label on DailyMed", bn: "DailyMed-এ পুরো লেবেল পড়ুন" },
  unsupported: { en: "This browser cannot read aloud. Please read the rules below.", bn: "এই ব্রাউজারে পড়ে শোনানো যায় না। নিচের নিয়মগুলো পড়ে নিন।" },
  noBengaliVoice: { en: "This device has no Bengali voice, so it is reading in English.", bn: "এই ডিভাইসে বাংলা ভয়েস নেই, তাই ইংরেজিতে পড়া হচ্ছে।" },
  failed: { en: "The readout could not play. Please read the rules below.", bn: "পড়ে শোনানো গেল না। নিচের নিয়মগুলো পড়ে নিন।" },
} satisfies Record<string, Record<Lang, string>>;

const TABS = ["take", "effects", "todo", "source"] as const;
type Tab = (typeof TABS)[number];

interface OpenMedicine {
  /** As written on the prescription. */
  shownName: string;
  dose?: string;
  match: MedicineMatch;
}

export interface MedicineRef {
  genericName: string;
  brandName?: string;
  dose?: string;
}

const DrawerContext = createContext<((medicine: MedicineRef) => void) | null>(null);

function useOpenMedicine() {
  const open = useContext(DrawerContext);
  if (!open) throw new Error("MedicineButton must be used inside <MedicineDrawerProvider>");
  return open;
}

/** A medicine's name that opens its guide. Keeps the text style of wherever it is placed. */
export function MedicineButton({ medicine, children }: { medicine: MedicineRef; children: ReactNode }) {
  const open = useOpenMedicine();
  const { lang } = useI18n();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      title={TEXT.title[lang]}
      onClick={() => open(medicine)}
      className="inline cursor-pointer rounded text-left underline decoration-dotted decoration-1 underline-offset-4 hover:decoration-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#183428]"
    >
      {children}
      <Info className="ml-1 inline size-3.5 align-[-2px] opacity-70" aria-hidden />
    </button>
  );
}

export function MedicineDrawerProvider({ children }: { children: ReactNode }) {
  const { lang, setLang } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [medicine, setMedicine] = useState<OpenMedicine | null>(null);
  const [live, setLive] = useState<LiveDrugInfo | null>(null);
  const [tab, setTab] = useState<Tab>("take");
  const request = useRef(0);
  const voice = useReadAloud();
  const { prepare, stop } = voice;

  const lookUp = useCallback((generic: string) => {
    const id = ++request.current;
    setLive(null);
    void fetchLiveDrugInfo(generic).then((info) => {
      if (request.current === id) setLive(info);
    });
  }, []);

  const open = useCallback(
    (m: MedicineRef) => {
      const match = matchMedicine(m.genericName);
      setMedicine({ shownName: m.brandName || m.genericName, dose: m.dose, match });
      setTab("take");
      prepare();
      lookUp(match.generic);
    },
    [lookUp, prepare],
  );

  const close = () => {
    stop();
    request.current += 1;
    setMedicine(null);
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (medicine && !dialog.open) dialog.showModal();
    if (!medicine && dialog.open) dialog.close();
  }, [medicine]);

  const script = useMemo<Record<Lang, string[]> | null>(() => {
    const m = medicine?.match;
    if (!m?.card) return null;
    const { card } = m;
    const read = (l: Lang) => [
      `${card.name[l]}${l === "bn" ? "।" : "."}`,
      ...card.howToTake[l],
      ...(m.alsoContains.includes("paracetamol") ? [TEXT.paracetamol[l]] : []),
      card.missedDoseRule[l],
      DOUBLE_DOSE_RULE[l],
      card.stoppingRule[l],
    ];
    return { en: read("en"), bn: read("bn") };
  }, [medicine]);

  return (
    <DrawerContext.Provider value={open}>
      {children}
      <dialog
        ref={ref}
        data-lenis-prevent
        aria-labelledby="medicine-drawer-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
        className="m-0 ml-auto h-dvh max-h-none w-full max-w-[32rem] overflow-hidden border-l border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
      >
        {medicine && (
          <div className="flex h-full flex-col">
            <DrawerHeader medicine={medicine} live={live} lang={lang} setLang={(l) => { stop(); setLang(l); }} onClose={close} />
            <TabBar tab={tab} setTab={setTab} lang={lang} />
            <div
              role="tabpanel"
              id="medicine-panel"
              aria-labelledby={`medicine-tab-${tab}`}
              tabIndex={0}
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-[15px] leading-relaxed"
            >
              {tab === "take" && script && (
                <div>
                  <button
                    type="button"
                    onClick={() => (voice.speaking ? stop() : voice.speak(script, lang))}
                    className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#e3f26f] px-5 py-3 text-base font-bold text-[#183428] hover:bg-[#daf058]"
                  >
                    {voice.speaking ? <Square className="size-5" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}
                    {voice.speaking ? TEXT.stop[lang] : TEXT.listen[lang]}
                  </button>
                  {voice.problem && (
                    <p role="status" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                      {TEXT[voice.problem][lang]}
                    </p>
                  )}
                </div>
              )}
              <Panel tab={tab} match={medicine.match} live={live} lang={lang} onRetry={() => lookUp(medicine.match.generic)} />
            </div>
          </div>
        )}
      </dialog>
    </DrawerContext.Provider>
  );
}

function DrawerHeader({ medicine, live, lang, setLang, onClose }: { medicine: OpenMedicine; live: LiveDrugInfo | null; lang: Lang; setLang: (l: Lang) => void; onClose: () => void }) {
  const { match, shownName, dose } = medicine;
  const generic = match.card?.name[lang] ?? match.generic;
  return (
    <header className="border-b border-[#e4e1d8] bg-[#f4f2ec] p-5">
      <div className="flex items-center justify-between gap-3">
        <div role="group" aria-label={TEXT.language[lang]} className="inline-flex rounded-full border border-[#d3cfc3] bg-white p-0.5">
          {(["en", "bn"] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={lang === code}
              onClick={() => setLang(code)}
              className={`min-h-9 cursor-pointer rounded-full px-4 text-sm font-semibold ${lang === code ? "bg-[#183428] text-[#faf8f3]" : "text-[#4f6459]"}`}
            >
              {code === "en" ? "EN" : "বাংলা"}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose} aria-label={TEXT.close[lang]} className="cursor-pointer rounded-full p-2.5 text-[#4f6459] hover:bg-[#e4e1d8]">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="mt-4 flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[#183428] text-[#e3f26f]">
          <Pill className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="medicine-drawer-title" className="text-xl leading-tight font-bold [overflow-wrap:anywhere]">
            {shownName}
            {dose && !shownName.includes(dose) && <span className="font-semibold text-[#4f6459]"> · {dose}</span>}
          </h2>
          <p className="text-sm text-[#4f6459] capitalize">{[generic, ...match.alsoContains].join(" + ")}</p>
          <SourceBadge live={live} lang={lang} />
        </div>
      </div>
      {match.card && (
        <p className="mt-3 text-[15px] leading-relaxed">
          <strong>{TEXT.purpose[lang]}: </strong>
          {match.card.purpose[lang]}
        </p>
      )}
    </header>
  );
}

function SourceBadge({ live, lang }: { live: LiveDrugInfo | null; lang: Lang }) {
  const base = "mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold";
  return (
    <span role="status" className="block">
      {!live ? (
        <span className={`${base} border-[#d3cfc3] bg-white text-[#4f6459]`}>
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> {TEXT.checking[lang]}
        </span>
      ) : live.label.status === "found" ? (
        <span className={`${base} border-emerald-300 bg-emerald-50 text-emerald-900`}>
          <CheckCircle2 className="size-3.5" aria-hidden /> {TEXT.badgeLive[lang]}
        </span>
      ) : live.label.status === "not_found" ? (
        <span className={`${base} border-[#d3cfc3] bg-white text-[#364f42]`}>
          <Info className="size-3.5" aria-hidden /> {TEXT.badgeNone[lang]}
        </span>
      ) : (
        <span className={`${base} border-amber-300 bg-amber-50 text-amber-950`}>
          <WifiOff className="size-3.5" aria-hidden /> {TEXT.badgeOffline[lang]}
        </span>
      )}
    </span>
  );
}

function TabBar({ tab, setTab, lang }: { tab: Tab; setTab: (t: Tab) => void; lang: Lang }) {
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`medicine-tab-${next}`)?.focus();
  }
  return (
    <div role="tablist" aria-label={TEXT.title[lang]} onKeyDown={onKeyDown} className="grid grid-cols-4 border-b border-[#d3cfc3] bg-white">
      {TABS.map((id) => (
        <button
          key={id}
          id={`medicine-tab-${id}`}
          type="button"
          role="tab"
          aria-selected={tab === id}
          aria-controls="medicine-panel"
          tabIndex={tab === id ? 0 : -1}
          onClick={() => setTab(id)}
          className={`min-h-12 cursor-pointer px-1 py-2 text-xs leading-tight font-bold sm:text-sm ${tab === id ? "bg-[#183428] text-white" : "text-[#183428] hover:bg-[#efece4]"}`}
        >
          {TEXT[id][lang]}
        </button>
      ))}
    </div>
  );
}

function Box({ tone = "plain", icon, title, children }: { tone?: "plain" | "danger" | "warn"; icon: ReactNode; title: string; children: ReactNode }) {
  const tones = {
    plain: "border-[#e4e1d8] bg-white",
    danger: "border-red-600 bg-red-50 text-red-950",
    warn: "border-amber-500 bg-amber-50 text-amber-950",
  };
  return (
    <section className={`rounded-2xl border p-4 ${tones[tone]} ${tone === "plain" ? "" : "border-l-4"}`}>
      <h3 className="mb-1.5 flex items-center gap-2 font-bold">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** Official label text, shown in place of the card when CareVault has none. */
function LabelText({ text, lang }: { text?: string; lang: Lang }) {
  if (!text) return null;
  return (
    <section className="rounded-2xl border border-[#e4e1d8] bg-white p-4">
      <h3 className="mb-1.5 font-bold">{TEXT.labelBelow[lang]}</h3>
      <p lang="en" className="max-h-64 overflow-y-auto text-sm">{text}</p>
    </section>
  );
}

function Panel({ tab, match, live, lang, onRetry }: { tab: Tab; match: MedicineMatch; live: LiveDrugInfo | null; lang: Lang; onRetry: () => void }) {
  const { card } = match;
  const label = live?.label.status === "found" ? live.label.value : undefined;
  if (tab === "source") return <SourcePanel match={match} live={live} label={label} lang={lang} onRetry={onRetry} />;

  if (tab === "take") {
    return (
      <>
        {card ? (
          <ol className="space-y-2.5">
            {card.howToTake[lang].map((rule, i) => (
              <li key={rule} className="flex gap-3 rounded-2xl border border-[#e4e1d8] bg-white p-3.5">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#183428] text-sm font-bold text-white" aria-hidden>
                  {(i + 1).toLocaleString(lang === "bn" ? "bn-IN" : "en-IN")}
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <Box tone="warn" icon={<Info className="size-5" aria-hidden />} title={match.generic}>{TEXT.noCard[lang]}</Box>
            <LabelText text={label?.dosage} lang={lang} />
          </>
        )}
        {match.alsoContains.length > 0 && (
          <Box tone="warn" icon={<AlertTriangle className="size-5" aria-hidden />} title={`+ ${match.alsoContains.join(", ")}`}>
            {match.alsoContains.includes("paracetamol")
              ? TEXT.paracetamol[lang]
              : lang === "bn"
                ? `এতে ${match.alsoContains.join(", ")}-ও আছে। এই গাইড শুধু ${card?.name.bn ?? match.generic} সম্পর্কে।`
                : `This tablet also contains ${match.alsoContains.join(", ")}. This guide only covers ${card?.name.en ?? match.generic}.`}
          </Box>
        )}
        <p className="text-sm text-[#4f6459]">{TEXT.yourDose[lang]}</p>
      </>
    );
  }

  if (tab === "effects") {
    return (
      <>
        <Box tone="danger" icon={<ShieldAlert className="size-5" aria-hidden />} title={TEXT.redFlag[lang]}>
          {card ? <Bullets items={card.redFlagSymptoms[lang]} /> : <p>{TEXT.noCard[lang]}</p>}
          <p className="mt-3 font-bold">{TEXT.emergency[lang]}</p>
        </Box>
        {card ? (
          <Box icon={<Info className="size-5" aria-hidden />} title={TEXT.common[lang]}>
            <Bullets items={card.commonSideEffects[lang]} />
            <p className="mt-3 text-sm text-[#4f6459]">{TEXT.commonHelp[lang]}</p>
          </Box>
        ) : (
          <LabelText text={label?.adverseReactions ?? label?.warnings} lang={lang} />
        )}
      </>
    );
  }

  return (
    <>
      <Box icon={<Clock className="size-5" aria-hidden />} title={TEXT.missed[lang]}>{card?.missedDoseRule[lang] ?? TEXT.genericMissed[lang]}</Box>
      <Box tone="warn" icon={<Ban className="size-5" aria-hidden />} title={TEXT.double[lang]}>{DOUBLE_DOSE_RULE[lang]}</Box>
      <Box tone="danger" icon={<AlertTriangle className="size-5" aria-hidden />} title={TEXT.stopping[lang]}>{card?.stoppingRule[lang] ?? TEXT.genericStop[lang]}</Box>
      <Box icon={<ShieldAlert className="size-5" aria-hidden />} title={TEXT.tooMuch[lang]}>{TEXT.tooMuchRule[lang]}</Box>
    </>
  );
}

function SourcePanel({ match, live, label, lang, onRetry }: { match: MedicineMatch; live: LiveDrugInfo | null; label?: FdaLabel; lang: Lang; onRetry: () => void }) {
  const liveRx = live?.rxcui.status === "found" ? live.rxcui.value : undefined;
  const rxcui = liveRx ?? match.card?.rxcui;
  const offline = live && (live.label.status === "offline" || (live.rxcui.status === "offline" && !rxcui));
  const sections: Array<[string, string | undefined]> = label
    ? [
        ["indications_and_usage", label.indications],
        ["dosage_and_administration", label.dosage],
        ["adverse_reactions", label.adverseReactions],
        ["warnings", label.warnings],
      ]
    : [];
  return (
    <>
      {match.card && <p className="rounded-2xl border border-[#e4e1d8] bg-white p-4 text-sm">{TEXT.srcCard[lang]}</p>}
      <p className="text-sm">
        <strong>RxNorm RxCUI: </strong>
        {rxcui ? (
          <>
            <code className="font-mono">{rxcui}</code> ({liveRx ? TEXT.live[lang] : TEXT.saved[lang]})
          </>
        ) : live ? (
          TEXT.notAvailable[lang]
        ) : (
          "…"
        )}
      </p>
      <p className="text-sm">
        {!live ? TEXT.checking[lang] : label ? TEXT.srcLive[lang] : live.label.status === "not_found" ? TEXT.srcNone[lang] : TEXT.srcOffline[lang]}
      </p>
      {offline && (
        <button type="button" onClick={onRetry} className="min-h-10 cursor-pointer rounded-full border border-[#183428] bg-white px-4 text-sm font-semibold hover:bg-[#efece4]">
          {TEXT.retry[lang]}
        </button>
      )}
      {label && (
        <div lang="en" className="space-y-2">
          <p className="text-sm font-semibold">
            {[label.genericName, label.manufacturer, label.effectiveDate].filter(Boolean).join(" · ")}
          </p>
          {sections.map(([name, text]) =>
            text ? (
              <details key={name} className="rounded-2xl border border-[#e4e1d8] bg-white p-3.5">
                <summary className="cursor-pointer font-mono text-xs font-bold">{name}</summary>
                <p className="mt-2 max-h-72 overflow-y-auto text-sm">{text}</p>
              </details>
            ) : null,
          )}
        </div>
      )}
      {label?.url && (
        <a href={label.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
          {TEXT.openLabel[lang]}
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
    </>
  );
}
