import { z } from "zod";
import type { Weather } from "../../contracts";

const current = z.object({
  time: z.number().int(), temperature_2m: z.number().min(-150).max(100).nullable(), apparent_temperature: z.number().min(-150).max(100).nullable(),
  wind_speed_10m: z.number().min(0).max(600).nullable(), snowfall: z.number().min(0).max(300).nullable(), weather_code: z.number().int().nullable(),
});
export function unavailable(): Weather {
  return { source: "unavailable", fetchedAt: null, observedAt: null, temperatureC: null, apparentTemperatureC: null, windKph: null, snowfallCm: null, weatherCode: null };
}
const minute = 60000;
const cache = new Map<string, Weather>();
export async function weatherAt(lat: number | null, lon: number | null, previous?: Weather, fetcher = fetch, now = Date.now()): Promise<Weather> {
  if (lat === null || lon === null) return unavailable();
  const key = lat.toFixed(2) + "," + lon.toFixed(2);
  const candidates = [cache.get(key), previous].filter((w): w is Weather => !!w?.fetchedAt && (w.source === "live" || w.source === "stale"));
  candidates.sort((a,b) => Date.parse(b.fetchedAt!) - Date.parse(a.fetchedAt!));
  const last = candidates[0];
  const age = (w: Weather) => now - Date.parse(w.observedAt ?? w.fetchedAt!);
  if (last && age(last) < 60 * minute && now - Date.parse(last.fetchedAt!) < 10 * minute) return { ...last, source: "live" };
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({ latitude: String(lat), longitude: String(lon), timeformat: "unixtime", temperature_unit:"celsius", wind_speed_unit:"kmh", precipitation_unit:"mm",
      current: "temperature_2m,apparent_temperature,wind_speed_10m,snowfall,weather_code" }).toString();
    const res = await fetcher(url, { signal: AbortSignal.timeout(3500), cache: "no-store" });
    if (!res.ok) throw Error("Provider unavailable");
    const payload=await res.json();
    if(payload.current_units) z.object({time:z.literal("unixtime"),temperature_2m:z.literal("°C"),apparent_temperature:z.literal("°C"),wind_speed_10m:z.literal("km/h"),snowfall:z.literal("cm")}).parse(payload.current_units);
    const v = current.parse(payload.current);
    if (v.temperature_2m === null && v.apparent_temperature === null) throw Error("Incomplete observation");
    const ageMs = now - v.time * 1000;
    if (ageMs > 6 * 60 * minute || ageMs < -15 * minute) throw Error("Observation outside usable window");
    const forecast: Weather = { source: ageMs >= 60 * minute ? "stale" : "live", temperatureC: v.temperature_2m, windKph: v.wind_speed_10m,
      apparentTemperatureC: v.apparent_temperature, snowfallCm: v.snowfall, weatherCode: v.weather_code, observedAt: new Date(v.time * 1000).toISOString(), fetchedAt: new Date(now).toISOString() };
    if (cache.size >= 256) cache.delete(cache.keys().next().value!);
    cache.set(key, forecast);
    return forecast;
  } catch {
    return last && age(last) <= 6 * 60 * minute ? { ...last, source: "stale" } : unavailable();
  }
}
