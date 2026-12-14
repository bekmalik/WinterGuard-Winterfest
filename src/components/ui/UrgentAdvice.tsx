"use client";
import { useText } from "./language";
import { Siren } from "lucide-react";

/** API_SPEC: when the server supplies urgentAdvice, the UI must show it. */
export function UrgentAdvice({ text }: { text: string | null | undefined }) {
  const tr=useText();
  if (!text) return null;
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-critical/60 bg-critical-bg p-3 text-sm">
      <Siren aria-hidden className="mt-0.5 size-5 shrink-0 text-critical" />
      <p className="font-medium leading-snug text-ink">{tr(text)}</p>
    </div>
  );
}
