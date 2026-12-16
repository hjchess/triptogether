# Security

Use this early release for small groups you trust. Serve it over HTTPS and rate-limit `/api/trip` at your host. Do not post passwords, recovery codes, travel documents, real itineraries or database exports in issues.

- Server-side trip passwords use salted Argon2id. A trip has a rolling failed-attempt counter. A link alone grants its role when no password is set. A member link also lets its holder join as any person who was added in advance and has not joined yet. Share links privately and send passwords separately.
- Server sessions use random tokens in HttpOnly, SameSite cookies for up to 90 days. The database stores session and recovery code hashes. It contains invitation tokens and trip data in readable form.
- Save your recovery code securely. Recovery replaces your existing device session. Reset access replaces both invitation links and invalidates other sessions and member recovery codes. Individual revocation does not disable a previously shared invitation. Rotate access if a link leaks.
- Anyone with access to the browser profile may read downloaded trips. Device revocation stops future server operations but cannot remove offline copies. Use device encryption, lock screens and separate profiles. Clear site data only after syncing and backing up changes.
- Opening weather sends a place name and coordinates to Open-Meteo. Directions open Google Maps with the selected places. Currency requests use Frankfurter. QR codes are generated locally.
- Set a long, private CREATE_KEY. Keep databases outside public directories. Serve the production build only. Do not expose the development server.

Report vulnerabilities privately via GitHub private vulnerability reporting when available. Otherwise request a private contact channel without posting sensitive details.

