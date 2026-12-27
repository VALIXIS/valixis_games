---
trigger: always_on
---

# VALIXIS Games Arcade Design Standards

Follow these invariants whenever creating or updating any game in `valixis_games`:

1. **Single-Frame Viewport Fit (No Scrolling to Play)**
   - Size `<main>`, `.layout`, boards, grids, and canvases with `100dvh`-relative bounds (`min(92vw, calc(100dvh - ...))`) so the entire playable board and its controls fit inside one viewport frame at both desktop (`1280×800`) and compact (`862×722`) sizes.

2. **Mandatory Win / Lose Pop-ups (`ValixisShell.showResult`)**
   - Every game must display a clear Win or Lose pop-up on completion or failure:
     - **Win:** `NEXT LEVEL →` (or `PLAY AGAIN` / `NEXT ROUND →`) + `EXIT`
     - **Lose:** `RETRY LEVEL` (or `RETRY` / `RETRY ROUND`) + `EXIT`
   - Clicking `EXIT` navigates directly to `../` (Arcade home), and returning to `index.html` must skip `#portal-loader` (`valixis_portal_booted`).

3. **Match Setup & Clean AI Naming (`ValixisShell.init({ setup })`)**
   - Single-player games start immediately after dismissing `#vxInfoModal`.
   - Multiplayer / AI-capable games open `#vxSetupModal` after `#vxInfoPlay` with:
     - **Number of Players** (`2`, `3`, `4`, or `2–6` as applicable)
     - **Opponent / AI Count** labeled `HUMAN ONLY` (0 AI), `AI` (1 AI — never `0 AI` or `1 AI`), `2 AI`, `3 AI`, etc.
     - **In-game AI Name:** `AI` when 1 AI is selected; `AI 1`, `AI 2`, `AI 3` when 2+ AIs are selected
     - **AI Difficulty:** `BASIC`, `MEDIUM`, `HARD`

4. **Multiplayer Turn Flow & Card / Board UX**
   - **No redundant turn prompts:** Never require "End Turn" or "Pass Device / Show Cards" confirmation clicks; auto-advance turns and use a brief non-blocking turn pop-up (`~0.9s`) when helpful.
   - **Card games:** Use vivid neon palettes, separate **Scores** and **Opponent Deck** boxes at the top (opponent card backs sized to match player cards), flying card animations between hand/deck/discard, 2-second penalty pop-ups (e.g. Forgot UNO +2), and an idle hint after ~8.5s.
   - **Dice & Pieces:** Use realistic **dotted SVG dice** (`ValixisShell.dieSVG`) instead of numbered square boxes, and **custom SVG artwork** (never emojis) for cards, coins, and chess pieces.

5. **Portal & Build Registration**
   - Every new game must have an icon in `assets/icons/<game-id>.svg` and be registered in `index.html` (with updated filter counts), `sitemap.xml`, `scripts/build-site.mjs`, and `GAME_THEMES` in `assets/js/valixis-arcade-shell.js`.
