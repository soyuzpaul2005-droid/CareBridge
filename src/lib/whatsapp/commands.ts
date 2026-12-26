// Works out what a WhatsApp message asks for. Plain rules, not a language
// model: a fetch must never be guessed, and no message leaves the server.

import { addDays } from "@/lib/dates";
import { normalize, type ReportQuery, type ReportType } from "./reportIndex";

export type Command =
  /** LINK ABCD-EFGH, the code shown on the website. */
  | { kind: "link"; code: string }
  | { kind: "unlink" }
  | { kind: "help" }
  | { kind: "list" }
  /** A number from the last list. */
  | { kind: "pick"; number: number }
  /** Four digits on their own: probably the Vault PIN, which does not belong in a chat. */
  | { kind: "pin" }
  /** asked is true for "GET ..." or "Give my ...", false when it may be an answer or small talk. */
  | { kind: "get"; query: ReportQuery; asked: boolean };

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const monthNumber = (name: string) => MONTHS.indexOf(name.slice(0, 3)) + 1;
const fullYear = (y: string | undefined) => (y ? (y.length === 2 ? 2000 + Number(y) : Number(y)) : undefined);

type DateParts = Pick<ReportQuery, "day" | "month" | "year">;

/** Finds a date, written the ways people write them in India (day before month), and takes it out of the text. */
function takeDate(text: string, today: string): { date: DateParts; rest: string } {
  const patterns: Array<[RegExp, (m: RegExpMatchArray) => DateParts]> = [
    [/\b(20\d\d)-(\d{1,2})-(\d{1,2})\b/, (m) => ({ year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) })],
    [/\b(\d{1,2})([/.-])(\d{1,2})\2(20\d\d|\d\d)\b/, (m) => ({ day: Number(m[1]), month: Number(m[3]), year: fullYear(m[4]) })],
    [/\b(\d{1,2})[/-](\d{1,2})\b/, (m) => ({ day: Number(m[1]), month: Number(m[2]) })],
    [
      new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?[\\s-]*(?:of\\s+)?${MONTH}\\b\\.?(?:[\\s,-]*(20\\d\\d))?`),
      (m) => ({ day: Number(m[1]), month: monthNumber(m[2]), year: fullYear(m[3]) }),
    ],
    [
      new RegExp(`\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:[\\s,]+(20\\d\\d)\\b)?`),
      (m) => ({ month: monthNumber(m[1]), day: Number(m[2]), year: fullYear(m[3]) }),
    ],
    [new RegExp(`\\b${MONTH}\\.?\\s+(20\\d\\d)\\b`), (m) => ({ month: monthNumber(m[1]), year: Number(m[2]) })],
    // A month on its own. Not "may", which is more often the verb.
    [new RegExp(`\\b(?!may\\b)${MONTH}\\b`), (m) => ({ month: monthNumber(m[1]) })],
    [
      /\b(today|aaj|yesterday)\b/,
      (m) => {
        const [year, month, day] = (m[1] === "yesterday" ? addDays(today, -1) : today).split("-").map(Number);
        return { year, month, day };
      },
    ],
  ];

  for (const [pattern, read] of patterns) {
    const m = text.match(pattern);
    if (!m) continue;
    const date = read(m);
    if ((date.day ?? 1) < 1 || (date.day ?? 1) > 31 || (date.month ?? 1) < 1 || (date.month ?? 1) > 12) continue;
    return { date, rest: text.replace(m[0], " ") };
  }
  return { date: {}, rest: text };
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

const ASK = /^(?:(?:please|pls|plz|kindly|can you|could you|i|we)\s+)*(?:get|give|send|show|fetch|share|find|need|want|open)\b/;
/** "LIST", "LATEST", "show me all my reports". Not "my latest report", which asks for one. */
const LIST =
  /^(?:(?:show|send|give|get|see|list) )?(?:of )?(?:me )?(?:all )?(?:my )?(?:(?:latest|recent|list|all)(?: reports)?|reports)$/;
const HELLO = /^(?:hi|hello|hey|help|menu|start|namaste|namaskar|nomoskar)\b/;

/** Words that carry no search meaning, with a few romanised Bengali and Hindi ones people type. */
const FILLER = new Set(
  (
    "get give send show fetch share find need want open please pls plz kindly can could you we me my mine our the an of for from by on dated date " +
    "with and or to is it its that this in at was were have has had report reports document documents doc docs file files record records paper papers copy pdf photo " +
    "amar amake dao din dekhao pathao ta er kar mera meri mujhe do dedo de bhejo dikhao chahiye ka ki ke"
  ).split(" "),
);
/** Of those, the ones that are a surname when they come right after "Dr.". */
const ALSO_SURNAMES = new Set(["de", "kar"]);

const TYPE_WORDS: Record<string, ReportType> = {
  prescription: "prescription",
  prescriptions: "prescription",
  prescribed: "prescription",
  rx: "prescription",
  lab: "lab_report",
  labs: "lab_report",
  test: "lab_report",
  tests: "lab_report",
  blood: "lab_report",
  pathology: "lab_report",
  discharge: "discharge_summary",
  summary: "discharge_summary",
};
const NEWEST = new Set(["latest", "last", "recent", "newest"]);

function parseQuery(text: string, today: string): ReportQuery {
  const { date, rest } = takeDate(text, today);
  const query: ReportQuery = { words: [], doctor: [], ...date };
  /** How many more words can still belong to the name after "Dr.". */
  let nameWords = 0;
  for (const word of rest.split(/[^\p{L}\p{M}\p{N}]+/u)) {
    if (word === "dr" || word === "doctor") nameWords = 2;
    else if (word.length < 2) continue; // An initial, as in "Dr. R. Sen".
    else if (TYPE_WORDS[word]) query.type = TYPE_WORDS[word];
    else if (NEWEST.has(word)) query.newest = true;
    else if (FILLER.has(word) && !(nameWords === 2 && ALSO_SURNAMES.has(word))) continue;
    else if (nameWords > 0) {
      query.doctor.push(word);
      nameWords -= 1;
    } else query.words.push(word);
  }
  return query;
}

/** @param today The date in Kolkata, for "today" and "yesterday". */
export function parseCommand(message: string, today: string): Command {
  const text = normalize(message).replace(/\s+/g, " ").trim();
  const bare = text.replace(/[.!?।]+$/, "");

  const code = bare.match(/^link\s+([a-z0-9]{4})[\s-]?([a-z0-9]{4})$/);
  if (code) return { kind: "link", code: `${code[1]}${code[2]}`.toUpperCase() };
  if (bare === "unlink" || bare === "stop") return { kind: "unlink" };
  if (/^\d{4}$/.test(bare)) return { kind: "pin" };
  if (/^\d{1,2}$/.test(bare)) return { kind: "pick", number: Number(bare) };
  if (LIST.test(bare)) return { kind: "list" };
  if (!bare || (HELLO.test(bare) && bare.split(" ").length <= 3)) return { kind: "help" };
  return { kind: "get", query: parseQuery(bare, today), asked: ASK.test(bare) || /\bmy\b/.test(bare) };
}
