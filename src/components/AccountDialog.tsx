"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { LoaderCircle, LogOut, ShieldCheck, UserRound, X } from "lucide-react";
import { useAuth } from "./AuthProvider";

const inputCls =
  "mt-1 w-full rounded-xl border border-[#e6e3da] bg-[#faf8f3] px-3.5 py-2 text-sm text-[#183428] placeholder:text-[#939d96] focus:border-[#183428] focus:bg-white focus:outline-none";

export function AccountDialog() {
  const { isAdmin, modalOpen, closeModal, loginAdmin, logoutAdmin } = useAuth();
  const ids = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) dialog.showModal();
    if (!modalOpen && dialog.open) dialog.close();
  }, [modalOpen]);

  function handleClose() {
    if (busy) return;
    setError(null);
    setPassword("");
    closeModal();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await loginAdmin(username, password);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid admin credentials.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await logoutAdmin();
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${ids}-title`}
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) handleClose();
      }}
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-[24px] border border-[#e6e3da] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/50"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
              {isAdmin ? <ShieldCheck className="size-5" aria-hidden /> : <UserRound className="size-5" aria-hidden />}
            </span>
            <div>
              <h2 id={`${ids}-title`} className="text-lg font-bold leading-tight">
                {isAdmin ? "Admin Session Active" : "Account Access"}
              </h2>
              <p className="text-xs text-[#5b6d63]">
                {isAdmin
                  ? "Full database sheet & admin controls unlocked."
                  : "Switch between Customer view and Admin login."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="-m-1 cursor-pointer rounded-full p-2 text-[#5b6d63] hover:bg-[#efece4] hover:text-[#183428]"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">Close</span>
          </button>
        </div>

        {isAdmin ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl border border-[#e6e3da] bg-[#f4f2ec] p-4 text-sm text-[#364f42]">
              You are signed in as <strong>Admin</strong>. Scroll to the{" "}
              <strong>Admin Database Sheet</strong> in Section 01 to view all patient photos,
              visits, and prescription images, or export to CSV/Excel.
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={busy}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[#d2cdc0] bg-white px-4 py-2.5 text-sm font-semibold text-[#183428] hover:bg-[#efece4]"
            >
              {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <LogOut className="size-4" aria-hidden />}
              Switch to Customer View (Log out)
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div className="rounded-2xl border border-[#e6e3da] bg-[#f4f2ec] px-3.5 py-2.5 text-xs text-[#4f6459]">
              Currently browsing as <strong>Customer / Patient</strong>. Sign in as Admin to open
              the Excel patient &amp; prescription database.
            </div>

            <label className="block text-xs font-semibold text-[#243e32]">
              Admin Username
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-semibold text-[#243e32]">
              Admin Password
              <input
                type="password"
                required
                autoFocus
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                autoComplete="current-password"
                className={inputCls}
              />
            </label>

            {error && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="button button-green w-full justify-center"
            >
              {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ShieldCheck className="size-4" aria-hidden />}
              {busy ? "Signing in…" : "Sign in as Admin"}
            </button>

            <p className="text-center text-[11px] text-[#77827b]">
              Default local admin: <code>admin</code> / <code>carebridge2026</code> (override via{" "}
              <code>ADMIN_USERNAME</code> &amp; <code>ADMIN_PASSWORD</code>).
            </p>
          </form>
        )}
      </div>
    </dialog>
  );
}
