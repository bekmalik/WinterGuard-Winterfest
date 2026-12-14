"use client";
import { useText } from "@/components/ui/language";
import dynamic from "next/dynamic";
import { Flame, GitBranch, Layers, ListOrdered, Map as MapIcon, Radar } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { errorMessage, getClient, DATA_SOURCE } from "@/client";
import { AppHeader } from "@/components/ui/AppHeader";
import { RoleGate } from "@/components/auth/RoleGate";
import type { MapLayers } from "@/components/map/IncidentMap";
import { useIncidents, useIntelligence, useResources } from "@/hooks/useIncidents";
import { useNow } from "@/hooks/useNow";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ErrorState, Kbd, LoadingRows, Panel, cx } from "@/components/ui/primitives";
import { LinksPanel } from "./LinksPanel";
import { IncidentDetail } from "./IncidentDetail";
import { IncidentQueue } from "./IncidentQueue";
import { KpiStrip } from "./KpiStrip";

const IncidentMap = dynamic(() => import("@/components/map/IncidentMap").then((m) => m.IncidentMap), {
  ssr: false,
  loading: () => <div className="absolute inset-0 animate-pulse bg-abyss" />,
});

function Clock({ now }: { now: number | null }) {
  const tr = useText();
  if (now === null) return null;
  const d = new Date(now);
  return (
    <span className="hidden font-mono text-xs text-ink-muted lg:inline" aria-label={tr("Local time")}>
      {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
    </span>
  );
}

export function CommandCenter() {
  return (
    <RoleGate role="coordinator">
      <CommandCenterInner />
    </RoleGate>
  );
}

function CommandCenterInner() {
  const tr = useText();
  const incidents = useIncidents();
  const resources = useResources();
  const now = useNow(15_000);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layers, setLayers] = useState<MapLayers>({ risk: true, cascade: true, resolved: false });
  const wide = useMediaQuery("(min-width: 1024px)", true);
  const [mobileTab, setMobileTab] = useState<"queue" | "map">("queue");

  const list = useMemo(() => incidents.data ?? [], [incidents.data]);
  const intel = useIntelligence();
  const links = useMemo(() => (intel.data ? [...intel.data.fusion, ...intel.data.cascades] : []), [intel.data]);
  const selected = list.find((i) => i.id === selectedId) ?? null;

  const refreshIncidents = incidents.refresh;
  const refreshResources = resources.refresh;
  const refreshIntel = intel.refresh;
  const refreshAll = useCallback(() => {
    void refreshIncidents();
    void refreshResources();
    void refreshIntel();
  }, [refreshIncidents, refreshResources, refreshIntel]);

  const lastAttempt = useRef(new Map<string,number>());
  useEffect(() => {
    if (!now || DATA_SOURCE !== "api" || document.visibilityState !== "visible") return;
    const due=list.filter(i=>i.status!=="resolved" && i.status!=="cancelled" && i.id!==selectedId &&
      now-(lastAttempt.current.get(i.id)??0)>120000 &&
      now-Date.parse(i.assessment?.assessedAt??i.createdAt)>=600000)
      .sort((a,b)=>(a.assessment?.assessedAt??a.createdAt).localeCompare(b.assessment?.assessedAt??b.createdAt));
    const next=due[0];
    if(!next) return;
    // Mark this time slot before the request, so a Realtime event cannot start a burst.
    if(lastAttempt.current.get("slot")===now) return;
    lastAttempt.current.set("slot",now);
    lastAttempt.current.set(next.id,now);
    void getClient().assess(next.id).then(refreshAll,()=>void refreshIncidents());
  },[now,list,selectedId,refreshAll,refreshIncidents]);

  const queue = incidents.loading && !incidents.data ? (
    <LoadingRows rows={6} />
  ) : incidents.error && !incidents.data ? (
    <ErrorState message={errorMessage(incidents.error)} onRetry={() => void incidents.refresh()} />
  ) : (
    <IncidentQueue incidents={list} selectedId={selectedId} onSelect={setSelectedId} now={now} />
  );

  const mapEl = (
    <div className="relative h-full min-h-[320px] ops-grid">
      <IncidentMap className="absolute inset-0" incidents={list} selectedId={selectedId} onSelect={setSelectedId} links={links} layers={layers} />
      <fieldset className="absolute right-3 top-3 z-[500] rounded-md border border-line bg-navy-950/90 p-2 text-xs backdrop-blur">
        <legend className="sr-only">{tr("Map layers")}</legend>
        <p className="mb-1 flex items-center gap-1 px-1 text-[10px] font-semibold uppercase tracking-wider text-ink-faint">
          <Layers aria-hidden className="size-3" /> {tr("Layers")}
        </p>
        {(
          [
            ["risk", "Risk halo", Flame],
            ["cascade", "Suggested links", GitBranch],
            ["resolved", "Closed incidents", Radar],
          ] as const
        ).map(([k, label, Icon]) => (
          <label key={k} className="flex cursor-pointer items-center gap-2 rounded px-1 py-0.5 text-ink hover:bg-navy-800">
            <input type="checkbox" className="accent-ice-300" checked={layers[k]} onChange={(e) => setLayers({ ...layers, [k]: e.target.checked })} />
            <Icon aria-hidden className="size-3 text-ink-muted" /> {tr(label)}
          </label>
        ))}
      </fieldset>
      <div className="absolute bottom-6 left-3 z-[500] flex flex-wrap gap-x-3 gap-y-1 rounded-md border border-line bg-navy-950/90 px-2.5 py-1.5 text-[10px] text-ink-muted backdrop-blur">
        {[
          ["#ff5a67", "Urgent or ≥75"],
          ["#ff9248", "High ≥50"],
          ["#f6b941", "Moderate ≥25"],
          ["#7ccbff", "Low <25"],
        ].map(([c, l]) => (
          <span key={l} className="flex items-center gap-1">
            <span className="size-2 rounded-full" style={{ background: c }} /> {tr(l)}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-[2px] bg-review" /> {tr("Needs review")}
        </span>
      </div>
    </div>
  );

  useEffect(()=>{
    if(!selectedId)return;
    const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setSelectedId(null);};
    window.addEventListener("keydown",close);
    return ()=>window.removeEventListener("keydown",close);
  },[selectedId]);
  const detail = selected ? (
    <IncidentDetail
      key={selected.id}
      incident={selected}
      resources={resources.data}
      resourcesLoading={resources.loading}
      intel={intel.data}
      incidents={list}
      now={now}
      onClose={() => setSelectedId(null)}
      onSelect={setSelectedId}
      onChanged={refreshAll}
    />
  ) : null;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-navy-950">
      <AppHeader right={<Clock now={now} />} />
      <KpiStrip incidents={list} now={now} syncedAt={incidents.syncedAt} error={Boolean(incidents.error)} />

      {wide ? (
      /* Desktop: queue | map | detail */
      <div className="grid min-h-0 flex-1 grid-cols-[340px_1fr_400px]">
        <Panel
          title={tr("Incident queue")}
          actions={
            <span className="flex items-center gap-1 text-[10px] text-ink-faint">
              <Kbd>j</Kbd>
              <Kbd>k</Kbd> {tr("navigate")}
            </span>
          }
          className="border-y-0 border-l-0"
        >
          {queue}
        </Panel>
        {mapEl}
        <Panel title={selected ? undefined : tr("Decision support")} className="border-y-0 border-r-0" bodyClassName="scroll-thin overflow-y-auto">
          {detail ?? (
            <LinksPanel
              intel={intel.data}
              error={intel.error ? errorMessage(intel.error) : null}
              incidents={list}
              onSelect={setSelectedId}
              onChanged={refreshAll}
            />
          )}
        </Panel>
      </div>

      ) : (
      /* Mobile / tablet */
      <div className="flex min-h-0 flex-1 flex-col">
        <div role="tablist" className="flex shrink-0 border-b border-line">
          {(
            [
              ["queue", "Queue", ListOrdered],
              ["map", "Map", MapIcon],
            ] as const
          ).map(([k, l, Icon]) => (
            <button
              key={k}
              role="tab"
              aria-selected={mobileTab === k}
              onClick={() => setMobileTab(k)}
              className={cx("flex flex-1 items-center justify-center gap-1.5 py-2.5 text-sm", mobileTab === k ? "border-b-2 border-ice-300 text-ink" : "text-ink-muted")}
            >
              <Icon aria-hidden className="size-4" /> {tr(l)}
            </button>
          ))}
        </div>
        <div className="relative min-h-0 flex-1">{mobileTab === "queue" ? <div className="h-full">{queue}</div> : mapEl}</div>
        {detail && (
          <div className="fixed inset-0 z-[1200] flex flex-col bg-navy-900" role="dialog" aria-modal="true" aria-label={tr("Incident details")}>
            {detail}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
