---
name: dead-signal-horror-zombies
description: >-
  Guides procedural 3D horror zombie, boss, gore, PBR skin/cloth texture, and
  uncanny-valley animation work in dead-signal-web. Use when sculpting,
  re-texturing, animating, optimizing, or visually auditing zombies, bosses,
  lurkers, crawlers, or dismemberment in Dead Signal Web.
---

# Dead Signal Web — Realistic Horror Zombie Design

## Scope & Hard Invariants
- Edit **`dead-signal-web/` only**. Never touch `dead-signal/` (mobile app) or other games.
- Preserve every `rig` joint (`hips`, `torso`, `neck`, `neckMesh`, `head`, `jaw`, `armL/R.{shoulder,elbow,hand,upper,fore}`, `legL/R.{hip,knee,foot,thigh,shin}`) and `hitMeshes` / `userData.part` / `userData.limbId` contract (`head`, `upperTorso`, `lowerTorso`, `limb`, `weakpoint`).
- Keep all geometry, canvas PBR textures, and materials **cached per type/variant** (zero per-instance allocations inside `update()` or `animate()`; compatible with `ZombiePool` recycling).
- Guard every canvas helper with `if (typeof document === 'undefined') return new THREE.Texture()` so all Node unit tests pass.
- Register fine anatomy (teeth, hair wisps, fingernails, torn rags, tendons, ribs, glass shards) inside `detail[]` so `updateLod()` hides them beyond `zombieDetailDist`. Never put threat-reading silhouettes (acid sacs, riot armor, boss weapons, glowing weakpoints) inside `detail[]`.

## 1. Anatomy & Uncanny Valley Silhouette
- **Sculpted, never primitive:** Replace plain spheres/boxes/cones with vertex-displaced organic geometry (`sculptHead`, `sculptTorso`, `sculptLimb`, `sculptJaw`) using deterministic seeded math:
  - **Skull & Face:** Flattened cheekbones (zygomatic arches), sunken orbital cavities, hollow gaunt cheeks, pinched nasal bridge with nostril cavern (not a cone), sharp supraorbital brow ridge, crooked asymmetrical lower jaw hung slack/ajar, elongated gaunt neck with visible sternocleidomastoid tendons.
  - **Mouth & Eyes:** Deep dark oral cavity with jagged irregular ivory/stained teeth (never white floating boxes), pale torn gums, hanging tongue. Eyes are **sunken dead globes** with pale milky cataract irises + tiny dark pupils + low-opacity reflective cornea catchlight — **no cartoon `emissiveIntensity: 4` neon halos** on ordinary zombies (reserve subtle eerie glow for `screamer` resonance sac, `spitter`/`bloater` bile sacs, and boss weakpoints).
  - **Torso & Limbs:** Tapered emaciated ribcage vs hunched kyphotic upper back vs distended bloated belly; sculpted clavicles/scapulae/boney elbows/knobby knees; crooked clawed fingers with dark bloodied nails; torn multi-layer clothing exposing bruised skin and curved ivory ribs underneath.
- **Readable Threat Silhouette (shadow-test first):**
  - `walker` — corrupted civilian (3–4 cached outfits: torn suit/tie, bloody hospital scrubs, grime-soaked hoodie, high-vis worker vest), slumped shoulder, slight head cant.
  - `runner` — starved feral sprinter, deep forward hunch, protruding dorsal vertebrae, raw torn athletic wear, elongated grasping claws.
  - `brute` — massive hunched construction/riot enforcer, asymmetrical boulder shoulder, cracked riot pauldrons & strapped steel plate, heavy jaw.
  - `spitter` — corroded toxic-chemical victim, ruptured neck/jaw staining, pulsating bile throat & curved dorsal acid sac visible from across the street.
  - `bloater` — grotesque distended hazmat corpse, bursting asymmetric abdomen with translucent-looking blister clusters, ruptured yellow/black hazmat harness straps, swollen necrotic arms.
  - `lurker` — proper parented `hips`/`neck` hierarchy (never orphan groups!), quad-crouched pale predator with dual sunken amber-glint eyes (never cyclops), elongated forearms/claws, torn dark shroud/rags, jagged spine ridge.
  - `stalker` — lean hooded ambush hunter, asymmetric high-collar cowl, pale sunken skull-mask face, elongated forearm blades/bone spurs, subtle cyan optic-nerve glint.
  - `screamer` — torn asylum/medical patient, unhinged hyper-extended jaw locked in silent scream, exposed taut neck tendons, pulsing crimson-magenta vocal sac & tattered gown strips.
  - `juggernaut` — fallen tactical SWAT/riot officer, layered beveled ballistic vest, cracked riot visor helmet over pale dead eyes, heavy steel knee/shoulder guards, rebar/baton straps.
- **Bosses (Monumental Horror Presence, zero bare boxes/cones):**
  - **Gatekeeper:** Layered riveted cracked riot armor plates, protruding bent rebar, pulsating dorsal spine fissure with clustered bioluminescent weakpoint sacs (linked to `spinePustule` / `userData.part = 'weakpoint'`), asymmetric mutated arm, dragging chains.
  - **The Howler:** Gaunt giant with hyper-extended split/unhinged screaming jaw, exposed translucent rib-fin acoustic crest along neck & back (multi-ridge, never 1 cone), shredded shroud, oversized clawed arms.
  - **The Butcher:** Blood-caked stained leather butcher apron, beveled heavy cleaver with fuller, bone-wrapped handle & dried crimson edge (never a flat box), multi-link rusty iron chain coiled around left forearm terminating in a sharp barbed curved meat hook (never a bare torus).

## 2. Procedural PBR Material Authoring
- Generate **paired cached maps** per material family using seeded deterministic noise (no flicker/variance bugs):
  1. **`map` (Albedo, sRGB):** Cold cyan-gray/cadaveric pallor, lividity bruising (deep plum/burgundy in crevices), branching dark necrotic capillary veins, dried rust-brown blood vs darker fresh arterial smears, subtle mottled rot patches.
  2. **`roughnessMap` (Linear):** High matte roughness (`0.82–0.96`) on dry dead epidermis/dusty cloth, contrasted sharply against **low slick roughness (`0.14–0.30`)** on fresh blood streaks, open wounds, exposed muscle fascia, bile sacs, and wet eyeballs so moonlight and flashlight beams catch sickening specular highlights.
  3. **`bumpMap` (Linear):** Pores, flaking skin edges, rib striations, sunken vein ridges, laceration grooves, woven cloth warp/weft, hammered pitted metal rust on armor/cleavers.
- **Per-instance horror variety (zero draw-call explosion):** Assign deterministic variant index (`variantIdx = seed % N`) cycling 3–4 cached civilian cloth palettes, 3 cadaveric skin palettes, and subtle non-uniform root scale jitter (`0.94–1.07` height, slight shoulder asymmetry) while keeping head/torso hitboxes aligned.

## 3. Uncanny Valley Horror Animation
- Break every uniform `Math.sin(ph)` loop:
  - **Asymmetric gait & limp hitch:** Distinct stance/swing durations per leg; one knee buckles or drags slightly; foot scrapes rather than clean marching.
  - **Broken-biomechanic twitches:** Stochastic sharp micro-spasms (`twitch` impulse decays fast with brief high-frequency tremor) snapping head/neck sideways, shuddering jaw, or jerking a dangling shoulder.
  - **Unnerving stillness & head-lock:** Idle bodies subtly sway/breathe with uneven wheeze; when alerted/spotted, heads snap sharply toward the player with dead locked gaze while the jaw hangs trembling.
  - **Useless/broken arm contrast:** One arm reaches desperately toward the player while the other hangs slightly twisted/dead at an unnatural elbow/wrist angle.
  - **Flashlight reactivity:** Modulate subtle eye-glint reflection intensity inside the flashlight beam cone so eyes catch eerie pinpoints in dark fog instead of glowing constantly like neon bulbs.
  - **Boss telegraphs:** Exaggerate silhouette anticipation frames (rearing back, unhinged jaw opening, cleaver cocked overhead, ground rip crouch) so danger reads instantly before impact.

## 4. Visceral Dismemberment & Gore Polish
- Add hidden cached **wound stump meshes** (wet dark torn flesh + jagged ivory bone shard, low roughness) attached to shoulder/hip/neck sockets; reveal the matching stump whenever `severZombieLimb()` hides a severed limb, and re-hide cleanly inside `Zombie.reset()`.
- Upgrade `GoreDebrisPool` from bare spheres/cylinders to sculpted, textured detached skull/jaw fragment, forearm/hand chunk, and severed shin/boot meshes sharing cached gore materials.
- Keep `bloodMist` / arterial neck spray strictly >= `1.35 m` on standing headshot kills and respect `settings.goreLevel`.

## 5. Verification Workflow (Mandatory Before Shipping)
1. `node --check` on every edited `dead-signal-web/js/*.js`.
2. Run `node dead-signal-web/tools/check.mjs` and `node --test --test-concurrency=2 dead-signal-web/test/*.test.js` — **100% pass**, zero skipped/regressed dismemberment, boss, lurker, pool, or ballistics assertions.
3. Build via `node scripts/build-site.mjs` and verify zero mobile/ad leaks in `site/dead-signal/`.
4. Render a headless Chromium **Horror Showcase** (`1280×720`) inspecting:
   - Close-up front & 3/4 lineup of all **9 zombie types** (plus 2–3 walker variants) under moonlit chiaroscuro + flashlight beam.
   - All **3 bosses** (front + Gatekeeper dorsal weakpoint back view).
   - Dismembered **stump + crawler** state and dark **street-lamp backlighting silhouette** test.
   - Confirm zero `CONSOLE_ERRORS`, zero `PAGE_ERRORS`, smooth FPS, and acceptable draw-call count with a 40+ zombie wave.
