# Jame Bouquets

A premium handmade-gift storefront with product catalogue, custom-event enquiries,
contact-first checkout, an owner operations workspace, and order-based customer insights.

## Develop locally

Requires Node.js 24+ and a MongoDB Atlas database.

```bash
npm install
npm run lint
npm run build
npm run dev
```

Configure server secrets in Render (or a local, uncommitted `.env`). Configure
`VITE_API_URL` for the frontend in Vercel, and `FRONTEND_URL=https://jamebouquets.vercel.app`
on Render. Never commit credentials, secret keys, customer data or database URIs.

## Account migration

The new repository targets `https://jame-bouquets.onrender.com`. Follow
[MIGRATION.md](MIGRATION.md) when copying environment settings and preparing
the eventual domain switch. MongoDB and Cloudinary stay in their existing accounts.

## Render deployment

Render service: **Web Service**, runtime **Node**, branch **main**.

- **Build command:** `npm install --include=dev && npm run build`
- **Start command:** `npm start`
- **Node:** use Node.js 24 (for example, `NODE_VERSION=24` on Render).
- **Root directory:** repository root (leave blank unless your service uses a separate app directory).
- **Environment:** `NODE_ENV=production`, `MONGODB_URI`, `AUTH_SECRET`, `ADMIN_EMAIL`, and configured admin password credentials; plus mail/Cloudinary secrets when enabled.

**Do not use `npm ci` for the moment.** The old lockfile was inconsistent
with `package.json` (it omitted the MongoDB dependency), so it was removed.
A fresh `package-lock.json` should be regenerated and committed after a
successful clean install. On a development computer, run `npm install` and
commit the resulting lockfile, then `npm ci` will become safe again.

The server is built to `dist/server.mjs` (ES module). An older Render
start command such as `node dist/server.cjs` will no longer work.

If a deployment fails, inspect **Render → Logs / Events** and find the first
installation, TypeScript, build, or runtime error. Out-of-memory, service
suspension and paid-plan/resource limits cannot be confirmed from source code.

## Owner security

The dashboard uses a short-lived, signed, HttpOnly session cookie; owner-only
API authorization; rate-limited sign-in; permitted-origin request checks; and
read-only database diagnostics. The customer analytics section is restricted
to authenticated owners.

**Required server variables**
- `ADMIN_EMAIL`: owner login email
- `AUTH_SECRET`: high-entropy random key. Rotating this invalidates all sessions
- `ADMIN_PASSWORD_SCRYPT`: recommended salted scrypt password hash (see below)
- `MONGODB_URI`: server-side database connection
- Cloudinary credentials for logo and product image uploads

**Optional stronger protection**
- `ADMIN_TOTP_SECRET`: base32 secret for an authenticator app (6-digit, 30-second TOTP).
  If configured, both owner login paths require a valid app-generated code.
  Generate the secret securely and enroll it in the authenticator app before
  setting it on Render. Store recovery material offline. Losing the secret and
  authenticator access requires a secure environment-level recovery by the owner.
- `ADMIN_PASSWORD`: backward-compatible legacy password. Once
  `ADMIN_PASSWORD_SCRYPT` has been tested, remove `ADMIN_PASSWORD` from Render.
- `ALLOW_DATABASE_MAINTENANCE`: defaults to disabled in production. Only
  temporarily set to `true` during controlled maintenance; restore the default
  immediately afterward.

Generate a salted hash **locally**, replacing the example password with your
own long unique password. Do not paste your password into chat or store it in
GitHub:

```bash
node -e "const c=require('node:crypto');const p=process.env.NEW_ADMIN_PASSWORD;if(!p)throw Error('Set NEW_ADMIN_PASSWORD locally');const salt=c.randomBytes(16);console.log(salt.toString('hex')+':'+c.scryptSync(p,salt,64).toString('hex'))"
```

Set the output as `ADMIN_PASSWORD_SCRYPT` on Render. The example command
reads `NEW_ADMIN_PASSWORD` from your local shell environment; clear it
afterwards. Test owner sign-in before removing the legacy variable.

**Important:** No application can be guaranteed impossible to hack. Enable
multifactor authentication, use unique credentials, keep dependencies updated,
limit MongoDB network access and database permissions, protect your hosting
accounts with MFA, and keep secure backups. The per-instance login limiter is
not a substitute for a managed WAF or distributed rate limiting.

## Owner workspace

Sign in as owner using the normal customer sign-in form (plus an authenticator
code if enabled). Use **Customer insights** to see recorded-order segments:
- **Needs follow-up:** any order placed or pending
- **Priority:** repeat buyers (3+ delivered orders), or 2+ delivered orders
  and top-quartile completed order value when there is enough data
- **Re-engage:** last order more than 60 days ago
- **New:** no delivered orders
- **Regular:** other returning buyers

These are operational segments derived from order history, not behavioral
tracking. Order values are not verified receipts or payment totals. Custom
order ranges are estimates and are not treated as revenue.

Go to **Settings → Brand identity** to upload a logo and edit the business
display name. The name always appears beside the logo in header and footer.
The change takes effect after saving the settings.

## Shadowfax delivery tracking

Production POST: /api/webhooks/shadowfax. Staging POST: /api/webhooks/shadowfax/staging. Register the respective HTTPS Render URLs with Forward Logistics in Shadowfax360. Use independent random secrets (32 characters minimum) in Render's SHADOWFAX_WEBHOOK_SECRET and SHADOWFAX_STAGING_WEBHOOK_SECRET. Configure the corresponding callback header as Authorization: Token <secret> (Bearer <secret> is also accepted). Never use the outbound API token as the webhook secret. Generate each locally with node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))".

Ask Shadowfax to configure JSON callback keys awb_number, client_order_id, status_id, last_updated (ISO date-time, IST if no offset), and optionally estimatedDeliveryDate. No rider contact, OTP, signature or customer data is stored from callbacks. Only existing AWBs for the correct carrier and environment are updated. Undated/unknown events are reconciled through the tracking API. Set SHADOWFAX_RECONCILIATION_ENABLED=true only on the sole active polling backend. It defaults to disabled in this repository during migration. Existing SHADOWFAX_API_TOKEN and SHADOWFAX_ENV are used for reconciliation that updates stored tracking state; optional SHADOWFAX_STAGING_API_TOKEN enables staging reconciliation while production is active. Active shipments are checked in bounded batches, at least 15 minutes between requests per shipment when the server is running. A sleeping Render service cannot poll. Delivery does not verify COD remittance or change prepaid payment status. Test staging with a dedicated test shipment before production registration.

## Refund reverse pickup (Shadowfax)
Use the admin refund panel to book and refresh reverse pickups. Requires SHADOWFAX_REVERSE_ENABLED=true plus the existing Shadowfax token, environment and registered seller pickup address/contact. Keep the flag disabled until a staging test succeeds using synthetic orders. A booking lock prevents duplicate automatic attempts; ambiguous outcomes require manual reconciliation in Shadowfax360 using the displayed return client ID. Booking is chargeable in production. The tracking refresh is manual and independent of the forward shipment. Refund transfers remain manual. Do not enable production without confirming reverse logistics entitlement and testing successful collection, return, rejection and uncertain responses. No carrier credentials are exposed to the browser.

## Failed delivery / NDR
The admin order panel can request a reattempt for a verified Shadowfax hold on the original forward AWB. Enable SHADOWFAX_NDR_ENABLED=true only after staging tests and confirming API access. The request is locked against duplicate attempts and ambiguous outcomes require portal reconciliation. A second distinct nc/cid event after the reattempt plus a documented owner verification of customer responsibility starts cancellation. na/on_hold are not customer rejection evidence. Use the original shipment RTO/RTS, never a reverse pickup for an undelivered parcel. Refunds and final cancellation follow verified return/loss; no automatic money transfer. Manual reattempt recording is available when API disabled.

## Confirmed parcel loss
Authenticated Shadowfax tracking events with code lost create or reconcile the existing cancellation/refund record atomically, without a return pickup. Verified payments are queued for full manual refund with a 48-hour deadline. Unpaid COD orders are cancelled without charge; stock is not restored for lost goods. Ambiguous payment records are flagged for reconciliation. Existing recorded loss events can be reconciled in the owner order panel. Conflicting claims require manual review. No money or courier compensation is automatically transferred. Test on synthetic staging orders before deployment.

## Private refund payout details
Set REFUND_PAYOUT_ENCRYPTION_KEY to a securely generated base64-encoded 32-byte random key on the backend before deploying the new refund request workflow. Keep the key private, persistent, backed up securely and separate from login secrets; rotating it without migrating encrypted records makes pending payout details unreadable. Customer payout details are encrypted in a separate MongoDB collection, with only a masked summary in order records. Authorised owner access is audited. Customers choose UPI or bank transfer and confirm their destination; bank accounts are entered twice. For automatic or admin-created claims, customers submit details in the order portal. Refund initiation and completion require the current payout version and recipient verification. Completion requires matching amount/method, actual transfer timestamp and transaction reference; no money is sent by the application. Completion attempts to erase encrypted payout records; failed cleanup requires retry and a retention audit. Do not collect OTPs, PINs or passwords. Test synthetic UPI and bank details, permission boundaries and concurrency before enabling production.

## Grievances
Customer Profile > Help & Support and Admin > Grievances use authenticated complaint records, a visible timeline, 48-hour acknowledgement and one-calendar-month resolution targets. New submissions and customer replies notify mail@jamebouquets.in with Reply-To set to the verified account email; admin responses notify the customer. Requires working AgentMail orders inbox configuration and verified delivery to support. Failed/pending email attempts can be retried from the admin panel. A stuck sending state needs manual inbox reconciliation (do not blindly resend). External email replies are not ingested; record them in the panel. Guests can use support email. Evidence is sent by email with the complaint reference, not uploaded to the complaint record. Test permissions, email receipt/replies, deadlines and updates before launch.

## Versioned policy acceptance
All checkout and custom enquiry submissions require explicit age and current terms, privacy and refund acceptance; acceptedAt is generated by the backend. Signup uses the same policy version. The public policy tabs use the version-controlled Terms sections, not saved editor overrides. Update POLICY_VERSION whenever material terms change, retain older versions in Git history, and deploy backend/frontend together. Existing accepted orders keep their historical records; new submissions require the current version. Custom enquiries now require sign-in to securely associate quote acceptance with the account. Repricing clears quote acceptance. Payment verification for unpaid custom orders requires current customer acceptance of the exact quote; older guest orders may need support-assisted reconciliation. This does not implement the QR reveal, payment deadline, success screen or full custom fulfilment workflow. Test old clients and coordinate deployment.

## Selected transactional emails (Issue 8)
Security OTPs continue through AGENTMAIL_INBOX_ID; order emails through AGENTMAIL_ORDERS_INBOX_ID. Standard confirmation is queued when the admin saves Confirmed, not at checkout. Custom confirmation is queued at verified prepayment (Order Placed), never at quotation-only confirmation. Shipped, Delivered, Cancelled, Delivery Failed and verified Refund Completed transitions enqueue at most one email of each type per order. The order record holds the durable event queue; the running backend processes it periodically. Production carrier events are supported, staging carrier events do not trigger mail. No reminders, separate payment acknowledgements, or routine transit notices. Failed provider responses can be retried from admin order details; uncertain or interrupted deliveries require inbox reconciliation to avoid duplicate emails. The queue does not implement a provider-wide daily quota counter or guarantee delivery while Render is asleep. Support inbox notifications use AGENTMAIL_SUPPORT_INBOX_ID; no automatic email to a complaint customer is generated, including retries of legacy customer notices. Staff reply manually from support and save the visible response/status in Grievances. Confirm actual inbox identities and end-to-end email receipt before production. Existing historical orders are not bulk mailed.

## Order invoice (Issue 9)
Customer My orders and authenticated tracking, and admin order details, open a standalone print-friendly A4 document using saved order item prices and totals. Confirmed orders have a commercial invoice, unconfirmed orders an order summary, cancelled orders a cancellation statement; custom enquiries are not invoices before verified payment. Print / Save as PDF uses the browser, not an external PDF service. Unreconciled amounts are blocked rather than fabricated; payment/refund state is labelled and no full refund payout details are included. Display owner/grievance contact Jame, support mail@jamebouquets.in and existing business address. The legal terms retain the previously supplied legal operator name. No GST is collected or GSTIN invented; registration eligibility still needs separate verification. No actual tax exemption is asserted. Product disclosure completeness and genuine reference pricing remain separate audit work.

## Search discovery and indexing
Submit https://jamebouquets.in/sitemap.xml (a sitemap index) to Google Search Console and Bing Webmaster Tools. It references site, product, blog, collection and campaign page sitemaps. Dynamic product entries use current public catalogue IDs, valid modification timestamps and HTTPS cover-image URLs; unpublished campaign/blog pages are excluded by existing routes. Product HTML is served by the Render route through Vercel with unique canonical, title, description, Product and BreadcrumbList JSON-LD and a product-specific non-JavaScript fallback. Keep Vercel and Render deployments in sync; verify valid products return 200, unknown products 404, and database failures 503. Robots allows OAI-SearchBot, Bing and Google and blocks API paths. Private account routes use noindex headers; robots is not an access-control system. Existing IndexNow notifications and public ownership key are retained. No artificial backlinks, fake reviews or extra AI-specific files are generated. Indexing and AI recommendations are not guaranteed. Verify Google Rich Results Test, Search Console sitemap reports, Bing IndexNow reports and actual HTTP responses after deployment. Product feeds/merchant approval require separate verification.
