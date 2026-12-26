# Gravebinder

## Bonecraft

A fallen enemy and a gravestone raise equally strong companions. Aim at
the remains you want to use. Each source can be spent once. Searching a
grave for loot is separate.

| Talent | Unlock | Effect |
| --- | --- | --- |
| Raise Dead | Level 1 | A starting warrior has 172 life and deals 12–24 damage. |
| Raise Plague Mage | Level 6, Raise Dead | A ranged mage adds 4 poison damage over 3 seconds to its attack. |
| Aether Reliquary | Level 6, Raise Dead | Each rank adds 12 maximum Aether and 20% Aether Regeneration. |
| Bone Golem | Level 6, Raise Dead | Consume nearby remains. Recast to heal the golem and add stitches. |
| Marrow Pact | Level 14, Bone Golem | Each rank adds 10% summon life and 6% summon damage. |
| Raise Reaper | Level 24, Marrow Pact | Each attack sweeps a 120° arc within 2.1 yards. Rank 10 adds a second Reaper. |

From hero level 6, undead gain life and attack damage as you level up.
They grow fastest through level 12. Living undead keep their percentage of
life when you gain a level. After 3 seconds without taking damage, they
recover 4% of maximum life per second. Another hit returns them to 1 life
per second until they have gone 3 seconds without damage again.

Watch the gold ring beside a wounded undead companion’s life bar from
level 6. Another hit restarts the ring. A mint plus appears when faster
healing begins. **Settings → Display → Minion life bars** defaults to
**When hurt**, which shows wounded companions until they reach full life.
**Always** keeps full bars visible. **Never** hides both bars and symbols.

The attack interval includes the swing. A warrior with one attack per
second can land four hits in four seconds while a target stays in reach.

These are rank 1 values before Marrow Pact, perks and equipment. Golems
start with one corpse. Each extra stitch adds 40 life and 4 damage.

| Companion | Hero level | Life | Damage per hit |
| --- | ---: | ---: | ---: |
| Skeletal Warrior | 12 | 508 | 23–35 |
| Plague Mage | 12 | 286 | 13–21 plus poison |
| Bone Golem | 12 | 676 | 25–35 |
| Grave Reaper | 24 | 710 | 41–53 |

Summon Life bonuses apply when raising a minion or rebuilding the golem.
Summon Damage also strengthens companions that are already fighting.
The character sheet shows the life and attack range of your living
companions when their skill is assigned.

Aether Regeneration increases the pool-based part of the normal recovery
formula. Check the character sheet for recovery after companion upkeep.

At level 24 with base attributes and no gear bonuses, three points in
Aether Reliquary bring the pool to 190 Aether and recovery to 4.04 per
second. One rank 1 warrior, mage, golem and Reaper together cost 4 Aether
per second. Another point gives you room to cast while they fight.

## Hex

**Soul Rend** is available at level 1. It deals Shadow damage on impact,
then half that roll every second for 4 seconds. Recasting hits again and
refreshes the curse without stacking it or delaying the next pulse.

**Death Knell** unlocks at level 14 after Soul Rend. It deals Shadow damage
on impact and marks enemies for 6 seconds. If a marked enemy dies, nearby
foes take 60% of the initial roll. Even the opening hit can start a chain
reaction. Each marked enemy can explode once.

The two curses can coexist. Grave Whispers can spread their remaining
duration to a nearby uncursed enemy. Soul Harvest grants one charge per
cursed kill. Reaping consumes active curses for one damage bonus and heal,
so a consumed Death Knell can no longer explode.

## Rot and existing heroes

**Bone Spear** unlocks after Miasma at level 14 and benefits from Rot
equipment. Its original skill key, `gravebinder_0_5`, preserves learned
ranks, chosen perks, bindings and Bone Through Ruin. Existing heroes can
still cast learned ranks. Further investment requires Miasma.

Marrow Pact no longer retaliates. A saved Bone Spines choice becomes
Quickening Marrow, which grants 10% summon life and 6% summon damage.
Bone Armor retains its own retaliation.

## Art and checks

[`tools/gravebinder_models.mjs`](../tools/gravebinder_models.mjs) builds the
skulls, open ribs, torn cloth, weapons and poses. The models share
[painted materials](../assets/sprites_src/summons/README.md) and an offline
renderer with the [Wildkeeper companions](WILDSHAPE.md#summoned-companions).
The game reads
the packed [warrior](../assets/sprites/packed/actors/summons/skel_warrior.webp),
[mage](../assets/sprites/packed/actors/summons/skel_mage.webp),
[golem](../assets/sprites/packed/actors/summons/bone_golem.webp) and
[Reaper](../assets/sprites/packed/actors/summons/reaper.webp) WebP sheets.

Each companion has six frames per action in eight directions for idle,
walk, attack, hit and death. The renderer projects onto a 128 × 136 logical
canvas with the feet at (64, 99). It crops the frames with a two-pixel
transparent margin and packs them by height. The generated
[`layout.json`](../assets/sprites_src/summons/layout.json) stores each
rectangle and its pivot in pixels, ordered by action, step and facing.
The game divides the stored dimensions by the sheet's pixel ratio.
Keep the layout and WebPs together when rebuilding the sprite manifest.

- `node tools/bake_gravebinder_minions.cjs --preview` renders a pose sheet in `tmp/summon-art/`.
- `node tools/bake_gravebinder_minions.cjs --large-preview skel_mage` renders the mage's full turntable at four times game resolution in the review folder.
- `node tools/bake_gravebinder_minions.cjs --check` renders all nine companions and checks clipping and packing without replacing game assets.
- `node tools/bake_gravebinder_minions.cjs` rebuilds all nine sheets and registers them. Append a role such as `skel_mage` or `wolf` to rebuild one sheet.
- `python tools/import_gravebinder_minions.py --check` checks all 2,160 decoded frames, their margins, pivots and manifest entries.
- `node tests/summons_browser.cjs` casts the nine summoning skills and checks every frame, final death pose and life bar clearance in Chrome.
- `node --test tests/gravebinder_contract.mjs` checks combat, timing, gear, companion stats and perk behavior.
- `node tests/minion_recovery_browser.cjs` checks the life bar, countdown and healing symbol on desktop and touch. Add `--webkit` for WebKit.
- `node tests/gravebinder_browser.cjs` checks desktop, touch, old saves and real sprite selection in Chrome. Set `GRAVEBINDER_PREVIEW` to a folder to keep screenshots.

### Talent icon source

The [four painted icons](../assets/ui/arts/gravebinder_rites.webp) use a
512 × 512 WebP atlas. Built-in ImageGen generated the original painting
with the following prompt.

```text
Use case: stylized-concept
Asset type: one SQUARE game ability icon atlas for Embergrave, a gothic dark fantasy action RPG, exactly 2 columns and 2 rows, FOUR equal square painted tiles in a perfect grid. The four pictures touch with a clean cut precisely at 50% of width and height. No borders or gutters. No typography. No badges.
Style: intricate, tactile, oil-painted dark fantasy loot icons, extremely dramatic contrast and vivid jewel-like magic. Each tile has ONE instantly recognizable central silhouette filling 80% of its square, completely inside its own cell, surrounded by deep near-black negative space and wisps of colored smoke which fade to black at all four edges. Metallic rim highlights, rich shadows. Simple at 40 pixels.
Upper left tile: Aether Reliquary. An ornate tarnished golden funerary urn shaped like an open goblet flanked by two bone handles, overflowing with a brilliant sapphire blue flame curling up from the top. Dark blue shadows.
Upper right tile: Raise Reaper. Close-up of a grim ivory skull in a black-purple hood with blazing mint-green eyes facing us, the crescent curved silver blade of a war scythe diagonally crossing below its chin with a spectral mint-green edge.
Lower left tile: Soul Rend. A cracked luminous amethyst human heart with a jagged bolt of white-violet energy splitting it in two, torn magenta-purple tendrils at the edges. No gore.
Lower right tile: Death Knell. A large old bronze medieval bell tilted 25 degrees ringing with vivid lavender and purple concentric spectral sound waves. Glowing purple clapper. No other figures.
Keep each icon firmly centered in its own quadrant. Pure black at the very edges of each square. No text, labels, letters, watermark, extras, or dividers.
```
