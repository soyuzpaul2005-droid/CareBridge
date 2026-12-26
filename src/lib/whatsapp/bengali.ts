// Bengali words that matter when finding a report, as the English words the
// reports use. Messages and documents both go through this, so "ডাঃ সেন" finds
// "Dr. R. Sen" and "creatinine" finds a report that says ক্রিয়েটিনিন.

const ENGLISH: Record<string, string> = {
  // Commands and small words
  তালিকা: "list",
  লিস্ট: "list",
  সাহায্য: "help",
  নমস্কার: "hello",
  আমার: "my",
  আমাকে: "me",
  দিন: "give",
  দাও: "give",
  পাঠান: "send",
  পাঠাও: "send",
  দেখান: "show",
  দেখাও: "show",
  সর্বশেষ: "latest",
  শেষ: "latest",
  নতুন: "latest",
  আজ: "today",
  আজকের: "today",
  গতকাল: "yesterday",
  // Documents, tests and organs
  রিপোর্ট: "report",
  প্রেসক্রিপশন: "prescription",
  ল্যাব: "lab",
  ডাক্তার: "dr",
  ডক্টর: "dr",
  ডাঃ: "dr",
  ডঃ: "dr",
  "ডা.": "dr",
  "ড.": "dr",
  ক্রিয়েটিনিন: "creatinine",
  কিডনি: "kidney",
  সুগার: "sugar",
  ডায়াবেটিস: "diabetes",
  থাইরয়েড: "thyroid",
  কোলেস্টেরল: "cholesterol",
  হার্ট: "heart",
  লিভার: "liver",
  // Months
  জানুয়ারি: "jan",
  ফেব্রুয়ারি: "feb",
  মার্চ: "march",
  এপ্রিল: "april",
  মে: "may",
  জুন: "june",
  জুলাই: "july",
  আগস্ট: "aug",
  সেপ্টেম্বর: "sep",
  অক্টোবর: "oct",
  নভেম্বর: "nov",
  ডিসেম্বর: "dec",
  // Surnames that many doctors in Kolkata have
  আলি: "ali",
  আহমেদ: "ahmed",
  ইসলাম: "islam",
  কর: "kar",
  কুণ্ডু: "kundu",
  খান: "khan",
  গাঙ্গুলি: "ganguly",
  গুপ্ত: "gupta",
  ঘোষ: "ghosh",
  চক্রবর্তী: "chakraborty",
  চট্টোপাধ্যায়: "chattopadhyay",
  চৌধুরী: "chowdhury",
  চ্যাটার্জি: "chatterjee",
  দত্ত: "dutta",
  দাস: "das",
  দে: "de",
  নাথ: "nath",
  পাল: "pal",
  বন্দ্যোপাধ্যায়: "bandyopadhyay",
  বসু: "basu",
  বিশ্বাস: "biswas",
  বোস: "bose",
  ব্যানার্জি: "banerjee",
  ভট্টাচার্য: "bhattacharya",
  মণ্ডল: "mondal",
  মিত্র: "mitra",
  মুখার্জি: "mukherjee",
  মুখোপাধ্যায়: "mukhopadhyay",
  রহমান: "rahman",
  রায়: "roy",
  সরকার: "sarkar",
  সাহা: "saha",
  সেন: "sen",
  সেনগুপ্ত: "sengupta",
  হালদার: "halder",
  হোসেন: "hossain",
};

/** The long and short i and u are often swapped in names: ব্যানার্জী, ব্যানার্জি. */
const spell = (word: string) => word.normalize("NFC").replace(/ী/g, "ি").replace(/ূ/g, "ু");
const WORDS = new Map(Object.entries(ENGLISH).map(([bn, en]) => [spell(bn), en]));

/** "of", "the" and plurals are written as word endings: সেনের is "Sen's". */
const ENDING = /(?:গুলো|গুলি|টির|টার|টি|টা|ের|র|কে)$/;

export const isBengali = (text: string) => /[\u0980-\u09FF]/.test(text);

/** Replaces the words above and Bengali digits. Anything else stays as it is. */
export function toEnglish(text: string): string {
  if (!isBengali(text)) return text;
  return spell(text)
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .split(/(\s+|[,।?!]+)/)
    .map((word) => WORDS.get(word) ?? WORDS.get(word.replace(ENDING, "")) ?? word)
    .join("");
}
