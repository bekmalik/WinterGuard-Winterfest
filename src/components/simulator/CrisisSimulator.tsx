"use client";
import { useText } from "@/components/ui/language";
import { CloudOff, FlaskConical, Play, RotateCcw, Snowflake, Sparkles, Thermometer, Timer, Wind } from "lucide-react";
import { useMemo, useState } from "react";
import { DATA_SOURCE, errorMessage, getClient, type IncidentView } from "@/client";
import { DEFAULT_SETTINGS, DEMO_STATE_KEY, resetDemo, updateDemoSettings, type DemoSettings } from "@/client/mock/demoClient";
import { illustrativeRisk } from "@/client/mock/illustrativeRisk";
import { isActive } from "@/client/statusFlow";
import { AppHeader } from "@/components/ui/AppHeader";
import { RoleGate } from "@/components/auth/RoleGate";
import { useIncidents } from "@/hooks/useIncidents";
import { useNow } from "@/hooks/useNow";
import { useStored } from "@/hooks/useStored";
import { CATEGORY, SEVERITY, severity, shortId } from "@/components/ui/meta";
import { Button, ErrorState, LoadingRows, Panel, cx } from "@/components/ui/primitives";
import { CascadeDiagram } from "./CascadeDiagram";
import { ServerSimulator } from "./ServerSimulator";
import { SCENARIOS } from "./scenarios";

const NO_STATE = {};

interface Sim {
  temperatureC: number;
  windKph: number;
  offsetMin: number;
}

export function CrisisSimulator() {
  return (
    <RoleGate role="coordinator">{DATA_SOURCE === "api" ? <ServerSimulator /> : <Inner />}</RoleGate>
  );
}

function Slider({
  id,
  label,
  icon: Icon,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange,
}: {
  id: string;
  label: string;
  icon: typeof Wind;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <label htmlFor={id} className="flex items-center gap-1.5 font-medium text-ink">
          <Icon aria-hidden className="size-3.5 text-ice-300" /> {label}
        </label>
        <output htmlFor={id} className="tabular font-mono text-ink">
          {value}
          {unit}
        </output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-ice-300" />
    </div>
  );
}

function Inner() {
  const tr = useText();
  const { data, loading, error, refresh } = useIncidents();
  const now = useNow(60_000);
  const stored = useStored<{ settings?: DemoSettings }>(DEMO_STATE_KEY, NO_STATE);
  const settings = { ...DEFAULT_SETTINGS, ...stored.settings };
  const [sim, setSim] = useState<Sim>({ temperatureC: -32, windKph: 40, offsetMin: 60 });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const rows = useMemo(() => {
    if (!data || now === null) return [];
    return data
      .filter((i) => isActive(i.status))
      .map((i) => {
        const base = illustrativeRisk(i, i.weather, now);
        const next = illustrativeRisk(i, { temperatureC: sim.temperatureC, windKph: sim.windKph, fetchedAt: null }, now + sim.offsetMin * 60_000);
        return { i, base: base.riskScore ?? 0, next: next.riskScore ?? 0, review: next.needsReview };
      })
      .sort((a, b) => b.next - a.next);
  }, [data, sim, now]);

  const baseRank = useMemo(() => new Map([...rows].sort((a, b) => b.base - a.base).map((r, idx) => [r.i.id, idx])), [rows]);
  const critNow = rows.filter((r) => severity(r.base) === "critical").length;
  const critSim = rows.filter((r) => severity(r.next) === "critical").length;

  async function apply() {
    setBusy("apply");
    setErr(null);
    try {
      updateDemoSettings({ temperatureC: sim.temperatureC, windKph: sim.windKph });
      for (const r of rows) await getClient().assess(r.i.id);
      setMsg(`Demo weather set to ${sim.temperatureC}°C / ${sim.windKph} km/h and ${rows.length} incidents re-assessed.`);
      void refresh();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function run(id: string) {
    const s = SCENARIOS.find((x) => x.id === id)!;
    setBusy(id);
    setErr(null);
    setSim((p) => ({ ...p, temperatureC: s.temperatureC, windKph: s.windKph }));
    try {
      updateDemoSettings({ temperatureC: s.temperatureC, windKph: s.windKph });
      for (const ev of s.events) {
        await getClient().createReport({ ...ev, clientRequestId: crypto.randomUUID() });
        await new Promise((r) => setTimeout(r, 1200));
      }
      setMsg(`Scenario “${s.name}” injected ${s.events.length} synthetic reports. Open the command center in another tab to watch them arrive.`);
      void refresh();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const demo = DATA_SOURCE === "demo";
  const maxScore = 100;

  return (
    <div className="min-h-dvh bg-navy-950">
      <AppHeader />
      <div role="note" className="flex items-center gap-2 border-b border-review/30 bg-review-bg/60 px-4 py-2 text-xs text-review">
        <FlaskConical aria-hidden className="size-3.5" />
        {tr("Simulation. Synthetic data and illustrative scoring rules only. Nothing here reflects real conditions or dispatches anyone.")}
      </div>
      <main className="grid gap-px bg-line lg:grid-cols-[340px_1fr]">
        <aside className="space-y-6 bg-navy-900 p-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">{tr("Crisis simulator")}</h1>
            <p className="text-xs text-ink-muted">{tr("Change conditions and see how priorities shift before they happen.")}</p>
          </div>

          <section className="space-y-4" aria-label={tr("What-if conditions")}>
            <Slider id="t" label={tr("Temperature")} icon={Thermometer} value={sim.temperatureC} min={-45} max={5} unit="°C" onChange={(v) => setSim({ ...sim, temperatureC: v })} />
            <Slider id="w" label={tr("Wind")} icon={Wind} value={sim.windKph} min={0} max={90} unit=" km/h" onChange={(v) => setSim({ ...sim, windKph: v })} />
            <Slider id="o" label={tr("Time ahead")} icon={Timer} value={sim.offsetMin} min={0} max={360} step={15} unit=" min" onChange={(v) => setSim({ ...sim, offsetMin: v })} />
          </section>

          {demo ? (
            <>
              <Button className="w-full" variant="secondary" icon={Snowflake} loading={busy === "apply"} disabled={!!busy} onClick={apply}>
                {tr("Apply weather to demo world")}
              </Button>

              <section aria-labelledby="scen">
                <h2 id="scen" className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  {tr("Scripted scenarios")}
                </h2>
                <ul className="space-y-2">
                  {SCENARIOS.map((s) => (
                    <li key={s.id} className="rounded-md border border-line bg-navy-850 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{s.name}</p>
                        <Button size="sm" icon={Play} loading={busy === s.id} disabled={!!busy} onClick={() => run(s.id)}>
                          {tr("Run")}
                        </Button>
                      </div>
                      <p className="mt-1 text-xs text-ink-muted">{s.blurb}</p>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="fail" className="space-y-2">
                <h2 id="fail" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                  {tr("Failure drills")}
                </h2>
                {(
                  [
                    ["aiOutage", "AI parser outage", Sparkles],
                    ["weatherOutage", "Weather feed outage", CloudOff],
                  ] as const
                ).map(([k, label, Icon]) => (
                  <label key={k} className="flex cursor-pointer items-center justify-between rounded-md bg-navy-850 px-3 py-2 text-sm">
                    <span className="flex items-center gap-2">
                      <Icon aria-hidden className="size-4 text-ink-muted" /> {label}
                    </span>
                    <input type="checkbox" className="size-4 accent-critical" checked={settings[k]} onChange={(e) => updateDemoSettings({ [k]: e.target.checked })} />
                  </label>
                ))}
                <p className="text-[11px] text-ink-faint">{tr("Use these to show the manual form fallback and “weather unknown” handling.")}</p>
              </section>

              <Button
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                disabled={!!busy}
                onClick={() => {
                  resetDemo();
                  setMsg("Demo world reset to the seed data.");
                }}
              >
                {tr("Reset demo world")}
              </Button>
            </>
          ) : (
            <p className="rounded-md bg-navy-850 p-3 text-xs text-ink-muted">
              {tr("Live API mode: what-if view only. Injecting scenarios needs an isolated backend simulator endpoint (see integration notes).")}
            </p>
          )}
          {msg && (
            <p role="status" className="rounded-md bg-ok-bg/60 p-2 text-xs text-ok">
              {msg}
            </p>
          )}
          {err && <ErrorState message={err} />}
        </aside>

        <div className="grid min-w-0 gap-px bg-line xl:grid-cols-[1fr_minmax(0,520px)]">
          <Panel title={tr("Priority shift: now → simulated")} className="border-0" bodyClassName="p-4">
            <div className="mb-4 grid grid-cols-3 gap-3">
              <Stat label={tr("Active incidents")} value={rows.length} />
              <Stat label={tr("Critical now")} value={critNow} />
              <Stat label={tr("Critical simulated")} value={critSim} tone={critSim > critNow ? "text-critical" : undefined} />
            </div>
            {loading && !data ? (
              <LoadingRows rows={5} />
            ) : error && !data ? (
              <ErrorState message={errorMessage(error)} onRetry={() => void refresh()} />
            ) : (
              <>
                <div className="mb-2 flex items-center gap-4 text-[11px] text-ink-muted">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-4 rounded-sm bg-ice-400" /> {tr("Simulated score")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-3 w-0.5 bg-ink" /> {tr("Score now")}
                  </span>
                </div>
                <ol className="space-y-1.5" aria-label={tr("Incidents ranked by simulated priority")}>
                  {rows.map((r, idx) => (
                    <BarRow key={r.i.id} r={r} idx={idx} prev={baseRank.get(r.i.id) ?? idx} max={maxScore} />
                  ))}
                </ol>
                <p className="mt-3 text-[11px] text-ink-faint">
                  {tr("Scores from the illustrative frontend rules (same rules the demo adapter uses), not validated and not a measure of medical risk.")}
                </p>
              </>
            )}
          </Panel>
          <Panel title={tr("Emergency cascade")} className="border-0" bodyClassName="p-4">
            <CascadeDiagram incidents={data ?? []} />
          </Panel>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-md bg-navy-850 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{label}</p>
      <p className={cx("tabular font-mono text-2xl font-semibold", tone ?? "text-ink")}>{value}</p>
    </div>
  );
}

function BarRow({ r, idx, prev, max }: { r: { i: IncidentView; base: number; next: number; review: boolean }; idx: number; prev: number; max: number }) {
  const tr = useText();
  const M = CATEGORY[r.i.category];
  const sev = SEVERITY[severity(r.next)];
  const delta = r.next - r.base;
  const moved = prev - idx;
  return (
    <li className="group grid grid-cols-[150px_1fr_88px] items-center gap-3 rounded px-1 py-0.5 text-xs hover:bg-navy-850" title={`${M.short} #${shortId(r.i.id)}: now ${r.base}, simulated ${r.next} (${sev.label})`}>
      <span className="flex min-w-0 items-center gap-1.5">
        <M.icon aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
        <span className="truncate text-ink">{tr(M.short)}</span>
        <span className="font-mono text-[10px] text-ink-faint">#{shortId(r.i.id)}</span>
      </span>
      <span className="relative h-4 rounded-sm bg-navy-800">
        <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-ice-400 transition-[width] duration-300" style={{ width: `${(r.next / max) * 100}%` }} />
        <span aria-hidden className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `calc(${(r.base / max) * 100}% - 1px)` }} />
      </span>
      <span className="flex items-center justify-end gap-2">
        <span className="tabular font-mono text-ink">{r.next}</span>
        <span className={cx("tabular w-8 text-right font-mono", delta > 0 ? "text-high" : delta < 0 ? "text-ok" : "text-ink-faint")}>
          {delta > 0 ? `+${delta}` : delta}
        </span>
        <span className="w-6 text-right text-[10px] text-ink-faint" aria-label={moved ? `moved ${moved > 0 ? "up" : "down"} ${Math.abs(moved)}` : tr("same rank")}>
          {moved > 0 ? `▲${moved}` : moved < 0 ? `▼${-moved}` : ""}
        </span>
      </span>
    </li>
  );
}
