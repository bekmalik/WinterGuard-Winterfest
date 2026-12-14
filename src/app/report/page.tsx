import { Text } from "@/components/ui/language";
import type { Metadata } from "next";
import { CitizenShell } from "@/components/citizen/CitizenShell";
import { MyReports } from "@/components/citizen/MyReports";
import { ReportForm } from "@/components/citizen/ReportForm";

export const metadata: Metadata = { title: "Report a winter emergency" };

export default function ReportPage() {
  return (
    <CitizenShell>
      <h1 className="text-2xl font-semibold tracking-tight"><Text>Report a winter problem</Text></h1>
      <p className="mb-5 mt-1 text-sm text-ink-muted"><Text>Three quick steps. Coordinators see your report and its location.</Text></p>
      <ReportForm />
      <div className="mt-8">
        <MyReports />
      </div>
    </CitizenShell>
  );
}
