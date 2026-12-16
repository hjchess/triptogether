# Hosting TripTogether

Use one origin at the root path. The browser and API must share that origin. Use HTTPS outside localhost. No hosted TripTogether instance is required.

## Docker Compose

1. Copy `.env.example` to `.env` and set `CREATE_KEY` to a long random value, for example the output of `openssl rand -hex 32`. Keep it outside version control.
2. Run `docker compose up -d --build`. On the host, visit http://localhost:3000. The port binds to loopback by default.
3. Put a reverse proxy in front of the app. For example, point your domain at the machine and use this Caddy configuration, replacing the example host.

```caddy
travel.example.org {
    reverse_proxy 127.0.0.1:3000
}
```

Keep the named volume mounted at `/data`. For an upgrade, back up data, pull the new source and repeat the build command. Avoid removing the volume.

## Node

Install Node 24.8+ within the 24.x line. Run `npm ci && npm run build`. Export `CREATE_KEY` in the server environment. Run `npm start` or use `node --env-file=.env server/start.mjs` to load the file explicitly. The default port is 3000. SQLite uses `.data/trips.db` under the working directory unless you set `DATA_DIR`.

The organizer enters the server creation key once per new shared trip. Anyone who knows this key can create trips on your server. Changing it does not invalidate current trips. Without the key the server rejects new shared trips. Static hosting of `dist/` alone supports local mode only.

## PostgreSQL and Supabase

Set `DATABASE_URL` to a PostgreSQL URI for a dedicated database role able to create and own the `tt_trips` table. Use a private schema first in that role's search path, with no access for public API roles. The app creates the table and enables row-level security on initialization. The owning role must be able to access its own rows. For Supabase, use a server-side database connection or pooler URI. Keep the URI and database password off the client. TLS certificate verification is enabled by default. Set `PGSSL=disable` only for a trusted local database.

For a serverless deployment on Vercel, import the repository, use the Vite build and `dist` output, select Node 24.x and provide both server variables. The same-origin function lives at `api/trip.mjs`. Use pooled PostgreSQL, never a temporary filesystem. Check a second device can join before relying on this option. The Node + SQLite configuration is the tested reference deployment.

## Backups

Export a trip as JSON from Settings. Importing creates a new local trip with its own ID, without access credentials. CSV exports expense details only. For a full SQLite backup, stop the service and copy the data directory to a protected location. Restore with the service stopped, preserving filesystem permissions. Use regular database backups for PostgreSQL. Full backups include authentication data.

## After installing

Open the app in a regular browser, create a test trip and join from a separate browser profile. Verify the password, an offline edit, reconnection and an export. Add to Home Screen from the browser menu. Open that installed copy online before you leave. If a new service worker is waiting, use the round refresh control after syncing, or close all open copies and reopen.

