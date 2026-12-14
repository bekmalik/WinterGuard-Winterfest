"use client";
import { useText } from "@/components/ui/language";
import { Thermometer } from "lucide-react";
import type { IncidentView } from "@/client";
import { isActive } from "@/client/statusFlow";
import { incidentSeverity, timeAgo } from "@/components/ui/meta";
import { cx } from "@/components/ui/primitives";

function Kpi({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="flex min-w-0 flex-col justify-center border-r border-line px-4 py-2 last:border-r-0">
      <span className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{label}</span>
      <span className={cx("tabular font-mono text-xl font-semibold leading-tight", tone ?? "text-ink")}>{value}</span>
    </div>
  );
}

export function KpiStrip({ incidents, now, syncedAt, error }: { incidents: IncidentView[]; now: number | null; syncedAt: number | null; error: boolean }) {
  const tr = useText();
  const active = incidents.filter((i) => isActive(i.status));
  const critical = active.filter((i) => incidentSeverity(i) === "critical").length;
  const review = active.filter((i) => i.needsReview).length;
  const unassigned = active.filter((i) => i.status === "submitted" || i.status === "under_review").length;
  const latestWeather = [...incidents].filter((i) => i.weather?.temperatureC != null).sort((a, b) => (b.weather?.observedAt ?? "").localeCompare(a.weather?.observedAt ?? ""))[0]?.weather;
  const wxAt = latestWeather?.observedAt ?? latestWeather?.fetchedAt;
  const wxStale =
    !wxAt || latestWeather?.source === "stale" || latestWeather?.source === "unavailable" || (now !== null && now - Date.parse(wxAt) >= 3.6e6);

  return (
    <div className="grid shrink-0 grid-cols-3 border-b border-line bg-navy-900 sm:grid-cols-6">
      <Kpi label={tr("Active")} value={active.length} />
      <Kpi label={tr("Critical")} value={critical} tone={critical ? "text-critical" : undefined} />
      <Kpi label={tr("Needs review")} value={review} tone={review ? "text-review" : undefined} />
      <Kpi label={tr("Unassigned")} value={unassigned} />
      <Kpi
        label={tr("Last weather")}
        value={
          <span className="flex items-center gap-1">
            <Thermometer aria-hidden className="size-4 text-ice-300" />
            {latestWeather?.temperatureC != null ? `${latestWeather.temperatureC}°` : "—"}
            <span className="text-xs font-normal text-ink-muted">{latestWeather?.windKph != null ? `${latestWeather.windKph} km/h` : ""} {latestWeather?.source && latestWeather.source !== "live" ? latestWeather.source : wxStale ? "stale" : ""}</span>
          </span>
        }
        tone={wxStale ? "text-review" : undefined}
      />
      <Kpi
        label={tr("Sync")}
        value={<span className={cx("text-xs font-medium", error ? "text-critical" : "text-ok")}>{error ? tr("Connection lost") : syncedAt ? `Live · ${timeAgo(new Date(syncedAt).toISOString(), now ?? syncedAt)}` : "…"}</span>}
      />
    </div>
  );
}
