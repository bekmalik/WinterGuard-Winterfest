"use client";
import { useText, LanguageMenu } from "@/components/ui/language";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, UserRound, Wifi, WifiOff } from "lucide-react";
import { DATA_SOURCE, type Role } from "@/client";
import { signOut } from "@/client/session";
import { useOnline } from "@/hooks/useOnline";
import { useSession } from "@/hooks/useSession";
import { DataSourceBadge } from "./DataSourceBadge";
import { Logo } from "./Logo";
import { cx } from "./primitives";

const NAV: { href: string; label: string; roles: Role[] }[] = [
  { href: "/report", label: "Citizen", roles: ["citizen"] },
  { href: "/command", label: "Command", roles: ["coordinator"] },
  { href: "/responder", label: "Responder", roles: ["responder"] },
  { href: "/simulator", label: "Simulator", roles: ["coordinator"] },
];

function Account() {
  const tr = useText();
  const s = useSession();
  if (DATA_SOURCE === "demo") return null;
  if (s.status === "signedIn")
    return (
      <span className="flex items-center gap-2 text-xs">
        <span className="hidden items-center gap-1 text-ink-muted sm:flex" title={s.email ?? s.userId}>
          <UserRound aria-hidden className="size-3.5" />
          <span className="max-w-40 truncate">{s.email ?? "Signed in"}</span>
          <span className="rounded bg-navy-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ice-200">{tr(s.role)}</span>
        </span>
        <button onClick={() => void signOut()} className="flex items-center gap-1 rounded px-2 py-1 text-ink-muted hover:bg-navy-800 hover:text-ink">
          <LogOut aria-hidden className="size-3.5" /> <span>{tr("Sign out")}</span>
        </button>
      </span>
    );
  if (s.status === "signedOut")
    return (
      <Link href="/signin" className="flex items-center gap-1 rounded px-2 py-1 text-xs text-ice-300 hover:bg-navy-800">
        <LogIn aria-hidden className="size-3.5" /> {tr("Sign in")}
      </Link>
    );
  return null;
}

export function AppHeader({ right, compact }: { right?: React.ReactNode; compact?: boolean }) {
  const tr = useText();
  const path = usePathname();
  const online = useOnline();
  const s = useSession();
  // API mode: show only the views this account can use. Demo: show all.
  const nav = DATA_SOURCE === "api" ? NAV.filter((n) => s.status === "signedIn" && n.roles.includes(s.role)) : NAV;
  return (
    <header className="sticky top-0 z-[1100] flex h-12 shrink-0 items-center gap-2 border-b border-line bg-navy-950/95 px-3 backdrop-blur sm:px-4">
      <Link href="/" className="shrink-0" aria-label={tr("WinterGuard home")}>
        <Logo />
      </Link>
      {!compact && (
        <nav aria-label={tr("Views")} className="hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={path.startsWith(n.href) ? "page" : undefined}
              className={cx(
                "rounded px-2.5 py-1 text-xs font-medium transition-colors",
                path.startsWith(n.href) ? "bg-navy-800 text-ink" : "text-ink-muted hover:text-ink",
              )}
            >
              {tr(n.label)}
            </Link>
          ))}
        </nav>
      )}
      {!compact && nav.length>1 && <details className="relative md:hidden"><summary className="cursor-pointer text-xs">{tr("Views")}</summary><nav className="absolute right-0 top-7 grid rounded border border-line bg-navy-900 p-2 shadow-lg" aria-label={tr("Mobile views")}>{nav.map(n=><Link key={n.href} href={n.href} className="p-2 text-sm">{tr(n.label)}</Link>)}</nav></details>}
      <div className="ml-auto flex items-center gap-2">
        {right} <LanguageMenu/>
        <span className="hidden sm:inline"><DataSourceBadge /></span>
        <span className={cx("flex items-center gap-1 text-[11px] font-medium", online ? "text-ink-faint" : "text-review")} role="status">
          {online ? <Wifi aria-hidden className="size-3.5" /> : <WifiOff aria-hidden className="size-3.5" />}
          <span className={online ? "sr-only lg:not-sr-only" : "sr-only sm:not-sr-only"}>{online ? tr("Online") : tr("Offline")}</span>
        </span>
        <Account />
      </div>
    </header>
  );
}
