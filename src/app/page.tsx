import { Dashboard } from "@/components/Dashboard";

export default function Home() {
  // Live patients start empty / None by default; real patients are loaded
  // from MongoDB Atlas on mount and nothing is shown until selected.
  return <Dashboard patients={[]} />;
}
