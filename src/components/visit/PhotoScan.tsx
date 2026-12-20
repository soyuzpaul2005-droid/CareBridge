"use client";

import { useEffect, useId, useState, type DragEvent } from "react";
import { FileScan, FlaskConical, ImagePlus, Info, LoaderCircle, Pill, ShieldAlert, Sparkles, Stethoscope, TriangleAlert } from "lucide-react";
import { api } from "@/lib/api";
import type { ExtractionResult, PrescriptionExtraction } from "@/lib/extraction/schema";
import type { TranslationKey } from "@/lib/i18n";
import type { HospitalId } from "@/lib/types";
import { problemText, type UiProblem } from "@/lib/uiText";
import { useI18n } from "../LanguageProvider";

const DOC_LABEL: Record<PrescriptionExtraction["documentType"], TranslationKey> = {
  prescription: "docPrescription",
  lab_report: "docLabReport",
  discharge_summary: "docDischarge",
  other: "docOther",
  unreadable: "docUnreadable",
};

/** Long edge after shrinking: plenty for handwriting, and well under the 5 MB limit. */
const MAX_EDGE = 2000;

/** Shrink and re-encode as JPEG in the browser. Throws if it cannot decode the file (e.g. HEIC). */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    if (!blob) throw new Error("encode failed");
    return blob;
  } finally {
    bitmap.close();
  }
}

function isEmpty(x: PrescriptionExtraction): boolean {
  return !x.diagnoses.length && !x.medicines.length && !x.allergies.length && !x.labTests.length && !x.notes;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(blob);
  });
}

interface PhotoScanProps {
  patientId: string;
  hospitalId: HospitalId;
  onAdd: (extraction: PrescriptionExtraction, fileName: string, imageDataUrl?: string) => void;
  onError: (err: unknown) => void;
}

/** Upload a photo of a prescription or lab report and review what was read from it. */
export function PhotoScan({ patientId, hospitalId, onAdd, onError }: PhotoScanProps) {
  const { lang, t } = useI18n();
  const ids = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [storedDataUrl, setStoredDataUrl] = useState<string | undefined>(undefined);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ExtractionResult | null>(null);
  /** The built-in TEST DATA sample was read, not a photo. */
  const [sample, setSample] = useState(false);
  const [problem, setProblem] = useState<UiProblem | null>(null);

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  function choose(next: File | null | undefined) {
    setResult(null);
    setSample(false);
    setProblem(null);
    setStoredDataUrl(undefined);
    if (!next) return;
    if (!next.type.startsWith("image/")) return setProblem({ key: "photoBadType" });
    setFile(next);
    setPreview(URL.createObjectURL(next));
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files[0]);
  }

  async function read() {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    setResult(null);
    try {
      let image: Blob;
      try {
        image = await shrink(file);
      } catch {
        return setProblem({ key: "photoBadType" });
      }
      const extraction = await api.extractPrescription(
        patientId,
        hospitalId,
        image,
        file.name.replace(/\.\w+$/, "") + ".jpg",
      );
      try {
        const thumbUrl = await blobToDataUrl(image);
        if (thumbUrl.length <= 450_000) setStoredDataUrl(thumbUrl);
      } catch {
        // Non-fatal
      }
      setResult(extraction);
    } catch (err) {
      onError(err);
      setProblem({ cause: err });
    } finally {
      setBusy(false);
    }
  }

  async function readSample() {
    setBusy(true);
    setProblem(null);
    setResult(null);
    try {
      setResult(await api.sampleExtraction(patientId, hospitalId));
      setSample(true);
    } catch (err) {
      onError(err);
      setProblem({ cause: err });
    } finally {
      setBusy(false);
    }
  }

  const x = result?.extraction;

  return (
    <div className="mt-4 space-y-4">
      <p className="font-semibold text-slate-800">{t("photoTitle")}</p>
      <label
        htmlFor={`${ids}-file`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
          dragging ? "border-teal-600 bg-teal-50" : "border-slate-300 bg-slate-50 hover:border-teal-500 hover:bg-teal-50/50"
        }`}
      >
        {preview ? (
          // A local blob preview: next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={file?.name ?? ""} className="max-h-64 rounded-md object-contain shadow-sm" />
        ) : (
          <ImagePlus className="size-10 text-slate-400" aria-hidden />
        )}
        <span className="font-semibold text-slate-700">{file?.name ?? t("dropHere")}</span>
        <span className="text-xs text-slate-500">{t("photoTypes")}</span>
      </label>
      <input
        id={`${ids}-file`}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => choose(e.target.files?.[0])}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!file || busy}
          onClick={read}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <FileScan className="size-5" aria-hidden />}
          {busy ? t("readingPhoto") : t("readPhoto")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={readSample}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-800 hover:border-teal-600 hover:text-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Sparkles className="size-5" aria-hidden />
          {t("photoSample")}
        </button>
        <p className="flex items-start gap-1.5 text-xs text-slate-500">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("photoPrivacy")}
        </p>
      </div>

      {problem && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {problemText(problem, lang)}
        </p>
      )}

      {result && x && (
        <section aria-label={t("extractedTitle")} className="rounded-xl border border-slate-200 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900">{t("extractedTitle")}</h3>
            <span className="rounded bg-slate-900 px-1.5 py-0.5 text-xs font-bold text-white">{t(DOC_LABEL[x.documentType])}</span>
            {result.engine === "claude" && (
              <span className="text-xs text-slate-500">{t("engineClaude", { model: result.model ?? "Claude" })}</span>
            )}
          </div>
          {result.engine === "mock" && (
            <p className="mt-2 flex items-start gap-2 rounded-md border border-amber-400 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-950">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
              {t("engineMock")}
            </p>
          )}
          {x.notes && <p className="mt-2 text-slate-700">{x.notes}</p>}
          {(x.doctor || x.hospitalOrClinic || x.visitDate) && (
            <p className="mt-1 text-sm text-slate-600">{[x.doctor, x.hospitalOrClinic, x.visitDate].filter(Boolean).join(" · ")}</p>
          )}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Found icon={Stethoscope} title="diagnosisSection" items={x.diagnoses.map((d) => d.name)} />
            <Found
              icon={Pill}
              title="medicinesSection"
              items={x.medicines.map((m) =>
                [m.name, m.dose, m.frequency, m.status === "stopped" ? `(${t("statusStopped")})` : ""].filter(Boolean).join(" · "),
              )}
            />
            <Found
              icon={ShieldAlert}
              title="allergiesSection"
              items={x.allergies.map((a) => [a.substance, a.reaction, t(a.severity)].filter(Boolean).join(" · "))}
            />
            <Found
              icon={FlaskConical}
              title="labsSection"
              items={x.labTests.map((l) => [l.name, [l.result, l.unit].filter(Boolean).join(" ")].filter(Boolean).join(": "))}
            />
          </div>

          {x.uncertain.length > 0 && (
            <div className="mt-3 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              <p className="font-bold">{t("uncertainTitle")}</p>
              <ul className="mt-1 list-disc pl-5">
                {x.uncertain.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
            </div>
          )}

          {isEmpty(x) ? (
            <p className="mt-3 text-sm font-semibold text-slate-600">{t("nothingFound")}</p>
          ) : (
            <button
              type="button"
              onClick={() => onAdd(x, sample ? "sample-prescription.jpg" : (file?.name ?? "photo.jpg"), storedDataUrl)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 font-semibold text-white hover:bg-teal-800"
            >
              {t("addToForm")}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

function Found({ icon: Icon, title, items }: { icon: typeof Pill; title: TranslationKey; items: string[] }) {
  const { t } = useI18n();
  if (items.length === 0) return null;
  return (
    <div>
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
        <Icon className="size-3.5" aria-hidden />
        {t(title)}
      </p>
      <ul className="mt-1 space-y-1 text-sm text-slate-800">
        {items.map((item, i) => (
          <li key={i} className="rounded bg-slate-50 px-2 py-1">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
