import type { Metadata } from "next";
import { SecureReport } from "./SecureReport";

export const metadata: Metadata = {
  title: "Secure report · CareVault",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/** Where the one-time links in WhatsApp replies lead. The report itself is fetched in the browser. */
export default function SecureReportPage() {
  return <SecureReport />;
}
