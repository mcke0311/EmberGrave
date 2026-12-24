# Visual and mechanical upgrades

Heroes now use broader cloth shading, worn metal textures, softer reflections,
and regional light colors. Hostile windups keep their exact damage footprints,
with strong two-tone edges and a filling warning dressed in frost, roots, or
runes. Friendly ground effects are quieter, especially with multiple players.

## Controls and encounters

- **Settings → Gameplay → F1–F4: cast directly** is optional and off by default.
  Keys cast their assigned skill toward the pointer. One press during the final
  150 milliseconds of recovery queues the next skill; it never shortens the
  current attack. Menus, travel, death, respec, and lost focus cancel stale input.
  Drawn Shot automatically releases at full draw. Empty slots still open the picker.
- **Cursed and ambush events** preview their defender count and guaranteed rare
  reward before activation. The prop becomes a sealed cache. Kill every defender,
  then open the cache to scatter its contents. Uncollected drops and active
  defenders survive saving and loading. A full pack never stops a chest from
  opening. Ground labels separate when drops pile up.
- **Wardbearer** plants a breakable banner. Allies in that pack within five tiles
  take 35% less damage while the bearer and banner survive. **Soulbound** pairs
  take 35% less damage while within four tiles of each other. Separate the pair
  to break the protection. At most one behavior is introduced per eligible pack;
  these do not appear in the opening or boss arenas.

## Precision reforging

At a forge, choose **Precision reforge**, place one identified rare and one
ordinary glyph, then choose the property to change. All other properties remain
unchanged. The first reforge permanently selects that property's slot for future
precision reforges. Each attempt costs a glyph and
`max(100, item level × 35) × (previous attempts + 1)²` gold, capped at ten million.
Only the chosen slot can be rerolled after the first attempt. The tooltip
records it. An Act V masterwork stays fixed even if another slot is rerolled.
Either lock prevents full-item reweaving and salvage. See the
[forge progression and town respec guide](../README.md#crafting-at-the-forge-altar).

## Sunderstone Echoes

Complete the saga to unlock **Sunderstone Echoes** at Frosthaven's waystone.
Choose a desired equipment category and one of two routes.

- **Classic** takes you through Korvath, the Mire Mother and Malthoron.
  Select a curse before each encounter.
- **Crossroads** offers two boss and curse pairings at every fork. The roster
  adds Azram and the Empty Archangel. Neither a curse nor a boss repeats
  during a single expedition. Finishing all three battles earns a bonus jewel.

Curses persist through the expedition. Enemy life and damage scale with the hero's
entry level (the highest party level in co-op) while warning timings stay unchanged.

After each victory, claim the pending reward or choose another curse and continue.
The first two encounters bank rare items in the selected category; the final
encounter banks a unique where an eligible unique exists, otherwise a rare. Bonus
gold is 250, 1,000, or 2,250 after one, two, or three victories. Ordinary drops are
kept separately. Defeat or forfeiting removes the unclaimed expedition bonus.
An unfinished battle restarts from its entrance after loading; completed
encounters, curses, and pending rewards persist.

After a solo claim, collect the reward on the ground in Frosthaven. The
waystone records the best run, full clears and bosses defeated.

In co-op, the host chooses when to press on or claim. Each participant gets
a private award. A full pack keeps that hero's award at the waystone until
there is room. The host worker validates claims, travel and saving. Deploy
the client and relay together using `embergrave-coop-14`.

See [The Lost Atlas](THE_LOST_ATLAS.md) for the separate solo exploration
mode, its persistent field book and the return of Halla’s wagon.

## Verification

Run against an isolated local server (`python serve.py`):

```text
node --test tests/upgrades_contract.test.cjs
node tests/upgrades_browser.cjs
node tests/upgrades_coop_browser.cjs
```

The contract suite covers buffer cancellation, affix preservation and locked-slot
save round trips, failed-save rollback, defender restoration, cache claims,
protection radii, three Echo encounters, per-player rewards, and new expeditions.
The browser suite captures all five starter classes on snow, marsh, and cathedral
floors at desktop and touch-phone sizes, and exercises direct casting, Echo entry,
both skippable scenes, and reduced motion. Captures are written to `tmp/upgrades-qa`.
The co-op browser test uses four clients and a local relay to exercise all three
arenas and each participant's claim, with desktop and touch-phone combat captures.

The Act II indicator contract uses the current campaign rules with the archived
animation reference. Use the VFX comparison's `--current-gameplay` flag for today's skill rules.
