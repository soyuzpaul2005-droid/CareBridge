import type { Lang } from "@/lib/types";
import { findReports, type ReportMeta } from "./reportIndex";

/** Messages worth trying in the simulator, made from the reports this patient really has. */
export function suggestions(rows: ReportMeta[], lang: Lang): string[] {
  const bn = lang === "bn";
  const newest = findReports(rows, { words: [], doctor: [] });
  const list: string[] = [];

  const lab = newest.find((r) => r.documentType === "lab_report");
  if (lab) {
    const test = (lab.keywords[0] ?? lab.testOrTitle).replace(/^serum\s+/i, "");
    list.push(bn ? `আমার ${test} রিপোর্ট দিন` : `Give my ${test} report`);
  }

  const prescriptions = newest.filter((r) => r.documentType === "prescription");
  if (prescriptions.length) list.push(bn ? "আমার প্রেসক্রিপশন দিন" : "Give my prescription");

  // A doctor who wrote several shows best why the agent asks for the date too.
  const writtenBy = (doctor: string) => prescriptions.filter((r) => r.doctorName === doctor).length;
  const [rx] = prescriptions
    .filter((r) => r.doctorName)
    .sort((a, b) => writtenBy(b.doctorName) - writtenBy(a.doctorName));
  if (rx) {
    const date = new Intl.DateTimeFormat(bn ? "bn-IN" : "en-IN", {
      day: "numeric",
      month: bn ? "long" : "short",
      timeZone: "UTC",
    }).format(new Date(`${rx.recordDate}T00:00:00Z`));
    list.push(`${date} ${bn ? "ডাঃ" : "Dr."} ${rx.doctorName.split(/\s+/).at(-1)}`);
  }

  return [...list, bn ? "তালিকা" : "LIST"];
}
