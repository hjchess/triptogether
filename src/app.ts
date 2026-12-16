import "./style.css";
import { Decimal } from "decimal.js";
import { languages, language, locale, tr } from "./lang";
import {
  days,
  ledger,
  parseTrip,
  precision,
  suggest,
  themes,
  valid,
  type Trip,
  type Line,
} from "./model.mjs";
import mountains from "./scenes/mountains.svg";
import coast from "./scenes/coast.svg";
import desert from "./scenes/desert.svg";
import city from "./scenes/city.svg";
import { trips, persist, sync, uid, change, api, type Entry } from "./store";
import QRCode from "qrcode";
const el = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const root = el("main"),
  dlg = el<HTMLDialogElement>("dialog");
document.documentElement.lang = locale;
const scenes = [mountains, coast, desert, city];
function paint(theme?: string) {
  const i = Math.max(0, themes.indexOf(theme!));
  const page = document.documentElement;
  page.dataset.theme = themes[i].toLowerCase();
  page.style.setProperty("--scene", `url("${scenes[i]}")`);
  el("meta[name=theme-color]").setAttribute(
    "content",
    getComputedStyle(page).getPropertyValue("--bg"),
  );
}
const esc = (x: unknown) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (label: string, action: string, style = "") =>
  `<button type="button" class="${style}" data-a="${esc(action)}">${esc(tr(label))}</button>`;
const field = (
  label: string,
  k: string,
  value = "",
  type = "text",
  extra = "required",
) =>
  `<label>${esc(tr(label))}<input name="${esc(k)}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const select = (label: string, k: string, opts: string[][], value = "") =>
  `<label>${esc(tr(label))}<select name="${k}">${opts.map(([id, s]) => `<option value="${esc(id)}" ${value === id ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label>`;
const pair = (a: string, b: string) => `<div class="pair">${a}${b}</div>`;
const tick = (label: string, k: string, on = false) =>
  `<label class="row"><input type="checkbox" name="${k}" ${on ? "checked" : ""}>${tr(label)}</label>`;
const currency = (label: string, value: string) =>
  select(
    label,
    "currency",
    Intl.supportedValuesOf("currency").map((c) => [c, c]),
    value,
  );
const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
const fmt = (d: string) =>
  new Date(d + "T12:00:00").toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const pass = () =>
  field(
    "Trip password (optional)",
    "pass",
    "",
    "password",
    "minlength=8 maxlength=256",
  );
let current = trips.find((t) => t.trip.id === localStorage.last),
  tab = 0,
  date = today(),
  grouped = false,
  cached = false;
let notice = 0;
function toast(s: string) {
  let o = el("output");
  o.textContent = tr(s);
  clearTimeout(notice);
  notice = window.setTimeout(() => (o.textContent = ""), 3600);
}
function form(
  title: string,
  html: string,
  save?: (data: Record<string, string>) => Promise<void>,
  label = "Save",
) {
  dlg.innerHTML = `<form><div class="row"><h2>${esc(tr(title))}</h2>${btn("×", "close")}</div>${html}<small role="alert"></small>${save ? `<button class="primary">${tr(label)}</button>` : ""}</form>`;
  if (!dlg.open) dlg.showModal();
  const f = el<HTMLFormElement>("form");
  f.onsubmit = async (ev) => {
    ev.preventDefault();
    if (!save) return;
    const submit = el<HTMLButtonElement>("form .primary");
    submit.disabled = true;
    try {
      await save(Object.fromEntries(new FormData(f)) as Record<string, string>);
      if (f.isConnected) dlg.close();
      render();
    } catch (err) {
      el("form small[role]").textContent =
        tr((err as Error).message) || tr("Check your entries");
    } finally {
      submit.disabled = false;
    }
  };
}
function header() {
  return `<header class="row"><button class="brand" data-a="home"><img src="/icon.svg" width="32" height="32">TripTogether</button><select aria-label="Language" id="language">${languages.map((l, i) => `<option ${i === language ? "selected" : ""} value="${i}">${l}</option>`).join("")}</select></header>`;
}
function home() {
  paint();
  root.innerHTML =
    header() +
    `<section class="hero"><img src="${esc(mountains)}" alt=""><h1>${tr("One plan for the whole group.")}</h1><p>${tr("Plan your days, share costs and keep a copy offline.")}</p><div class="row">${btn("New trip", "new", "primary")}${btn("Join", "join")}</div></section>
 ${trips.length ? `<h2>${tr("My trips")}</h2>${trips.map((e, i) => `<button class="card row" data-a="open:${i}"><span>${esc(e.trip.title)}<small>${esc(e.trip.start)} · ${esc(e.trip.place)}</small></span>${e.archived ? tr("Archive") : "↗\uFE0E"}</button>`).join("")}` : ""}
 <footer>${btn("Explore sample", "sample")} ${btn("Import", "import")}</footer>`;
}
async function enter(e: Entry) {
  const i = trips.findIndex((x) => x.trip.id === e.trip.id);
  if (i < 0) trips.push(e);
  else trips[i] = e;
  current = e;
  tab = 0;
  date = today();
  grouped = false;
  localStorage.last = e.trip.id;
  history.replaceState(null, "", "/");
  await persist();
  render();
  refresh();
}
async function receive(out: Entry & { recovery?: string }, lines: Line[] = []) {
  const { recovery, ...entry } = out;
  await enter({ ...entry, queue: [] });
  for (const l of lines) await change(current!, l);
  if (lines.length) {
    render();
    refresh();
  }
  if (recovery)
    form(
      "Recovery code",
      `<p>${tr("Keep this code private. It restores your access.")}</p><code>${entry.trip.id}:${recovery}</code>${btn("Copy", "copy")}`,
    );
}
const info = (t?: Trip) =>
  field("Trip name", "title", t?.title) +
  field("Destination", "place", t?.place, "text", "") +
  pair(
    field("Start", "start", t?.start || today(), "date"),
    field("End", "end", t?.end || today(), "date"),
  ) +
  select(
    "Theme",
    "theme",
    themes.map((x) => [x, tr(x)]),
    t?.theme || suggest(t?.place || ""),
  );
// Follow the destination until the theme is picked by hand.
function follow(chosen = false) {
  const pick = el<HTMLSelectElement>("[name=theme]");
  pick.onchange = () => {
    chosen = true;
    paint(pick.value);
  };
  el<HTMLInputElement>("[name=place]").oninput = (ev) => {
    if (chosen) return;
    pick.value = suggest((ev.target as HTMLInputElement).value);
    paint(pick.value);
  };
  paint(pick.value);
}
function create(draft?: Trip) {
  form(
    "New trip",
    (draft
      ? `<p>${esc(draft.title)} · ${esc(draft.start)} → ${esc(draft.end)} · ${draft.lines.length} ${tr("entries")}</p>` +
        select(
          "Your name",
          "who",
          draft.people.map((p) => [p.id, p.name]),
        )
      : info() +
        pair(field("Your name", "name"), currency("Base currency", "USD"))) +
      tick("Shared trip", "shared", true) +
      `<fieldset>${field("Server creation key", "key", "", "password")}${pass()}</fieldset>`,
    async (x) => {
      if (!draft) days(x.start, x.end);
      const who = x.who || uid(),
        trip: Trip = draft || {
          id: uid(),
          title: x.title,
          place: x.place,
          start: x.start,
          end: x.end,
          people: [{ id: who, name: x.name, group: "" }],
          base: x.currency,
          lines: [],
          games: false,
          theme: x.theme,
        };
      if (x.shared) {
        const empty = { ...trip, lines: [] };
        let out = await api({
          op: "create",
          id: trip.id,
          trip: { ...empty, people: trip.people.filter((p) => p.id === who) },
          key: x.key,
          pass: x.pass,
        });
        if (trip.people.length > 1)
          out = {
            ...(await api({
              op: "settings",
              id: trip.id,
              trip: empty,
              version: out.version,
            })),
            recovery: out.recovery,
          };
        await receive(
          out,
          trip.lines.map(({ version, author, ...l }) => l),
        );
      } else await enter({ trip, who, role: "local", queue: [] });
    },
  );
  if (draft) paint(draft.theme || suggest(draft.place));
  else follow();
  el("input[name=shared]").onchange = () => {
    const f = el<HTMLFieldSetElement>("fieldset");
    f.hidden = f.disabled = !f.disabled;
  };
}
function join(link = "") {
  form(
    "Join",
    field("Invite link", "link", link) +
      field("Your name", "name") +
      pass() +
      btn("Recover", "recover"),
    async (x) => {
      const [id, invite] = x.link.split("#join/").pop()!.split("/");
      if (trips.find((e) => e.trip.id === id)?.queue.length)
        throw Error("Pending");
      await receive(
        await api({ op: "join", id, invite, pass: x.pass, name: x.name }),
      );
    },
    "Join",
  );
}
function sample() {
  const who = uid(),
    start = today(),
    end = new Date(Date.parse(start) + 3 * 86400000).toISOString().slice(0, 10);
  const people = ["Robin", "Noor", "Ellis"].map((name, i) => ({
    name,
    id: i ? uid() : who,
    group: "",
  }));
  return enter({
    who,
    role: "local",
    queue: [],
    trip: {
      id: uid(),
      title: tr("Lisbon by tram"),
      theme: "City",
      place: "Lisbon, Portugal",
      start,
      end,
      base: "EUR",
      games: true,
      people,
      lines: [
        ...[
          "Pastéis & coffee",
          "Tram 28 to Alfama",
          "Lunch by the river",
          "Sunset at the lookout",
        ].map((title, i) => ({
          id: uid(),
          title: tr(title),
          time: ["08:30", "10:00", "13:15", "18:40"][i],
          date: start,
          kind: "activity" as const,
          place: ["Belém", "Alfama", "Cais do Sodré", "Miradouro da Graça"][i],
          done: i === 0,
        })),
        {
          id: uid(),
          title: tr("Garden apartment"),
          date: start,
          end,
          kind: "stay",
          place: "Lisbon",
        },
        ...[
          "Pack a travel adapter",
          "Book airport transfer",
          "Download offline maps",
        ].map((title, i) => ({
          id: uid(),
          title: tr(title),
          date: start,
          kind: "task" as const,
          owner: i ? people[i].id : "",
          done: i === 2,
        })),
        ...[
          ["Garden apartment", "264.00"],
          ["Tram day passes", "20.40"],
          ["Lunch by the river", "42.50"],
        ].map(([title, amount], i) => ({
          id: uid(),
          title: tr(title),
          date: start,
          kind: "cost" as const,
          payer: people[i].id,
          author: people[i].id,
          currency: "EUR",
          amount,
          rate: "1",
          weights: Object.fromEntries(people.map((p) => [p.id, "1"])),
        })),
      ],
    },
  });
}
const map = (p: string) =>
  `<a target="_blank" rel="noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p)}">${esc(p)} ↗\uFE0E</a>`;
const person = (id?: string) =>
  id?.startsWith("g:")
    ? id.slice(2)
    : current!.trip.people.find((p) => p.id === id)?.name || tr("Everyone");
const owner = () => ["local", "owner"].includes(current!.role);
const write = () => current!.role !== "viewer" && !current!.archived;
function row(l: Line) {
  const cost = ["cost", "transfer"].includes(l.kind),
    stay = l.kind === "stay";
  const can =
    write() &&
    (!cost || owner() || (l.author === current!.who && l.kind === "cost"));
  return `<article class="card row">${cost || stay || !write() ? "" : btn(l.done ? "✓" : "", "toggle:" + l.id, "check " + (l.done ? "done" : ""))}<div class="grow">${l.time ? `<small>${esc(l.time)}</small>` : ""}<b class="${l.done ? "strike" : ""}">${esc(l.title)}</b>${l.place ? `<small>${map(l.place)}</small>` : ""}${l.kind === "task" ? `<small>${esc(person(l.owner))} · ${esc(l.date)}</small>` : ""}${stay ? `<small>${esc(l.date)} → ${esc(l.end)}</small>` : ""}${cost ? `<small>${esc(person(l.payer))} · ${esc(l.date)}</small>` : ""}</div>${cost ? `<strong>${esc(l.currency)} ${esc(l.amount)}</strong>` : ""}${can ? btn("›", "edit:" + l.id, "plain") : ""}</article>`;
}
function schedule(t: Trip) {
  const ds = days(t.start, t.end);
  if (!ds.includes(date)) date = date < t.start ? t.start : t.end;
  const stays = t.lines.filter(
    (l) => l.kind === "stay" && l.date <= date && l.end! >= date,
  );
  const lines = t.lines
    .filter((l) => l.kind === "activity" && l.date === date)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));
  const points = lines
    .filter((l) => l.place)
    .map((l) => encodeURIComponent(l.place!));
  return `<div class="dates">${ds.map((d) => btn(fmt(d), "day:" + d, d === date ? "active" : "")).join("")}</div>
 ${t.place ? `<details id="weather"><summary>${tr("Weather")} · ${esc(t.place)}</summary><p>…</p></details>` : ""}
 ${stays.map((l) => `<details><summary>${tr(l.end === date ? "Check-out" : "Stay")} · ${esc(l.title)}</summary>${row(l)}</details>`).join("")}
 <div class="row tools"><h2>${fmt(date)}</h2>${write() ? btn("+ " + tr("Stay"), "add:stay") + btn("+ " + tr("Activity"), "add:activity", "primary") : ""}</div>
 ${lines.map(row).join("") || empty("No plans yet")}${points.length > 1 ? `<a rel="noreferrer" target="_blank" href="https://www.google.com/maps/dir/${points.join("/")}">${tr("View route")} ↗\uFE0E</a>` : ""}`;
}
const empty = (label = "All clear") => `<p class="empty">${tr(label)}</p>`;
function book(t: Trip) {
  const { pay, net, total } = ledger(t, grouped);
  const money = (v: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: t.base,
    }).format(v / 10 ** precision(t.base));
  return `<div class="row tools"><h2>${tr("Total")} · ${money(total)}</h2>${write() ? btn("+ " + tr("Expense"), "add:cost", "primary") : ""}</div>
 <section class="summary"><div class="row"><b>${tr("Settle up")}</b>${btn(grouped ? "People" : "Groups", "group")}</div>
 ${[...net].map(([id, n]) => `<p class="row">${esc(person(id))}<b>${money(n)}</b></p>`).join("")}<hr>
 ${pay.map(([a, b, n]) => `<p>${esc(person(a))} → ${esc(person(b))} · <b>${money(n)}</b></p>`).join("") || "✓"}
 ${owner() && write() && pay.length ? btn("Record payment", "add:transfer") : ""}</section>
 ${t.lines
   .filter((l) => ["cost", "transfer"].includes(l.kind))
   .sort((a, b) => b.date.localeCompare(a.date))
   .map(row)
   .join("")}${btn("CSV", "csv")}`;
}

function settings(e: Entry) {
  const t = e.trip;
  return `<h2>${tr("People")}</h2>${t.people.map((p, i) => `<div class="row card"><b>${esc(p.name)}</b>${esc(p.group)}${owner() ? btn("›", "person:" + i) : ""}</div>`).join("")}
 <div class="row tools">${owner() ? btn("Add person", "person") + btn("Settings", "config") : ""}${btn("Export", "export")}${btn(e.archived ? "Restore" : "Archive", "archive")}</div>
 ${
   e.role === "owner"
     ? `<h2>${tr("Invite")}</h2><div class="row tools">${btn("Member", "invite:member")}${btn("Viewer", "invite:viewer")}${btn("Reset access", "rotate")}</div>
 <h2>${tr("Devices")}</h2>${e.devices?.map((d) => `<div class="row card">${esc(d.role === "viewer" ? tr("Viewer") : person(d.who))} · ${new Date(d.expires).toLocaleDateString(locale)}${d.role === "owner" ? "" : btn("Revoke", "revoke:" + d.who)}</div>`).join("")}`
     : ""
 }
 <footer>${btn("Remove from this device", "forget", "danger")}</footer>`;
}
function render() {
  if (!current) return home();
  paint(current.trip.theme || suggest(current.trip.place));
  const e = current,
    t = e.trip,
    tasks = t.lines.filter((l) => l.kind === "task");
  const badge =
    e.error ||
    (!navigator.onLine
      ? "Offline"
      : e.queue.length
        ? "Pending"
        : e.role === "local"
          ? "Local"
          : "Synced");
  root.innerHTML =
    header() +
    `<section class="intro"><div class="row">${btn("‹ " + tr("My trips"), "home", "plain")}<span><button class="plain refresh" aria-label="${tr("Refresh")}" data-a="refresh">↻</button>${btn("Settings", "tab:3", "plain")}</span></div><h1>${esc(t.title)}</h1><p>${fmt(t.start)} → ${fmt(t.end)} · ${t.people.length} ${tr("People")}</p>
 <small>${esc(tr(badge))} ${e.queue.length || ""} · ${tr(cached ? "Offline ready" : "Not cached")}</small>
 ${e.error ? btn("Use server copy", "reset") + btn("Export", "export") + btn("Recover", "recover") : ""}</section>
 <nav>${["Itinerary", "Checklist", "Expenses"].map((n, i) => btn(n, "tab:" + i, tab === i ? "active" : "")).join("")}${t.games ? btn("Games", "game") : ""}</nav>
 ${
   tab === 0
     ? schedule(t)
     : tab === 1
       ? `<div class="row tools"><h2>${tasks.filter((l) => l.done).length} / ${tasks.length}</h2>${write() ? btn("+ " + tr("Task"), "add:task", "primary") : ""}</div>${tasks.map(row).join("") || empty()}${t.lines
           .filter((l) => l.kind === "stay")
           .map(row)
           .join("")}`
       : tab === 2
         ? book(t)
         : settings(e)
 }`;
  const strip = document.querySelector(".dates"),
    active = strip?.querySelector<HTMLElement>(".active");
  if (strip && active)
    strip.scrollLeft =
      active.offsetLeft - strip.clientWidth / 2 + active.offsetWidth / 2;
  const w = document.querySelector<HTMLDetailsElement>("#weather");
  if (w)
    w.ontoggle = async () => {
      if (w.open) {
        const p = w.querySelector("p")!,
          key = "weather:" + t.place + date;
        p.textContent = localStorage[key] || "…";
        try {
          const q = await (
            await fetch(
              "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
                encodeURIComponent(t.place.split(",")[0]),
            )
          ).json();
          const { latitude, longitude, name } = q.results[0];
          const a = await (
            await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=temperature_2m_min,temperature_2m_max&timezone=auto&start_date=${date}&end_date=${date}`,
            )
          ).json();
          if (a.daily.temperature_2m_min[0] == null) throw Error();
          p.textContent = localStorage[key] =
            name +
            " · " +
            a.daily.temperature_2m_min[0] +
            " – " +
            a.daily.temperature_2m_max[0] +
            " °C";
        } catch {
          p.textContent = localStorage[key] || "—";
        }
      }
    };
}
function refresh() {
  const e = current;
  if (!e || e.error?.startsWith("Conflict")) return;
  const prev = JSON.stringify(e);
  sync(e, () => {
    if (current === e && !dlg.open && JSON.stringify(e) !== prev) render();
  });
}
function edit(kind: Line["kind"], old?: Line) {
  const e = current!,
    t = e.trip,
    cost = kind === "cost",
    transfer = kind === "transfer";
  const people = t.people.map((p) => [p.id, p.name]);
  const title = {
    cost: "Expense",
    transfer: "Record payment",
    task: "Task",
    activity: "Activity",
    stay: "Stay",
  }[kind];
  const d = old?.date || date;
  let html =
    field("Title", "title", old?.title || (transfer ? tr(title) : "")) +
    field("Date", "date", d, "date");
  if (kind === "activity" || kind === "stay")
    html +=
      field("Place", "place", old?.place, "text", "") +
      (kind === "stay"
        ? field(
            "Check-out",
            "end",
            old?.end ||
              new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10),
            "date",
          )
        : field("Time", "time", old?.time, "time", ""));
  if (kind === "task")
    html += select(
      "Who",
      "owner",
      [["", tr("Everyone")], ...people],
      old?.owner,
    );
  if (cost || transfer) {
    html +=
      select("Paid by", "payer", people, old?.payer || e.who) +
      field(
        "Amount",
        "amount",
        old?.amount,
        "number",
        "min=0 step=any required",
      );
    if (transfer)
      html += select(
        "Recipient",
        "recipient",
        people,
        old?.recipient || people[1]?.[0],
      );
    else
      html +=
        currency("Currency", old?.currency || t.base) +
        `<div id="rate">${field("→ " + t.base, "rate", old?.rate, "number", "min=0 step=any required")}${btn("Fetch rate", "rate")}</div>` +
        select(
          "People",
          "mode",
          [
            ["equal", tr("Split equally")],
            ["weight", tr("Split by shares")],
            ["custom", tr("Custom amounts")],
          ],
          old ? "weight" : "equal",
        ) +
        t.people
          .map(
            (p) =>
              `<div class="row split">${tick(esc(p.name), "pick" + p.id, !old || !!old.weights?.[p.id])}${field("", "w" + p.id, old?.weights?.[p.id] || "1", "number", "min=0 step=any")}</div>`,
          )
          .join("");
  }
  if (old) html += btn("Delete", "delete:" + old.id, "danger");
  form(title, html, async (x) => {
    const l: Line = {
      ...old,
      id: old?.id || uid(),
      kind,
      title: x.title,
      date: x.date,
      time: x.time,
      end: x.end,
      place: x.place,
      owner: x.owner,
    };
    if (cost || transfer) {
      const currency = x.currency || t.base;
      const weights: Record<string, string> = {};
      if (transfer) {
        if (x.payer === x.recipient) throw Error("Check your entries");
        weights[x.recipient] = "1";
      } else
        for (const p of t.people)
          if (x["pick" + p.id])
            weights[p.id] = x.mode === "equal" ? "1" : x["w" + p.id];
      if (
        x.mode === "custom" &&
        !Object.values(weights)
          .reduce((a, v) => a.plus(v), new Decimal(0))
          .equals(x.amount)
      )
        throw Error("Check your entries");
      Object.assign(l, {
        payer: x.payer,
        amount: x.amount,
        currency,
        rate: currency === t.base ? "1" : x.rate,
        weights,
        recipient: x.recipient,
      });
    }
    try {
      valid(l, t);
    } catch {
      throw Error("Check your entries");
    }
    await change(e, l);
    refresh();
  });
  if (cost) {
    const c = el<HTMLSelectElement>("[name=currency]"),
      rate = el<HTMLInputElement>("[name=rate]"),
      mode = el<HTMLSelectElement>("[name=mode]");
    const update = () => {
      el("#rate").hidden = rate.disabled = c.value === t.base;
      document
        .querySelectorAll<HTMLInputElement>(".split input[type=number]")
        .forEach((i) => (i.hidden = mode.value === "equal"));
    };
    c.onchange = () => {
      rate.value = "";
      update();
      if (!rate.disabled) exchange();
    };
    mode.onchange = update;
    update();
  }
}
async function exchange() {
  const c = el<HTMLSelectElement>("[name=currency]"),
    rate = el<HTMLInputElement>("[name=rate]"),
    from = c.value,
    to = current!.trip.base;
  try {
    const result = await (
      await fetch(
        `https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`,
        {
          signal: AbortSignal.timeout(5000),
        },
      )
    ).json();
    if (!result.rates?.[to]) throw Error();
    if (c.value === from && !rate.value) rate.value = result.rates[to];
  } catch {
    el("form small[role]").textContent = tr("Enter a rate manually");
  }
}
async function configure(t: Trip) {
  const e = current!;
  days(t.start, t.end);
  t.lines.forEach((l) => valid(l, t));
  if (e.role === "local") e.trip = t;
  else {
    if (e.queue.length) throw Error("Pending");
    Object.assign(
      e,
      await api({
        op: "settings",
        id: t.id,
        trip: { ...t, lines: [] },
        version: e.version,
      }),
    );
  }
  await persist();
}
function download(csv = false) {
  const t = current!.trip;
  const data = csv
    ? [
        [
          "date",
          "description",
          "payer",
          "currency",
          "amount",
          "rate",
          t.base,
          "participants",
        ],
        ...t.lines
          .filter((l) => l.kind === "cost")
          .map((l) => [
            l.date,
            l.title,
            person(l.payer),
            l.currency!,
            l.amount!,
            l.rate!,
            new Decimal(l.amount!).times(l.rate!).toFixed(precision(t.base)),
            Object.keys(l.weights!).map(person).join(" / "),
          ]),
      ]
        .map((r) =>
          r
            .map(
              (x) =>
                '"' +
                String(x)
                  .replace(/^[=+@\-\t\r]/, "'$&")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n")
    : JSON.stringify(t, null, 2);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = t.title + (csv ? ".csv" : ".json");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function game(mode: string) {
  const ps = current!.trip.people;
  if (mode === "act") {
    const prompts = [
      "Swimming",
      "Making coffee",
      "Missing a flight",
      "Climbing",
      "Cooking",
      "Packing a bag",
    ];
    let i = 0;
    function draw() {
      form(
        "Charades",
        "<h2>" +
          esc(ps[i % ps.length].name) +
          '</h2><button type="button" id="show">' +
          tr("Reveal") +
          "</button>",
      );
      el("#show").onclick = () => {
        el("#show").textContent =
          tr(prompts[i++ % prompts.length]) + " · " + tr("Next");
        el("#show").onclick = draw;
      };
    }
    return draw();
  }
  if (ps.length < 3) {
    dlg.close();
    return toast("3+");
  }
  const words = [
    ["Lake", "Sea"],
    ["Bus", "Train"],
    ["Beach", "Pool"],
    ["Coffee", "Tea"],
  ][Math.floor(Math.random() * 4)];
  if (mode === "spy")
    words[0] = ["Station", "Airport", "Beach", "School"][
      Math.floor(Math.random() * 4)
    ];
  const odd = Math.floor(Math.random() * ps.length);
  let i = 0;
  function turn() {
    form(
      mode === "spy" ? "Secret location" : "Odd one out",
      `<h2>${esc(ps[i].name)}</h2><p>${tr("Pass the phone")}</p><button type="button" id="show">${tr("Reveal")}</button>`,
    );
    el("#show").onclick = () => {
      el("#show").textContent =
        (mode === "spy" && i === odd ? "?" : tr(words[i === odd ? 1 : 0])) +
        " · " +
        tr("Next");
      el("#show").onclick = () => (++i === ps.length ? dlg.close() : turn());
    };
  }
  turn();
}

async function action(a: string) {
  const [cmd, id] = a.split(":");
  if (cmd === "close") {
    dlg.close();
    render();
    return;
  }
  if (cmd === "home") {
    current = undefined;
    localStorage.removeItem("last");
    return home();
  }
  if (cmd === "new") return create();
  if (cmd === "join") return join();
  if (cmd === "sample") return sample();
  if (cmd === "import") {
    form(
      "Import",
      `<label>${tr("Paste the trip from your AI, or choose a file")}<textarea name="text" rows="9" required></textarea></label>${btn("Choose file", "file")}<input hidden type="file" id="file" accept=".json,.txt">`,
      async (x) => {
        let draft;
        try {
          draft = parseTrip(x.text);
        } catch (err) {
          throw /^(Unknown|Check|.*rate to)/.test((err as Error).message)
            ? err
            : Error("This is not valid trip JSON");
        }
        create(draft);
      },
      "Next step",
    );
    el<HTMLInputElement>("#file").onchange = async (ev) => {
      const file = (ev.target as HTMLInputElement).files?.[0];
      if (file)
        el<HTMLTextAreaElement>("[name=text]").value = await file.text();
    };
    return;
  }
  if (cmd === "file") return el("#file").click();
  if (cmd === "open") return enter(trips[+id]);
  if (cmd === "copy") {
    await navigator.clipboard.writeText(el("code").textContent!);
    el("[data-a=copy]").textContent = tr("Copied");
    return;
  }
  if (cmd === "recover")
    return form("Recover", field("Recovery code", "code"), async (x) => {
      const [id, code] = x.code.trim().split(":");
      const old = trips.find((e) => e.trip.id === id);
      const data = await api({ id, code, op: "recover" });
      if (old?.queue.length && old.who === data.who) {
        old.error = "";
        await enter(old);
      } else {
        if (old?.queue.length) throw Error("Pending");
        await receive(data);
      }
    });
  const e = current!,
    t = e.trip,
    l = t.lines.find((x) => x.id === id)!;
  if (cmd === "refresh") {
    if (e.error && e.queue.length) {
      toast(e.error);
      return;
    }
    refresh();
    const reg = await navigator.serviceWorker?.getRegistration();
    if (navigator.onLine)
      try {
        await reg?.update();
      } catch {
        toast("Refresh failed");
      }
    if (reg?.waiting) {
      navigator.serviceWorker.oncontrollerchange = () => location.reload();
      reg.waiting.postMessage("update");
    } else if (navigator.onLine && !e.queue.length) location.reload();
    return;
  }
  if (cmd === "tab") tab = +id;
  if (cmd === "day") date = id;
  if (cmd === "group") grouped = !grouped;
  if (cmd === "add") return edit(id as Line["kind"]);
  if (cmd === "edit") return edit(l.kind, l);
  if (cmd === "rate") return exchange();
  if (cmd === "game")
    return form(
      "Games",
      btn("Odd one out", "odd") +
        btn("Secret location", "spy") +
        btn("Charades", "act"),
    );
  if (["odd", "spy", "act"].includes(cmd)) return game(cmd);
  if (cmd === "toggle" || cmd === "delete") {
    if (cmd === "delete" && !confirm(tr("Are you sure?"))) return;
    await change(
      e,
      { ...l, done: !l.done },
      cmd === "delete" ? "remove" : "put",
    );
    dlg.close();
    refresh();
  }
  if (cmd === "config") {
    form("Settings", info(t) + tick("Games", "games", t.games), async (x) =>
      configure({ ...t, ...x, games: !!x.games }),
    );
    return follow(!!t.theme);
  }
  if (cmd === "person") {
    const p = t.people[+id];
    return form(
      "People",
      field("Name", "name", p?.name) +
        field("Group", "group", p?.group, "text", ""),
      async (x) => {
        const people = t.people.slice();
        if (p) people[+id] = { ...p, name: x.name, group: x.group };
        else people.push({ id: uid(), name: x.name, group: x.group });
        await configure({ ...t, people });
      },
    );
  }
  if (cmd === "invite") {
    const link =
      location.origin +
      "/#join/" +
      t.id +
      "/" +
      (id === "viewer" ? e.viewer : e.member);
    const src = await QRCode.toDataURL(link);
    return form(
      "Invite",
      `<img class="qr" src="${src}" alt="QR"><code>${esc(link)}</code>${btn("Copy", "copy")}`,
    );
  }
  if (cmd === "rotate")
    return form(
      "Reset access",
      pass() + `<p>${tr("Replace invites and revoke all other devices?")}</p>`,
      async (x) => {
        if (e.queue.length) throw Error("Pending");
        Object.assign(e, await api({ id: t.id, op: "rotate", pass: x.pass }));
        await persist();
      },
    );
  if (cmd === "revoke" && confirm(tr("Are you sure?"))) {
    if (e.queue.length) return toast("Pending");
    Object.assign(e, await api({ id: t.id, op: "revoke", who: id }));
    await persist();
  }
  if (cmd === "export" || cmd === "csv") return download(cmd === "csv");
  if (cmd === "reset" && confirm(tr("Are you sure?"))) {
    const data = await api({ id: t.id, op: "read" });
    Object.assign(e, data, { queue: [], error: "" });
    await persist();
  }
  if (cmd === "archive") {
    e.archived = !e.archived;
    await persist();
  }
  if (cmd === "forget" && confirm(tr("Are you sure?"))) {
    if (e.queue.length) return toast("Pending");
    if (e.role !== "local") {
      try {
        await api({ id: t.id, op: "logout" });
      } catch (err) {
        if ((err as Error).message !== "Access denied") throw err;
      }
    }
    trips.splice(trips.indexOf(e), 1);
    await persist();
    return action("home");
  }
  render();
}
document.onclick = (ev) => {
  const a = (ev.target as Element).closest<HTMLElement>("[data-a]")?.dataset.a;
  if (a) action(a).catch((err) => toast(err.message));
};
document.onchange = async (ev) => {
  const target = ev.target as HTMLInputElement;
  if (target.id === "language") {
    localStorage.language = target.value;
    location.reload();
  }
};
if (/MicroMessenger/i.test(navigator.userAgent))
  root.textContent = tr("Use a browser outside WeChat");
else {
  addEventListener("hashchange", () => {
    if (location.hash.startsWith("#join/")) location.reload();
  });
  if (location.hash.startsWith("#join/")) {
    const entry = trips.find((e) => e.trip.id === location.hash.split("/")[1]);
    if (entry) await enter(entry);
    else {
      current = undefined;
      join(location.href);
    }
  }
  render();
  refresh();
  addEventListener("online", () => {
    render();
    refresh();
  });
  addEventListener("offline", render);
  document.onvisibilitychange = () => {
    if (!document.hidden) refresh();
  };
  setInterval(() => {
    if (!document.hidden && !dlg.open) refresh();
  }, 20000);
  if (import.meta.env.PROD && "serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then(async () => {
        cached = !!(await caches.match("/"));
        if (!dlg.open) render();
      })
      .catch(() => toast("Not cached"));
  }
  if (
    !localStorage.hint &&
    matchMedia("(max-width: 700px)").matches &&
    !matchMedia("(display-mode: standalone)").matches
  ) {
    localStorage.hint = "1";
    setTimeout(() => {
      if (!dlg.open)
        toast("Add to Home Screen from the browser menu for quick access.");
    }, 1400);
  }
}
