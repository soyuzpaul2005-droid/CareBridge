"use client";

import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Pill,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { MedicineButton } from "@/components/medicine/MedicineDrawer";
import { isRecentDuplicateLab, runSafetyChecks } from "@/lib/digilocker/safetyEngine";
import { appendAudit, fetchRemoteBrief, loadVault, saveVault } from "@/lib/digilocker/store";
import type { DigiLockerPatientProfile } from "@/lib/digilocker/types";

/**
 * 30-Second Pre-Consultation Brief (Doctor QR View).
 * Zero-typing, single-screen view opened by scanning a temporary QR token.
 * Automatically logs every access into the patient's immutable Audit Log.
 */
const noopSubscribe = () => () => {};
let cachedTodayIso: string | null = null;
let cachedNowMs: number | null = null;
const getTodayIsoClient = () => {
  if (cachedTodayIso === null) cachedTodayIso = new Date().toISOString().slice(0, 10);
  return cachedTodayIso;
};
const getNowMsClient = () => {
  if (cachedNowMs === null) cachedNowMs = Date.now();
  return cachedNowMs;
};
const getEmptySnapshot = () => "";
const getZeroSnapshot = () => 0;
const getTrueSnapshot = () => true;
const getFalseSnapshot = () => false;

function DoctorBriefContent() {
  const params = useParams<{ token: string }>();
  const token = decodeURIComponent(params.token ?? "");
  const isClient = useSyncExternalStore(noopSubscribe, getTrueSnapshot, getFalseSnapshot);
  const todayIso = useSyncExternalStore(noopSubscribe, getTodayIsoClient, getEmptySnapshot);
  const nowMs = useSyncExternalStore(noopSubscribe, getNowMsClient, getZeroSnapshot);
  const [remoteState, setRemoteState] = useState<{
    resolved: boolean;
    status: "ok" | "expired" | "denied" | "not_found" | "unavailable";
    profile?: DigiLockerPatientProfile;
    source: "mongo" | "local";
  }>({ resolved: false, status: "unavailable", source: "mongo" });
  const localLoggedRef = useRef(false);

  // Always check MongoDB first so a doctor scanning on a separate device gets the live brief.
  useEffect(() => {
    if (!isClient || !token) return;
    let cancelled = false;
    void fetchRemoteBrief(token).then((res) => {
      if (cancelled) return;
      if (res.status === "ok" && res.profile) {
        setRemoteState({ resolved: true, status: "ok", profile: res.profile, source: "mongo" });
      } else if (res.status === "expired" || res.status === "denied") {
        setRemoteState({ resolved: true, status: res.status, source: "mongo" });
      } else {
        setRemoteState({ resolved: true, status: res.status, source: "local" });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isClient, token]);

  const localFallback = useMemo((): {
    status: "loading" | "ok" | "expired" | "denied";
    profile: DigiLockerPatientProfile | null;
  } => {
    if (!isClient || !remoteState.resolved || remoteState.source === "mongo") {
      return { status: "loading", profile: null };
    }
    const vault = loadVault();
    const matched = vault.profiles.find((p) => p.consent.shareToken === token);
    if (!matched || !matched.consent.doctorSharing) {
      return { status: "denied", profile: null };
    }
    if (
      matched.consent.shareExpiresAt &&
      new Date(matched.consent.shareExpiresAt).getTime() < nowMs
    ) {
      return { status: "expired", profile: null };
    }
    return { status: "ok", profile: matched };
  }, [isClient, remoteState, token, nowMs]);

  const status = !remoteState.resolved
    ? "loading"
    : remoteState.source === "mongo"
      ? remoteState.status === "ok"
        ? "ok"
        : remoteState.status === "expired"
          ? "expired"
          : "denied"
      : localFallback.status;

  const profile =
    remoteState.resolved && remoteState.source === "mongo"
      ? (remoteState.profile ?? null)
      : localFallback.profile;

  useEffect(() => {
    if (
      remoteState.source !== "local" ||
      localFallback.status !== "ok" ||
      !localFallback.profile ||
      localLoggedRef.current
    ) {
      return;
    }
    localLoggedRef.current = true;
    const vault = loadVault();
    const next = appendAudit(vault, {
      patientId: localFallback.profile.id,
      who: "OPD Doctor (QR Scan)",
      action: "brief_viewed_qr",
      detail: "Opened 30-second Pre-Consultation Brief via QR token",
      consentTokenId: token,
    });
    saveVault(next);
  }, [remoteState.source, localFallback, token]);

  const alerts = useMemo(() => (profile ? runSafetyChecks(profile.healthStatus) : []), [profile]);
  const recentLabs = useMemo(
    () =>
      profile && todayIso
        ? profile.healthStatus.keyVitalsAndLabs.filter(
            (l) => isRecentDuplicateLab(l.date, todayIso).isRecent,
          )
        : [],
    [profile, todayIso],
  );

  if (status === "loading") {
    return (
      <main className="main-content flex-1 py-16 text-center text-sm text-[#4f6459]">
        Verifying consent token…
      </main>
    );
  }

  if (status === "expired" || status === "denied" || !profile) {
    return (
      <main className="main-content flex-1 py-16">
        <div className="mx-auto max-w-lg rounded-[28px] border border-red-300 bg-red-50 p-8 text-center text-red-950">
          <ShieldAlert className="mx-auto size-10 text-red-700" aria-hidden />
          <h1 className="mt-3 text-xl font-bold">
            {status === "expired" ? "QR Token Expired" : "Access Not Permitted"}
          </h1>
          <p className="mt-2 text-sm">
            {status === "expired"
              ? "This temporary doctor-sharing link has expired. Ask the patient to generate a fresh QR code."
              : "No active doctor-sharing consent matches this token."}
          </p>
          <Link
            href="/digilocker"
            className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#183428] px-5 py-2.5 text-sm font-semibold text-[#faf8f3]"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Back to Health DigiLocker
          </Link>
        </div>
      </main>
    );
  }

  const hs = profile.healthStatus;

  return (
    <main className="main-content flex-1 py-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/digilocker"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#364f42] hover:text-[#183428]"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to Patient DigiLocker
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-900">
          <ShieldCheck className="size-3.5" aria-hidden />
          Verified QR · {token} · Audit Logged
        </span>
      </div>

      <article className="overflow-hidden rounded-[28px] border border-[#e4e1d8] bg-white shadow-sm">
        {/* Patient Header */}
        <header className="border-b border-[#e4e1d8] bg-[#183428] px-6 py-5 text-[#faf8f3]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#e3f26f]">
            30-SECOND PRE-CONSULTATION BRIEF · ZERO-TYPING OPD VIEW
          </p>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
            <h1 className="text-3xl font-bold">{profile.name}</h1>
            <p className="text-sm text-[#faf8f3]/85">
              {profile.age} yrs · {profile.sex} · Blood {profile.bloodGroup} · {profile.city}
            </p>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {hs.activeDiagnoses.map((d) => (
              <span
                key={d.id}
                className="rounded-full bg-[#faf8f3]/15 px-3 py-0.5 text-xs font-semibold text-[#faf8f3]"
              >
                {d.condition} ({d.onsetYear})
              </span>
            ))}
          </div>
        </header>

        {/* Critical Safety Alerts Header */}
        {alerts.length > 0 && (
          <section className="space-y-2.5 border-b border-[#e4e1d8] bg-red-50/60 p-5">
            {alerts.map((a) => (
              <div
                key={a.id}
                role="alert"
                className={`flex items-start gap-3 rounded-2xl border-2 p-3.5 ${
                  a.severity === "critical"
                    ? "border-red-600 bg-red-50 text-red-950"
                    : "border-amber-500 bg-amber-50 text-amber-950"
                }`}
              >
                {a.severity === "critical" ? (
                  <ShieldAlert className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden />
                ) : (
                  <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden />
                )}
                <div>
                  <strong className="block text-sm font-bold">{a.title.en}</strong>
                  <p className="text-xs">{a.message.en}</p>
                  <p className="mt-1 text-[11px] font-semibold">{a.evidence.join(" · ")}</p>
                </div>
              </div>
            ))}
          </section>
        )}

        {/* 3-Column High-Signal Scan Area */}
        <section className="grid gap-5 p-6 md:grid-cols-3">
          {/* Active Allergies & What Changed Recently */}
          <div className="space-y-4">
            <div>
              <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-800">
                <ShieldAlert className="size-4" aria-hidden />
                Allergies
              </h2>
              {hs.verifiedAllergies.length === 0 ? (
                <p className="text-xs text-[#5b6d63]">None recorded.</p>
              ) : (
                <ul className="space-y-2">
                  {hs.verifiedAllergies.map((a) => (
                    <li key={a.id} className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-950">
                      <strong className="block font-bold">{a.substance}</strong>
                      {a.reaction} ({a.severity})
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#4f6459]">
                What Changed Recently
              </h2>
              {hs.supersededMedications.length === 0 ? (
                <p className="text-xs text-[#5b6d63]">No recent dose changes.</p>
              ) : (
                <ul className="space-y-2">
                  {hs.supersededMedications.map((m) => (
                    <li key={m.id} className="rounded-xl border border-[#e4e1d8] bg-[#f4f2ec] p-3 text-xs text-[#364f42]">
                      <MedicineButton medicine={m}>
                        <span className="line-through opacity-75">
                          {m.genericName} {m.dose}
                        </span>
                      </MedicineButton>
                      <span className="block font-semibold text-[#183428]">
                        {m.supersededNote ?? `Superseded on ${m.supersededDate}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Active Medications */}
          <div>
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#183428]">
              <Pill className="size-4" aria-hidden />
              Active Medicines ({hs.activeMedications.length})
            </h2>
            <ul className="space-y-2">
              {hs.activeMedications.map((m) => (
                <li key={m.id} className="rounded-xl border border-[#e4e1d8] bg-[#faf8f3] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="font-bold text-[#183428]">
                      <MedicineButton medicine={m}>{m.brandName}</MedicineButton>
                    </strong>
                    <span className="rounded-full bg-[#e3f26f] px-2 py-0.5 text-[10px] font-bold text-[#183428]">
                      {m.dose}
                    </span>
                  </div>
                  <p className="text-[#5b6d63]">
                    {m.genericName} · {m.frequency}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          {/* Labs from last 30 days */}
          <div>
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <FlaskConical className="size-4" aria-hidden />
              Labs (Last 30 Days)
            </h2>
            {recentLabs.length === 0 ? (
              <p className="text-xs text-[#5b6d63]">No labs completed in the last 30 days.</p>
            ) : (
              <ul className="space-y-2">
                {recentLabs.map((l) => (
                  <li key={l.id} className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="font-bold text-[#183428]">{l.name}</strong>
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                        <CheckCircle2 className="size-3" aria-hidden />
                        {isRecentDuplicateLab(l.date, todayIso).daysAgo}d ago
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-[#183428]">
                      {l.value} {l.unit}
                    </p>
                    <p className="text-[11px] text-[#4f6459]">{l.labSource}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </article>
    </main>
  );
}

export default function DoctorBriefPage() {
  return (
    <Suspense
      fallback={
        <main className="main-content flex-1 py-16 text-center text-sm text-[#4f6459]">
          Verifying consent token…
        </main>
      }
    >
      <DoctorBriefContent />
    </Suspense>
  );
}
