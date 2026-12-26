"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Braces, LoaderCircle, Play, X } from "lucide-react";
import { EXPLAIN_MEDICINE } from "@/lib/mcpTools";
import type { Lang } from "@/lib/types";
import { explainMedicine } from "@/services/drugInfoService";
import { useI18n } from "../LanguageProvider";

interface Result {
  json: string;
  via: "mcp" | "browser";
  ms: number;
}

/** Calls the tool through the MCP endpoint, as any MCP client would. */
async function callTool(genericName: string, lang: Lang): Promise<unknown> {
  const res = await fetch("/api/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: EXPLAIN_MEDICINE.name, arguments: { generic_name: genericName, lang } },
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json();
  if (!body.result?.structuredContent) throw new Error("No tool result");
  return body.result.structuredContent;
}

export function DeveloperModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { lang: pageLang } = useI18n();
  const bn = pageLang === "bn";
  const [name, setName] = useState("Telmisartan");
  const [lang, setLang] = useState<Lang>("en");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function run(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    setResult(null);
    const started = performance.now();
    let via: Result["via"] = "mcp";
    let value: unknown;
    try {
      value = await callTool(name.trim(), lang);
    } catch {
      // No connection to our own server: run the same code here, and say so.
      via = "browser";
      value = await explainMedicine(name.trim(), lang);
    }
    setResult({ json: JSON.stringify(value, null, 2), via, ms: Math.round(performance.now() - started) });
    setBusy(false);
  }

  const field = "min-h-11 rounded-xl border border-[#d3cfc3] bg-white px-3 text-sm text-[#183428]";

  return (
    <dialog
      ref={ref}
      data-lenis-prevent
      aria-labelledby="developer-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(44rem,calc(100%-2rem))] overflow-y-auto rounded-[28px] border border-[#e4e1d8] bg-[#faf8f3] p-0 text-[#183428] shadow-2xl backdrop:bg-[#183428]/55"
    >
      <div className="space-y-4 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex size-10 items-center justify-center rounded-full bg-[#e3f26f]">
              <Braces className="size-5" aria-hidden />
            </span>
            <div>
              <h2 id="developer-title" className="text-lg leading-tight font-bold">{bn ? "ডেভেলপার · MCP টুল" : "Developer · MCP Tools"}</h2>
              <p className="font-mono text-xs text-[#4f6459]">POST /api/mcp</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={bn ? "বন্ধ করুন" : "Close"} className="cursor-pointer rounded-full p-2 text-[#4f6459] hover:bg-[#efece4]">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="rounded-2xl border border-[#e4e1d8] bg-white p-4">
          <h3 className="font-mono text-sm font-bold">explain_medicine(generic_name, lang)</h3>
          <p className="mt-1 text-sm text-[#4f6459]">
            {bn ? "একটি ওষুধের সহজ ভাষার গাইড JSON আকারে দেয়। প্রথমে RxNorm-এ প্রমাণ নাম ও আইডি, তারপর openFDA-তে সরকারি লেবেল দেখে। রোগীর কোনো তথ্য পাঠানো হয় না।" : "Returns a plain-language medicine guide as JSON. It finds the standard id in RxNorm, then the official label in openFDA. No patient data is sent."}
          </p>
          <form onSubmit={run} className="mt-3 flex flex-wrap items-end gap-2">
            <label className="flex min-w-40 flex-1 flex-col gap-1 font-mono text-xs font-semibold">
              generic_name
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required className={field} />
            </label>
            <label className="flex flex-col gap-1 font-mono text-xs font-semibold">
              lang
              <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className={field}>
                <option value="en">en</option>
                <option value="bn">bn</option>
              </select>
            </label>
            <button type="submit" disabled={busy} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-[#183428] px-5 text-sm font-semibold text-[#faf8f3] hover:bg-[#214536] disabled:opacity-60">
              {busy ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Play className="size-4" aria-hidden />}
              {bn ? "টুল চালান" : "Run Tool"}
            </button>
          </form>
        </div>

        <div aria-live="polite">
          {result && (
            <>
              <p className="mb-2 text-xs font-semibold text-[#4f6459]">
                {result.via === "mcp"
                  ? bn ? `MCP সার্ভার থেকে উত্তর · ${result.ms} ms` : `Answered by the MCP server · ${result.ms} ms`
                  : bn ? `সার্ভারে পৌঁছানো যায়নি, তাই ব্রাউজারেই চালানো হয়েছে · ${result.ms} ms` : `Server not reachable, so this ran in the browser · ${result.ms} ms`}
              </p>
              <pre tabIndex={0} className="max-h-96 overflow-auto rounded-2xl bg-[#12281f] p-4 text-xs leading-relaxed whitespace-pre-wrap text-[#e2ebd9]">{result.json}</pre>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
