import { Decimal } from "decimal.js";
export const precision = (currency) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits;
export function shares(line, base) {
  const units = new Decimal(line.amount)
    .times(line.rate)
    .times(10 ** precision(base))
    .round();
  const weights = Object.entries(line.weights).sort(([a], [b]) =>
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
  const parts = weights.map(([id, v]) => [
    id,
    units.mul(v).div(total).floor().toNumber(),
  ]);
  const left = units.toNumber() - parts.reduce((s, [, n]) => s + n, 0);
  parts.slice(0, left).forEach((p) => p[1]++);
  return { units: units.toNumber(), parts };
}
export function ledger(trip, grouped = false) {
  const key = (id) => {
    let g = trip.people.find((p) => p.id === id)?.group;
    return grouped && g ? "g:" + g : id;
  };
  const net = new Map(trip.people.map((p) => [key(p.id), 0]));
  function post(id, n) {
    net.set(key(id), net.get(key(id)) + n);
  }
  let total = 0;
  for (const l of trip.lines)
    if (l.kind === "cost" || l.kind === "transfer") {
      const { units, parts } = shares(l, trip.base);
      if (l.kind === "cost") total += units;
      post(l.payer, units);
      for (const [id, n] of parts) post(id, -n);
    }
  const pay = [];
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
export function days(start, end) {
  const result = [];
  for (let d = Date.parse(start); d <= Date.parse(end); d += 86400000) {
    if (result.length >= 3660) throw Error("dates");
    result.push(new Date(d).toISOString().slice(0, 10));
  }
  if (!result.length) throw Error("dates");
  return result;
}
export function valid(line, t) {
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
      !/^[A-Z]{3}$/.test(line.currency) ||
      !line.weights ||
      Object.values(line.weights).some(
        (v) => typeof v !== "string" || !/^\d{1,14}(?:\.\d{1,10})?$/.test(v),
      )
    )
      throw Error("amount");
    const ids = t.people.map((p) => p.id);
    if (
      !ids.includes(line.payer) ||
      Object.keys(line.weights).some((id) => !ids.includes(id)) ||
      !new Decimal(line.amount).gt(0) ||
      new Decimal(line.amount).dp() > precision(line.currency) ||
      !new Decimal(line.rate).gt(0) ||
      (line.currency === t.base && Number(line.rate) !== 1)
    )
      throw Error("amount");
    shares(line, t.base);
  }
}

export const themes = ["Mountains", "Coast", "Desert", "City"];
const hints = [
  /alp|mountain|zealand|queenstown|swiss|switz|norw|iceland|nepal|patagonia|banff|tibet|yunnan|新西兰|皇后镇|瑞士|挪威|冰岛|西藏|云南|山/i,
  /beach|coast|island|bali|hawaii|phuket|maldives|fiji|okinawa|sydney|gold coast|cairns|nice|greece|santorini|sanya|海|岛|悉尼|三亚|巴厘|冲绳|普吉|希腊/i,
  /desert|sahara|dubai|morocco|marrakesh|egypt|cairo|jordan|petra|uluru|arizona|utah|namib|沙漠|迪拜|摩洛哥|埃及|约旦|敦煌|新疆/i,
  /lisbon|paris|london|tokyo|osaka|kyoto|new york|rome|berlin|madrid|barcelona|singapore|hong kong|shanghai|beijing|melbourne|seoul|里斯本|巴黎|伦敦|东京|大阪|京都|纽约|罗马|新加坡|香港|上海|北京|墨尔本|首尔/i,
];
export const suggest = (place) =>
  themes[
    Math.max(
      0,
      hints.findIndex((h) => h.test(place)),
    )
  ];
// Accepts an exported trip, or the short format from the README prompt.
export function parseTrip(text) {
  const raw = JSON.parse(
    text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
  );
  const uuid = /^[a-f0-9-]{36}$/;
  let t = raw;
  if (!raw.id) {
    const base = raw.currency;
    const people = raw.people.map((p) => ({
      id: crypto.randomUUID(),
      name: (p.name ?? p).trim(),
      group: p.group || "",
    }));
    const find = (name) => {
      const p = people.find(
        (p) => p.name.toLowerCase() === String(name).trim().toLowerCase(),
      );
      if (!p) throw Error(`Unknown person: ${name}`);
      return p.id;
    };
    t = {
      title: raw.title,
      place: raw.place || "",
      start: raw.start,
      end: raw.end,
      base,
      theme: raw.theme,
      games: !!raw.games,
      people,
      lines: (raw.lines || []).map((l) => {
        const line = {
          id: crypto.randomUUID(),
          kind: l.kind,
          title: l.title,
          date: l.date || raw.start,
          done: !!l.done,
        };
        for (const k of ["end", "time", "place"]) if (l[k]) line[k] = l[k];
        if (l.owner) line.owner = find(l.owner);
        if (l.kind === "cost") {
          const currency = l.currency || base;
          if (currency !== base && !l.rate)
            throw Error(`${l.title}: rate to ${base} is missing`);
          const split = l.split || people.map((p) => p.name);
          Object.assign(line, {
            payer: find(l.payer),
            amount: String(l.amount),
            currency,
            rate: currency === base ? "1" : String(l.rate),
            weights: Object.fromEntries(
              Array.isArray(split)
                ? split.map((n) => [find(n), "1"])
                : Object.entries(split).map(([n, w]) => [find(n), String(w)]),
            ),
          });
        }
        return line;
      }),
    };
  }
  if (
    ![t.title, t.place, t.base].every((x) => typeof x === "string") ||
    !t.title.trim() ||
    !t.people.length ||
    t.people.some((p) => !p.name) ||
    new Set(t.people.map((p) => p.name.toLowerCase())).size !== t.people.length
  )
    throw Error("invalid");
  days(t.start, t.end);
  precision(t.base);
  for (const l of t.lines)
    try {
      valid(l, t);
    } catch {
      throw Error(`Check this entry: ${l.title}`);
    }
  if (![...t.lines, ...t.people].every((x) => uuid.test(x.id)))
    throw Error("invalid");
  return { ...t, id: crypto.randomUUID() };
}
