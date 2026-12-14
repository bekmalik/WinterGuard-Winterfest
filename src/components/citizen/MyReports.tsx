"use client";
import { useText } from "@/components/ui/language";
import Link from "next/link";
import { ChevronRight, CircleSlash, Trash2 } from "lucide-react";
import { getClient, type IncidentView } from "@/client";
import { useMyReportIds, useOutbox } from "@/hooks/useOutbox";
import { useRemote } from "@/hooks/useRemote";
import { useNow } from "@/hooks/useNow";
import { CATEGORY, timeAgo } from "@/components/ui/meta";
import { Button, StatusPill } from "@/components/ui/primitives";

export function MyReports() {
  const tr = useText();
  const outbox = useOutbox();
  const now = useNow();
  const ids = useMyReportIds();
  const idKey = ids.join(",");
  const { data: reports } = useRemote<IncidentView[]>(`mine:${idKey}`, async () => {
    if (!ids.length) return [];
    const reports=await getClient().listIncidents();
    return reports.filter(r=>ids.includes(r.id));
  });

  if (!outbox.items.length && !reports?.length) return null;

  return (
    <section aria-labelledby="mine" className="space-y-2">
      <h2 id="mine" className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">
        {tr("Your reports on this device")}
      </h2>
      {outbox.items.map((o) => (
        <div key={o.input.clientRequestId} className="flex items-center gap-3 rounded-lg border border-review/50 bg-review-bg/70 p-3">
          <CircleSlash aria-hidden className="size-4 shrink-0 text-review" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-review">{tr("Not sent")}</p>
            <p className="text-xs text-review">{outbox.flushing?tr("Sending…"):o.lastError}</p>
            <p className="truncate text-xs text-ink-muted">{o.input.description}</p>
          </div>
          <Button size="sm" variant="secondary" loading={outbox.flushing} onClick={() => void outbox.flush()}>
            {tr("Retry")}
          </Button>
          <button disabled={outbox.flushing} aria-label={tr("Discard unsent report")} onClick={() => outbox.discard(o.input.clientRequestId)} className="p-1 text-ink-faint hover:text-ink">
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      {reports?.map((r) => {
        const M = CATEGORY[r.category];
        return (
          <Link
            key={r.id}
            href={`/report/track?id=${encodeURIComponent(r.id)}`}
            className="flex items-center gap-3 rounded-lg border border-line bg-navy-900 p-3 hover:border-line-strong"
          >
            <M.icon aria-hidden className="size-4 shrink-0 text-ice-300" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">{tr(M.label)}</p>
              <p className="text-xs text-ink-faint">{tr(timeAgo(r.createdAt, now))}</p>
            </div>
            <StatusPill status={r.status} />
            <ChevronRight aria-hidden className="size-4 text-ink-faint" />
          </Link>
        );
      })}
    </section>
  );
}
