"use client";
import { useText } from "@/components/ui/language";
import Link from "next/link";
import { DATA_SOURCE } from "@/client";
import { signOut } from "@/client/session";
import { useSession } from "@/hooks/useSession";
import { homeFor } from "./RoleGate";

export function SignInLink() {
  const tr = useText();
  const s = useSession();
  if (DATA_SOURCE !== "api") return null;
  if (s.status === "signedIn")
    return (
      <span className="flex items-center gap-3">
        <Link href={homeFor(s.role)} className="font-semibold text-ice-300 hover:underline">
          {tr("My")} {tr(s.role)} {tr("view")}
        </Link>
        <button onClick={() => void signOut()} className="text-ink-muted hover:text-ink">
          {tr("Sign out")}
        </button>
      </span>
    );
  return (
    <Link href="/signin" className="font-semibold text-ice-300 hover:underline">
      {tr("Sign in")}
    </Link>
  );
}
