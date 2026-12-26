"use client";

import { Fragment, useState } from "react";
import { Moon, Square, Sun, Sunrise, Volume2 } from "lucide-react";
import { MedicineButton } from "@/components/medicine/MedicineDrawer";
import type { LivingHealthStatus, MedicationEntry, MedicationTiming } from "@/lib/digilocker/types";

interface PillScheduleCardProps {
  healthStatus: LivingHealthStatus;
  lang: "en" | "bn";
  onVoicePlayed?: (detail: string) => void;
}

const SLOTS: Array<{
  key: "morning" | "afternoon" | "night";
  labelEn: string;
  labelBn: string;
  icon: typeof Sunrise;
}> = [
  { key: "morning", labelEn: "Morning", labelBn: "সকাল", icon: Sunrise },
  { key: "afternoon", labelEn: "Afternoon", labelBn: "দুপুর", icon: Sun },
  { key: "night", labelEn: "Night", labelBn: "রাত", icon: Moon },
];

function foodLabel(timing: MedicationTiming[], lang: "en" | "bn"): string {
  if (timing.includes("before-food")) {
    return lang === "bn" ? "খাওয়ার আগে" : "Before food";
  }
  if (timing.includes("after-food")) {
    return lang === "bn" ? "খাওয়ার পরে" : "After food";
  }
  return lang === "bn" ? "যেকোনো সময়" : "Any time";
}

function buildSpeechScript(healthStatus: LivingHealthStatus, lang: "en" | "bn"): string {
  const active = healthStatus.activeMedications;
  const superseded = healthStatus.supersededMedications;

  if (lang === "bn") {
    const slotText = SLOTS.map((slot) => {
      const meds = active.filter((m) => m.timing.includes(slot.key));
      if (!meds.length) return "";
      const list = meds
        .map((m) => `${m.brandName} ${m.dose}, ${foodLabel(m.timing, "bn")}`)
        .join(", ");
      return `${slot.labelBn}: ${list}।`;
    })
      .filter(Boolean)
      .join(" ");

    const stopText = superseded.length
      ? ` পুরোনো ওষুধ বন্ধ রাখুন: ${superseded.map((m) => `${m.brandName} ${m.dose}`).join(", ")}।`
      : "";

    return `আজকের ওষুধের সময়সূচি। ${slotText}${stopText}`;
  }

  const slotText = SLOTS.map((slot) => {
    const meds = active.filter((m) => m.timing.includes(slot.key));
    if (!meds.length) return "";
    const list = meds
      .map((m) => `${m.brandName} (${m.genericName}) ${m.dose}, ${foodLabel(m.timing, "en")}`)
      .join(", ");
    return `${slot.labelEn}: ${list}.`;
  })
    .filter(Boolean)
    .join(" ");

  const stopText = superseded.length
    ? ` Do not take old superseded medicines: ${superseded.map((m) => `${m.brandName} ${m.dose}`).join(", ")}.`
    : "";

  return `Today's pill schedule. ${slotText}${stopText}`;
}

export function PillScheduleCard({ healthStatus, lang, onVoicePlayed }: PillScheduleCardProps) {
  const [speaking, setSpeaking] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const stopSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const playVoiceReadout = () => {
    setToast(null);
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setToast(
        lang === "bn"
          ? "এই ব্রাউজারে ভয়েস পড়া সমর্থিত নয়। নিচের তালিকা দেখে নিন।"
          : "Voice readout is not supported in this browser. Please read the pill cards below.",
      );
      return;
    }

    try {
      const synth = window.speechSynthesis;
      synth.cancel();

      const voices = synth.getVoices();
      const hasBnVoice = voices.some((v) => v.lang.toLowerCase().startsWith("bn"));
      const hasEnInVoice = voices.some((v) => v.lang.toLowerCase() === "en-in");

      let chosenLang: "bn" | "en" = lang;
      let speechLocale = lang === "bn" ? "bn-IN" : "en-IN";

      if (lang === "bn" && !hasBnVoice) {
        chosenLang = "en";
        speechLocale = hasEnInVoice ? "en-IN" : "en-US";
        setToast(
          "No Bengali (bn-IN) voice pack detected on this device — falling back to English readout.",
        );
      }

      const text = buildSpeechScript(healthStatus, chosenLang);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = speechLocale;
      utterance.rate = 0.92;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => {
        setSpeaking(false);
        setToast("Audio playback could not start on this browser.");
      };

      synth.speak(utterance);
      onVoicePlayed?.(`Read pill schedule aloud (${speechLocale})`);
    } catch {
      setSpeaking(false);
      setToast("Voice readout failed gracefully — please use the visual pill schedule.");
    }
  };

  const renderMedRow = (med: MedicationEntry) => (
    <li
      key={med.id}
      className="flex flex-col gap-0.5 rounded-2xl border border-[#e4e1d8] bg-white px-3.5 py-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm font-bold text-[#183428]">
          <MedicineButton medicine={med}>{med.brandName}</MedicineButton>
        </strong>
        <span className="rounded-full bg-[#f4f2ec] px-2.5 py-0.5 text-[11px] font-semibold text-[#364f42]">
          {med.dose}
        </span>
      </div>
      <span className="text-xs text-[#5b6d63]">
        {med.genericName} ·{" "}
        {lang === "bn"
          ? `১টি ${foodLabel(med.timing, "bn")}`
          : `1 tablet · ${foodLabel(med.timing, "en")}`}
      </span>
    </li>
  );

  return (
    <section
      aria-label={lang === "bn" ? "দৈনিক ওষুধের সময়সূচি" : "Daily Pill Schedule"}
      className="rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4f6459]">
            {lang === "bn" ? "দৈনিক সময়সূচি · ভিজ্যুয়াল ও ভয়েস" : "VISUAL & VOICE PILL SCHEDULE"}
          </p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight text-[#183428]">
            {lang === "bn" ? "আজকের ওষুধ কখন খাবেন" : "When to take today's pills"}
          </h3>
        </div>

        <button
          type="button"
          onClick={speaking ? stopSpeech : playVoiceReadout}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#183428] px-4 py-2.5 text-sm font-semibold text-[#faf8f3] transition-transform hover:-translate-y-0.5 hover:bg-[#214536]"
        >
          {speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
          {speaking
            ? lang === "bn"
              ? "থামান"
              : "Stop Readout"
            : lang === "bn"
              ? "ভয়েসে শুনুন (বাংলা)"
              : "Listen to Schedule"}
        </button>
      </div>

      {toast && (
        <p
          role="status"
          className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900"
        >
          {toast}
        </p>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {SLOTS.map((slot) => {
          const Icon = slot.icon;
          const meds = healthStatus.activeMedications.filter((m) =>
            m.timing.includes(slot.key),
          );
          return (
            <div
              key={slot.key}
              className="rounded-[22px] border border-[#e4e1d8] bg-[#f4f2ec] p-4"
            >
              <div className="mb-3 flex items-center gap-2 text-[#183428]">
                <span className="flex size-9 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
                  <Icon className="size-4" aria-hidden />
                </span>
                <div>
                  <h4 className="text-base font-bold leading-tight">
                    {lang === "bn" ? slot.labelBn : slot.labelEn}
                  </h4>
                  <p className="text-[11px] font-medium text-[#5b6d63]">
                    {lang === "bn"
                      ? `${meds.length}টি ওষুধ`
                      : `${meds.length} ${meds.length === 1 ? "medicine" : "medicines"}`}
                  </p>
                </div>
              </div>

              {meds.length === 0 ? (
                <p className="text-xs text-[#6b7b72]">
                  {lang === "bn" ? "এই সময়ে কোনো ওষুধ নেই।" : "No pills scheduled."}
                </p>
              ) : (
                <ul className="space-y-2">{meds.map(renderMedRow)}</ul>
              )}
            </div>
          );
        })}
      </div>

      {healthStatus.supersededMedications.length > 0 && (
        <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
          <strong>
            {lang === "bn"
              ? "পুরোনো বন্ধ ওষুধ (খাবেন না): "
              : "Do NOT take superseded doses: "}
          </strong>
          {healthStatus.supersededMedications.map((m, i) => (
            <Fragment key={m.id}>
              {i > 0 && ", "}
              <MedicineButton medicine={m}>{`${m.brandName} (${m.genericName} ${m.dose})`}</MedicineButton>
            </Fragment>
          ))}
        </div>
      )}
    </section>
  );
}
