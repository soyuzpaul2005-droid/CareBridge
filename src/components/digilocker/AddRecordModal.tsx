"use client";

import { useEffect, useRef, useState } from "react";
import { PlusCircle, X } from "lucide-react";
import type {
  DiagnosisEntry,
  LabVitalEntry,
  MedicationEntry,
  MedicationTiming,
  VerifiedAllergy,
} from "@/lib/digilocker/types";

type Tab = "med" | "dx" | "allergy" | "lab";

interface AddRecordModalProps {
  open: boolean;
  patientName: string;
  todayIso: string;
  onClose: () => void;
  onAddDiagnosis: (dx: Omit<DiagnosisEntry, "id">) => void;
  onAddMedication: (med: Omit<MedicationEntry, "id" | "status" | "sourcePrescriptionId">) => void;
  onAddAllergy: (allergy: Omit<VerifiedAllergy, "id">) => void;
  onAddLab: (lab: Omit<LabVitalEntry, "id">) => void;
}

export function AddRecordModal({
  open,
  patientName,
  todayIso,
  onClose,
  onAddDiagnosis,
  onAddMedication,
  onAddAllergy,
  onAddLab,
}: AddRecordModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("med");

  // Medication fields
  const [genericName, setGenericName] = useState("");
  const [brandName, setBrandName] = useState("");
  const [dose, setDose] = useState("");
  const [frequency, setFrequency] = useState("Once daily");
  const [therapeuticClass, setTherapeuticClass] =
    useState<NonNullable<MedicationEntry["therapeuticClass"]>>("other");
  const [facility, setFacility] = useState("SSKM Hospital OPD");
  const [timing, setTiming] = useState<MedicationTiming[]>(["morning", "after-food"]);

  // Diagnosis fields
  const [condition, setCondition] = useState("");
  const [onsetYear, setOnsetYear] = useState(todayIso.slice(0, 4) || "2026");

  // Allergy fields
  const [substance, setSubstance] = useState("");
  const [reaction, setReaction] = useState("");
  const [severity, setSeverity] = useState<VerifiedAllergy["severity"]>("severe");

  // Lab fields
  const [labName, setLabName] = useState("HbA1c");
  const [labValue, setLabValue] = useState("");
  const [labUnit, setLabUnit] = useState("%");
  const [labDate, setLabDate] = useState(todayIso || "2026-12-25");
  const [labSource, setLabSource] = useState("Suraksha Diagnostics");
  const [referenceFlag, setReferenceFlag] = useState<LabVitalEntry["referenceFlag"]>("normal");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const toggleTiming = (t: MedicationTiming) => {
    setTiming((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const date = todayIso || new Date().toISOString().slice(0, 10);
    if (tab === "med" && genericName.trim()) {
      onAddMedication({
        genericName: genericName.trim(),
        brandName: brandName.trim() || genericName.trim(),
        dose: dose.trim() || "As directed",
        frequency: frequency.trim() || "Once daily",
        therapeuticClass,
        timing: timing.length ? timing : ["morning", "after-food"],
        startDate: date,
        facility: facility.trim() || "Clinic",
      });
      setGenericName("");
      setBrandName("");
      setDose("");
    } else if (tab === "dx" && condition.trim()) {
      onAddDiagnosis({
        condition: condition.trim(),
        onsetYear: Number.parseInt(onsetYear, 10) || new Date().getFullYear(),
        status: "active",
        recordedAt: facility.trim() || "Clinic",
      });
      setCondition("");
    } else if (tab === "allergy" && substance.trim()) {
      onAddAllergy({
        substance: substance.trim(),
        reaction: reaction.trim() || "Recorded reaction",
        severity,
        verifiedDate: date,
        sourceFacility: facility.trim() || "Clinic",
      });
      setSubstance("");
      setReaction("");
    } else if (tab === "lab" && labName.trim() && labValue.trim()) {
      const parsed = Number.parseFloat(labValue);
      onAddLab({
        name: labName.trim(),
        value: labValue.trim(),
        numericValue: Number.isFinite(parsed) ? parsed : undefined,
        unit: labUnit.trim(),
        date: labDate || date,
        labSource: labSource.trim() || "Lab",
        referenceFlag,
      });
      setLabValue("");
    } else {
      return;
    }
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Add clinical record"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
              <PlusCircle className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold leading-tight">Add Health Record</h2>
              <p className="text-xs text-[#5b6d63]">Updates {patientName}&apos;s Living Health Status</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-2 text-[#5b6d63] hover:bg-[#efece4]"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 rounded-full border border-[#d3cfc3] bg-white p-1">
          {(
            [
              ["med", "Medicine"],
              ["dx", "Diagnosis"],
              ["allergy", "Allergy"],
              ["lab", "Lab / Vital"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`cursor-pointer rounded-full py-1.5 text-xs font-semibold transition-colors ${
                tab === id ? "bg-[#183428] text-[#faf8f3]" : "text-[#4f6459] hover:text-[#183428]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "med" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#364f42]">
                Generic Name *
                <input
                  required
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  placeholder="e.g. Telmisartan"
                  className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-[#364f42]">
                Brand Name
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Telma 40"
                  className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-[#364f42]">
                Dose *
                <input
                  required
                  value={dose}
                  onChange={(e) => setDose(e.target.value)}
                  placeholder="e.g. 40 mg"
                  className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-[#364f42]">
                Drug Class (for safety checks)
                <select
                  value={therapeuticClass}
                  onChange={(e) =>
                    setTherapeuticClass(
                      e.target.value as NonNullable<MedicationEntry["therapeuticClass"]>,
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
                >
                  <option value="other">Other</option>
                  <option value="nsaid">NSAID (painkiller)</option>
                  <option value="antiplatelet">Antiplatelet (Aspirin/Clopidogrel)</option>
                  <option value="anticoagulant">Anticoagulant (Warfarin/DOAC)</option>
                  <option value="biguanide">Metformin (biguanide)</option>
                  <option value="sglt2i">SGLT2 inhibitor</option>
                  <option value="arb">ARB (BP)</option>
                  <option value="statin">Statin</option>
                  <option value="steroid">Systemic Steroid</option>
                  <option value="macrolide">Macrolide (Azithromycin)</option>
                  <option value="fluoroquinolone">Fluoroquinolone</option>
                  <option value="antiemetic_qt">Ondansetron / Domperidone</option>
                  <option value="ssri">SSRI</option>
                  <option value="tca">TCA</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-[#364f42]">
                Frequency
                <input
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  placeholder="Once daily"
                  className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-[#364f42]">
                Hospital / Clinic
                <input
                  value={facility}
                  onChange={(e) => setFacility(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(["morning", "afternoon", "night", "before-food", "after-food"] as const).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTiming(t)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold ${
                      timing.includes(t)
                        ? "border-[#183428] bg-[#183428] text-[#faf8f3]"
                        : "border-[#d3cfc3] bg-white text-[#4f6459]"
                    }`}
                  >
                    {t}
                  </button>
                ),
              )}
            </div>
            <p className="text-[11px] text-[#5b6d63]">
              If an active medicine has the same generic name, it is automatically moved to Superseded.
            </p>
          </div>
        )}

        {tab === "dx" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#364f42] sm:col-span-2">
              Condition / Diagnosis *
              <input
                required
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="e.g. Type 2 Diabetes Mellitus"
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Onset Year
              <input
                type="number"
                value={onsetYear}
                onChange={(e) => setOnsetYear(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Recorded At
              <input
                value={facility}
                onChange={(e) => setFacility(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        {tab === "allergy" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#364f42]">
              Substance / Drug *
              <input
                required
                value={substance}
                onChange={(e) => setSubstance(e.target.value)}
                placeholder="e.g. Penicillin"
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Severity
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as VerifiedAllergy["severity"])}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              >
                <option value="severe">Severe</option>
                <option value="moderate">Moderate</option>
                <option value="mild">Mild</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-[#364f42] sm:col-span-2">
              Reaction *
              <input
                required
                value={reaction}
                onChange={(e) => setReaction(e.target.value)}
                placeholder="e.g. Severe skin rash / lip swelling"
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        {tab === "lab" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-[#364f42]">
              Test / Vital Name *
              <input
                list="cb-lab-names"
                required
                value={labName}
                onChange={(e) => setLabName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
              <datalist id="cb-lab-names">
                {["BP", "HbA1c", "Serum Creatinine", "eGFR", "Platelets", "INR", "Weight"].map(
                  (n) => (
                    <option key={n} value={n} />
                  ),
                )}
              </datalist>
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Result Value *
              <input
                required
                value={labValue}
                onChange={(e) => setLabValue(e.target.value)}
                placeholder="e.g. 7.4 or 130/80"
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Unit
              <input
                value={labUnit}
                onChange={(e) => setLabUnit(e.target.value)}
                placeholder="%, mg/dL, mmHg"
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Flag
              <select
                value={referenceFlag}
                onChange={(e) =>
                  setReferenceFlag(e.target.value as LabVitalEntry["referenceFlag"])
                }
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="low">Low</option>
                <option value="critical">Critical</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Date
              <input
                type="date"
                value={labDate}
                onChange={(e) => setLabDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Lab / Hospital Source
              <input
                value={labSource}
                onChange={(e) => setLabSource(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full border border-[#d3cfc3] bg-white px-4 py-2 text-xs font-semibold text-[#183428]"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="cursor-pointer rounded-full bg-[#183428] px-5 py-2 text-xs font-semibold text-[#faf8f3] hover:bg-[#214536]"
          >
            Save to Passport
          </button>
        </div>
      </form>
    </dialog>
  );
}
