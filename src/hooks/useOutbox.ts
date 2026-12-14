"use client";
import { useCallback, useEffect, useState } from "react";
import { useStored, notifyLocal } from "./useStored";
import { useUserId } from "./useSession";
import { getClient, isNetworkError, type CreateReportInput, type IncidentView } from "@/client";
import { getSession, scopedKey } from "@/client/session";

const OUTBOX = "wg.outbox.v2";
const MINE = "wg.myReports.v2";

export interface OutboxItem {
  input: CreateReportInput;
  queuedAt: string;
  lastError: string | null;
}

const read = <T,>(key: string, fallback: T): T => {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "");
    return Array.isArray(value) ? value as T : fallback;
  } catch {
    return fallback;
  }
};
const EMPTY: OutboxItem[] = [];
const NO_IDS: string[] = [];

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  notifyLocal();
}

export function rememberMyReport(userId: string, id: string) {
  const key = scopedKey(MINE, userId);
  const mine = read<string[]>(key, []);
  try { if (!mine.includes(id)) write(key, [id, ...mine].slice(0, 20)); } catch { /* The server has already acknowledged delivery. */ }
}

export function useMyReportIds(): string[] {
  const uid = useUserId();
  return useStored<string[]>(uid ? scopedKey(MINE, uid) : "wg.none", NO_IDS);
}

interface Delivery { requestId: string; incident: IncidentView }
const pending = new Map<string, Promise<Delivery[]>>();
const acknowledged = new Map<string, Delivery[]>();

export function flushOutbox(key: string, uid: string): Promise<Delivery[]> {
  const existing = pending.get(key);
  if (existing) return existing;
  const job = sendOutbox(key, uid).finally(() => pending.delete(key));
  pending.set(key, job);
  return job;
}

async function sendOutbox(key: string, uid: string): Promise<Delivery[]> {
  const queue = read<OutboxItem[]>(key, []);
  const sent: Delivery[] = [];
  acknowledged.set(key, sent);
  for (const item of queue) {
    const session = getSession();
    if (session.status !== "signedIn" || session.userId !== uid) break;
    let failure: string | null = null;
    try {
      const incident = await getClient().createReport(item.input, uid);
      rememberMyReport(uid, incident.id);
      sent.push({ requestId: item.input.clientRequestId, incident });
      acknowledged.set(key, [...sent]);
    } catch (error) {
      failure = isNetworkError(error) ? "Still offline" : (error as Error).message;
    }
    // Re-read storage so a newly queued or edited draft survives this request.
    const latest = read<OutboxItem[]>(key, []);
    const unchanged = (entry: OutboxItem) =>
      entry.input.clientRequestId === item.input.clientRequestId &&
      JSON.stringify(entry.input) === JSON.stringify(item.input);
    write(key, failure === null
      ? latest.filter(entry => !unchanged(entry))
      : latest.map(entry => unchanged(entry) ? { ...entry, lastError: failure } : entry));
  }
  return sent;
}

export function useOutbox() {
  const uid = useUserId();
  const key = uid ? scopedKey(OUTBOX, uid) : null;
  const items = useStored<OutboxItem[]>(key ?? "wg.none", EMPTY);
  const [flushing, setFlushing] = useState(false);

  const enqueue = useCallback((input: CreateReportInput, error: string) => {
    if (!key) throw new Error("No active account");
    const current = read<OutboxItem[]>(key, []).filter(item => item.input.clientRequestId !== input.clientRequestId);
    write(key, [...current, { input, queuedAt: new Date().toISOString(), lastError: error }]);
  }, [key]);

  const flush = useCallback(async (): Promise<IncidentView[]> => {
    if (!key || !uid) return [];
    setFlushing(true);
    try {
      const result = await flushOutbox(key, uid);
      return result.map(delivery => delivery.incident);
    } finally {
      setFlushing(false);
    }
  }, [key, uid]);

  useEffect(() => {
    const onOnline = () => { if(key && navigator.onLine && read<OutboxItem[]>(key,[]).length) void flush(); };
    const first=setTimeout(onOnline,0);
    window.addEventListener("online", onOnline);
    return () => { clearTimeout(first);window.removeEventListener("online", onOnline); };
  }, [flush,key]);

  const discard = (id: string) => key && write(key, read<OutboxItem[]>(key, []).filter(item => item.input.clientRequestId !== id));
  return { items, enqueue, flush, flushing, discard, deliveries: key ? acknowledged.get(key) ?? [] : [] };
}
