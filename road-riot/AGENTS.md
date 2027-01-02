# Road Riot 3D — Engineering, Performance & UX Standards

Apply these invariants whenever editing `road-riot/`:

## 1. Zero-Lag & Potato/Mid-Range Budgets
- **Hard Bans:** Never enable `transmission` (triggers double-scene render pass), `EffectComposer` / `UnrealBloomPass`, SVG `feTurbulence` overlays, CSS `backdrop-filter: blur(...)`, or external CDN transcoders (`unpkg` KTX2).
- **Tier-Gate Heavy Effects:** Check `this.tierConfig` before allocating lights (`<= 2` global lights on Potato/Mid), shadows, or `PMREMGenerator` (never call `initEnvironmentMap()` when `tierConfig.pmrem` is `false`, and always `.dispose()` any replaced `scene.environment` texture).
- **No Per-Spawn / Per-Frame Churn:** Never call `.clone()` on materials, `new THREE.*Geometry()` / `new THREE.*Material()`, `setInterval()`, or `Array.shift()` inside hot gameplay/spawn/update loops. Use shared geometries/materials, `InstancedMesh`, fixed-size ring buffers, and `requestAnimationFrame`-driven timers.
- **No Mid-Race World Rebuilds:** Never synchronously rebuild highway segments or car models inside `RUNNING` when adapting performance — adjust DPR smoothly (or defer tier swaps to menu/pause) to prevent freeze spikes.
- **Performance Serves Fun (Never Gut Visuals):** Keep `potato` lean (`<= 110` draw calls, `<= 4,500` triangles), but **never** strip out textures, sky gradients, speed cues, or readable car styling just to chase lower numbers.
- **Camera Far Plane vs. Sky/Horizon:** Whenever lowering `cameraFar`, **always** scale `skyMesh` radius (`<= cameraFar * 0.82`) and `sunMesh` distance (`<= cameraFar * 0.78`) so the sky dome and sun are NEVER clipped into a black void.
- **Textured Instancing Only:** When batching buildings, cliffs, or roads into `InstancedMesh`, **always** preserve their painted `CanvasTexture` maps (never replace glowing skyscraper facades with solid dark untextured boxes).
- **Honest Hardware Tier Detection:** Do NOT force all mobile devices or 4-core laptops into `potato`. Reserve `potato` for confirmed weak/software GPUs (`SwiftShader`, `llvmpipe`, old Intel HD/GMA, low-end Mali/Adreno) and `<= 2` GB RAM; default modern phones and laptops to a vibrant `mid` tier with DPR scaling.

## 2. Clean Minimal UI & Mobile-First Controls
- **Controls Default:** Keep mobile steering defaulted to **Left/Right arrow buttons** (`buttons-mode`), with joystick opt-in in Settings. Keep `#mobile-controls` strictly inside `#hud` and hidden (`display: none`) during `MENU`, `GARAGE`, `PAUSED`, and `GAMEOVER`.
- **Safe Areas & Viewport:** Use `100dvh` (not `100vh`), `env(safe-area-inset-*)`, `blur`/`visibilitychange` auto-pause with `touchTracker.resetAll()`, and zero horizontal overflow on `390×844` portrait and `844×390` landscape.
- **Keybind Isolation:** Reserve `KeyF` for Kinetic EMP, `KeyQ` for Spikes, and `KeyE` for Siren in `INTERCEPTOR` mode. Show `SPIKE`/`SIREN` mobile buttons only during `INTERCEPTOR`.
- **Clean HUD & Quick Play:** Keep HUD minimal with a clearly legible Hull/Life bar and compact top toasts. On mobile (`<= 768px`), default the lobby to the clean **Quick Play hero** (`MODES & CARS` toggle + `START RACE`).
- **Truthful Copy & Local-First Policy:** Only advertise features that actually exist in code (no fake `"GLOBAL"` labels for local arrays, no `"KTX2"` or `"missiles"` claims, keep Cloud Sync hidden unless a real backend is requested, and keep AdSense off during clean launch builds). Escape any user-entered handle with `escapeHtml()` before `innerHTML`.

## 3. Asset, Build & Repository Hygiene
- **Zero Dead Media:** Delete duplicate/unreferenced `.glb`, `.ogg`, `.wav`, and `.jpg` files; verify Draco/KTX2 claims by inspecting GLB headers. Keep `road-riot/test/` and `road-riot/tools/` excluded from `site/` in `scripts/build-site.mjs`.
- **Real Remote & Scoped Commits:** Canonical repo remote is `https://github.com/VALIXIS/valixis_games.git`. Stage **only** Road Riot files (`git add -A -- road-riot ...`) and never modify or commit unrelated games (`dead-signal/`, `soul-ember/`).
- **No Desktop Copies:** Never write or copy `.md` plan/report files to the user's Desktop.

## 4. Visual Craft & Player-Feel Standards
- **Atmosphere First:** Every biome must show a visible gradient sky, horizon glow band, distinct skyline silhouettes with lit windows, and grounded buildings/cliffs (no black void sky or floating untextured boxes).
- **Expectation Parity:** The live 3D car in Menu/Garage must look crisp, glossy/rim-lit, and genuinely close in quality to its preview card — never a flat unlit slab next to a photorealistic render.
- **Tactile Game Feel:** Prioritize readable traffic silhouettes, crisp high-speed road flow, juicy near-miss/boost/crash feedback (audio + FOV + subtle shake + sparks), and fair escalating difficulty over raw test-count checklists.
- **Never Declare Victory From Unit Tests Alone:** Passing tests and `0` console errors prove stability, NOT that the game looks good or is fun to play.
