"use client";

import { browserSupabase } from "./browser";

// The subscriber refetches scoped HTTP data. Realtime payloads never replace the scoped queue.
export function subscribeToIncidents(refetch: () => void) {
  const db=browserSupabase();
  const channel=db.channel("incidents-"+crypto.randomUUID())
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"incidents"},refetch)
    .on("postgres_changes",{event:"UPDATE",schema:"public",table:"incidents"},refetch)
    .subscribe(state=>{if(state==="SUBSCRIBED") refetch();});
  return () => { void db.removeChannel(channel); };
}
