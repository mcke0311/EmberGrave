# EMBERGRAVE — The Sunderstone Saga

**[Play free in your browser](https://embergravegame.com/)** · [Read the devlog](https://embergravegame.itch.io/embergrave/devlog) · [Watch on YouTube](https://www.youtube.com/@EmbergraveGame) · [Follow on Ko-fi](https://ko-fi.com/embergrave)

An original dark-fantasy, isometric, loot-driven action RPG in the spirit of classic
late-90s dungeon crawlers. Names, lore, art, and UI are created for this project.
The [menu and world effects](assets/sound-effects/README.md) and
[skill audio](docs/SKILL_AUDIO.md) use custom mixes of credited CC0 recordings
alongside the supplied soundtrack. The game uses HTML5/Canvas + vanilla
JavaScript with **no build step**. Characters use the locally vendored,
MIT-licensed Three.js renderer by default when the game is served over HTTP.

**[Watch the eight campaign films](docs/roads/introductions.mp4)** · **[Screenshots and playable voice samples](docs/roads/index.html)** · **[Campaign and exploration guide](docs/THE_LOST_ATLAS.md)**

Follow the missing carts from Frosthaven to the ferry at Greywater, the
survey court of Khal-Zahir and four linked cathedral memories. Listen to
the opening or [compare all five heroes](tests/dialogue_review.html) without
starting a game. The [English voice cast](assets/voices/README.md) uses 95
synthetic voices. In **Settings → Audio**, adjust **Voices** or select **Voice**
to hear Bryn. **Listen again** replays a question and its answer.

Each class has its own crest, colors, orb frames and illustrated abilities.
Choose a hero or load a save to see the matching interface. The controls stay
in place when you switch classes. [Interface artwork and references](assets/ui/bindings/sources.json)
cover all five heroes and their encounters.

Conversations bring both characters into view. Solo play pauses while you
talk. In a party, the world stays live. Pick a numbered reply with **1–9**,
or use **↑ / ↓** and **Enter**. Press **R** to replay the exchange and
**Esc** to leave. On a phone, swipe up inside the conversation for more choices.

Each strongbox holds 240 cells across four pages. Search all four at once by
name, type or rarity. Try **rare sword** and select a box with matches.
Items stay in their original slots. The pack has its own search field.
Press **Esc** in either field to clear your search.

Open a cache to scatter its rewards, then pick up what you want.

After choosing an ending, open a camp waystone for **The Lost Atlas** or go
to Frosthaven for **Sunderstone Echoes**. [Adventure upgrades](docs/ADVENTURE_UPGRADES.md)
covers Echo routes, optional direct casting, sealed caches, elites and reforging.

All 32 wilderness and dungeon areas get new geography each solo or hosted
session. Revisits, portals, and reconnects preserve the active world. Progress
and earned rewards survive the reroll. Hosts can enter an optional world seed.
See [random map layouts](docs/RANDOM_MAPS.md) for generation and save behavior.

On phones, play in landscape with a floating thumbstick, four direct-cast skills,
and scrollable menus with item cards. Use **More → Full
screen** where supported, or **Add to Home Screen** for an app-style launch.
See [phone presentation and verification](docs/PHONE_EXPERIENCE.md).

World props feature five act-themed art sets, timed hero gestures and lasting
used states, including eight searchable frozen bodies in Act I. See
[animated props and validation](docs/PROP_INTERACTIONS.md).

Monsters now occupy family territories with related pack members, patrols,
dens, nests and ritual sites. Alerts stay within a pack, and cleared sites
become deserted. See [monster families](docs/MONSTER_FAMILIES.md).

Browse **[Items & Affixes](loot.html)** to compare item stats, full brown powers,
drop locations and percentage chances with adjustable level, difficulty and Magic
Find. The read-only view includes affix tiers and CSV export; see the
[loot data guide](docs/LOOT_DATA_VIEW.md) for probability definitions and validation.

Browse **[Level Objects](world.html)** to inspect all 44 levels. Explore the prop artwork, shrines,
dens and nests, containers, story objects, architecture and scenery. Choose a
seed, click the placement map or gallery, and copy the object's code and art
references before requesting a change. See the [dashboard guide](docs/WORLD_REFERENCE.md).

## Support development
The main menu's **[Support the game](https://ko-fi.com/embergrave)** link opens
Embergrave's Ko-fi page directly in a new tab. On phones, it is under **More**.
Payment takes place on Ko-fi; this game collects no payment details.

## The saga (five acts)
The playable opening, **The Last Warm Wall**, begins on the snowy road to
**Frosthaven**. Follow Bryn, see a fallen guard rise from the snow,
rescue Mara and Iven from a wrecked caravan, and lead them toward the wall.
Beyond the gate skirmish, **the Rimebound Captain** keeps his last watch: a
two-phase boss with marked frost slams and two finite reinforcement waves.
Take the watch's optional healing supplies, defeat the captain, and bring the travelers
to Seraneth's hearth. The intended first-play pace is 6–7 minutes; practiced
players can finish sooner, and nothing forces the player to wait.
Brief contextual prompts teach movement, attack and healing while you play.
New solo heroes must finish the opening; death returns them to their checkpoint,
and travel stays locked until they speak with Seraneth. Co-op keeps its town start.
Rescue progress, supplies, boss health,
phase, reinforcement defeats and uncollected loot survive checkpoints, and
established heroes never replay the opening. Seraneth introduces the **Render**
and the breaking of the **Sunderstone** in the prologue. Talk to her in town
to learn more about **Mount Karrhal**.

The campaign's first hub is **Frosthaven, in the Fallen North** (a full starting town:
vendors, a Forge Altar, storage and quest-givers), and runs across **five acts**,
each with its own biome, camp hub, NPCs, quests and boss:

1. **The Fallen North** *(start)* — frozen Frosthaven, mines, shattered temple → *Korvath, the Oathbreaker*
2. **The Weeping Marsh** — drowned crypts, the Silent Choir's ritual → *the Mire Mother*
3. **The City Beneath the Sand** — buried Khal-Zahir, shifting tombs → *Azram the Gilded* (with Archivist Edran Vael)
4. **The Shattered Cathedral** — a drifting fortress that **reassembles itself from memory each session** → *the Empty Archangel*, then *Malthoron, the Hollow King*
5. **The Throne of Cinders** — seize a siege engine, fight through the Bastion, cross the River of Teeth and unmask the court → *Vethriss, the Veiled Lord*

> **The Ashen Marches** (Cinderwatch — the original starting region) is now an
> optional lower-level area, reachable from the start via its waystone,
> with its own self-contained six-quest line and bosses.

Hunt the **three Embershards** before the gates of Hell can be opened forever.
The quest journal tracks each recovery and lets you hear key discoveries again.
Report back to open the next road. The finale offers **three choices** for the
restored Core, each with a different cost. Choosing unlocks the next difficulty.

The **30-second prologue** shows an Embershard breaking into Korvath’s
grave in the Shattered Temple. His first command calls the dead back to
their posts. On your first trip out of Frosthaven, Bryn tells you what
that meant for his brother. Each of the five acts has a 20-second introduction.

Breaking the third beacon starts **The Oathsworn Rise**, a 13-second
scene narrated by Halvar. Brokkar rises at the fallen watch-post, Vandil
at the oath burial ground and Sigrun at the silent quarry. Defeat the
three undead guards to lower the temple barrier.

**The Silent Choir** begins during the fight with Korvath. Keep an eye
on the two riders and the altar. Skipping the film resumes the fight
and keeps the discovery in your journal.

Choose **Skip scene** or press **Escape** to skip. Co-op starts in town
and each viewer can skip independently. In solo play,
**Pause → Cinematics** lets you replay reached chapters and read their
transcripts, even with **Automatic cinematics** turned off in Gameplay
settings. Viewing history carries across difficulties.

[Screenplay and cinematic guide](docs/CINEMATICS.md) · [Review player](tests/cinematics_review.html)

Quests are handed out by the people and postings of each camp (look for the
bobbing **!** / **?**). Bosses fight in **phases** — shedding armor, changing shape,
gaining new attacks at health thresholds. The six main encounters have dedicated
arenas with new environment art, 96 existing authored boss poses, clear warnings,
distinct combat counters, Azram's mirror puzzle and recovery openings. Their attacks
deal five times the previous damage, and warned interception moves punish sustained
retreat. Korvath's oath targets recharge in 24 seconds. Their entrances now use
destination-specific art set against the room walls, with clear walking approaches
and safe returns. Choose **Campaign doorway** in the review to inspect them. Crossing
the threshold seals the fight; death offers an entrance retry or a return to town. Read the
[boss encounter guide](docs/BOSS_ENCOUNTERS.md), or play each fight with an
isolated hero at `tests/boss_encounters.html`.

The [five-act story guide](docs/STORY_BRIEF.md) follows each Embershard from
the breaking of the Sunderstone through all three endings. It contains spoilers.
Review the campaign with `tests/story_campaign.html`. Run `npm run test:saga`
for progression, voice coverage and save compatibility.

### Act II — The Weeping Marsh

Greywater Landing is built over the water. The ferry bell keeps a register of
five missing people. Hold each landing to bring a passenger home, then speak
to them on the docks. Rescue Nell and visit the stilt hamlet to open Oris’s
boat route under the monastery during **Below the Black Water**.

### Act III — The City Beneath the Sand

Find the survey orrery in the middle of the camp at Khal-Zahir. Six pairs of
sundials connect different parts of the ruins. Align the dials to light a road.
At the palace, cross that road to open a private stair past the Royal Guards.

### Act IV — The Cathedral of the Fallen

Four pairs of mirrors let you piece together four lives. Choose Shelter or
Defiance for each name you restore. Remembering Jory in Cinderwatch and Fen at
the Last Bastion opens routes around the flanks of those garrisons.

Visit the nave and three memory chapels to open the ember gate. In
**Cinderwatch Remembered**, clear the occupation and release the first soul
at the captain’s post. Use the post again for a shortcut to the return gate.
Free the souls in the Bastion and Karrhal chapels, then head north to the
Silent Belfry. When the Empty Archangel rings the bell, step out of the
first circle and back into its center for the second toll.

The **Bell Colossus** uses the same two-step dodge. Watch for its raised
fists in the Bastion chapel. In Karrhal, the **Glass Widow** marks a cross
at your feet. Move diagonally between the cyan and pink beams before they fire.

Return to **Edran at the Dig Camp** for The Hollow King. Follow the inlaid
bridges around **The Cathedral Heart**. Each Hierophant guards one seal and
one fragment. Bring all three pieces to **The Last Bastion’s Echo**, defeat
Marshal Vael and restore Seraneth’s sword. At the throne, watch the arrows on
the advancing shield wall. Destroying a bound soul removes its attack lane
and damages Malthoron.

Edran also offers two optional quests. Their effects start in the field.

| Quest | What to do | Combat effect |
|---|---|---|
| The Missing Roll | Find the watch roll in the courtyard passage and read it at the ruined market memorial. | Cinderwatch Revenants stop repeating strikes. |
| Sound the Relief | Light the Bastion beacon in the fallen banner court and ring the bell at the abandoned muster, in either order. | Bastion Standard-Bearers lose their rally. |

The [session map guide](docs/RANDOM_MAPS.md) describes generation and
campaign persistence. The scene viewer is at `tests/cathedral_review.html`.

## Raised terrain

Act II now has continuous marsh water, mossy banks, cypress groves, candlelit
Gothic ruins and a carved Mire Mother arena. Compare all six areas in the
[before/after gallery](tests/qa/act2_visual/gallery.html), or read the
[visual overhaul and validation notes](docs/ACT2_VISUAL_OVERHAUL.md).

Act I has a new visual pass across the opening road, Frosthaven and all five
adventure areas: continuous snow, layered fir woods and alpine rock, connected
city defenses, clearer dungeon floors and colored local lighting. Inspect the
[matched before/after gallery](tests/qa/act1_polish/gallery.html) and the
[implementation and validation notes](docs/ACT1_VISUAL_POLISH.md).

In **Act V** the Legion and the Brood fight over a siege engine. Turn it on
the Bastion, then steal the ferryman’s ledger or fight him for passage.
The Last Watchman offers three side quests. Silencing the bellows, stealing the
ledger and breaking the mirrors each change attacks you’ll face at the throne.
See the [Act V guide](docs/CINDERS_DESCENT.md) for the route, enemy tells,
and how the Breach changes as you progress.

Outside Frosthaven, terraces connect through visible, three-tile-wide ramps.
Ground height, walking connections, pointer picking and foreground occlusion
share the same surface geometry. Cliff faces block walking; the hero and
companions can still hop suitable ledges. Existing saves need no conversion.

Use `tests/terrain_live_review.html` to walk a temporary hero and sprite companion
up and down a generated ramp, or inspect them behind a terrace. Run
`node tests/terrain_surface_contract.mjs` for movement, picking and seeded route
checks; `tests/terrain_render_contract.html` also checks foreground occlusion.

The Fallen North's static ground and cliffs share a projected canvas with a
192-pixel margin. Camera movement reuses that image and repaints only exposed
edges when it scrolls; resizing, terrain changes, and travel invalidate it.
Enemy routes use the shared terrain connections and reject disconnected goals
before searching. Destroying a blocking prop updates reachability automatically.
Use `tests/game_performance.html` for an isolated center/movement/combat profile
(`?wide=1` for 4K, `?uncached=1` to compare full terrain repainting).
Run `node tests/terrain_view_cache_contract.mjs` and
`node tests/navigation_edge_contract.mjs` for cache and collision regressions;
`tests/terrain_view_pixels.html` verifies the scrolling image against fresh terrain.
Measured results and limits are recorded in
[the map-center performance review](tests/map_center_performance_results.md).

Pathfinding also reduces per-tile bookkeeping and temporary allocations in
collision sweeps. Exact route comparisons and before/after CPU measurements are
recorded in [the pathfinding optimization review](tests/pathfinding_optimization_results.md).
Run `node tests/pathfinding_optimization_contract.mjs` for regression checks and
`node tests/pathfinding_optimization_benchmark.mjs` to repeat the measurements.

Scrolling terrain updates paint exposed strips on a small reusable canvas before
copying them into the projected view. This reduces GPU stalls associated with
keyboard presentation delay at 4K. The [input latency review](tests/input_latency_results.md)
records the enemy/rendering isolation, before/after results and remaining hitches.
Use `tests/terrain_strip_pixels.html` for pixel comparisons or run
`node tests/input_latency.cjs --width=3840 --modes=normal` with Playwright and Chrome
for the isolated keyboard test.

Act 2 and the other legacy terrain maps now reuse projected floor pixels too,
including their existing stepped cliffs. The minimap caches its exploration
mask without reading pixels back from the rendered canvas. Profile a specific
area with `tests/game_performance.html?zone=weeping_marsh` (`&uncached=1` for
the uncached floor, `&wide=1` for 4K). Measurements and regression checks are in
[the Act 2 performance review](tests/act2_performance_results.md).

Act 2's five adventure areas now have authored routes, distinct paired entrance
assets, drowned monastery courts, reed boardwalks, and organic ritual basins.
Twenty-four new environment assets match Greywater Landing's painted style.
Seeds vary the connecting routes and encounters; existing quests and travel
links remain compatible. See [the Act 2 design](docs/ACT2_DESIGN.md) and play the
isolated comparison at `tests/act2_review.html` using `python tests/act2_server.py`.

Enemy overhead health bars appear on hover or for three seconds after damage;
the large encounter boss bar stays visible. Map hazards affect heroes and
grounded companions, while enemies remain vulnerable to player spells and traps.
A quick ground click follows a route. Holding it for 150 ms switches to direct
steering, retains movement when crossing enemies or objects, and stops on release.
Run `node tests/gameplay_input_contract.mjs` for input and combat regressions.

On phones and tablets, touch controls appear automatically. Drag the left
thumbstick to move and release it to stop. Hold **Attack** or **Skill** with a
second finger to use the assigned ability against the nearest visible enemy in
range; melee requires moving close. Buffs, summons and other single-use abilities
activate once per press. **Jump** follows the stick direction or the hero's facing.
Tap the world to walk, talk, collect loot or use a gate. Tap numbered draughts to
drink, a ready skill to select it, and **Assign** to change the secondary skill.
Talents also lets you bind the primary attack (L) and secondary skill (R).
The bottom buttons open character, inventory, talents and quests; **Menu**, **Map**
and **Loot** provide the remaining common controls. Tap an inventory item for
details and actions such as Equip, Move to belt, Use or Carry. Both orientations support
safe-area insets. Use `?touch=1` to preview the layout with a mouse or `?touch=0`
to hide the overlay. Run `node tests/mobile_controls_contract.mjs` for touch
movement, targeting, multitouch ownership and interruption regressions.
With the local server, Playwright and Chrome available, run
`node tests/mobile_controls_browser.cjs` for trusted multitouch, combat, potion,
inventory and layout checks. Screenshots are written to `tmp/mobile-controls/`.

Run `npm run test:interface` against the local review server on port 8741
to check class themes, portraits, dialogue framing, keyboard controls, map
interaction and small phone layouts. Set `INTERFACE_SHOTS=1` to save
screenshots in `tmp/interface/`. Run `npm run test:interface -- --webkit`
with Playwright WebKit installed to repeat the phone layout and touch checks.
The Windows WebKit test skips audio when the engine lacks Web Audio.

## Towns
Cinderwatch, Frosthaven, Greywater Landing, the Khal-Zahir dig camp and
the Breach each have a market, a workshop and a waystone. Greywater stands
on connected timber piers. Each bell rescue brings a passenger back to
the docks. At Khal-Zahir, the excavation opens onto a tiled compass court.
The central orrery shows which sun roads you have restored. In both towns
the waystone, strongbox, smith and supply merchant are close to your arrival
point. Buildings have solid foundations, and roofs fade when they cover you.

Review all five in `tests/town_redesign.html` (temporary heroes and isolated saves).
Run `node tests/town_layout_contract.mjs` for routing and travel-link checks.
Original built-in ImageGen sheets and prompts are kept in
`assets/sprites_src/gameplay_art_authored/towns/`. The mechanical importer is
`tools/import_town_art.py`; the normal sprite compiler can rebuild its outputs.
`js/town_terrain.js` composites the surface materials along the route geometry.
The additional artwork prompts are recorded in `towns/polish_sources.json`.

## Five playable classes

Every class skill offers **three free perk choices at invested rank 5** and
**three new choices at rank 10**. Choose one from each tier; both picks stack.
The Talents panel previews the effects and marks pending choices with a diamond.
Picks survive save/load, and established heroes receive their earned choices.
The existing talent reset clears ranks, picks, and ongoing skill effects.
See the [complete catalog of 708 perks](docs/SKILL_PERKS.md).

Chosen from a D2-style animated **campfire select screen** —
- **Vanguard** (Arms / Warcries / Assault): melee weapon arts, war-shouts, charges and slams
- **Ember Witch** (Cinder / Rime / Tempest): bolts, fans, piercing lances, chain lightning, frost novas, ground bursts
- **[Gravebinder](docs/GRAVEBINDER.md)** (Bonecraft / Hex / Rot) raises skeletal warriors, plague mages, golems and scythe-wielding Reapers. Aether Reliquary helps sustain the army. Soul Rend wounds enemies over time, Death Knell makes them explode on death, and Bone Spear pierces rows of enemies.
- **Veil Ranger** (Precision / Snares / Veil): aimed shots, arrow fans, Master of the Hunt's passive bleed on all attacks, a single Arrowfall zone, placeable barbed/frost/powder traps, Dragnet grouping and roots, Exploit Weakness bonuses for layered slows/roots/bleeds, Shadowstep-empowered Umbral Knife, Dusk Cleave, Shadow Flurry, and Deathblow attacks that exploit Exposed and detonate Killing Mark
- **Wildkeeper** (Wildkin / Stormcall / Wildshape): wolf and boar companions, sky-bolts, earth-spike stuns, called thunder — and true **beast transformations** (Fangform, Stoneform, Apexform) that reshape your body on screen

…plus randomized loot up to Unique rarity, **socketed gear and six glyph types**
(effects differ in weapons vs armor), **Forge Altars** with twelve recipes across
five acts, free town respecs, elites, vendors, storage, quests, waystones, town portals, hardcore
mode, and save/load.

Weapon and spell builds can use **162 named Unique items**, each with a signature power. Brown
random rewards occur in about one in five boss encounters before Magic Find;
Runed Stones and glyph reforging follow the revised rarity rules too. Owned
Uniques receive their revised stats and powers when loaded. See the
[complete Unique catalogue](docs/UNIQUE_ITEMS.md), inspect `tests/unique_review.html`,
or run `node tests/unique_validation.mjs --browser` for combat, drops, saves,
regressions and visual checks.

Open the [standalone character gallery](output/character-gallery/Embergrave.html)
in a WebGL2 browser to rotate all nine models, switch outfits, scrub through
gameplay and cinematic poses, and save transparent PNGs. With `python serve.py`
running, the [local gallery](http://localhost:8741/tests/character_showcase.html)
also links to the armory and motion comparison. You can
[watch the 34-second reel](tests/qa/character_redesign/characters.mp4)
or see the [lineup](tests/qa/character_redesign/lineup.webp) and
[armor and cloaks](tests/qa/character_redesign/wardrobe.webp).

Players use live 3D animation with planted-foot IK, stride matched to actual
movement, weight transfer, braking, and smooth transitions. All five classes
and four Wildkeeper forms have distinct movement and combat motion. Weapon
release markers follow the existing skill timings; charged shots, channels,
charges, spins, hops, and landings have dedicated presentation. Hurt and block
reactions layer over ongoing actions without interrupting them.

Wildkeeper shapes have distinct fur, facial anatomy, paws, layered stone and
root-bound armour. Shifting, reverting and changing directly between beasts
play a short gathering pose, silhouette dissolve and settling motion, with
form-coloured leaves or stone fragments. Open `tests/character_forms3d.html`
to replay and scrub the transitions. See [the Wildshape notes](docs/WILDSHAPE.md)
for implementation and gameplay checks.

Open `tests/class_animation_styles.html` for the before/after comparison,
frame stepping, contact markers, eight facings, equipment choices, and a
12-second gameplay sequence. The gallery can export comparison PNGs.
See [player animation implementation and verification](docs/PLAYER_ANIMATION.md)
for the pose interface, timing rules, regression checks, and CPU measurements.

Starter equipment uses separate body, armor, and weapon layers when all of
those families are installed. The Ember Witch's Quilted Vest therefore keeps
her opaque neutral body instead of switching to the older flattened starter
sprite. `tests/emberwitch_quilted_vest.html` checks that equipping the vest
preserves body opacity across all 72 authored poses and the continuous walk.

---

## Sprite asset workflow

Persistent gameplay art is loaded exclusively from the checked-in manifest and
WebP atlases. There is no procedural-art fallback: a missing, malformed, or
undecodable required sprite stops startup with the exact asset id and path.

Authored source images live in `assets/sprites_src/` and the existing painted
libraries under `assets/`. The one-time authoring/import tools freeze RGBA PNGs
and source hashes; `build_sprite_assets.py` is deliberately pack-only and
rejects drawing, resizing, rotation, texture sampling, or geometry synthesis.

To audit source coverage before packing:

```text
python tools/build_sprite_assets.py --audit-gameplay-art --write-audit-report
python tools/build_sprite_assets.py --audit-ui-scenes --write-audit-report
```

A nonzero gameplay-art audit is intentional while required authored categories
are absent; `assets/sprites/gameplay_art_coverage.json` lists every exact gap.
Only after both audits pass should runtime atlases and the manifest be rebuilt:

The development tools require Python 3 and Pillow; the shipped browser runtime
has no dependency or build step.

```text
python tools/build_sprite_assets.py
python tools/validate_sprite_assets.py
```

Commit the emitted `assets/sprites/`, `assets/sprites/coverage.json`, and
`js/sprite_manifest.js` files. The browser remains a no-build-step runtime.

## How to run

### Item artwork and dialogue

Item artwork resolves from the canonical base or consumable identity, so saved
jewels no longer fall back to a chest and item-level rolls cannot change a
base's material tier. The supplemental atlas adds 30 silhouettes for jewels,
tonics, scrolls, charm sizes, starter clothing, mail and plate armor, shields,
clubs, and two-handed weapons. Jewel and glyph colors follow their item data.
All 163 named Uniques have their own painted inventory designs: 139 equipment
items, nine charms, nine jewels and six glyphs. Their artwork resolves by Unique
identity before base art and remains stable through identification and save
round trips. Old Oak's Heart retains its original bespoke image. The same icons
appear in the pack, equipment slots, stash, shop, ground loot and item details.
Inventory icons preserve their aspect ratio. Tooltips and shop details include
the matching preview, item type, potion recovery amounts, and contextual actions.
Dialogue offers keyboard-accessible choices, readable text, and quest summaries.

Review every item at `tests/item_catalog.html`, or use the **Jewels & supplies**
and **Dialogue** controls in `tests/management_ui.html`. These pages use isolated
data and do not alter saved heroes. Run `node tests/item_identity_contract.mjs`
for catalogue-wide mapping and save-compatibility checks. The generated
`tests/item_identity_audit.json` records all 499 entries.

The built-in ImageGen source and prompts live in
`assets/sprites_src/gameplay_art_authored/items/`. Import with
`python tools/import_item_variants.py`, then pack with
`python tools/build_sprite_assets.py`. The importer keys the source background,
preserves object proportions, and updates the existing authorship ledger.

Unique originals, per-item designs and built-in ImageGen prompts are retained in
`assets/sprites_src/gameplay_art_authored/items/uniques/`. Rebuild just their
64px atlas and generated manifest references with
`python tools/import_unique_item_art.py`, or verify source/prompt hashes,
transparency, frame bounds and complete identity coverage without writing with
`python tools/import_unique_item_art.py --check`. The normal sprite compiler
also registers the imported atlas. Review all Uniques with
`tests/item_catalog.html?group=uniques`; run
`npm run test:unique-art` for asset, identity and desktop/mobile catalogue and
production UI coverage plus direct-file rendering checks.

### Try the five-class Three.js armory

The ordinary game at `http://localhost:8741/index.html` now enables 3D characters
automatically, including heroes saved with the old sprite renderer. The title
screen identifies the current renderer. HTTP and WebGL2 are required; older
sprite preferences and URLs also load the current 3D renderer.

Run `python serve.py` and open
`http://localhost:8741/tests/three_character.html`. The armory includes Vanguard,
Ember Witch, Gravebinder, Wildkeeper and Veil Ranger with distinct proportions,
clothing, hair and class details. Select exact base, unique or set items, search
by name, equip a complete material tier, and inspect all ten animation states
and eight directional references. The game itself retains continuous facing.

Coverage includes all **300 base items, 139 unique items and 13 set items**:
12 weapon families, 14 material tiers, light/mail/plate/mythic chest and head
armor, shields, gloves, boots, belts, both rings and amulets. **118 uniques have
bespoke volumetric models matching their inventory artwork**: 81 weapons, seven
shields, seven helmets, eight chest pieces, seven glove pairs and eight boot
pairs. Their canonical IDs select individual geometry recipes, palettes and
attachment metadata from `js/character_unique_catalog3d.mjs`; the shared builders
in `js/character_unique_equipment3d.mjs` supply the same designs in gameplay,
co-op, armory previews, afterimages and cinematics. The class wardrobe covers
ordinary gear, set pieces, belts and jewelry. Every hero has a sculpted
face with blinking, speech and expression, layered hair or a cowl, articulated
hands and a heraldic cloak. Fitted sleeves bend over the elbows and split coat
panels follow the legs. The twelve standard weapon families share the attachment
points of their unique counterparts.

Each wardrobe changes silhouette as the hero progresses through light, mail,
plate and mythic gear. The Vanguard wears fluted legion plate and a sun crest.
The Ember Witch gains a flame crown and gold phoenix wings. The Gravebinder
wears ivory ribs and a bone crown. The Wildkeeper's layered pelts frame a
branching headdress. The Veil Ranger gains a crested cowl, overlapping silver
feathers and long split tails. Compare twenty outfits at
`tests/class_armor_styles.html`. The [art notes](docs/CHARACTER_ART.md)
explain how the geometry and painted surfaces fit together.

Each class has ten base animation states covering idle, walk, attack, cast,
kick, reach, search, hit, death and the resting pose. The Vanguard marches
behind a planted guard, the Witch sweeps her hands in wide arcs and the
Gravebinder leans into his rituals. The Wildkeeper takes heavy strides and
the Ranger moves low to the ground. Held attacks, running, channels, spins
and airborne actions adapt to the game clock. Each casting focus follows the
hand or staff and takes the skill's color. Both hands stay on their animated
grips, and the release markers follow each skill's timing. Death poses settle
the body, cloth and equipment onto the ground.

Open `tests/class_animation_styles.html` to compare live animations and their
key moments for all five classes, change the weapon or armor tier, view from
the front/side/back, and scrub the timeline. The armory's eight-direction strip
also animates during playback.

Use **Play this class** to open `index.html?player3d=1&class=<class-id>` with that
class selected in the new-hero screen. Preview equipment does not modify saves
or grant items. Normal inventory requirements still apply in the game. All
supported 3D equipment prepares and commits independently of sprite coverage,
so missing authored sprite families no longer prevent equipping items in 3D.
Failed and superseded transactions retain the previous appearance. Saves record
the renderer preference and automatically restore 3D mode when loaded.

The armory's **Bespoke uniques (118)** filter shows the matching inventory image
beside the character, keeps equipment when changing classes, and supports
rotation and animation scrubbing. `tests/unique_models3d_review.html` provides
paginated front, side and back comparisons of every design. Identification and
item level do not change a unique's appearance. `modelId` is derived at runtime;
existing saves acquire the models without a schema migration. Known included
uniques with missing models fail equipment preparation. Unknown saved identities
retain their existing resolution. Run `python tools/author_unique_models3d.py`
to rebuild the registry, cutting profiles and equipment paint atlas. Pass
`--check` to verify all three against the original inventory paintings.

Revision 3 uses the painted contours for 42 sword, dagger, axe and spear heads.
The 118 items share one paint atlas that loads on the first unique loadout.
Shields have curved faces, helmet visors wrap around the temples, and sabatons
overlap a closed shoe. Bow and crossbow limbs bend from the grip to the tips
as the string draws, releases and settles.

Unique recipe revision 2 adds forged blade sections, shaped guards, sculpted bone
ornaments, layered shield rims, curved shoulder shells, collars and back plates,
articulated gauntlets and tapered greaves with overlapping toe plates. Each item
retains an individually authored refinement profile and artwork palette. Unique
surfaces use 128 × 128 procedural maps, painted vertex wear and an atlas carrying
roughness, metalness and restrained emission. Static batches retain these colors;
animated bow limbs, arrows and strings remain separate. The refinement
contract enforces 10,904 triangles per unique and 73
draw calls for the animation matrix. Close-up comparisons frame the actual
equipment, including each glove or boot separately, beside gameplay thumbnails.
The original captures stay in `tests/qa/unique_models3d/`; refined evidence and
measurements are in `tests/qa/unique_models3d_refined/`. See
[the refinement results](tests/unique_models3d_refinement_results.md).

All **27 body armors** now dress the torso, upper/lower arms and upper/lower legs
on all five classes. Ordinary and set pieces retain their class themes; the eight
unique chest recipes use revision 4 with individually authored limb profiles
and matching painted surfaces across the torso, shoulders and limb guards.
Flexible sleeves and trousers blend across the existing joints, while rigid
defenses use a single bone. They share one skinned surface batch. Gloves and boots
retain their own models and suppress overlapping armor guards; removing body
armor restores the default limbs without changing their materials. Appearance
revisions are derived, so existing saves acquire the full outfit automatically.
Open `tests/body_armor3d_review.html` over HTTP for all 135 class/armor comparisons.
Run `npm run test:body-armor`; before/after captures and resource measurements are
in `tests/qa/body_armor3d/`. See [body armor results](tests/body_armor3d_results.md).

The player is rendered into a transparent WebGL canvas and composited at the
existing depth-sorted position, including elevation, shadows, hit flashes and
screen lighting. Three.js 0.185.1 is vendored in `js/vendor/three/`; no CDN or
package install is required. 3D mode requires HTTP and WebGL2. Opening the
game requires the local HTTP server, including older URLs and saves. Wildkeeper
transformations use the current 3D form renderer and recover the equipped outfit.

`js/character_catalog3d.mjs` resolves items and `js/character_equipment3d.mjs`
builds them. `js/character3d.mjs` manages the skeletons, fitting and rendering.
`js/player3d.js` connects the models to the game. The armory is in
`tests/character_armory.mjs`, and `tests/character_showcase.mjs` adds the
gallery cameras and playback controls. The original Ember Witch study remains
a reference fixture.

Run the following checks from the project root or open the two browser pages
with the local server running.

```text
npm run test:characters
npm run test:unique-models
node tests/character_rebuild_contract.mjs
node tests/character_catalog3d_contract.mjs
node tests/character_animation3d_contract.mjs
http://localhost:8741/tests/character_armory_render_contract.html
http://localhost:8741/tests/character_game_integration.html
```

The catalog test covers every class/item combination and both hands across
weapon animations. The WebGL suite checks visibility and canvas clipping for
all classes, families, states and directions at six points along each clip.
The animation contract checks 50 distinct clips, loop and recovery seams,
history-independent scrubbing, ground contact, bow timing and grip continuity.
The integration test exercises
the actual game equipment transaction, new heroes, stale/invalid changes, saved
3D loadouts, default 3D startup, legacy save upgrades, all 118 unique models,
co-op restoration and Wildkeeper transformations using an isolated
in-memory save store. Existing sprite contracts remain under `tests/`.

### Launching the game

**Local server (recommended, includes 3D characters):**
```
cd Claudediablo
python serve.py
```
then open http://localhost:8741

**Direct file launch:** use the local server above to load the 3D game.

Click once on the title screen first — browsers require a user gesture before audio starts.

For terrain-rendering regression checks, open
`http://localhost:8741/tests/terrain_render_contract.html`. It checks cliff joins
and height fitting at whole- and fractional-pixel camera positions, then renders
a seeded Fallen North area and synthetic terraces through the production floor
renderer. It does not create a character or change saves. The broader authored
world-art contract is at `tests/persistent_sprite_art_contract.html`.

`tests/cliff_no_readback_contract.html` checks all 160 cliff frames with canvas
pixel reads forbidden, reproducing the restriction on disk-loaded sprites.
Cliff alignment is measured during asset packing and stored in the manifest so
terrain rendering also works when `index.html` is opened directly from disk.

## How to play

| Input | Action |
|---|---|
| **Left-click** | Move, attack, talk, pick up loot, open chests, smash barrels |
| **Right-click** | Use your secondary skill |
| **Hold a button** | Keep moving / keep attacking |
| **Hold LMB on ground** | After 150 ms, steer directly toward the cursor; release to stop. Walls and cliffs still block movement. |
| **Shift + click** | Attack in place without moving |
| **1–4** | Drink belt potions |
| **F1–F4** | Select an assigned right-click skill; empty slots open the skill picker |
| **Space** | Jump toward the cursor |
| **Alt** (hold) | Temporarily reveal loot hidden by the filter; the filter workshop also lets you configure a reveal key |
| **L** | Toggle the loot filter on or off |
| **I / C / T or S / Q** | Inventory · Character · Talents · Quest log |
| **M** | Full-map overlay |
| **Esc** | Close panels / open the pause menu; go back within Settings & Controls |
| **`** (backtick) | Debug console (spawn elites, drop rares, level up, reveal map…) |

In the inventory: **right-click** equips gear, drinks/belts potions, reads scrolls, and
**sells items while a vendor is open**. Rare and Unique items drop **unidentified** —
right-click them with a Scroll of Insight in your pack, or pay Old Maesa to identify everything.

Open **Settings & Controls** from the title screen, or **Settings** / **Controls**
from the pause menu. Audio, Gameplay, Display, and Controls share one window;
the controls guide has separate Keyboard & Mouse and Touch views. Changes apply
immediately and persist on this device, independently of hero saves. Left-click
move-only preserves talking, collecting, and interacting; hold **Shift** to attack.
**Back** / **Esc** returns to the menu you came from, and **Close** returns directly
to the game or title. Arrow keys, Home, and End navigate the settings tabs.
Run `node tests/settings_menu_browser.cjs` with `python serve.py` running for
isolated navigation, persistence, input, and responsive-layout checks. Review
screenshots are written to `tmp/settings-menu/`.

### Class disciplines and combat HUD

Press **T** to open the class's three disciplines. Select a named skill to inspect
its effects, next rank, and prerequisites, then use **Learn / Upgrade** to spend
one point. Learned active skills can be assigned directly to **LMB, RMB, or
F1–F4**; passives work automatically. Equipment rank bonuses are shown separately.
The HUD groups draughts, combat skills, and quick assignments, with cooldown
timers, experience progress, and an unspent talent-point indicator.

All 118 skill emblems have explicit semantic assignments in `js/skill_icons.js`.
These SVG UI assets distinguish attack shapes, elements, summons, traps, and
transformations; the basic attack reflects the equipped weapon. Add an emblem
assignment when adding a new skill. `tests/class_skill_ui.html` reviews all five
classes and checks the interactions with temporary heroes and isolated saves.

### The six Cinderwatch quests

The journal covers all 27 quests. Press **Q** or open **Quests** on the phone to see your next step, find a reward ready to claim, or pin one objective. A pinned quest marks its target once you have explored that part of the map. Completed entries show the reward your hero received.

Quests come from the people (and postings) of Cinderwatch — look for the bobbing
**!** over a giver's head, and a **?** when a reward is waiting. Most townsfolk
will also just *talk*: everyone has conversation topics, a personality, and their
own synthesized voice. Each class currently ships with a complete authored
8-direction/9-pose starter sprite containing its starter weapon and light chest
armor. The modular rig remains fail-closed: a family without reviewed aligned
sprite layers is rejected atomically and the prior appearance stays active.
Gloves, boots, belts, rings, and amulets remain inventory-only.

1. Talk to **Captain Vessa Marn** by the east gate of **Cinderwatch** and take the quest.
2. Head east into **The Ashen Fields**, ring the farmstead watch bell, and hold the road against two waves of risen.
3. Attune the **waystones** as you find them (free fast travel + autosave).
4. Find the **Sunken Crypt** at the far end of the fields. Silence **Gravecaller Hesh**, then descend to **The Vigil** and destroy **Morthul, the Grave-Warden**.
5. Maesa hears singing from the **Ruined Chapel** in the south of the fields — end **Vicar Thessaly** and his Hollow Choir.
6. Read the missing-person notice in Cinderwatch. Follow the scraps of red cloak into **The Blackbough**, cut the clasp from the heartwood, and bring it to the board.
7. Climb through the Cloister to the Sanctum and unmake **Vellath, the Unshepherd** to complete the Cinderwatch questline. Continue the saga through the remaining acts to the Throne of Cinders.

Completing the full saga unlocks **Nightmare**, then completing it on Nightmare
unlocks **Torment** (Esc menu → Difficulty). Nightmare adds **30 monster/source
levels** to Normal; Torment adds **60**. Monsters also gain life, damage,
resistances and elite frequency, and their higher levels unlock higher-level loot.
Each difficulty has its own quests, story discoveries, boss deaths, travel
waystones and home. A new tier begins in Frosthaven with the Act I quests, skipping
the opening road tutorial; returning to a tier resumes its campaign progress.
Quests award their rewards once per difficulty. Character levels, talents, gear,
inventory, stash, Atlas collection and cinematic history carry forward.

Older saves are backed up locally before upgrading to separate campaign saves.
Their shared history becomes Normal progress; higher tiers start fresh, including
characters already playing Nightmare or Torment. Character assets and unlocked
difficulties are preserved. Backups use `embergrave_campaign_backup_` keys in
localStorage and do not appear as extra heroes in the save list.

Death (normal): respawn in town, lose 10% gold. Death (hardcore): the character is deleted. Forever.

---

## Project layout

| File | Purpose |
|---|---|
| `index.html` | Page shell, DOM containers for HUD/panels, script load order |
| `css/style.css` | All gothic UI styling (panels, tooltips, orbs, title screen) |
| `js/utils.js` | Seeded RNG, math, A* pathfinding, line-of-sight, iso transforms |
| `js/data.js` | **All content as data**: classes, 12 Vanguard skills, item bases, 27 affixes, 9 uniques, 9 enemy types, 8 elite modifiers, quests, NPCs, zones |
| `js/sprite_manifest.js` | Generated, file-compatible registry for every required sprite frame and lookup key |
| `js/sprite_assets.js` | Strict bundle loader, frame lookup, DOM icons, layered player rig, and sprite transforms |
| `js/audio.js` | Recorded soundtrack, menu and world effects, skill mixing and regional ambience |
| `js/mapgen.js` | Hand-laid town; seeded procedural wilderness (winding road, woods, camps) and crypt levels (rooms + corridors) |
| `js/items.js` | Loot rolls, affix tiers, rare/unique naming, grid-inventory math, valuation, vendor stock |
| `js/entities.js` | Player (stats, skills, buffs, leveling), monster AI (melee/ranged/casters/summoners/bosses), projectiles |
| `js/ui.js` | HUD orbs, belt, skill bindings, all panels, tooltips with equipped-item comparison, title screen, debug console |
| `js/game.js` | Main loop, isometric renderer, dynamic lighting, input/picking, quests, portals/shrines/exits, save/load (localStorage) |
| `tools/author_gameplay_art.py` | One-time normalizer/importer for approved painted source libraries; writes checked-in RGBA sources and provenance |
| `tools/import_authored_starter_loadouts.py` | Imports the five reviewed flattened starter sheets, alpha-cleans micro-islands, and records reproducible hashes |
| `tools/build_sprite_assets.py` | Strict pack-only atlas compiler; validates authored hashes/contracts and emits committed WebP assets and coverage metadata |
| `tools/validate_sprite_assets.py` | Coverage, dimension, alpha, decode, and deprecated-procedural-API guard |

Design notes:
- **Data-driven**: new enemies, affixes, uniques, skills, and quests are added by editing `data.js` only.
- **Deterministic worlds**: each hero gets a world seed; map layouts are reproducible per hero.
- **Rendering**: Three.js renders all five player classes, their equipment and the four Wildkeeper forms over HTTP. Other actors, terrain, walls, props, hazards, pickups, and icons use checked-in 2D frames. Canvas also draws dynamic effects, lighting, weather, maps, markers, and UI layout. Older renderer preferences and links also use 3D.
- **Session persistence**: cleared areas and dropped loot persist per map while the game runs; bosses stay dead across saves.

## Crafting at the Forge Altar

Follow the **gold anvil** beside the smith or on the map. Each new act opens
recipes at every forge, including earlier towns. Act IV starts in the cathedral.
Return to town to use its recipe. In co-op, the party shares the unlocks and
each hero uses their own materials and gold.

| Act | New recipes |
| --- | --- |
| I | **Salvage** identified enhanced or rare gear for one or two ordinary glyphs respectively. **Temper** common gear with one glyph. **Reweave** an identified rare with three glyphs, or use **Precision reforge** to reroll one property for one glyph and gold. |
| I | **Reforge** three identical glyphs into a different random glyph of the same rarity. **Distill** three matching healing or aether draughts into one stronger draught. Spare doses return to the pack. |
| II | **Cut a socket** for one glyph and 100 + 15 gold per item level. **Seat an inlay** for free. **Recover an inlay** intact for 50 + 5 gold per item level. |
| III | **Elevate** enhanced gear to rare with two glyphs and 200 + 20 gold per item level. Keep the current powers and sockets and gain two new properties. |
| IV | **Shape** two ordinary glyphs into any one ordinary glyph you choose for 250 gold. |
| V | **Masterwork** an identified rare with three glyphs and 500 + 50 gold per item level. Choose one permanent new property at its highest roll for the item level. Each rare can be masterworked once. |

Crafting materials are ordinary glyphs unless matching glyphs are being reforged
or an inlay is being seated. Unique and set equipment are protected. Recover all
inlays before salvaging. A precision lock or masterwork prevents salvage and
full reweaving. [Precision costs and locks](docs/ADVENTURE_UPGRADES.md#precision-reforging)
apply to subsequent rolls.

The forge can cut up to two sockets in Act II, three in III and four in IV and V,
within each item's limit. Glyphs have different effects on weapons and armor.
Use **Named glyph combinations** to see the order and bonuses. For example, put
Embers then Blood in a two-socket weapon for **Cinderoath**. Recovering either
glyph breaks the combination. You can also seat a glyph or jewel directly from
the pack by carrying it onto an item with an empty socket.

## Altar of Renewal

Look for the **teal circular arrow** in town. Choose **Reset attributes** or
**Reset skills**, review the point totals and confirm. Both are free and keep
all unspent points, equipment and levels. Attribute resets restore the class's
starting values. Skill resets clear perks, summons and skill bindings. Use the
**Assign** button to spend the returned points. The existing skill-reset tonic
still works away from town.

## Set items
Green-named **set pieces** drop from elites and bosses (two sets so far: the
martial *Vigil of the Ashen Watch* and the caster *Regalia of the First Witch*).
Wear 2 pieces for the first bonus, all 3 for the full power — tooltips show which
bonuses are live and which companion pieces you're missing.

## Roadmap (Stage 3 leftovers)
- More affix tiers, cave network side-dungeon
- Endgame dungeon with randomized modifiers, rare target-farm bosses
- Stamina, co-op-ready architecture



## Soundtrack and management screens

Recorded music is kept in `assets/music/`. **Black Rune Oath** accompanies the
main menu and character selection. **Snowy Mountain Vigil** plays in Frosthaven.
**White Breath, Iron Sky** plays in The Fallen North. Act II uses **Dusk in the
Empty Town** for its town and **Ash Dune Cathedral** in The Weeping Marsh. Act III
uses **Dusk in the Demonic Jungle** for its town and **Sombras del Infierno** in
The Shifting Wastes. Act V uses **Tour de Pierre Vieille** in The Breach and
**Ancient Tower** in the Cinderfields. The Bastion, River of Teeth, Court of
Masks and Throne include the same regional track in their exploration pool.

Beyond towns and their first outdoor areas, each zone entry randomly selects
**Caverns of Shadow**, **Cavern's Heart**, **Cave Echoes**, or that zone's regional
recording, avoiding the previous zone's selection. Both Act IV cathedral zones
include **Infernal Silence** in this pool. **Infernal Town at Dusk** remains
registered, awaiting a town destination: Act IV has no separate town.
**Hellscape Assault** takes over whenever a boss or miniboss has the large health
bar, then returns to the selected zone music once no boss remains engaged.

Recorded tracks loop; moving between areas sharing a song preserves its playback
position. Master and Music volume apply to every track. Cinderwatch and The Ashen
Fields retain synthesized ambience; later optional areas use the three cavern
tracks. See `assets/music/README.md` for the full file-to-zone mapping and run
`node tests/zone_boss_music_contract.mjs` for zone and encounter transition checks.

Open **Settings & Controls → Audio** to preview impacts, potions, rare loot
and level-ups. Use the speaker buttons to mute and restore individual channels.
The [sound effects guide](assets/sound-effects/README.md) describes the banks,
source credits and build tools. Run `npm run test:audio` to check the recordings
and gameplay. With a local server running, `npm run test:audio:browser` checks
actual playback in Chrome, including landing surfaces, loot filters, the skill
arena, cinematic cleanup, volume controls and overlap limits.

Click the minimap or press **M** for the area map. Click the map, press **M**
again or press **Escape** to close it. A blue ring names the destination of
your town portal on either side of the trip. Small chests show drops on
explored ground in the colors you chose for **Minimap dot** in the loot
filter. Pick up a drop to remove its marker.

Press **I** for equipment and the 10×4 pack. Search highlights matching items
and shows a count. Press **Escape** once to clear a search and again to close
the pack. **Tidy pack** fits the largest items first and keeps the original
layout if the new arrangement would leave an item out.

At a vendor, select an item to inspect its properties and equipped comparison,
then choose **Buy**. Right-clicking pack items sells them while the trading banner
is visible. At the Forge Altar, select a recipe and choose equipment from the
pack. A green check marks recipes you can complete with your current materials
and gold. **Fill from pack** adds ordinary glyphs or matching draughts. You can also
place materials in the four slots by hand. Check the preview and gold cost,
then **Strike the anvil**. Results go straight to the pack. Use **Keep working on
this item** to select the next recipe for the same gear. **Clear** or closing
the altar returns unspent materials. Collect any overflow at your feet.

**C** opens the full character sheet, including zero-value stats, recovery,
companion upkeep, class bonuses, and separate elemental resistances. Hover or
keyboard-focus any stat for its gameplay effects. Basic attack, LMB and RMB skills
show elemental damage per hit or pulse, immediate totals, and full-duration
damage-over-time totals. Values update while the sheet stays open. Read the
[character sheet calculation notes](docs/CHARACTER_SHEET.md) for timing and
conditional damage details. **Q** opens a
journal with act and status filters and a side-by-side quest list and details.
Select **Ready** to find turn-ins. Unexplored quests appear as sealed entries.

### Terrain traversal

Click-to-move uses shared terrain checks for pathfinding, smoothing and collision.
Heroes and mobile companions walk one-level slopes and automatically hop clear,
adjacent two-level ledges when that route is faster. Hops use the existing 0.42 s
animation and 0.65 s cooldown. Walls, buildings, blocking props, gaps and taller
cliffs are excluded from automatic hopping. Ground enemies follow walking routes.
**Space** retains manual traversal jumping toward the cursor. Ground clicks
account for the visible terrain height; a command issued during a hop takes effect
after landing.

### Review and regression checks

All 118 skills have dedicated dark-fantasy combat presentations. Open
`tests/skill_vfx_review.html` for an isolated skill atelier with replay, slow
motion, rank/perk selection and bright/dark stages. See
[the VFX runtime and review guide](docs/SKILL_VFX.md) and
[the measured QA report](tests/qa/skill_vfx/REPORT.md).

Looted chests retain an open, empty appearance when revisiting their map during
the same expedition. Sealed and ordinary caches drop their contents on
walkable ground even when the pack is full. Uncollected cache drops survive
travel and saving. Recovered quest chests show their completed state. Clicking an urn, barrel or crate starts
a short kick; it breaks at boot contact. Spell impacts retain their own timing.
Player deaths use `playerDeath.wav`, a short fall and gear impact routed through
the Sound Effects and Master controls.

- `tests/management_ui.html` exercises the real interfaces and player update loop
  using isolated saves, then provides populated screen previews. Use
  `?w=1920&h=1080`, `?w=1366&h=768`, or `?w=1024&h=768` for viewport checks.
- `tests/startup_music.html` checks real playback, Act I song assignments,
  transitions, looping, volume and autoplay recovery after a user gesture.
- `node tests/navigation_contract.mjs` checks terrain routes and movement.
- `node tests/management_contract.mjs` checks recipe eligibility and atomic packing.
- `tests/floor_opacity.html` checks opaque ground beneath walls and raised terrain
  with every level's materials at four camera positions. Add `?baseline=1` to
  reproduce the background leaks with the frozen old floor pass.
- `tests/prop_interactions.html` checks chest states, kick timing/interruption,
  object collision/loot and recorded player death audio, with replay controls.
- Retain `tests/town_layout_contract.mjs`, `tests/player_walk_cycle.html`,
  `tests/terrain_render_contract.html`, and `tests/character_game_integration.html`
  for town routes, legacy sprite animation, terrain drawing and live 3D equipment.

On Windows environments that restrict Node's parent-directory realpath checks,
run the Node contracts with `node --preserve-symlinks --preserve-symlinks-main`.

### Grounded skill sounds

All five classes now use recorded material layers for skill releases, impacts,
traps, companions, transformations and conditional passive effects. Audition them
in `tests/skill_audio_review.html`, including music and previous-sound comparisons.
See [skill sound design and verification](docs/SKILL_AUDIO.md) for sources,
controls and regression checks. The game still has no build step.

### Act II: Enemy attacks and skills

Act II's five adventure areas also have a curated enemy pass with warned attacks,
local encounter pools and bounded summons. See [the combat guide](docs/ACT2_ENEMIES.md)
and [validation results](tests/act2_enemy_results.md). Its isolated playable review
runs at `http://127.0.0.1:8748/tests/act2_review.html?enemyReview` after starting
`python tests/act2_enemy_server.py`.

### Act III: The Buried Imperial City

The six existing Act III adventure areas now use authored imperial ruins, distinct
entrances and seeded reconnecting routes. The Dig Camp gains an excavation
departure while retaining its services. See [the design and QA guide](docs/ACT3_DESIGN.md).
Run `python tests/act3_baseline.py` and `python tests/act3_server.py`, then open
`http://127.0.0.1:8743/tests/act3_review.html` for the isolated playable review.
