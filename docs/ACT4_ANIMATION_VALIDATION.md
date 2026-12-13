# Act IV animation validation

Eight painted atlases contain 258 distinct poses in 43 six-frame sequences.
The eight enemy types and two guardian profiles share the same combat
sampler. The Archangel and Malthoron use the Sentinel's walk cycle for
marching ranks and keep their own boss art.

![The eight Act IV enemies drawn with the game renderer](../assets/act4_animations/painted/roster.png)

## Presentation

The animation sampler reads the existing EnemySkills stage, remaining duration
and multi-step index. Basic attacks record their actual windup duration when
started. Rendering never advances simulation or consumes gameplay randomness.
The guardian's first cleave and the Colossus's first impact remain visible
for 120 ms of the second windup. The Revenant reforms during the first
100 ms of its strike windup. The idle sequence plays forward and back.
Reduced motion holds the first idle pose and disables the extra blink fade.
Death plays for 0.6 seconds and holds its last pose until the corpse fades.

Ground warnings follow the shapes used for damage. The Colossus changes
from a disk to a ring. The Widow shows both arms of its cross in distinct
colors. A single hero at the intersection takes at most one hit.

## Art and reproduction

The built-in image generator produced the original RGBA sheets and the
transparent revisions for the Lancer and Hierophant. See the PNGs and
matching prompt files in [painted](../assets/act4_animations/painted/).
The source sheets begin with idle and walk, followed by combat and death.
`generated.json` specifies source hashes, size, game row order and any
pose reordering. The fourth frame is the impact for a melee attack.

The Pillow importer groups connected silhouettes across nominal cell
boundaries, uses a common scale per enemy, aligns each pose and builds
the alpha masks used for picking. It writes lossless WebP atlases under
`assets/act4_animations/packed/`, the import report and the sprite manifest.
The main sprite build verifies the recorded source and output hashes.

```powershell
python -X utf8 tools/import_act4_animations.py
python -X utf8 tools/import_act4_animations.py --check
node tests/act4_animation_contract.mjs
node tests/fallen_browser.cjs
python -X utf8 tests/cathedral_server.py
```

Open `http://127.0.0.1:8744/tests/cathedral_review.html`. Select any of the ten
profiles, an attack/skill or death, and a facing. Use Show animation, Advance
0.1 s, Advance 1 frame, or Play encounter. The Before enemy animations option
loads the immutable working-tree snapshot captured before this update; the
review server restores it without replacing existing files. Review saves remain
isolated from the player's saves.

## Current results

The animation contract passed 67,506 checks including 33,600 matched
simulation samples. The Chrome test checked 763,576 opaque points across
all 258 frames and both facings. It writes `tmp/act4-roster.png`, the three
warning previews and gameplay captures for four zones and both boss arenas.
Use `--record` to update the saved animation contract report.

## Historical results for the original four atlases

- **36,882 animation checks** and **19,950 matched simulation samples** against
  the exact pre-change runtime at 30, 60 and 120 Hz. All 90 frames exercised.
  Comparisons include health, positions, cooldowns, damage, healing, drain,
  projectiles, loot, corpse timers and quests.
- Cancellation covers stun, freeze, fear, pull, beckon, flee, player death and
  map departure. Death interrupts each signature action. Corpse destruction and
  expiration clear the authored pose.
- **76 runtime contact sheets**, covering all six profiles and every attack,
  skill and death in both facings at 1080p/4K, plus eight mixed-zone captures.
  All four atlas sheets were visually inspected for intact silhouettes and
  clean backgrounds. Guardian cleaves, Wraith steps and live healing/mixed
  encounters were also visually checked in runtime captures.
- **138,920 visible-pixel picking samples** across 90 frames and two facings;
  authored frame identity, bounds, elite tint and hit-flash rendering checked.
  Browser captures reported no page or failed-request errors.
- Browser lifecycle checks confirm reduced motion, a Knight spawned through
  Malthoron's production encounter, and unchanged boss animation selection.
  Both parent/side-zone detours preserve health/cooldowns and cancel casts.
- **215 cathedral ability checks** and **17,005 Act IV boss compatibility
  samples** passed. Act 2 animation regression: 22,694 checks / 17,730 matched
  samples. Act 3 animation regression: 15,194 checks / 14,960 matched samples;
  shared Act 3 combat contract: 33,074 checks.

Three alternating performance pairs per main cathedral zone and resolution,
using the frozen pre-animation runtime and 60 warmup + 180 measured production
combat frames per run, passed the 10% median/p95 budget. Warm terrain caches
remained stable.

| Zone / canvas | Median before → after | p95 before → after |
| --- | --- | --- |
| Cathedral 1 / 1080p | 1.967 → 1.967 ms | 2.867 → 2.600 ms |
| Cathedral 2 / 1080p | 2.100 → 1.900 ms | 3.000 → 2.700 ms |
| Cathedral 1 / 4K | 2.067 → 2.000 ms | 2.700 → 2.600 ms |
| Cathedral 2 / 4K | 2.167 → 2.133 ms | 2.533 → 2.567 ms |

Reports and captures: `tests/qa/act4_animation/`. Detour report:
`tests/qa/cathedral/enemy_detours.json`. Reproduction:

```powershell
node --preserve-symlinks --preserve-symlinks-main tests/act4_animation_contract.mjs
node --preserve-symlinks --preserve-symlinks-main tests/act4_animation_browser.cjs capture
node --preserve-symlinks --preserve-symlinks-main tests/act4_animation_browser.cjs lifecycle
node --preserve-symlinks --preserve-symlinks-main tests/act4_animation_browser.cjs performance
node --preserve-symlinks --preserve-symlinks-main tests/cathedral_enemy_browser.cjs detours
```

Browser scripts require Playwright and Chrome. On this workstation the bundled
Node packages were supplied through NODE_PATH; no project dependency or package
installation was needed. Snapshot capture refuses to overwrite its archive.
