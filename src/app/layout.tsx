import type { Metadata } from "next";
import { Instrument_Serif, Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import { AccountDialog } from "@/components/AccountDialog";
import { AuthProvider } from "@/components/AuthProvider";
import { DemoControlProvider } from "@/components/DemoControl";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/home/SiteFooter";
import { LanguageProvider } from "@/components/LanguageProvider";
import { MedicineDrawerProvider } from "@/components/medicine/MedicineDrawer";
import { SmoothScroll } from "@/components/SmoothScroll";
import "./globals.css";
import "./everwell.css";

// The Everwell type pairing: Plus Jakarta Sans for text, Instrument Serif for
// the italic accents in headings.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

// Neither has Bengali glyphs; the browser falls back to this for বাংলা text.
const notoBengali = Noto_Sans_Bengali({
  variable: "--font-bengali",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CareVault — Continuity of Care Patient Passport",
  description: "A patient record that travels with patients across Kolkata hospitals.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${instrument.variable} ${notoBengali.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <LanguageProvider>
          <AuthProvider>
            <DemoControlProvider>
              <SmoothScroll />
              <MedicineDrawerProvider>
                <Header />
                {children}
              </MedicineDrawerProvider>
              <SiteFooter />
              <AccountDialog />
            </DemoControlProvider>
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
