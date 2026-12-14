"use client";
import { useText } from "@/components/ui/language";
import type { WeatherContext } from "@/client";
import { timeAgo } from "./meta";

const SOURCE: Record<NonNullable<WeatherContext["source"]>, string> = {
  live: "live",
  stale: "STALE",
  simulated: "simulated",
  unavailable: "unavailable",
};

/** Weather with its source and age (API_SPEC: weather.source and observedAt identify freshness). */
export function WeatherLine({ weather: w, now }: { weather: WeatherContext | null | undefined; now: number | null }) {
  const tr = useText();
  if (!w || w.source === "unavailable" || w.temperatureC === null)
    return <span className="text-review">{tr("Weather unknown when assessed: temperature not factored.")}</span>;
  const at = w.observedAt ?? w.fetchedAt;
  const stale = w.source==="stale" || (w.source==="live" && now && at && now-Date.parse(at)>=3600000);
  return (
    <span className={stale ? "text-review" : undefined}>
      {tr("Weather")} {w.temperatureC}°C
      {w.apparentTemperatureC != null && ` (feels ${w.apparentTemperatureC}°C)`}{tr(", wind")} {w.windKph ?? "?"} {tr("km/h")}
      {w.snowfallCm != null ? `, snow ${w.snowfallCm} cm` : ""} · {stale ? "STALE" : w.source ? SOURCE[w.source] : tr("source unknown")}
      {at ? `, observed ${timeAgo(at, now)}` : ""}
      {(w.source === "live" || w.source === "stale") && " · Open-Meteo"}.
    </span>
  );
}
