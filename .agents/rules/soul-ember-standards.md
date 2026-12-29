---
description: Engineering, anti-lag performance, anti-stuck wave invariants, branding, and mobile landscape HUD standards for Soul Ember (soul-ember/).
trigger: model_decision
---

# Soul Ember — Engineering & Launch Standards

1. **Scope Isolation**
   - When the task targets Soul Ember, only inspect, edit, test, and commit `soul-ember/` (and explicitly requested shared build guards such as `scripts/build-site.mjs`). Leave `dead-signal/`, `road-riot/`, `sitemap.xml`, and other arcade games untouched.
   - Always use `npm run test:soul-ember` and `npm run build:soul-ember` (root `npm test` runs unrelated game checks).

2. **Clean Bundle & Service Worker Budget**
   - Keep `emptyOutDir: true` and `sourcemap: false` in `soul-ember/vite.config.js` so stale hashed bundles and `.map` files never accumulate in `soul-ember/dist/assets/`.
   - Keep `sw.js` `PRECACHE_URLS` small (`<= 8` entries, strictly under the `2.00 MB` budget guard in `scripts/build-site.mjs`).
   - Prefer optimized WebP/quantized PNG art (`<= 260 KB` per hero/social image) and remove replaced assets from both `public/` and `dist/`.

3. **Calm, Zero-Lag Browser Rendering (Potato / Mid-End PC Target)**
   - Never allocate `new THREE.MeshBasicMaterial` or `new THREE.MeshStandardMaterial` per dynamic entity (zones, bolts, sparks, loot); cache and reuse shared materials.
   - Prune and dispose unused `InstancedMesh` entries in `this.batches` on biome transitions/resets so GPU buffers never accumulate across worlds.
   - Track `renderer.info.memory.geometries` alongside `batches`, `textures`, and `materials` in QA — steady-state round-trips back to World 1 must not creep upward.
   - Keep dynamic enemies full-color everywhere (never gray out distant enemies in other rooms).
   - Default to calm `auto` quality (`dpr 1.0`, no shadows, one-way DRS on sustained severe lag); reserve extra effects/shadows for explicit `high` mode.
   - Never write `innerHTML` or mutate DOM `style.top`/`style.left` every frame for HUD/damage numbers; diff HUD state before DOM writes and animate floating numbers via CSS `transform: translate3d(...)`.

4. **Anti-Stuck Wave, Boss & Zone Invariants**
   - Keep **one** single source of truth for unranked wave → pre-boss story → boss → post-boss story → Forge → next world transitions. Keep the deterministic `115s` boss timer strictly gated behind `this.ranked` so it never hijacks unranked wave mode or breaks ranked tests.
   - Tag non-wave spawns (Vault trials, boss adds) so they never inflate `waveKilled`, break `maxAlive`, or finish waves prematurely.
   - Never blindly `splice(0, ...)` persistent world zones (`gravityWell`, boss singularities) when enforcing zone caps; evict expired or lowest-priority temporary zones first.
   - Purge enemy windup warnings when their owner dies or a boss shifts phase, and ensure waves cannot stall on an unreachable last enemy.
   - **Honest Objectives & Rewards:** Bounties, quests, and HUD callouts must only target enemies/affixes that can actually spawn in the current wave and unlock tier, and any advertised `rewardGold` (Daily/Weekly/bounty) must be paid out in `settle()` or claim handlers.

5. **Branding, Zero Emojis & Input Safety**
   - Standardize title, metadata, telemetry, and logo artwork on **Soul Ember — The Last Light** (never `"SURVIVORS"`).
   - Zero Unicode emojis in `soul-ember/src/rebuild/main.js` and `soul-ember/index.html`.
   - Maintain clear hero armor/silhouette contrast against neutral stone pedestals (contact shadow + lifted metal roughness/albedo).
   - In modal `Escape` handlers on `document`, call `e.stopPropagation()` so closing an in-game shrine/info modal never bubbles to `window` in `input.js` and triggers Pause.

6. **Mobile Landscape HUD (`pointer: coarse` / `max-height: 520px`)**
   - Icon-only circular inline-SVG buttons (`.btn-label` hidden with `display: none !important`).
   - Ultra-slim bottom-center vitals (`height: 4px`, `width <= 200px`).
   - When a modal is open on short landscape screens, anchor `#toast` to the top edge so it never covers modal actions or footers.
   - Remove legacy `?v=16` query params when directing users to test live URLs.
