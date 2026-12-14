import type { Metadata } from "next";
import { Suspense } from "react";
import { CitizenShell } from "@/components/citizen/CitizenShell";
import { TrackReport } from "@/components/citizen/TrackReport";
import { LoadingRows } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Report status" };

export default function TrackPage() {
  return (
    <CitizenShell>
      <Suspense fallback={<LoadingRows rows={3} />}>
        <TrackReport />
      </Suspense>
    </CitizenShell>
  );
}
