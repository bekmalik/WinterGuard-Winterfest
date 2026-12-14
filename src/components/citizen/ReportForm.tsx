"use client";
import { useText } from "@/components/ui/language";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, CircleSlash, Crosshair, Loader2, MapPin, Send, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ApiError,
  errorMessage,
  getClient,
  INCIDENT_CATEGORIES,
  isNetworkError,
  emptyFacts,
  type CreateReportInput,
  type Facts,
  type IncidentCategory,
  type ParsedReport,
} from "@/client";
import { extractLocal } from "@/contracts/extraction";
import { facts as factsSchema } from "@/contracts";
import { rememberMyReport, useOutbox } from "@/hooks/useOutbox";
import { useOnline } from "@/hooks/useOnline";
import { friendlyError } from "@/hooks/useAction";
import { useUserId } from "@/hooks/useSession";
import { CATEGORY } from "@/components/ui/meta";
import { Button, cx } from "@/components/ui/primitives";
import { scopedKey } from "@/client/session";
import { LocalDraft, forget } from "./LocalDraft";
import { UrgentNotice } from "./UrgentNotice";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker").then((m) => m.LocationPicker), {
  ssr: false,
  loading: () => <div className="h-56 animate-pulse rounded-lg bg-navy-800" />,
});

type Tri = boolean | null;

const URGENT_WORDS = /(unconscious|not breathing|unresponsive|frostbite|hypotherm|bleeding|seizure|dying)/i;

export function ReportForm() {
  const tr = useText();
  const router = useRouter();
  const online = useOnline();
  const outbox = useOutbox();
  const uid = useUserId();
  const draftKey = scopedKey("wg.draft.v1",uid??"guest");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<IncidentCategory | null>(null);
  const [facts, setFacts] = useState<Facts>(emptyFacts);
  const [suggestion, setSuggestion] = useState<ParsedReport | null>(null);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [locState, setLocState] = useState<"unset" | "locating" | "pending" | "confirmed" | "skipped" | "denied">("unset");
  const [submit, setSubmit] = useState<{ state: "idle" | "sending" | "error" | "queued"; message?: string }>({ state: "idle" });
  const requestId = useRef<string | null>(null);
  const [factsConfirmed, setFactsConfirmed] = useState(false);
  const deliveries = outbox.deliveries;
  useEffect(() => {
    const delivered = deliveries.find(delivery => delivery.requestId === requestId.current);
    if (delivered) router.push("/report/track?id=" + encodeURIComponent(delivered.incident.id));
  }, [deliveries, router]);

  const clues = useMemo(()=>extractLocal(description),[description]);
  const urgent = clues.urgentWarning===true || clues.clarify?.includes("urgentWarning") || URGENT_WORDS.test(description) || facts.urgentWarning === true;
  const locationDone = locState === "confirmed" || locState === "skipped";
  const canSubmit = description.trim().length >= 5 && category !== null && locationDone && factsConfirmed && submit.state !== "sending";
  const missing = useMemo(
    () => [!description.trim() && "what is happening", !category && "type of problem", !locationDone && "location", !factsConfirmed && "facts confirmation"].filter(Boolean) as string[],
    [description, category, locationDone, factsConfirmed],
  );

  function locate() {
    if (!("geolocation" in navigator)) return setLocState("denied");
    setLocState("locating");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPoint([p.coords.latitude, p.coords.longitude]);
        setLocState("pending");
      },
      () => setLocState("denied"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !category) return;
    requestId.current ??= crypto.randomUUID();
    // Facts are sent only after the citizen has seen and could edit them.
    const reviewed = factsConfirmed;
    const input: CreateReportInput = {
      description: description.trim(),
      category,
      latitude: locState === "confirmed" && point ? Number(point[0].toFixed(5)) : null,
      longitude: locState === "confirmed" && point ? Number(point[1].toFixed(5)) : null,
      clientRequestId: requestId.current,
      ...(reviewed ? { facts, factsConfirmed: true as const } : {}),
    };
    setSubmit({ state: "sending" });
    try {
      const inc = await getClient().createReport(input, uid ?? undefined);
      forget(draftKey,description);
      if (uid) rememberMyReport(uid, inc.id);
      router.push(`/report/track?id=${encodeURIComponent(inc.id)}`);
    } catch (err) {
      // Offline or server temporarily unavailable: keep it as NOT SENT with the same clientRequestId.
      const retryable = isNetworkError(err) || !navigator.onLine || (err instanceof ApiError && err.status >= 500);
      if (retryable) {
        try { outbox.enqueue(input, errorMessage(err)); }
        catch { setSubmit({state:"error",message:"Delivery unconfirmed. Local storage unavailable. Keep this form open to retry."}); return; }
        forget(draftKey,description);
        setSubmit({ state: "queued" });
      } else {
        // Rejected (validation, auth, conflict): the next attempt is a new request.
        requestId.current = null;
        setSubmit({ state: "error", message: friendlyError(err) });
      }
    }
  }

  if (submit.state === "queued") {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-xl border border-review/50 bg-review-bg p-5">
          <div className="flex items-center gap-2 text-review">
            <CircleSlash aria-hidden className="size-5" />
            <h2 className="text-lg font-semibold">{tr("Not sent yet")}</h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink">
            {tr("WinterGuard could not confirm delivery. A copy is saved on this device with the same reference for safe retries. It will be retried when your connection returns, or you can try sending it now.")}
          </p>
          <p role="status" className="mt-2 text-xs text-review">{outbox.flushing?tr("Sending…"):!online?tr("Waiting for connection"):outbox.items[0]?.lastError}</p>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => void outbox.flush()} loading={outbox.flushing} icon={Send} variant="secondary">
              {tr("Try sending now")}
            </Button>
          </div>
        </div>
        <UrgentNotice strong />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <UrgentNotice strong={urgent} />

      {/* 1. What's happening */}
      <fieldset className="space-y-2">
        <legend className="flex items-center gap-2 text-base font-semibold text-ink">
          <Step n={1} done={description.trim().length >= 5} /> {tr("What is happening?")}
        </legend>
        <textarea
          value={description}
          onChange={(e) => {

            setDescription(e.target.value);
            if(suggestion) { setFacts(emptyFacts()); setCategory(null); }
            setSuggestion(null);
            setFactsConfirmed(false);
          }}
          rows={4}
          maxLength={2000}
          required
          aria-label={tr("Describe the incident")}
          aria-describedby="desc-hint"
          placeholder={tr("e.g. No heating in our flat since last night, 4 people including a small child.")}
          className="w-full rounded-lg border border-line-strong bg-navy-900 p-3 text-base text-ink placeholder:text-ink-faint focus:border-ice-300 focus:outline-none"
        />
        <p id="desc-hint" className="text-xs text-ink-muted">{tr("Fictional exercises only. Suggestions run on this device. Leave out personal information.")}</p>
        <Button type="button" icon={Sparkles} variant="secondary" size="sm"
          disabled={description.trim().length < 5} onClick={()=>{
          setFacts(factsSchema.strip().parse(clues));
          if (clues.category!=="other") setCategory(previous=>previous??clues.category);
          setFactsConfirmed(false);
          setSuggestion(clues);
        }}>{tr("Use on-device suggestions")}</Button>
        {suggestion && <p role="status" className="text-sm text-ice-200">{tr("On-device suggestions · Verify each field before sending.")}</p>}
        {!!suggestion?.clarify?.length && <p role="alert" className="text-sm text-review">{tr("Please clarify conflicting or uncertain information ·")} {suggestion.clarify.map(s=>s.replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase()).map(tr).join(", ")}</p>}
        {suggestion?.evidence && Object.keys(suggestion.evidence).length>0 && <details className="text-xs text-ink-muted">
          <summary className="cursor-pointer">{tr("Supporting text")}</summary>
          {Object.entries(suggestion.evidence).map(([key,quotes])=><p key={key}>{tr(key.replace(/([a-z])([A-Z])/g,"$1 $2").toLowerCase())} · {quotes.join(" / ")}</p>)}
        </details>}
        {facts.details.length>0 && <ul>{facts.details.map((detail,i)=><li key={i} className="text-xs">{detail} <button type="button" className="text-ice-300" onClick={()=>{ setFacts({...facts,details:facts.details.filter((_,n)=>i!==n)});setFactsConfirmed(false); }}>{tr("Remove")}</button></li>)}</ul>}
        <LocalDraft storageKey={draftKey} value={{description,category,facts}} restore={v=>{
          setSuggestion(null);setDescription(v.description);setCategory(v.category);setFacts(v.facts);
          setPoint(null);setLocState("unset");setFactsConfirmed(false); requestId.current=null;
        }} />
        <FactsCheck facts={facts} setFacts={(next) => { setFacts(next); setFactsConfirmed(false); }} missing={suggestion?.missingFields ?? []} />
        <label className="flex items-start gap-2 text-sm text-ink">
          <input type="checkbox" checked={factsConfirmed} onChange={(e) => setFactsConfirmed(e.target.checked)} className="mt-1 size-4 accent-ice-300" />
          {tr("I reviewed these facts. Uncertain details are marked Not sure.")}
        </label>
      </fieldset>

      {/* 2. Category */}
      <fieldset className="space-y-2">
        <legend className="flex items-center gap-2 text-base font-semibold text-ink">
          <Step n={2} done={category !== null} /> {tr("Type of problem")}
          {suggestion && category === suggestion?.category && (
            <span className="text-xs font-normal text-ink-faint">{tr("(suggested, check it)")}</span>
          )}
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup">
          {INCIDENT_CATEGORIES.map((c) => {
            const m = CATEGORY[c];
            const on = category === c;
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setCategory(c)}
                className={cx(
                  "flex min-h-16 items-center gap-3 rounded-lg border p-3 text-left transition-colors",
                  on ? "border-ice-300 bg-ice-500/15" : "border-line-strong bg-navy-900 hover:border-ice-400/60",
                )}
              >
                <m.icon aria-hidden className={cx("size-5 shrink-0", on ? "text-ice-200" : "text-ink-muted")} />
                <span>
                  <span className="block text-sm font-semibold text-ink">{tr(m.label)}</span>
                  <span className="block text-[11px] leading-tight text-ink-faint">{tr(m.hint)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* 3. Location */}
      <fieldset className="space-y-3">
        <legend className="flex items-center gap-2 text-base font-semibold text-ink">
          <Step n={3} done={locationDone} /> {tr("Where?")}
        </legend>
        {locState === "confirmed" && point ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-ok/40 bg-ok-bg/60 p-3">
            <span className="flex items-center gap-2 text-sm text-ink">
              <Check aria-hidden className="size-4 text-ok" /> {tr("Location confirmed")}
              <span className="font-mono text-xs text-ink-muted">
                {point[0].toFixed(4)}, {point[1].toFixed(4)}
              </span>
            </span>
            <button type="button" className="text-xs font-semibold text-ice-300 hover:underline" onClick={() => setLocState("pending")}>
              {tr("Change")}
            </button>
          </div>
        ) : locState === "skipped" ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-review/40 bg-review-bg/60 p-3 text-sm">
            <span>{tr("No location shared. Describe the place in your message (street, landmark).")}</span>
            <button type="button" className="shrink-0 text-xs font-semibold text-ice-300 hover:underline" onClick={() => setLocState("unset")}>
              {tr("Add location")}
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" icon={Crosshair} loading={locState === "locating"} onClick={locate}>
                {tr("Use my location")}
              </Button>
              <Button type="button" variant="ghost" icon={X} onClick={() => setLocState("skipped")}>
                {tr("I can't share location")}
              </Button>
            </div>
            {locState === "denied" && (
              <p role="status" className="text-xs text-review">
                {tr("Couldn't get your location. Tap the map to place the pin instead.")}
              </p>
            )}
            <LocationPicker
              value={point}
              onChange={(v) => {
                setPoint(v);
                setLocState("pending");
              }}
            />
            {point && (
              <Button type="button" variant="ok" icon={MapPin} className="w-full" onClick={() => setLocState("confirmed")}>
                {tr("Confirm this location")}
              </Button>
            )}
          </>
        )}
      </fieldset>

      {submit.state === "error" && (
        <p role="alert" className="flex items-start gap-2 rounded-md border border-critical/40 bg-critical-bg p-3 text-sm">
          <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-critical" /> {tr(submit.message ?? "")}
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-navy-950/95 px-4 py-3 backdrop-blur">
        <Button type="submit" size="lg" className="w-full" icon={Send} loading={submit.state === "sending"} disabled={!canSubmit}>
          {submit.state === "sending" ? tr("Sending…") : tr("Send report")}
        </Button>
        <p className="mt-1.5 text-center text-xs text-ink-faint" aria-live="polite">
          {missing.length ? `${tr("Still needed")} · ${missing.map(tr).join(", ")}` : online ? tr("Ready to send") : tr("Offline: report will be saved as NOT SENT")}
        </p>
      </div>
    </form>
  );
}

function Step({ n, done }: { n: number; done: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid size-6 place-items-center rounded-full text-xs font-bold",
        done ? "bg-ok text-navy-950" : "bg-navy-800 text-ink-muted ring-1 ring-line-strong",
      )}
    >
      {done ? <Check className="size-3.5" /> : n}
    </span>
  );
}

function TriToggle({ label, value, onChange }: { label: string; value: Tri; onChange: (v: Tri) => void }) {
  const tr = useText();
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm text-ink">{label}</span>
      <div className="flex shrink-0 whitespace-nowrap overflow-hidden rounded-md ring-1 ring-line-strong" role="radiogroup" aria-label={label}>
        {(
          [
            [true, tr("Yes")],
            [false, tr("No")],
            [null, tr("Not sure")],
          ] as const
        ).map(([v, t]) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={cx("px-2.5 py-1 text-xs font-medium", value === v ? "bg-ice-300 text-navy-950" : "bg-navy-900 text-ink-muted hover:text-ink")}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function FactsCheck({ facts, setFacts, missing }: { facts: Facts; setFacts: (f: Facts) => void; missing: string[] }) {
  const tr = useText();
  return (
    <div className="rounded-lg border border-ice-300/30 bg-ice-500/5 p-3">
      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ice-200">
        <Sparkles aria-hidden className="size-3.5" /> {tr("Review report details")}
      </p>
      <div className="divide-y divide-line">
        <div className="flex items-center justify-between gap-3 py-1.5">
          <label htmlFor="people" className="text-sm text-ink">
            {tr("People affected")}
          </label>
          <input
            id="people"
            type="number"
            min={0}
            max={999}
            inputMode="numeric"
            value={facts.peopleCount ?? ""}
            placeholder="?"
            onChange={(e) => setFacts({ ...facts, peopleCount: e.target.value === "" ? null : Math.max(0, Number(e.target.value)) })}
            className={cx(
              "w-20 rounded-md border bg-navy-900 px-2 py-1 text-right font-mono text-sm",
              missing.includes("peopleCount") && facts.peopleCount === null ? "border-review/60" : "border-line-strong",
            )}
          />
        </div>
        <TriToggle label={tr("Is heating working?")} value={facts.heatingAvailable} onChange={(v) => setFacts({ ...facts, heatingAvailable: v })} />
        <TriToggle label={tr("Child or baby present?")} value={facts.childPresent} onChange={(v) => setFacts({ ...facts, childPresent: v })} />
        <TriToggle label={tr("Elderly or vulnerable person?")} value={facts.vulnerablePresent} onChange={(v) => setFacts({ ...facts, vulnerablePresent: v })} />
        <TriToggle label={tr("Anyone injured?")} value={facts.injured} onChange={(v) => setFacts({ ...facts, injured: v })} />
        <TriToggle label={tr("Immediate danger reported?")} value={facts.urgentWarning} onChange={(v) => setFacts({ ...facts, urgentWarning: v })} />
        <TriToggle label={tr("Exposed to the cold?")} value={facts.coldExposure} onChange={(v) => setFacts({ ...facts, coldExposure: v })} />
        <TriToggle label={tr("Isolated or unable to reach help?")} value={facts.isolated} onChange={(v) => setFacts({ ...facts, isolated: v })} />
      </div>
      <p className="mt-1 text-[11px] text-ink-faint">{tr("Enter the facts you know or correct suggested values. Leave uncertain details as Not sure.")}</p>
    </div>
  );
}

export function Spinner() {
  return <Loader2 aria-hidden className="size-4 animate-spin" />;
}
