# AGENTS.md — toddler-smash

Conventions for any AI agent working in this repo. Read this before changing code.
`CLAUDE.md` imports this file. Keep shared project instructions here so Claude,
Codex and other agents receive the same guidance.

## What this is

A browser game for a 2-and-4-year-old. The design constraint that drives every
decision: **the player cannot read, cannot be instructed, and will press
everything.** There is no failure state, no menu they can get stuck in, and no
error they could ever be shown.

Older players can discover optional puzzle tiers within each game. Free play
remains the entry point, and every puzzle has a picture-based return. Hidden
progress is independent per game and lasts only until reload or relaunch.

The second goal is that the repo is pleasant to *prompt at*. Changes should
usually be one file, verified by looking at a screenshot.

The full list of requirements, each with where it lives and how it's checked,
is in [docs/requirements.md](docs/requirements.md). When a request adds or
changes a requirement, update that file in the same change.

## Stack

- **Phaser 3** — scene, input, tween, and texture handling.
- **TypeScript**, strict. `npm run typecheck` must pass.
- **Vite** — dev server and build.
- **Playwright** — headless screenshot verification.
- **Tauri 2** (`src-tauri/`, Rust) — optional desktop wrapper with a native
  keyboard lock. The game itself doesn't depend on it.

## The loop

```bash
npm run dev        # http://127.0.0.1:5173 — hot reload while iterating
npm run typecheck  # fast correctness gate
npm run build      # typecheck + production build
npm run shot       # build output → headless Chromium → shots/*.png
npm run test:updates # cached browser → repeated releases, offline and recovery
npm test           # Vitest unit tests
npm run test:coverage # same, failing below the coverage thresholds (CI runs this)
npm run test:docs  # verify pull request docs and agent guidelines update
npm run test:rust  # desktop keyboard-lock rules (cargo test)
```

`npm run shot` first stalls the game bundle to photograph the loading splash
(`splash.png`, `splash-bedtime.png`, `mobile-splash.png`) and checks it goes
away once the game loads. Then it mashes Smash in Daytime (`latest.png`), taps the child's piano
button and plays it (`piano.png`), scribbles in Drawing (`drawing.png`, and
`drawing-faded.png` 6s later), taps Dance and makes the human dancer move
(`dance.png`), taps Bubbles, really pops a bubble with a click and a key, mashes,
drags and checks popped bubbles return (`bubbles.png`), verifies the top-right **Parents** button ignores quick clicks,
captures a mid-hold progress bar (`parent-button-hold.png`), and opens the
Parents section with a real 3-second click-and-hold (`panel.png`), then
switches to Bedtime + Smash, closes via Escape hold, and mashes again (`bedtime.png`),
then pops Bubbles in Bedtime (`bedtime-bubbles.png`). Then a 390×844
touch phone taps around (`mobile.png`), switches to piano (`mobile-piano.png`),
draws with two fingers (`mobile-drawing.png`), dances (`mobile-dance.png`), pops bubbles with taps and a two-finger sweep (`mobile-bubbles.png`),
opens the Parents section with a 3-second touch-and-hold on the top-right
Parents button (`mobile-panel.png`), and closes it with a real two-finger
corner hold. **Read the screenshots.** A
visual change cannot be verified from a diff. **Mobile element obstruction
verification**: Whenever making visual changes, always verify mobile viewports
(e.g. iPhone 390×844 portrait) using headless screenshots (`mobile*.png`,
`mobile-challenge-*.png`) to confirm that visual elements (mode switcher buttons,
companion dino, level HUD pills, puzzle nodes, scratch cards, discovery tray)
never cover or block one another. All Phaser text objects must use the shared
`textResolution()` helper in `src/textResolution.ts` (at least 3x canvas
resolution) and clean system typography so small labels and explainers remain
razor sharp on high-DPI displays. `src/main.ts` sizes the WebGL canvas backing
store to device pixels while keeping its CSS size and game layout in CSS pixels;
keep the camera zoom and scroll adjustment in sync during resize. The script
exits non-zero if the page logged any console error, so a green run means both
"it looks like this" and "nothing threw."

It also runs `scripts/progression-pass.mjs`: keyboard and touch discovery,
all six authored puzzles and each reward in all five games, plus Bedtime
Piano. Read `challenge-*.png`, `mobile-challenge-*.png` and
`bedtime-challenge-piano-*.png`. That pass checks replay, wrong attempts,
multi-touch rejection, game switching, resize, mood changes, New player and
reload. Assess discovery and the 20–40 second target per tier with actual
child playtesting; screenshots cannot establish engagement or pacing.
Panel hold checks keep the real input down until the panel toggles; the
Smash pass also exercises delayed timer ticks to cover busy CI runners.
Use `observeGame(context)` from `scripts/browser-helpers.mjs` before creating
test pages, then `holdEscape` or `holdForPanel`. A fixed sleep just over three
seconds can release before a delayed timer tick, leaving the panel open and
turning a later R press into New player. Wait for `panel.visible` to change
with a bounded timeout and release held input in `finally`; `holdForPanel` asserts
that the elapsed hold time meets the 3-second hold requirement minus a tolerance
margin. Keep scene observation in browser-test setup rather than adding a production
debug API. Shared TypeScript helpers imported by these Node scripts use
explicit `.ts` paths for runtime imports. The progression pass taps
`layout.perches` for the firefly and `layout.nodes` for puzzle waypoints.

The same run exercises `scripts/animal-pass.mjs`: D/S animal shortcuts,
ordinary mouse and touch encounters, Bedtime styling, held-key repeats,
sustained mashing, pooled sprite recycling and voice retirement. Inspect
`animals-*.png`, `mobile-animals-play.png` and `bedtime-animals-*.png`.

## Architecture

```
src/
  config.ts          all tunable numbers, including moods — try here first
  settings.ts        current mode / mood / corner buttons, saved to localStorage
  audio.ts           WebAudio synth, voice-capped, pentatonic; blip + piano voices
  textures.ts        procedural game shapes and texture setup
  animalTextures.ts  procedural dinosaur/shark faces, footprints and bubbles
  pool.ts            SpritePool + TextPool — the hard caps
  input.ts           logical PlayAction before cosmetic limits; shortcut defense
  gestures.ts        two-finger corner hold (the touch way into the panel)
  switcher.ts        the child's round sub-game buttons, top-right
  switcherLayout.ts  pure top-right Parents button & mode-switcher geometry + safe-area fit (unit-tested)
  parentButton.ts    subtle top-right click/touch-and-hold "Parents" button with wall-clock progress
  parentPanel.ts     the Parents section: tappable buttons, scales to fit
  explainers.ts      pure explainer metadata for all sub-games & levels (unit-tested)
  explainerBanner.ts aesthetic translucent on-screen explainer banner
  explainerBannerLayout.ts pure mobile corridor calculation (unit-tested)
  hints.ts           pure idle hint timing & shake/bounce/arrow math (unit-tested)
  safeArea.ts        notch / home-indicator insets from CSS env()
  splash.ts          loading splash: mood colours + saved-mood script that
                     vite.config.ts injects into index.html; hideSplash
  combo.ts           pure combo tracker, arpeggio and chord helpers (unit-tested)
  desktop.ts         Tauri bridge: isDesktop, quit, keyboard-lock status
  scenes/PlayScene.ts  the only scene
  companion/
    thoughtBubbleLogic.ts  pure matching engine & target generator (unit-tested)
    companionLayout.ts     pure companion position, shared with Bubbles' keep-clear zone (unit-tested)
    thoughtCompanion.ts    presentation: idle bob, backflip, eating, sparkles
  challenges/
    model.ts         session-only per-game discovery and six authored rounds
    layout.ts        shared grid, navigation, hit tests and crossed waypoints
    controller.ts    picture-only puzzles, demonstrations, level indicators, cursor and garden
    rewards.ts       capped, cancellable Piano echo queue
  discovery/
    types.ts         BadgeId (6 badges), ScratchCardId, definitions
    scratchModel.ts  pure ScratchGrid coverage math & ScratchCardModel playlist
    albumModel.ts    pure AlbumModel badge collection & RainbowRun detector
    illustrations.ts original procedural cards and scratch cover
    scratchScenes.ts new card compositions using local, licensed SVG art
    scratchCard.ts   mystery scratch card, mask erasure, auto-bloom celebration
    tray.ts          bottom dock, breathing stamp slots, interactive victory dance
  modes/             sub-games
    types.ts         Mode
    index.ts         MODES registry (order = panel number keys)
    smash.ts         the original game: the toy registry below
    piano.ts         rainbow piano, animal faces, scenery + its own toy
    pianoChoralLogic.ts  animal keys, pentatonic harmony (+2), phrase detection
    choralEchoQueue.ts   capped, cancellable 3-note choral response queue
    drawing.ts       finger painting on a slowly fading RenderTexture
    drawingMath.ts   pure stroke / brush / pitch helpers (unit-tested)
    dance.ts         articulated human dancer on a glowing stage
    danceLogic.ts    pure move selection, limb kinematics and poses (unit-tested)
    bubbles.ts       persistent rising bubbles: tap, key (nearest) and drag pops
    bubblesLogic.ts  pure bubble count, radii, hit tests, zones, placement, pitch (unit-tested)
  toys/
    types.ts         SmashEvent, Toy, ToyContext
    index.ts         TOYS registry (Smash's toys) + playSmash
    play.ts          picks a toy for a smash, swallows its errors (unit-tested)
    schemaMath.ts    pure bounce ray, squash/stretch, dust and constellation math (unit-tested)
    letterPop.ts     ] one file per toy
    shapeBurst.ts    ]
    ripple.ts        ]
    critter.ts       ]
    animals.ts       D/S shortcuts and weighted dinosaur/shark reactions
    trajectory.ts    rebounding cosmic orbs with squash-and-stretch
    rotation.ts      spinning pinwheels ejecting centrifugal dust
    connection.ts    elastic threads snapping constellation stars
src-tauri/           desktop app (see "Desktop app" below)
```

### Sub-games and moods

A **sub-game** (`Mode`) decides what a smash does; a **mood** restyles
whichever sub-game is running. They're independent, so Bedtime Piano works
without either knowing about the other.

- Adding a sub-game: create `src/modes/myMode.ts` exporting a `Mode` with its
  own `toys` list, and add it to `MODES`. If it needs something permanently on
  screen (piano keys), build it in `enter` and return a cleanup. `enter` is
  re-run on resize and mood change. A mode that follows a moving finger
  (drawing) also implements `stroke`, which gets un-rate-limited move/end
  events per `pointerId`.

  Registering it gives it its own corner button and panel number key
  automatically. Every sub-game is top-level; never nest one inside another,
  because the child needs to reach each with one tap. Then:
  1. Draw its button icon in `textures.ts` and set `icon`.
  2. Add a pass to `scripts/screenshot.mjs` (bump `MODE_COUNT`) and read it.
     Add the id to `GAME_IDS` in `challenges/model.ts` (use `isGameId` and
     `hasShapeChoices` there instead of `name === 'x' ||` chains) and to
     `GAMES` in `scripts/progression-pass.mjs`. `switcherLayout.ts` keeps five
     buttons at least 48 px across on a 320 px phone; check that a sixth still
     fits before adding one.
  3. Update `docs/grown-ups.md` (key table, Games, corner buttons), the
     README's sub-game list, and `docs/requirements.md`.
  4. Browser and home-screen installs switch automatically after the new
     worker finishes installing. Native desktop apps update silently in the
     background and can be restarted from the grown-up menu (or via tag-triggered
     desktop release builds).
- Adding a mood: copy a block in `CONFIG.moods` and give it a new `panelKey`.
  A mood sets palette, background, tween `timeScale`, spawn rate, and synth
  volume, waveform, note length and octave.

The grown-up panel picks both (number keys for sub-games, mood `panelKey`s).
The child can switch sub-game with the corner buttons, but not mood, so
Bedtime stays Bedtime. Sub-game switching is pointer-only on purpose: a
keyboard shortcut would be mashed constantly. `C` in the panel hides the
buttons.

Bubbles are persistent scenery built in `enter` (so `scene.add` is allowed
there), at depth -60 so they drift behind the companion, tray and switcher. They
fade out before reaching the keep-clear zones in `bubblesLogic.ts`, which read
the companion's position from the shared `companion/companionLayout.ts`, so
moving the companion moves the zone. A popped bubble regrows within about a
second in the lower screen, so a mashed field stays populated; a bubble that
drifts off the top re-enters from the bottom and is skipped by keys and taps
(`isOnScreen`) until its centre is visible. Entering a puzzle refills any
popped bubbles so the dimmed backdrop is never empty.
Every per-press effect (droplets, rings, hopping pictures, baby bubbles, puffs)
still goes through `ctx.pool`. Browser tests find bubbles through
`bubbleStates` in `scripts/browser-helpers.mjs`, not a production debug API.

### Hidden progression

`PlayScene` owns `Progression`; the challenge controller only presents it.
Three successive firefly selections discover a game's entrance. Two puzzles
per tier lead through three tiers, then a creative playground. The center HUD
displays clear level text ("Level One", "Level Two", "Level Three", or
"Playground") rather than small floral stars to avoid shape confusion with
puzzle patterns. Errors reset only the current attempt. A mode switch returns
to free play and preserves that game's discoveries; reload or New player (panel
R) resets all progress. Never persist puzzle state in `settings.ts`.

The pure model holds the authored shape, melody and 3×3 Drawing routes.
Keep recognition there and geometry in `layout.ts`, with unit coverage.
Logical play actions must arrive before cosmetic rate limiting, especially in
Bedtime. Grown-up controls and navigation must not enter the recognizers.
Held-key repeats remain ignored. The controller contains optional errors so
ordinary play continues.

Arrows move a visible cursor; Space/Enter selects; outward arrows at a board
edge reach back/replay; Tab cycles those controls. Backspace or the back
picture immediately returns to free play. Drawing arrows paint adjacent
waypoints, while pointer players tap or trace the same ordered route, including
closure. Puzzle controls do not enable keyboard switching between games.

Optional `Mode` hooks enable a playground, paint a keyboard segment and replay
a Piano note. Toggle powers without rebuilding Drawing's canvas. Smash keeps
at most 24 connected garden stars; Piano schedules one quiet 600 ms echo per
player note with at most four pending and no recursion; Drawing mirrors strokes
and stickers across the canvas's vertical centre. Keep caps and audio settings
in `CONFIG.challenges`. Rebuild presentation on resize or mood change without
resetting earned rounds.

### Adding a new effect — the main extension point

1. Create `src/toys/myToy.ts` exporting a `Toy`.
2. Add it to the `TOYS` array in `src/toys/index.ts`.

That is the whole contract. Don't touch `PlayScene` to add an effect.

```ts
import type { Toy } from './types'

export const myToy: Toy = {
  name: 'myToy',
  weight: 2,              // relative chance in the random rotation
  // match: (e) => e.char === 'Q',   // or claim specific input exclusively
  play(e, ctx) {
    const img = ctx.pool.spawn('star', e.x, e.y)
    img.setTint(ctx.color(e.index))
    ctx.scene.tweens.add({ targets: img, scale: 2, duration: 500 })
    ctx.pool.retire(img, 1200)
    ctx.synth.play(e.index)
  },
}
```

A toy that throws is caught and skipped — the game keeps running. Don't rely on
that; it's a safety net, not a pattern.

## Rules that exist for a reason

Breaking these breaks the actual requirement, so don't "clean them up":

- **Always spawn through `ctx.pool` / `ctx.text`.** Never `scene.add.image` in a
  toy. The pools' hard caps are what keep sustained mashing from leaking memory
  and tanking framerate. Recycling the oldest sprite is intentional.
- **Never `destroy()` a pooled object.** Retire it. Destroyed objects have to be
  reallocated on the next keypress, which is the churn we're avoiding.
- **Keep audio on the pentatonic scale** (`CONFIG.audio.scaleSemitones`). It is
  the reason random mashing sounds musical instead of painful. Adding a note
  outside the scale will make thirty simultaneous presses dissonant. Synth
  methods (`play`, `playArpeggio`, `playWarmChord`, `playCue`) remain strictly
  consonant and scale-derived.
- **The synth's room is not a voice.** `Synth.unlock` routes `master → limiter
  (DynamicsCompressor) → destination` with a feedback-delay send. It holds no
  oscillators, so voice accounting must not touch it. If any of its nodes is
  missing or throws, the synth silently keeps the dry path. Keep `feedback`
  below 0.6 so the tail always dies out.
- **Respect `maxVoices`.** Uncapped oscillators clip into distortion under
  mashing. Even during peak combo celebrations, the warm chord is four voices
  and respects the voice cap.
- **Combo streak and celebration**: Smash rewards fast presses within
  `CONFIG.combo.windowMs` with an ascending arpeggio and a crescendo celebration
  at `maxCombo`. Piano and Drawing keep their own notes, and celebration sprites
  spawn strictly through `ctx.pool`.
- **Ignore `ev.repeat` in keydown.** A held key fires ~30x/sec; a forearm on the
  keyboard should produce one burst per key, then quiet.
- **Call `window.focus()` in `onPointer` (`src/input.ts`).** Calling
  `ev.preventDefault()` on `pointerdown` suppresses the browser's default focus
  transfer, so without `window.focus?.()` clicking back into an embedded iframe
  (such as `janac.me/games/toddler-smash`) leaves keyboard focus outside.
- **No new scenes, menus, or modal states** without a way out that a
  non-reader can find. The Parents section (hold the top-right **Parents** button
  for 3s, hold Escape 3s, or hold the top-left and bottom-right corners 3s on
  touch) is the one exception and it's deliberately hard to reach by accident.
  The top-right Parents button stays visible even when `childCanSwitch` is off,
  hides while `ParentPanel` is open, uses real wall-clock timing for hold progress
  (unaffected by Bedtime `timeScale`), and shares layout math in `switcherLayout.ts`
  so it stays disjoint from `ModeSwitcher`, `#edge-logo`, and puzzle buttons.
- **Draw or synthesize game assets in code.** Scratch-card illustrations may
  use reviewed, licensed SVGs under `src/discovery/art/`. Keep them bundled
  for offline play and record their source and license in `docs/scratch-art.md`.
- **Errors are swallowed globally** (`src/main.ts`). Keep it that way. A stack
  trace on screen is a failure of the core requirement.
- **In the desktop app, the grown-up panel's Q is the only way out.** Window
  close and app exit are refused unless `quit` was called. Don't add another
  exit a child could hit.
- **Every pull request must update docs and agent instructions.** Changes must
  reflect new or altered requirements in `docs/` (`docs/requirements.md` or
  user guides) and agent conventions in `AGENTS.md` (or `CLAUDE.md`). CI gates
  pull requests on `npm run test:docs`.

## Web deploy

Live at https://toddler-smash.netlify.app (Netlify site `toddler-smash`,
config in `netlify.toml`). Merging to `main` deploys automatically through
`.github/workflows/ci.yml` after web checks and both desktop test jobs pass.
The deploy job downloads the web job's tested `dist/` artifact; do not rebuild
it before publishing. Production uploads are serialized, and superseded
commits are skipped. `scripts/verify-deploy.mjs` compares every published file
with the artifact on the canonical site and checks HTML/worker/version headers.
Only Netlify's known invisible promotional HTML comment is ignored in that
comparison; application HTML, JavaScript and service-worker bytes must match.

GitHub Actions uses the encrypted `NETLIFY_AUTH_TOKEN` repository secret and
the `NETLIFY_SITE_ID` repository variable. Keep credentials out of the repo.
To retry a failed upload within the artifact's seven-day retention, rerun the
failed deploy job in Actions. After seven days, rerun the entire workflow.
Verification runs after publication: if it fails, the release may already be
live. Investigate the mismatch before retrying an upload.
If a newer main commit fails CI, the site keeps the previous release; stale
passing commits are skipped. Emergency manual deployment remains available:

```bash
npm run build && netlify deploy --prod --dir dist --no-build
```

### Deployment pitfalls

- Keep `queue: max`, `cancel-in-progress: false`, and the check that `main`
  still points at this commit **inside** the deployment lock. With the default
  single pending slot, an older commit finishing CI late can replace a newer
  waiting deployment, then skip itself as stale, leaving the new release
  unpublished. actionlint 1.7.12 does not recognize `queue`; check GitHub's
  current workflow syntax before removing a supported key to satisfy a linter.
- Netlify sometimes inserts an invisible promotional comment into HTML.
  Changing User-Agent or compression headers does not reliably prevent it.
  `scripts/deploy-html.mjs` accepts only the complete known comment, directly
  after the charset in `index.html`, with only the site UUID varying. Remove
  at most one comment. Keep all other bytes strict; do not broaden the matcher
  to swallow arbitrary markup. Run `node --test scripts/deploy-html.test.mjs`
  when changing this exception.
- Verify the canonical site against the downloaded CI artifact with
  `node scripts/verify-deploy.mjs /path/to/artifact`. In a cached browser,
  observe the app's own periodic checker without forcing a worker update:
  expect the new build ID, one reload and saved settings retained. Fresh
  desktop and phone installs must load that build without an extra reload.
  A successful upload alone does not prove installed players received it.

The site's "Powered by Netlify" badge is turned off
(`built_with_badge_enabled: false`). Keep it off: it's a link floating over
the game, and a toddler will tap it.

The web build is an installable PWA (`vite-plugin-pwa` in `vite.config.ts`):
fullscreen manifest, `public/icon.svg`, and a service worker that precaches
everything so it plays offline. The service worker is registered in
`src/main.ts` only outside the desktop app.

Online browser and home-screen installs check for updates on launch, foreground
return, restored navigation, reconnect, and every 60 seconds while visible.
`webUpdates.ts` registers the worker; `updates.ts` coalesces checks and guards
reloads. Workbox must explicitly set `skipWaiting` and `clientsClaim` because
`injectRegister:false` suppresses this plugin version's auto-update defaults.
The helper's activation callback and native controller-change recovery share
one reload guard; the fallback handles failed installs that Workbox stops
observing. First installation must not reload unnecessarily.

Updates reload during play after the complete worker activates. Settings stay
saved; drawing and session progress reset. Failed downloads and offline starts
keep the last complete cached game, then retry. The grown-up menu's build ID
matches uncached `/version.json`; do not infer a version from the game count.
A subtle 4-character version code (last 4 characters of the latest git commit)
is displayed in a light font on the bottom-right corner of the play area.
After deploying, verify both a fresh browser and an already-cached installation
on the canonical site. Existing old workers get the repair at their next check.

`npm run test:updates` uses the production PWA configuration and registration
code on a stable local origin, without clearing browser storage between
releases. It covers legacy migration, repeated updates, lifecycle triggers,
offline startup, failed precaching, settings retention, and reload-loop
prevention. CI runs it with service workers enabled, alongside gameplay shots.

## Desktop app

`src-tauri/` wraps the same `dist/` build in a borderless, full-screen window
and adds what a browser can't do:

- **Windows** (`lockdown/win.rs`): a low-level keyboard hook swallows the
  Windows keys, the menu key, Alt-Tab/Esc/F4/Space, Ctrl-Esc, Ctrl-Shift-Esc
  and media keys while the game is in front. It also turns off the Sticky /
  Filter / Toggle Keys hotkeys and restores them on quit. Ctrl-Alt-Del and
  Win-L can't be blocked.
- **macOS** (`lockdown/mac.rs`): a CGEventTap strips Cmd/Ctrl/Option/Fn from
  every key and swallows media and system keys. Kiosk presentation options hide
  the Dock and menu bar and disable app switching and Force Quit. Needs the
  Accessibility permission. Until it's granted the app prompts and stays
  escapable, so the grown-up can reach System Settings.

```bash
npm run desktop:dev    # Vite + native window, hot reload
npm run desktop:build  # installers in src-tauri/target/release/bundle/
```

To type-check the Windows code from a Mac:
`rustup target add x86_64-pc-windows-msvc && cd src-tauri && cargo check --target x86_64-pc-windows-msvc`
(the build script needs an `llvm-rc` on PATH).

### Code signing, notarization and releases

Automated signing, notarization, and updater releases run via
`.github/workflows/desktop-release.yml` on version tags (`v*`) or manual
`workflow_dispatch`. PR and CI runs (`ci.yml`) test compilation and packaging
with `--no-sign` without accessing signing credentials. On macOS, Gatekeeper
notarization requires Hardened Runtime with JIT entitlements in
`src-tauri/entitlements.plist`. On Windows, Authenticode signing supports PFX
certificate store import and Microsoft Trusted Signing via
`azure/artifact-signing-action@v1`.

Push runs of `desktop-release.yml` on merge commits failed with no jobs and no
logs after PRs #39 and #40 (undiagnosed as of 2026-11-30); tag (`v*`) and manual
`workflow_dispatch` runs are unaffected. Don't chase it before checking whether
the actual release path works.

## Common requests → where they land

| Request | File |
| --- | --- |
| "slower / floatier / calmer" | `config.ts` → `moods.*.timeScale`, `lifetime` |
| "more things on screen" | `config.ts` → `limits.maxSprites` |
| "more / fewer animal visits" | `config.ts` → `moods.*.animalSpawnWeight` |
| "quieter / different sound" | `config.ts` → `moods.*.audio` |
| "more / less echo, a bigger or darker room" | `config.ts` → `moods.*.audio.room` (`wet`, `delayMs`, `feedback` below 0.6, `toneHz`), `audio.ts` |
| "different colours" | `config.ts` → `moods.*.palette` |
| "bedtime should be darker / slower" | `config.ts` → `moods.bedtime` |
| "a new sub-game" | new file in `src/modes/` |
| "the piano should do X" | `src/modes/piano.ts` |
| "the dancer should do X" | `src/modes/dance.ts`, `src/modes/danceLogic.ts` |
| "bubbles should do X" (count, size, speed, pop effects, golden bubble) | `config.ts` → `bubbles`, `src/modes/bubbles.ts`, `src/modes/bubblesLogic.ts` |
| "thicker brush / drawing fades slower" | `config.ts` → `drawing` |
| "new effect when you press a key" | new file in `src/toys/` |
| "letters should do X" | `src/toys/letterPop.ts` |
| "stop key X doing a browser thing" | `src/input.ts` |
| "the grown-up menu should have X" | `src/parentPanel.ts` + `PlayScene.runPanelAction` |
| "top-right Parents button / hold UI" | `src/switcherLayout.ts`, `src/parentButton.ts`, `src/input.ts` |
| "text explainers / level guide" | `src/explainers.ts`, `src/explainerBanner.ts`, `src/explainerBannerLayout.ts`, `src/parentPanel.ts` |
| "idle hint timing / firefly shake / arrows" | `src/config.ts` → `hints`, `src/hints.ts`, `src/challenges/controller.ts` |
| "looks wrong on a phone" | `safeArea.ts`, `config.ts` → `piano`, then `mobile*.png` |
| "combo / streak feel / celebration" | `config.ts` → `combo`, `PlayScene.ts` |
| "stop key X doing an OS thing" | `src-tauri/src/lockdown/` |
| "code signing / notarization / desktop releases" | `src-tauri/tauri.conf.json`, `.github/workflows/desktop-release.yml`, `docs/desktop.md` |
| "the loading screen / logo should do X" | `index.html` (`#splash` markup and CSS), `config.ts` → `splash`, then `splash*.png` |
| "version code on screen" | `src/scenes/PlayScene.ts`, `src/version.ts`, `vite.config.ts` |
| "check docs and agent rules in PRs" | `scripts/verify-docs.mjs` + `.github/workflows/ci.yml` |

## Testing what actually matters

Unit tests cover pure logic only. Testing tween choreography would be low
value; that's what the screenshots are for. The checks, in order:

1. `npm run build` — types and bundle.
2. `npm test` — Vitest: piano key mapping and key count, drawing stroke /
   brush / pitch maths, the corner-hold gesture, settings parsing and saving,
   toy routing, the loading splash (mood colours match `index.html`, saved
   mood picked, fades on time or on a press), keyboard and pointer input (repeats ignored, browser shortcuts
   swallowed, rate limit, Escape/corner/top-right-button holds), top-right
   non-overlap layout (`switcherLayout.test.ts`), mood config invariants (panel
   keys unique, bedtime calmer than daytime, volume below clipping, pentatonic
   scale), session progression and wrong-answer resets, ordered route closure,
   shared challenge geometry, and capped/cancelled echoes.
   `npm run test:coverage` is the same run with a coverage gate: each logic
   module listed in `vitest.config.ts` must stay at 90% of lines and 85%
   of branches and functions, or CI fails.
   Node test runner suites (`node --test scripts/*.test.mjs`) verify deploy HTML
   normalization, browser hold/rAF assertions, and pull request doc/agent gates.
   On pull requests, `npm run test:docs` verifies that docs and agent instructions
   were updated.
3. `npm run test:rust` — the desktop keyboard-lock rules for both macOS and
   Windows, runnable on any OS.
4. `npm run shot` — renders, and no console errors.
5. Look at the screenshots.

Tests live next to the code (`*.test.ts`) and must not import Phaser, which
needs a browser. If logic worth testing lives in a Phaser file, move it into a
plain module first, as with `modes/pianoLayout.ts`, `modes/drawingMath.ts`
and `toys/play.ts`, and add it to the coverage `include` list in
`vitest.config.ts`. Tests that need `window`, `localStorage` or DOM events
start with `// @vitest-environment happy-dom` (see `input.test.ts`). Native
lock logic belongs in `src-tauri/src/lockdown/rules.rs` for the same reason.

CI (`.github/workflows/ci.yml`) runs all of this. Because the repository is
public and open source (MIT), standard GitHub-hosted runners have unlimited free
minutes. Rust tests and desktop packaging run on real macOS and Windows runners,
which is the only place the Windows code gets compiled for real. Screenshots and
the HTML coverage report are uploaded as artifacts.

If you change mash-tolerance behaviour, raise the key count in
`scripts/screenshot.mjs` and drop the delay to simulate harder mashing.

## More docs

- [docs/requirements.md](docs/requirements.md) — what the game must do, where
  each requirement lives, and how it's checked.
- [docs/grown-ups.md](docs/grown-ups.md) — the parent guide: menu, games,
  moods, prep before playtime, getting the latest version.
- [docs/desktop.md](docs/desktop.md) — desktop install, what's blocked and
  what can't be, troubleshooting, building, how the lock works.
- [docs/playtesting.md](docs/playtesting.md) — observational protocol, rubrics,
  pacing benchmarks, and session logging template for child playtesting (2- and 4-year-olds).
- [docs/feedback.md](docs/feedback.md) — dated playtest observations from real
  sessions with the kids, with a template for adding more.
