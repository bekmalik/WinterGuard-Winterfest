"use client";
import { useText } from "@/components/ui/language";
import { DATA_SOURCE } from "@/client";
import { Badge } from "./primitives";
import { FlaskConical, Server } from "lucide-react";

/** Always visible so nobody mistakes the demo adapter for a live backend. */
export function DataSourceBadge() {
  const tr = useText();
  return DATA_SOURCE === "demo" ? (
    <Badge tone="review" icon={FlaskConical} className="whitespace-nowrap">
      {tr("Demo data · in-browser")}
    </Badge>
  ) : (
    <Badge tone="ice" icon={Server}>
      {tr("Live API")}
    </Badge>
  );
}
