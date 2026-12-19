import { Dashboard } from "@/components/Dashboard";
import { listPatients } from "@/lib/geniffy";

export default function Home() {
  // The directory holds names only; clinical data is fetched after consent.
  return <Dashboard patients={listPatients()} />;
}
