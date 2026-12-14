import type { Metadata } from "next";
import { ResponderDashboard } from "@/components/responder/ResponderDashboard";

export const metadata: Metadata = { title: "Responder tasks" };

export default function ResponderPage() {
  return <ResponderDashboard />;
}
