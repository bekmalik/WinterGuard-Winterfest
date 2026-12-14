import { ApiError } from "../errors";
import type { IncidentView, WinterGuardClient } from "../client";
import { findCascades } from "../cascade";
import type { ConfirmedLink, IntelligenceResult, Pairing, Suggestion } from "../intelligence";
import { eligibility } from "../eligibility";
import { canAssign, canTransition } from "../statusFlow";
import type { Incident, IncidentEvent, IncidentStatus, Resource, WeatherContext } from "../types";
import { getDemoSession } from "./demoSession";
import { SEED_ASSIGNMENTS, SEED_INCIDENTS, SEED_RESOURCES } from "./fixtures";
import { illustrativeParse, illustrativeRisk, URGENT_PATTERN } from "./illustrativeRisk";

/**
 * DEMO ADAPTER — NOT A BACKEND.
 * Keeps synthetic data in this browser's localStorage and syncs open tabs with
 * BroadcastChannel, so the three role views can be demoed side by side before
 * the real API exists. Nothing leaves the browser and nobody is dispatched.
 */

export interface DemoSettings {
  aiOutage: boolean;
  weatherOutage: boolean;
  temperatureC: number;
  windKph: number;
}

interface DemoState {
  version: 3;
  incidents: Incident[];
  events: Record<string, IncidentEvent[]>;
  assignments: Record<string, string>;
  resources: Resource[];
  requestIds: Record<string, string>;
  links: ConfirmedLink[];
  settings: DemoSettings;
}

export const DEMO_STATE_KEY = "wg.demo.state.v1";
const KEY = DEMO_STATE_KEY;
const CHANNEL = "wg-demo";
export const DEFAULT_SETTINGS: DemoSettings = { aiOutage: false, weatherOutage: false, temperatureC: -27, windKph: 34 };

function weatherFrom(s: DemoSettings): WeatherContext | null {
  if (s.weatherOutage) return { temperatureC: null, windKph: null, fetchedAt: null, source: "unavailable" };
  return { temperatureC: s.temperatureC, windKph: s.windKph, fetchedAt: new Date().toISOString(), source: "simulated" };
}

function seed(): DemoState {
  const settings = DEFAULT_SETTINGS;
  const incidents = SEED_INCIDENTS.map(({ ageMin, ...s }) => {
    const createdAt = new Date(Date.now() - ageMin * 60_000).toISOString();
    const weather = weatherFrom(settings);
    const base = { ...s, createdAt, updatedAt: createdAt, weather };
    return { ...base, ...illustrativeRisk(base, weather) };
  });
  const events: Record<string, IncidentEvent[]> = {};
  for (const i of incidents) events[i.id] = [{ id: `${i.id}-e0`, kind: "reported", status: "submitted", createdAt: i.createdAt }];
  return {
    version: 3,
    incidents,
    events,
    assignments: { ...SEED_ASSIGNMENTS },
    resources: SEED_RESOURCES.map((r) => ({ ...r })),
    requestIds: {},
    links: [],
    settings,
  };
}

function load(): DemoState {
  if (typeof window === "undefined") return seed();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as DemoState;
      if (s.version === 3) return { ...s, settings: { ...DEFAULT_SETTINGS, ...s.settings } };
    }
  } catch {
    /* fall through to a fresh seed */
  }
  const s = seed();
  save(s, false);
  return s;
}

const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;
function getChannel() {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = () => listeners.forEach((l) => l());
  }
  return channel;
}

function save(s: DemoState, notify = true) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("wg-local"));
  if (notify) {
    getChannel()?.postMessage("changed");
    listeners.forEach((l) => l());
  }
}

const latency = () => new Promise((r) => setTimeout(r, 180 + Math.random() * 220));
const notFound = () => new ApiError("not_found", "Incident not found.", 404);
const forbidden = (m = "Your role can't do that.") => new ApiError("forbidden", m, 403);

function view(s: DemoState, i: Incident): IncidentView {
  return { ...i, assignedResourceId: s.assignments[i.id] ?? null, events: s.events[i.id] ?? [] };
}

function logEvent(s: DemoState, id: string, kind: string, status: IncidentStatus) {
  (s.events[id] ??= []).push({ id: `${id}-e${s.events[id].length}`, kind, status, createdAt: new Date().toISOString() });
}

const URGENT_ADVICE = "Possible threat to life. Call 112 (official emergency services) now. WinterGuard does not dispatch emergency help.";

function touch(i: Incident, patch: Partial<Incident>): Incident {
  return { ...i, ...patch, updatedAt: new Date().toISOString() };
}

export function getDemoSettings(): DemoSettings {
  return load().settings;
}

export function updateDemoSettings(patch: Partial<DemoSettings>) {
  const s = load();
  s.settings = { ...s.settings, ...patch };
  save(s);
}

export function resetDemo() {
  save(seed());
}

/** Demo stand-in for GET /api/intelligence: local cascade heuristic + greedy matching. */
function demoIntelligence(s: DemoState): IntelligenceResult {
  const views = s.incidents.map((i) => view(s, i));
  const cascades: Suggestion[] = findCascades(views).flatMap((c) =>
    c.links.map((l) => ({
      sourceId: l.from.id,
      targetId: l.to.id,
      kind: "cascade" as const,
      reasons: [l.reason, "Possible association for coordinator review."],
      distanceKm: Math.round(l.distanceKm * 100) / 100,
      hours: Math.round((Math.abs(Date.parse(l.to.createdAt) - Date.parse(l.from.createdAt)) / 3.6e6) * 100) / 100,
    })),
  );
  const open = views.filter((i) => i.status === "under_review").sort((a, b) => (b.riskScore ?? 0) - (a.riskScore ?? 0));
  const free = new Set(s.resources.filter((r) => r.available).map((r) => r.id));
  const pairs: Pairing[] = [];
  for (const i of open) {
    const r = s.resources.find((x) => free.has(x.id) && eligibility(x, i).ok);
    if (r) {
      free.delete(r.id);
      pairs.push({ incidentId: i.id, resourceId: r.id, distanceKm: null, utility: 1000 + (i.riskScore ?? 0) * 5 });
    }
  }
  const plan = { pairs, urgentCovered:0, unassigned:[], covered: pairs.length, totalUtility: pairs.reduce((a, p) => a + p.utility, 0), knownDistanceKm: 0, unknownDistances: pairs.length };
  return {
    fusion: [],
    cascades,
    optimization: { recommended: plan, nearest: plan, consideredIncidents: open.length, consideredResources: s.resources.length, omittedIncidents: 0, omittedResources: 0 },
    confirmedLinks: s.links,
  };
}

export function createDemoClient(): WinterGuardClient {
  return {
    source: "demo",

    async me() {
      const d = getDemoSession();
      return { userId: "demo", role: d.role, resourceId: d.role === "responder" ? d.resourceId : null };
    },

    async intelligence() {
      await latency();
      if (getDemoSession().role !== "coordinator") throw forbidden();
      return demoIntelligence(load());
    },

    async confirmLink({ sourceId, targetId, kind }) {
      await latency();
      if (getDemoSession().role !== "coordinator") throw forbidden();
      const s = load();
      const sug = [...demoIntelligence(s).cascades].find((x) => x.sourceId === sourceId && x.targetId === targetId && x.kind === kind);
      if (!sug) throw new ApiError("no_suggestion", "The selected records do not meet the correlation rules.", 409);
      const link: ConfirmedLink = { id: crypto.randomUUID(), sourceId, targetId, kind, reasons: sug.reasons, confirmedAt: new Date().toISOString() };
      s.links.unshift(link);
      logEvent(s, sourceId, `linked:${kind}`, s.incidents.find((i) => i.id === sourceId)!.status);
      logEvent(s, targetId, `linked:${kind}`, s.incidents.find((i) => i.id === targetId)!.status);
      save(s);
      return link;
    },

    async simulate() {
      throw new ApiError("demo_unsupported", "Server simulation needs API mode. The demo simulator uses illustrative local rules.", 501);
    },

    async listIncidents() {
      await latency();
      const s = load();
      const session = getDemoSession();
      let list = s.incidents;
      if (session.role === "responder") list = list.filter((i) => s.assignments[i.id] === session.resourceId);
      return list.map((i) => view(s, i));
    },

    async getIncident(id) {
      await latency();
      const s = load();
      const i = s.incidents.find((x) => x.id === id);
      if (!i) throw notFound();
      return view(s, i);
    },

    async createReport(input) {
      await latency();
      if (typeof navigator !== "undefined" && !navigator.onLine)
        throw new ApiError("network_error", "You are offline.", 0);
      if (input.description.trim().length < 1) throw new ApiError("validation_error", "Describe what is happening.", 422);
      if ((input.latitude === null) !== (input.longitude === null))
        throw new ApiError("validation_error", "Provide both coordinates or neither.", 422);
      if (input.facts && input.factsConfirmed !== true)
        throw new ApiError("validation_error", "Confirm extracted facts before submitting.", 422);
      const s = load();
      const existing = s.requestIds[input.clientRequestId];
      if (existing) {
        const prev = s.incidents.find((i) => i.id === existing)!;
        if (prev.description !== input.description.trim())
          throw new ApiError("conflict", "This report was already sent with different content.", 409);
        return view(s, prev);
      }
      const now = new Date().toISOString();
      const weather = weatherFrom(s.settings);
      const base: Incident = {
        id: `inc-${crypto.randomUUID().slice(0, 8)}`,
        category: input.category,
        description: input.description.trim(),
        latitude: input.latitude,
        longitude: input.longitude,
        status: "submitted",
        riskScore: null,
        riskReasons: [],
        needsReview: false,
        createdAt: now,
        updatedAt: now,
        weather,
        facts: input.facts,
      };
      const urgent = input.facts?.urgentWarning === true || URGENT_PATTERN.test(base.description);
      const inc: Incident = { ...base, ...illustrativeRisk(base, weather), urgentAdvice: urgent ? URGENT_ADVICE : null };
      if (urgent) inc.needsReview = true;
      s.incidents.unshift(inc);
      logEvent(s, inc.id, "reported", "submitted");
      s.requestIds[input.clientRequestId] = inc.id;
      save(s);
      return view(s, inc);
    },

    async parseReport(description) {
      await latency();
      await latency();
      if (load().settings.aiOutage) throw new ApiError("parser_unavailable", "The AI helper is unavailable right now.", 503);
      return illustrativeParse(description);
    },

    async assess(id) {
      await latency();
      if (getDemoSession().role !== "coordinator") throw forbidden();
      const s = load();
      const idx = s.incidents.findIndex((i) => i.id === id);
      if (idx < 0) throw notFound();
      const weather = weatherFrom(s.settings);
      const prev = s.incidents[idx];
      const r = illustrativeRisk(prev, weather);
      s.incidents[idx] = touch(prev, { weather, ...r, needsReview: r.needsReview || Boolean(prev.urgentAdvice) });
      save(s);
      return view(s, s.incidents[idx]);
    },

    async listResources() {
      await latency();
      if (getDemoSession().role !== "coordinator") throw forbidden();
      return load().resources;
    },

    async assign(id, resourceId) {
      await latency();
      if (getDemoSession().role !== "coordinator") throw forbidden();
      const s = load();
      const idx = s.incidents.findIndex((i) => i.id === id);
      if (idx < 0) throw notFound();
      const inc = s.incidents[idx];
      if (!canAssign(inc.status)) throw new ApiError("invalid_transition", `Can't assign an incident that is ${inc.status}.`, 409);
      const res = s.resources.find((r) => r.id === resourceId);
      if (!res) throw new ApiError("not_found", "Resource not found.", 404);
      const el = eligibility(res, view(s, inc));
      if (!el.ok) throw new ApiError("not_eligible", `${res.name}: ${el.reason}.`, 409);
      res.available = false;
      s.assignments[id] = resourceId;
      s.incidents[idx] = touch(inc, { status: "assigned" });
      logEvent(s, id, `assigned:${res.name}`, "assigned");
      save(s);
      return view(s, s.incidents[idx]);
    },

    async updateStatus(id, status: IncidentStatus) {
      await latency();
      const session = getDemoSession();
      const s = load();
      const idx = s.incidents.findIndex((i) => i.id === id);
      if (idx < 0) throw notFound();
      const inc = s.incidents[idx];
      if (session.role === "citizen") throw forbidden();
      if (session.role === "responder" && s.assignments[id] !== session.resourceId)
        throw forbidden("This task is not assigned to your unit.");
      if (!canTransition(inc.status, status, session.role))
        throw new ApiError("invalid_transition", `Can't move from ${inc.status} to ${status}.`, 409);
      s.incidents[idx] = touch(inc, { status });
      logEvent(s, id, `status:${session.role}`, status);
      if (status === "resolved" || status === "cancelled") {
        const r = s.resources.find((x) => x.id === s.assignments[id]);
        if (r) r.available = true;
      }
      save(s);
      return view(s, s.incidents[idx]);
    },

    subscribe(onChange) {
      getChannel();
      listeners.add(onChange);
      const onStorage = (e: StorageEvent) => e.key === KEY && onChange();
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(onChange);
        window.removeEventListener("storage", onStorage);
      };
    },
  };
}
