"use client";
import { useText } from "@/components/ui/language";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { KeyRound, LogIn, ServerCrash, ShieldX } from "lucide-react";
import { Fragment, useEffect } from "react";
import { DATA_SOURCE, type Role } from "@/client";
import { getDemoSession, setDemoSession } from "@/client/mock/demoSession";
import { retrySession, signOut } from "@/client/session";
import { useSession } from "@/hooks/useSession";
import { Button, LoadingRows } from "@/components/ui/primitives";
import { AppHeader } from "@/components/ui/AppHeader";

const ROLE_LABEL: Record<Role, string> = { citizen: "citizens", coordinator: "coordinators", responder: "responders" };
const HOME: Record<Role, string> = { citizen: "/report", coordinator: "/command", responder: "/responder" };
export const homeFor = (r: Role) => HOME[r];

function Notice({ icon: Icon, title, children }: { icon: typeof LogIn; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-lg border border-line bg-navy-900 p-6 text-center">
      <Icon aria-hidden className="mx-auto size-6 text-ice-300" />
      <h1 className="mt-3 text-lg font-semibold">{title}</h1>
      <div className="mt-2 space-y-3 text-sm text-ink-muted">{children}</div>
    </div>
  );
}

/**
 * Renders children only for a signed-in user with the right role. Children are
 * keyed by user ID, so a sign-out or user switch discards all role-scoped
 * state held in memory by the previous session.
 */
export function RoleGate({
  role,
  children,
  fallback,
  withHeader = true,
}: {
  role: Role;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  withHeader?: boolean;
}) {
  const tr = useText();
  const s = useSession();
  const path = usePathname();
  useEffect(() => {
    if (DATA_SOURCE === "demo" && getDemoSession().role !== role) setDemoSession({ role });
  }, [role]);
  const gated = gate();
  if (gated === null) return <Fragment key={s.status === "signedIn" ? s.userId : "x"}>{children}</Fragment>;
  return withHeader ? (
    <div className="min-h-dvh bg-navy-950">
      <AppHeader />
      {gated}
    </div>
  ) : (
    gated
  );

  function gate(): React.ReactNode | null {
  if (s.status === "loading") return <>{fallback ?? <LoadingRows rows={4} />}</>;
  if (s.status === "misconfigured")
    return (
      <Notice icon={ServerCrash} title={tr("API mode is not configured")}>
        <p>{tr("Set these public variables in .env.local and rebuild:")}</p>
        <p className="font-mono text-xs text-review">{s.missing.join(", ")}</p>
      </Notice>
    );
  if (s.status === "error")
    return (
      <Notice icon={ServerCrash} title={tr("Couldn't load your account")}>
        <p>{s.message}</p>
        <div className="flex justify-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void retrySession()}>
            {tr("Try again")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => void signOut()}>
            {tr("Sign out")}
          </Button>
        </div>
      </Notice>
    );
  if (s.status === "signedOut")
    return (
      <Notice icon={KeyRound} title={tr("Sign in to continue")}>
        <p>{tr("This view is for")} {tr(ROLE_LABEL[role])}.</p>
        <Link href="/demo" className="block py-2 text-ice-300 underline">{tr("Try interactive demo without a password")}</Link>
        <Link
          href={`/signin?next=${encodeURIComponent(path)}`}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-ice-300 px-4 text-sm font-semibold text-navy-950 hover:bg-ice-200"
        >
          <LogIn aria-hidden className="size-4" /> {tr("Sign in")}
        </Link>
      </Notice>
    );
  if (s.role !== role)
    return DATA_SOURCE === "demo" ? (
      <>{fallback ?? <LoadingRows rows={4} />}</>
    ) : (
      <Notice icon={ShieldX} title={tr("This view is for")+" "+tr(ROLE_LABEL[role])}>
        <p>
          {tr("You are signed in as a")} <strong className="text-ink">{tr(s.role)}</strong>{tr(". The server decides roles; ask an administrator if this is wrong.")}
        </p>
        <div className="flex justify-center gap-2">
          <Link href={HOME[s.role]} className="inline-flex h-8 items-center rounded-md px-3 text-xs font-semibold text-ice-300 ring-1 ring-line-strong">
            {tr("Go to my view")}
          </Link>
          <Button size="sm" variant="ghost" onClick={() => void signOut()}>
            {tr("Sign out")}
          </Button>
        </div>
      </Notice>
    );
  return null;
  }
}
