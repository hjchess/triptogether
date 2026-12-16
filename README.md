<p align="center">
  <img src="docs/banner.svg" alt="TripTogether — a self-hosted travel planner" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-164d42?style=flat-square" alt="MIT"></a>
  <img src="https://img.shields.io/badge/Node.js-24.8+-164d42?style=flat-square" alt="Node 24.8+">
  <img src="https://img.shields.io/badge/storage-SQLite%20%2F%20PostgreSQL-164d42?style=flat-square" alt="SQLite or PostgreSQL">
  <img src="https://img.shields.io/badge/PWA-offline-164d42?style=flat-square" alt="Offline PWA">
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> · <a href="docs/deploy.md">Self-hosting</a> · <a href="docs/customize.md">Add a language</a> · <a href="README.zh-CN.md">简体中文</a>
</p>

# TripTogether

Plan a trip, share the itinerary and settle expenses with a group. Run it on your own server or keep a trip in one browser. No central account or hosted service is required.

## Why this exists

On a Christmas road trip around New Zealand’s South Island, four friends needed to answer three questions every day. Where are we sleeping tonight? Who booked the next stop? Who owes whom when we get home? The answers had to be available on a phone even on a road with no signal.

TripTogether takes that small travel app and makes the people, dates, destinations and currencies yours to choose.

## Take a look

| Start a trip | Plan the day | Split the bill |
| :---: | :---: | :---: |
| ![Home](docs/welcome.png) | ![Itinerary](docs/plan.png) | ![Balances](docs/costs.png) |

Choose **Explore sample** for a fictional Lisbon trip. All sample edits stay in your browser.

## What you get

- **A daily itinerary.** Add timed stops, open directions and enter a stay once. Its card follows you through check-out.
- **A shared checklist.** Assign a task to one person or leave it open to everyone. See bookings alongside tasks.
- **A travel ledger.** Pick a payer and participants for each expense. Split equally, by shares or by amounts. Save the exchange rate with each entry and review transfers individually or by group.
- **Offline access.** Install the app on a phone, reopen saved trips and queue changes to activities, stays, tasks and expenses.
- **Invitations.** Share a member or read-only link by QR code. Set an optional password. Returning devices use a session for up to 90 days.
- **Language choice.** English on first launch, with Simplified Chinese, Spanish and French available in the header. Each browser remembers its own choice.
- **Optional games.** Pass one phone around for Odd one out, Secret location or Charades. Enable Games in trip settings.

## Quick start

Use Node.js 24.8 or later in the 24.x line and npm.

```sh
git clone https://github.com/hjchess/triptogether.git
cd triptogether
npm ci
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000). Choose **New trip** for a local plan. To let the organizer create shared trips, start the server with a private creation key.

```sh
export CREATE_KEY="$(openssl rand -hex 32)"
npm start
```

Keep a copy of the key in your password manager. Use it only when creating a shared trip. Send friends an invitation from **Settings → Invite**. Save your personal recovery code before closing the dialog.

For Docker Compose, HTTPS, PostgreSQL and backups, see [Deploy](docs/deploy.md).

## How it works

| | Local trip | Shared trip |
| --- | --- | --- |
| Data | Browser IndexedDB | IndexedDB + your server |
| Server storage | None | SQLite by default, optional PostgreSQL |
| Joining | One browser profile | Invite link or QR, optional password |
| Reconnect | Local changes stay local | Queued edits upload and peers refresh |
| Backup | Export JSON | Server backup plus per-trip export |

The service worker keeps the app shell on the device. Once **Offline ready** appears, try reopening in airplane mode before departure. Live weather, exchange quotes and map directions depend on third-party services. You can always enter a rate manually.

## Make it yours

Edit the trip name, dates, members and groups in Settings. Choose the settlement currency at creation. Use the language selector independently of the trip currency. The project ships without real trip records or service credentials.

| Guide | Contents |
| --- | --- |
| [Deployment](docs/deploy.md) | Docker, Node, database options, HTTPS and restore |
| [Customization](docs/customize.md) | Languages, themes, assets and currencies |
| [Architecture](docs/architecture.md) | Sync, authorization, settlement and limitations |
| [Security](SECURITY.md) | Trust model, external services and reporting |
| [Contributing](CONTRIBUTING.md) | Local setup and test commands |

## Release scope

This early version targets small trusted groups. The weather panel uses the trip destination, dates use the device calendar and games use one phone. Multi-device game rooms, per-stop time zones, full translation coverage for system errors and automatic conflict merging are future work.

## License

[MIT](LICENSE) · Contributions and translations welcome.

