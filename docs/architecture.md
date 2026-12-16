# Architecture

## State

`src/app.ts` renders the itinerary, checklist, ledger and settings. `src/store.ts` persists local snapshots and shared trip queues in IndexedDB. The build step creates a versioned service worker for the app shell. Live API responses stay outside its cache. Open a trip online and check it before relying on offline access. Browser storage can be evicted.

## Collaboration

`api/trip.mjs` validates invitations, roles and line changes. Each trip is one versioned document. PostgreSQL stores them in production and SQLite in local development, both with conditional writes. Polling runs in the foreground about every 20 seconds. On reconnect the device sends each queued change in order. The server remembers the most recent 2,000 request IDs per trip to deduplicate retries. A stale line edit is rejected. For a persistent conflict, export your copy first, choose **Use server copy** to discard local edits and manually reapply missing information. Use one active tab per browser profile.

| Role | Capabilities |
| --- | --- |
| Owner | Manage invitations, settings, devices, all entries and repayments |
| Member | Edit plans and tasks, record costs and change the costs they created |
| Viewer | Read all shared data, including expenses |

Local trips have one editor. Archiving is a local view preference. Removing a shared trip from a device logs out that device. It leaves the server document intact. Save the recovery code before removal.

## Money

`src/model.mjs` converts each expense once with decimal arithmetic. It rounds to whole minor units using the currency precision, floors each weighted share and distributes leftover units in stable member ID order. Entering custom amounts uses them as weights after verifying the sum. The ledger credits the payer and debits the participants. Recorded repayments credit the sender and debit the receiver without increasing spending. Grouping aggregates individual balances by group name. Suggested transfers pair negative and positive balances until cleared.

## Limits

Designed for small groups. Trip documents must fit comfortably in memory. The API accepts request bodies below 100,000 characters and the date picker supports up to 3,660 days. Manual travelers represent accounting participants. Someone who joins with the name of a person added in advance takes over that entry. A name can be taken over once, by anyone holding the member link. Rates are latest quotes, not guaranteed historical rates. Some currencies require manual input. A browser can hold only one active identity per trip. No end-to-end encryption, background push or remote wipe.

