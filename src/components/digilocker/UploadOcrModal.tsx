"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileUp, LoaderCircle, Sparkles, X } from "lucide-react";
import { todayInKolkata } from "@/lib/dates";
import type { DocumentRecord, ExtractedPayload } from "@/lib/digilocker/types";
import { shrinkDocumentPhoto } from "@/lib/image";
import { reportTitle } from "@/lib/whatsapp/reportIndex";

interface UploadOcrModalProps {
  open: boolean;
  patientId: string;
  onClose: () => void;
  onReconcile: (doc: DocumentRecord) => void;
}

function buildMockExtraction(fileName: string): ExtractedPayload {
  const today = todayInKolkata();
  const lower = fileName.toLowerCase();

  if (lower.includes("creatinine")) {
    return {
      facility: "Suraksha Diagnostics (Kolkata)",
      doctor: "Dr. A. Banerjee",
      date: today,
      diagnoses: [],
      medications: [],
      labs: [{ name: "Serum Creatinine", value: "1.6", numericValue: 1.6, unit: "mg/dL", referenceFlag: "high" }],
      allergies: [],
    };
  }

  if (lower.includes("lab") || lower.includes("hba1c") || lower.includes("report")) {
    return {
      facility: "Apollo Diagnostics (Kolkata)",
      doctor: "Lab Report",
      date: today,
      diagnoses: [],
      medications: [],
      labs: [
        { name: "HbA1c", value: "7.2", numericValue: 7.2, unit: "%", referenceFlag: "high" },
        { name: "Serum Creatinine", value: "1.6", numericValue: 1.6, unit: "mg/dL", referenceFlag: "high" },
      ],
      allergies: [],
    };
  }

  return {
    facility: "SSKM Hospital OPD",
    doctor: "Dr. A. Mukherjee",
    date: today,
    diagnoses: [{ condition: "Upper Respiratory Tract Infection" }],
    medications: [
      {
        genericName: "Azithromycin",
        brandName: "Azee 500",
        dose: "500 mg",
        frequency: "Once daily x 3 days",
        timing: ["morning", "after-food"],
        therapeuticClass: "macrolide",
      },
      {
        genericName: "Telmisartan",
        brandName: "Telma 40",
        dose: "40 mg",
        frequency: "Once daily (continued)",
        timing: ["morning", "after-food"],
        therapeuticClass: "arb",
      },
    ],
    labs: [],
    allergies: [],
  };
}

const guessType = (p: ExtractedPayload): DocumentRecord["type"] =>
  p.labs.length > 0 && p.medications.length === 0 ? "lab_report" : "prescription";

export function UploadOcrModal({ open, patientId, onClose, onReconcile }: UploadOcrModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [stage, setStage] = useState<"pick" | "loading" | "preview">("pick");
  const [payload, setPayload] = useState<ExtractedPayload | null>(null);
  const [documentType, setDocumentType] = useState<DocumentRecord["type"]>("prescription");
  /** The values are built-in samples, not read from a document. */
  const [isSample, setIsSample] = useState(true);
  const [isOwnFile, setIsOwnFile] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>("Sample preview");
  const [confidence, setConfidence] = useState<number>(0.93);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const reset = () => {
    setFileName(null);
    setStage("pick");
    setPayload(null);
    setIsSample(true);
    setProblem(null);
    setSourceLabel("Sample preview");
    setConfidence(0.93);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const runExtraction = async (name: string, file?: File) => {
    setFileName(name);
    setStage("loading");
    setIsOwnFile(file !== undefined);
    setIsSample(true);
    setProblem(null);

    if (file && file.type.startsWith("image/")) {
      try {
        const body = new FormData();
        // Phone photos are often larger than the server accepts.
        body.append("image", await shrinkDocumentPhoto(file).catch(() => file), name);
        const res = await fetch("/api/digilocker/extract", { method: "POST", body });
        if (res.ok) {
          const data = (await res.json()) as {
            payload?: ExtractedPayload;
            documentType?: DocumentRecord["type"] | null;
            engine?: "claude" | "mock";
            confidenceScore?: number;
          };
          if (data.engine === "claude" && !data.documentType) {
            setProblem("This could not be read as a prescription, lab report or discharge summary. Nothing was added. Try a clear, straight photo of the whole page.");
            setStage("pick");
            return;
          }
          if (data.payload) {
            setPayload(data.payload);
            setDocumentType(data.documentType ?? guessType(data.payload));
            setIsSample(data.engine !== "claude");
            setConfidence(data.confidenceScore ?? 0.9);
            setSourceLabel(
              data.engine === "claude"
                ? "Live Claude OCR"
                : "Sample data, not your file (no AI key set)",
            );
            setStage("preview");
            return;
          }
        }
      } catch {
        // Fall through gracefully to local preview fallback.
      }
    }

    window.setTimeout(() => {
      const sample = buildMockExtraction(name);
      setPayload(sample);
      setDocumentType(guessType(sample));
      setConfidence(0.93);
      setSourceLabel(file ? "Sample data, because this file could not be read" : "Sample preview");
      setStage("preview");
    }, 650);
  };

  const handleCommit = () => {
    if (!payload) return;
    const doc: DocumentRecord = {
      id: `doc-${Date.now()}`,
      patientId,
      type: documentType,
      title: reportTitle(documentType, payload),
      facility: payload.facility,
      date: payload.date,
      fileName: fileName ?? "prescription-upload.jpg",
      confidenceScore: confidence,
      reconciled: true,
      extractedPayload: payload,
      uploadedAt: new Date().toISOString(),
      source: "website",
      ...(isSample && { isSample }),
    };
    onReconcile(doc);
    handleClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Upload prescription or lab report"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) handleClose();
      }}
      className="m-auto w-[min(34rem,calc(100%-2rem))] rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold leading-tight">Upload &amp; Reconcile Document</h2>
              <p className="text-xs text-[#5b6d63]">Client-side extraction preview → Living Health Status</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="cursor-pointer rounded-full p-2 text-[#5b6d63] hover:bg-[#efece4]"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        {stage === "pick" && (
          <div className="mt-5 space-y-3">
            {problem && (
              <p role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
                {problem}
              </p>
            )}
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) void runExtraction(file.name, file);
              }}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#c9c4b8] bg-white px-4 py-10 text-center hover:border-[#183428]"
            >
              <FileUp className="size-8 text-[#4f6459]" aria-hidden />
              <span className="text-sm font-semibold text-[#183428]">
                Drop a prescription photo or lab report here
              </span>
              <span className="text-xs text-[#5b6d63]">JPG, PNG, WebP, or PDF (uses live OCR when enabled)</span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void runExtraction(file.name, file);
                }}
              />
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runExtraction("sskm-opd-prescription.jpg")}
                className="flex-1 cursor-pointer rounded-full border border-[#d3cfc3] bg-[#f4f2ec] px-3 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
              >
                Try Sample Rx (Azee 500 + Telma 40)
              </button>
              <button
                type="button"
                onClick={() => void runExtraction("apollo-hba1c-lab-report.pdf")}
                className="flex-1 cursor-pointer rounded-full border border-[#d3cfc3] bg-[#f4f2ec] px-3 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
              >
                Try Sample Lab Report (HbA1c)
              </button>
              <button
                type="button"
                onClick={() => void runExtraction("suraksha-creatinine-report.pdf")}
                className="flex-1 cursor-pointer rounded-full border border-[#d3cfc3] bg-[#f4f2ec] px-3 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
              >
                Try Sample Lab Report (Creatinine)
              </button>
            </div>
          </div>
        )}

        {stage === "loading" && (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-[#e4e1d8] bg-white py-10 text-center">
            <LoaderCircle className="size-8 animate-spin text-[#183428]" aria-hidden />
            <p className="text-sm font-semibold text-[#183428]">
              Extracting structured clinical payload from {fileName}…
            </p>
            <p className="text-xs text-[#5b6d63]">Checking doses, labs, and therapeutic classes</p>
          </div>
        )}

        {stage === "preview" && payload && (
          <div className="mt-5 space-y-4">
            <div
              className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                isSample && isOwnFile
                  ? "border-amber-300 bg-amber-50 text-amber-950"
                  : "border-emerald-300 bg-emerald-50 text-emerald-900"
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                {sourceLabel} · {fileName}
              </span>
              {!(isSample && isOwnFile) && <span>Confidence: {Math.round(confidence * 100)}%</span>}
            </div>

            <pre className="max-h-60 overflow-auto rounded-2xl border border-[#e4e1d8] bg-[#183428] p-4 text-[11px] leading-relaxed text-[#f4f2ec]">
              {JSON.stringify(payload, null, 2)}
            </pre>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={reset}
                className="cursor-pointer rounded-full border border-[#d3cfc3] bg-white px-4 py-2 text-xs font-semibold text-[#183428]"
              >
                Choose another file
              </button>
              <button
                type="button"
                onClick={handleCommit}
                className="cursor-pointer rounded-full bg-[#183428] px-5 py-2 text-xs font-semibold text-[#faf8f3] hover:bg-[#214536]"
              >
                Add to Living Health Status
              </button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
