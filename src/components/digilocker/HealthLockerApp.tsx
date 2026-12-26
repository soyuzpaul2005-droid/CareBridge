"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Braces,
  CheckCircle2,
  ClipboardList,
  Cloud,
  Copy,
  FilePlus2,
  FlaskConical,
  History,
  MessageCircle,
  Pill,
  PlusCircle,
  QrCode,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { withSampleRx } from "@/data/digilockerSeed";
import {
  computePreVisitTestGaps,
  isRecentDuplicateLab,
  runSafetyChecks,
} from "@/lib/digilocker/safetyEngine";
import {
  addAllergyToProfile,
  addDiagnosisToProfile,
  addLabToProfile,
  addMedicationToProfile,
  addProfileToVault,
  appendAudit,
  createShareToken,
  fetchAccountVault,
  fetchRemoteVault,
  fileDocument,
  loadVault,
  privateCopy,
  reconcileDocumentIntoProfile,
  removeProfileFromVault,
  resetVault,
  saveReportFile,
  saveVault,
  stopMedicationInProfile,
  syncVaultToRemote,
  updateProfileConsent,
} from "@/lib/digilocker/store";
import type {
  DiagnosisEntry,
  DigiLockerPatientProfile,
  DocumentRecord,
  FamilyVault,
  LabVitalEntry,
  MedicationEntry,
  ShareTtlOption,
  VerifiedAllergy,
} from "@/lib/digilocker/types";
import { useI18n } from "../LanguageProvider";
import { MedicineButton } from "../medicine/MedicineDrawer";
import { AddProfileModal } from "./AddProfileModal";
import { AddRecordModal } from "./AddRecordModal";
import { AddReportModal } from "./AddReportModal";
import { DeveloperModal } from "./DeveloperModal";
import { MyReports } from "./MyReports";
import { PillScheduleCard } from "./PillScheduleCard";
import { PinSetting } from "./PinSetting";
import { ShareQrModal } from "./ShareQrModal";
import { UploadOcrModal } from "./UploadOcrModal";
import { useWhatsAppVault } from "./useWhatsAppVault";
import { AuditTags, WhatsAppVaultDrawer } from "./WhatsAppVaultDrawer";

const noopSubscribe = () => () => {};
let cachedTodayIso: string | null = null;
const getTodayIsoClient = () => {
  if (cachedTodayIso === null) cachedTodayIso = new Date().toISOString().slice(0, 10);
  return cachedTodayIso;
};
const getEmptySnapshot = () => "";
const getTrueSnapshot = () => true;
const getFalseSnapshot = () => false;

/** @param accountVault The signed-in person's own vault. Without it, the sample vault in this browser opens. */
export function HealthLockerApp({ accountVault }: { accountVault?: FamilyVault }) {
  const isOwn = accountVault !== undefined;
  const { lang, setLang } = useI18n();
  const isClient = useSyncExternalStore(noopSubscribe, getTrueSnapshot, getFalseSnapshot);
  const todayIso = useSyncExternalStore(noopSubscribe, getTodayIsoClient, getEmptySnapshot);
  const [vaultOverride, setVaultOverride] = useState<FamilyVault | null>(accountVault ?? null);
  const [activeProfileId, setActiveProfileId] = useState<string>("");
  const [qrOpen, setQrOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [addProfileOpen, setAddProfileOpen] = useState(false);
  const [addRecordOpen, setAddRecordOpen] = useState(false);
  const [developerOpen, setDeveloperOpen] = useState(false);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [switchVaultInput, setSwitchVaultInput] = useState("");
  const [syncState, setSyncState] = useState<"syncing" | "mongo" | "local">(isOwn ? "mongo" : "syncing");
  const [toast, setToast] = useState<string | null>(null);
  const initialSyncDone = useRef(false);
  const lastSave = useRef<Promise<unknown> | null>(null);

  const vault = useMemo(
    () => vaultOverride ?? (isClient ? loadVault() : null),
    [vaultOverride, isClient],
  );

  // Pull latest vault from MongoDB Atlas on first client load (and seed remote if missing).
  useEffect(() => {
    if (!isClient || isOwn || initialSyncDone.current) return;
    initialSyncDone.current = true;
    const local = loadVault();
    let cancelled = false;
    void fetchRemoteVault(local.vaultId).then(async ({ vault: remote, persisted }) => {
      if (cancelled) return;
      const found = remote?.profiles?.length ? remote : local;
      const current = withSampleRx(found);
      if (current !== local) {
        setVaultOverride(current);
        saveVault(current);
      }
      if (persisted === "local" || current === remote) {
        setSyncState(persisted);
        return;
      }
      const result = await syncVaultToRemote(current);
      if (!cancelled) setSyncState(result);
    });
    return () => {
      cancelled = true;
      initialSyncDone.current = false;
    };
  }, [isClient, isOwn]);

  // The same account can be open on a phone and a computer. Coming back to this
  // tab loads what the other one saved, unless this one still has changes to save.
  const vaultId = vault?.vaultId;
  useEffect(() => {
    if (!isOwn || !vaultId || syncState !== "mongo") return;
    let stale = false;
    const reload = () => {
      const before = lastSave.current;
      fetchAccountVault(vaultId).then(
        (saved) => {
          if (saved && !stale && lastSave.current === before) setVaultOverride(saved);
        },
        () => undefined,
      );
    };
    window.addEventListener("focus", reload);
    return () => {
      stale = true;
      window.removeEventListener("focus", reload);
    };
  }, [isOwn, vaultId, syncState]);

  const profile = useMemo(
    () => vault?.profiles.find((p) => p.id === activeProfileId) ?? vault?.profiles[0] ?? null,
    [vault, activeProfileId],
  );

  const whatsappVault = useWhatsAppVault(vault?.vaultId, profile?.id, whatsappOpen);
  const whatsappAudit = whatsappVault.status?.audit;
  // A photo that was just added to the vault can still be in the server's last answer.
  const whatsappUploads = (whatsappVault.status?.uploads ?? []).filter(
    (u) => !profile?.documents.some((d) => d.id === u.id),
  );

  /** @param erasedPatientIds Patients whose WhatsApp link, PIN, photos and log the server must erase too. */
  const persist = (next: FamilyVault, erasedPatientIds?: string[]) => {
    setVaultOverride(next);
    if (!isOwn) saveVault(next); // Private records are never left behind in the browser.
    setSyncState("syncing");
    const save = syncVaultToRemote(next, erasedPatientIds);
    lastSave.current = save;
    void save.then((res) => {
      if (lastSave.current !== save) return; // A newer save is still on its way.
      setSyncState(res);
      void whatsappVault.refresh();
    });
  };

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  };

  const safetyAlerts = useMemo(
    () => (profile ? runSafetyChecks(profile.healthStatus) : []),
    [profile],
  );

  const testGaps = useMemo(
    () => (profile && todayIso ? computePreVisitTestGaps(profile.healthStatus, todayIso) : []),
    [profile, todayIso],
  );

  const profileLogs = useMemo(() => {
    if (!vault || !profile) return [];
    const inVault = vault.auditLogs.filter((l) => l.patientId === profile.id);
    return [...inVault, ...(whatsappAudit ?? [])].sort((a, b) => b.when.localeCompare(a.when));
  }, [vault, profile, whatsappAudit]);

  if (isOwn && vault && !profile && todayIso) {
    return (
      <main className="main-content flex-1">
        <div className="mt-8 rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-6 sm:p-10">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {lang === "bn" ? "আপনার ভল্ট তৈরি" : "Your private vault is ready"}
          </h1>
          <p className="mt-3 max-w-xl text-[#4f6459]">
            {lang === "bn"
              ? "এটি এখন খালি। প্রথমে নিজের বা পরিবারের একজনের প্রোফাইল তৈরি করুন, তারপর রিপোর্ট যোগ করুন।"
              : "It is empty. Create a profile for yourself or someone in your family first, then add their reports."}
          </p>
          <button
            type="button"
            onClick={() => setAddProfileOpen(true)}
            className="mt-6 inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-[#183428] px-6 font-semibold text-[#faf8f3] hover:bg-[#214536]"
          >
            <UserPlus className="size-5" aria-hidden />
            {lang === "bn" ? "প্রথম প্রোফাইল তৈরি করুন" : "Create the first profile"}
          </button>
        </div>
        <AddProfileModal
          open={addProfileOpen}
          blank
          defaultName={vault.caregiverName}
          onClose={() => setAddProfileOpen(false)}
          onCreate={(input) => {
            const added = addProfileToVault(vault, input);
            persist(added.vault);
            setActiveProfileId(added.newProfile.id);
          }}
        />
      </main>
    );
  }

  if (!vault || !profile || !todayIso) {
    return (
      <main className="main-content flex-1 py-16">
        <div className="rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-10 text-center text-sm text-[#4f6459]">
          Loading CareVault Health DigiLocker…
        </div>
      </main>
    );
  }

  const hs = profile.healthStatus;
  const medById = new Map(hs.activeMedications.map((m) => [m.id, m]));

  const handleToggleConsent = (
    field: "coreStorage" | "doctorSharing" | "anonymizedAIImprovement",
  ) => {
    const nextValue = !profile.consent[field];
    const next = updateProfileConsent(
      vault,
      profile.id,
      { [field]: nextValue },
      vault.caregiverName,
      `Set ${field} → ${nextValue ? "ON" : "OFF"}`,
    );
    persist(next);
    flash(
      lang === "bn"
        ? "সম্মতি সেটিংস আপডেট হয়েছে এবং অডিট লগে যুক্ত হয়েছে।"
        : `Updated ${field} to ${nextValue ? "ON" : "OFF"} (logged in Audit Log).`,
    );
  };

  const handleGenerateShareToken = (ttl: ShareTtlOption) => {
    const { token, expiresAt } = createShareToken(ttl);
    const next = updateProfileConsent(
      vault,
      profile.id,
      {
        doctorSharing: true,
        shareToken: token,
        shareTtl: ttl,
        shareExpiresAt: expiresAt,
      },
      vault.caregiverName,
      `Generated ${ttl} Doctor QR token (${token})`,
    );
    persist(next);
  };

  const handleReconcile = (doc: DocumentRecord) => {
    const docName = doc.source === "whatsapp" ? `${doc.title} (WhatsApp photo)` : doc.fileName;
    const nextProfiles = vault.profiles.map((p) =>
      p.id === profile.id ? reconcileDocumentIntoProfile(p, doc) : p,
    );
    const nextVault = appendAudit(
      { ...vault, profiles: nextProfiles },
      {
        patientId: profile.id,
        who: vault.caregiverName,
        action: "document_reconciled",
        detail: `Reconciled ${docName} (${doc.extractedPayload.medications.length} meds, ${doc.extractedPayload.labs.length} labs)`,
      },
    );
    persist(nextVault);
    flash(
      lang === "bn"
        ? "নতুন প্রেসক্রিপশন স্বাস্থ্য রেকর্ডে যুক্ত হয়েছে।"
        : `Reconciled ${docName} into Living Health Status.`,
    );
  };

  const handleSaveReport = (doc: DocumentRecord, takingNow: boolean) => {
    const update = (p: DigiLockerPatientProfile) => {
      if (takingNow) return reconcileDocumentIntoProfile(p, doc);
      // An old paper: keep its results and the paper itself, but leave today's medicines alone.
      const withoutMedicines = { ...doc, extractedPayload: { ...doc.extractedPayload, medications: [] } };
      return fileDocument(reconcileDocumentIntoProfile(p, withoutMedicines), doc);
    };
    persist(
      appendAudit(
        { ...vault, profiles: vault.profiles.map((p) => (p.id === profile.id ? update(p) : p)) },
        { patientId: profile.id, who: vault.caregiverName, action: "document_reconciled", detail: `Added ${doc.title}` },
      ),
    );
    flash(lang === "bn" ? "রিপোর্ট যোগ হয়েছে।" : `Added ${doc.title}.`);
  };

  const handleDeleteReport = (doc: DocumentRecord) => {
    const ok = window.confirm(
      lang === "bn"
        ? `"${doc.title}" ও এর ফাইল স্থায়ীভাবে মুছবেন? স্বাস্থ্য তথ্যে যোগ হওয়া ওষুধ ও ফল থেকে যাবে।`
        : `Permanently delete "${doc.title}" and its file? Medicines and results already added to the health summary stay.`,
    );
    if (!ok) return;
    const query = new URLSearchParams({ vaultId: vault.vaultId, patientId: profile.id, docId: doc.id });
    void fetch(`/api/digilocker/file?${query}`, { method: "DELETE" }).then(
      (res) => {
        if (!res.ok) return flash("The report could not be deleted. Try again.");
        persist(
          appendAudit(
            {
              ...vault,
              profiles: vault.profiles.map((p) =>
                p.id === profile.id ? { ...p, documents: p.documents.filter((d) => d.id !== doc.id) } : p,
              ),
            },
            { patientId: profile.id, who: vault.caregiverName, action: "document_reconciled", detail: `Deleted ${doc.title}` },
          ),
        );
      },
      () => flash("The report could not be deleted. Try again."),
    );
  };

  /** Keeps a photo from WhatsApp as a document, for example an old paper that should not change today's medicines. */
  const handleFileUpload = (doc: DocumentRecord) => {
    const nextProfiles = vault.profiles.map((p) => (p.id === profile.id ? fileDocument(p, doc) : p));
    persist(
      appendAudit(
        { ...vault, profiles: nextProfiles },
        {
          patientId: profile.id,
          who: vault.caregiverName,
          action: "document_reconciled",
          detail: `Kept ${doc.title} (WhatsApp photo) as a document only. Medicines and results were not changed`,
        },
      ),
    );
    flash(lang === "bn" ? "কাগজটি ভল্টে রাখা হয়েছে।" : `Kept ${doc.title} as a document.`);
  };

  const handleCreatePrivateVault = () => {
    const next = privateCopy(vault);
    persist(next);
    flash(`Created your private vault ${next.vaultId}. Keep this id: it opens the vault on another device.`);
  };

  const handleReset = () => {
    const ok = window.confirm(
      "Reset this family vault to the default Kolkata sample data? Your current Vault ID will be overwritten.",
    );
    if (!ok) return;
    const fresh = resetVault(vault.vaultId);
    persist(fresh, vault.profiles.map((p) => p.id));
    setActiveProfileId(fresh.profiles[0]?.id ?? "");
    flash("Restored Kolkata sample family vault.");
  };

  const handleCreateProfile = (input: {
    name: string;
    nameBn?: string;
    age: number;
    sex: "M" | "F" | "Other";
    bloodGroup: string;
    city: string;
    relationship: DigiLockerPatientProfile["relationship"];
    abhaAddress?: string;
    caregiverPhone?: string;
    primaryHospitals: string[];
  }) => {
    const { vault: nextVault, newProfile } = addProfileToVault(vault, input);
    persist(nextVault);
    setActiveProfileId(newProfile.id);
    flash(`Added a profile for ${newProfile.name}.`);
  };

  const handleDeleteProfile = () => {
    if (vault.profiles.length <= 1) {
      flash("Keep at least one profile in the vault.");
      return;
    }
    const ok = window.confirm(
      `Permanently delete ${profile.name} and all their records from this vault?`,
    );
    if (!ok) return;
    const nextVault = removeProfileFromVault(vault, profile.id);
    persist(nextVault, [profile.id]);
    setActiveProfileId(nextVault.profiles[0]?.id ?? "");
    flash(`Deleted ${profile.name}'s profile (DPDP erasure).`);
  };

  const handleStopMedication = (med: MedicationEntry) => {
    const nextProfiles = vault.profiles.map((p) =>
      p.id === profile.id ? stopMedicationInProfile(p, med.id) : p,
    );
    const nextVault = appendAudit(
      { ...vault, profiles: nextProfiles },
      {
        patientId: profile.id,
        who: vault.caregiverName,
        action: "consent_updated",
        detail: `Stopped medication ${med.brandName} (${med.genericName} ${med.dose})`,
      },
    );
    persist(nextVault);
    flash(`Marked ${med.brandName} as stopped.`);
  };

  const handleAddDiagnosis = (dx: Omit<DiagnosisEntry, "id">) => {
    const nextProfiles = vault.profiles.map((p) =>
      p.id === profile.id ? addDiagnosisToProfile(p, dx) : p,
    );
    persist(
      appendAudit(
        { ...vault, profiles: nextProfiles },
        {
          patientId: profile.id,
          who: vault.caregiverName,
          action: "document_reconciled",
          detail: `Added diagnosis: ${dx.condition}`,
        },
      ),
    );
    flash(`Added diagnosis: ${dx.condition}`);
  };

  const handleAddMedication = (
    med: Omit<MedicationEntry, "id" | "status" | "sourcePrescriptionId">,
  ) => {
    const nextProfiles = vault.profiles.map((p) =>
      p.id === profile.id ? addMedicationToProfile(p, med) : p,
    );
    persist(
      appendAudit(
        { ...vault, profiles: nextProfiles },
        {
          patientId: profile.id,
          who: vault.caregiverName,
          action: "document_reconciled",
          detail: `Added medicine: ${med.brandName} (${med.genericName} ${med.dose})`,
        },
      ),
    );
    flash(`Added ${med.brandName} (${med.dose}).`);
  };

  const handleAddAllergy = (allergy: Omit<VerifiedAllergy, "id">) => {
    const nextProfiles = vault.profiles.map((p) =>
      p.id === profile.id ? addAllergyToProfile(p, allergy) : p,
    );
    persist(
      appendAudit(
        { ...vault, profiles: nextProfiles },
        {
          patientId: profile.id,
          who: vault.caregiverName,
          action: "document_reconciled",
          detail: `Added allergy: ${allergy.substance} (${allergy.severity})`,
        },
      ),
    );
    flash(`Recorded allergy: ${allergy.substance}`);
  };

  const handleAddLab = (lab: Omit<LabVitalEntry, "id">) => {
    const nextProfiles = vault.profiles.map((p) =>
      p.id === profile.id ? addLabToProfile(p, lab) : p,
    );
    persist(
      appendAudit(
        { ...vault, profiles: nextProfiles },
        {
          patientId: profile.id,
          who: vault.caregiverName,
          action: "document_reconciled",
          detail: `Added lab/vital: ${lab.name} = ${lab.value} ${lab.unit}`,
        },
      ),
    );
    flash(`Added ${lab.name}: ${lab.value} ${lab.unit}`);
  };

  const handleSwitchVault = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = switchVaultInput.trim();
    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(targetId)) {
      flash("Vault ID must be 3–80 letters, numbers, - or _.");
      return;
    }
    setSyncState("syncing");
    const { vault: remote, persisted } = await fetchRemoteVault(targetId);
    if (remote && remote.profiles?.length) {
      setVaultOverride(remote);
      saveVault(remote);
      setActiveProfileId(remote.profiles[0]?.id ?? "");
      setSyncState("mongo");
      setSwitchVaultInput("");
      flash(`Opened cloud vault ${targetId}.`);
    } else if (persisted === "mongo") {
      const next = { ...privateCopy(vault), vaultId: targetId };
      persist(next);
      setSwitchVaultInput("");
      flash(`Created new cloud vault ${targetId}.`);
    } else {
      setSyncState("local");
      flash("Database unavailable — staying on local vault.");
    }
  };

  return (
    <main className="main-content flex-1 space-y-8 py-8 sm:py-12">
      {/* Header & Family / Caregiver Vault Switcher */}
      <section className="mt-6 rounded-[28px] border border-[#e4e1d8] bg-[#f4f2ec] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4f6459]">
              {lang === "bn"
                ? "হেলথ ডিজিলকার · ABDM / HL7 FHIR R4 প্রস্তুত"
                : "PATIENT HEALTH DIGILOCKER · ABDM / FHIR R4 READY"}
            </p>
            <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#183428] sm:text-4xl">
              {lang === "bn" ? "আপনার জীবন্ত " : "Your living "}
              <span className="serif">{lang === "bn" ? "স্বাস্থ্য পাসপোর্ট।" : "health status."}</span>
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#4f6459]">
              {lang === "bn"
                ? "শুধু পিডিএফ ফোল্ডার নয় — চলমান ওষুধ, পুরোনো ডোজ, কিডনি/ব্লাড সুগার সতর্কতা এবং ৩০ সেকেন্ডের ডাক্তার QR ব্রিফ।"
                : "Not a static PDF folder — a reconciled clinical state with safety checks, superseded doses, 30-day lab detection, and a 30-second QR brief."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-[#d3cfc3] bg-white p-0.5">
              {(["en", "bn"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    lang === code ? "bg-[#183428] text-[#faf8f3]" : "text-[#4f6459]"
                  }`}
                >
                  {code === "en" ? "EN" : "বাংলা"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAddRecordOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d3cfc3] bg-white px-4 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
            >
              <PlusCircle className="size-4" aria-hidden />
              {lang === "bn" ? "রেকর্ড যোগ করুন" : "Add Record"}
            </button>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d3cfc3] bg-white px-4 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
            >
              <FilePlus2 className="size-4" aria-hidden />
              {lang === "bn" ? "প্রেসক্রিপশন আপলোড" : "Upload Rx / Lab"}
            </button>

            <button
              type="button"
              onClick={() => setWhatsappOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d3cfc3] bg-white px-4 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
            >
              <MessageCircle className="size-4" aria-hidden />
              {lang === "bn" ? "WhatsApp ভল্ট" : "WhatsApp Vault"}
              {whatsappUploads.length > 0 && (
                <span className="rounded-full bg-[#183428] px-1.5 text-[11px] font-bold text-[#e3f26f]">
                  {whatsappUploads.length}
                  <span className="sr-only">{lang === "bn" ? "টি ছবি দেখা বাকি" : " photos to check"}</span>
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#e3f26f] px-4 py-2 text-xs font-bold text-[#183428] hover:bg-[#daf058]"
            >
              <QrCode className="size-4" aria-hidden />
              {lang === "bn" ? "ডাক্তারকে দেখান (QR)" : "Share with Doctor (QR)"}
            </button>

            {!isOwn && (
              <>
            <button
              type="button"
              onClick={() => setDeveloperOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#d3cfc3] bg-white px-4 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
            >
              <Braces className="size-4" aria-hidden />
              {lang === "bn" ? "MCP টুল" : "MCP Tools"}
            </button>

            <button
              type="button"
              onClick={handleReset}
              title="Reset sample family vault"
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#d3cfc3] bg-white px-3 py-2 text-xs font-semibold text-[#5b6d63] hover:text-[#183428]"
            >
              <RotateCcw className="size-3.5" aria-hidden />
            </button>
              </>
            )}
          </div>
        </div>

        {/* Multi-Profile Family Vault Switcher */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#e0dcd0] pt-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4f6459]">
            <Users className="size-4" aria-hidden />
            {lang === "bn" ? "পরিবারের ভল্ট:" : "Family Vault:"}
          </span>
          {vault.profiles.map((p) => {
            const active = p.id === profile.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActiveProfileId(p.id)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? "border-[#183428] bg-[#183428] text-[#faf8f3]"
                    : "border-[#d3cfc3] bg-white text-[#183428] hover:bg-[#efece4]"
                }`}
              >
                <span>{lang === "bn" && p.nameBn ? p.nameBn : p.name}</span>
                <span className={`text-[10px] ${active ? "text-[#e3f26f]" : "text-[#5b6d63]"}`}>
                  {p.relationship} · {p.age}
                  {p.sex}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setAddProfileOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-dashed border-[#183428]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
          >
            <UserPlus className="size-3.5" aria-hidden />
            {lang === "bn" ? "সদস্য যোগ করুন" : "Add Member"}
          </button>

          {vault.profiles.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteProfile}
              title={`Delete ${profile.name}'s profile`}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50"
            >
              <Trash2 className="size-3" aria-hidden />
              Delete
            </button>
          )}

          {profile.abhaAddress && (
            <span className="ml-auto rounded-full border border-[#d3cfc3] bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#364f42]">
              ABHA: {profile.abhaAddress}
            </span>
          )}
        </div>

        {/* Cloud Sync & Multi-Device Vault ID Bar */}
        {isOwn ? (
          syncState === "local" ? (
            <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
              {lang === "bn"
                ? "শেষ পরিবর্তন সেভ হয়নি। এই পাতা বন্ধ করবেন না।"
                : "Your last change is not saved. Keep this page open and try again."}
              <button type="button" onClick={() => persist(vault)} className="min-h-10 cursor-pointer rounded-full bg-red-800 px-4 text-white">
                {lang === "bn" ? "আবার চেষ্টা করুন" : "Try again"}
              </button>
            </div>
          ) : (
            <p role="status" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#4f6459]">
              <Cloud className="size-3.5" aria-hidden />
              {syncState === "syncing"
                ? lang === "bn" ? "সেভ হচ্ছে…" : "Saving…"
                : lang === "bn" ? "আপনার অ্যাকাউন্টে সেভ আছে" : "Saved to your account"}
            </p>
          )
        ) : (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e0dcd0]/70 pt-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                syncState === "mongo"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : syncState === "syncing"
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "bg-white text-[#5b6d63] border border-[#d3cfc3]"
              }`}
            >
              <Cloud className="size-3.5" aria-hidden />
              {syncState === "mongo"
                ? "Synced to MongoDB"
                : syncState === "syncing"
                  ? "Syncing…"
                  : "Local only"}
            </span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(vault.vaultId);
                flash(`Copied Vault ID: ${vault.vaultId}`);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#d3cfc3] bg-white px-2.5 py-1 font-mono font-semibold text-[#364f42] hover:bg-[#efece4]"
              title="Copy Vault ID to open on another phone"
            >
              Vault: {vault.vaultId}
              <Copy className="size-3" aria-hidden />
            </button>
          </div>

          <form onSubmit={handleSwitchVault} className="flex items-center gap-1.5">
            <input
              value={switchVaultInput}
              onChange={(e) => setSwitchVaultInput(e.target.value)}
              placeholder="Open Vault ID on this device"
              className="w-44 rounded-full border border-[#d3cfc3] bg-white px-3 py-1 text-[11px] text-[#183428] outline-none focus:border-[#183428]"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[#183428] px-3 py-1 text-[11px] font-semibold text-[#faf8f3]"
            >
              Sync
            </button>
          </form>
        </div>
        )}
      </section>

      {toast && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900"
        >
          {toast}
        </div>
      )}

      {/* High-Severity Deterministic Clinical Safety Engine Alerts */}
      {safetyAlerts.length > 0 && (
        <section aria-label="Critical Safety Alerts" className="space-y-3">
          {safetyAlerts.map((alert) => {
            const critical = alert.severity === "critical";
            return (
              <article
                key={alert.id}
                role="alert"
                className={`rounded-[24px] border-2 p-5 ${
                  critical
                    ? "border-red-500 bg-red-50 text-red-950"
                    : "border-amber-400 bg-amber-50 text-amber-950"
                }`}
              >
                <div className="flex items-start gap-3">
                  {critical ? (
                    <ShieldAlert className="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden />
                  ) : (
                    <AlertTriangle className="mt-0.5 size-6 shrink-0 text-amber-700" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white ${
                          critical ? "bg-red-700" : "bg-amber-700"
                        }`}
                      >
                        {critical ? "CRITICAL" : "CAUTION"}
                      </span>
                      <h2 className="text-base font-bold">
                        {lang === "bn" ? alert.title.bn : alert.title.en}
                      </h2>
                    </div>
                    <p className="mt-1 text-sm">
                      {lang === "bn" ? alert.message.bn : alert.message.en}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-1.5">
                      {alert.evidence.map((ev) => (
                        <li
                          key={ev}
                          className="rounded-full border border-black/10 bg-white/80 px-2.5 py-0.5 text-xs font-semibold"
                        >
                          {ev}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs font-semibold opacity-90">
                      {lang === "bn" ? alert.recommendation.bn : alert.recommendation.en}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {isOwn && (
        <MyReports
          key={profile.id}
          vaultId={vault.vaultId}
          profile={profile}
          onAdd={() => setUploadOpen(true)}
          onDelete={handleDeleteReport}
        />
      )}

      {/* 1. Living "Current Health Status" Summary Card */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[24px] border border-[#e4e1d8] bg-[#faf8f3] p-5">
          <div className="flex items-center justify-between text-[#4f6459]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {lang === "bn" ? "চলমান রোগ" : "Active Diagnoses"}
            </span>
            <Activity className="size-4" aria-hidden />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#183428]">{hs.activeDiagnoses.length}</p>
          <ul className="mt-3 space-y-1 text-xs text-[#364f42]">
            {hs.activeDiagnoses.map((d) => (
              <li key={d.id} className="font-medium">
                • {lang === "bn" && d.conditionBn ? d.conditionBn : d.condition}{" "}
                <span className="text-[#6b7b72]">({d.onsetYear})</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[24px] border border-[#e4e1d8] bg-[#faf8f3] p-5">
          <div className="flex items-center justify-between text-[#4f6459]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {lang === "bn" ? "চলমান ওষুধ" : "Active Medications"}
            </span>
            <Pill className="size-4" aria-hidden />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#183428]">{hs.activeMedications.length}</p>
          <p className="mt-2 text-xs text-[#5b6d63]">
            {hs.supersededMedications.length}{" "}
            {lang === "bn"
              ? "টি পুরোনো ডোজ প্রতিস্থাপিত হয়েছে"
              : "old doses marked superseded"}
          </p>
        </div>

        <div className="rounded-[24px] border border-[#e4e1d8] bg-[#faf8f3] p-5">
          <div className="flex items-center justify-between text-[#4f6459]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {lang === "bn" ? "যাচাইকৃত অ্যালার্জি" : "Verified Allergies"}
            </span>
            <ShieldAlert className="size-4 text-red-700" aria-hidden />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#183428]">{hs.verifiedAllergies.length}</p>
          {hs.verifiedAllergies.length === 0 ? (
            <p className="mt-2 text-xs text-[#5b6d63]">
              {lang === "bn" ? "কোনো অ্যালার্জি নথিভুক্ত নেই" : "No allergies recorded"}
            </p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs">
              {hs.verifiedAllergies.map((a) => (
                <li key={a.id} className="font-semibold text-red-800">
                  {a.substance} — {a.reaction}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[24px] border border-[#e4e1d8] bg-[#faf8f3] p-5">
          <div className="flex items-center justify-between text-[#4f6459]">
            <span className="text-xs font-semibold uppercase tracking-wider">
              {lang === "bn" ? "ডাক্তার কিউআর ব্রিফ" : "30s Doctor Brief"}
            </span>
            <QrCode className="size-4" aria-hidden />
          </div>
          <p className="mt-2 text-sm font-semibold text-[#183428]">
            {profile.consent.doctorSharing && profile.consent.shareToken
              ? "Active QR ready"
              : "Sharing paused"}
          </p>
          {profile.consent.shareToken ? (
            <Link
              href={`/brief/${encodeURIComponent(profile.consent.shareToken)}`}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#183428] px-3.5 py-2 text-xs font-semibold text-[#faf8f3] hover:bg-[#214536]"
            >
              Open Doctor View
              <ArrowUpRight className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#183428] px-3.5 py-2 text-xs font-semibold text-[#faf8f3]"
            >
              Generate QR
            </button>
          )}
        </div>
      </section>

      {/* 4. Key Vitals & Labs + 30-Day Duplicate Lab Detector + Pre-Visit Test Gap */}
      <section className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4f6459]">
                KEY VITALS &amp; LABS · 30-DAY DUPLICATE DETECTOR
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[#183428]">
                {lang === "bn" ? "সাম্প্রতিক রিপোর্ট ও ভাইটালস" : "Latest vitals & lab reports"}
              </h2>
            </div>
            <FlaskConical className="size-5 text-[#4f6459]" aria-hidden />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {hs.keyVitalsAndLabs.map((lab) => {
              const { isRecent, daysAgo } = isRecentDuplicateLab(lab.date, todayIso);
              const flagCls =
                lab.referenceFlag === "critical"
                  ? "bg-red-600 text-white"
                  : lab.referenceFlag === "high" || lab.referenceFlag === "low"
                    ? "bg-amber-100 text-amber-900"
                    : "bg-[#f4f2ec] text-[#364f42]";
              return (
                <div
                  key={lab.id}
                  className="rounded-2xl border border-[#e4e1d8] bg-white p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#4f6459]">{lab.name}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${flagCls}`}>
                      {lab.referenceFlag}
                    </span>
                  </div>
                  <p className="mt-1 text-xl font-bold text-[#183428]">
                    {lab.value} <span className="text-xs font-medium text-[#5b6d63]">{lab.unit}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-[#5b6d63]">
                    {lab.labSource} · {daysAgo}d ago ({lab.date})
                  </p>
                  {isRecent && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      <CheckCircle2 className="size-3" aria-hidden />
                      {lang === "bn" ? "সম্পন্ন — রিপোর্ট দেখান" : "Already Done — Show Report"}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-[28px] border border-[#e4e1d8] bg-[#e3f26f] p-5 sm:p-6">
          <div className="flex items-center gap-2 text-[#183428]">
            <ClipboardList className="size-5" aria-hidden />
            <h2 className="text-lg font-bold">
              {lang === "bn" ? "ভিজিটের আগে টেস্ট গ্যাপ" : "Pre-Visit Test Gap"}
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#2f4634]">
            {lang === "bn"
              ? "আপনার রোগ অনুযায়ী কোন পরীক্ষা দরকার আর কোনটির পুরোনো রিপোর্ট আনলেই হবে:"
              : "Matches active diagnoses against latest lab dates before your OPD visit:"}
          </p>

          <ul className="mt-4 space-y-2.5">
            {testGaps.map((gap) => (
              <li
                key={gap.id}
                className={`rounded-2xl border p-3.5 text-xs leading-relaxed ${
                  gap.kind === "done_recent"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : "border-amber-300 bg-[#faf8f3] text-[#183428]"
                }`}
              >
                <strong className="block font-bold">
                  {gap.kind === "done_recent" ? "✓ Already Done — " : "⏱ Due / May Ask — "}
                  {gap.testName}
                </strong>
                <span>{lang === "bn" ? gap.message.bn : gap.message.en}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 3. Prescription Decay & Superseded-Dose Visualizer */}
      <section className="rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4f6459]">
          PRESCRIPTION DECAY &amp; RECONCILIATION
        </p>
        <h2 className="mt-1 text-2xl font-semibold text-[#183428]">
          {lang === "bn" ? "সক্রিয় বনাম পুরোনো (প্রতিস্থাপিত) ওষুধ" : "Active vs. superseded medications"}
        </h2>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-800">
              Active Now ({hs.activeMedications.length})
            </h3>
            <ul className="space-y-2.5">
              {hs.activeMedications.map((m) => (
                <li
                  key={m.id}
                  className="rounded-2xl border border-[#e4e1d8] bg-white p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm font-bold text-[#183428]">
                      <MedicineButton medicine={m}>{m.brandName}</MedicineButton>{" "}
                      <span className="font-normal text-[#5b6d63]">({m.genericName})</span>
                    </strong>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#e3f26f] px-2.5 py-0.5 text-xs font-bold text-[#183428]">
                        {m.dose}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStopMedication(m)}
                        className="cursor-pointer rounded-full border border-[#d3cfc3] bg-[#faf8f3] px-2.5 py-0.5 text-[11px] font-semibold text-[#5b6d63] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                      >
                        Stop
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-[#4f6459]">
                    {m.frequency} · {m.facility ?? "Clinic"} · Started {m.startDate}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[#6b7b72]">
              Superseded / Historical ({hs.supersededMedications.length})
            </h3>
            {hs.supersededMedications.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[#d3cfc3] p-4 text-xs text-[#6b7b72]">
                No superseded doses yet. Uploading a new prescription with the same generic drug will visualize the decay here.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {hs.supersededMedications.map((m) => {
                  const replacedBy = m.replacedByMedicationId
                    ? medById.get(m.replacedByMedicationId)
                    : undefined;
                  return (
                    <li
                      key={m.id}
                      className="rounded-2xl border border-[#dedad0] bg-[#efece3]/70 p-4 opacity-80"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm font-semibold text-[#5b6d63]">
                          <MedicineButton medicine={m}>
                            <span className="line-through">{m.brandName} ({m.genericName} {m.dose})</span>
                          </MedicineButton>
                        </strong>
                        <span className="rounded-full border border-[#cfc9bc] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#4f6459]">
                          Superseded on {m.supersededDate}
                          {replacedBy ? ` by ${replacedBy.genericName} ${replacedBy.dose}` : ""}
                        </span>
                      </div>
                      {m.supersededNote && (
                        <p className="mt-1.5 text-xs text-[#5b6d63]">{m.supersededNote}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 5. Bilingual English + Bengali Visual & Voice Pill Schedule */}
      <PillScheduleCard
        healthStatus={hs}
        lang={lang}
        onVoicePlayed={(detail) => {
          const next = appendAudit(vault, {
            patientId: profile.id,
            who: vault.caregiverName,
            action: "pill_voice_played",
            detail,
          });
          persist(next);
        }}
      />

      {/* DPDP Act 2023 Consent Manager + Immutable Audit Log */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-[#183428]" aria-hidden />
            <h2 className="text-xl font-semibold text-[#183428]">
              DPDP Act 2023 Consent Manager
            </h2>
          </div>
          <p className="mt-1.5 text-xs text-[#4f6459]">
            Unbundled, granular controls for <strong>{profile.name}</strong>. Withdrawing any
            optional consent <strong>never blocks access</strong> to your own passport.
          </p>

          <div className="mt-4 space-y-3">
            {(
              [
                {
                  key: "coreStorage" as const,
                  title: "Core Passport Storage",
                  desc: "Save your living diagnoses, medicines, allergies, and lab reports securely.",
                },
                {
                  key: "doctorSharing" as const,
                  title: "Time-Bound Doctor QR Sharing",
                  desc: "Allow doctors scanning your 15m / 24h QR code to read your 30-second brief.",
                },
                {
                  key: "anonymizedAIImprovement" as const,
                  title: "Anonymized AI Improvement (Strictly Opt-In)",
                  desc: "Never bundled with core storage. Turn off anytime with zero loss of access.",
                },
              ] as const
            ).map((item) => {
              const checked = profile.consent[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[#e4e1d8] bg-white p-4"
                >
                  <div>
                    <h3 className="text-sm font-bold text-[#183428]">{item.title}</h3>
                    <p className="mt-0.5 text-xs text-[#5b6d63]">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => handleToggleConsent(item.key)}
                    className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors ${
                      checked ? "bg-[#183428]" : "bg-[#d3cfc3]"
                    }`}
                  >
                    <span
                      className={`block size-5 rounded-full bg-white shadow transition-transform ${
                        checked ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
            <PinSetting
              key={`${vault.vaultId}/${profile.id}`}
              owner={{ vaultId: vault.vaultId, patientId: profile.id }}
              required={whatsappVault.status?.pinRequired ?? null}
              onChanged={whatsappVault.refresh}
            />
          </div>
        </div>

        <div className="rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <History className="size-5 text-[#183428]" aria-hidden />
            <h2 className="text-xl font-semibold text-[#183428]">Immutable Audit Log</h2>
          </div>
          <p className="mt-1.5 text-xs text-[#4f6459]">
            Records who accessed the brief, when, what changed, and which consent token was used.
          </p>

          <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
            {profileLogs.length === 0 ? (
              <li className="rounded-2xl border border-dashed border-[#d3cfc3] p-4 text-xs text-[#6b7b72]">
                No audit events yet for this profile.
              </li>
            ) : (
              profileLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-2xl border border-[#e4e1d8] bg-white px-3.5 py-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <strong className="font-bold text-[#183428]">{log.who}</strong>
                    <span className="text-[10px] text-[#6b7b72]">
                      {new Date(log.when).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[#364f42]">{log.detail}</p>
                  <AuditTags log={log} />
                  {log.consentTokenId && (
                    <span className="mt-1 inline-block rounded-full bg-[#f4f2ec] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4f6459]">
                      token: {log.consentTokenId}
                    </span>
                  )}
                </li>
              ))
            )}
          </ul>
        </div>
      </section>

      <ShareQrModal
        open={qrOpen}
        profile={profile}
        onClose={() => setQrOpen(false)}
        onGenerateToken={handleGenerateShareToken}
      />

      <DeveloperModal open={developerOpen} onClose={() => setDeveloperOpen(false)} />

      <WhatsAppVaultDrawer
        open={whatsappOpen}
        onClose={() => setWhatsappOpen(false)}
        vault={vault}
        profile={profile}
        status={whatsappVault.status}
        failed={whatsappVault.failed}
        uploads={whatsappUploads}
        refresh={whatsappVault.refresh}
        onAddUpload={handleReconcile}
        onFileUpload={handleFileUpload}
        onCreatePrivateVault={handleCreatePrivateVault}
      />

      {isOwn ? (
        uploadOpen && (
          <AddReportModal
            patientId={profile.id}
            onClose={() => setUploadOpen(false)}
            onSaveFile={(docId, dataUrl) => saveReportFile(vault, profile.id, docId, dataUrl)}
            onSave={handleSaveReport}
          />
        )
      ) : (
      <UploadOcrModal
        open={uploadOpen}
        patientId={profile.id}
        onClose={() => setUploadOpen(false)}
        onReconcile={handleReconcile}
      />
      )}

      <AddProfileModal
        open={addProfileOpen}
        blank={isOwn}
        onClose={() => setAddProfileOpen(false)}
        onCreate={handleCreateProfile}
      />

      <AddRecordModal
        open={addRecordOpen}
        patientName={profile.name}
        todayIso={todayIso}
        onClose={() => setAddRecordOpen(false)}
        onAddDiagnosis={handleAddDiagnosis}
        onAddMedication={handleAddMedication}
        onAddAllergy={handleAddAllergy}
        onAddLab={handleAddLab}
      />
    </main>
  );
}
