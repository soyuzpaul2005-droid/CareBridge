import type { Metadata } from "next";
import { AccountPage } from "@/components/account/AccountPage";

export const metadata: Metadata = { title: "Your account · CareVault" };

export default function Account() {
  return <AccountPage />;
}
