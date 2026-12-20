"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, Image as ImageIcon, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import type { AdminSpreadsheetRow } from "@/lib/types";
import { PatientAvatar } from "./PatientAvatar";

function csvEscape(value: string | number | undefined): string {
  const s = value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

/**
 * Admin-only Excel / spreadsheet view showing every patient, their profile
 * photo, clinical visit details, and attached prescription image.
 */
export function AdminSheet({ refreshTrigger }: { refreshTrigger: number }) {
  const [rows, setRows] = useState<AdminSpreadsheetRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [lightbox, setLightbox] = useState<{ title: string; src: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.adminRecords();
      setRows(res.rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load admin spreadsheet.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshTrigger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
        r.patientId,
        r.patientName,
        r.hospitalId ?? "",
        r.visitDate ?? "",
        r.doctor ?? "",
        r.diagnoses,
        r.medicines,
        r.allergies,
        r.labTests,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }, [rows, search]);

  function downloadCsv() {
    const headers = [
      "Patient ID",
      "Patient Name",
      "Has Photo",
      "Age",
      "Sex",
      "Blood Group",
      "Hospital",
      "Visit Date",
      "Doctor",
      "Diagnoses",
      "Medicines",
      "Allergies",
      "Lab Tests",
      "Prescription Attachment",
    ];
    const lines = [
      headers.map(csvEscape).join(","),
      ...filtered.map((r) =>
        [
          r.patientId,
          r.patientName,
          r.patientPhoto ? "Yes" : "No",
          r.age,
          r.sex,
          r.bloodGroup,
          r.hospitalId,
          r.visitDate,
          r.doctor,
          r.diagnoses,
          r.medicines,
          r.allergies,
          r.labTests,
          r.attachmentName || (r.prescriptionImage ? "Image attached" : ""),
        ]
          .map(csvEscape)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `carebridge-patients-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      aria-label="Admin Patient & Prescription Spreadsheet"
      className="mt-6 rounded-[24px] border border-[#e4e1d8] bg-[#faf8f3] p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-full bg-[#e3f26f] text-[#183428]">
            <FileSpreadsheet className="size-5" aria-hidden />
          </span>
          <div>
            <h3 className="text-base font-bold text-[#183428]">
              Admin Database Sheet (Excel View)
            </h3>
            <p className="text-xs text-[#5b6d63]">
              All patients, profile photos, visits, and prescription images ({filtered.length} rows)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-[#dedad0] bg-white px-3 py-1.5">
            <Search className="size-3.5 text-[#6b7b72]" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter sheet…"
              className="w-36 bg-transparent text-xs text-[#183428] outline-none placeholder:text-[#939d96]"
            />
          </div>

          <button type="button" onClick={() => void load()} className="mini-action-btn" disabled={loading}>
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />
            Refresh
          </button>

          <button
            type="button"
            onClick={downloadCsv}
            disabled={filtered.length === 0}
            className="button button-green !px-4 !py-2 !text-xs"
          >
            <Download className="size-3.5" aria-hidden />
            Export Excel (.csv)
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
          {error}
        </p>
      )}

      {loading && rows.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#5b6d63]">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          Loading database sheet…
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#dedad0] bg-white">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#e4e1d8] bg-[#f4f2ec] text-[11px] font-bold uppercase tracking-wider text-[#364f42]">
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">ID</th>
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">Patient &amp; Photo</th>
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">Profile</th>
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">Hospital / Date</th>
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">Diagnoses</th>
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">Medicines</th>
                <th className="border-r border-[#e4e1d8] px-3 py-2.5">Allergies &amp; Labs</th>
                <th className="px-3 py-2.5">Prescription Image</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-[#6b7b72]">
                    No patient records in the database yet.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr key={r.rowKey} className="border-b border-[#efece4] align-top hover:bg-[#faf8f3]">
                    <td className="border-r border-[#efece4] px-3 py-2.5 font-mono font-semibold text-[#183428]">
                      {r.patientId}
                    </td>
                    <td className="border-r border-[#efece4] px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        <PatientAvatar name={r.patientName} photoDataUrl={r.patientPhoto} size="xs" />
                        <span className="font-semibold text-[#183428]">{r.patientName}</span>
                      </div>
                    </td>
                    <td className="border-r border-[#efece4] px-3 py-2.5 text-[#5b6d63]">
                      {[r.age !== undefined ? `${r.age}y` : "", r.sex ?? "", r.bloodGroup ?? ""]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </td>
                    <td className="border-r border-[#efece4] px-3 py-2.5 text-[#364f42]">
                      {r.hospitalId ? (
                        <>
                          <span className="font-semibold uppercase">{r.hospitalId}</span>
                          {r.visitDate && <span className="block text-[11px] text-[#6b7b72]">{r.visitDate}</span>}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="border-r border-[#efece4] px-3 py-2.5 text-[#183428]">
                      {r.diagnoses || "—"}
                    </td>
                    <td className="border-r border-[#efece4] px-3 py-2.5 text-[#364f42]">
                      {r.medicines || "—"}
                    </td>
                    <td className="border-r border-[#efece4] px-3 py-2.5 text-[#364f42]">
                      {r.allergies && <div className="font-semibold text-red-700">{r.allergies}</div>}
                      {r.labTests && <div>{r.labTests}</div>}
                      {!r.allergies && !r.labTests && "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      {r.prescriptionImage ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              title: `${r.patientName} — ${r.attachmentName || "Prescription"}`,
                              src: r.prescriptionImage!,
                            })
                          }
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#dedad0] bg-[#faf8f3] p-1 hover:bg-[#efece4]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={r.prescriptionImage}
                            alt={r.attachmentName || "Prescription"}
                            className="size-10 rounded object-cover"
                          />
                          <span className="pr-1 text-[11px] font-semibold text-[#183428]">View</span>
                        </button>
                      ) : r.attachmentName ? (
                        <span className="inline-flex items-center gap-1 text-[#5b6d63]">
                          <ImageIcon className="size-3.5" aria-hidden />
                          {r.attachmentName}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <p className="text-sm font-bold text-[#183428]">{lightbox.title}</p>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="cursor-pointer rounded-full p-1.5 text-[#5b6d63] hover:bg-[#f4f2ec]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={lightbox.src} alt={lightbox.title} className="max-h-[75vh] w-auto rounded-lg object-contain" />
          </div>
        </div>
      )}
    </section>
  );
}
