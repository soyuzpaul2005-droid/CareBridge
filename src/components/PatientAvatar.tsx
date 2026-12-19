"use client";

interface PatientAvatarProps {
  name: string;
  photoDataUrl?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<PatientAvatarProps["size"]>, string> = {
  xs: "size-7 text-[10px]",
  sm: "size-9 text-xs",
  md: "size-11 text-sm",
  lg: "size-14 text-base",
};

function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Circular patient portrait displayed beside the patient's name. Falls back to
 * clean initials when no photo has been uploaded yet.
 */
export function PatientAvatar({ name, photoDataUrl, size = "sm", className = "" }: PatientAvatarProps) {
  const dims = SIZE_CLASSES[size];

  if (photoDataUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photoDataUrl}
        alt={name}
        className={`${dims} shrink-0 rounded-full border border-slate-300 bg-slate-100 object-cover shadow-xs ${className}`}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full border border-slate-300 bg-teal-50 font-bold tracking-tight text-teal-900 ${className}`}
    >
      {initialsOf(name)}
    </span>
  );
}
