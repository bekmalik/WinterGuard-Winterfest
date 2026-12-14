import type { Metadata } from "next";
import { CrisisSimulator } from "@/components/simulator/CrisisSimulator";

export const metadata: Metadata = { title: "Crisis simulator" };

export default function SimulatorPage() {
  return <CrisisSimulator />;
}
