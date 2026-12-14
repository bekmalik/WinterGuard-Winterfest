"use client";
import { useText } from "@/components/ui/language";
import { PhoneCall } from "lucide-react";

/** PRD: urgent reports must explicitly advise contacting official services. */
export function UrgentNotice({ strong = false }: { strong?: boolean }) {
  const tr = useText();
  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${strong ? "border-critical/60 bg-critical-bg" : "border-line-strong bg-navy-900"}`}
    >
      <PhoneCall aria-hidden className={`mt-0.5 size-5 shrink-0 ${strong ? "text-critical" : "text-ice-300"}`} />
      <p className="leading-snug text-ink">
        <strong className="font-semibold">{tr("Life in danger? Call 112 now.")}</strong>{" "}
        <span lang="ru" className="block">При угрозе жизни звоните 112.</span>
        <span lang="kk" className="block">Өмірге қауіп төнсе, 112-ге қоңырау шалыңыз.</span>
        <span className="text-ink-muted">
          {tr("WinterGuard is a hackathon prototype. It is not an emergency service, and sending a report does not mean help is on the way.")}
        </span>
      </p>
    </div>
  );
}
