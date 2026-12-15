# Session map layouts

All 32 adventure areas generate new geography when a solo hero is created or
loaded, or a new co-op party is hosted. Map instances, ordinary enemies,
containers, exploration, and temporary terrain persist during that session,
including portal returns, cathedral memories, Shifting Tombs revisits, boss
retries, and network reconnects. Towns, camps, the opening tutorial, and dedicated
boss arenas retain their authored geometry.

Difficulty tiers have separate runtime area caches. Switching tiers and returning
keeps each tier's map instances, enemies, containers, floor loot, and exploration.
These caches reset when the hero is loaded into a new session.

## Geography and safety

The campaign generators share a seeded room planner. Semantic room and quest
identities stay fixed; room positions, proportions, terrace boundaries, spanning
trees, and optional reconnecting routes vary. Dungeon entrances choose different
corners to preserve traversal distance. Required boss approaches remain attached
to their designated courts. The existing Ashen Marches generators keep their
procedural clearings and room graphs.

The planner places constrained room footprints first, then builds a connected
graph with loops. Each area keeps its existing carving and art system: natural
clearings, marsh islands and boardwalks, mine passages, imperial courts, floating
cathedral platforms, and fortress halls. Terrain, ramps, thresholds, architecture,
collision, scenery, encounters, and minimaps use those generated coordinates.
Cathedral combat spaces and gateway aprons are reserved before furniture and
encounters.

Finalized maps validate arrivals, exits, objectives, NPCs, interactions, enemy
footprints, routes, and every ramp lane. Unsafe enemy positions are moved to
nearby supported reachable ground. Generation allows eight deterministic planner
attempts, then uses the original authored composition as a checked fallback.
Generation failures and retry counts are available in the map metadata.

After encounters and objectives are in place, the layout seats loose supplies,
remains, and scenery at local landmarks. Ashen Fields supplies gather at carts,
farms, and camps. Deepfreeze uses frozen expedition remains in the gallery, on
the shelf, and at the stores. When a seed provided resources near the first
encounter, a patrol burial or a forward supply stop can serve that approach.
Each usable object keeps its original identity and loot or corpse state when
its position changes.

Carts and mine rails follow the route through their site. Workshops face their
forge, boats follow the bank, and cathedral furnishings follow their footprint.
Each passage connects its painted opening to a walkable approach and a clear
return landing. The hero walks up to the sill and arrives facing into the next
area. Both the doorway and its destination label respond to clicks and taps.
The marsh ferry can also be selected by its hull. A locked passage shows its
requirement below the destination name and a chain across the approach.

The visible road continues beyond the travel point into the surrounding scenery.
Tunnels, roofed stairwells and bridges use local wall and floor materials. The
scenery past an opening does not change the collision grid or exit trigger.
On short phone screens the camera makes room for the entrance during the
approach, except during boss fights, cinematics and reduced-motion play.
If a destination label would cover the entrance, it moves to the side.
The layout reserves space for the area name and quest tracker.

## Act IV

In the first cathedral the entrance leads to the nave. A gallery joins two
chapels, with the third across the nave. Their positions change with the
seed. The Cathedral Heart has an outer circuit through all three seals
and crossings back to the Bastion gate. Diamond studs on each floor mosaic
identify the chamber. Bridges reserve at least three clear tiles.

The ember gate requires the nave and the three chapel visits. The Bastion
gate requires all three sword pieces. Each memory tracks its four groups
by guard ID. Cinderwatch’s courtyard passage lets players gather the watch
roll before reaching the market. Bastion ramparts lead through the muster
and banner court. The oath requires all four groups and grants a return
shortcut. The campaign ledger preserves optional discoveries and defeated
guardians across sessions, even when the chapels change positions.

Run `node tests/cathedral_layout_contract.mjs` for the four 100-seed
layout checks. Use `node tests/cathedral_quests.mjs` for journal, pins and
reward checks, `node tests/middle_acts_campaign.mjs` for solo progression
and `node tests/fallen_coop.cjs` for simulated host and guest transfers.

## Acts II and III

Version 4 deals rooms into neighbouring positions, varies the orientation,
and reconnects side courts around a required route. Each act uses its own
landmarks. The finished walkable floor is checked again with each intermediate
tier removed. Reaching a major destination through either cut rejects the seed.
After eight failed attempts these eleven areas use seed 1 with the same checks.

The campaign ledger stores visits and the individual guard identities. A
different session layout keeps cleared guards dead. Side areas, ordinary packs
and optional quests do not unlock the next act. The same road check runs on
entrances, arena access, portals, waystones and caravan travel.

Run `node tests/middle_acts_campaign.mjs` for campaign and bypass checks,
`node tests/middle_acts_playthrough.mjs` for class trials and
`node tests/middle_acts_browser.cjs` for the two-size gallery. Run the browser
script with `before` on the original revision to populate the comparison images.

## Seeds and metadata

`MapGen.generate(zoneId, worldSeed)` remains deterministic for an explicit unsigned
32-bit seed. Every returned map, including hubs and arenas, carries:

| Field | Meaning |
| --- | --- |
| `layoutSeed` | Requested area generation seed |
| `layoutVersion` | Generator compatibility version, currently 7 |
| `layoutAttemptSeed` | Seed used by the successful attempt |
| `layoutAttempts` | Number of attempts, at most 9 including fallback |
| `layoutFallback` | Whether the authored fallback was used |
| `layoutDiagnostics.failures` | Previous failure reasons, present after a retry |

`U.newWorldSeed()` supplies a runtime session seed. `U.areaSeed(sessionSeed,
zoneId, difficulty)` derives stable area seeds. Saved hero `seed` fields remain
readable and retain their previous value; solo session seeds are runtime state.
Loading a hero starts a fresh session even when its legacy seed is unchanged.

The multiplayer lobby accepts an optional **World seed (hosting)**. Leaving it
blank generates a fresh seed each hosted session. Host snapshots send the
authoritative session seed, area seed, and layout version to guests. Guests
reconstruct the same geometry and reject incompatible layout versions. Co-op
build and browser/worker cache identifiers advance together to
`embergrave-coop-14`.

## Save recovery

A new session regenerates ordinary enemies, containers, exploration, and
temporary terrain. Inventory, quest actions, rescued survivors, shrine unlocks,
defeated story bosses, and earned pending rewards retain their saved progress.

Active sealed caches and unclaimed rewards survive. Saved semantic anchor IDs
are mapped to current rooms; legacy records without anchors choose a reachable
current anchor. Surviving defenders retain their health, defeated-member ledger,
and reward state while moving to safe footing. Completed ordinary caches reset
for the next session. Within a session, restoration remains idempotent and rewards
can be claimed once.

Saved co-op floor loot is decoded with its original item identities and relocated
beside the new area's safe arrival. Old grids, enemy deaths, container states, and
terrain patches are never overlaid on a rerolled map. Reconnects use the active
host's cached world instead of applying this new-session recovery.

## Validation

Run `npm run test:maps` for 100 seeds in each of the 32 areas and the session/save
contracts. Structural signatures use walkable terrain, elevation, voids, and
ramps; route signatures use room connections or walking channels. Seed fields,
floor textures, and decoration do not count as structural variation. Samples
must contain distinct geometry, multiple route configurations, and substantial
landmark movement. Reports are written under `tmp/random_maps`.

Serve the workspace with `python serve.py`, then run `npm run test:maps:browser`.
Run `npm run test:passages` against the same server to follow all 76 exits by
mouse and touch, including quest locks, sealed arenas and return positions.
Use `npm run test:passages -- --width=640 --seed=123 --reduced-motion` for a
narrower phone with a different session layout and reduced motion. To check
individual routes, append `--zones=ritual_site,arena_mire_mother`.

The isolated review at `tests/random_maps_review.html` uses temporary heroes and
memory-only storage. It captures all 32 areas at 1920×1080 and touch-enabled
844×390, plus two additional seeds from every act and the Ashen Marches. The
browser suite also compares movement and combat frame costs with the pre-change
generator using the same renderer and assets.

The comparison needs the pre-change snapshot described below. With no snapshot,
run `npm run test:maps:browser -- --scenes-only` for the rendered scene checks.

For paired generation timing, capture the pre-change `js` directory under
`tmp/random_maps/before/js` and run `npm run test:maps:performance` separately
from other suites. The benchmark alternates old/new ordering, warms each
generator, and measures 12 seeds per area. Worker timing excludes minimap canvas
painting; the browser checks include the rendered minimap and gameplay.

The existing layout, visual, difficulty, upgrade, and co-op contracts retain
collision, art, navigation, pacing, and persistence checks. Historical visual
contracts now compare progression identities rather than requiring unchanged
adventure coordinates; their dedicated boss-door checks account for the existing
arena overhaul.

### Verification results (2026-10-02)

- All 30 adventure areas passed 100 seeds each: 6,803,136 navigation,
  determinism, progression, and structural checks, with zero authored fallbacks.
  Every area had 100 distinct geometry signatures and 7–100 route configurations.
- Seven session/save contracts passed, including difficulty cache round trips,
  portals, cathedral and Tombs revisits, arena retries, legacy encounters,
  partial beacons, pending rewards, authoritative guest seeds, and floor loot.
- Runtime and replication checks passed together with the save contracts
  (28 tests). Co-op lobby/browser checks passed (67 checks), including an explicit
  hosting seed; network checks passed (19 checks), including map identity after
  reconnect and guest reload.
- Existing visual, layout, story, gameplay, and difficulty contracts passed.
  Marsh pacing and encounter budgets remain within their established bounds;
  cathedral combat staging, cinder arrival clearance, and full ramp lanes pass.
  All six adventure upgrade contracts also passed, including cache reward
  durability and subsequent Echo runs.
- 84 rendered scenes passed across desktop and touch phone sizes. The captures
  cover every area and three seeds in each act and the Ashen Marches.
- The defender spatial lookup produced identical terrain, props, destinations,
  and enemy positions to the unoptimized validator for five seeds in all 30
  areas. Another 100 seeds each in the Fields and first Crypt passed navigation
  and variation checks after the optimization.

The isolated desktop Chrome update/render comparison used 90 measured frames
after 30 warmup frames in six representative areas, with both movement and an
eight-enemy encounter. Mean per-scene median frame costs were 2.98 → 2.82 ms
for movement and 3.33 → 3.08 ms for combat; current per-scene p95 values ranged
from 3.1 to 6.3 ms. These are CPU timings on this machine, not portable FPS
guarantees. The same renderer and assets were used on both sides.

Paired worker generation used 12 seeds in all 30 areas. The mean of area medians
was 140.2 → 168.8 ms (about 29 ms additional generation time). The new planner
and final validation run once when an area is created; revisits use its cached
instance. Deterministic retries increase the slowest samples: the marsh's p95
was 1025 ms versus 679 ms before. Neither timing run used an authored fallback.

| Area | Previous median, ms | Current median, ms |
| --- | ---: | ---: |
| Blackbough forest | 106.7 | 178.8 |
| Fallen North wilderness | 334.5 | 376.2 |
| Weeping Marsh | 644.1 | 692.5 |
| Shifting Tombs | 66.9 | 76.0 |
| Shattered Cathedral | 35.3 | 56.5 |
| Cinderfields | 128.5 | 196.3 |

Detailed local outputs are `tmp/random_maps/contract.json`,
`tmp/random_maps/browser/report.json`, `tmp/random_maps/browser/profiles.json`,
and `tmp/random_maps/performance.json`.
