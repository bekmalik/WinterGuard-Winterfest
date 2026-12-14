"use client";
import { useText } from "@/components/ui/language";
import type { IncidentCategory, IncidentView } from "@/client";
import { isActive } from "@/client/statusFlow";
import { CATEGORY } from "@/components/ui/meta";

/**
 * Static model of how winter incidents commonly chain, with live counts of
 * active incidents per stage. Illustrative; links are suggestions only.
 */
const NODES: { id: IncidentCategory; x: number; y: number }[] = [
  { id: "power_outage", x: 70, y: 60 },
  { id: "heating_outage", x: 270, y: 60 },
  { id: "cold_exposure", x: 470, y: 110 },
  { id: "blocked_road", x: 70, y: 170 },
  { id: "vehicle_stranded", x: 270, y: 170 },
];
const EDGES: [IncidentCategory, IncidentCategory][] = [
  ["power_outage", "heating_outage"],
  ["heating_outage", "cold_exposure"],
  ["power_outage", "cold_exposure"],
  ["blocked_road", "vehicle_stranded"],
  ["vehicle_stranded", "cold_exposure"],
];

export function CascadeDiagram({ incidents, links }: { incidents: IncidentView[]; links?: {sourceId:string;targetId:string}[] }) {
  const tr = useText();
  const categories=new Map(incidents.map(i=>[i.id,i.category]));
  const count = (c: IncidentCategory) => incidents.filter((i) => i.category === c && isActive(i.status)).length;
  const pos = Object.fromEntries(NODES.map((n) => [n.id, n]));
  return (
    <figure>
      <svg viewBox="0 0 560 230" className="h-auto w-full" role="img" aria-labelledby="cascade-title cascade-desc">
        <title id="cascade-title">{tr("Winter cascade model with active incident counts")}</title>
        <desc id="cascade-desc">
          {NODES.map((n) => `${CATEGORY[n.id].short}: ${count(n.id)} active`).join(". ")}
        </desc>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 10 5 0 10z" fill="#47b2f5" />
          </marker>
        </defs>
        {EDGES.map(([a, b]) => {
          const A = pos[a];
          const B = pos[b];
          const live = links ? links.some(l=>categories.get(l.sourceId)===a && categories.get(l.targetId)===b) : count(a) > 0 && count(b) > 0;
          return (
            <line
              key={`${a}-${b}`}
              x1={A.x + 46}
              y1={A.y}
              x2={B.x - 50}
              y2={B.y}
              stroke={live ? "#47b2f5" : "#2b3f63"}
              strokeWidth={live ? 2 : 1.5}
              strokeDasharray={live ? undefined : "4 5"}
              markerEnd={live ? "url(#arrow)" : undefined}
            />
          );
        })}
        {NODES.map((n) => {
          const c = count(n.id);
          return (
            <g key={n.id} transform={`translate(${n.x - 48},${n.y - 24})`}>
              <title>{`${CATEGORY[n.id].short}: ${c} active`}</title>
              <rect width="96" height="48" rx="6" fill={c ? "#14233e" : "#0b1628"} stroke={c ? "#7ccbff" : "#1d2c47"} strokeWidth="1.5" />
              <text x="48" y="19" textAnchor="middle" fontSize="10" fill="#9aabc4">
                {tr(CATEGORY[n.id].short)}
              </text>
              <text x="48" y="38" textAnchor="middle" fontSize="16" fontWeight="600" fill="#e7eef8" fontFamily="var(--font-mono)">
                {c}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 text-[11px] text-ink-faint">
        {links ? tr("Solid arrows show suggested associations in this run. They do not establish a cause.") : tr("Solid arrows indicate active stages in the illustrative model.")}
      </figcaption>
    </figure>
  );
}
