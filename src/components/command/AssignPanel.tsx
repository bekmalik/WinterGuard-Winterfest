"use client";
import { useText } from "@/components/ui/language";
import { CheckCircle2, Eye, HandHeart, Sparkles, Truck, UserCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { getClient, type IncidentView, type Optimization, type Resource } from "@/client";
import { eligibility, VOLUNTEER_RULE } from "@/client/eligibility";
import { canAssign } from "@/client/statusFlow";
import { useAction } from "@/hooks/useAction";
import { Badge, Button, ErrorState, LoadingRows, cx } from "@/components/ui/primitives";

export function AssignPanel({
  incident,
  resources,
  loading,
  optimization,
  onDone,
}: {
  incident: IncidentView;
  resources: Resource[] | undefined;
  loading: boolean;
  optimization: Optimization | null | undefined;
  onDone: () => void;
}) {
  const tr = useText();
  const [choice, setChoice] = useState<string | null>(null);
  // onDone runs after success and failure: a 409 means someone else acted, so refetch.
  const assign = useAction((rid: string) => getClient().assign(incident.id, rid), onDone);
  const review = useAction(() => getClient().updateStatus(incident.id, "under_review"), onDone);

  const recommended = optimization?.recommended.pairs.find((p) => p.incidentId === incident.id);
  const nearest = optimization?.nearest.pairs.find((p) => p.incidentId === incident.id);

  const ranked = useMemo(
    () =>
      (resources ?? [])
        .map((r) => ({ r, e: eligibility(r, incident) }))
        .sort(
          (a, b) =>
            Number(b.r.id === recommended?.resourceId) - Number(a.r.id === recommended?.resourceId) ||
            Number(b.e.ok) - Number(a.e.ok) ||
            a.r.name.localeCompare(b.r.name),
        ),
    [resources, incident, recommended?.resourceId],
  );
  const hasVolunteers = ranked.some(({ r }) => r.type === "volunteer");

  const assigned = resources?.find((r) => r.id === incident.assignedResourceId);
  if (incident.status === "submitted") {
    return (
      <div className="space-y-2 rounded-md bg-navy-850 p-3">
        <p className="text-sm text-ink-muted">{tr("Review the priority and report first. Assigning is a separate decision once the incident is under review.")}</p>
        <Button size="sm" variant="secondary" icon={Eye} loading={review.pending} onClick={() => void review.run()}>
          {tr("Start review")}
        </Button>
        {review.error && <ErrorState message={review.error} />}
      </div>
    );
  }
  if (!canAssign(incident.status)) {
    return (
      <div className="flex items-center gap-2 rounded-md bg-navy-850 p-3 text-sm">
        <UserCheck aria-hidden className="size-4 text-ok" />
        {incident.assignedResourceId ? (
          <span>
            {tr("Assigned to")} <strong className="font-semibold">{assigned?.name ?? "a team"}</strong>
            {assigned?.type === "volunteer" && <span className="text-ink-muted"> {tr("(volunteer)")}</span>}
          </span>
        ) : (
          <span className="text-ink-muted">{tr("No assignment.")}</span>
        )}
      </div>
    );
  }

  if (loading && !resources) return <LoadingRows rows={3} />;

  return (
    <div className="space-y-2">
      <ul className="space-y-1" role="radiogroup" aria-label={tr("Choose a resource")}>
        {ranked.map(({ r, e }) => {
          const isRec = r.id === recommended?.resourceId;
          return (
            <li key={r.id}>
              <button
                role="radio"
                aria-checked={choice === r.id}
                disabled={!e.ok}
                onClick={() => setChoice(r.id)}
                className={cx(
                  "flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm",
                  choice === r.id ? "border-ice-300 bg-ice-500/10" : "border-line bg-navy-850 hover:border-line-strong",
                  !e.ok && "cursor-not-allowed opacity-50",
                )}
              >
                {r.type === "volunteer" ? (
                  <HandHeart aria-hidden className="size-4 shrink-0 text-ink-muted" />
                ) : (
                  <Truck aria-hidden className="size-4 shrink-0 text-ink-muted" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-medium text-ink">
                    {r.name}
                    {isRec && (
                      <Badge tone="ice" icon={Sparkles}>
                        {tr("Suggested")}
                      </Badge>
                    )}
                  </span>
                  <span className="block truncate text-[11px] text-ink-faint">
                    {r.type} · {r.capabilities.join(" · ")}
                  </span>
                </span>
                <span className={cx("text-right text-[10px] font-semibold uppercase", e.ok ? "text-ok" : "text-ink-faint")}>{e.reason}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {recommended && (
        <p className="text-[11px] text-ink-muted">
          {tr("Suggestion from the server matcher")}{recommended.distanceKm !== null ? `, ${recommended.distanceKm} km away` : ", distance unknown"}.
          {nearest && nearest.resourceId !== recommended.resourceId && " Nearest-first would pick a different team."}
        </p>
      )}
      {hasVolunteers && <p className="text-[11px] text-ink-faint">{VOLUNTEER_RULE}</p>}
      {assign.error && <ErrorState message={assign.error} />}
      <Button
        className="w-full"
        icon={CheckCircle2}
        disabled={!choice}
        loading={assign.pending}
        onClick={async () => {
          if (choice && (await assign.run(choice))) setChoice(null);
        }}
      >
        {tr("Confirm assignment")}
      </Button>
      <p className="text-[11px] text-ink-faint">{tr("Eligibility shown here is a hint. The server checks eligibility and availability when you confirm.")}</p>
    </div>
  );
}
