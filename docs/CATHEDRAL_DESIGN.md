# Act IV — The Cathedral of the Fallen

The [session layout planner](RANDOM_MAPS.md) uses version 5 for solo and co-op.
The two 112×112 cathedral maps share a processional axis. Three chapels change
wings between sessions. The destination stays north of the central hall.
The 72×72 memories have mirrored approaches, different street proportions and
side paths through a courtyard. Tall landmarks use perimeter sockets. Each
bridge reserves a three-tile corridor before furnishing begins.

## Required chapters

| Chapter | Entrance | Completion |
|---|---|---|
| Cinderwatch Remembered | Visit the nave and the three chapels, then take the ember gate in Cinderwatch chapel. | Break the occupation, defeat the Nameless Captain and return the townsfolk’s names in the square. This frees the first soul. |
| The Last Bastion’s Echo | Defeat the Hierophant at each seal, break the seal and take its fragment. Bring all three to the breached gate. | Clear the garrison and Marshal Vael’s last defense. Renew the oath to restore Seraneth’s sword. |

The campaign ledger tracks each soldier in the four groups of 4, 6, 5 and 5.
A route through the courtyard can reach the commander early. The chapter
still requires all four groups. Use the completed oath again to return to
the entry gate. The commander’s five-member guard controls the rich cache.

Returning during a session preserves maps, enemies, dropped items, explored
tiles and opened chests. A fresh session rebuilds the geography and restores
guard credit by ID. Completed quests, boss victories and discoveries survive
migration. A previously rescued Cinderwatch soul grants its chapter, and
anonymous priest kills count toward previously broken seals first.

## Combat

The Hollow Sentinel screens allies. The Phantom Lancer commits to a marked
lane. The Choir Hierophant channels protection and attacks a fixed position.
The Soul Reaver circles and withdraws. The Memory Revenant repeats a strike
at its original location. Interrupt the Fallen Standard-Bearer to deny the
formation its rally. Each soldier uses an articulated atlas built with
`tools/fallen_legion.py`. Check the packed artwork and picking masks with
`python tools/import_act4_animations.py --check`.

The Archangel’s second form alternates lanes and repeats the opening march.
The King’s final assault combines a march, a sweep and a shifted march.
Survivors have four seconds to deal 25% more damage. These attack sequences
belong to the campaign arenas. Echo encounters retain their own rotations.

## Verification

- `tests/cathedral_layout_contract.mjs` checks 100 seeds per area. The four
  areas have 2,752 decorative placements across 400 maps against 11,709 at
  revision `6eb319f`. The counter excludes interactive objects and gates.
- `tests/cathedral_enemy_balance.mjs` compares 80 paired melee encounters.
  Total incoming damage rose 26.2%. Results vary by zone. The probe uses
  a fixed loadout and measures damage through the end of each fight.
- `tests/cathedral_enemy_contract.mjs` and `tests/cathedral_boss_compatibility.mjs`
  check warning timing, interruption and recovery across three difficulties.
- `tests/middle_acts_campaign.mjs` drives solo progression.
  `tests/fallen_coop.cjs` simulates host and guest transactions, including
  reconnect, arena retries and the Act V handoff. It scripts enemy deaths.
- `tests/fallen_browser.cjs` renders the four zones and both boss marches in
  headless Chrome. Captures go to `tmp/fallen-*.webp`.

## Art and rendering

Thirty installed raster assets cover five gateways, six architectural modules,
six landmarks, six story-object states, four floor materials, two decals and a
dimensional backdrop. Built-in ImageGen originals and exact prompts are retained
in `assets/sprites_src/gameplay_art_authored/cathedral/`. The materials sheet's
unused preview decals are superseded by the separate transparent decal source.

Run `python tools/import_cathedral_art.py` to repeat the mechanical import. It
crops declared cells, trims transparent margins, scales uniformly, preserves
native alpha, and registers sources with the existing sprite compiler. Runtime
assets live in `assets/sprites/packed/world/props/cathedral_*.webp`; the importer
updates only this library's declarations in the shared data, source manifest,
runtime manifest and coverage report. The normal compiler resolves the same
authored descriptors. No generated image is referenced outside the workspace.

Map metadata records room roles, connections, objective anchors, reservations,
decals, materials and void cells. Void remains blocked in the existing collision
grids and is excluded from floor and masonry painting. Exposed foundations use
authored pixels clipped to the actual boundary faces. Material changes and void
changes invalidate the projected terrain cache. Tall architecture uses the
existing hero-occlusion fade. Story appearances are independent of their original
interaction identities: freed bindings, broken seals and emptied reliquaries
keep their saved completion state. The Hell aperture becomes visible after
Malthoron dies; its existing campaign prerequisites still control travel.

## Earlier environment review

Run `python tests/cathedral_server.py` and open
`http://127.0.0.1:8744/tests/cathedral_review.html`. Select a zone, seed, arrangement
via seed, landmark, 1080p/4K canvas, or playable encounter. The page uses a temporary
hero and an in-memory save store. Captures and performance reports are saved to
`tests/qa/cathedral/`. The optional Before control uses the local snapshot in
`tmp/cathedral/before/`, captured before this implementation; that ignored
snapshot is not needed to play or review the redesigned zones.

Architecture views bring the tall room landmarks into view without changing
their in-game scale. The final portal art preview reveals only its appearance;
the production journey check separately verifies its boss-defeat reveal.

- `node tests/cathedral_layout_contract.mjs --record`: 100 seeds per zone,
  routes, actor clearance, objective anchors, arrivals, blocked void, reservations,
  deterministic generation and arrangement coverage.
- `python tests/cathedral_sprite_contract.py`: original/source hashes, alpha,
  packed assets, anchors, declarations and normal compiler resolution.
- `node tests/cathedral_browser.cjs journey`: actual production transitions,
  cached parent and child state, encounter-locked rewards, and final portal reveal.
- `node tests/cathedral_browser.cjs pixels`: full-vs-cached floor comparisons,
  integer/fractional scrolling, and material/void cache invalidation.
- `node tests/cathedral_browser.cjs capture`: every landmark at 1080p and 4K.
- `node tests/cathedral_browser.cjs profile [zone] [width]`: three alternating
  before/after pairs for production movement and combat, with real 3D heroes,
  verified attack exchanges, warm-up, and stable-cache checks.
- `node tests/cathedral_browser.cjs verify-performance`: final-scene samples
  against those saved baselines after landmark-placement refinements.

On this Windows environment, Node entry paths require
`--preserve-symlinks --preserve-symlinks-main`; browser scripts also need the
bundled Playwright packages on `NODE_PATH`. Existing campaign, boss, navigation,
terrain-cache and frontier contracts remain part of the regression pass.

The general partial-loadout sprite validator reports four pre-existing runtime
guard failures concerning procedural geometry, player scaling, cliff-branch
detection and title rendering. `python tests/cathedral_runtime_audit.py` compares
those diagnostics with the pre-change snapshot: this pass introduces none.
Cathedral source and packed-art checks are independently strict.

## Historical results before layout version 5

- **400 maps / 3,268,737 checks:** all four zones, 100 seeds each, with every
  required landmark present, reachable anchors, valid returns, completely clear
  entrance aprons, continuous three-tile lanes and clear arenas.
- **214 campaign checks**, **85,616 boss checks**, **75,272 navigation-edge
  checks**, **3,980 terrain-cache checks** and **10,734 terrain-surface checks** pass.
- **33 production journey checks** and **24 terrain pixel comparisons** pass.
  Completed artwork survives regeneration; caches pay once; optional returns
  preserve the original map, enemies, exploration and dropped loot.
- **98 scene captures** cover entrances, room layouts, architectural landmarks,
  both arenas and side-zone loops at 1080p and 4K.
- **306 cathedral sprite checks across 30 assets** pass. The affected Act 1
  layout, quest and navigation contracts pass (118,293 / 153 / 94,772 checks).
  All 105 Act 1 asset checks pass, but its full shared-workspace sprite gate
  remains red because of unrelated Cinders provenance and monster/item role
  coverage differences. See `tests/qa/cathedral/frontier_sprite_regression.txt`.

Final median CPU frame times in headless Chrome, including production update
and rendering, compared with the saved three-pair pre-change baseline:

| Level / resolution | Movement before → after | Combat before → after |
|---|---:|---:|
| Shattered Cathedral / 1080p | 9.90 → 3.50 ms | 8.90 → 4.30 ms |
| Cathedral Heart / 1080p | 11.70 → 3.60 ms | 9.83 → 4.90 ms |
| Shattered Cathedral / 4K | 30.63 → 4.70 ms | 20.87 → 5.20 ms |
| Cathedral Heart / 4K | 23.57 → 3.70 ms | 17.40 → 4.70 ms |

All eight final workloads also pass the 95th-percentile 10% regression limit.
These are local CPU workload measurements, not a guarantee of display FPS on
other hardware. Raw samples, 1080p/4K scene captures and diagnostics are retained
in `tests/qa/cathedral/`. The 4–6 minute detour duration remains a first-play pacing
target rather than a measured human playtest result.

The subsequent [Act IV enemy skills implementation](CATHEDRAL_ENEMY_SKILLS.md)
documents the authored combat profiles, mixed encounters and isolated skill review.
