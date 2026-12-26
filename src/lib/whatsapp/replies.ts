// What the WhatsApp agent says, in English and Bengali. *Stars* are bold in WhatsApp.

import type { DocumentRecord } from "@/lib/digilocker/types";
import { formatDate, formatNumber } from "@/lib/i18n";
import type { Lang } from "@/lib/types";
import { reportMeta, type ReportMeta } from "./reportIndex";

export const REPLY = {
  help: {
    en: [
      "Hi, this is your CareVault. You can:",
      "• Type *Give my creatinine report* to get a report",
      "• Type *LIST* to see your reports",
      "• Send a photo of a prescription or lab report to save it",
      "• Type *UNLINK* to disconnect this phone",
    ].join("\n"),
    bn: [
      "নমস্কার, এটি আপনার CareVault। আপনি যা করতে পারেন:",
      "• রিপোর্ট পেতে লিখুন *আমার ক্রিয়েটিনিন রিপোর্ট দিন*",
      "• সব রিপোর্ট দেখতে লিখুন *তালিকা*",
      "• প্রেসক্রিপশন বা ল্যাব রিপোর্ট জমা রাখতে তার ছবি পাঠান",
      "• এই ফোনের সংযোগ বন্ধ করতে লিখুন *UNLINK*",
    ].join("\n"),
  },
  needDetails: {
    en: "I couldn't find an exact match. Please reply with the *Date* (e.g., 12 Dec) and/or *Doctor Name* (e.g., Dr. Sen) so I can fetch the exact report.",
    bn: "হুবহু মিল পাওয়া গেল না। ঠিক রিপোর্টটি আনতে *তারিখ* (যেমন, ১২ ডিসেম্বর) এবং/অথবা *ডাক্তারের নাম* (যেমন, ডাঃ সেন) লিখে পাঠান।",
  },
  orList: {
    en: "Or type *LIST* to see your reports.",
    bn: "অথবা সব রিপোর্ট দেখতে লিখুন *তালিকা*।",
  },
  choose: { en: "These reports fit. Reply with a number:", bn: "এই রিপোর্টগুলো মিলছে। নম্বর লিখে পাঠান:" },
  list: { en: "*Your recent reports*", bn: "*আপনার সাম্প্রতিক রিপোর্ট*" },
  pickOne: { en: "Reply with a number to get one.", bn: "যেটি চান তার নম্বর লিখে পাঠান।" },
  empty: {
    en: "There are no reports in your vault yet. Upload one on the CareVault website, or send me a photo.",
    bn: "আপনার ভল্টে এখনও কোনো রিপোর্ট নেই। CareVault ওয়েবসাইটে আপলোড করুন, বা এখানে ছবি পাঠান।",
  },
  notLinked: {
    en: "This number is not linked to a CareVault vault, so I can't share or save anything here. To link it, open CareVault, choose *WhatsApp Vault* and *Link my phone*, then send me the code it shows.",
    bn: "এই নম্বরটি কোনো CareVault ভল্টের সঙ্গে যুক্ত নয়, তাই এখানে কিছু দেখানো বা জমা রাখা যাবে না। যুক্ত করতে CareVault খুলে *WhatsApp ভল্ট* থেকে *আমার ফোন যুক্ত করুন* বেছে নিন, তারপর যে কোডটি দেখাবে তা এখানে পাঠান।",
  },
  badCode: {
    en: "That code is not right, or it has expired. Please make a new one on the CareVault website.",
    bn: "কোডটি ঠিক নয়, অথবা মেয়াদ শেষ। CareVault ওয়েবসাইটে নতুন কোড তৈরি করুন।",
  },
  otherPatient: {
    en: "This phone is already linked to another profile. Send *UNLINK* first, then send the code again.",
    bn: "এই ফোনটি আগেই অন্য প্রোফাইলের সঙ্গে যুক্ত। প্রথমে *UNLINK* পাঠান, তারপর কোডটি আবার পাঠান।",
  },
  linked: {
    en: "This phone is now linked to your CareVault. Type *LIST* to see your reports. To ask for a PIN before any report opens, turn on *Require PIN on WhatsApp Fetch* on the website.",
    bn: "এই ফোনটি এখন আপনার CareVault-এর সঙ্গে যুক্ত। রিপোর্ট দেখতে লিখুন *তালিকা*। রিপোর্ট খোলার আগে PIN চাইতে ওয়েবসাইটে *Require PIN on WhatsApp Fetch* চালু করুন।",
  },
  unlinked: {
    en: "This phone is no longer linked. Your reports stay safe in your vault.",
    bn: "এই ফোনের সংযোগ বন্ধ হয়েছে। আপনার রিপোর্টগুলো ভল্টে নিরাপদে আছে।",
  },
  noPinHere: {
    en: "🔒 Please never type your Vault PIN in this chat. Anyone holding this phone could read it here. Enter it only on the secure page that a report link opens.",
    bn: "🔒 এই চ্যাটে কখনও ভল্ট PIN লিখবেন না। ফোনটি যার হাতে থাকবে সে এখানে পড়ে ফেলতে পারে। রিপোর্টের লিংক থেকে যে সুরক্ষিত পাতা খোলে, শুধু সেখানেই PIN দিন।",
  },
  cannotReadYet: {
    en: "I can't read photos yet, because photo reading is not switched on. Nothing was saved. Please add this record on the CareVault website.",
    bn: "ছবি পড়ার সুবিধা এখনও চালু নেই, তাই কিছু জমা হয়নি। এই রেকর্ডটি CareVault ওয়েবসাইটে যোগ করুন।",
  },
  unreadable: {
    en: "I couldn't read this as a prescription, lab report or discharge summary, so nothing was saved. Please send a clear, straight photo of the whole page.",
    bn: "এটি প্রেসক্রিপশন, ল্যাব রিপোর্ট বা ডিসচার্জ সামারি হিসেবে পড়া যায়নি, তাই কিছু জমা হয়নি। পুরো পাতার স্পষ্ট, সোজা ছবি পাঠান।",
  },
  photoOnly: {
    en: "I can read text messages and photos (JPG, PNG or WebP, up to 5 MB). Please send a photo of the page.",
    bn: "আমি লেখা ও ছবি (JPG, PNG বা WebP, ৫ MB পর্যন্ত) পড়তে পারি। পাতাটির ছবি পাঠান।",
  },
  noPhotosHere: {
    en: "This test number can only read text, so nothing was saved. Please add the paper on the CareVault website.",
    bn: "এই পরীক্ষামূলক নম্বরে শুধু লেখা পড়া যায়, তাই কিছু জমা হয়নি। কাগজটি CareVault ওয়েবসাইটে যোগ করুন।",
  },
  readingPhoto: { en: "Got your photo. Reading it now…", bn: "ছবি পেয়েছি। পড়া হচ্ছে…" },
  failed: {
    en: "Something went wrong on our side. Please try again in a minute.",
    bn: "আমাদের দিকে একটু সমস্যা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।",
  },
  isSample: {
    en: "This is sample data, not read from a real document.",
    bn: "এটি নমুনা তথ্য, আসল কাগজ থেকে পড়া নয়।",
  },
  opensOnce: { en: "It opens once and expires in 10 minutes.", bn: "এটি একবারই খুলবে, মেয়াদ ১০ মিনিট।" },
} satisfies Record<string, Record<Lang, string>>;

/** "1. SSKM Cardiology Rx · 12 Dec 2026", with the doctor when that helps to tell them apart. No results. */
export function numbered(rows: ReportMeta[], lang: Lang, withDoctor: boolean): string {
  return rows
    .map((r, i) => {
      const about = [r.testOrTitle, formatDate(r.recordDate, lang), withDoctor && r.doctorName].filter(Boolean).join(" · ");
      return `${formatNumber(i + 1, lang)}. ${about}`;
    })
    .join("\n");
}

const FLAG = {
  normal: { en: "", bn: "" },
  high: { en: " (high)", bn: " (বেশি)" },
  low: { en: " (low)", bn: " (কম)" },
  critical: { en: " (critical)", bn: " (বিপজ্জনক)" },
} satisfies Record<string, Record<Lang, string>>;

const MAX_LINES = 6;

/** The report in a few lines, sent only when it was asked for and no PIN is required. */
export function summary(doc: DocumentRecord, lang: Lang): string {
  const meta = reportMeta(doc);
  const { labs, medications, diagnoses } = doc.extractedPayload;
  const lines = [
    ...labs.map((l) => `${l.name}: ${`${l.value} ${l.unit}`.trim()}${FLAG[l.referenceFlag]?.[lang] ?? ""}`),
    ...medications.map((m) => `${m.brandName} (${m.dose}): ${m.frequency}`),
    ...(labs.length + medications.length === 0 ? diagnoses.map((d) => d.condition) : []),
  ];
  const more = lines.length - MAX_LINES;
  return [
    `*${meta.testOrTitle}*`,
    [formatDate(meta.recordDate, lang), meta.doctorName, meta.hospitalOrLab].filter(Boolean).join(" · "),
    ...lines.slice(0, MAX_LINES),
    ...(more > 0 ? [lang === "bn" ? `আরও ${formatNumber(more, lang)}টি` : `and ${more} more`] : []),
  ].join("\n");
}

export function fetched(doc: DocumentRecord, url: string, pinNeeded: boolean, lang: Lang): string {
  const meta = reportMeta(doc);
  const bn = lang === "bn";
  const sample = doc.isSample ? [REPLY.isSample[lang]] : [];
  if (pinNeeded) {
    const name = `*${meta.testOrTitle}* (${formatDate(meta.recordDate, lang)})`;
    return [
      bn ? `${name} পাওয়া গেছে।` : `I found ${name}.`,
      ...sample,
      "",
      bn ? `🔒 লিংকটি খুলে সেখানে আপনার ভল্ট PIN দিন: ${url}` : `🔒 Open the link and enter your Vault PIN there: ${url}`,
      REPLY.opensOnce[lang],
      bn ? "এই চ্যাটে কখনও PIN লিখবেন না।" : "Never type your PIN in this chat.",
    ].join("\n");
  }
  return [
    summary(doc, lang),
    ...sample,
    "",
    bn ? `🔒 পুরো রিপোর্ট: ${url}` : `🔒 Full report: ${url}`,
    REPLY.opensOnce[lang],
  ].join("\n");
}

export function photoSaved(doc: DocumentRecord, lang: Lang): string {
  const meta = reportMeta(doc);
  const name = `*${meta.testOrTitle}* · ${formatDate(meta.recordDate, lang)}`;
  const sample = doc.isSample ? [REPLY.isSample[lang]] : [];
  return lang === "bn"
    ? [`আপনার ভল্টে জমা হয়েছে: ${name}`, ...sample, "CareVault ওয়েবসাইটে একবার দেখে নিন। আপনি দেখে সম্মতি দিলে তবেই এর ওষুধ আপনার তালিকায় যোগ হবে।"].join("\n")
    : [`Saved to your vault: ${name}`, ...sample, "Please check it on the CareVault website. Its medicines join your list only after you approve them there."].join("\n");
}
