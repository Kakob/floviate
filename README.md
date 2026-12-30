# Floviate

A public guided meditation library, composer, and audio player. Start with **I Got It**, choose three minutes, and experience original narration, cinematic dialogue, visualization, and quiet time. Brown noise and rain are optional and generated locally.

## Run the meditation app

```bash
cd web
npm install
npm run dev
```

Open [http://localhost:3004](http://localhost:3004). Free meditations need no account, Supabase configuration, paid API, or audio download. Press Play to enable browser audio. Initial narration uses the device’s text-to-speech voices; keep the page open and the phone awake while listening.

For a phone on the same Wi-Fi, open `http://YOUR_COMPUTER_LAN_IP:3004` in Safari. `npm run dev` binds to all interfaces. On a Mac, `ipconfig getifaddr en0` commonly returns the Wi-Fi address. Allow local network access if the operating system asks.

```bash
npm test
npm run lint
npm run build
```

[Guided meditation development notes](docs/guided-meditation-mvp.md) explain script authoring, composition, audio behavior, configuration, and the phone verification checklist. Optional resource destinations and account settings are documented in [web/.env.example](web/.env.example). Missing resource links remain unavailable; no payment or subscription is simulated.

## I Got It · Coming Home

Choose **Coming Home** on the **I Got It** library card or setup page, or [open the player locally](http://localhost:3004/coming-home/index.html). The [standalone app](web/public/coming-home/) includes recorded narration, dialogue, ambience and fonts. You can also serve that folder directly with a static HTTP server.

Choose **Relief**, **Joy** or **Belonging**, select **3, 5 or 10 minutes**, then **Begin meditation**. The quick player keeps the last custom mix separate. **Open my last mix** restores the editor draft.

**Record my voice** opens [the recorder](https://app.floviate.com/#record) for the selected session. Follow a timed script or speak freely. Recording needs a secure context (HTTPS or localhost), microphone permission and an open tab. You can also import audio. Review the take, then save the rendered audio in IndexedDB or download a WAV. Short closing notes and individual pieces remain available separately. The player does not upload recordings.

**End with a companion reply** adds an optional prerecorded line. Typed keyword matches take priority. When a compatible browser already has a local audio model installed, it may choose a line using up to twelve seconds of closing audio. Otherwise the player uses the selected feeling and detected pauses, or just the feeling. The review explains the choice. This is a single response with no voice cloning or open-ended generation.

[**Build a conversation**](https://app.floviate.com/#conversation) opens the editor from the first screen, the recorder, or Session pieces. Choose a feeling, record or import up to a minute of your own voice, and tap any prerecorded response to hear and select it. **Play both** auditions the pair. Try the same lines with June, Alex or Wren, or pick from the featured collection. Up to eight exchanges can be reordered or edited. The builder never analyzes what you recorded to make up a reply.

**Write my own** lets you type up to 280 characters and pick a voice and speed. Tap **Hear reply** or the arrows to compare voices before recording. The builder uses only voices the browser identifies as local. No paid service or API key is needed. The words come from you. If no local voice is available, use a prerecorded reply.

Use **Play conversation** in Your mix to listen separately or place the exchanges between pieces of the current meditation. Placement applies to the temporary audio mix only. Saving keeps editable recordings, selected clips or written replies, device voice choices, speed, background and pause settings in this browser’s IndexedDB. Device speech plays live with the audio. Keep the page open. Pausing a spoken line restarts that line on resume. Edit a saved exchange to choose a new voice if its original voice is missing. WAV downloads require prerecorded replies throughout and include personal recordings.

To go deeper, tap **Customize this session**. Under the waveform, open **Session pieces** and pick a three-minute arrangement. Try **Two scenes** with Belonging to hear the story unfold across two connected scenes.

| Arrangement | Guided breath starts | Focus |
| --- | --- | --- |
| Original | 0:15 | The original nine pieces |
| Body release | 0:15 and 1:43 | Feel the weight change hands |
| Two scenes | 0:00, 1:00 and 2:10 | Follow a story through its second scene |
| Quiet pause | 0:00, 0:46, 1:43 and 2:22 | Leave 11 seconds of quiet after the message |

Each starts at 3:00. Move, add or remove pieces to change the arrangement and duration. **Undo** restores the previous mix. **A little different** varies the performance while keeping the arrangement. Some additional stories include read-along text. The audio download omits on-screen-only lines.

Favorites, personal recordings and edits stay in the current browser on the current origin. They do not transfer between the hosted app and a local copy.

### Coming Home checks

Run the [standalone tests](tests/coming-home/) from the repository root with Node.js 22 or newer. The commands after the loop also require FFmpeg.

```bash
for suite in controls playback compose live-edit stories replay placement fades short companion durations conversation-library device-speech speech-timeline; do
  node "tests/coming-home/$suite.cjs" || break
done
node tests/coming-home/durations.cjs --audio
node tests/coming-home/voice-track.cjs
node tests/coming-home/conversation-audio.cjs --all-replies
node tests/coming-home/three-audio.cjs
node tests/coming-home/replay-audio.cjs
node tests/coming-home/fades.cjs --recordings
```

## Flight meditation

[Fly on Floviate](https://app.floviate.com/flight/) or open [Flight meditation locally](http://localhost:3004/coming-home/flight/index.html) with the web dev server running. The Coming Home header and welcome screen also link to the practice.

Choose **Fly with one hand** and calibrate with your palm facing the camera. Bring either edge of your hand closer to turn, your wrist closer to climb or your fingertips closer to dive. Pinch to boost. An arrow helps you move back into view. If your thumb slips out of frame, the visible palm and knuckles can still steer. If the camera loses your hand, a soft cue and an on-screen hint help you return.

Camera steering requires HTTPS or localhost and uses MediaPipe on the device. Camera frames stay in the browser. Choose **Fly with touch** to skip the camera or to test over plain HTTP on a phone.

The three-minute practice has 11 golden rings. Each plays its own note when you fly through it. With sound and ring notes on, reach at least one ring and choose **Play my melody** at the end. Missed rings between hits become rests. You can also continue in free flight or try the ring challenge.

### Flight development

Edit the modules in [the flight directory](web/public/coming-home/flight/). Run `node scripts/build-flight.cjs` from the repository root and commit the generated `guided-flight.js` alongside those edits. The [tracking notices](web/public/coming-home/flight/hand/NOTICES.txt) identify the bundled model and WebAssembly files.

Run these checks from the repository root with Node.js 22 or newer. They use simulated camera frames and audio playback.

```bash
node scripts/build-flight.cjs --check
for suite in tests/coming-home/ig-*.cjs; do
  node "$suite" || exit 1
done
```

## Language of Light

Choose **Compose with light** on the **I Got It** library card or its meditation setup page. With the dev server running, you can also [open the light composer directly](http://localhost:3004/language-of-light/index.html).

1. Press **Play** to try the two-minute study with recorded AI narration, Alex and Sam’s dinner conversation, and rain.
2. Select a cue, then tap a palette color to insert a cue after it. Change the duration, intensity or words in the editor. Use **Listen** to hide the editor.
3. Choose the title to load a 3, 5, 10 or 15 minute version. The longer scores use snapshots of the meditation scripts, rounded to whole seconds. Changed lines and longer versions use device speech when a matching recording is unavailable. Captions still work without speech.
4. Drafts stay in this browser on this origin. Use **Export** to download an editable JSON score or a timed text script. To move a draft from another site, export its JSON there and choose **I Got It → Open a saved score** here.

The [standalone composer](web/public/language-of-light/) runs from Next’s public directory. Its scores and recording offsets live in `score.js` and `takes.js`. Keep recorded lines and their timings together when editing the two-minute preset. The Floviate logo returns to the library.

## Preserved task workspace

The original task-management application and database are preserved behind their existing authenticated routes, including `/today`, `/board`, `/list`, and `/calendar`. They are independent of meditation playback and absent from public navigation. Configure Supabase only if you need the account and task features below.

## Features

- **Kanban Board**: Drag-and-drop cards between status columns (To Do, In Progress, Done, Archived)
- **List View**: Hierarchical list with inline editing, expandable sub-items, and quick-add
- **Calendar View**: Month view with items positioned by due date, drag to reschedule
- **Infinite Nesting**: Any item can contain sub-items (Project > Task > Subtask > ...)
- **Optimistic Updates**: Instant UI feedback with server sync in background
- **Keyboard Shortcuts**: Press `n` to quickly add items

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS
- **State**: Zustand (UI state) + TanStack Query (server state)
- **Backend**: Supabase (PostgreSQL + Auth + RLS)

## Task workspace setup (optional)

### 1. Supabase Setup

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Install Supabase CLI: `npm install -g supabase`
3. Link to your project: `supabase link --project-ref YOUR_PROJECT_REF`
4. Run the database setup:
   ```bash
   supabase db reset
   ```

### 2. Web App Setup

1. Navigate to the web directory: `cd web`
2. Install dependencies: `npm install`
3. Create `.env.local` file:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   ```
4. Run the development server: `npm run dev`
5. Open [http://localhost:3004/sign-in](http://localhost:3004/sign-in)

### 3. First Run

1. Sign in with email magic link or Google OAuth
2. Add your first item using the quick-add input or press `n`
3. Try the different views: Board, List, Calendar
4. Click an item to open the details panel
5. Drag items between columns in Board view or between days in Calendar view

## Project Structure

```
/supabase/
  schema.sql        # Database schema (profiles, items tables)
/web/
  app/
    (tracker)/      # Main app routes
      board/        # Kanban view
      list/         # List view
      calendar/     # Calendar view
    auth/           # Auth callback
    sign-in/        # Sign-in page
  components/
    tracker-layout.tsx  # Main app shell
    item/               # Item components
  lib/
    hooks/          # TanStack Query hooks
    stores/         # Zustand stores
  types/            # TypeScript types
```

## Development

```bash
cd web
npm run dev       # Start dev server
npm run build     # Production build
npm run lint      # Run linter
```

## Database

Two tables with Row Level Security:

- **profiles**: User profile data (linked to Supabase Auth)
- **items**: Tasks/projects with self-referential `parent_id` for infinite nesting

Item statuses: `todo`, `in_progress`, `done`, `archived`
Item priorities: `none`, `low`, `medium`, `high`, `urgent`

## License

MIT
