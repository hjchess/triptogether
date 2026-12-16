# Deploy

TripTogether is a static page plus one function, `api/trip.mjs`, backed by PostgreSQL. The button and the script in the [README](../README.md#deploy-it) both set up all of it on Vercel with a Neon database.

## Settings

| Variable | Purpose |
| --- | --- |
| `CREATE_KEY` | Passphrase required to create a shared trip. Use at least 16 characters. Changing it does not affect existing trips. |
| `DATABASE_URL` or `POSTGRES_URL` | PostgreSQL connection. Database integrations set this for you. |

The table is created on first use. If the app says **Database unavailable**, check that the database is connected to the project, then redeploy. The function log shows the reason.

## Use Supabase instead

1. Import this repository into Vercel and set `CREATE_KEY`.
2. Connect a Supabase project from the Storage tab, or set `DATABASE_URL` to the **Transaction pooler** string from Supabase.
3. Redeploy.

Supabase pauses free projects after about a week with little activity, and you have to resume them by hand. Neon wakes up by itself, which suits a trip planned months ahead. That is why Neon is the default.

## Update

- **Deployed with the button:** Vercel made a copy of this repository in your GitHub account. Pull the changes into that copy and Vercel redeploys it.
- **Deployed with the script:** run `git pull`, then `node scripts/deploy.mjs`.

Trips stay in the database either way.

## Use your own domain

In Vercel open the project, go to **Settings → Domains** and add the domain. Use that address from then on, because saved trips and sign-ins belong to the address they were opened at.

## Back up

**Settings → Export** saves a trip as JSON, which **Import** can read. It contains no access codes. Use your database provider's backups for everything else.
