"use client";
import { useText } from "@/components/ui/language";
import { AlertTriangle, Loader2, type LucideIcon } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { SEVERITY, STATUS, severity, type Severity, type Tone } from "./meta";
import type { IncidentStatus } from "@/client";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

const TONE: Record<Tone, string> = {
  critical: "bg-critical-bg text-critical ring-critical/40",
  high: "bg-[#3a1f0e] text-high ring-high/40",
  review: "bg-review-bg text-review ring-review/40",
  ok: "bg-ok-bg text-ok ring-ok/40",
  ice: "bg-ice-500/10 text-ice-200 ring-ice-300/30",
  neutral: "bg-navy-800 text-ink-muted ring-line-strong",
};

export function Badge({ tone = "neutral", icon: Icon, children, className }: { tone?: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ring-1 ring-inset", TONE[tone], className)}>
      {Icon && <Icon aria-hidden className="size-3" />}
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: IncidentStatus }) {
  const tr = useText();
  const s = STATUS[status];
  return <Badge tone={s.tone}>{tr(s.label)}</Badge>;
}

/** Numeric score + band. Colour is never the only signal: label is always shown. */
export function RiskScore({ score, size = "md", sev: given }: { score: number | null; size?: "sm" | "md" | "lg"; sev?: Severity }) {
  const tr = useText();
  const sev = given ?? severity(score);
  const meta = SEVERITY[sev];
  const box = size === "lg" ? "w-16 h-16 text-2xl" : size === "sm" ? "w-9 h-9 text-sm" : "w-11 h-11 text-base";
  return (
    <div className="flex items-center gap-2" aria-label={`Priority ${score ?? "unscored"}, ${meta.label}`}>
      <div
        className={cx("tabular grid shrink-0 place-items-center rounded-md font-mono font-semibold ring-1 ring-inset", box)}
        style={{ color: meta.color, backgroundColor: `${meta.color}14`, boxShadow: `inset 0 0 0 1px ${meta.color}55` }}
      >
        {score ?? "–"}
      </div>
      {size !== "sm" && <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: meta.color }}>{tr(meta.label)}</span>}
    </div>
  );
}

type BtnVariant = "primary" | "secondary" | "ghost" | "danger" | "ok";
const BTN: Record<BtnVariant, string> = {
  primary: "bg-ice-300 text-navy-950 hover:bg-ice-200 disabled:bg-ice-300/40",
  secondary: "bg-navy-800 text-ink ring-1 ring-inset ring-line-strong hover:bg-navy-700",
  ghost: "text-ink-muted hover:text-ink hover:bg-navy-800",
  danger: "bg-critical text-white hover:bg-critical/90",
  ok: "bg-ok text-navy-950 hover:bg-ok/90",
};

export function Button({
  variant = "primary",
  size = "md",
  loading,
  icon: Icon,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md" | "lg"; loading?: boolean; icon?: LucideIcon }) {
  const sz = size === "lg" ? "h-14 px-6 text-base" : size === "sm" ? "h-8 px-3 text-xs" : "h-10 px-4 text-sm";
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        sz,
        BTN[variant],
        className,
      )}
    >
      {loading ? <Loader2 aria-hidden className="size-4 animate-spin" /> : Icon && <Icon aria-hidden className="size-4" />}
      {children}
    </button>
  );
}

export function Panel({ title, actions, children, className, bodyClassName }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cx("flex min-h-0 flex-col border border-line bg-navy-900", className)}>
      {title && (
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-line px-3">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{title}</h2>
          {actions}
        </header>
      )}
      <div className={cx("min-h-0 flex-1", bodyClassName)}>{children}</div>
    </section>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  const tr = useText();
  return (
    <div role="status" aria-label={tr("Loading")} className="space-y-2 p-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded bg-navy-800/70" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const tr = useText();
  return (
    <div role="alert" className="m-3 flex items-start gap-3 rounded-md border border-critical/40 bg-critical-bg/60 p-3 text-sm">
      <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-critical" />
      <div className="flex-1">
        <p className="text-ink">{tr(message)}</p>
        {onRetry && (
          <button onClick={onRetry} className="mt-1 text-xs font-semibold text-ice-300 underline-offset-2 hover:underline">
            {tr("Try again")}
          </button>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <Icon aria-hidden className="size-6 text-ink-faint" />
      <p className="text-sm font-medium text-ink">{title}</p>
      {body && <p className="max-w-xs text-xs text-ink-muted">{body}</p>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line-strong bg-navy-800 px-1 font-mono text-[10px] text-ink-muted">{children}</kbd>;
}
