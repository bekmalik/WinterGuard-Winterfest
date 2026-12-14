"use client";
import { useText } from "@/components/ui/language";
import { CheckCircle2, ClipboardList, ExternalLink, HardHat, MapPinOff, Play, ShieldAlert, ThumbsUp } from "lucide-react";
import { DATA_SOURCE, errorMessage, getClient, type IncidentStatus, type IncidentView } from "@/client";
import { DEFAULT_DEMO_SESSION, DEMO_SESSION_KEY, setDemoSession, type DemoSession } from "@/client/mock/demoSession";
import { useStored } from "@/hooks/useStored";
import { SEED_RESOURCES } from "@/client/mock/fixtures";
import { isActive, nextStatuses } from "@/client/statusFlow";
import { AppHeader } from "@/components/ui/AppHeader";
import { RoleGate } from "@/components/auth/RoleGate";
import { useSession } from "@/hooks/useSession";
import { useAction } from "@/hooks/useAction";
import { useIncidents } from "@/hooks/useIncidents";
import { useNow } from "@/hooks/useNow";
import { CATEGORY, incidentSeverity, shortId, timeAgo } from "@/components/ui/meta";
import { Button, EmptyState, ErrorState, LoadingRows, RiskScore, StatusPill } from "@/components/ui/primitives";

const ACTION: Partial<Record<IncidentStatus, { label: string; icon: typeof Play; variant: "primary" | "ok" }>> = {
  accepted: { label: "Accept task", icon: ThumbsUp, variant: "primary" },
  in_progress: { label: "Start: on scene", icon: Play, variant: "primary" },
  resolved: { label: "Mark resolved", icon: CheckCircle2, variant: "ok" },
};

export function ResponderDashboard() {
  return (
    <RoleGate role="responder">
      <Unit />
    </RoleGate>
  );
}

function Unit() {
  const session = useSession();
  const demo = useStored<Partial<DemoSession>>(DEMO_SESSION_KEY, NO_DEMO);
  // API: the server tells us our unit (GET /api/me). Demo: picker.
  const unit = DATA_SOURCE === "api" ? (session.status === "signedIn" ? session.resourceId : null) : (demo.resourceId ?? DEFAULT_DEMO_SESSION.resourceId);
  return <Inner key={unit ?? "none"} unit={unit} setUnit={(u) => setDemoSession({ resourceId: u })} />;
}

const NO_DEMO = {};

function Inner({ unit, setUnit }: { unit: string | null; setUnit: (u: string) => void }) {
  const tr = useText();
  const { data, error, loading, refresh } = useIncidents();
  const now = useNow();
  const tasks = (data ?? []).slice().sort((a, b) => Number(isActive(b.status)) - Number(isActive(a.status)) || (b.riskScore ?? 0) - (a.riskScore ?? 0));
  const active = tasks.filter((t) => isActive(t.status));
  const done = tasks.filter((t) => !isActive(t.status));

  return (
    <div className="min-h-dvh bg-navy-950">
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <HardHat aria-hidden className="size-5 text-ice-300" /> {tr("My tasks")}
            </h1>
            <p className="text-sm text-ink-muted">{tr("Only tasks assigned to your unit appear here.")}</p>
          </div>
          {DATA_SOURCE === "demo" && (
            <label className="text-xs text-ink-muted">
              <span className="mb-1 block">{tr("Demo: acting as unit")}</span>
              <select
                value={unit ?? ""}
                onChange={(e) => setUnit(e.target.value)}
                className="h-9 rounded-md border border-line-strong bg-navy-900 px-2 text-sm text-ink"
              >
                {SEED_RESOURCES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div role="note" className="mb-5 flex items-start gap-2 rounded-md border border-line bg-navy-900 p-3 text-xs text-ink-muted">
          <ShieldAlert aria-hidden className="mt-px size-4 shrink-0 text-review" />
          {tr("Follow your team's safety protocol. Do not enter unsafe areas. For threats to life, call 112.")}
        </div>

        {DATA_SOURCE === "api" && !unit ? (
          <EmptyState icon={HardHat} title={tr("No unit linked to your account")} body="Ask a coordinator or administrator to link your account to a resource. Tasks appear once you have one." />
        ) : loading && !data ? (
          <LoadingRows rows={3} />
        ) : error && !data ? (
          <ErrorState message={errorMessage(error)} onRetry={() => void refresh()} />
        ) : active.length === 0 ? (
          <EmptyState icon={ClipboardList} title={tr("No active tasks")} body="When a coordinator assigns a task to your unit, it appears here." />
        ) : (
          <ul className="space-y-3">
            {active.map((t) => (
              <TaskCard key={t.id} task={t} now={now} onChanged={() => void refresh()} />
            ))}
          </ul>
        )}

        {done.length > 0 && (
          <details className="mt-6">
            <summary className="cursor-pointer text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{tr("Completed (")}{done.length})</summary>
            <ul className="mt-2 space-y-2">
              {done.map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-md border border-line bg-navy-900 px-3 py-2 text-sm opacity-70">
                  <span className="flex-1">{tr(CATEGORY[t.category].short)}</span>
                  <span className="font-mono text-xs text-ink-faint">#{shortId(t.id)}</span>
                  <StatusPill status={t.status} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </main>
    </div>
  );
}

function TaskCard({ task, now, onChanged }: { task: IncidentView; now: number | null; onChanged: () => void }) {
  const tr = useText();
  const M = CATEGORY[task.category];
  const act = useAction((s: IncidentStatus) => getClient().updateStatus(task.id, s));
  const next = nextStatuses(task.status, "responder");
  return (
    <li className="overflow-hidden rounded-lg border border-line bg-navy-900">
      <div className="flex items-start gap-3 p-4">
        <RiskScore score={task.riskScore} sev={incidentSeverity(task)} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <M.icon aria-hidden className="size-4 text-ice-300" />
            <h2 className="font-semibold">{tr(M.short)}</h2>
            <span className="font-mono text-[11px] text-ink-faint">#{shortId(task.id)}</span>
            <span className="ml-auto">
              <StatusPill status={task.status} />
            </span>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink">{task.description}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span>{tr("Reported")} {tr(timeAgo(task.createdAt, now))}</span>
            {task.latitude !== null && task.longitude !== null ? (
              <a
                className="inline-flex items-center gap-1 font-medium text-ice-300 hover:underline"
                href={`https://www.openstreetmap.org/?mlat=${task.latitude}&mlon=${task.longitude}#map=17/${task.latitude}/${task.longitude}`}
                target="_blank"
                rel="noreferrer"
              >
                {tr("Open location")} <ExternalLink aria-hidden className="size-3" />
              </a>
            ) : (
              <span className="inline-flex items-center gap-1 text-review">
                <MapPinOff aria-hidden className="size-3" /> {tr("No location: contact coordinator")}
              </span>
            )}
            {task.weather?.temperatureC != null && <span>{task.weather.temperatureC}{tr("°C on site")}</span>}
          </div>
          {task.riskReasons.length > 0 && <p className="mt-2 text-[11px] text-ink-faint">{tr("Priority reasons:")} {task.riskReasons.slice(0, 3).map(tr).join(" · ")}</p>}
        </div>
      </div>
      {next.length > 0 && (
        <div className="border-t border-line bg-navy-850 p-3">
          {next.map((s) => {
            const a = ACTION[s];
            return (
              <Button
                key={s}
                size="lg"
                className="w-full"
                variant={a?.variant ?? "primary"}
                icon={a?.icon}
                loading={act.pending}
                onClick={async () => (await act.run(s)) && onChanged()}
              >
                {tr(a?.label ?? s)}
              </Button>
            );
          })}
          {act.error && <ErrorState message={act.error} />}
        </div>
      )}
    </li>
  );
}
