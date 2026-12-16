import { get, set } from "idb-keyval";
import type { Trip, Line } from "./model.mjs";
export type Entry = {
  trip: Trip;
  role: string;
  who: string;
  member?: string;
  viewer?: string;
  version?: number;
  devices?: { who: string; role: string; expires: number }[];
  queue: { line: Line; op: string; request: string }[];
  error?: string;
  archived?: boolean;
};
export const uid = () => crypto.randomUUID();
export const trips: Entry[] = (await get("trips")) || [];
export function persist() {
  return set("trips", trips);
}
export async function api(body: object) {
  let res;
  try {
    res = await fetch("/api/trip", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-TripTogether": "1" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw Error("No connection");
  }
  if (!res.ok)
    throw Error(
      (
        {
          401: "Access denied",
          403: "Access denied",
          409: "Conflict. Export your copy before reloading server data.",
          422: "Name taken",
          429: "Retry later",
          503: "Database unavailable",
        } as Record<number, string>
      )[res.status] || "Check your entries",
    );
  return res.json();
}
const busy = new Set<string>();
export async function sync(e: Entry, render: () => void) {
  const id = e.trip.id;
  if (e.role === "local" || busy.has(id) || !navigator.onLine) return;
  busy.add(id);
  try {
    let out;
    do {
      const job = e.queue[0];
      out = await api({ id, ...(job || { op: "read" }) });
      if (out.who !== e.who) throw Error("Access denied");
      if (job) e.queue.shift();
      if (!e.queue.length) Object.assign(e, out);
      e.error = "";
      await persist();
    } while (e.queue.length);
  } catch (err) {
    e.error = (err as Error).message;
  } finally {
    busy.delete(id);
    render();
  }
}
export async function change(e: Entry, line: Line, op = "put") {
  if (e.role !== "local")
    e.queue.push({ line: structuredClone(line), op, request: uid() });
  e.trip.lines = e.trip.lines.filter((l) => l.id !== line.id);
  if (op === "put")
    e.trip.lines.push({
      ...line,
      version: (line.version || 0) + 1,
      author: line.author || e.who,
    });
  await persist();
}
