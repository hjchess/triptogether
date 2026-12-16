import { Decimal } from "decimal.js";
export type Person = { id: string; name: string; group: string };
export type Line = {
  id: string;
  kind: "activity" | "stay" | "task" | "cost" | "transfer";
  title: string;
  date: string;
  end?: string;
  time?: string;
  place?: string;
  done?: boolean;
  owner?: string;
  amount?: string;
  currency?: string;
  rate?: string;
  payer?: string;
  weights?: Record<string, string>;
  recipient?: string;
  author?: string;
  version?: number;
};
export type Trip = {
  id: string;
  title: string;
  start: string;
  end: string;
  base: string;
  place: string;
  people: Person[];
  lines: Line[];
  games: boolean;
};
export const precision = (currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits!;
export function shares(line: Line, base: string) {
  const units = new Decimal(line.amount!)
    .times(line.rate!)
    .times(10 ** precision(base))
    .round();
  const weights = Object.entries(line.weights!).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  const total = weights.reduce((s, [, v]) => s.plus(v), new Decimal(0));
  if (
    !weights.length ||
    weights.some(([, v]) => !new Decimal(v).gt(0)) ||
    !units.gt(0) ||
    units.gt(1e13) ||
    !total.isFinite()
  )
    throw Error("amount");
  const parts = weights.map(
    ([id, v]) =>
      [id, units.mul(v).div(total).floor().toNumber()] as [string, number],
  );
  const left = units.toNumber() - parts.reduce((s, [, n]) => s + n, 0);
  parts.slice(0, left).forEach((p) => p[1]++);
  return { units: units.toNumber(), parts };
}
export function ledger(trip: Trip, grouped = false) {
  const key = (id: string) => {
    let g = trip.people.find((p) => p.id === id)?.group;
    return grouped && g ? "g:" + g : id;
  };
  const net = new Map(trip.people.map((p) => [key(p.id), 0]));
  function post(id: string, n: number) {
    net.set(key(id), net.get(key(id))! + n);
  }
  let total = 0;
  for (const l of trip.lines)
    if (l.kind === "cost" || l.kind === "transfer") {
      const { units, parts } = shares(l, trip.base);
      if (l.kind === "cost") total += units;
      post(l.payer!, units);
      for (const [id, n] of parts) post(id, -n);
    }
  const pay: [string, string, number][] = [];
  const due = [...net].filter((x) => x[1] < 0),
    get = [...net].filter((x) => x[1] > 0);
  for (const d of due)
    for (const g of get) {
      let n = Math.min(-d[1], g[1]);
      if (n > 0) {
        d[1] += n;
        g[1] -= n;
        pay.push([d[0], g[0], n]);
      }
    }
  return { net, pay, total };
}
export function days(start: string, end: string) {
  const result: string[] = [];
  for (let d = Date.parse(start); d <= Date.parse(end); d += 86400000) {
    if (result.length >= 3660) throw Error("dates");
    result.push(new Date(d).toISOString().slice(0, 10));
  }
  if (!result.length) throw Error("dates");
  return result;
}
export function valid(line: Line, t: Trip) {
  if (
    [
      line.date,
      line.title,
      line.place,
      line.end,
      line.time,
      line.owner,
      line.amount,
      line.currency,
      line.rate,
      line.payer,
    ].some((x) => x != null && typeof x !== "string")
  )
    throw Error("invalid");
  if (
    !line.title?.trim() ||
    !["cost", "transfer", "activity", "task", "stay"].includes(line.kind) ||
    !/^\d{4}-\d\d-\d\d$/.test(line.date)
  )
    throw Error("invalid");
  if (line.kind === "stay" && (!line.end || line.end <= line.date))
    throw Error("dates");
  if (
    ["activity", "stay"].includes(line.kind) &&
    (line.date < t.start || line.date > t.end)
  )
    throw Error("dates");
  if (["cost", "transfer"].includes(line.kind)) {
    if (
      !/^[A-Z]{3}$/.test(line.currency!) ||
      !line.weights ||
      Object.values(line.weights).some(
        (v) => typeof v !== "string" || !/^\d{1,14}(?:\.\d{1,10})?$/.test(v),
      )
    )
      throw Error("amount");
    const ids = t.people.map((p) => p.id);
    if (
      !ids.includes(line.payer!) ||
      Object.keys(line.weights!).some((id) => !ids.includes(id)) ||
      !new Decimal(line.amount!).gt(0) ||
      new Decimal(line.amount!).dp() > precision(line.currency!) ||
      !new Decimal(line.rate!).gt(0) ||
      (line.currency === t.base && Number(line.rate) !== 1)
    )
      throw Error("amount");
    shares(line, t.base);
  }
}
