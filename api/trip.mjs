import {
  randomUUID,
  randomBytes,
  argon2,
  createHash,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { storage } from "../server/storage.mjs";
import { valid, days } from "../src/model.mjs";
const token = () => randomBytes(32).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const derive = async (pass, salt) =>
  (
    await promisify(argon2)("argon2id", {
      message: pass,
      nonce: salt,
      parallelism: 1,
      tagLength: 32,
      memory: 19456,
      passes: 2,
    })
  ).toString("hex");
const check = (val, status = 400) => {
  if (!val) throw Object.assign(Error(), { status });
};
const uuid = (s) =>
  typeof s === "string" &&
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(s);
let connect;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    check(
      req.method === "POST" &&
        req.headers["x-triptogether"] === "1" &&
        req.headers["content-type"]?.startsWith("application/json"),
      403,
    );
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    const { id, op, pass = "", name } = b;
    check(
      uuid(id) &&
        typeof pass === "string" &&
        pass.length <= 256 &&
        JSON.stringify(b).length < 100000,
    );
    const db = await (connect ??= storage()).catch((err) => {
      connect = undefined;
      console.error("Database unavailable:", err.message);
      throw Object.assign(Error(), { status: 503 });
    });
    const row = await db.read(id),
      now = Date.now();
    let d = row?.data,
      recovery;
    const cookie = "tt_" + id;
    let raw =
      req.headers.cookie
        ?.split(/;\s*/)
        .find((s) => s.startsWith(cookie + "="))
        ?.slice(cookie.length + 1) || "";
    function issue(who, role) {
      raw = token();
      d.sessions.push({
        who,
        role,
        key: hash(raw),
        expires: now + 90 * 86400000,
      });
      res.setHeader(
        "Set-Cookie",
        cookie +
          "=" +
          raw +
          "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=7776000" +
          (req.socket.encrypted ||
          req.headers["x-forwarded-proto"] === "https" ||
          process.env.VERCEL
            ? "; Secure"
            : ""),
      );
    }
    async function password() {
      check(!pass || pass.length >= 8);
      d.salt = token();
      d.password = pass ? await derive(pass, d.salt) : null;
    }
    if (op === "create") {
      check(
        typeof b.trip?.title === "string" &&
          typeof b.trip.place === "string" &&
          Array.isArray(b.trip.people) &&
          Array.isArray(b.trip.lines),
      );
      check(!row, 409);
      check(process.env.CREATE_KEY && b.key === process.env.CREATE_KEY, 403);
      const t = b.trip;
      check(
        t.id === id &&
          t.people.length === 1 &&
          uuid(t.people[0].id) &&
          typeof t.people[0].name === "string" &&
          t.people[0].name.trim() &&
          t.lines.length === 0 &&
          t.title.trim() &&
          days(t.start, t.end).length &&
          /^[A-Z]{3}$/.test(t.base),
      );
      recovery = token();
      d = {
        t,
        owner: t.people[0].id,
        recovery: hash(recovery),
        sessions: [],
        attempts: [],
        member: token(),
        viewer: token(),
      };
      await password();
      issue(d.owner, "owner");
    } else check(d, 404);
    d.sessions = d.sessions.filter((s) => s.expires > now);
    d.codes ??= {};
    // People who have a device. Names added in advance can still be claimed.
    d.joined ??= [d.owner, ...Object.values(d.codes)];
    if (op === "join" || op === "recover") {
      d.attempts = d.attempts.filter((n) => now - n < 60000);
      check(d.attempts.length < 8, 429);
      const recovering = op === "recover";
      const role =
        b.invite === d.member
          ? "member"
          : b.invite === d.viewer
            ? "viewer"
            : null;
      const ok = recovering
        ? !!(hash(b.code || "") === d.recovery || d.codes[hash(b.code || "")])
        : role &&
          (!d.password ||
            timingSafeEqual(
              Buffer.from(d.password),
              Buffer.from(await derive(pass, d.salt)),
            ));
      if (!ok) {
        d.attempts.push(now);
        await db.write(id, row.version, d);
        check(false, 403);
      }
      if (recovering) {
        const restored = d.codes[hash(b.code || "")] || d.owner;
        d.sessions = d.sessions.filter((s) => s.who !== restored);
        issue(restored, restored === d.owner ? "owner" : "member");
      } else {
        check(typeof name === "string" && name.trim() && name.length < 100);
        const known =
          role === "member" &&
          d.t.people.find(
            (p) => p.name.trim().toLowerCase() === name.trim().toLowerCase(),
          );
        const who = known ? known.id : randomUUID();
        if (role === "member") {
          check(!d.joined.includes(who), 422);
          d.joined.push(who);
          recovery = token();
          d.codes[hash(recovery)] = who;
          if (!known)
            d.t.people.push({ id: who, name: name.trim(), group: "" });
        }
        issue(who, role);
      }
    }
    const session = d.sessions.find((s) => s.key === hash(raw));
    check(session, 401);
    const { role, who } = session,
      owner = role === "owner",
      t = d.t;
    if (op === "put" || op === "remove") {
      check(role !== "viewer", 403);
      const l = b.line;
      check(uuid(l.id));
      const old = t.lines.find((x) => x.id === l.id);
      check(!old || old.kind === l.kind, 403);
      check(l.kind !== "transfer" || owner, 403);
      check(owner || !old || old.kind !== "cost" || old.author === who, 403);
      if (!d.ops) d.ops = [];
      if (!d.ops.includes(who + b.request)) {
        check(uuid(b.request));
        check((old?.version || 0) === (l.version || 0), 409);
        t.lines = t.lines.filter((x) => x.id !== l.id);
        if (op === "put") {
          valid(l, t);
          t.lines.push({
            ...l,
            author: old?.author || who,
            version: (old?.version || 0) + 1,
          });
        }
        d.ops.push(who + b.request);
        d.ops = d.ops.slice(-2000);
      }
    } else if (op === "settings") {
      check(owner, 403);
      check(row.version === b.version, 409);
      const x = b.trip;
      check(
        typeof x.title === "string" &&
          typeof x.place === "string" &&
          (x.theme == null || typeof x.theme === "string") &&
          x.people.every(
            (p) => typeof p.group === "string" && typeof p.name === "string",
          ),
      );
      check(
        t.people.every((p) => x.people.some((q) => q.id === p.id)) &&
          x.people.every((p) => uuid(p.id) && p.name.trim()) &&
          new Set(x.people.map((p) => p.id)).size === x.people.length,
      );
      check(x.title.trim() && days(x.start, x.end).length);
      Object.assign(t, {
        people: x.people,
        title: x.title,
        start: x.start,
        end: x.end,
        place: x.place,
        games: x.games,
        theme: x.theme,
      });
      t.lines.forEach((l) => valid(l, t));
    } else if (op === "logout") {
      d.sessions = d.sessions.filter((s) => s !== session);
      res.setHeader(
        "Set-Cookie",
        cookie + "=; Path=/api; Max-Age=0; HttpOnly; SameSite=Strict",
      );
    } else if (op === "rotate") {
      check(owner, 403);
      await password();
      d.codes = {};
      d.sessions = [session];
      d.member = token();
      d.viewer = token();
    } else if (op === "revoke") {
      check(owner, 403);
      for (let k in d.codes) if (d.codes[k] === b.who) delete d.codes[k];
      d.sessions = d.sessions.filter(
        (s) => s.who !== b.who || s.role === "owner",
      );
    } else check(["create", "join", "recover", "read"].includes(op));
    if (op !== "read") check(await db.write(id, row?.version, d), 409);
    res.end(
      JSON.stringify({
        trip: t,
        role,
        who,
        recovery,
        version: (row?.version || 0) + (op === "read" ? 0 : 1),
        ...(owner
          ? {
              member: d.member,
              viewer: d.viewer,
              devices: d.sessions.map((s) => ({
                who: s.who,
                role: s.role,
                expires: s.expires,
              })),
            }
          : {}),
      }),
    );
  } catch (e) {
    res.statusCode = e.status || 400;
    res.end("{}");
  }
}
