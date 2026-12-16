import postgres from "postgres";
import { mkdirSync } from "node:fs";
import { rootCertificates } from "node:tls";
import supabase from "./supabase-ca.mjs";
export async function storage() {
  // Neon sets DATABASE_URL, the Supabase integration sets POSTGRES_URL.
  const uri = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (uri) {
    const url = new URL(uri);
    // The driver would forward these to the server, which can reject them.
    for (const k of ["sslmode", "channel_binding", "supa", "pgbouncer"])
      url.searchParams.delete(k);
    const sql = postgres(url.href, {
      max: 2,
      connect_timeout: 8,
      onnotice: () => {},
      prepare: false,
      ssl:
        process.env.PGSSL === "disable"
          ? false
          : { ca: [...rootCertificates, ...supabase] },
    });
    await sql`create table if not exists tt_trips(id uuid primary key, version integer not null, data jsonb not null)`;
    await sql`alter table tt_trips enable row level security`;
    return {
      read: async (id) => (await sql`select * from tt_trips where id=${id}`)[0],
      write: async (id, v, data) =>
        !!(
          v
            ? await sql`update tt_trips set data=${sql.json(data)},version=version+1 where id=${id} and version=${v}`
            : await sql`insert into tt_trips values(${id},1,${sql.json(data)}) on conflict do nothing`
        ).count,
    };
  }
  if (process.env.VERCEL) throw Error("DATABASE_URL required");
  const { DatabaseSync } = await import("node:sqlite");
  const dir = process.env.DATA_DIR || ".data";
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dir + "/trips.db");
  db.exec(
    "CREATE TABLE IF NOT EXISTS trips(id TEXT PRIMARY KEY, version INTEGER, data TEXT)",
  );
  return {
    read: (id) => {
      let r = db.prepare("SELECT * FROM trips WHERE id=?").get(id);
      if (r) r.data = JSON.parse(r.data);
      return r;
    },
    write: (id, v, d) =>
      !!(
        v
          ? db
              .prepare(
                "UPDATE trips SET data=?,version=version+1 WHERE id=? AND version=?",
              )
              .run(JSON.stringify(d), id, v)
          : db
              .prepare("INSERT OR IGNORE INTO trips VALUES(?,1,?)")
              .run(id, JSON.stringify(d))
      ).changes,
  };
}
