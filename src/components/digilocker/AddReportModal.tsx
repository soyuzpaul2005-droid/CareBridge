"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FileUp, LoaderCircle, Plus, Trash2, X } from "lucide-react";
import { todayInKolkata } from "@/lib/dates";
import { inferTherapeuticClass, parseNumeric } from "@/lib/digilocker/fromExtraction";
import type { DocumentRecord, ExtractedPayload, LabVitalEntry, MedicationTiming } from "@/lib/digilocker/types";
import { shrinkDocumentPhoto } from "@/lib/image";
import type { Lang } from "@/lib/types";
import { reportTitle } from "@/lib/whatsapp/reportIndex";
import { useI18n } from "../LanguageProvider";

const TEXT = {
  title: { en: "Add a report or prescription", bn: "রিপোর্ট বা প্রেসক্রিপশন যোগ করুন" },
  help: {
    en: "Add a photo or PDF and say what is on it, so you can ask for it in WhatsApp.",
    bn: "ছবি বা PDF দিন এবং এতে কী আছে লিখুন, যাতে WhatsApp-এ চাইতে পারেন।",
  },
  close: { en: "Close", bn: "বন্ধ করুন" },
  file: { en: "Choose a photo or PDF", bn: "ছবি বা PDF বেছে নিন" },
  fileHelp: { en: "JPG, PNG, WebP, or a PDF under 3 MB", bn: "JPG, PNG, WebP, অথবা ৩ MB-এর কম PDF" },
  reading: { en: "Reading the photo…", bn: "ছবি পড়া হচ্ছে…" },
  readOk: { en: "Read from your photo. Check every line against the paper.", bn: "ছবি থেকে পড়া হয়েছে। প্রতিটি লাইন কাগজের সঙ্গে মিলিয়ে নিন।" },
  typeIn: { en: "The file is ready. Type in what the paper says.", bn: "ফাইল তৈরি। কাগজে যা লেখা আছে তা লিখুন।" },
  badFile: { en: "This file cannot be used. Choose a JPG, PNG, WebP, or a PDF under 3 MB.", bn: "এই ফাইল ব্যবহার করা যাচ্ছে না। JPG, PNG, WebP বা ৩ MB-এর কম PDF দিন।" },
  kind: { en: "What is it?", bn: "এটি কী?" },
  lab_report: { en: "Lab report", bn: "ল্যাব রিপোর্ট" },
  prescription: { en: "Prescription", bn: "প্রেসক্রিপশন" },
  discharge_summary: { en: "Discharge summary", bn: "ডিসচার্জ সামারি" },
  date: { en: "Date on the paper", bn: "কাগজের তারিখ" },
  place: { en: "Hospital or lab", bn: "হাসপাতাল বা ল্যাব" },
  doctor: { en: "Doctor (optional)", bn: "ডাক্তার (ঐচ্ছিক)" },
  tests: { en: "Test results", bn: "পরীক্ষার ফল" },
  test: { en: "Test", bn: "পরীক্ষা" },
  value: { en: "Result", bn: "ফল" },
  unit: { en: "Unit", bn: "একক" },
  flag: { en: "Marked as", bn: "চিহ্ন" },
  normal: { en: "Normal", bn: "স্বাভাবিক" },
  high: { en: "High", bn: "বেশি" },
  low: { en: "Low", bn: "কম" },
  critical: { en: "Critical", bn: "বিপজ্জনক" },
  addTest: { en: "Add a test", bn: "পরীক্ষা যোগ করুন" },
  medicines: { en: "Medicines", bn: "ওষুধ" },
  medicine: { en: "Medicine", bn: "ওষুধ" },
  dose: { en: "Dose, as written", bn: "ডোজ, যেমন লেখা" },
  often: { en: "How often, as written", bn: "কতবার, যেমন লেখা" },
  morning: { en: "Morning", bn: "সকাল" },
  afternoon: { en: "Afternoon", bn: "দুপুর" },
  night: { en: "Night", bn: "রাত" },
  takingNow: { en: "These medicines are taken now", bn: "এই ওষুধগুলি এখন খাওয়া হচ্ছে" },
  addMedicine: { en: "Add a medicine", bn: "ওষুধ যোগ করুন" },
  diagnosis: { en: "Diagnosis (optional)", bn: "রোগ (ঐচ্ছিক)" },
  remove: { en: "Remove", bn: "বাদ দিন" },
  nothing: { en: "Add a file, a test result, a medicine or a diagnosis first.", bn: "আগে ফাইল, পরীক্ষার ফল, ওষুধ বা রোগ যোগ করুন।" },
  save: { en: "Save report", bn: "রিপোর্ট সেভ করুন" },
  failed: { en: "The file could not be saved. Check your connection and try again.", bn: "ফাইল সেভ হয়নি। সংযোগ দেখে আবার চেষ্টা করুন।" },
} satisfies Record<string, Record<Lang, string>>;

type Lab = { name: string; value: string; unit: string; flag: LabVitalEntry["referenceFlag"] };
type Medicine = { name: string; dose: string; frequency: string; timing: MedicationTiming[] };

const PARTS = ["morning", "afternoon", "night"] as const;
const MAX_PDF = 3_000_000;
const INPUT = "mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-[#c9c4b8] bg-white px-3 text-[15px] font-normal focus:border-[#183428] focus:outline-2 focus:outline-[#183428]";
const LABEL = "block min-w-0 text-xs font-semibold text-[#364f42]";
const ADD = "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-[#183428] px-4 text-sm font-semibold hover:bg-[#efece4]";

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

interface AddReportModalProps {
  patientId: string;
  onClose: () => void;
  /** Keeps the photo or PDF on the server. */
  onSaveFile: (docId: string, dataUrl: string) => Promise<void>;
  /** takingNow: the medicines on it are taken today, not only in the past. */
  onSave: (doc: DocumentRecord, takingNow: boolean) => void;
}

/** For signed-in people: a real report, with its photo or PDF. Nothing here is ever sample data. Mount it to open it. */
export function AddReportModal({ patientId, onClose, onSaveFile, onSave }: AddReportModalProps) {
  const { lang } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<{ name: string; dataUrl: string } | null>(null);
  const [state, setState] = useState<"idle" | "reading" | "read" | "type" | "saving">("idle");
  const [problem, setProblem] = useState<keyof typeof TEXT | null>(null);
  const [type, setType] = useState<DocumentRecord["type"]>("lab_report");
  const [date, setDate] = useState("");
  const [place, setPlace] = useState("");
  const [doctor, setDoctor] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [labs, setLabs] = useState<Lab[]>([{ name: "", value: "", unit: "", flag: "normal" }]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [allergies, setAllergies] = useState<ExtractedPayload["allergies"]>([]);
  const [takingNow, setTakingNow] = useState(true);
  const busy = state === "reading" || state === "saving";

  useEffect(() => ref.current?.showModal(), []);

  const setLab = (i: number, patch: Partial<Lab>) => setLabs(labs.map((l, n) => (n === i ? { ...l, ...patch } : l)));
  const setMedicine = (i: number, patch: Partial<Medicine>) =>
    setMedicines(medicines.map((m, n) => (n === i ? { ...m, ...patch } : m)));

  const pickType = (next: DocumentRecord["type"]) => {
    setType(next);
    if (next !== "lab_report" && medicines.length === 0) setMedicines([{ name: "", dose: "", frequency: "", timing: [] }]);
  };

  const choose = async (picked: File | undefined) => {
    if (!picked) return;
    setProblem(null);
    setFile(null);
    const isPdf = picked.type === "application/pdf";
    if (isPdf ? picked.size > MAX_PDF : !picked.type.startsWith("image/")) return setProblem("badFile");
    setState("reading");
    try {
      const blob = isPdf ? picked : await shrinkDocumentPhoto(picked);
      setFile({ name: picked.name, dataUrl: await toDataUrl(blob) });
      if (isPdf) return setState("type");
      const form = new FormData();
      form.append("image", blob, "photo.jpg");
      const res = await fetch("/api/digilocker/extract", { method: "POST", body: form }).catch(() => null);
      const data = res?.ok
        ? ((await res.json()) as { payload: ExtractedPayload; documentType: DocumentRecord["type"] | null; engine: string })
        : null;
      if (data?.engine !== "claude" || !data.documentType) return setState("type");
      const { payload } = data;
      setType(data.documentType);
      setDate(payload.date);
      setPlace(payload.facility === "Clinic / Hospital" ? "" : payload.facility);
      setDoctor(payload.doctor === "Doctor" ? "" : payload.doctor);
      setDiagnosis(payload.diagnoses.map((d) => d.condition).join(", "));
      setLabs(payload.labs.map((l) => ({ name: l.name, value: l.value, unit: l.unit, flag: l.referenceFlag })));
      setMedicines(payload.medications.map((m) => ({ name: m.brandName, dose: m.dose, frequency: m.frequency, timing: m.timing })));
      setAllergies(payload.allergies);
      setState("read");
    } catch {
      setState("idle");
      setProblem("badFile");
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const payload: ExtractedPayload = {
      facility: place.trim(),
      doctor: doctor.trim(),
      date,
      diagnoses: diagnosis.split(",").map((d) => ({ condition: d.trim(), onsetYear: Number(date.slice(0, 4)) })).filter((d) => d.condition),
      labs: labs
        .filter((l) => l.name.trim())
        .map((l) => ({
          name: l.name.trim(),
          value: l.value.trim(),
          numericValue: parseNumeric(l.value),
          unit: l.unit.trim(),
          referenceFlag: l.flag,
        })),
      medications: medicines
        .filter((m) => m.name.trim())
        .map((m) => ({
          genericName: m.name.trim(),
          brandName: m.name.trim(),
          dose: m.dose.trim(),
          frequency: m.frequency.trim(),
          timing: m.timing,
          therapeuticClass: inferTherapeuticClass(m.name),
        })),
      allergies,
    };
    if (!file && !payload.labs.length && !payload.medications.length && !payload.diagnoses.length) return setProblem("nothing");
    const wasRead = state === "read";
    setProblem(null);
    setState("saving");
    const id = `doc-${crypto.randomUUID()}`;
    try {
      if (file) await onSaveFile(id, file.dataUrl);
    } catch {
      setState(wasRead ? "read" : "type");
      return setProblem("failed");
    }
    onSave({
      id,
      patientId,
      type,
      title: reportTitle(type, payload),
      facility: payload.facility,
      date,
      fileName: file?.name ?? reportTitle(type, payload),
      confidenceScore: 1,
      reconciled: true,
      extractedPayload: payload,
      uploadedAt: new Date().toISOString(),
      source: "website",
      ...(file && { hasFile: true }),
    }, takingNow);
    onClose();
  };

  return (
    <dialog
      ref={ref}
      data-lenis-prevent
      aria-labelledby="add-report-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto max-h-[92dvh] w-[min(42rem,calc(100%-1.5rem))] overflow-y-auto rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
    >
      <form onSubmit={submit} className="relative space-y-5 p-5 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-report-title" className="text-xl font-bold">{TEXT.title[lang]}</h2>
            <p className="mt-1 text-sm text-[#4f6459]">{TEXT.help[lang]}</p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label={TEXT.close[lang]} className="cursor-pointer rounded-full p-2 hover:bg-[#efece4]">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <label className="flex cursor-pointer items-center gap-4 rounded-2xl border-2 border-dashed border-[#c9c4b8] bg-white p-4 focus-within:border-[#183428] hover:border-[#183428]">
          {state === "reading" ? <LoaderCircle className="size-7 shrink-0 animate-spin" aria-hidden /> : <FileUp className="size-7 shrink-0" aria-hidden />}
          <span className="min-w-0">
            <span className="block font-semibold [overflow-wrap:anywhere]">{file?.name ?? TEXT.file[lang]}</span>
            <span role="status" className="block text-sm text-[#4f6459]">
              {TEXT[state === "reading" ? "reading" : state === "read" ? "readOk" : state === "type" ? "typeIn" : "fileHelp"][lang]}
            </span>
          </span>
          <input type="file" accept="image/*,application/pdf" disabled={busy} className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
        </label>

        <fieldset disabled={busy} className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <label className={LABEL}>
              {TEXT.kind[lang]}
              <select value={type} onChange={(e) => pickType(e.target.value as DocumentRecord["type"])} className={INPUT}>
                {(["lab_report", "prescription", "discharge_summary"] as const).map((k) => (
                  <option key={k} value={k}>{TEXT[k][lang]}</option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              {TEXT.date[lang]}
              <input type="date" required max={todayInKolkata()} value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
            </label>
            <label className={LABEL}>
              {TEXT.place[lang]}
              <input required maxLength={120} value={place} onChange={(e) => setPlace(e.target.value)} className={INPUT} />
            </label>
            <label className={LABEL}>
              {TEXT.doctor[lang]}
              <input maxLength={120} value={doctor} onChange={(e) => setDoctor(e.target.value)} className={INPUT} />
            </label>
          </div>

          <div>
            <h3 className="font-bold">{TEXT.tests[lang]}</h3>
            {labs.map((lab, i) => (
              <div key={i} className="mt-2 grid grid-cols-2 items-end gap-2 border-b border-[#e4e1d8] pb-3 sm:grid-cols-[1.6fr_1fr_1fr_1fr_auto] sm:border-0 sm:pb-0">
                <label className={LABEL}>{TEXT.test[lang]}<input value={lab.name} maxLength={100} onChange={(e) => setLab(i, { name: e.target.value })} className={INPUT} /></label>
                <label className={LABEL}>{TEXT.value[lang]}<input value={lab.value} maxLength={60} required={lab.name.trim() !== ""} onChange={(e) => setLab(i, { value: e.target.value })} className={INPUT} /></label>
                <label className={LABEL}>{TEXT.unit[lang]}<input value={lab.unit} maxLength={30} onChange={(e) => setLab(i, { unit: e.target.value })} className={INPUT} /></label>
                <label className={LABEL}>
                  {TEXT.flag[lang]}
                  <select value={lab.flag} onChange={(e) => setLab(i, { flag: e.target.value as Lab["flag"] })} className={INPUT}>
                    {(["normal", "high", "low", "critical"] as const).map((f) => <option key={f} value={f}>{TEXT[f][lang]}</option>)}
                  </select>
                </label>
                <RemoveButton label={TEXT.remove[lang]} onClick={() => setLabs(labs.filter((_, n) => n !== i))} />
              </div>
            ))}
            <button type="button" onClick={() => setLabs([...labs, { name: "", value: "", unit: "", flag: "normal" }])} className={`mt-3 ${ADD}`}>
              <Plus className="size-4" aria-hidden />{TEXT.addTest[lang]}
            </button>
          </div>

          <div>
            <h3 className="font-bold">{TEXT.medicines[lang]}</h3>
            {medicines.map((m, i) => (
              <div key={i} className="mt-2 border-b border-[#e4e1d8] pb-3">
                <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-[1.4fr_1fr_1.4fr_auto]">
                  <label className={LABEL}>{TEXT.medicine[lang]}<input value={m.name} maxLength={100} onChange={(e) => setMedicine(i, { name: e.target.value })} className={INPUT} /></label>
                  <label className={LABEL}>{TEXT.dose[lang]}<input value={m.dose} maxLength={60} placeholder="500 mg" required={m.name.trim() !== ""} onChange={(e) => setMedicine(i, { dose: e.target.value })} className={INPUT} /></label>
                  <label className={LABEL}>{TEXT.often[lang]}<input value={m.frequency} maxLength={100} placeholder="1-0-1" required={m.name.trim() !== ""} onChange={(e) => setMedicine(i, { frequency: e.target.value })} className={INPUT} /></label>
                  <RemoveButton label={TEXT.remove[lang]} onClick={() => setMedicines(medicines.filter((_, n) => n !== i))} />
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-sm">
                  {PARTS.map((part) => (
                    <label key={part} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={m.timing.includes(part)}
                        onChange={(e) => setMedicine(i, { timing: e.target.checked ? [...m.timing, part] : m.timing.filter((t) => t !== part) })}
                        className="size-5 accent-[#183428]"
                      />
                      {TEXT[part][lang]}
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" onClick={() => setMedicines([...medicines, { name: "", dose: "", frequency: "", timing: [] }])} className={`mt-3 ${ADD}`}>
              <Plus className="size-4" aria-hidden />{TEXT.addMedicine[lang]}
            </button>
            {medicines.length > 0 && (
              <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
                <input type="checkbox" checked={takingNow} onChange={(e) => setTakingNow(e.target.checked)} className="size-5 accent-[#183428]" />
                {TEXT.takingNow[lang]}
              </label>
            )}
          </div>

          <label className={LABEL}>
            {TEXT.diagnosis[lang]}
            <input maxLength={300} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className={INPUT} />
          </label>
        </fieldset>

        {problem && (
          <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">{TEXT[problem][lang]}</p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#183428] px-6 font-semibold text-[#faf8f3] hover:bg-[#214536] disabled:cursor-default disabled:opacity-60"
        >
          {state === "saving" && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
          {TEXT.save[lang]}
        </button>
      </form>
    </dialog>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="flex size-11 cursor-pointer items-center justify-center rounded-full text-red-800 hover:bg-red-50">
      <Trash2 className="size-4" aria-hidden />
    </button>
  );
}
