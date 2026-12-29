---
name: soul-ember-release-qa
description: >-
  Run Soul Ember unit tests, clean production build, desktop/mobile-landscape
  Playwright QA, detached-worktree push to origin/main, and live service-worker
  verification. Use when verifying, releasing, or deploying changes in soul-ember/.
---

# Soul Ember Release & QA Workflow

## Steps

1. **Test & Build (Soul Ember Only)**
   - Run `npm run test:soul-ember` (all tests must pass; ignore unrelated root `npm test`).
   - Run `npm run build:soul-ember` and verify `soul-ember/dist/assets/` contains only `favicon-*.ico`, `index-*.css`, `index-*.js`, and `three-*.js` (`<= 1 MB` total, zero `.map` files).

2. **Headless Playwright QA (Served from `soul-ember/dist/`)**
   - Start a lightweight Node `http.createServer` serving `soul-ember/dist/` (and falling back to repo root for `/assets/js/valixis-telemetry.js`). Use `page.route()` to return `204` for external origins so software WebGL renders quickly with zero network hangs.
   - **Desktop (`1280×720`)**:
     - Verify logo WebP loads cleanly, `#menu-mute` exists, `0` console/page errors, `0` HTTP `>= 400` responses (including Daily/Weekly tabs).
     - Verify `?seed=4242&hero=grave` shows `#challenge-banner` and spawns `grave` with `seed === 4242`.
     - Move near a shrine (`campfire`/`altar`/`summonStone`), verify `#interact-pill` appears, press `KeyF`, verify modal opens, press `Escape`, verify modal closes **and** `game.state === 'playing'` (no pause trigger).
     - Trigger finish state and verify Share Score & Card + Copy Challenge Link.
   - **Mobile Landscape (`844×390` & `667×375`)**:
     - Verify `.btn-label` computed `display === 'none'`, `#health` bar is `<= 200px × 4px`, zero HUD overlaps, and Forge Gate toast stays clear of footer text.
   - **Perf & Memory Sanity (`getPerfStats()`)**:
     - Warm up each target biome once (accounting for lazy GPU uploads), then cycle back to World 1 and verify `textures`, `materials`, `batches`, and `geometries` stay flat (`0` unexplained upward drift).
   - Inspect every captured screenshot via `read_file` before committing.

3. **Isolated Push (When Other Games Are Dirty)**
   - Run `git fetch origin` (`origin` points to `https://github.com/VALIXIS/valixis_games.git`).
   - If unrelated directories have local edits, create a temporary detached worktree at `origin/main`, mirror `soul-ember` (excluding `node_modules`), stage only `soul-ember` (plus `scripts/build-site.mjs` if edited), commit, push `HEAD:main`, and remove the worktree.
   - After a detached-worktree push, local `git status` still shows `soul-ember/` modified; confirm pushed state with `git log -n 4 --oneline origin/main -- soul-ember` instead of re-committing or discarding local files.

4. **Live Production Check**
   - After ~45s for deploy, fetch `https://games.valixis.tech/soul-ember/`, `/sw.js`, and `/art/soul-ember-title.webp` (with cache-busting query string).
   - Confirm HTML `200`, `sw.js` `PRECACHE_URLS.length <= 8`, updated `CACHE_VERSION`, and logo byte size matches local `dist/art/soul-ember-title.webp`.
