# Requirements

What the game must do, why, where it's implemented, and how it's checked.
When a change would break one of these, the requirement wins. When a new
request adds or changes one, update this file in the same change.

## Players

Two children, aged 2 and 4. They can't read, can't be given instructions,
and will press, tap and lean on everything. A grown-up sets the game up and
is the only person who changes settings.

## Core

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| C1 | Any key, tap or click does something visible and audible. | `input.ts`, `toys/`, `modes/` | screenshots |
| C2 | Free play is always available. Optional hidden puzzle tiers have no failure state, game over, dialog, timer, or text the child must read. | `PlayScene.ts` (the only scene), `challenges/` | review, progression screenshots |
| C3 | Nothing the child can do shows an error or stops the game. Errors are swallowed. | `main.ts`, `toys/play.ts` | `play.test.ts` (a throwing toy is skipped), `npm run shot` fails on any console error |
| C4 | Sustained mashing doesn't slow down, leak memory or distort audio. Sprites, text and voices are hard-capped; held keys fire once. The master output passes through a gentle limiter (DynamicsCompressor), so stacked notes and the room tail cannot clip. | `pool.ts`, `audio.ts` (`maxVoices`, limiter), `input.ts` (`ev.repeat`) | `input.test.ts` (repeats ignored, rate limit), `audio.test.ts` (routing, dry fallback), screenshots under mashing |
| C5 | Random input sounds musical: every note is on the pentatonic scale. | `audio.ts`, `CONFIG.audio` | `config.test.ts` |
| C6 | No image or audio files. Everything is drawn or synthesized in code, so it can all be read and changed. Bundler icons are the only exception. | `textures.ts`, `audio.ts` | review |
| C7 | While the game loads, a cute animated "Toddler Smash" logo and spinner show, in the saved mood's colours so Bedtime never flashes bright. It never blocks a press: a press makes the logo bounce, and once the game is ready a press skips straight to it. It fades by itself after at least a second. | `index.html` (`#splash`), `splash.ts`, `vite.config.ts` | `splash.test.ts`, `splash.png`, `splash-bedtime.png`, `mobile-splash.png` (and `npm run shot` checks it goes away) |
| C8 | A small, static, colourful Toddler Smash logo stays centred along the top edge during loading, every game and puzzle, the grown-up panel and full screen. It respects safe areas, sits above the game buttons, passes taps through to play, and immediately follows the current mood. | `index.html` (`#edge-logo`), `PlayScene.applyMood`, `main.ts` (fullscreen target) | desktop, mobile, splash, panel and challenge screenshots; browser layout, resize, fullscreen and input checks |
| C9 | A soft procedural thought-bubble companion in the top-left corner gently displays pictorial requests (shapes or animals in Smash, notes or animals in Piano, colours in Drawing, shapes or colours in Dance and Bubbles). Matching triggers a joyful backflip, eats the icon, and drops pooled sparkles and a pentatonic chime; ignoring it carries zero penalty or timer and peacefully auto-cycles. The companion never intercepts grown-up touch corner holds and hides during puzzle tiers and the grown-up panel. | `companion/thoughtCompanion.ts`, `companion/thoughtBubbleLogic.ts`, `textures.ts`, `PlayScene.ts` | `thoughtBubbleLogic.test.ts`, companion screenshots |
| C10 | Aesthetic, crisp high-resolution text explainers for every sub-game, tier, and level display clear goals without requiring reading to play, passing taps through so no child is trapped; dynamic viewport layout keeps the full banner clear of switcher buttons, companion dino, puzzle nodes, and discovery tray, hiding it when a short screen has no safe corridor. All Phaser text uses at least 3x canvas resolution, and the WebGL canvas backing store tracks device pixels while CSS/game coordinates remain viewport-sized, keeping labels sharp on high-DPI screens. The grown-up menu includes a dedicated Level Guide (G) and on-screen toggle (E). | `explainers.ts`, `explainerBanner.ts`, `explainerBannerLayout.ts`, `parentPanel.ts`, `PlayScene.ts`, `textResolution.ts`, `main.ts` | `explainers.test.ts`, `explainerBannerLayout.test.ts`, mobile & desktop screenshots, high-DPI mobile emulation |

## Sub-games

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| G1 | Several sub-games, one running at a time: **Smash**, **Piano**, **Drawing**, **Dance**, **Bubbles**. | `modes/` | screenshots |
| G2 | Piano: rainbow keys; the same input always plays the same key; 10 keys on wide screens, 5 to 8 on phones so keys stay finger-sized. | `modes/piano.ts`, `pianoLayout.ts` | `pianoLayout.test.ts`, `piano.png`, `mobile-piano.png` |
| G3 | Drawing: drag to paint with several fingers at once; keys stamp stickers; old drawing fades, so the screen never fills and nothing needs clearing. | `modes/drawing.ts`, `drawingMath.ts` | `drawingMath.test.ts`, `drawing*.png`, `mobile-drawing.png` |
| G4 | **Every sub-game has its own round button** in the top-right corner cleanly below the Parents hold button that the child can tap (sized responsively on narrow phone screens so all buttons fit cleanly; unselected buttons draw slightly smaller but never under a 48 px circle). Sub-games are never nested inside each other. | `switcher.ts`, `switcherLayout.ts` (one button per entry in `MODES`) | `switcherLayout.test.ts`, screenshots |
| G5 | The child switches sub-games only by tapping those buttons, never by a key, so mashing can't flip games. The grown-up can hide the buttons. | `PlayScene.handleSmash`, panel `C` | review |
| G6 | Smash includes friendly dinosaurs and sharks in the random tap/click rotation (balanced via mood-configurable spawn weights in `CONFIG.moods` so they delight without overcrowding shapes and critters). D always summons a dinosaur and S a shark, alongside the pressed letter. Animals stomp, hop or swim with footprints or bubbles and quiet synthesized voices (including mobile-friendly harmonic overtones for low stomps); Bedtime uses softer colours and slower motion. All effects share the existing sprite and voice caps. | `toys/animals.ts`, `animalTextures.ts`, `audio.ts`, `pool.ts`, `config.ts` | animal keyboard/touch/Bedtime screenshots and mash checks |
| G6a | Smash includes dedicated motor schema toys aligned with early childhood physical development: Trajectory (rebounding cosmic orbs with squash-and-stretch and woody bounce pop), Rotation (celestial pinwheels ejecting centrifugal sparkle dust), and Connection (constellation snapping with elastic luminous threads). All toys share existing sprite pool caps, pentatonic tuning, and voice limits. | `toys/trajectory.ts`, `toys/rotation.ts`, `toys/connection.ts`, `toys/schemaMath.ts`, `textures.ts`, `audio.ts` | unit tests, screenshots under mashing |
| G7 | Smash rewards fast presses. Presses within 900 ms of each other climb a pentatonic arpeggio (C, D, E, G, A, C). The sixth press celebrates with big rings, a shimmer of stars and dots and a warm chord, then the streak starts over. Piano and Drawing keep their own notes, and the streak resets on a game or mood change and when the grown-up panel opens. Celebration sprites come from the sprite pool and the chord is four voices, so the caps still hold. | `combo.ts`, `CONFIG.combo`, `PlayScene.handleSmash` / `celebrateCombo`, `audio.ts` (`playArpeggio`, `playWarmChord`), `toys/` | `combo.test.ts`, `audio.test.ts`, `config.test.ts`, `latest.png` |
| G8 | Drawing includes a progressive scratch-off unmasking card with 13 scenes (10 using bundled illustrations and three drawn in code) covered by an erasable pearlescent mask. Scribbling clears the mask; reaching 75% coverage reveals the full picture with a pentatonic fanfare and pooled stars. Eligible cards award a badge. The playlist advances after a pause and wraps after the last card. Session-only state rebuilds cleanly from cleared cells on resize or mood change. | `discovery/scratchCard.ts`, `discovery/scratchModel.ts`, `discovery/illustrations.ts`, `discovery/scratchScenes.ts`, `modes/drawing.ts`, `drawingMath.ts` | unit tests, `drawing*.png`, `mobile-drawing.png` |
| G9 | A visual sticker album dock displays discovered animated stamp badges (dinosaur, shark, rainbow, and scratch-off cards). Empty slots are faint discs that never intercept input; unlocked badges are breathing stamps. Tapping an unlocked badge runs a victory dance to the screen center with its synthesized voice and stars, returning cleanly or cancelling on a second tap. Session-only, reset on reload or grown-up panel R. Positioned above piano keys in Piano mode and along bottom edge elsewhere. | `discovery/tray.ts`, `discovery/albumModel.ts`, `scenes/PlayScene.ts` | unit tests, screenshots across all games |
| G10 | Piano keys feature friendly procedural animal faces (frog, kitten, bird, puppy). In free play, playing a 3-note melodic phrase prompts the animals to sing back the melody in call-and-response choral harmony (+2 pentatonic scale degrees) using a dual-sine vocal synth voice. Subsequent player notes immediately cancel pending echoes. | `modes/piano.ts`, `modes/pianoChoralLogic.ts`, `modes/choralEchoQueue.ts`, `animalTextures.ts`, `audio.ts` | `pianoChoralLogic.test.ts`, `choralEchoQueue.test.ts`, `audio.test.ts`, `piano.png`, `piano-choral.png` |
| G11 | Dance features an articulated procedural human dancer standing on a glowing dance floor stage. Any key press, tap, or drag triggers expressive dance moves (`jump`, `disco`, `spin`, `wave`, `clap`, `robot`, `kick`, `boogie`) with forward-kinematics limbs, pentatonic dance notes, glowing stage tiles, and pooled burst effects; dragging leans and reaches toward the pointer. Motion and palette soften in Bedtime. | `modes/dance.ts`, `modes/danceLogic.ts`, `textures.ts` | `danceLogic.test.ts`, `dance.png`, `mobile-dance.png` |
| G12 | Bubbles gives a toddler persistent targets that a finger and a mashed keyboard can both hit. About 10 big translucent bubbles float up and sway (about 6 on a phone, fewer in Bedtime, slower with the mood's motion and tween time scale), each with a picture inside and a radius of at least 44 px. A tap pops the bubble under it (hit radius 1.25x); any key pops the bubble nearest that key's on-screen position, or blows a pooled puff there when every bubble is respawning; a drag pops every bubble the stroke sweeps through, per finger. A miss ripples, plays a soft note and wobbles the nearest bubble, so every press does something (C1). Pops use pooled droplets, a ring, the picture hopping out, and a pentatonic note that is lower for bigger bubbles. At most one golden bubble (about 1 respawn in 8) gives a larger pooled star shower and a warm chord. Popped bubbles regrow within about a second in the lower screen, so mashing never empties the field (a bubble that drifts off the top re-enters from the bottom and cannot be popped or nudged until its centre is on screen, so a key never pops an invisible bubble, and starting a puzzle refills any popped bubbles so the dimmed backdrop is never empty); bubbles fade out before reaching the top-right switcher row, the top-left companion and the top-centre logo, and never take taps from the switcher, tray or puzzle controls. Held keys fire once (C4). Puzzles reuse the shape kinds, the playground adds three pooled baby bubbles per pop, and a puzzle dims and pauses the bubbles. | `modes/bubbles.ts`, `modes/bubblesLogic.ts`, `companion/companionLayout.ts`, `CONFIG.bubbles`, `textures.ts` | `bubblesLogic.test.ts`, `config.test.ts`, `bubbles.png`, `bedtime-bubbles.png`, `mobile-bubbles.png`, `challenge-bubbles-*.png` |

## Hidden progression

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| H1 | Each game starts in free play. Selecting a firefly at three successive locations reveals its entrance; unrelated input breaks the trail. Once discovered, selecting the entrance reopens it. | `challenges/controller.ts`, `model.ts` | `model.test.ts`, progression screenshots, `docs/playtesting.md` |
| H2 | Each game has three optional tiers with two distinct authored puzzles per tier. Success advances immediately; errors restart only the current attempt. No automatic increase based on elapsed time or total presses. | `challenges/model.ts` | `model.test.ts`, all six rounds in `scripts/progression-pass.mjs`, `docs/playtesting.md` |
| H3 | Smash, Dance and Bubbles progress from silhouette matching to alternating patterns to remembering three shapes; Piano copies two, three, then four notes; Drawing follows straight, bent, then closed routes on a shared 3×3 grid. | `challenges/model.ts`, `controller.ts` | model tests, keyboard and touch progression passes, `docs/playtesting.md` |
| H4 | Every entrance, puzzle, replay, reward and return control supports keyboard, mouse and touch. Arrows move a visible cursor; Space/Enter selects. Drawing arrows paint adjacent grid segments. Outward arrows at the board edge reach picture controls; Tab cycles controls. Held keys remain quiet. | `input.ts`, `challenges/controller.ts`, `layout.ts` | input/layout tests, progression passes |
| H5 | Picture demonstrations animate and sound; replay restarts the demonstration, and play can interrupt it. A back picture or Backspace returns immediately to free play. | `challenges/controller.ts` | progression passes, screenshots, `docs/playtesting.md` |
| H6 | Solving six rounds earns a creative power: Smash connects at most 24 garden stars, recycling the oldest; Piano adds one quiet pentatonic echo after 600 ms with at most four pending echoes and no recursive echoes; Drawing mirrors rainbow strokes and stickers across the canvas centre; Dance brings two synchronized backup dancers onto the stage; Bubbles releases three pooled baby bubbles per pop. | `challenges/controller.ts`, `rewards.ts`, `modes/piano.ts`, `modes/drawing.ts`, `modes/dance.ts`, `modes/bubbles.ts`, `CONFIG.challenges` | reward tests, playground screenshots, `docs/playtesting.md` |
| H7 | Discoveries and completed rounds are independent per game and live only in the current launch. Switching games returns to free play while retaining discoveries; resize and mood changes retain progress. No account or saved progress. | `PlayScene.ts`, `challenges/model.ts` | model tests, switch/resize/mood/reload progression checks |
| H8 | Logical puzzle input arrives before cosmetic throttling, including Bedtime. Unrelated key mashing and simultaneous Drawing fingers cannot accumulate partial solutions. Drawing requires the ordered route, including closure. | `input.ts`, `challenges/controller.ts`, `model.ts` | input/model tests, Bedtime and multi-touch progression checks |
| H9 | Animated idle hints help show what to do without text: if the firefly is not pressed for 5 seconds, it shakes and bounces every few seconds with an animated pointing arrow and glow ring; inside puzzles, after 5 seconds of inactivity post-demo, the next target element bounces with a pointing arrow (or a gliding arrow along the next Drawing segment), scaled gentler in Bedtime. | `hints.ts`, `challenges/controller.ts`, `config.ts` (`hints`) | `hints.test.ts`, progression screenshots |

The pacing target is about 20–40 seconds per tier for a child who understands
the puzzle, with no required waiting. Child playtesting must assess discovery,
challenge and pacing; automated checks establish control behaviour only.
See [docs/playtesting.md](playtesting.md) for the observational protocol,
developmental rubrics, pacing benchmarks, and session logging template.

## Moods

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| M1 | **Daytime** (default): bright, clear and calm, never overstimulating or flashing. | `CONFIG.moods.daytime` | `latest.png` |
| M2 | **Bedtime**: dark sky, pastels, slower motion, fewer things on screen, quieter and lower notes, with a longer, darker, slightly wetter room tail (`audio.room`) that is still quieter overall. Every mood has a soft room: a small feedback-delay send on the synth (`wet`, `delayMs`, `feedback` below 0.6, `toneHz`) that is ramped smoothly on a mood change and falls back to the dry path where the nodes are missing. Sounds swell in softly (80 ms attack vs 12 ms) with almost no overtone, shapes launch slower, spin less, bounce softly and linger longer, and the combo celebration spreads and fades more gently. | `CONFIG.moods.bedtime` (`audio`, `motion`, `decay`), `audio.ts`, `toys/` | `config.test.ts` (calmer than daytime, room invariants), `audio.test.ts` (room routing, mood ramp, dry fallback), `bedtime.png` |
| M3 | A mood applies to every sub-game. Only the grown-up can change it, so Bedtime stays Bedtime. | `PlayScene.applyMood` | review |

## Grown-up controls

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| P1 | One **Parents section**, hard to reach by accident: click or tap and hold the subtle top-right **Parents** button for 3 seconds (shows live wall-clock progress; quick taps briefly cue "Hold 3s" without opening, stays visible even when child game buttons are hidden, and hides while the Parents section is open), hold Escape for 3 seconds, or on touch hold the top-left and bottom-right corners for 3 seconds. | `input.ts`, `gestures.ts`, `parentButton.ts`, `switcherLayout.ts` | `gestures.test.ts`, `input.test.ts`, `switcherLayout.test.ts`, `parent-button-hold.png`, `panel.png`, `mobile-panel.png` |
| P2 | The Parents section picks the sub-game, mood, whether the child's buttons show, and full screen (plus Quit in the desktop app). Every option is a tappable button; on a keyboard, number keys pick the game and letters do the rest. | `parentPanel.ts`, `PlayScene.runPanelAction` | screenshots |
| P3 | Choices are remembered between sessions. | `settings.ts` | `settings.test.ts` |
| P4 | New player (R in the menu) resets discoveries and puzzle progress for every game without relaunching or changing saved settings. | `parentPanel.ts`, `PlayScene.runPanelAction` | model tests, progression pass |

## Platforms

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| W1 | Plays in a desktop browser. Browser shortcuts that don't need a modifier (F5, Tab, Space, quick-find, right-click) are swallowed. | `input.ts` | `input.test.ts` |
| W2 | Plays on phones and tablets: touch, notch-safe layout, readable sizes, no pinch-zoom or scroll. | `safeArea.ts`, `index.html` | `mobile*.png` |
| W3 | Can be added to the home screen and plays full screen and offline. | `vite.config.ts` (PWA) | review |
| W4 | Online browser and home-screen players automatically update after a complete release installs. Check on launch, foreground return, restored navigation, reconnect, and every 60 seconds while visible. Reload once per release, including during play; preserve grown-up settings, reset session progress and drawing. Offline or failed downloads retain the last complete game and retry later. | `webUpdates.ts`, `updates.ts`, `vite.config.ts` | `updates.test.ts`, `npm run test:updates` (legacy migration, repeated releases, lifecycle checks, failed downloads, offline startup, no reload loops) |
| W6 | Each production build has a unique ID, shown in the grown-up panel and published through uncached `/version.json`. A subtle version code (last 4 characters of git commit SHA) is displayed in a light font on the bottom-right corner of the screen. HTML and the service worker revalidate; fingerprinted assets stay immutable. | `vite.config.ts`, `src/scenes/PlayScene.ts`, `parentPanel.ts`, `netlify.toml` | upgrade checks, panel screenshots, live header/build verification |
| W5 | Publicly hosted at https://toddler-smash.netlify.app with no floating badge or link over the game. | `netlify.toml`, Netlify site settings | manual |
| W7 | Every merge to main automatically deploys the tested web artifact after web, macOS and Windows CI pass. Pull requests never publish. Serialize uploads and skip superseded commits so older CI runs cannot overwrite a newer release. Check the canonical site's published bytes and cache headers; failed verification fails the deploy job. | `.github/workflows/ci.yml`, `scripts/verify-deploy.mjs`, GitHub Actions deployment secret/variable | workflow lint, successful main deployment and live artifact comparison |
| D1 | A Windows and Mac desktop app that a toddler can't leave: blocks the Windows and menu keys, Alt-Tab, Cmd-Q, Cmd-Tab, Spotlight, media keys and similar. Asking for the Mac Accessibility permission is acceptable. | `src-tauri/` | `npm run test:rust`, CI on macOS and Windows |
| D2 | In the desktop app, the grown-up menu's Quit is the only way out. | `src-tauri/src/lib.rs` | review |
| D3 | In the desktop app, updates download silently in the background without popups or interruptions during play. When ready, the grown-up menu shows an update option and releases native keyboard locks before restarting into the new release. | `src/desktopUpdates.ts`, `src-tauri/src/lib.rs`, `tauri.conf.json` | `desktopUpdates.test.ts`, `npm run test:coverage` |
| D4 | Desktop release bundles are configured for automated signing and notarization: Apple Developer ID Application signing and Apple notarization on macOS (`.dmg`), and Authenticode signing with RFC 3161 timestamping on Windows (`.msi` and `.exe`). Unsigned builds validate gracefully in CI without secrets. | `src-tauri/tauri.conf.json`, `src-tauri/entitlements.plist`, `gon.json`, `.github/workflows/desktop-release.yml` | CI desktop matrix build, `docs/desktop.md` |

## Process & Documentation

| # | Requirement | Where | Checked by |
| --- | --- | --- | --- |
| P5 | Every pull request must update both documentation (`docs/` or `README.md`) and agent instructions (`AGENTS.md` or `CLAUDE.md`). CI verifies these updates before merging. | `scripts/verify-docs.mjs`, `.github/workflows/ci.yml` | `scripts/verify-docs.test.mjs`, `npm run test:docs` on PRs |
| P6 | Public open-source repository licensed under MIT. CI runs all test suites and multi-platform desktop matrix builds (Ubuntu, macOS, Windows) on GitHub-hosted public runners with no private account minute limits. | `LICENSE`, `package.json`, `.github/workflows/ci.yml` | license check, CI runs |

## Out of scope

- Blocking what no app can block: Ctrl-Alt-Del, Win-L, the power button,
  and touchpad gestures handled by the OS. The guide explains how to turn
  those off.
- Locking a phone or tablet to the app. Use Guided Access (iOS) or App
  pinning (Android).
- Accounts, scores, saved progress, ads, or online activity beyond loading the
  game. Hidden puzzle progress is session-only.
