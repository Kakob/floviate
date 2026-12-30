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
