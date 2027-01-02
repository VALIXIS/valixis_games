---
name: road-riot-release-qa
description: >-
  Verifies Road Riot 3D changes on Windows PowerShell 5.1: syntax checks, unit tests,
  site build hygiene (SW hash, excluded tools/test, no dead assets), headless Chrome
  CDP Potato/4x-CPU benchmark (draw calls, triangles, geometry/texture leaks), and
  desktop/mobile screenshot checks. Use after any Road Riot 3D performance, visual,
  UI, control, audio, or launch change.
---

# Road Riot 3D Release & Zero-Lag QA Runbook

## Environment (Windows PowerShell 5.1)
- Never use bash `&&`, `||`, or `rg`. Use `; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }` and `Select-String`.
- Canonical remote: `https://github.com/VALIXIS/valixis_games.git`.

## Steps
1. **Syntax & Unit Tests**
   ```powershell
   Get-ChildItem road-riot/js/*.js,road-riot/sw.js | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
   npm run test:road-riot
   ```
   Require `0` failures and `0` skipped tests.
2. **Production Build & Deploy Hygiene**
   ```powershell
   npm run build
   ```
   Verify `site/road-riot/`:
   - Excludes `test/`, `tools/`, and deleted assets (`.wav`, `.ogg`, duplicate `.glb`).
   - Contains `manifest.json`, `js/shareCard.js`, and build-hashed `sw.js` (excluding unused `shop.js`/`shop.css` from precache).
3. **Live Headless Chrome CDP Benchmark & Screenshots**
   Run against a local Node HTTP server using SwiftShader WebGL + `Emulation.setCPUThrottlingRate: 4`:
   - **Auto-detected default tier** AND **Potato tier**: verify `errors: []`, `failedLocalUrls: []`, sky/sun NOT clipped (`skyRadius < cameraFar`), and **zero unbounded growth** in `renderer.info.memory.geometries`/`textures` across 10 biome switches (`midnight` -> `canyon` -> `neotokyo` -> `arctic`) + restart loop.
   - **Player-Eye Visual & Feel Audit** (critique EVERY screenshot harshly as a first-time player):
     - Is the **sky vibrant** (not pitch black)? Is the sun/horizon visible?
     - Do **buildings have lit windows** and sit grounded on the horizon (no floating dark slabs)?
     - Does the **live 3D car** look worthy of the Menu preview card (highlights, rims, lamps, proportions)?
     - Are **traffic cars, coins, ramps, and boost pads** instantly recognizable at 250+ KM/H?
     - Do steering, braking, drifting, Nitro, crashes, and near-misses feel **exciting and responsive**?
   - **Visual screenshots** (open and inspect every PNG with `read_file`):
     - Desktop `1280×720`: Menu (`?challenge=1500&name=TestRival`), active run, Game Over (verify all 4 share buttons sit **above the fold** with zero scroll).
     - Mobile portrait `390×844` & landscape `844×390`: Quick Play hero (`#mobile-controls` hidden), active run (Left/Right arrows, zero overlap/clipping, `INTERCEPTOR` shows `SPIKE`/`SIREN` + `EMP=KeyF`), Game Over (`scrollWidth <= innerWidth`).
4. **Scoped Commit (When Requested)**
   Verify `git diff --name-only` touches only intended Road Riot paths (never `dead-signal/` or `soul-ember/`), fetch `origin/main` first, and push only after checks pass.
