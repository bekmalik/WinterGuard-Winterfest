"use client";
import { RoleGate } from "@/components/auth/RoleGate";
import { AppHeader } from "@/components/ui/AppHeader";

export function CitizenShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-navy-950">
      <AppHeader compact />
      <main className="mx-auto w-full max-w-xl px-4 pb-6 pt-5">
        <RoleGate role="citizen" withHeader={false}>
          {children}
        </RoleGate>
      </main>
    </div>
  );
}
