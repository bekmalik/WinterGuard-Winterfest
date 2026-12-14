"use client";

import { createBrowserClient } from "@supabase/ssr";
import { publicConfig } from "./public-config";

export function browserSupabase() {
  const { url, key } = publicConfig();
  return createBrowserClient(url, key);
}
