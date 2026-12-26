"use client";

import { useId, useState, type FormEvent } from "react";
import { whatsapp } from "@/lib/whatsapp/client";
import type { Owner } from "@/lib/whatsapp/vault";
import type { Lang } from "@/lib/types";
import { useI18n } from "../LanguageProvider";
import { isFullPin, PinInput } from "./PinInput";

const TEXT = {
  help: {
    en: "Ask for a 4-digit Vault PIN before a report from WhatsApp opens, in case someone else holds the unlocked phone.",
    bn: "WhatsApp থেকে রিপোর্ট খোলার আগে ৪ সংখ্যার ভল্ট PIN চাইবে, যাতে খোলা ফোন অন্যের হাতে পড়লেও রিপোর্ট দেখা না যায়।",
  },
  choose: { en: "Choose 4 digits", bn: "৪টি সংখ্যা বেছে নিন" },
  where: {
    en: "You enter it on the secure page that a report link opens, never in the chat.",
    bn: "রিপোর্টের লিংক যে সুরক্ষিত পাতা খোলে, PIN সেখানে দেবেন। চ্যাটে কখনও লিখবেন না।",
  },
  save: { en: "Save PIN", bn: "PIN জমা রাখুন" },
  cancel: { en: "Cancel", bn: "বাতিল" },
  change: { en: "Change PIN", bn: "PIN বদলান" },
  failed: { en: "The PIN setting was not saved. Please try again.", bn: "PIN সেটিং জমা হয়নি। আবার চেষ্টা করুন।" },
} satisfies Record<string, Record<Lang, string>>;

interface PinSettingProps {
  owner: Owner;
  /** Null while the server has not answered yet. */
  required: boolean | null;
  onChanged: () => Promise<void>;
}

/** "Require PIN on WhatsApp Fetch", as shown in the Consent Manager and the WhatsApp Vault. */
export function PinSetting({ owner, required, onChanged }: PinSettingProps) {
  const { lang } = useI18n();
  const id = useId();
  const [choosing, setChoosing] = useState(false);
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const stopChoosing = () => {
    setChoosing(false);
    setPin("");
  };

  const save = async (next: string | null) => {
    setBusy(true);
    setFailed(false);
    try {
      await whatsapp.setPin(owner, next);
      await onChanged();
      stopChoosing();
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (isFullPin(pin)) void save(pin);
  };

  return (
    <div className="rounded-2xl border border-[#e4e1d8] bg-white p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 id={`${id}-title`} className="text-sm font-bold text-[#183428]">
            Require PIN on WhatsApp Fetch
          </h3>
          <p className="mt-0.5 text-xs text-[#5b6d63]">{TEXT.help[lang]}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={required === true}
          aria-labelledby={`${id}-title`}
          disabled={required === null || busy}
          onClick={() => {
            if (required) void save(null);
            else if (choosing) stopChoosing();
            else setChoosing(true);
          }}
          className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors disabled:cursor-default disabled:opacity-50 ${
            required ? "bg-[#183428]" : "bg-[#d3cfc3]"
          }`}
        >
          <span
            className={`block size-5 rounded-full bg-white shadow transition-transform ${required ? "translate-x-6" : "translate-x-1"}`}
          />
        </button>
      </div>

      {choosing && (
        <form onSubmit={submit} className="mt-4 border-t border-[#e4e1d8] pt-4">
          <label htmlFor={`${id}-pin`} className="block text-xs font-bold text-[#183428]">
            {TEXT.choose[lang]}
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <PinInput id={`${id}-pin`} value={pin} onChange={setPin} describedBy={`${id}-where`} />
            <button
              type="submit"
              disabled={busy || !isFullPin(pin)}
              className="min-h-10 cursor-pointer rounded-full bg-[#183428] px-5 text-xs font-semibold text-[#faf8f3] hover:bg-[#214536] disabled:cursor-default disabled:opacity-50"
            >
              {TEXT.save[lang]}
            </button>
            <button type="button" onClick={stopChoosing} className="min-h-10 cursor-pointer px-2 text-xs font-semibold text-[#4f6459] underline underline-offset-4">
              {TEXT.cancel[lang]}
            </button>
          </div>
          <p id={`${id}-where`} className="mt-2 text-xs text-[#5b6d63]">
            {TEXT.where[lang]}
          </p>
        </form>
      )}
      {required && !choosing && (
        <button type="button" onClick={() => setChoosing(true)} className="mt-2 cursor-pointer text-xs font-semibold text-[#183428] underline underline-offset-4">
          {TEXT.change[lang]}
        </button>
      )}
      {failed && (
        <p role="alert" className="mt-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-900">
          {TEXT.failed[lang]}
        </p>
      )}
    </div>
  );
}
