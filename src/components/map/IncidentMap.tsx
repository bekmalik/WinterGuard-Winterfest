"use client";
import { useText } from "@/components/ui/language";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import type { IncidentView, Suggestion } from "@/client";
import { DEMO_CENTER } from "@/client/mock/fixtures";
import { isActive } from "@/client/statusFlow";
import { CATEGORY, SEVERITY, STATUS, incidentSeverity, shortId } from "@/components/ui/meta";
import { loadLeaflet, TILE_ATTRIBUTION, TILE_URL, type L } from "./leaflet";

export interface MapLayers {
  risk: boolean;
  cascade: boolean;
  resolved: boolean;
}

interface Props {
  incidents: IncidentView[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  links?: Suggestion[];
  layers?: MapLayers;
  className?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function markerHtml(inc: IncidentView, selected: boolean) {
  const sev = incidentSeverity(inc);
  const color = isActive(inc.status) ? SEVERITY[sev].color : "#6b7d99";
  const pulse = sev === "critical" && isActive(inc.status);
  const size = selected ? 22 : 16;
  return `
    <div style="position:relative;width:${size}px;height:${size}px">
      ${pulse ? `<span class="animate-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:${color}"></span>` : ""}
      <span style="position:absolute;inset:0;border-radius:9999px;background:${color};border:2px solid ${selected ? "#eef8ff" : "#07101f"};box-shadow:0 0 0 ${selected ? 4 : 0}px ${color}55"></span>
      ${inc.needsReview ? `<span style="position:absolute;right:-5px;top:-5px;width:9px;height:9px;border-radius:2px;background:#f6b941;border:1.5px solid #07101f"></span>` : ""}
    </div>`;
}

export function IncidentMap({ incidents, selectedId, onSelect, links = [], layers = { risk: true, cascade: true, resolved: false }, className }: Props) {
  const tr = useText();
  const el = useRef<HTMLDivElement>(null);
  const [lf, setLf] = useState<L | null>(null);
  const [tileError, setTileError] = useState(false);
  const map = useRef<Leaflet.Map | null>(null);
  const group = useRef<Leaflet.LayerGroup | null>(null);
  const fitted = useRef(false);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    void loadLeaflet().then((Lf) => {
      if (cancelled || !el.current || map.current) return;
      const m = Lf.map(el.current, { zoomControl: true, attributionControl: true, preferCanvas: false, zoomAnimation: false }).setView(DEMO_CENTER, 12);
      Lf.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 })
        .on("tileerror", () => { if (!cancelled) setTileError(true); })
        .on("tileload", () => { if (!cancelled) setTileError(false); })
        .addTo(m);
      group.current = Lf.layerGroup().addTo(m);
      map.current = m;
      setLf(Lf);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = group.current;
    if (!lf || !m || !g) return;
    g.clearLayers();
    const visible = incidents.filter((i) => i.latitude !== null && i.longitude !== null && (layers.resolved || isActive(i.status)));

    if (layers.risk) {
      for (const i of visible) {
        if (!isActive(i.status) || i.riskScore === null) continue;
        const color = SEVERITY[incidentSeverity(i)].color;
        lf.circle([i.latitude!, i.longitude!], {
          radius: 150 + i.riskScore * 9,
          stroke: false,
          fillColor: color,
          fillOpacity: 0.09 + (i.riskScore / 100) * 0.12,
          interactive: false,
        }).addTo(g);
      }
    }

    if (layers.cascade) {
      const byId = new Map(incidents.map((i) => [i.id, i]));
      for (const l of links) {
        const a = byId.get(l.sourceId);
        const z = byId.get(l.targetId);
        if (a?.latitude == null || a.longitude == null || z?.latitude == null || z.longitude == null) continue;
        lf.polyline(
          [
            [a.latitude, a.longitude],
            [z.latitude, z.longitude],
          ],
          { color: l.kind === "duplicate" ? "#f6b941" : "#7ccbff", weight: 1.5, opacity: 0.75, dashArray: l.kind === "duplicate" ? "2 4" : "4 5", interactive: false },
        ).addTo(g);
      }
    }

    for (const i of visible) {
      const selected = i.id === selectedId;
      const icon = lf.divIcon({ className: "", html: markerHtml(i, selected), iconSize: [22, 22], iconAnchor: [selected ? 11 : 8, selected ? 11 : 8] });
      const mk = lf
        .marker([i.latitude!, i.longitude!], { icon, keyboard: true, title: `${CATEGORY[i.category].short}, priority ${i.riskScore ?? "unscored"}`, zIndexOffset: selected ? 1000 : (i.riskScore ?? 0) })
        .addTo(g);
      mk.bindTooltip(
        `<div style="font-weight:600">${esc(CATEGORY[i.category].short)} · <span style="font-family:var(--font-mono)">#${shortId(i.id)}</span></div>
         <div style="color:#9aabc4">Priority ${i.riskScore ?? "–"} · ${STATUS[i.status].label}</div>`,
        { className: "wg-tip", direction: "top", offset: [0, -10] },
      );
      mk.on("click keypress", () => onSelectRef.current(i.id));
    }

    if (!fitted.current && visible.length > 1) {
      m.fitBounds(lf.latLngBounds(visible.map((i) => [i.latitude!, i.longitude!] as [number, number])), { padding: [40, 40], maxZoom: 13, animate: false });
      fitted.current = true;
    }
  }, [lf, incidents, selectedId, links, layers]);

  useEffect(() => {
    const inc = incidents.find((i) => i.id === selectedId);
    if (map.current && inc?.latitude != null && inc.longitude != null) {
      map.current.panTo([inc.latitude, inc.longitude], { animate: true });
    }
    // only when selection changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  return (
    <div className={className ?? "relative"}>
      <div ref={el} className="absolute inset-0" role="application" aria-label={tr("Incident map. Use the incident queue for a keyboard-accessible list.")} />
      {tileError && <p role="status" className="absolute left-12 top-3 z-[500] max-w-xs rounded border border-review/40 bg-navy-950 p-2 text-xs text-review">{tr("Map tiles are unavailable. Incident markers and the queue remain available.")}</p>}
      {!lf && <div className="absolute inset-0 grid place-items-center text-xs text-ink-faint">{tr("Loading map…")}</div>}
    </div>
  );
}
