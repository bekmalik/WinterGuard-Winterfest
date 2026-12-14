"use client";
import { useText } from "@/components/ui/language";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import { useEffect, useState } from "react";
import { DATA_SOURCE } from "@/client";
import { signIn } from "@/client/session";
import { useSession } from "@/hooks/useSession";
import { Button, ErrorState } from "@/components/ui/primitives";
import { homeFor } from "./RoleGate";

const DEMO_ACCOUNTS = ["citizen", "coordinator", "responder", "volunteer"].map((n) => `${n}@winterguard.example`);

export function SignInForm() {
  const tr = useText();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const session = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session.status === "signedIn") {
      const target = next?.split("?")[0];
      const safeNext = target && ["/report", "/report/track", "/command", "/responder", "/simulator"].includes(target) ? next : null;
      router.replace(safeNext ?? homeFor(session.role));
    }
  }, [session, next, router]);

  if (DATA_SOURCE === "demo")
    return <p className="text-sm text-ink-muted">{tr("Demo mode has no accounts. Open any view directly from the home page.")}</p>;
  if (session.status === "misconfigured")
    return <ErrorState message={`API mode is missing: ${session.missing.join(", ")}`} />;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const err = await signIn(email.trim(), password);
      if (err) setError(err === "Invalid login credentials" ? tr("Email or password is incorrect.") : err);
    } catch {
      setError("Could not reach the sign-in service. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Link href="/demo" className="block rounded-md bg-ice-300 py-3 text-center font-semibold text-navy-950">{tr("Try interactive demo · No password")}</Link>
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          {tr("Email")}
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 w-full rounded-md border border-line-strong bg-navy-900 px-3 text-base focus:border-ice-300 focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">
          {tr("Password")}
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-11 w-full rounded-md border border-line-strong bg-navy-900 px-3 text-base focus:border-ice-300 focus:outline-none"
        />
      </div>
      {error && <ErrorState message={error} />}
      <Button type="submit" size="lg" className="w-full" icon={LogIn} loading={pending || session.status === "loading"}>
        {tr("Sign in")}
      </Button>
      <div className="rounded-md bg-navy-850 p-3 text-xs text-ink-muted">
        <p className="mb-1 font-semibold text-ink">{tr("Synthetic demo accounts (seeded)")}</p>
        <ul className="space-y-0.5">
          {DEMO_ACCOUNTS.map((a) => (
            <li key={a}>
              <button type="button" className="font-mono text-ice-300 hover:underline" onClick={() => setEmail(a)}>
                {a}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-1">{tr("Reserved for the signed-in team exercise. Visitors can use the interactive demo above.")}</p>
      </div>
    </form>
  );
}
