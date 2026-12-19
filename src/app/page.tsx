import { Dashboard } from "@/components/Dashboard";
import { DEMO_PATIENTS } from "@/data/demoPatients";
import type { PatientSummary } from "@/lib/types";

export default function Home() {
  // Initial SSR directory uses the demo profiles so Cache Components stays fast;
  // Dashboard immediately loads live MongoDB patients on mount via GET /api/patients.
  const initialPatients: PatientSummary[] = DEMO_PATIENTS.map((p) => ({
    id: p.id,
    name: p.name,
    age: p.age,
    sex: p.sex,
    bloodGroup: p.bloodGroup,
    isDemo: true,
  }));
  return <Dashboard patients={initialPatients} />;
}
