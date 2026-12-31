# Floviate landing page

This directory holds the standalone landing site for the Coming Home player at https://app.floviate.com/. It runs as a separate Vinext application on ChatGPT Sites, with a D1 binding named DB. The player itself is in the Floviate repository under web/public/coming-home and has its own release process. No deployment runs on a GitHub push.

## Development

Use Node 22.13+ and npm ci, then npm run build to generate the worker configuration. If using a copy without the hosting manifest, create .openai/hosting.json with the d1 property set to "DB" and r2 set to null. Only a Sites checkout needs the assigned project_id.

For a new local database, apply the checked-in migration once, then start the app.

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_loose_nehzno.sql
npm run dev
```

## Release 0.5.0

Update the current version and allowed versions in app/page.tsx and app/api/feedback/route.ts together with the player's version links. Keep old versions in both allowed lists for previously opened players. Rebuild and publish both Sites separately. Compare the published player directory against web/public/coming-home after each release. Check the new feedback link, the quick guide and the #conversation and #record shortcuts on a phone.

The landing page previews use existing narration and ambiance from the player. Waveform heights are derived from the three 24-second clips. Voice recordings from listeners stay in their browser. They are included in exported session audio. A conversation with any device speech is playable in the builder and saved locally for editing. WAV downloads require prerecorded replies throughout.

The write-only /api/feedback route accepts a message, category, version and a random submission ID. The private feedback table also records time. Owners can review the table through Sites. Never include feedback rows or recordings in the repository.

## Personalized meditation sessions

The public /sessions form accepts preferred times for one 20-minute, $25 USD call. Apply all pending D1 migrations in order. The owner reviews requests at /sessions/manage using the site’s ChatGPT sign-in. Configure SESSION_OWNER_EMAIL as a private runtime secret matching the hosting owner. Never put the value or a payment credential in source. Missing or unmatched identity denies access. Session times use the guest’s browser time zone and appear in both guest and Chicago time on the desk.

For each available time, create a fresh live Stripe Payment Link on the correct account. Check the product, one-time USD 25 price, quantity 1 and limit of one completed payment. Verify those settings in Stripe before saving the link. Floviate validates the URL format only. Saving holds that time against other offers and creates a private invitation. Send the prepared draft manually. Keep invitation URLs private. Closing in Floviate cannot deactivate a link in Stripe. Disable it in Stripe before releasing a held time.

Check for a successful payment for the guest, link, currency and amount in the Stripe Dashboard. Mark verified only after that check, then add the actual meeting details and send the confirmation. Review the desk for new requests. This version sends no automatic alerts, creates no calendar events and has no Stripe webhooks. An unpaid request never places a hold. If a new time is needed, agree by email and request the new time before offering it.

For synthetic request, authorization, conflict and invitation checks, run node tests/sessions.mjs on Node 22.13 or later after the dependency install. No network calls or real transactions are made.
