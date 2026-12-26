"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type InputHTMLAttributes } from "react";
import Link from "next/link";
import { ArrowRight, FolderLock, LoaderCircle, LogOut, Stethoscope } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useI18n } from "@/components/LanguageProvider";
import type { Account, Lang } from "@/lib/types";
import { problemText } from "@/lib/uiText";

const TEXT = {
  signInTitle: { en: "Sign in", bn: "সাইন ইন করুন" },
  signUpTitle: { en: "Create your account", bn: "অ্যাকাউন্ট তৈরি করুন" },
  lead: {
    en: "Keep your family's prescriptions and reports in one private place, and get them back in WhatsApp.",
    bn: "পরিবারের প্রেসক্রিপশন ও রিপোর্ট এক জায়গায় ব্যক্তিগতভাবে রাখুন, আর WhatsApp-এ ফিরে পান।",
  },
  point1: { en: "Your account starts empty. Only what you add is in it.", bn: "অ্যাকাউন্ট খালি থাকে। শুধু আপনার যোগ করা তথ্যই থাকবে।" },
  point2: { en: "Other users cannot open your records.", bn: "অন্য ব্যবহারকারী আপনার রেকর্ড খুলতে পারবেন না।" },
  point3: { en: "You can delete everything at any time.", bn: "যেকোনো সময় সব মুছে ফেলতে পারবেন।" },
  name: { en: "Your name", bn: "আপনার নাম" },
  email: { en: "Email", bn: "ইমেল" },
  phone: { en: "Phone number (optional)", bn: "ফোন নম্বর (ঐচ্ছিক)" },
  phoneHelp: { en: "You connect WhatsApp separately, from that phone.", bn: "WhatsApp আলাদাভাবে সেই ফোন থেকেই যুক্ত করবেন।" },
  password: { en: "Password", bn: "পাসওয়ার্ড" },
  passwordHelp: {
    en: "At least 10 characters. Keep it safe: it cannot be reset by email yet.",
    bn: "অন্তত ১০টি অক্ষর। যত্ন করে রাখুন: ইমেলে পাসওয়ার্ড বদলানোর সুবিধা এখনও নেই।",
  },
  consent: {
    en: "I agree that CareVault keeps the health records I add, so that I can use them here and in WhatsApp.",
    bn: "আমি সম্মত যে আমার যোগ করা স্বাস্থ্য রেকর্ড CareVault রাখবে, যাতে এখানে ও WhatsApp-এ ব্যবহার করতে পারি।",
  },
  toSignUp: { en: "New here? Create an account", bn: "নতুন? অ্যাকাউন্ট তৈরি করুন" },
  toSignIn: { en: "Already have an account? Sign in", bn: "অ্যাকাউন্ট আছে? সাইন ইন করুন" },
  admin: { en: "Admin login", bn: "অ্যাডমিন লগইন" },
  hello: { en: "Hello,", bn: "নমস্কার," },
  locker: { en: "My reports and medicines", bn: "আমার রিপোর্ট ও ওষুধ" },
  lockerHelp: { en: "Add reports, check medicines and connect WhatsApp.", bn: "রিপোর্ট যোগ করুন, ওষুধ দেখুন, WhatsApp যুক্ত করুন।" },
  visits: { en: "Hospital visits", bn: "হাসপাতালের ভিজিট" },
  visitsHelp: { en: "Keep visits and show a doctor a short briefing.", bn: "ভিজিট রাখুন, ডাক্তারকে সংক্ষিপ্ত ব্রিফিং দেখান।" },
  signOut: { en: "Sign out", bn: "সাইন আউট" },
  deleteTitle: { en: "Delete my account", bn: "আমার অ্যাকাউন্ট মুছুন" },
  deleteHelp: {
    en: "This erases your account, reports, photos, visits and WhatsApp link. It cannot be undone.",
    bn: "অ্যাকাউন্ট, রিপোর্ট, ছবি, ভিজিট ও WhatsApp সংযোগ মুছে যাবে। এটি আর ফেরানো যাবে না।",
  },
  deletePassword: { en: "Type your password to confirm", bn: "নিশ্চিত করতে পাসওয়ার্ড লিখুন" },
} satisfies Record<string, Record<Lang, string>>;

const CARD = "rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-6 sm:p-8";

export function AccountPage() {
  const { account, loading } = useAuth();
  return (
    <main className="main-content flex-1">
      {loading ? (
        <p role="status" className="flex justify-center py-16">
          <LoaderCircle className="size-6 animate-spin" aria-label="Loading" />
        </p>
      ) : account ? (
        <SignedIn account={account} />
      ) : (
        <SignedOut />
      )}
    </main>
  );
}

function Field({ label, help, ...input }: { label: string; help?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input
        {...input}
        className="mt-1.5 block min-h-12 w-full rounded-xl border border-[#c9c4b8] bg-white px-4 text-base font-normal focus:border-[#183428] focus:outline-2 focus:outline-[#183428]"
      />
      {help && <span className="mt-1 block text-xs font-normal text-[#4f6459]">{help}</span>}
    </label>
  );
}

function SignedOut() {
  const { lang } = useI18n();
  const { signIn, signUp, openModal } = useAuth();
  const router = useRouter();
  const [creating, setCreating] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setBusy(true);
    setProblem(null);
    try {
      if (creating) {
        await signUp({
          name: text("name"),
          email: text("email"),
          phone: text("phone"),
          password: text("password"),
          consent: form.get("consent") === "on",
        });
      } else await signIn({ email: text("email"), password: text("password") });
      router.push("/digilocker");
    } catch (err) {
      setProblem(problemText({ cause: err }, lang).replace(/^\w+: /, ""));
      setBusy(false);
    }
  };

  return (
    <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_minmax(0,28rem)] lg:gap-14">
      <div className="lg:pt-8">
        <h1 className="text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
          {TEXT[creating ? "signUpTitle" : "signInTitle"][lang]}
        </h1>
        <p className="mt-4 max-w-lg text-lg text-[#4f6459]">{TEXT.lead[lang]}</p>
        <ul className="mt-6 max-w-lg divide-y divide-[#e4e1d8] border-y border-[#e4e1d8]">
          {(["point1", "point2", "point3"] as const).map((key) => (
            <li key={key} className="py-3">
              {TEXT[key][lang]}
            </li>
          ))}
        </ul>
      </div>

      <div className={CARD}>
        <form key={String(creating)} onSubmit={submit} className="space-y-4">
          {creating && <Field label={TEXT.name[lang]} name="name" required maxLength={100} autoComplete="name" />}
          <Field label={TEXT.email[lang]} name="email" type="email" required autoComplete="email" />
          {creating && <Field label={TEXT.phone[lang]} name="phone" type="tel" autoComplete="tel" placeholder="+91" help={TEXT.phoneHelp[lang]} />}
          <Field
            label={TEXT.password[lang]}
            name="password"
            type="password"
            required
            minLength={creating ? 10 : undefined}
            autoComplete={creating ? "new-password" : "current-password"}
            help={creating ? TEXT.passwordHelp[lang] : undefined}
          />
          {creating && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0 accent-[#183428]" />
              {TEXT.consent[lang]}
            </label>
          )}
          {problem && (
            <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
              {problem}
            </p>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#183428] px-6 font-semibold text-[#faf8f3] hover:bg-[#214536] disabled:cursor-default disabled:opacity-60"
          >
            {busy && <LoaderCircle className="size-5 animate-spin" aria-hidden />}
            {TEXT[creating ? "signUpTitle" : "signInTitle"][lang]}
          </button>
        </form>
        <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
          <button
            type="button"
            onClick={() => {
              setCreating(!creating);
              setProblem(null);
            }}
            className="cursor-pointer font-semibold underline underline-offset-4"
          >
            {TEXT[creating ? "toSignIn" : "toSignUp"][lang]}
          </button>
          <button type="button" onClick={openModal} className="cursor-pointer text-[#4f6459] underline underline-offset-4">
            {TEXT.admin[lang]}
          </button>
        </div>
      </div>
    </div>
  );
}

function SignedIn({ account }: { account: Account }) {
  const { lang } = useI18n();
  const { signOut, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const run = (work: Promise<void>) => work.catch((err: unknown) => setProblem(problemText({ cause: err }, lang)));

  return (
    <div className="mx-auto mt-8 max-w-3xl sm:mt-14">
      <h1 className="text-4xl font-semibold tracking-tight [overflow-wrap:anywhere]">
        {TEXT.hello[lang]} {account.name}
      </h1>
      <p className="mt-2 text-[#4f6459] [overflow-wrap:anywhere]">{[account.email, account.phone].filter(Boolean).join(" · ")}</p>

      <div className="mt-8 divide-y divide-[#e4e1d8] overflow-hidden rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec]">
        {(
          [
            { href: "/digilocker", Icon: FolderLock, title: "locker", help: "lockerHelp" },
            { href: "/#patient-memory", Icon: Stethoscope, title: "visits", help: "visitsHelp" },
          ] as const
        ).map(({ href, Icon, title, help }) => (
          <Link key={href} href={href} className="flex items-center gap-4 p-5 hover:bg-[#efece4] sm:p-6">
            <Icon className="size-6 shrink-0" aria-hidden />
            <span className="mr-auto">
              <span className="block text-lg font-semibold">{TEXT[title][lang]}</span>
              <span className="block text-sm text-[#4f6459]">{TEXT[help][lang]}</span>
            </span>
            <ArrowRight className="size-5 shrink-0" aria-hidden />
          </Link>
        ))}
      </div>

      {problem && (
        <p role="alert" className="mt-5 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
          {problem}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => void run(signOut())}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[#183428] px-5 text-sm font-semibold hover:bg-[#efece4]"
        >
          <LogOut className="size-4" aria-hidden />
          {TEXT.signOut[lang]}
        </button>
        <button
          type="button"
          onClick={() => {
            setProblem(null);
            setPassword("");
            setDeleting(true);
          }}
          className="cursor-pointer text-sm font-semibold text-red-800 underline underline-offset-4"
        >
          {TEXT.deleteTitle[lang]}
        </button>
      </div>

      <ConfirmDialog
        open={deleting}
        title={TEXT.deleteTitle[lang]}
        confirmLabel={TEXT.deleteTitle[lang]}
        onClose={() => setDeleting(false)}
        onConfirm={() => run(deleteAccount(password)).finally(() => setDeleting(false))}
      >
        <p>{TEXT.deleteHelp[lang]}</p>
        <div className="mt-4">
          <Field
            label={TEXT.deletePassword[lang]}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
