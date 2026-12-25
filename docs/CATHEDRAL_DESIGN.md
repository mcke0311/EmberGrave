# Act IV — The Cathedral of the Fallen

The [session layout planner](RANDOM_MAPS.md) uses version 5 for solo and co-op.
The two 112×112 cathedral maps use different routes. The first starts in
the nave and connects two of the three chapels by a gallery. The second
loops through the seal chambers with crossings back to the Bastion gate.
The two 72×72 memories use a market street and a rampart walk. Each has
a courtyard route and at least three clear tiles across each bridge.

## Required chapters

| Chapter | Entrance | Completion |
|---|---|---|
| Cinderwatch Remembered | Visit the nave and the three chapels, then take the ember gate in Cinderwatch chapel. | Break the occupation, defeat the Nameless Captain and release the first soul at the captain’s post. |
| The Last Bastion’s Echo | Defeat the Hierophant at each seal and recover the hilt, edge and point. Bring all three to the breached gate. | Clear the garrison and Marshal Vael’s last defense. Renew the oath to restore Seraneth’s sword. |

Azram opened this route with Little Tom’s stolen memory of Cinderwatch.
The blue doorpost is the one Oris remembers. The trapped girl is Talla,
Edran’s childhood friend. Reforging the sword leaves the three Embershards
with the hero.

The campaign ledger tracks each soldier in the four groups of 4, 6, 5 and 5.
Each chapter requires all four groups. Use the completed oath again to return to
the entry gate. The commander’s five-member guard controls the rich cache.

Returning during a session preserves maps, enemies, dropped items, explored
tiles and opened chests. A fresh session rebuilds the geography and restores
guard credit by ID. Completed quests, boss victories and discoveries survive
migration. A previously rescued Cinderwatch soul grants its chapter, and
anonymous priest kills count toward previously broken seals first.

## Optional quests

Edran offers **The Missing Roll** after the fortress map turn-in. Recover
the roll in the courtyard passage and read it at the market memorial.
This stops future repeated Revenant strikes in Cinderwatch.

After the Empty Archangel turn-in, Edran offers **Sound the Relief**.
Use the beacon in the fallen banner court and the bell at the abandoned
muster in either order to prevent new rallies in the Bastion.

The combat effects start on discovery, even before acceptance. Both quests
pay out once at the Dig Camp. Neither changes the requirements for the
chapter oaths, arenas or Act V portal.

## Combat

Hollow Sentinels protect allies behind them. Flank them or interrupt their
stance. A Phantom Lancer that misses its charge takes 35% more physical
damage during recovery. Soul Reavers circle before committing. Memory
Revenants reserve separate landing spots and repeat their strike in place.
Interrupt the Fallen Standard-Bearer to deny the formation its rally.

The floor mosaics and bridge trim mark the three seal chambers. One
diamond marks Silence, whose ring has a safe center. Two mark Iron,
whose attack follows a fixed lane. Three mark Names, whose second strike
lands on the first mark. The journal follows the chapel the hero enters.

The Bell Colossus teaches the bell dodge before the Archangel. Move outside
the first disk, then inside the ring. The Glass Widow locks two beams onto
the hero's position. Step between the cyan and pink paths before the flash.
The two attacks cannot overlap within 13 tiles of each other.

All eight enemies use [painted animation sheets](ACT4_ANIMATION_VALIDATION.md).
Check the packed artwork and picking masks with
`python tools/import_act4_animations.py --check`.

Both forms of the Archangel toll a bell twice over the original target.
Leave the disk, then step back into the safe center. The King sends ranks
from opposing sides. His bound souls add lanes to the pincer. Severing a
tether removes its lane and deals damage up to the next phase threshold.
The hero must still land the final blow.
The King’s final assault combines a march, a sweep and a shifted march.
Survivors have four seconds to deal 25% more damage. These attack sequences
belong to the campaign arenas. Echo encounters retain their own rotations.

## Verification

- `tests/cathedral_layout_contract.mjs` checks 100 seeds per area for safe
  arrivals, reachable landmarks, clear bridges and spaced formations.
- `tests/cathedral_enemy_balance.mjs` compares 80 paired melee encounters.
  Against revision `6eb319f`, the fixed loadout took 22.1% more damage
  across fights that lasted 1.6% longer in aggregate.
- `tests/cathedral_boss_tactics.mjs` checks both boss sequences at multiple
  tick rates, soul counters, phase thresholds and Echo isolation.
- `tests/cathedral_quests.mjs` checks early discoveries, pins and reloads.
  `tests/quest_journeys_browser.cjs` checks desktop and touch input.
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
keep their saved completion state. Malthoron’s death completes Vethriss’s
ritual and opens a temporary passage to Hell. The existing prerequisites
still control travel.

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
