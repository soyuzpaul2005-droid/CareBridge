"use client";

import { Fragment, useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Check, Clock, ImagePlus, Lock, MessageCircle, RotateCcw, SendHorizontal, WifiOff } from "lucide-react";
import type { FamilyVault } from "@/lib/digilocker/types";
import { shrinkDocumentPhoto } from "@/lib/image";
import type { Lang } from "@/lib/types";
import type { Reply } from "@/lib/whatsapp/agent";
import { whatsapp, type SimulatedMessage } from "@/lib/whatsapp/client";
import type { ReportMeta } from "@/lib/whatsapp/reportIndex";
import { suggestions } from "@/lib/whatsapp/suggestions";
import { useI18n } from "../LanguageProvider";
import { clock, useSecondsLeft } from "./useSecondsLeft";

const TEXT = {
  title: { en: "Chat simulator", bn: "চ্যাট সিমুলেটর" },
  note: {
    en: "Runs the real agent on this vault. Nothing is sent to WhatsApp.",
    bn: "এই ভল্টের উপর আসল এজেন্টই চলে। WhatsApp-এ কিছু পাঠানো হয় না।",
  },
  from: { en: "Write from", bn: "কোন ফোন থেকে লিখছেন" },
  owner: { en: "Linked phone", bn: "যুক্ত ফোন" },
  stranger: { en: "Unknown phone", bn: "অচেনা ফোন" },
  noSignal: { en: "No signal", bn: "সিগন্যাল নেই" },
  online: { en: "online", bn: "অনলাইন" },
  offline: { en: "no signal, messages wait", bn: "সিগন্যাল নেই, মেসেজ অপেক্ষায়" },
  chat: { en: "Chat with CareVault", bn: "CareVault-এর সঙ্গে চ্যাট" },
  emptyStranger: {
    en: "This phone is not linked to the vault. See what it gets when it asks.",
    bn: "এই ফোনটি ভল্টের সঙ্গে যুক্ত নয়। এখান থেকে চাইলে কী উত্তর আসে দেখুন।",
  },
  placeholder: { en: "Message", bn: "মেসেজ লিখুন" },
  attach: { en: "Send a photo", bn: "ছবি পাঠান" },
  send: { en: "Send", bn: "পাঠান" },
  sent: { en: "Sent", bn: "পাঠানো হয়েছে" },
  sending: { en: "Sending", bn: "পাঠানো হচ্ছে" },
  waiting: { en: "Waiting for signal", bn: "সিগন্যালের অপেক্ষায়" },
  retry: { en: "Not sent. Try again", bn: "পাঠানো যায়নি। আবার চেষ্টা করুন" },
  typing: { en: "CareVault is typing", bn: "CareVault লিখছে" },
  photo: { en: "Photo", bn: "ছবি" },
  badPhoto: { en: "This file cannot be opened as a photo. Use a JPG or PNG.", bn: "ফাইলটি ছবি হিসেবে খোলা যাচ্ছে না। JPG বা PNG দিন।" },
  expiresIn: { en: "Link expires in", bn: "লিংকের মেয়াদ বাকি" },
  expired: { en: "Link expired", bn: "লিংকের মেয়াদ শেষ" },
  pin: { en: "Needs PIN", bn: "PIN লাগবে" },
} satisfies Record<string, Record<Lang, string>>;

type Phone = SimulatedMessage["as"];

/** The numbers these two phones have in the Audit Log. */
const PHONES = { owner: "••••4321", stranger: "••••9876" } satisfies Record<Phone, string>;

interface Message {
  id: number;
  phone: Phone;
  from: "patient" | "agent";
  text: string;
  photo?: { file: Blob; url: string };
  time: string;
  /** For the patient's messages. "waiting" until the agent has answered. */
  state?: "waiting" | "sent" | "failed";
  link?: Reply["link"];
}

function onNetworkChange(listener: () => void) {
  window.addEventListener("online", listener);
  window.addEventListener("offline", listener);
  return () => {
    window.removeEventListener("online", listener);
    window.removeEventListener("offline", listener);
  };
}

const timeNow = (lang: Lang) =>
  new Date().toLocaleTimeString(lang === "bn" ? "bn-IN" : "en-IN", { hour: "numeric", minute: "2-digit" });

const newChatId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");

interface WhatsAppSimulatorProps {
  vault: FamilyVault;
  patientId: string;
  patientName: string;
  reports: ReportMeta[];
  /** Called after each answer, which may have added a photo or an audit entry. */
  onAnswer: () => void;
}

/** A WhatsApp-like chat with the vault agent, for the patient whose vault is open. */
export function WhatsAppSimulator({ vault, patientId, patientName, reports, onAnswer }: WhatsAppSimulatorProps) {
  const { lang } = useI18n();
  const id = useId();
  const [messages, setMessages] = useState<Message[]>([]);
  const [phone, setPhone] = useState<Phone>("owner");
  const [draft, setDraft] = useState("");
  const [badPhoto, setBadPhoto] = useState(false);
  const [noSignal, setNoSignal] = useState(false);
  const hasNetwork = useSyncExternalStore(onNetworkChange, () => navigator.onLine, () => true);
  const online = hasNetwork && !noSignal;

  /** Messages without an answer yet, oldest first. They wait here while there is no signal. */
  const queue = useRef<Message[]>([]);
  const isSending = useRef(false);
  const count = useRef(0);
  const chatId = useRef("");
  const list = useRef<HTMLDivElement>(null);
  const photoUrls = useRef<string[]>([]);
  const latest = useRef({ vault, lang, online, onAnswer });

  const sendQueue = useCallback(async () => {
    if (isSending.current) return;
    isSending.current = true;
    while (latest.current.online && queue.current.length > 0) {
      const [next] = queue.current.splice(0, 1);
      chatId.current ||= newChatId();
      const { vault: savedVault, lang: chatLang } = latest.current;
      const answer = await whatsapp
        .simulate(savedVault, patientId, {
          chat: chatId.current,
          as: next.phone,
          lang: chatLang,
          text: next.text,
          photo: next.photo?.file,
        })
        .catch(() => null);
      const state = answer ? "sent" : "failed";
      const reply: Message[] = answer
        ? [{ id: ++count.current, phone: next.phone, from: "agent", time: timeNow(chatLang), ...answer }]
        : [];
      setMessages((all) => [...all.map((m) => (m.id === next.id ? { ...m, state } : m) satisfies Message), ...reply]);
      latest.current.onAnswer();
    }
    isSending.current = false;
  }, [patientId]);

  useEffect(() => {
    latest.current = { vault, lang, online, onAnswer };
    if (online) void sendQueue(); // Back online: what waited goes out now.
  }, [vault, lang, online, onAnswer, sendQueue]);

  useEffect(() => {
    const urls = photoUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const shown = messages.filter((m) => m.phone === phone);
  const isTyping = online && shown.some((m) => m.state === "waiting");

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [shown.length, isTyping]);

  const say = (text: string, photo?: Message["photo"]) => {
    const message: Message = {
      id: ++count.current,
      phone,
      from: "patient",
      text,
      photo,
      time: timeNow(lang),
      state: "waiting",
    };
    setMessages((all) => [...all, message]);
    queue.current.push(message);
    void sendQueue();
  };

  const retry = (message: Message) => {
    setMessages((all) => all.map((m) => (m.id === message.id ? { ...m, state: "waiting" } : m)));
    queue.current.push(message);
    void sendQueue();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    say(text);
  };

  const attach = async (file: File | undefined) => {
    if (!file) return;
    setBadPhoto(false);
    try {
      const small = await shrinkDocumentPhoto(file);
      const url = URL.createObjectURL(small);
      photoUrls.current.push(url);
      say("", { file: small, url });
    } catch {
      setBadPhoto(true);
    }
  };

  const empty =
    phone === "stranger"
      ? TEXT.emptyStranger[lang]
      : lang === "bn"
        ? `${patientName}-এর ভল্টের সঙ্গে যুক্ত, রিপোর্ট ${reports.length.toLocaleString("bn-IN")}টি। নিচের একটি মেসেজ বেছে নিন, বা নিজে লিখুন।`
        : `Connected to ${patientName}'s vault, with ${reports.length} ${reports.length === 1 ? "report" : "reports"}. Tap a message below or write your own.`;

  return (
    <section aria-labelledby={`${id}-title`} className="overflow-hidden rounded-[28px] border border-[#d3cfc3] bg-white">
      <div className="space-y-3 border-b border-[#e4e1d8] p-4">
        <div>
          <h3 id={`${id}-title`} className="font-bold">
            {TEXT.title[lang]}
          </h3>
          <p className="mt-0.5 text-xs text-[#4f6459]">{TEXT.note[lang]}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label={TEXT.from[lang]} className="inline-flex rounded-full border border-[#d3cfc3] bg-[#faf8f3] p-0.5">
            {(["owner", "stranger"] as const).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={phone === p}
                onClick={() => setPhone(p)}
                className={`min-h-9 cursor-pointer rounded-full px-3 text-xs font-semibold ${phone === p ? "bg-[#183428] text-[#faf8f3]" : "text-[#4f6459]"}`}
              >
                {TEXT[p][lang]}
              </button>
            ))}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={noSignal}
            onClick={() => setNoSignal((v) => !v)}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
              noSignal ? "border-amber-500 bg-amber-100 text-amber-950" : "border-[#d3cfc3] bg-white text-[#4f6459] hover:bg-[#efece4]"
            }`}
          >
            <WifiOff className="size-3.5" aria-hidden />
            {TEXT.noSignal[lang]}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 bg-[#183428] px-4 py-3 text-[#faf8f3]">
        <span className="flex size-9 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
          <MessageCircle className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold">CareVault</p>
          <p role="status" className="text-xs text-[#cfd8c9]">
            {online ? TEXT.online[lang] : TEXT.offline[lang]}
          </p>
        </div>
        <span className="ml-auto font-mono text-xs text-[#cfd8c9]">{PHONES[phone]}</span>
      </div>

      <div
        ref={list}
        role="log"
        aria-label={TEXT.chat[lang]}
        tabIndex={0}
        className="flex h-[24rem] flex-col gap-2 overflow-y-auto overscroll-contain bg-[#ece7dc] p-3 text-sm lg:h-[27rem]"
      >
        <p className="mx-auto max-w-[17rem] rounded-xl bg-white/80 px-3 py-2 text-center text-xs text-[#4f6459]">{empty}</p>
        {shown.map((m) => (
          <Bubble key={m.id} message={m} online={online} lang={lang} onRetry={() => retry(m)} />
        ))}
        {isTyping && (
          <p className="self-start rounded-2xl rounded-bl-md bg-white px-3 py-2 text-xs text-[#4f6459]">{TEXT.typing[lang]}…</p>
        )}
      </div>

      <div className="space-y-3 border-t border-[#e4e1d8] bg-[#f4f2ec] p-3">
        <div className="flex flex-wrap gap-1.5">
          {suggestions(reports, lang).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => say(s)}
              className="min-h-8 cursor-pointer rounded-full border border-[#d3cfc3] bg-white px-3 text-xs font-semibold hover:bg-[#efece4]"
            >
              {s}
            </button>
          ))}
        </div>
        {badPhoto && (
          <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">
            {TEXT.badPhoto[lang]}
          </p>
        )}
        <form onSubmit={submit} className="flex items-center gap-2">
          <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#d3cfc3] bg-white hover:bg-[#efece4] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#183428]">
            <ImagePlus className="size-5" aria-hidden />
            <span className="sr-only">{TEXT.attach[lang]}</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                void attach(e.target.files?.[0]);
                e.target.value = ""; // So the same photo can be sent again.
              }}
            />
          </label>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            aria-label={TEXT.placeholder[lang]}
            placeholder={TEXT.placeholder[lang]}
            autoComplete="off"
            className="h-11 min-w-0 flex-1 rounded-full border border-[#d3cfc3] bg-white px-4 text-base outline-none focus:border-[#183428] sm:text-sm"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label={TEXT.send[lang]}
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#183428] text-[#e3f26f] hover:bg-[#214536] disabled:cursor-default disabled:opacity-40"
          >
            <SendHorizontal className="size-5" aria-hidden />
          </button>
        </form>
      </div>
    </section>
  );
}

function Bubble({ message, online, lang, onRetry }: { message: Message; online: boolean; lang: Lang; onRetry: () => void }) {
  const { from, text, photo, time, state, link } = message;
  if (from === "agent") {
    return (
      <div className="max-w-[88%] self-start rounded-2xl rounded-bl-md bg-white px-3 py-2 shadow-sm">
        <p className="leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
          <Formatted text={text} />
        </p>
        {link && <LinkBadge link={link} lang={lang} />}
        <p className="mt-1 text-right text-[11px] text-[#5b6d63]">{time}</p>
      </div>
    );
  }
  const Icon = state === "sent" ? Check : Clock;
  return (
    <div className="max-w-[88%] self-end rounded-2xl rounded-br-md bg-[#e8f3b8] px-3 py-2 shadow-sm">
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- a local preview, nothing to optimize
        <img src={photo.url} alt={TEXT.photo[lang]} className="mb-1 max-h-40 rounded-xl" />
      )}
      {text && <p className="leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{text}</p>}
      {state === "failed" ? (
        <button type="button" onClick={onRetry} className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-800 underline underline-offset-2">
          <RotateCcw className="size-3" aria-hidden />
          {TEXT.retry[lang]}
        </button>
      ) : (
        <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-[#4f6459]">
          {state === "waiting" && !online ? (
            <span className="font-semibold">{TEXT.waiting[lang]}</span>
          ) : (
            <span className="sr-only">{state === "sent" ? TEXT.sent[lang] : TEXT.sending[lang]}</span>
          )}
          {time}
          <Icon className="size-3.5" aria-hidden />
        </p>
      )}
    </div>
  );
}

/** WhatsApp's *bold*, and web addresses as links. */
function Formatted({ text }: { text: string }) {
  return text.split(/(\*[^*\n]+\*|https?:\/\/\S+)/).map((part, i) => {
    if (/^https?:/.test(part)) {
      return (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0b5a7a] underline underline-offset-2">
          {part.replace(/^https?:\/\//, "").replace(/#(.{6}).*/, "#$1…")}
        </a>
      );
    }
    return /^\*[^*\n]+\*$/.test(part) ? <strong key={i}>{part.slice(1, -1)}</strong> : <Fragment key={i}>{part}</Fragment>;
  });
}

function LinkBadge({ link, lang }: { link: NonNullable<Reply["link"]>; lang: Lang }) {
  const secondsLeft = useSecondsLeft(Date.parse(link.expiresAt));
  const badge = "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold";
  return (
    <p className="mt-2 flex flex-wrap gap-1.5">
      <span className={`${badge} ${secondsLeft ? "border-amber-300 bg-amber-50 text-amber-950" : "border-[#d3cfc3] bg-[#f4f2ec] text-[#4f6459]"}`}>
        <Clock className="size-3.5" aria-hidden />
        {secondsLeft ? (
          <>
            {TEXT.expiresIn[lang]} <span className="font-mono">{clock(secondsLeft, lang)}</span>
          </>
        ) : (
          TEXT.expired[lang]
        )}
      </span>
      {link.pinNeeded && (
        <span className={`${badge} border-[#183428] bg-[#183428] text-[#e3f26f]`}>
          <Lock className="size-3.5" aria-hidden />
          {TEXT.pin[lang]}
        </span>
      )}
    </p>
  );
}
