"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, QrCode, ShieldCheck, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import type { DigiLockerPatientProfile, ShareTtlOption } from "@/lib/digilocker/types";

interface ShareQrModalProps {
  open: boolean;
  profile: DigiLockerPatientProfile;
  onClose: () => void;
  onGenerateToken: (ttl: ShareTtlOption) => void;
}

export function ShareQrModal({ open, profile, onClose, onGenerateToken }: ShareQrModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ttl, setTtl] = useState<ShareTtlOption>(profile.consent.shareTtl ?? "15m");
  const [copied, setCopied] = useState(false);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "https://carevault-soyuzpaul2005-droid.vercel.app",
  );

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const token = profile.consent.shareToken;
  const sharePath = token ? `/brief/${encodeURIComponent(token)}` : "";
  const fullUrl = token ? `${origin}${sharePath}` : "";

  const handleCopy = async () => {
    if (!fullUrl) return;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <dialog
      ref={ref}
      aria-label="Share 30-second doctor brief via QR code"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(30rem,calc(100%-2rem))] rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
              <QrCode className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold leading-tight">Share with Doctor</h2>
              <p className="text-xs text-[#5b6d63]">{profile.name} · Time-bound QR access</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-full p-2 text-[#5b6d63] hover:bg-[#efece4]"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2 rounded-2xl border border-[#e4e1d8] bg-[#f4f2ec] p-3">
          <span className="text-xs font-semibold text-[#364f42]">QR Expiry Window (TTL)</span>
          <div className="inline-flex rounded-full border border-[#d3cfc3] bg-white p-0.5">
            {(["15m", "24h"] as ShareTtlOption[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  setTtl(opt);
                  onGenerateToken(opt);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  ttl === opt ? "bg-[#183428] text-[#faf8f3]" : "text-[#4f6459] hover:text-[#183428]"
                }`}
              >
                {opt === "15m" ? "15 min" : "24 hr"}
              </button>
            ))}
          </div>
        </div>

        {!profile.consent.doctorSharing ? (
          <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-950">
            Doctor Sharing consent is currently OFF. Enable it in the DPDP Consent Manager or click below to generate an active token.
            <button
              type="button"
              onClick={() => onGenerateToken(ttl)}
              className="mt-3 block w-full cursor-pointer rounded-full bg-[#183428] px-4 py-2 text-center text-xs font-semibold text-[#faf8f3]"
            >
              Enable Doctor Sharing &amp; Generate QR
            </button>
          </div>
        ) : token ? (
          <div className="mt-4 flex flex-col items-center rounded-2xl border border-[#e4e1d8] bg-white p-5">
            <QRCodeSVG value={fullUrl} size={196} level="M" includeMargin fgColor="#183428" bgColor="#ffffff" />
            <p className="mt-3 font-mono text-xs font-bold text-[#183428]">{token}</p>
            {profile.consent.shareExpiresAt && (
              <p className="mt-1 text-[11px] text-[#5b6d63]">
                Expires: {new Date(profile.consent.shareExpiresAt).toLocaleString()}
              </p>
            )}

            <div className="mt-4 flex w-full flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#d3cfc3] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#183428] hover:bg-[#efece4]"
              >
                {copied ? <Check className="size-3.5 text-green-700" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                {copied ? "Copied" : "Copy link"}
              </button>
              <Link
                href={sharePath}
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#183428] px-3 py-2 text-xs font-semibold text-[#faf8f3] hover:bg-[#214536]"
              >
                Open 30s Brief
                <ExternalLink className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onGenerateToken(ttl)}
            className="mt-4 w-full cursor-pointer rounded-full bg-[#183428] px-4 py-3 text-sm font-semibold text-[#faf8f3]"
          >
            Generate Time-Bound QR Code
          </button>
        )}

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#5b6d63]">
          <ShieldCheck className="size-3.5 text-[#183428]" aria-hidden />
          Every scan or view is logged immutably in the Audit Log.
        </p>
      </div>
    </dialog>
  );
}
