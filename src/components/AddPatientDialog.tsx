"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Camera, LoaderCircle, Trash2, UserPlus, X } from "lucide-react";
import { api } from "@/lib/api";
import { compressPatientPhoto } from "@/lib/image";
import type { PatientStorageKind, PatientSummary } from "@/lib/types";
import { problemText, type UiProblem } from "@/lib/uiText";
import { useI18n } from "./LanguageProvider";
import { PatientAvatar } from "./PatientAvatar";

interface AddPatientDialogProps {
  open: boolean;
  onClose: () => void;
  onCreated: (patient: PatientSummary, storage: PatientStorageKind) => void;
}

const inputCls =
  "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30";

/**
 * Modal for registering a real-life patient. Only the patient's name is
 * required; uploading a photo places it right beside their name everywhere.
 */
export function AddPatientDialog({ open, onClose, onCreated }: AddPatientDialogProps) {
  const { lang, t } = useI18n();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<"" | "M" | "F" | "Other">("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<UiProblem | string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function resetFields() {
    setName("");
    setPhotoDataUrl(undefined);
    setAge("");
    setSex("");
    setBloodGroup("");
    setProblem(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function close() {
    if (busy) return;
    resetFields();
    onClose();
  }

  async function handlePhotoPick(file: File | null | undefined) {
    if (!file) return;
    setProblem(null);
    try {
      const compressed = await compressPatientPhoto(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setProblem(err instanceof Error ? err.message : { key: "photoBadType" });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setProblem({ key: "addPatientNameRequired" });
      return;
    }

    const parsedAge = age.trim() === "" ? undefined : Number.parseInt(age, 10);
    if (parsedAge !== undefined && (!Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 130)) {
      setProblem({ key: "addPatientAgeInvalid" });
      return;
    }

    setBusy(true);
    setProblem(null);
    try {
      const result = await api.createPatient({
        name: trimmedName,
        ...(parsedAge !== undefined ? { age: parsedAge } : {}),
        ...(sex ? { sex } : {}),
        ...(bloodGroup.trim() ? { bloodGroup: bloodGroup.trim() } : {}),
        ...(photoDataUrl ? { photoDataUrl } : {}),
      });
      resetFields();
      onCreated(result.patient, result.storage);
      onClose();
    } catch (err) {
      setProblem({ cause: err });
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${ids}-title`}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/60"
    >
      <form onSubmit={handleSubmit} className="p-6" noValidate>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-800">
              <UserPlus className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id={`${ids}-title`} className="text-lg font-bold leading-tight">
                {t("addPatientTitle")}
              </h2>
              <p className="text-xs text-slate-500">{t("addPatientSubtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="-m-1 rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">{t("cancel")}</span>
          </button>
        </div>

        {/* Live preview: patient photo right beside their name */}
        <div className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <PatientAvatar name={name || t("addPatientPreviewFallback")} photoDataUrl={photoDataUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold text-slate-900">
              {name.trim() || t("addPatientPreviewFallback")}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                id={`${ids}-photo`}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => void handlePhotoPick(e.target.files?.[0])}
              />
              <label
                htmlFor={`${ids}-photo`}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Camera className="size-3.5" aria-hidden />
                {photoDataUrl ? t("patientChangePhoto") : t("patientAddPhoto")}
              </label>
              {photoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoDataUrl(undefined);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  {t("remove")}
                </button>
              )}
            </div>
          </div>
        </div>

        <label className="mt-4 block text-sm font-semibold text-slate-800">
          {t("addPatientNameLabel")}
          <input
            type="text"
            required
            autoFocus
            maxLength={120}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (problem) setProblem(null);
            }}
            placeholder={t("addPatientNamePlaceholder")}
            className={inputCls}
          />
        </label>

        <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-600">
            {t("addPatientOptionalDetails")}
          </summary>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t("addPatientAgeLabel")}
              <input
                type="number"
                min={0}
                max={130}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="—"
                className={inputCls}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              {t("addPatientSexLabel")}
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as "" | "M" | "F" | "Other")}
                className={inputCls}
              >
                <option value="">—</option>
                <option value="M">{t("male")}</option>
                <option value="F">{t("female")}</option>
                <option value="Other">{t("otherSex")}</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              {t("bloodGroup")}
              <input
                type="text"
                maxLength={10}
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
                placeholder="A+"
                className={inputCls}
              />
            </label>
          </div>
        </details>

        {problem && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {typeof problem === "string" ? problem : problemText(problem, lang)}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            disabled={busy}
            className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            disabled={busy || !name.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
          >
            {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
            {busy ? t("addPatientSaving") : t("addPatientSave")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
