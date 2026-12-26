// Plain-language medicine cards kept in the app, so the medicine drawer opens
// instantly and works with no connection. General information written for
// CareVault from standard label guidance; it is not a prescription, and the
// patient's own doctor's instructions always come first.

import type { Lang } from "@/lib/types";

type Text = Record<Lang, string>;
type TextList = Record<Lang, string[]>;

export interface DrugKnowledge {
  generic: string;
  /** RxNorm ingredient id, checked against rxnav.nlm.nih.gov. */
  rxcui: string;
  /** Indian brand names that hold only this ingredient. */
  brands: string[];
  name: Text;
  purpose: Text;
  /** Food first, then timing, then what to avoid. */
  howToTake: TextList;
  commonSideEffects: TextList;
  redFlagSymptoms: TextList;
  missedDoseRule: Text;
  stoppingRule: Text;
}

const MISSED_DAILY: Text = {
  en: "Take it as soon as you remember. If it is almost time for the next dose, skip the missed one.",
  bn: "মনে পড়লেই খেয়ে নিন। পরের ডোজের সময় প্রায় হয়ে গেলে বাদ পড়া ডোজটি আর খাবেন না।",
};

export const DOUBLE_DOSE_RULE: Text = {
  en: "Never take two doses together to make up for a missed one.",
  bn: "বাদ পড়া ডোজ পূরণ করতে কখনও একসঙ্গে দুটি ডোজ খাবেন না।",
};

export const DRUG_KNOWLEDGE: DrugKnowledge[] = [
  {
    generic: "telmisartan",
    rxcui: "73494",
    brands: ["telma", "telmikind", "telvas"],
    name: { en: "Telmisartan", bn: "টেলমিসার্টান" },
    purpose: {
      en: "Lowers high blood pressure by relaxing the blood vessels. This helps protect you from stroke and heart attack.",
      bn: "রক্তনালী শিথিল করে উচ্চ রক্তচাপ কমায়। এতে স্ট্রোক ও হার্ট অ্যাটাকের ঝুঁকি কমে।",
    },
    howToTake: {
      en: [
        "Take it before or after food. Both are fine.",
        "Take it at the same time every day, with a glass of water.",
        "Do not use potassium supplements or low-sodium salt unless your doctor agrees.",
        "Ask your doctor before taking painkillers such as ibuprofen or diclofenac.",
        "Do not take it if you are pregnant. Tell your doctor straight away.",
      ],
      bn: [
        "খাবারের আগে বা পরে, যেকোনো সময় খাওয়া যায়।",
        "প্রতিদিন একই সময়ে এক গ্লাস জল দিয়ে খান।",
        "ডাক্তারকে না জিজ্ঞেস করে পটাশিয়াম সাপ্লিমেন্ট বা লো-সোডিয়াম লবণ খাবেন না।",
        "আইবুপ্রোফেন বা ডাইক্লোফেনাকের মতো ব্যথার ওষুধ খাওয়ার আগে ডাক্তারকে জিজ্ঞেস করুন।",
        "গর্ভবতী হলে এই ওষুধ খাবেন না। সঙ্গে সঙ্গে ডাক্তারকে জানান।",
      ],
    },
    commonSideEffects: {
      en: ["Dizziness, mostly when standing up quickly", "Back pain", "Blocked nose or sinus pain", "Loose motions"],
      bn: ["মাথা ঘোরা, বিশেষ করে হঠাৎ উঠে দাঁড়ালে", "পিঠে ব্যথা", "নাক বন্ধ বা সাইনাসের ব্যথা", "পাতলা পায়খানা"],
    },
    redFlagSymptoms: {
      en: ["Swelling of the face, lips or tongue, or trouble breathing", "Fainting", "Passing very little urine", "Muscle weakness with an uneven heartbeat"],
      bn: ["মুখ, ঠোঁট বা জিভ ফুলে যাওয়া, অথবা শ্বাসকষ্ট", "অজ্ঞান হয়ে যাওয়া", "প্রস্রাব খুব কমে যাওয়া", "পেশির দুর্বলতার সঙ্গে অনিয়মিত হৃদস্পন্দন"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "Do not stop on your own, even if you feel well. Your blood pressure can rise again without any symptoms.",
      bn: "ভালো লাগলেও নিজে থেকে বন্ধ করবেন না। কোনো লক্ষণ ছাড়াই রক্তচাপ আবার বেড়ে যেতে পারে।",
    },
  },
  {
    generic: "metformin",
    rxcui: "6809",
    brands: ["glycomet", "glyciphage", "okamet"],
    name: { en: "Metformin", bn: "মেটফর্মিন" },
    purpose: {
      en: "Lowers blood sugar in type 2 diabetes. It helps your body use its own insulin better.",
      bn: "টাইপ ২ ডায়াবেটিসে রক্তে শর্করা কমায়। শরীরের নিজের ইনসুলিনকে ভালোভাবে কাজ করতে সাহায্য করে।",
    },
    howToTake: {
      en: [
        "Take it with food or just after food, to avoid an upset stomach.",
        "Take it at the same mealtimes every day, with water.",
        "Avoid heavy drinking. Alcohol with metformin can cause a rare but dangerous acid build-up.",
        "Tell the staff you take metformin before any scan that uses contrast dye, or any operation.",
        "Swallow slow-release (SR, ER or XR) tablets whole.",
      ],
      bn: [
        "পেটের গোলমাল এড়াতে খাবারের সঙ্গে বা ঠিক পরে খান।",
        "প্রতিদিন একই খাবারের সময়ে জল দিয়ে খান।",
        "বেশি মদ্যপান এড়িয়ে চলুন। এতে রক্তে বিপজ্জনক অ্যাসিড জমতে পারে, যদিও তা বিরল।",
        "কনট্রাস্ট ডাই দিয়ে স্ক্যান বা অপারেশনের আগে জানান যে আপনি মেটফর্মিন খান।",
        "স্লো-রিলিজ (SR, ER বা XR) ট্যাবলেট না ভেঙে গিলে খান।",
      ],
    },
    commonSideEffects: {
      en: ["Nausea or upset stomach", "Loose motions or gas", "Metallic taste", "Less appetite"],
      bn: ["বমি ভাব বা পেটের অস্বস্তি", "পাতলা পায়খানা বা গ্যাস", "মুখে ধাতব স্বাদ", "খিদে কমে যাওয়া"],
    },
    redFlagSymptoms: {
      en: ["Fast or difficult breathing", "Unusual sleepiness or severe weakness", "Unusual muscle pain, or feeling very cold", "Vomiting or loose motions so bad that you cannot keep fluids down"],
      bn: ["দ্রুত শ্বাস বা শ্বাসকষ্ট", "অস্বাভাবিক ঘুম ভাব বা প্রচণ্ড দুর্বলতা", "অস্বাভাবিক পেশি ব্যথা, বা খুব ঠান্ডা লাগা", "এত বমি বা পাতলা পায়খানা যে জলও পেটে থাকছে না"],
    },
    missedDoseRule: {
      en: "Take it with your next meal or snack. If it is almost time for the next dose, skip the missed one.",
      bn: "পরের খাবার বা জলখাবারের সঙ্গে খেয়ে নিন। পরের ডোজের সময় প্রায় হয়ে গেলে বাদ পড়া ডোজটি আর খাবেন না।",
    },
    stoppingRule: {
      en: "Do not stop on your own, because your sugar can rise. If you are vomiting or cannot eat or drink, call your doctor the same day.",
      bn: "নিজে থেকে বন্ধ করবেন না, শর্করা বেড়ে যেতে পারে। বমি হলে বা খেতে-পান করতে না পারলে সেদিনই ডাক্তারকে ফোন করুন।",
    },
  },
  {
    generic: "aspirin",
    rxcui: "1191",
    brands: ["ecosprin", "loprin"],
    name: { en: "Aspirin", bn: "অ্যাসপিরিন" },
    purpose: {
      en: "At a low dose, it stops blood clots from forming. This helps prevent heart attack and stroke.",
      bn: "কম মাত্রায় রক্ত জমাট বাঁধতে বাধা দেয়। এতে হার্ট অ্যাটাক ও স্ট্রোক প্রতিরোধে সাহায্য হয়।",
    },
    howToTake: {
      en: [
        "Take it after food, to protect your stomach.",
        "Take it at the same time every day, with a full glass of water.",
        "Swallow coated (EC) tablets whole.",
        "Avoid alcohol. It raises the risk of stomach bleeding.",
        "Do not add ibuprofen, diclofenac or other painkillers without asking your doctor.",
        "If you have a fever that could be dengue, ask a doctor before your next dose.",
      ],
      bn: [
        "পাকস্থলী রক্ষা করতে খাবারের পরে খান।",
        "প্রতিদিন একই সময়ে পুরো এক গ্লাস জল দিয়ে খান।",
        "কোটেড (EC) ট্যাবলেট না ভেঙে গিলে খান।",
        "মদ্যপান এড়িয়ে চলুন। এতে পাকস্থলীতে রক্তক্ষরণের ঝুঁকি বাড়ে।",
        "ডাক্তারকে না জিজ্ঞেস করে আইবুপ্রোফেন, ডাইক্লোফেনাক বা অন্য ব্যথার ওষুধ খাবেন না।",
        "জ্বর হলে এবং ডেঙ্গু সন্দেহ হলে পরের ডোজের আগে ডাক্তারকে জিজ্ঞেস করুন।",
      ],
    },
    commonSideEffects: {
      en: ["Heartburn or upset stomach", "Bruising easily", "Small cuts bleeding a little longer"],
      bn: ["বুক জ্বালা বা পেটের অস্বস্তি", "সহজে কালশিটে পড়া", "ছোট কাটায় একটু বেশি সময় রক্ত পড়া"],
    },
    redFlagSymptoms: {
      en: ["Black stools, or vomit with blood or like coffee grounds", "Bleeding that does not stop", "Sudden severe headache, or weakness on one side of the body", "Wheezing, or swelling of the face or lips"],
      bn: ["কালো পায়খানা, অথবা বমিতে রক্ত বা কফির গুঁড়োর মতো কিছু", "রক্ত পড়া বন্ধ না হওয়া", "হঠাৎ তীব্র মাথাব্যথা, বা শরীরের এক পাশ দুর্বল হয়ে যাওয়া", "শ্বাসে সাঁই সাঁই শব্দ, বা মুখ-ঠোঁট ফুলে যাওয়া"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "Do not stop suddenly without your heart doctor's advice, especially if you have a stent. A clot can form. Tell your dentist or surgeon that you take it.",
      bn: "হৃদরোগের ডাক্তারের পরামর্শ ছাড়া হঠাৎ বন্ধ করবেন না, বিশেষ করে স্টেন্ট থাকলে। রক্ত জমাট বাঁধতে পারে। দাঁতের ডাক্তার বা সার্জনকে জানান যে আপনি এটি খান।",
    },
  },
  {
    generic: "clopidogrel",
    rxcui: "32968",
    brands: ["clopilet", "clopivas", "plavix", "deplatt"],
    name: { en: "Clopidogrel", bn: "ক্লোপিডোগ্রেল" },
    purpose: {
      en: "Keeps blood cells from sticking together, so clots do not form. It helps prevent heart attack and stroke, and keeps stents open.",
      bn: "রক্তকণিকাকে একসঙ্গে আটকে জমাট বাঁধতে দেয় না। হার্ট অ্যাটাক ও স্ট্রোক প্রতিরোধ করে এবং স্টেন্ট খোলা রাখতে সাহায্য করে।",
    },
    howToTake: {
      en: [
        "Take it before or after food. Both are fine.",
        "Take it once a day at the same time, with water.",
        "Avoid the acidity medicines omeprazole and esomeprazole. They can make it work less well.",
        "Do not add ibuprofen, diclofenac or other painkillers without asking your doctor.",
        "Limit alcohol. It raises the risk of stomach bleeding.",
      ],
      bn: [
        "খাবারের আগে বা পরে, যেকোনো সময় খাওয়া যায়।",
        "দিনে একবার একই সময়ে জল দিয়ে খান।",
        "অ্যাসিডিটির ওষুধ ওমিপ্রাজল ও ইসোমিপ্রাজল এড়িয়ে চলুন। এতে এই ওষুধের কাজ কমে যেতে পারে।",
        "ডাক্তারকে না জিজ্ঞেস করে আইবুপ্রোফেন, ডাইক্লোফেনাক বা অন্য ব্যথার ওষুধ খাবেন না।",
        "মদ্যপান কম করুন। এতে পাকস্থলীতে রক্তক্ষরণের ঝুঁকি বাড়ে।",
      ],
    },
    commonSideEffects: {
      en: ["Bruising easily", "Nosebleeds", "Small cuts bleeding longer", "Upset stomach or loose motions"],
      bn: ["সহজে কালশিটে পড়া", "নাক দিয়ে রক্ত পড়া", "ছোট কাটায় বেশি সময় রক্ত পড়া", "পেটের অস্বস্তি বা পাতলা পায়খানা"],
    },
    redFlagSymptoms: {
      en: ["Black stools, or blood in vomit or urine", "Bleeding that does not stop", "Sudden severe headache, confusion, or weakness on one side", "Purple skin spots with fever, or yellow skin or eyes", "New chest pain"],
      bn: ["কালো পায়খানা, অথবা বমি বা প্রস্রাবে রক্ত", "রক্ত পড়া বন্ধ না হওয়া", "হঠাৎ তীব্র মাথাব্যথা, বিভ্রান্তি, বা এক পাশ দুর্বল হওয়া", "জ্বরের সঙ্গে ত্বকে বেগুনি দাগ, বা ত্বক-চোখ হলুদ হওয়া", "নতুন করে বুকে ব্যথা"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "Never stop suddenly without your heart doctor's advice. If you have a stent, stopping can cause a heart attack. Tell your dentist or surgeon that you take it.",
      bn: "হৃদরোগের ডাক্তারের পরামর্শ ছাড়া কখনও হঠাৎ বন্ধ করবেন না। স্টেন্ট থাকলে বন্ধ করলে হার্ট অ্যাটাক হতে পারে। দাঁতের ডাক্তার বা সার্জনকে জানান যে আপনি এটি খান।",
    },
  },
  {
    generic: "aceclofenac",
    rxcui: "16689",
    brands: ["zerodol", "hifenac"],
    name: { en: "Aceclofenac", bn: "অ্যাসিক্লোফেনাক" },
    purpose: {
      en: "A painkiller that reduces pain, swelling and stiffness, for example in the joints or back.",
      bn: "ব্যথার ওষুধ। গাঁট বা পিঠের ব্যথা, ফোলা ও শক্তভাব কমায়।",
    },
    howToTake: {
      en: [
        "Take it after food, with a full glass of water. Never on an empty stomach.",
        "Use it for the shortest time your doctor advises.",
        "Avoid alcohol. It raises the risk of stomach bleeding.",
        "Do not take it with other painkillers such as ibuprofen or diclofenac.",
        "Ask your doctor first if you have kidney, heart, liver or stomach ulcer problems, take a blood thinner, or are pregnant.",
      ],
      bn: [
        "খাবারের পরে পুরো এক গ্লাস জল দিয়ে খান। কখনও খালি পেটে নয়।",
        "ডাক্তার যত কম দিন বলেছেন, শুধু তত দিনই খান।",
        "মদ্যপান এড়িয়ে চলুন। এতে পাকস্থলীতে রক্তক্ষরণের ঝুঁকি বাড়ে।",
        "আইবুপ্রোফেন বা ডাইক্লোফেনাকের মতো অন্য ব্যথার ওষুধের সঙ্গে খাবেন না।",
        "কিডনি, হার্ট, লিভার বা পেটের আলসারের সমস্যা থাকলে, রক্ত পাতলা করার ওষুধ খেলে বা গর্ভবতী হলে আগে ডাক্তারকে জিজ্ঞেস করুন।",
      ],
    },
    commonSideEffects: {
      en: ["Acidity or stomach pain", "Nausea or loose motions", "Dizziness"],
      bn: ["অ্যাসিডিটি বা পেটে ব্যথা", "বমি ভাব বা পাতলা পায়খানা", "মাথা ঘোরা"],
    },
    redFlagSymptoms: {
      en: ["Black stools, or blood in vomit", "Chest pain, or sudden weakness on one side", "Passing very little urine, or swollen legs", "Skin rash with blisters", "Swelling of the face, or trouble breathing"],
      bn: ["কালো পায়খানা, বা বমিতে রক্ত", "বুকে ব্যথা, বা হঠাৎ এক পাশ দুর্বল হওয়া", "প্রস্রাব খুব কমে যাওয়া, বা পা ফুলে যাওয়া", "ফোসকাসহ ত্বকে র‍্যাশ", "মুখ ফুলে যাওয়া, বা শ্বাসকষ্ট"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "This is usually a short-term medicine. If your doctor said to take it only for pain, you can stop when the pain goes. See your doctor if you still need it after the days prescribed.",
      bn: "এটি সাধারণত অল্প দিনের ওষুধ। ডাক্তার শুধু ব্যথার জন্য দিয়ে থাকলে ব্যথা কমলে বন্ধ করা যায়। নির্ধারিত দিনের পরেও দরকার হলে ডাক্তার দেখান।",
    },
  },
  {
    generic: "atorvastatin",
    rxcui: "83367",
    brands: ["atorva", "storvas", "lipitor", "tonact"],
    name: { en: "Atorvastatin", bn: "অ্যাটোরভাস্ট্যাটিন" },
    purpose: {
      en: "Lowers bad cholesterol (LDL) in the blood. This helps prevent heart attack and stroke.",
      bn: "রক্তে খারাপ কোলেস্টেরল (LDL) কমায়। এতে হার্ট অ্যাটাক ও স্ট্রোক প্রতিরোধে সাহায্য হয়।",
    },
    howToTake: {
      en: [
        "Take it before or after food. Both are fine.",
        "Take it once a day at the same time. Many people take it at night.",
        "Avoid large amounts of grapefruit or its juice.",
        "Limit alcohol, to protect your liver.",
        "Do not take it if you are pregnant or breastfeeding, unless your doctor says so.",
      ],
      bn: [
        "খাবারের আগে বা পরে, যেকোনো সময় খাওয়া যায়।",
        "দিনে একবার একই সময়ে খান। অনেকে রাতে খান।",
        "বেশি পরিমাণে গ্রেপফ্রুট বা তার রস এড়িয়ে চলুন।",
        "লিভার ভালো রাখতে মদ্যপান কম করুন।",
        "গর্ভবতী হলে বা বুকের দুধ খাওয়ালে, ডাক্তার না বললে খাবেন না।",
      ],
    },
    commonSideEffects: {
      en: ["Mild muscle or joint ache", "Loose motions or upset stomach", "Cold-like symptoms"],
      bn: ["হালকা পেশি বা গাঁটের ব্যথা", "পাতলা পায়খানা বা পেটের অস্বস্তি", "সর্দির মতো লক্ষণ"],
    },
    redFlagSymptoms: {
      en: ["Severe muscle pain, tenderness or weakness with no clear cause", "Dark, cola-coloured urine", "Yellow skin or eyes", "Swelling of the face, or trouble breathing"],
      bn: ["কারণ ছাড়া তীব্র পেশি ব্যথা বা দুর্বলতা", "গাঢ়, কোলার রঙের প্রস্রাব", "ত্বক বা চোখ হলুদ হওয়া", "মুখ ফুলে যাওয়া, বা শ্বাসকষ্ট"],
    },
    missedDoseRule: {
      en: "Take it when you remember. If the next dose is less than 12 hours away, skip the missed one.",
      bn: "মনে পড়লে খেয়ে নিন। পরের ডোজের ১২ ঘণ্টার কম বাকি থাকলে বাদ পড়া ডোজটি আর খাবেন না।",
    },
    stoppingRule: {
      en: "Do not stop on your own when your cholesterol is normal. It is normal because of the medicine. For severe muscle pain, call your doctor straight away.",
      bn: "কোলেস্টেরল স্বাভাবিক হলেও নিজে থেকে বন্ধ করবেন না। ওষুধের জন্যই তা স্বাভাবিক আছে। তীব্র পেশি ব্যথা হলে সঙ্গে সঙ্গে ডাক্তারকে ফোন করুন।",
    },
  },
  {
    generic: "pantoprazole",
    rxcui: "40790",
    brands: ["pan", "pantocid", "pantop"],
    name: { en: "Pantoprazole", bn: "প্যান্টোপ্রাজল" },
    purpose: {
      en: "Reduces stomach acid. It treats acidity and ulcers, and can protect the stomach while you take other medicines.",
      bn: "পাকস্থলীর অ্যাসিড কমায়। অ্যাসিডিটি ও আলসারের চিকিৎসা করে, এবং অন্য ওষুধ খাওয়ার সময় পাকস্থলী রক্ষা করতে পারে।",
    },
    howToTake: {
      en: [
        "Take it before food, about 30 minutes before breakfast.",
        "Swallow the tablet whole with water. Do not crush or chew it.",
        "Take it at the same time every day.",
        "Spicy food, alcohol and smoking can make acidity worse.",
      ],
      bn: [
        "খাবারের আগে খান, সকালের জলখাবারের প্রায় ৩০ মিনিট আগে।",
        "ট্যাবলেট জল দিয়ে গোটা গিলে খান। ভাঙবেন বা চিবোবেন না।",
        "প্রতিদিন একই সময়ে খান।",
        "ঝাল খাবার, মদ ও ধূমপানে অ্যাসিডিটি বাড়তে পারে।",
      ],
    },
    commonSideEffects: {
      en: ["Headache", "Loose motions or constipation", "Gas or stomach pain"],
      bn: ["মাথাব্যথা", "পাতলা পায়খানা বা কোষ্ঠকাঠিন্য", "গ্যাস বা পেটে ব্যথা"],
    },
    redFlagSymptoms: {
      en: ["Black stools, or blood in vomit", "Severe watery loose motions that do not stop", "Fits, muscle spasms or an uneven heartbeat", "Swelling of the face, or trouble breathing"],
      bn: ["কালো পায়খানা, বা বমিতে রক্ত", "তীব্র জলের মতো পায়খানা যা থামছে না", "খিঁচুনি, পেশিতে টান বা অনিয়মিত হৃদস্পন্দন", "মুখ ফুলে যাওয়া, বা শ্বাসকষ্ট"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "Take it for as long as your doctor says. After long use, acidity can come back if you stop suddenly, so ask your doctor how to stop.",
      bn: "ডাক্তার যত দিন বলেছেন তত দিন খান। অনেক দিন খাওয়ার পর হঠাৎ বন্ধ করলে অ্যাসিডিটি ফিরে আসতে পারে, তাই কীভাবে বন্ধ করবেন ডাক্তারকে জিজ্ঞেস করুন।",
    },
  },
  {
    generic: "metoprolol",
    rxcui: "6918",
    brands: ["metolar", "betaloc"],
    name: { en: "Metoprolol", bn: "মেটোপ্রোলল" },
    purpose: {
      en: "Slows the heart and lowers blood pressure, so the heart does not have to work so hard.",
      bn: "হৃদস্পন্দন ধীর করে ও রক্তচাপ কমায়, ফলে হার্টের উপর চাপ কমে।",
    },
    howToTake: {
      en: [
        "Take it with food or just after food.",
        "Take it at the same times every day, with water.",
        "Get up slowly. It can make you dizzy.",
        "Limit alcohol. It can lower your blood pressure too much.",
        "If you have diabetes, check your sugar often. This medicine can hide the fast heartbeat that warns of low sugar.",
        "Tell your doctor if you have asthma.",
      ],
      bn: [
        "খাবারের সঙ্গে বা ঠিক পরে খান।",
        "প্রতিদিন একই সময়ে জল দিয়ে খান।",
        "ধীরে ধীরে উঠে দাঁড়ান। মাথা ঘুরতে পারে।",
        "মদ্যপান কম করুন। এতে রক্তচাপ খুব কমে যেতে পারে।",
        "ডায়াবেটিস থাকলে ঘন ঘন সুগার মাপুন। শর্করা কমলে যে বুক ধড়ফড় হয়, এই ওষুধ তা লুকিয়ে রাখতে পারে।",
        "হাঁপানি থাকলে ডাক্তারকে জানান।",
      ],
    },
    commonSideEffects: {
      en: ["Tiredness", "Dizziness", "Cold hands and feet", "Slower heartbeat"],
      bn: ["ক্লান্তি", "মাথা ঘোরা", "হাত-পা ঠান্ডা হওয়া", "হৃদস্পন্দন ধীর হওয়া"],
    },
    redFlagSymptoms: {
      en: ["Fainting, or a very slow heartbeat", "Wheezing or trouble breathing", "New or worse chest pain", "Swollen legs with sudden weight gain"],
      bn: ["অজ্ঞান হওয়া, বা হৃদস্পন্দন খুব ধীর হওয়া", "শ্বাসে সাঁই সাঁই শব্দ বা শ্বাসকষ্ট", "নতুন বা বেড়ে যাওয়া বুকে ব্যথা", "পা ফোলা ও হঠাৎ ওজন বেড়ে যাওয়া"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "Never stop suddenly. It can cause chest pain or a heart attack. Your doctor will reduce the dose slowly.",
      bn: "কখনও হঠাৎ বন্ধ করবেন না। বুকে ব্যথা বা হার্ট অ্যাটাক হতে পারে। ডাক্তার ধীরে ধীরে ডোজ কমাবেন।",
    },
  },
  {
    generic: "ticagrelor",
    rxcui: "1116632",
    brands: ["brilinta"],
    name: { en: "Ticagrelor", bn: "টিকাগ্রেলর" },
    purpose: {
      en: "Keeps blood clots from forming after a heart attack or a stent.",
      bn: "হার্ট অ্যাটাক বা স্টেন্টের পরে রক্ত জমাট বাঁধতে দেয় না।",
    },
    howToTake: {
      en: [
        "Take it before or after food. Both are fine.",
        "It is usually taken twice a day, about 12 hours apart.",
        "If you also take aspirin, keep to the low dose your doctor gave you. More than 100 mg a day can make this medicine work less well.",
        "Do not add ibuprofen, diclofenac or other painkillers without asking your doctor.",
        "Limit alcohol. It raises the risk of bleeding.",
      ],
      bn: [
        "খাবারের আগে বা পরে, যেকোনো সময় খাওয়া যায়।",
        "সাধারণত দিনে দুবার, প্রায় ১২ ঘণ্টা অন্তর খেতে হয়।",
        "সঙ্গে অ্যাসপিরিন খেলে ডাক্তারের দেওয়া কম ডোজই খান। দিনে ১০০ মিলিগ্রামের বেশি হলে এই ওষুধের কাজ কমে যেতে পারে।",
        "ডাক্তারকে না জিজ্ঞেস করে আইবুপ্রোফেন, ডাইক্লোফেনাক বা অন্য ব্যথার ওষুধ খাবেন না।",
        "মদ্যপান কম করুন। এতে রক্তক্ষরণের ঝুঁকি বাড়ে।",
      ],
    },
    commonSideEffects: {
      en: ["Bruising easily or nosebleeds", "Mild breathlessness", "Small cuts bleeding longer"],
      bn: ["সহজে কালশিটে পড়া বা নাক দিয়ে রক্ত পড়া", "হালকা শ্বাসকষ্ট", "ছোট কাটায় বেশি সময় রক্ত পড়া"],
    },
    redFlagSymptoms: {
      en: ["Black stools, or blood in vomit or urine", "Bleeding that does not stop", "Sudden severe headache, or weakness on one side", "New chest pain, fainting, or severe breathlessness"],
      bn: ["কালো পায়খানা, অথবা বমি বা প্রস্রাবে রক্ত", "রক্ত পড়া বন্ধ না হওয়া", "হঠাৎ তীব্র মাথাব্যথা, বা এক পাশ দুর্বল হওয়া", "নতুন বুকে ব্যথা, অজ্ঞান হওয়া, বা তীব্র শ্বাসকষ্ট"],
    },
    missedDoseRule: {
      en: "Skip the missed dose. Take your next tablet at its usual time.",
      bn: "বাদ পড়া ডোজটি আর খাবেন না। পরের ট্যাবলেটটি নির্দিষ্ট সময়ে খান।",
    },
    stoppingRule: {
      en: "Never stop suddenly without your heart doctor's advice. Stopping early can block a stent and cause a heart attack.",
      bn: "হৃদরোগের ডাক্তারের পরামর্শ ছাড়া কখনও হঠাৎ বন্ধ করবেন না। আগে বন্ধ করলে স্টেন্ট বন্ধ হয়ে হার্ট অ্যাটাক হতে পারে।",
    },
  },
  {
    generic: "levothyroxine",
    rxcui: "10582",
    brands: ["thyronorm", "eltroxin", "thyrox"],
    name: { en: "Levothyroxine", bn: "লেভোথাইরক্সিন" },
    purpose: {
      en: "Replaces the thyroid hormone your body is not making enough of.",
      bn: "শরীরে যে থাইরয়েড হরমোন কম তৈরি হচ্ছে, তার ঘাটতি পূরণ করে।",
    },
    howToTake: {
      en: [
        "Take it on an empty stomach, 30 to 60 minutes before breakfast.",
        "Take it with plain water only, not with tea, coffee or milk.",
        "Take it at the same time every morning.",
        "Keep a 4-hour gap from iron, calcium and antacid medicines.",
      ],
      bn: [
        "খালি পেটে খান, সকালের জলখাবারের ৩০ থেকে ৬০ মিনিট আগে।",
        "শুধু জল দিয়ে খান, চা, কফি বা দুধ দিয়ে নয়।",
        "প্রতিদিন সকালে একই সময়ে খান।",
        "আয়রন, ক্যালসিয়াম ও অ্যান্টাসিড ওষুধের সঙ্গে ৪ ঘণ্টার ব্যবধান রাখুন।",
      ],
    },
    commonSideEffects: {
      en: ["Few side effects at the right dose", "If the dose is too high: sweating, shaking, trouble sleeping or weight loss"],
      bn: ["সঠিক ডোজে পার্শ্বপ্রতিক্রিয়া কম", "ডোজ বেশি হলে: ঘাম, কাঁপুনি, ঘুমের সমস্যা বা ওজন কমা"],
    },
    redFlagSymptoms: {
      en: ["Chest pain", "Fast, pounding or uneven heartbeat", "Trouble breathing"],
      bn: ["বুকে ব্যথা", "দ্রুত, জোরে বা অনিয়মিত হৃদস্পন্দন", "শ্বাসকষ্ট"],
    },
    missedDoseRule: MISSED_DAILY,
    stoppingRule: {
      en: "Do not stop when you feel better. Most people need it for life, with regular TSH blood tests.",
      bn: "ভালো লাগলেও বন্ধ করবেন না। বেশিরভাগ মানুষকে এটি সারাজীবন খেতে হয়, সঙ্গে নিয়মিত TSH রক্ত পরীক্ষা।",
    },
  },
  {
    generic: "paracetamol",
    rxcui: "161",
    brands: ["acetaminophen", "dolo", "crocin", "calpol", "pacimol"],
    name: { en: "Paracetamol", bn: "প্যারাসিটামল" },
    purpose: {
      en: "Brings down fever. It also eases mild to moderate pain, such as headache, toothache or body ache.",
      bn: "জ্বর কমায়। মাথাব্যথা, দাঁতব্যথা বা গা-ব্যথার মতো হালকা থেকে মাঝারি ব্যথাও কমায়।",
    },
    howToTake: {
      en: [
        "Take it before or after food. Both are fine.",
        "Leave at least 4 to 6 hours between doses.",
        "Adults should never take more than 4 grams (4,000 mg) in 24 hours, counting every medicine that contains it.",
        "Ask your doctor for a lower limit if you weigh under 50 kg, drink alcohol often, or have liver problems.",
        "Many cold, flu and pain medicines also contain paracetamol. Check the label, and do not take two together.",
        "Avoid alcohol. Together they can harm the liver.",
      ],
      bn: [
        "খাবারের আগে বা পরে, যেকোনো সময় খাওয়া যায়।",
        "দুটি ডোজের মধ্যে অন্তত ৪ থেকে ৬ ঘণ্টা ব্যবধান রাখুন।",
        "প্রাপ্তবয়স্করা সব ওষুধ মিলিয়ে ২৪ ঘণ্টায় ৪ গ্রামের (৪,০০০ মিলিগ্রাম) বেশি কখনও খাবেন না।",
        "ওজন ৫০ কেজির কম হলে, প্রায়ই মদ্যপান করলে বা লিভারের সমস্যা থাকলে ডাক্তারকে জিজ্ঞেস করুন। সীমা আরও কম হতে পারে।",
        "সর্দি, ফ্লু ও ব্যথার অনেক ওষুধেও প্যারাসিটামল থাকে। লেবেল দেখে নিন, দুটি একসঙ্গে খাবেন না।",
        "মদ্যপান এড়িয়ে চলুন। এতে লিভারের ক্ষতি হতে পারে।",
      ],
    },
    commonSideEffects: {
      en: ["Side effects are rare at the right dose", "Mild nausea"],
      bn: ["সঠিক ডোজে পার্শ্বপ্রতিক্রিয়া খুব কম", "হালকা বমি ভাব"],
    },
    redFlagSymptoms: {
      en: ["You took more than the daily limit, even if you feel well", "Yellow skin or eyes, dark urine, or pain in the upper right of the belly", "Skin rash, blisters or peeling skin", "Swelling of the face, or trouble breathing"],
      bn: ["দিনের সীমার বেশি খেয়ে ফেলা, ভালো লাগলেও", "ত্বক বা চোখ হলুদ হওয়া, গাঢ় প্রস্রাব, বা পেটের উপরে ডান দিকে ব্যথা", "ত্বকে র‍্যাশ, ফোসকা বা চামড়া ওঠা", "মুখ ফুলে যাওয়া, বা শ্বাসকষ্ট"],
    },
    missedDoseRule: {
      en: "If you take it only when you need it, there is no missed dose. If your doctor gave fixed times, take it when you remember, then wait at least 4 to 6 hours before the next one.",
      bn: "শুধু দরকার হলে খেলে ডোজ বাদ পড়ার কিছু নেই। ডাক্তার নির্দিষ্ট সময়ে খেতে বললে মনে পড়লেই খেয়ে নিন, তারপর পরের ডোজের আগে অন্তত ৪ থেকে ৬ ঘণ্টা অপেক্ষা করুন।",
    },
    stoppingRule: {
      en: "You can stop when the fever or pain goes. See your doctor if a fever lasts more than 3 days, or if the pain does not go.",
      bn: "জ্বর বা ব্যথা চলে গেলে বন্ধ করা যায়। জ্বর ৩ দিনের বেশি থাকলে বা ব্যথা না কমলে ডাক্তার দেখান।",
    },
  },
];

/** Brands that hold more than one medicine, written out as their ingredients. */
export const COMBINATION_BRANDS: Record<string, string[]> = {
  "zerodol p": ["aceclofenac", "paracetamol"],
};

/**
 * Names used in India whose official US name differs, all checked on RxNorm.
 * RxNorm gives the same answer live; this list is for when it cannot be reached.
 */
export const US_NAMES: Record<string, string> = {
  paracetamol: "acetaminophen",
  salbutamol: "albuterol",
  frusemide: "furosemide",
  glibenclamide: "glyburide",
  adrenaline: "epinephrine",
  noradrenaline: "norepinephrine",
  lignocaine: "lidocaine",
  amoxycillin: "amoxicillin",
  thyroxine: "levothyroxine",
  torasemide: "torsemide",
  rifampicin: "rifampin",
  ciclosporin: "cyclosporine",
  cefalexin: "cephalexin",
  phenobarbitone: "phenobarbital",
};
