"use client";
import { useText } from "@/components/ui/language";
import { CheckCircle2, Copy, GitBranch, Link2 } from "lucide-react";
import { getClient, isConfirmed, type IncidentView, type IntelligenceResult, type Suggestion } from "@/client";
import { useAction } from "@/hooks/useAction";
import { CATEGORY, SEVERITY, incidentSeverity, shortId } from "@/components/ui/meta";
import { Badge, Button, EmptyState, ErrorState, cx } from "@/components/ui/primitives";

function Chip({ inc, onSelect }: { inc: IncidentView | undefined; onSelect: (id: string) => void }) {
  const tr = useText();
  if (!inc) return <span className="text-[11px] text-ink-faint">hidden</span>;
  const M = CATEGORY[inc.category];
  return (
    <button
      onClick={() => onSelect(inc.id)}
      className="flex items-center gap-1 rounded bg-navy-800 px-1.5 py-1 text-[11px] text-ink hover:bg-navy-700"
      style={{ boxShadow: `inset 2px 0 0 ${SEVERITY[incidentSeverity(inc)].color}` }}
    >
      <M.icon aria-hidden className="size-3" /> {tr(M.short)} <span className="font-mono text-ink-faint">#{shortId(inc.id)}</span>
    </button>
  );
}

/**
 * One server suggestion with an explicit coordinator confirmation. Confirming
 * records the relationship only; it never assigns or merges anything.
 */
export function SuggestionRow({
  s,
  byId,
  confirmed,
  onSelect,
  onChanged,
  focusId,
}: {
  s: Suggestion;
  byId: Map<string, IncidentView>;
  confirmed: boolean;
  onSelect: (id: string) => void;
  onChanged: () => void;
  focusId?: string;
}) {
  const tr = useText();
  const confirm = useAction(() => getClient().confirmLink({ sourceId: s.sourceId, targetId: s.targetId, kind: s.kind }), onChanged);
  const reject = useAction(() => getClient().rejectLink!({sourceId:s.sourceId,targetId:s.targetId,kind:s.kind}), onChanged);
  const Icon = s.kind === "duplicate" ? Copy : GitBranch;
  return (
    <li className="rounded-md border border-line bg-navy-850 p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <Icon aria-hidden className="size-3.5 text-ice-300" />
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{s.kind === "duplicate" ? tr("Possible duplicate") : tr("Possible cascade")}</span>
        {confirmed && (
          <Badge tone="ok" icon={CheckCircle2} className="ml-auto">
            {tr("Confirmed")}
          </Badge>
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1">
        {s.sourceId !== focusId && <Chip inc={byId.get(s.sourceId)} onSelect={onSelect} />}
        {s.sourceId !== focusId && s.targetId !== focusId && <span className="text-ink-faint">→</span>}
        {s.targetId !== focusId && <Chip inc={byId.get(s.targetId)} onSelect={onSelect} />}
      </div>
      <ul className="mt-1.5 space-y-0.5 text-[11px] text-ink-muted">
        {s.reasons.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
        <li className="font-mono text-ink-faint">
          {s.distanceKm} {tr("km straight-line ·")} {s.hours} {tr("h apart")}
        </li>
      </ul>
      {!confirmed && (
        <Button size="sm" variant="secondary" icon={Link2} className="mt-2" disabled={reject.pending} loading={confirm.pending} onClick={() => void confirm.run()}>
          {tr("Confirm link")}
        </Button>
      )}
      {!confirmed && getClient().rejectLink && <Button size="sm" className="ml-2 mt-2" variant="ghost" loading={reject.pending} disabled={confirm.pending} onClick={()=>void reject.run()}>{tr("Reject link")}</Button>}
      {reject.error && <ErrorState message={reject.error} />}
      {confirm.error && <ErrorState message={confirm.error} />}
    </li>
  );
}

export function LinksPanel({
  intel,
  error,
  incidents,
  onSelect,
  onChanged,
}: {
  intel: IntelligenceResult | null | undefined;
  error: string | null;
  incidents: IncidentView[];
  onSelect: (id: string) => void;
  onChanged: () => void;
}) {
  const tr = useText();
  const byId = new Map(incidents.map((i) => [i.id, i]));
  if (error) return <ErrorState message={error} />;
  if (!intel) return <EmptyState icon={GitBranch} title={tr("Loading suggestions…")} />;
  const all = [...intel.fusion, ...intel.cascades];
  const plan = intel.optimization;
  return (
    <div className="space-y-4 p-3">
      <section aria-labelledby="sugg">
        <h3 id="sugg" className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
          {tr("Duplicates and cascades")}
        </h3>
        {all.length === 0 ? (
          <EmptyState icon={GitBranch} title={tr("No linked incidents")} body="Nearby reports of the same problem, or chains like power → heating → cold exposure, appear here." />
        ) : (
          <ul className="space-y-2">
            {all.map((s) => (
              <SuggestionRow key={`${s.kind}:${s.sourceId}:${s.targetId}`} s={s} byId={byId} confirmed={isConfirmed(s, intel.confirmedLinks)} onSelect={onSelect} onChanged={onChanged} />
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-ink-faint">{tr("Suggestions only. Confirming records your interpretation; both reports are kept.")}</p>
      </section>

      {plan && (
        <section aria-labelledby="plan" className="rounded-md border border-line bg-navy-850 p-3">
          <h3 id="plan" className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            {tr("Team matching (suggestion)")}
          </h3>
          <p className="text-xs text-ink-muted">
            {tr("Optimised plan covers")} <strong className="text-ink">{plan.recommended.covered}</strong> {tr("of")} {plan.consideredIncidents} {tr("reviewed incidents; nearest-first covers")} {plan.nearest.covered}.
            {(plan.omittedIncidents > 0 || plan.omittedResources > 0) && ` ${plan.omittedIncidents} incidents and ${plan.omittedResources} teams were outside the solver limits.`}
          </p>
          <ul className="mt-2 space-y-1">
            {plan.recommended.pairs.map((p) => (
              <li key={p.incidentId} className="flex items-center gap-2 text-[11px]">
                <Chip inc={byId.get(p.incidentId)} onSelect={onSelect} />
                <span className="text-ink-faint">→</span>
                <span className={cx("font-mono", "text-ink")}>{p.distanceKm === null ? tr("distance unknown") : `${p.distanceKm} km straight-line`}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-ink-faint">{tr("Nothing is assigned until you confirm in the incident panel.")}</p>
        </section>
      )}
      {intel.queueTruncated && <p className="text-[11px] text-review">{tr("Only the 128 most recent open incidents were analysed.")}</p>}
    </div>
  );
}
