import type { IncidentView } from "./client";
import type { IncidentCategory } from "./types";
import { isActive } from "./statusFlow";

/**
 * Cascade SUGGESTIONS (PRD P1). A transparent client-side heuristic that links
 * nearby, recent incidents whose categories commonly chain in winter
 * (power → heating → cold exposure; blocked road → stranded vehicle).
 * Suggestions are never applied automatically: a coordinator must confirm.
 * Should move server-side once the backend exposes correlation.
 */
const CHAINS: [IncidentCategory, IncidentCategory, string][] = [
  ["power_outage", "power_outage", "Same grid area"],
  ["power_outage", "heating_outage", "Power loss can stop heating pumps"],
  ["heating_outage", "heating_outage", "Same heating network"],
  ["heating_outage", "cold_exposure", "Lost heating raises cold exposure"],
  ["power_outage", "cold_exposure", "Outage can push people outdoors"],
  ["blocked_road", "vehicle_stranded", "Blocked road strands vehicles"],
];

export interface CascadeLink {
  from: IncidentView;
  to: IncidentView;
  distanceKm: number;
  reason: string;
}

export interface CascadeCluster {
  id: string;
  incidents: IncidentView[];
  links: CascadeLink[];
  rootCategory: IncidentCategory;
}

export function distanceKm(a: [number, number], b: [number, number]) {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLon = ((b[1] - a[1]) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function findCascades(incidents: IncidentView[], radiusKm = 1.5, windowH = 6): CascadeCluster[] {
  const pts = incidents.filter((i) => i.latitude !== null && i.longitude !== null && isActive(i.status));
  const links: CascadeLink[] = [];
  for (let a = 0; a < pts.length; a++) {
    for (let b = a + 1; b < pts.length; b++) {
      const x = pts[a];
      const y = pts[b];
      const hours = Math.abs(new Date(x.createdAt).getTime() - new Date(y.createdAt).getTime()) / 3.6e6;
      if (hours > windowH) continue;
      const d = distanceKm([x.latitude!, x.longitude!], [y.latitude!, y.longitude!]);
      if (d > radiusKm) continue;
      const chain = CHAINS.find(([p, q]) => (p === x.category && q === y.category) || (p === y.category && q === x.category));
      if (!chain) continue;
      const [from, to] = chain[0] === x.category ? [x, y] : [y, x];
      links.push({ from, to, distanceKm: d, reason: chain[2] });
    }
  }
  // union-find into clusters
  const parent = new Map<string, string>();
  const find = (k: string): string => (parent.get(k) === k ? k : (parent.set(k, find(parent.get(k)!)), parent.get(k)!));
  for (const l of links) {
    for (const id of [l.from.id, l.to.id]) if (!parent.has(id)) parent.set(id, id);
    parent.set(find(l.from.id), find(l.to.id));
  }
  const groups = new Map<string, CascadeCluster>();
  for (const l of links) {
    const root = find(l.from.id);
    const g = groups.get(root) ?? { id: root, incidents: [], links: [], rootCategory: l.from.category };
    g.links.push(l);
    for (const inc of [l.from, l.to]) if (!g.incidents.some((i) => i.id === inc.id)) g.incidents.push(inc);
    groups.set(root, g);
  }
  const order: IncidentCategory[] = ["power_outage", "blocked_road", "heating_outage", "vehicle_stranded", "cold_exposure", "other"];
  return [...groups.values()].map((g) => ({
    ...g,
    rootCategory: g.incidents.map((i) => i.category).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0],
  }));
}
