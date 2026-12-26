"use client";

interface PinInputProps {
  id: string;
  value: string;
  onChange: (pin: string) => void;
  /** Hide the digits when someone could be looking on. */
  hidden?: boolean;
  invalid?: boolean;
  describedBy?: string;
}

export const isFullPin = (pin: string) => /^\d{4}$/.test(pin);

/** A box for the 4-digit Vault PIN. Bengali digits work too. */
export function PinInput({ id, value, onChange, hidden, invalid, describedBy }: PinInputProps) {
  return (
    <input
      id={id}
      type={hidden ? "password" : "text"}
      inputMode="numeric"
      autoComplete="one-time-code"
      required
      value={value}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      onChange={(e) =>
        onChange(
          e.target.value
            .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
            .replace(/\D/g, "")
            .slice(0, 4),
        )
      }
      className={`w-36 rounded-2xl border-2 bg-white px-4 py-2.5 text-center font-mono text-2xl font-bold tracking-[0.35em] text-[#183428] outline-none focus:border-[#183428] ${
        invalid ? "border-red-500" : "border-[#d3cfc3]"
      }`}
    />
  );
}
