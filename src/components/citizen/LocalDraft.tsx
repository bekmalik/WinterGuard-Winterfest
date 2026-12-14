"use client";
import { useText } from "@/components/ui/language";
import { useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { category, facts } from "@/contracts";
import { Button } from "@/components/ui/primitives";
import { notifyLocal, LOCAL_EVENT } from "@/hooks/useStored";

const draft=z.object({description:z.string().max(4000),facts,category:category.nullable()});
type Draft=z.infer<typeof draft>;
function subscribe(cb:()=>void) {
  window.addEventListener(LOCAL_EVENT,cb);
  window.addEventListener("storage",cb);
  return ()=>{ window.removeEventListener(LOCAL_EVENT,cb);window.removeEventListener("storage",cb); };
}
export function forget(key:string, description?:string) {
  try {
    if(description!==undefined && JSON.parse(localStorage.getItem(key)??"null")?.description!==description) return;
    localStorage.removeItem(key);notifyLocal();
  } catch { /* Storage may be disabled. */ }
}
export function LocalDraft({storageKey,value,restore}:{storageKey:string;value:Draft;restore:(v:Draft)=>void}) {
  const tr = useText();
  const [message,setMessage]=useState("");
  const raw=useSyncExternalStore(subscribe,()=>{try{return localStorage.getItem(storageKey);}catch{return null;}},()=>null);
  const save=()=>{
    try {
      localStorage.setItem(storageKey,JSON.stringify(draft.parse(value)));
      notifyLocal();
      setMessage("Saved locally. Review the facts and location before sending.");
    } catch { setMessage("Could not save on this device. Keep the form open."); }
  };
  const resume=()=>{
    try {
      restore(draft.parse(JSON.parse(raw??"")));
      setMessage("Draft restored. Check facts and confirm your location.");
    } catch { setMessage("Cannot read this draft. You can discard it."); }
  };
  return <div className="space-y-1">
    <div className="flex flex-wrap gap-1">
      <Button type="button" size="sm" variant="secondary" disabled={!value.description.trim()} onClick={save}>{tr("Save draft")}</Button>
      {raw && <><Button type="button" size="sm" variant="secondary" onClick={resume}>{tr("Restore draft")}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={()=>{forget(storageKey);setMessage("Draft removed.");}}>{tr("Discard draft")}</Button></>}
    </div>
    <p className="text-xs text-ink-muted" role="status">{tr(message) || (raw?tr("Saved on this device · not sent"):tr("Drafts stay in this browser without coordinates."))}</p>
  </div>;
}
