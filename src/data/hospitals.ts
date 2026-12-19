import type { Hospital, HospitalId } from "@/lib/types";

export const HOSPITALS: Hospital[] = [
  {
    id: "sskm",
    shortName: { en: "SSKM", bn: "এসএসকেএম" },
    name: { en: "SSKM Hospital", bn: "এসএসকেএম হাসপাতাল" },
    area: { en: "Bhowanipore", bn: "ভবানীপুর" },
  },
  {
    id: "nrs",
    shortName: { en: "NRS", bn: "এনআরএস" },
    name: { en: "NRS Medical College", bn: "এনআরএস মেডিকেল কলেজ" },
    area: { en: "Sealdah", bn: "শিয়ালদহ" },
  },
  {
    id: "mck",
    shortName: { en: "CMC", bn: "সিএমসি" },
    name: { en: "Calcutta Medical College", bn: "কলকাতা মেডিকেল কলেজ" },
    area: { en: "College Street", bn: "কলেজ স্ট্রিট" },
  },
  {
    id: "private",
    shortName: { en: "Clinic", bn: "ক্লিনিক" },
    name: { en: "Private Clinic", bn: "প্রাইভেট ক্লিনিক" },
    area: { en: "Salt Lake", bn: "সল্টলেক" },
  },
];

export function getHospital(id: HospitalId): Hospital {
  const hospital = HOSPITALS.find((h) => h.id === id);
  if (!hospital) throw new Error(`Unknown hospital: ${id}`);
  return hospital;
}
