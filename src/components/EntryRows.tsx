"use client";

import { Plus, X } from "lucide-react";
import type { TranslationKey } from "@/lib/i18n";
import { useI18n } from "./LanguageProvider";

type RowValue = string | boolean;

export interface Column<T extends Record<string, RowValue>> {
  key: keyof T & string;
  label: TranslationKey;
  kind?: "text" | "select" | "checkbox";
  options?: { value: string; label: TranslationKey }[];
  /** Tailwind width class for the field. */
  width?: string;
}

interface EntryRowsProps<T extends Record<string, RowValue>> {
  title: TranslationKey;
  rows: T[];
  columns: Column<T>[];
  blank: T;
  onChange: (rows: T[]) => void;
}

const field =
  "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30";

/** A small repeatable list of entries: diagnoses, medicines, allergies, tests. */
export function EntryRows<T extends Record<string, RowValue>>({ title, rows, columns, blank, onChange }: EntryRowsProps<T>) {
  const { t } = useI18n();

  const update = (index: number, key: keyof T, value: RowValue) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  return (
    <fieldset className="mt-4">
      <div className="flex items-center justify-between">
        <legend className="text-sm font-semibold text-slate-800">{t(title)}</legend>
        <button
          type="button"
          onClick={() => onChange([...rows, { ...blank }])}
          className="inline-flex min-h-9 items-center gap-1 rounded-md px-2.5 py-1.5 text-sm font-semibold text-teal-800 hover:bg-teal-50"
        >
          <Plus className="size-4" aria-hidden />
          {t("add")}
        </button>
      </div>
      {rows.length > 0 && (
        <ul className="mt-1 space-y-2">
          {rows.map((row, i) => (
            <li key={i} className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 p-2">
              {columns.map((col) => {
                const value = row[col.key];
                if (col.kind === "checkbox") {
                  return (
                    <label key={col.key} className="flex items-center gap-1.5 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => update(i, col.key, e.target.checked)}
                        className="size-4 accent-teal-700"
                      />
                      {t(col.label)}
                    </label>
                  );
                }
                if (col.kind === "select") {
                  return (
                    <select
                      key={col.key}
                      aria-label={t(col.label)}
                      value={String(value)}
                      onChange={(e) => update(i, col.key, e.target.value)}
                      className={`${field} ${col.width ?? ""}`}
                    >
                      {col.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {t(o.label)}
                        </option>
                      ))}
                    </select>
                  );
                }
                return (
                  <input
                    key={col.key}
                    aria-label={t(col.label)}
                    placeholder={t(col.label)}
                    value={String(value)}
                    onChange={(e) => update(i, col.key, e.target.value)}
                    className={`${field} min-w-0 ${col.width ?? "flex-1"}`}
                  />
                );
              })}
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, j) => j !== i))}
                className="ml-auto rounded-md p-2 text-slate-400 hover:bg-white hover:text-red-700"
              >
                <X className="size-4" aria-hidden />
                <span className="sr-only">{t("remove")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
