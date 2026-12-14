"use client";
import { useText } from "@/components/ui/language";
import { FlaskConical, GitBranch, Play, Snowflake, Thermometer, Timer, Truck, Wind } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { getClient, type SimulationRequest, type SimulationResult } from "@/client";
import { friendlyError } from "@/hooks/useAction";
import { AppHeader } from "@/components/ui/AppHeader";
import { CATEGORY, SEVERITY, incidentSeverity } from "@/components/ui/meta";
import { Button, ErrorState, LoadingRows, Panel, cx } from "@/components/ui/primitives";
import { CascadeDiagram } from "./CascadeDiagram";

const INITIAL: SimulationRequest = {
  scenario: "town",
  hours: 0,
  temperatureC: -28,
  windKph: 35,
  snowfallCm: 5,
  incidentCount: 8,
  unavailableResourceIds: [],
  outage: true,
};

function Range({ id, label, icon: Icon, value, min, max, step = 1, unit, onChange }: { id: string; label: string; icon: typeof Wind; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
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

/**
 * API mode simulator: every number comes from POST /api/simulation, which runs
 * the server's assessment, correlation and optimisation on synthetic objects
 * and stores nothing.
 */
export function ServerSimulator() {
  const tr = useText();
  const [p, setP] = useState<SimulationRequest>(INITIAL);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [baseline, setBaseline] = useState<SimulationResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const run = useCallback(async (req: SimulationRequest) => {
    const mine = ++seq.current;
    setPending(true);
    setError(null);
    try {
      const r = await getClient().simulate(req);
      if (mine !== seq.current) return;
      setResult(r);
      setBaseline((b) => b ?? r);
    } catch (e) {
      if (mine === seq.current) setError(friendlyError(e));
    } finally {
      if (mine === seq.current) setPending(false);
    }
  }, []);

  // Debounced rerun on every change.
  useEffect(() => {
    const version = ++seq.current;
    const t = setTimeout(() => { if (version === seq.current) void run(p); }, 350);
    return () => { clearTimeout(t); };
  }, [p, run]);

  const prevScore = new Map(baseline?.incidents.map((i) => [i.id+i.category, i.riskScore ?? 0]) ?? []);
  const rows = [...(result?.incidents ?? [])].sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0));
  const resName = new Map(result?.resources.map((r) => [r.id, r.name]) ?? []);
  const urgent = rows.filter((i) => i.assessment?.priority === "urgent").length;
  const opt = result?.optimization;

  return (
    <div className="min-h-dvh bg-navy-950">
      <AppHeader />
      <div role="note" className="flex items-center gap-2 border-b border-review/30 bg-review-bg/60 px-4 py-2 text-xs text-review">
        <FlaskConical aria-hidden className="size-3.5" />
        {tr("Simulation on synthetic data with the server's rules. Nothing is stored and nobody is dispatched. Scores are illustrative, not medical risk.")}
      </div>
      <main className="grid gap-px bg-line lg:grid-cols-[320px_1fr]">
        <aside className="space-y-5 bg-navy-900 p-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">{tr("Crisis simulator")}</h1>
            <p className="text-xs text-ink-muted">{tr("Server simulation: change conditions and compare against your first run.")}</p>
          </div>
          <div role="radiogroup" aria-label={tr("Scenario")} className="grid grid-cols-2 gap-1 rounded-md bg-navy-850 p-1">
            {(["town", "highway", "blizzard", "stranded", "blackout", "heating"] as const).map((s) => (
              <button
                key={s}
                role="radio"
                aria-checked={p.scenario === s}
                onClick={() => {
                  setBaseline(null);
                  setP({ ...INITIAL, scenario: s, outage:s==="town" || s==="blackout", ...(s==="blizzard"?{windKph:85,snowfallCm:15,temperatureC:-32,incidentCount:20}:{}) });
                }}
                className={cx("rounded py-1.5 text-xs font-semibold capitalize", p.scenario === s ? "bg-ice-300 text-navy-950" : "text-ink-muted hover:text-ink")}
              >
                {tr(s)}
              </button>
            ))}
          </div>
          <Range id="t" label={tr("Temperature")} icon={Thermometer} value={p.temperatureC} min={-50} max={10} unit="°C" onChange={(v) => setP({ ...p, temperatureC: v })} />
          <Range id="w" label={tr("Wind")} icon={Wind} value={p.windKph} min={0} max={120} unit=" km/h" onChange={(v) => setP({ ...p, windKph: v })} />
          <Range id="s" label={tr("Snowfall")} icon={Snowflake} value={p.snowfallCm} min={0} max={60} unit=" cm" onChange={(v) => setP({ ...p, snowfallCm: v })} />
          <Range id="h" label={tr("Hours elapsed")} icon={Timer} value={p.hours} min={0} max={48} unit=" h" onChange={(v) => setP({ ...p, hours: v })} />
          <Range id="n" label={tr("Incidents")} icon={GitBranch} value={p.incidentCount} min={1} max={96} unit="" onChange={(v) => setP({ ...p, incidentCount: v })} />
          {p.scenario !== "blackout" && <label className="flex cursor-pointer items-center justify-between rounded-md bg-navy-850 px-3 py-2 text-sm">
            {tr("Power outage starts the chain")}
            <input type="checkbox" className="size-4 accent-ice-300" checked={p.outage} onChange={(e) => setP({ ...p, outage: e.target.checked })} />
          </label>}
          {result && (
            <fieldset className="space-y-1">
              <legend className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{tr("Teams available")}</legend>
              {result.resources.map((r) => (
                <label key={r.id} className="flex cursor-pointer items-center justify-between rounded-md bg-navy-850 px-3 py-1.5 text-xs">
                  <span className="flex items-center gap-2">
                    <Truck aria-hidden className="size-3.5 text-ink-muted" /> {tr(r.name)} <span className="text-ink-faint">({tr(r.type)})</span>
                  </span>
                  <input
                    type="checkbox"
                    className="size-4 accent-ok"
                    checked={!p.unavailableResourceIds.includes(r.id)}
                    onChange={(e) =>
                      setP({
                        ...p,
                        unavailableResourceIds: e.target.checked ? p.unavailableResourceIds.filter((x) => x !== r.id) : [...p.unavailableResourceIds, r.id],
                      })
                    }
                  />
                </label>
              ))}
            </fieldset>
          )}
          <div className="flex gap-2">
            <Button size="sm" icon={Play} loading={pending} onClick={() => void run(p)}>
              {tr("Run again")}
            </Button>
            <Button size="sm" variant="ghost" disabled={!result || pending} onClick={() => setBaseline(result)}>
              {tr("Set as baseline")}
            </Button>
          </div>
          {error && <ErrorState message={error} onRetry={() => void run(p)} />}
        </aside>

        <div className="grid min-w-0 gap-px bg-line xl:grid-cols-[1fr_minmax(0,480px)]">
          <Panel title={tr("Server priorities (vs baseline)")} className="border-0" bodyClassName="p-4">
            {!result ? (
              <LoadingRows rows={5} />
            ) : (
              <>
                <div className="mb-4 grid grid-cols-3 gap-3">
                  <Stat label={tr("Incidents")} value={rows.length} />
                  <Stat label={tr("Urgent")} value={urgent} tone={urgent ? "text-critical" : undefined} />
                  <Stat label={tr("Weather")} value={`${result.weather.temperatureC}°`} />
                </div>
                <div className="mb-4 flex flex-wrap gap-3 text-xs" aria-label={tr("Priority distribution")}>{(["low","moderate","high","urgent"] as const).map(t=><span key={t} className="capitalize">{tr(t)} · {rows.filter(i=>i.assessment?.priority===t).length}</span>)}</div>
                <ol className="space-y-1.5" aria-label={tr("Simulated incidents by server priority")}>
                  {rows.map((i) => {
                    const M = CATEGORY[i.category];
                    const score = i.riskScore ?? 0;
                    const base = prevScore.get(i.id+i.category);
                    const delta = base === undefined ? null : score - base;
                    return (
                      <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_minmax(32px,1.2fr)_108px] items-center gap-3 text-xs" title={i.riskReasons.join("\n")}>
                        <span className="flex min-w-0 items-center gap-1.5">
                          <M.icon aria-hidden className="size-3.5 shrink-0 text-ink-muted" />
                          <span className="truncate">{tr(M.short)}</span>
                          <span className="font-mono text-[10px] text-ink-faint">#{i.id.slice(-4)}</span>
                        </span>
                        <span className="relative h-4 rounded-sm bg-navy-800">
                          <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-ice-400 transition-[width] duration-300" style={{ width: `${score}%` }} />
                          {base !== undefined && <span aria-hidden className="absolute -inset-y-0.5 w-0.5 bg-ink" style={{ left: `calc(${base}% - 1px)` }} />}
                        </span>
                        <span className="flex items-center justify-end gap-2">
                          <span className="tabular font-mono">{score}</span>
                          <span className="w-16 text-right text-[10px] font-semibold uppercase" style={{ color: SEVERITY[incidentSeverity(i)].color }}>
                            {i.assessment?.priority ?? ""}
                          </span>
                          <span className={cx("tabular w-7 text-right font-mono", delta && delta > 0 ? "text-high" : delta && delta < 0 ? "text-ok" : "text-ink-faint")}>
                            {delta === null || delta === 0 ? "" : delta > 0 ? `+${delta}` : delta}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
                <p className="mt-2 flex items-center gap-3 text-[11px] text-ink-faint">
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-4 rounded-sm bg-ice-400" /> {tr("Current run")}
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="h-3 w-0.5 bg-ink" /> {tr("Baseline")}
                  </span>
                  {tr("Hover a row for the server's reasons.")}
                </p>
              </>
            )}
          </Panel>
          <div className="grid gap-px bg-line">
            <Panel title={tr("Team matching")} className="border-0" bodyClassName="p-4 text-xs">
              {opt ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Stat label={tr("Optimised covers")} value={opt.recommended.covered} />
                    <Stat label={tr("Nearest-first covers")} value={opt.nearest.covered} />
                  </div>
                  <table className="mt-3 w-full text-right tabular">
                    <caption className="mb-2 text-left text-ice-200" aria-live="polite">{tr("Server calculation ·")} {result?.elapsedMs.toFixed(2)} {tr("ms")}</caption>
                    <thead><tr><th className="text-left">{tr("Metric")}</th><th>{tr("Optimised")}</th><th>{tr("Nearest")}</th></tr></thead>
                    <tbody>{[
                      ["Urgent covered",opt.recommended.urgentCovered,opt.nearest.urgentCovered],
                      ["Unassigned",opt.recommended.unassigned.length,opt.nearest.unassigned.length],
                      ["Utility",opt.recommended.totalUtility,opt.nearest.totalUtility],
                      ["Straight-line km",opt.recommended.knownDistanceKm,opt.nearest.knownDistanceKm],
                      ["Unknown distances",opt.recommended.unknownDistances,opt.nearest.unknownDistances],
                    ].map(([label,x,y])=><tr className="border-t border-line" key={label}><th className="py-1.5 text-left font-normal text-ink-muted">{tr(String(label))}</th><td>{x}</td><td>{y}</td></tr>)}</tbody>
                  </table>
                  <details className="mt-2"><summary className="cursor-pointer">{tr("Unassigned incidents (")}{opt.recommended.unassigned.length})</summary>{opt.recommended.unassigned.map(id=><div key={id}>#{id.slice(-4)} · {tr(CATEGORY[rows.find(i=>i.id===id)?.category??"other"].short)}</div>)}</details>
                  <ul className="mt-3 space-y-1">
                    {opt.recommended.pairs.map((x) => (
                      <li key={x.incidentId} className="flex justify-between gap-2">
                        <span>{tr(CATEGORY[rows.find((i) => i.id === x.incidentId)?.category ?? "other"].short)}</span>
                        <span className="text-ink-muted">
                          → {resName.get(x.resourceId)} · {x.distanceKm ?? "?"} {tr("km")}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-ink-faint">
                    {tr("Distances are straight-line estimates. Suggestions require human confirmation.")}
                  </p>
                </>
              ) : (
                <LoadingRows rows={2} />
              )}
            </Panel>
            <Panel title={tr("Emergency cascade")} className="border-0" bodyClassName="p-4">
              {result && (
                <>
                  <CascadeDiagram incidents={result.incidents} links={result.cascades} />
                  <p className="mt-2 text-[11px] text-ink-muted">
                    {tr("Server found")} {result.cascades.length} {tr("cascade and")} {result.fusion.length} {tr("duplicate suggestions.")}
                  </p>
                </>
              )}
            </Panel>
          </div>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-md bg-navy-850 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{label}</p>
      <p className={cx("tabular font-mono text-2xl font-semibold", tone ?? "text-ink")}>{value}</p>
    </div>
  );
}
