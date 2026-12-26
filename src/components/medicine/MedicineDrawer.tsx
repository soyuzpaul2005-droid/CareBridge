"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AlertTriangle, Ban, CheckCircle2, Clock, Database, ExternalLink, Info, LoaderCircle, Pill, ShieldAlert, Square, Volume2, X } from "lucide-react";
import { DOUBLE_DOSE_RULE } from "@/data/drugKnowledgeFallback";
import type { MedicationStatus } from "@/lib/digilocker/types";
import type { Lang } from "@/lib/types";
import {
  fetchLiveDrugInfo,
  matchMedicine,
  sourceBadge,
  type LabelSection,
  type LiveDrugInfo,
  type MedicineMatch,
} from "@/services/drugInfoService";
import { useI18n } from "../LanguageProvider";
import { useReadAloud } from "./useReadAloud";

const TEXT = {
  title: { en: "Medicine Intelligence", bn: "ওষুধের তথ্য" },
  close: { en: "Close", bn: "বন্ধ করুন" },
  language: { en: "Language", bn: "ভাষা" },
  listen: { en: "Listen to this page", bn: "এই পাতাটি শুনুন" },
  stop: { en: "Stop", bn: "থামান" },
  purpose: { en: "Purpose & Effect", bn: "কী কাজ করে" },
  take: { en: "How to Take", bn: "কীভাবে খাবেন" },
  effects: { en: "Side Effects", bn: "পার্শ্বপ্রতিক্রিয়া" },
  // \u200b lets the long name wrap after the slash on a narrow tab.
  source: { en: "Source (RxNorm/\u200bopenFDA)", bn: "উৎস (RxNorm/\u200bopenFDA)" },
  whatItDoes: { en: "What it does", bn: "কী কাজ করে" },
  stopped: { en: "Your record marks this medicine as stopped or replaced. Do not take it. Follow your current prescription.", bn: "আপনার রেকর্ডে এই ওষুধটি বন্ধ বা বদলানো হয়েছে। এটি খাবেন না। এখনকার প্রেসক্রিপশন মেনে চলুন।" },
  noDirections: { en: "No directions are shown for a stopped medicine. If you took it by mistake, call your doctor or pharmacist.", bn: "বন্ধ করা ওষুধের খাওয়ার নিয়ম দেখানো হয় না। ভুল করে খেয়ে ফেললে ডাক্তার বা ফার্মাসিস্টকে ফোন করুন।" },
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
  usLabel: { en: "Official US label", bn: "আমেরিকার সরকারি লেবেল (ইংরেজিতে)" },
  usDiffers: { en: "Loaded live from openFDA. US brands, doses and uses can differ from India.", bn: "openFDA থেকে সরাসরি আনা। ভারতের ব্র্যান্ড, ডোজ ও ব্যবহার আলাদা হতে পারে।" },
  genericMissed: { en: "Ask your doctor or pharmacist what to do for this medicine.", bn: "এই ওষুধের ক্ষেত্রে কী করবেন, ডাক্তার বা ফার্মাসিস্টকে জিজ্ঞেস করুন।" },
  genericStop: { en: "Do not stop a prescribed medicine suddenly without asking your doctor.", bn: "ডাক্তারকে না জিজ্ঞেস করে প্রেসক্রিপশনের ওষুধ হঠাৎ বন্ধ করবেন না।" },
  paracetamol: { en: "It also contains paracetamol. Do not take other paracetamol medicines with it, such as Crocin, Calpol, Dolo or cold remedies. Too much can damage the liver.", bn: "এতে প্যারাসিটামলও আছে। এর সঙ্গে ক্রোসিন, ক্যালপল, ডোলো বা সর্দির ওষুধের মতো অন্য প্যারাসিটামল খাবেন না। বেশি হলে লিভারের ক্ষতি হতে পারে।" },
  checking: { en: "Checking openFDA and RxNorm…", bn: "openFDA ও RxNorm দেখা হচ্ছে…" },
  srcCard: { en: "The simple text in this guide is a general summary written for CareVault and stored in the app. A doctor has not reviewed it, and it is not a prescription.", bn: "এই গাইডের সহজ লেখাটি CareVault-এর জন্য লেখা সাধারণ সারাংশ, যা অ্যাপেই রাখা আছে। কোনো ডাক্তার এটি যাচাই করেননি, এবং এটি প্রেসক্রিপশন নয়।" },
  stepRxNorm: { en: "1. RxNorm: standard name and id", bn: "১. RxNorm: প্রমাণ নাম ও আইডি" },
  stepFda: { en: "2. openFDA: official US label", bn: "২. openFDA: আমেরিকার সরকারি লেবেল" },
  usName: { en: "US name", bn: "আমেরিকায় নাম" },
  rxNormNone: { en: "RxNorm does not list this name.", bn: "RxNorm-এ এই নামটি নেই।" },
  rxNormOffline: { en: "RxNorm could not be reached.", bn: "RxNorm-এর সঙ্গে যোগাযোগ করা যায়নি।" },
  savedId: { en: "Id saved in the app:", bn: "অ্যাপে রাখা আইডি:" },
  fdaNone: { en: "openFDA only covers medicines sold in the US, and has no label for this one.", bn: "openFDA-তে শুধু আমেরিকায় বিক্রি হওয়া ওষুধ থাকে। এই ওষুধের লেবেল সেখানে নেই।" },
  fdaOffline: { en: "openFDA could not be reached, so its label is not shown.", bn: "openFDA-র সঙ্গে যোগাযোগ করা যায়নি, তাই লেবেল দেখানো হচ্ছে না।" },
  retry: { en: "Try again", bn: "আবার চেষ্টা করুন" },
  openLabel: { en: "Read the full label on DailyMed", bn: "DailyMed-এ পুরো লেবেল পড়ুন" },
  unsupported: { en: "This browser cannot read aloud. Please read the rules below.", bn: "এই ব্রাউজারে পড়ে শোনানো যায় না। নিচের নিয়মগুলো পড়ে নিন।" },
  noBengaliVoice: { en: "This device has no Bengali voice, so it is reading in English.", bn: "এই ডিভাইসে বাংলা ভয়েস নেই, তাই ইংরেজিতে পড়া হচ্ছে।" },
  failed: { en: "The readout could not play. Please read the rules below.", bn: "পড়ে শোনানো গেল না। নিচের নিয়মগুলো পড়ে নিন।" },
} satisfies Record<string, Record<Lang, string>>;

const TABS = ["purpose", "take", "effects", "source"] as const;
type Tab = (typeof TABS)[number];

export interface MedicineRef {
  genericName: string;
  brandName?: string;
  dose?: string;
  /** The guide of a stopped or superseded medicine says not to take it. */
  status?: MedicationStatus;
}

interface OpenMedicine {
  /** As written on the prescription. */
  shownName: string;
  dose?: string;
  stopped: boolean;
  match: MedicineMatch;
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
  const [tab, setTab] = useState<Tab>("purpose");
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
      setMedicine({
        shownName: m.brandName || m.genericName,
        dose: m.dose,
        stopped: m.status !== undefined && m.status !== "active",
        match,
      });
      setTab("purpose");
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

  const script = useMemo(() => (medicine ? spokenPage(medicine, tab) : null), [medicine, tab]);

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
            <TabBar tab={tab} setTab={(t) => { stop(); setTab(t); }} lang={lang} />
            <div
              role="tabpanel"
              id="medicine-panel"
              aria-labelledby={`medicine-tab-${tab}`}
              tabIndex={0}
              className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5 text-[15px] leading-relaxed"
            >
              {script && (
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
              <Panel tab={tab} medicine={medicine} live={live} lang={lang} onRetry={() => lookUp(medicine.match.generic)} />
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
        <p className="mr-auto text-[11px] font-semibold tracking-[0.14em] text-[#4f6459] uppercase">{TEXT.title[lang]}</p>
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
          <Badge match={match} live={live} lang={lang} />
        </div>
      </div>
      {medicine.stopped && (
        <p className="mt-3 flex gap-2 rounded-2xl border border-l-4 border-red-600 bg-red-50 p-3 text-sm font-semibold text-red-950">
          <Ban className="mt-0.5 size-4 shrink-0" aria-hidden />
          {TEXT.stopped[lang]}
        </p>
      )}
    </header>
  );
}

/** Everything on one tab, as sentences to read aloud. Null when there is nothing in plain language. */
function spokenPage({ match, stopped }: OpenMedicine, tab: Tab): Record<Lang, string[]> | null {
  const { card } = match;
  if (!card || tab === "source") return null;
  const read = (l: Lang) => {
    const end = l === "bn" ? "।" : ".";
    const page = {
      purpose: [card.purpose[l]],
      take: stopped
        ? [TEXT.noDirections[l]]
        : [
            ...card.howToTake[l],
            ...(match.alsoContains.includes("paracetamol") ? [TEXT.paracetamol[l]] : []),
            card.missedDoseRule[l],
            DOUBLE_DOSE_RULE[l],
            card.stoppingRule[l],
          ],
      effects: [
        `${TEXT.redFlag[l]}${end}`,
        ...card.redFlagSymptoms[l].map((x) => `${x}${end}`),
        TEXT.emergency[l],
        `${TEXT.common[l]}${end}`,
        ...card.commonSideEffects[l].map((x) => `${x}${end}`),
      ],
    }[tab];
    return [`${card.name[l]}${end}`, ...(stopped ? [TEXT.stopped[l]] : []), ...page];
  };
  return { en: read("en"), bn: read("bn") };
}

const BADGE_STYLE = {
  live: "border-emerald-300 bg-emerald-50 text-emerald-900",
  cache: "border-[#d3cfc3] bg-white text-[#364f42]",
  no_label: "border-amber-300 bg-amber-50 text-amber-950",
  offline: "border-amber-300 bg-amber-50 text-amber-950",
};

function Badge({ match, live, lang }: { match: MedicineMatch; live: LiveDrugInfo | null; lang: Lang }) {
  const badge = live && sourceBadge(match.card, live, lang);
  const Icon = !badge ? LoaderCircle : badge.kind === "live" ? CheckCircle2 : badge.kind === "cache" ? Database : Info;
  return (
    <span role="status" className="block">
      <span className={`mt-2 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${badge ? BADGE_STYLE[badge.kind] : "border-[#d3cfc3] bg-white text-[#4f6459]"}`}>
        <Icon className={`size-3.5 shrink-0 ${badge ? "" : "animate-spin"}`} aria-hidden /> {badge?.text ?? TEXT.checking[lang]}
      </span>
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
    <div role="tablist" aria-label={TEXT.title[lang]} onKeyDown={onKeyDown} className="grid grid-cols-[1.1fr_1fr_1fr_1.3fr] border-b border-[#d3cfc3] bg-white">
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

/** What the official label says, in its own words. Folded away when there is a plain-language card. */
function OfficialLabel({ sections, open, lang }: { sections?: LabelSection[]; open: boolean; lang: Lang }) {
  if (!sections?.length) return null;
  return (
    <section className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
      <h3 className="font-bold">{TEXT.usLabel[lang]}</h3>
      <p className="text-sm text-[#4f6459]">{TEXT.usDiffers[lang]}</p>
      {sections.map((s) => (
        <details key={s.field} open={open} className="rounded-xl border border-[#e4e1d8] bg-white p-3">
          <summary className="cursor-pointer font-mono text-xs font-bold">{s.field}</summary>
          <p lang="en" className="mt-2 max-h-64 overflow-y-auto text-sm">{s.text}</p>
        </details>
      ))}
    </section>
  );
}

function Panel({ tab, medicine, live, lang, onRetry }: { tab: Tab; medicine: OpenMedicine; live: LiveDrugInfo | null; lang: Lang; onRetry: () => void }) {
  const { match, stopped } = medicine;
  const { card } = match;
  const label = live?.label.status === "found" ? live.label.value : undefined;
  if (tab === "source") return <SourcePanel match={match} live={live} lang={lang} onRetry={onRetry} />;

  const noCard = !card && (
    <Box tone="warn" icon={<Info className="size-5" aria-hidden />} title={match.generic}>{TEXT.noCard[lang]}</Box>
  );
  const alsoContains = match.alsoContains.length > 0 && (
    <Box tone="warn" icon={<AlertTriangle className="size-5" aria-hidden />} title={`+ ${match.alsoContains.join(", ")}`}>
      {match.alsoContains.includes("paracetamol")
        ? TEXT.paracetamol[lang]
        : lang === "bn"
          ? `এতে ${match.alsoContains.join(", ")}-ও আছে। এই গাইড শুধু ${card?.name.bn ?? match.generic} সম্পর্কে।`
          : `This tablet also contains ${match.alsoContains.join(", ")}. This guide only covers ${card?.name.en ?? match.generic}.`}
    </Box>
  );

  if (tab === "purpose") {
    return (
      <>
        {card ? (
          <Box icon={<Info className="size-5" aria-hidden />} title={TEXT.whatItDoes[lang]}>{card.purpose[lang]}</Box>
        ) : (
          noCard
        )}
        {alsoContains}
        <OfficialLabel sections={label?.purpose} open={!card} lang={lang} />
      </>
    );
  }

  if (tab === "take") {
    if (stopped) return <Box icon={<Ban className="size-5" aria-hidden />} title={TEXT.take[lang]}>{TEXT.noDirections[lang]}</Box>;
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
          noCard
        )}
        {alsoContains}
        <p className="text-sm text-[#4f6459]">{TEXT.yourDose[lang]}</p>
        <Box icon={<Clock className="size-5" aria-hidden />} title={TEXT.missed[lang]}>{card?.missedDoseRule[lang] ?? TEXT.genericMissed[lang]}</Box>
        <Box tone="warn" icon={<Ban className="size-5" aria-hidden />} title={TEXT.double[lang]}>{DOUBLE_DOSE_RULE[lang]}</Box>
        <Box tone="danger" icon={<AlertTriangle className="size-5" aria-hidden />} title={TEXT.stopping[lang]}>{card?.stoppingRule[lang] ?? TEXT.genericStop[lang]}</Box>
        <Box icon={<ShieldAlert className="size-5" aria-hidden />} title={TEXT.tooMuch[lang]}>{TEXT.tooMuchRule[lang]}</Box>
        <OfficialLabel sections={label && [...label.howToTake, ...label.interactions]} open={!card} lang={lang} />
      </>
    );
  }

  return (
    <>
      <Box tone="danger" icon={<ShieldAlert className="size-5" aria-hidden />} title={TEXT.redFlag[lang]}>
        {card ? <Bullets items={card.redFlagSymptoms[lang]} /> : <p>{TEXT.noCard[lang]}</p>}
        <p className="mt-3 font-bold">{TEXT.emergency[lang]}</p>
      </Box>
      {card && (
        <Box icon={<Info className="size-5" aria-hidden />} title={TEXT.common[lang]}>
          <Bullets items={card.commonSideEffects[lang]} />
          <p className="mt-3 text-sm text-[#4f6459]">{TEXT.commonHelp[lang]}</p>
        </Box>
      )}
      <OfficialLabel sections={label && [...label.redFlags, ...label.sideEffects]} open={!card} lang={lang} />
    </>
  );
}

function SourcePanel({ match, live, lang, onRetry }: { match: MedicineMatch; live: LiveDrugInfo | null; lang: Lang; onRetry: () => void }) {
  if (!live) return <p className="text-sm">{TEXT.checking[lang]}</p>;
  const { rxNorm, label } = live;
  const link = "inline-flex items-center gap-1.5 text-sm font-semibold underline underline-offset-4";
  return (
    <>
      <Box icon={<Database className="size-5" aria-hidden />} title={TEXT.stepRxNorm[lang]}>
        {rxNorm.status === "found" ? (
          <>
            <p>
              RxCUI <code className="font-mono font-bold">{rxNorm.value.rxcui}</code> · {TEXT.usName[lang]}: {rxNorm.value.usName}
            </p>
            <a href={`https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm=${encodeURIComponent(rxNorm.value.rxcui)}`} target="_blank" rel="noreferrer" className={`mt-2 ${link}`}>
              RxNav
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </>
        ) : (
          <p>
            {rxNorm.status === "not_found" ? TEXT.rxNormNone[lang] : TEXT.rxNormOffline[lang]}
            {match.card && ` ${TEXT.savedId[lang]} RxCUI ${match.card.rxcui}.`}
          </p>
        )}
      </Box>
      <Box icon={<Database className="size-5" aria-hidden />} title={TEXT.stepFda[lang]}>
        {label.status === "found" ? (
          <>
            <p lang="en">{[label.value.genericName, label.value.manufacturer, label.value.effectiveDate].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 text-sm text-[#4f6459]">{TEXT.usDiffers[lang]}</p>
            {label.value.url && (
              <a href={label.value.url} target="_blank" rel="noreferrer" className={`mt-2 ${link}`}>
                {TEXT.openLabel[lang]}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </>
        ) : (
          <p>{label.status === "not_found" ? TEXT.fdaNone[lang] : TEXT.fdaOffline[lang]}</p>
        )}
      </Box>
      {(rxNorm.status === "offline" || label.status === "offline") && (
        <button type="button" onClick={onRetry} className="min-h-10 cursor-pointer rounded-full border border-[#183428] bg-white px-4 text-sm font-semibold hover:bg-[#efece4]">
          {TEXT.retry[lang]}
        </button>
      )}
      {match.card && <p className="rounded-2xl border border-[#e4e1d8] bg-white p-4 text-sm">{TEXT.srcCard[lang]}</p>}
    </>
  );
}
