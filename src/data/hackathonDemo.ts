// TEST DATA: the one-click judge walkthrough. Ramesh Das (fictional) was seen
// at SSKM four weeks ago (see demoPatients.ts). Today he walks into NRS, and
// the doctor's first thoughts trip both alerts: Amoxicillin is a penicillin,
// and his HbA1c was done 28 days ago.
//
// Kept apart from demoPatients.ts so the browser can import it.

import type { HospitalId, Proposals } from "@/lib/types";

export const HACKATHON_DEMO: {
  patientId: string;
  hospitalId: HospitalId;
  visitReason: string;
  proposed: Proposals;
} = {
  patientId: "CB-1003",
  hospitalId: "nrs",
  visitReason: "Persistent throat infection & fever",
  proposed: { medicines: ["Amoxicillin 500mg"], tests: ["HbA1c Test"] },
};
