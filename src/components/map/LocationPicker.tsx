"use client";
import { useText } from "@/components/ui/language";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";
import { useEffect, useRef, useState } from "react";
import { DEMO_CENTER } from "@/client/mock/fixtures";
import { loadLeaflet, TILE_ATTRIBUTION, TILE_URL } from "./leaflet";

/** Tap/drag to set a point. The citizen must still press "Confirm location". */
export function LocationPicker({ value, onChange }: { value: [number, number] | null; onChange: (v: [number, number]) => void }) {
  const tr = useText();
  const el = useRef<HTMLDivElement>(null);
  const [tileError, setTileError] = useState(false);
  const map = useRef<Leaflet.Map | null>(null);
  const marker = useRef<Leaflet.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);
  const lfRef = useRef<typeof Leaflet | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadLeaflet().then((Lf) => {
      if (cancelled || !el.current || map.current) return;
      lfRef.current = Lf;
      // Confirmation immediately unmounts this map. A pending Leaflet zoom
      // callback would otherwise read a map pane that has already been removed.
      const m = Lf.map(el.current, { zoomControl: true, zoomAnimation: false }).setView(value ?? DEMO_CENTER, value ? 15 : 12);
      Lf.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: 19 })
        .on("tileerror", () => { if (!cancelled) setTileError(true); })
        .on("tileload", () => { if (!cancelled) setTileError(false); })
        .addTo(m);
      m.on("click", (e: Leaflet.LeafletMouseEvent) => onChangeRef.current([e.latlng.lat, e.latlng.lng]));
      map.current = m;
      if (value) place(value);
    });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function place(v: [number, number]) {
    const Lf = lfRef.current;
    const m = map.current;
    if (!Lf || !m) return;
    if (!marker.current) {
      const icon = Lf.divIcon({
        className: "",
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:#7ccbff;border:3px solid #eef8ff;box-shadow:0 0 0 6px #7ccbff44"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      marker.current = Lf.marker(v, { icon, draggable: true }).addTo(m);
      marker.current.on("dragend", () => {
        const p = marker.current!.getLatLng();
        onChangeRef.current([p.lat, p.lng]);
      });
    } else marker.current.setLatLng(v);
    m.setView(v, Math.max(m.getZoom(), 15), { animate: false });
  }

  useEffect(() => {
    if (value) place(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.[0], value?.[1]]);

  return (
    <div>
      <div ref={el} className="h-56 w-full overflow-hidden rounded-lg ring-1 ring-line-strong" aria-label={tr("Map. Tap to set the location.")} />
      {tileError && <p role="status" className="mt-2 text-xs text-review">{tr("Map tiles are unavailable. Use your device location or describe a nearby landmark in the report.")}</p>}
    </div>
  );
}
