import { z } from "zod";

const config = z.object({ url: z.url(), key: z.string().min(1) });
export function publicConfig() {
  return config.parse({
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}
