# Brevo marketing rollout

Server environment: BREVO_API_KEY, BREVO_LIST_ID=8 (Website Subscribers), BREVO_MANUAL_LIST_ID=9 (Manual Subscribers), BREVO_SENDER_EMAIL, BREVO_SENDER_NAME, BREVO_REPLY_TO. Secrets stay on Render. The additional server-only BREVO_CAMPAIGNS_ENABLED defaults off intentionally; enable only after validation. Only list #8 is automatically reconciled. Add contacts with documented consent to list #9 manually. Before sending to list #9, explicit website opt-outs and deletion-pending accounts are removed from both lists. Do not manually send from Brevo against an unreconciled list.

Owner dashboard: Marketing > Email campaigns. Drafts, test messages to an explicitly entered address, subscriber reconciliation and campaign reports are available before enabling live sends. Live campaigns are claimed from MongoDB, reconciled at dispatch and submitted to Brevo; they do not rely on a stale future provider-side schedule. A dispatch with an uncertain result is never auto-retried; inspect Brevo and the stored provider ID. A stopped/sleeping Render process may delay queued campaigns.

Validation checklist before production send:
- Run lint, tests, build and browser smoke tests on this exact commit.
- Confirm the authenticated admin status endpoint connects to the both expected lists, sender and Reply-to. No secrets in client responses.
- Register an opted-out test account; verify it is never enrolled. Register an opted-in test account; run sync and verify only its address is added. Check an existing customer without consent remains excluded.
- Opt out in profile and via an actual Brevo unsubscribe link; verify local and provider state after reconciliation. Confirm provider blocklisting is never reset by the app. Provider suppression is conservative; a suppressed contact cannot be automatically re-enrolled even if a user checks the box again.
- Request account deletion and verify list removal; withdrawal must not silently restore marketing consent. Review provider-side retention/deletion for previously synchronized contacts; this release removes list membership rather than globally deleting CRM contacts.
- Create a campaign draft, verify no recipients attached, preview image/buttons/coupon and send a test only to your own controlled mailbox; inspect sender, Reply-to and unsubscribe. Verify reports.
- Verify a controlled campaign with the dedicated list containing only test accounts, check scheduled dispatch/cancellation and failure states. Only then enable BREVO_CAMPAIGNS_ENABLED=true for live traffic. Do not manually send from Brevo against an unreconciled list.

Operational limits: reconciliation fails closed above 500 local eligible records or 1,100 provider list records. A larger audience needs pagination/batching and distributed locking improvements. The worker assumes a single backend instance; check provider API errors/rate limits. A campaign submitted to Brevo is not necessarily delivered. The UI reports provider metrics when available. No email is automatically sent by installation.
