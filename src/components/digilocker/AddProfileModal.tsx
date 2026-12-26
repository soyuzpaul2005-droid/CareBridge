"use client";

import { useEffect, useRef, useState } from "react";
import { UserPlus, X } from "lucide-react";
import type { DigiLockerPatientProfile } from "@/lib/digilocker/types";

interface AddProfileModalProps {
  open: boolean;
  /** For real people: nothing about their health is filled in beforehand. */
  blank?: boolean;
  defaultName?: string;
  onClose: () => void;
  onCreate: (input: {
    name: string;
    nameBn?: string;
    age: number;
    sex: "M" | "F" | "Other";
    bloodGroup: string;
    city: string;
    relationship: DigiLockerPatientProfile["relationship"];
    abhaAddress?: string;
    caregiverPhone?: string;
    primaryHospitals: string[];
  }) => void;
}

export function AddProfileModal({ open, blank = false, defaultName = "", onClose, onCreate }: AddProfileModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(defaultName);
  const [nameBn, setNameBn] = useState("");
  const [age, setAge] = useState(blank ? "" : "45");
  const [sex, setSex] = useState<"" | "M" | "F" | "Other">(blank ? "" : "M");
  const [bloodGroup, setBloodGroup] = useState(blank ? "Unknown" : "O+");
  const [city, setCity] = useState(blank ? "" : "Kolkata");
  const [relationship, setRelationship] =
    useState<DigiLockerPatientProfile["relationship"]>("Self");
  const [abhaAddress, setAbhaAddress] = useState("");
  const [caregiverPhone, setCaregiverPhone] = useState("");
  const [hospitals, setHospitals] = useState(blank ? "" : "SSKM Hospital, Private Clinic");

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !sex) return;
    onCreate({
      name,
      nameBn: nameBn || undefined,
      age: Math.max(0, Math.min(130, Number.parseInt(age, 10) || 0)),
      sex,
      bloodGroup,
      city,
      relationship,
      abhaAddress: abhaAddress || undefined,
      caregiverPhone: caregiverPhone || undefined,
      primaryHospitals: hospitals
        .split(",")
        .map((h) => h.trim())
        .filter(Boolean),
    });
    setName("");
    setNameBn("");
    setAbhaAddress("");
    setCaregiverPhone("");
    onClose();
  };

  return (
    <dialog
      ref={ref}
      aria-label="Add real patient profile"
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
              <UserPlus className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold leading-tight">Add Family Member</h2>
              <p className="text-xs text-[#5b6d63]">
                Real patient profile with separate DPDP consent
              </p>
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

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-[#364f42]">
            Full Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Sen"
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428] outline-none focus:border-[#183428]"
            />
          </label>
          <label className="text-xs font-semibold text-[#364f42]">
            Bengali Name (optional)
            <input
              value={nameBn}
              onChange={(e) => setNameBn(e.target.value)}
              placeholder="যেমন: অনন্যা সেন"
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428] outline-none focus:border-[#183428]"
            />
          </label>
          <label className="text-xs font-semibold text-[#364f42]">
            Relationship
            <select
              value={relationship}
              onChange={(e) =>
                setRelationship(e.target.value as DigiLockerPatientProfile["relationship"])
              }
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
            >
              <option value="Self">Self</option>
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Spouse">Spouse</option>
              <option value="Child">Child</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-[#364f42]">
              Age *
              <input
                type="number"
                min={0}
                max={130}
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
              />
            </label>
            <label className="text-xs font-semibold text-[#364f42]">
              Sex
              <select
                required
                value={sex}
                onChange={(e) => setSex(e.target.value as "M" | "F" | "Other")}
                className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
              >
                {blank && (
                  <option value="" disabled>
                    Choose
                  </option>
                )}
                <option value="M">M</option>
                <option value="F">F</option>
                <option value="Other">Other</option>
              </select>
            </label>
          </div>
          <label className="text-xs font-semibold text-[#364f42]">
            Blood Group
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
            >
              {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-", "Unknown"].map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#364f42]">
            City
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Kolkata"
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
            />
          </label>
          <label className="text-xs font-semibold text-[#364f42]">
            ABHA Address (optional)
            <input
              value={abhaAddress}
              onChange={(e) => setAbhaAddress(e.target.value)}
              placeholder="name@abdm"
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
            />
          </label>
          <label className="text-xs font-semibold text-[#364f42]">
            Caregiver Phone (optional)
            <input
              value={caregiverPhone}
              onChange={(e) => setCaregiverPhone(e.target.value)}
              placeholder="+91 ..."
              className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
            />
          </label>
        </div>

        <label className="block text-xs font-semibold text-[#364f42]">
          Primary Hospitals / Clinics (comma separated)
          <input
            value={hospitals}
            onChange={(e) => setHospitals(e.target.value)}
            placeholder="SSKM Hospital, NRS Medical College"
            className="mt-1 w-full rounded-xl border border-[#d3cfc3] bg-white px-3 py-2 text-sm text-[#183428]"
          />
        </label>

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
            Create Profile
          </button>
        </div>
      </form>
    </dialog>
  );
}
