import { Text } from "@/components/ui/language";
import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/SignInForm";
import { AppHeader } from "@/components/ui/AppHeader";

export const metadata: Metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <div className="min-h-dvh bg-navy-950">
      <AppHeader compact />
      <main className="mx-auto max-w-sm px-4 py-12">
        <h1 className="text-2xl font-semibold tracking-tight"><Text>Sign in</Text></h1>
        <p className="mb-6 mt-1 text-sm text-ink-muted"><Text>Your role and unit come from your account.</Text></p>
        <Suspense>
          <SignInForm />
        </Suspense>
      </main>
    </div>
  );
}
