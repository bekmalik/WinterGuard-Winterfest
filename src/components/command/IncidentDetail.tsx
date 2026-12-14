"use client";
import { useText } from "@/components/ui/language";
import { Ban, Eye, MapPin, MapPinOff, RefreshCw, Wind, X } from "lucide-react";
import { DATA_SOURCE, getClient, isConfirmed, type IncidentStatus, type IncidentView, type IntelligenceResult, type Resource } from "@/client";
import { useIncident } from "@/hooks/useIncidents";
import { useEffect, useMemo } from "react";
import { SuggestionRow } from "./LinksPanel";
import { nextStatuses } from "@/client/statusFlow";
import { useAction } from "@/hooks/useAction";
import { CATEGORY, STATUS, shortId, timeAgo } from "@/components/ui/meta";
import { Badge, Button, ErrorState, StatusPill } from "@/components/ui/primitives";
import { AssignPanel } from "./AssignPanel";
import { UrgentAdvice } from "@/components/ui/UrgentAdvice";
import { FactsList, EventTimeline } from "./IncidentFacts";
import { RiskExplain } from "./RiskExplain";

function Section({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4">
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

const STATUS_ICON: Partial<Record<IncidentStatus, typeof Eye>> = { under_review: Eye, cancelled: Ban };

export function IncidentDetail({
  incident,
  resources,
  resourcesLoading,
  intel,
  incidents,
  now,
  onClose,
  onSelect,
  onChanged,
}: {
  incident: IncidentView;
  resources: Resource[] | undefined;
  resourcesLoading: boolean;
  intel: IntelligenceResult | null | undefined;
  incidents: IncidentView[];
  now: number | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onChanged: () => void;
}) {
  const tr = useText();
  const detail=useIncident(incident.id);
  const events=detail.data?.events ?? incident.events;
  const M = CATEGORY[incident.category];
  const assess = useAction(() => getClient().assess(incident.id), onChanged);
  const status = useAction((s: IncidentStatus) => getClient().updateStatus(incident.id, s), onChanged);
  const byId = useMemo(() => new Map(incidents.map((i) => [i.id, i])), [incidents]);
  const related = intel ? [...intel.fusion, ...intel.cascades].filter((x) => x.sourceId === incident.id || x.targetId === incident.id) : [];

  // API_SPEC: refresh the assessment on load when it is old or weather is not live.
  const assessedAt = incident.assessment?.assessedAt ?? null;
  const wxSource = incident.weather?.source;
  const open = incident.status !== "resolved" && incident.status !== "cancelled";
  const runAssess = assess.run;
  useEffect(() => {
    if (!open || now === null) return;
    const canRefreshWeather = incident.latitude !== null && incident.longitude !== null;
    const stale = !assessedAt || now - Date.parse(assessedAt) > 10 * 60_000 ||
      (canRefreshWeather && (wxSource === "stale" || wxSource === "unavailable"));
    if (stale) void runAssess();
    // once per opened incident
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incident.id, Math.floor((now ?? 0) / 600000)]);
  // "Start review" lives in the assignment section.
  const actions = nextStatuses(incident.status, "coordinator").filter((s) => s !== "under_review");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-start gap-3 border-b border-line px-4 py-3">
        <M.icon aria-hidden className="mt-0.5 size-5 shrink-0 text-ice-300" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-tight text-ink">{tr(M.short)}</h2>
          <p className="mt-0.5 font-mono text-[11px] text-ink-faint">
            #{shortId(incident.id)} {tr("· reported")} {tr(timeAgo(incident.createdAt, now))}
          </p>
        </div>
        <StatusPill status={incident.status} />
        <button onClick={onClose} aria-label={tr("Close details")} className="rounded p-1 text-ink-faint hover:bg-navy-800 hover:text-ink">
          <X className="size-4" />
        </button>
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
        {incident.urgentAdvice && (
          <div className="border-b border-line p-3">
            <UrgentAdvice text={incident.urgentAdvice} />
          </div>
        )}
        {incident.needsReview && (
          <div role="note" className="flex items-center gap-2 border-b border-review/30 bg-review-bg/70 px-4 py-2 text-xs text-review">
            <Eye aria-hidden className="size-3.5" /> {tr("Flagged for human review before acting.")}
          </div>
        )}

        <Section
          title={tr("Priority")}
          actions={
            <Button size="sm" variant="ghost" icon={RefreshCw} loading={assess.pending} onClick={() => void assess.run()}>
              {tr("Re-assess")}
            </Button>
          }
        >
          <RiskExplain incident={incident} now={now} />
          {assess.error && <ErrorState message={assess.error} />}
        </Section>

        <Section title={tr("Report")}>
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{incident.description}</p>
          <FactsList facts={incident.facts} />
          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-navy-850 p-2">
              <dt className="flex items-center gap-1 text-ink-faint">
                {incident.latitude !== null ? <MapPin aria-hidden className="size-3" /> : <MapPinOff aria-hidden className="size-3" />} {tr("Location")}
              </dt>
              <dd className="mt-0.5 font-mono text-ink">
                {incident.latitude !== null ? `${incident.latitude.toFixed(4)}, ${incident.longitude?.toFixed(4)}` : tr("Not shared")}
              </dd>
            </div>
            <div className="rounded bg-navy-850 p-2">
              <dt className="flex items-center gap-1 text-ink-faint">
                <Wind aria-hidden className="size-3" /> {tr("Weather")}
              </dt>
              <dd className="mt-0.5 font-mono text-ink">
                {incident.weather?.temperatureC != null ? `${incident.weather.temperatureC}°C · ${incident.weather.windKph ?? "?"} km/h` : tr("Unknown")}
              </dd>
            </div>
          </dl>
        </Section>

        {related.length > 0 && intel && (
          <Section title={tr("Linked incidents")}>
            <ul className="space-y-2">
              {related.map((x) => (
                <SuggestionRow
                  key={`${x.kind}:${x.sourceId}:${x.targetId}`}
                  s={x}
                  byId={byId}
                  focusId={incident.id}
                  confirmed={isConfirmed(x, intel.confirmedLinks)}
                  onSelect={onSelect}
                  onChanged={onChanged}
                />
              ))}
            </ul>
          </Section>
        )}

        <Section title={tr("Assignment")}>
          <fieldset disabled={assess.pending || status.pending} className="min-w-0">
            <AssignPanel incident={incident} resources={resources} loading={resourcesLoading} optimization={intel?.optimization} onDone={onChanged} />
          </fieldset>
        </Section>

        {actions.length > 0 && (
          <Section title={tr("Status")}>
            <div className="flex flex-wrap gap-2">
              {actions.map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={s === "cancelled" ? "ghost" : "secondary"}
                  icon={STATUS_ICON[s]}
                  loading={status.pending}
                  disabled={assess.pending}
                  onClick={() => void status.run(s)}
                >
                  {s === "resolved" ? tr("Confirm resolved") : s === "cancelled" ? tr("Close as invalid") : `Mark ${STATUS[s].label.toLowerCase()}`}
                </Button>
              ))}
            </div>
            {status.error && <ErrorState message={status.error} />}
          </Section>
        )}

        {events && events.length > 0 && (
          <Section title={tr("Timeline")}>
            <EventTimeline events={events} now={now} />
          </Section>
        )}

        {!!detail.data?.history?.length && <Section title={tr("Assessment history")}>{detail.data.history.map(a=><details key={a.assessedAt} className="mb-2 text-xs"><summary className="cursor-pointer">{new Date(a.assessedAt).toLocaleString()} · {a.priority} · {a.score}</summary><p>{a.provenance.ruleset} · {a.reasons.join(" · ")}</p></details>)}</Section>}
        {DATA_SOURCE === "demo" && (
          <div className="px-4 py-3">
            <Badge tone="neutral">{tr("Synthetic demo record")}</Badge>
          </div>
        )}
      </div>
    </div>
  );
}
