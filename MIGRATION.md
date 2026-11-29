# Jame Bouquets account migration

The code in this repository is prepared for the new hosting accounts. Creating
these resources does not switch the public website. Environment settings and
the final domain/webhook cutover are still required.

| Component | New destination |
| --- | --- |
| GitHub | https://github.com/jamebouquets/jame_bouquets |
| Vercel project | `jame_bouquets` in `jamebouquets-9182` |
| Render service | https://dashboard.render.com/web/srv-dc67afmq1p3s73d0udk0 |
| Backend origin | https://jame-bouquets.onrender.com |
| Public website after cutover | https://jamebouquets.in |

MongoDB Atlas, its database name, Cloudinary, and existing stored media remain
in their original accounts. Do not import, reset, seed, or rename the database.
The default database name remains `jerrysgarden`; preserve the old service's
explicit `MONGODB_DB_NAME` if it uses a different value. Cloudinary upload folders
and stored image URLs are deliberately preserved.

## Copy settings manually

Copy the old Render service's environment settings directly into the new Render
dashboard. Keep secret values out of GitHub, frontend variables, and chat.
Preserve all configured variables, including:

- `MONGODB_URI` and `MONGODB_DB_NAME`.
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- `AUTH_SECRET`, `ADMIN_EMAIL`, existing password/password-hash and TOTP settings.
  Keep the original values; changing the hosting account email does not require
  changing the website's owner credentials.
- AgentMail, any SMTP settings, shipping provider tokens, pickup details,
  webhook secrets, delivery PIN codes, and other business settings.

On the **new Render service**, set `NODE_ENV=production`, `NODE_VERSION=24`, and
keep `ALLOW_DATABASE_MAINTENANCE=false`. While both backends exist, keep
`SHADOWFAX_RECONCILIATION_ENABLED=false` and `SHADOWFAX_DISPATCH_ENABLED=false`
on the new service. The reconciliation flag defaults to disabled in this code,
even when a courier token is copied. This prevents automatic duplicate polling;
it does not make the application read-only. Manual orders, edits, uploads, and
other authenticated actions still affect the shared database/storage.

Set `FRONTEND_URL` on Render to the actual new Vercel frontend origin plus
`https://jamebouquets.in,https://www.jamebouquets.in` (comma-separated, no paths).
Use the assigned Vercel URL, not a guessed hostname. Keep any existing required
origins. If Atlas restricts incoming IPs, allow the new Render service's outbound
addresses in the existing Atlas project.

On **Vercel**, connect this repository's `main` branch to the new project, use
Vite, build command `npm run build`, output directory `dist`, and Node.js 24.
Set `VITE_API_URL=https://jame-bouquets.onrender.com` and
`BACKEND_URL=https://jame-bouquets.onrender.com` for the intended deployment
environments, then rebuild. These are public origin URLs, not credentials.
`vercel.json` explicitly routes blog, collection, about, and sitemap requests
to this same new Render origin. Changing an environment variable alone does
not change those rewrite destinations.

The homepage function uses its packaged `dist/index.html`; it no longer falls
back to fetching the old production site's HTML and incompatible asset paths.

## Verify before switching traffic

1. Deploy the new Render service with the copied settings. Check its health
   endpoint and logs for database, authentication, media, and mail readiness.
2. Deploy the new Vercel project. Verify catalogue, product pages, blog,
   collections, sitemaps, images, owner/customer sign-in, and profile loading.
   Use read-only checks first because both backends share live data.
3. Keep the current domain and old services active until the new deployment is
   verified. This repository update does not transfer the domain or DNS.
4. At the planned cutover, attach the public domain to the new Vercel project
   and restore the old service's dispatch-enable value on the new backend.
   Update Shadowfax callbacks to the new backend's
   `/api/webhooks/shadowfax` and `/api/webhooks/shadowfax/staging`, retaining the
   corresponding existing secrets. Confirm delivery of callbacks before
   retiring the old endpoint.
5. Enable `SHADOWFAX_RECONCILIATION_ENABLED=true` on the new backend only after
   the old backend has stopped polling. The old code does not understand this
   new flag: setting it to false on the old service alone will not stop it.
   Until the old service can be stopped safely, leave polling with that service.

Existing browser sessions may require sign-in again because the backend's
cookie hostname changes. Keeping `AUTH_SECRET` preserves signing compatibility,
but cannot transfer cookies between Render hostnames.

If verification fails, keep traffic on the original deployment. After cutover,
rollback also requires restoring domain routing and ensuring only one backend
polls shipments; retain the old resources and settings until migration is stable.

## Local validation (no live credentials needed)

```bash
npm install --include=dev
npm run lint
node --import tsx --test tests/*.test.ts
npm run build
```

Render build command: `npm install --include=dev && npm run build`.
Render start command: `npm start`. Keep the root directory empty.
