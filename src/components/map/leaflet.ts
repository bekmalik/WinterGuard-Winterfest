"use client";
import type * as Leaflet from "leaflet";

export type L = typeof Leaflet;
let promise: Promise<L> | null = null;
/** Leaflet touches `window` on import, so load it only in the browser. */
export function loadLeaflet(): Promise<L> {
  promise ??= import("leaflet").then((m) => (m.default ?? m) as L);
  return promise;
}

export const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
