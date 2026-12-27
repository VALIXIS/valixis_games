# Road Riot 3D — Engineering, Performance & UX Standards

Apply these invariants whenever editing `road-riot/`:

## 1. Zero-Lag & Potato/Mid-Range Budgets
- **Hard Bans:** Never enable `transmission` (triggers double-scene render pass), `EffectComposer` / `UnrealBloomPass`, SVG `feTurbulence` overlays, CSS `backdrop-filter: blur(...)`, or external CDN transcoders (`unpkg` KTX2).
- **Tier-Gate Heavy Effects:** Check `this.tierConfig` before allocating lights (`<= 2` global lights on Potato/Mid), shadows, or `PMREMGenerator` (never call `initEnvironmentMap()` when `tierConfig.pmrem` is `false`, and always `.dispose()` any replaced `scene.environment` texture).
- **No Per-Spawn / Per-Frame Churn:** Never call `.clone()` on materials, `new THREE.*Geometry()` / `new THREE.*Material()`, `setInterval()`, or `Array.shift()` inside hot gameplay/spawn/update loops. Use shared geometries/materials, `InstancedMesh`, fixed-size ring buffers, and `requestAnimationFrame`-driven timers.
- **No Mid-Race World Rebuilds:** Never synchronously rebuild highway segments or car models inside `RUNNING` when adapting performance — adjust DPR smoothly (or defer tier swaps to menu/pause) to prevent freeze spikes.
- **Potato Draw-Call & Triangle Ceiling:** Keep `potato` tier `<= 90` draw calls (stretch target `< 60`) and `<= 2,500` triangles (`< 5,000` hard cap) with zero JS errors and fast startup.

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
