# Live cinematics

The Sunderstone saga has 20 scenes. A first journey includes 17 campaign
scenes and one ending, totaling 289 seconds. Revision 4 contains 97 directed
shots, 67 spoken cues and 20 original paintings. Each scene combines a
short painted memory with the live world, the equipped hero, staged actors
and synchronized music and sound. The opening stays playable. Bryn and the
travelers speak as the player makes their way to the hearth.

The missing wagons connect the acts. The ledger shows Halla's name being
struck out, then traces the road to Greywater. Listen for the line Seraneth
first speaks by the hearth. The armor remembers only the beginning, while the
impostor knows the rest. Returning all fifteen field notes to the Lost Atlas
opens a final letter and a conversation in Frosthaven.

[Watch the Act II–IV introductions](roads/introductions.mp4) in 58 seconds.
The preview uses the replay camera at 1600 × 900 and 30 frames per second.
It combines the game’s caption timings, synthetic dialogue, recorded regional
score and programmed sound cues. The skip button is hidden for the recording.
At Khal-Zahir, three brass moons light the path to a doorway on the coast.
In the Cathedral, the figure in the mirror comes from the same painting
as the bakery memory. Its light fades on Edran’s hand as the glass clears.

## Voice and captions

The [English dialogue bank](../assets/voices/README.md) uses synthetic voices
rendered offline. Scene startup prepares only the required recordings. Each
line follows its caption clock, including after pausing, seeking or switching
tabs. A skipped scene releases the voice and restores the music mix. Missing
audio leaves the caption available. Use **Settings → Audio → Voices** for
the level or **Voice** to hear a sample. The scene library also keeps an
ordered text record of the visible actions.

## Scene inventory

| ID | Scene | Successful trigger | Seconds |
|---|---|---|---:|
| `oathsworn` | The Oathsworn Rise | Third beacon destroyed | 10 |
| `korvath` | The Oathbreaker | First eligible Korvath activation | 10 |
| `ledger` | The Missing Passengers | `q9` turn-in | 18 |
| `quieting` | The Quieting | Weeping Marsh with `q10` accepted | 20 |
| `mire_mother` | Under the Water | First Mire Mother activation | 10 |
| `mire_shard` | A Gateway Beneath the Sand | Separate shard collection | 18 |
| `dig` | What the Quakes Uncovered | Dig Camp arrival | 18 |
| `ilyan` | The Imprisoned Archivist | Ilyan rescued | 12 |
| `azram` | The Gilded King | First Azram activation | 10 |
| `fortress_map` | The Suspended Fortress | Separate fortress map collection | 18 |
| `cathedral` | The Baker’s Daughter | Cathedral entry | 20 |
| `empty_archangel` | The Borrowed Voice | Activation after soul ward breaks | 10 |
| `malthoron` | The Hollow King | Activation after all cathedral requirements | 10 |
| `hell_portal` | His Son’s Face | Valid unlocked Hell portal use | 22 |
| `breach` | The Breach | Breach arrival | 18 |
| `vethriss` | The Wounded Warden | First Vethriss activation | 20 |
| `core` | The Last Core | Vethriss defeated | 10 |
| `ending_destroy` | Destroy the Core | Destroy selected and saved | 35 |
| `ending_seal` | Seal It Away | Seal selected and saved | 35 |
| `ending_give` | Give It to Seraneth | Give selected and saved | 35 |

## Controls and accessibility

Every scene provides an immediately available **Skip scene** button and Escape
shortcut, including during asset loading. Completion and skipping share one
cleanup path. **Settings → Gameplay → Automatic cinematics** disables automatic
playback while unlocking reached scenes for later viewing. **Pause → Cinematics**
lists discovered moments, their transcripts and Replay buttons. Unchosen endings
remain locked. Keyboard focus stays inside the scene or library. The skip target
is at least 46px high and respects phone safe areas.

The operating system's reduced-motion preference selects one fixed view per stage and
restrained transitions/effects while retaining the physical story actions,
including the villagers walking into water. Hidden tabs
and a phone's portrait rotation gate suspend the cinematic clock. If cinematic
art fails or its loading times out, the transcript of dialogue and silent actions replaces the
presentation, with Continue/Escape and timed completion still available.

## Runtime and persistence

`js/cinematic_scenes.js` defines explicit shots, stage transitions, actor clips,
contact markers, caption intervals and audio cues. `js/cinematics.js` exposes `request(sceneId, context)`, `tick(dt)`,
`cancel(reason)`, `state`, `active` and render hooks. `request` resolves exactly
once with `completed`, `skipped` or `cancelled`. Campaign continuation callbacks
resume only after completion/skip in their original world and map. Travel, quit,
death or replacing the hero cancels obsolete continuations.

In solo play, gameplay time stops during presentation and library browsing.
Combat, hazards, projectiles, buffs, cooldowns and minions pause together. The scene
clock runs independently. Actors use render-only views. `js/cinematic_presentation.js`
samples actors, props and named effect intervals from absolute time. Each shot can
place its subject at a normalized screen position with `frame: [x, y]`. Shots cut directly
by default. An explicit fade marks a change of location. Cathedral islands and bridge layers assemble
without changing collision, navigation or the map seed. Input, camera, overlays,
owned sound sources and temporary music gain are restored through one cleanup path.
Native weather and environmental ambience use the presentation clock while the
simulation stays frozen. Reduced motion holds that ambience at a fixed frame.
Collected-object markers yield to staged props without changing the campaign map.

The world renderer projects terrain, culling, actors, shadows and effects at the
cinematic zoom. The Cathedral sky stays at display
resolution during a zoom. The floor renderer reuses painted world pixels
until the visible rectangle reaches their edges. Seeking resets the view. A separate 768px hero renderer (512px on phone layouts)
preserves equipped models and active forms; core light illuminates their materials.
The film renderer also smooths face/hand contours and rounds starter boot toes,
with its own fill and rim lighting.
`js/character_cinematic3d.mjs` supplies grounded interaction/strike/recoil poses,
distance-based planted feet and weapon stowing. Props use live hand or form contact
anchors. Normal gameplay keeps its own renderer, equipment placement and clock.

Destroy cuts from the warning to the strained core, then the last shard.
Two blows at 10.38 and 12.92 seconds trigger the break at 14. The cooling
fragments and open fissures give way to the road home at 27 seconds.
Seal switches to a guarded hidden
vault at 19, matching the position and scale of the enclosure on either side of
the cut. Give transfers the core at 11.5, changes Seraneth's eyes, closes her
portal and leaves a shadow behind. The Breach includes a separate animated
ash-wastes outlook. Malthoron’s portal frames the Burning Hells horizon above
the stone threshold of the Breach. On natural completion of The Last Core, the
hero holds the last pose. The choice panel uses the side of the frame away from
the core, including in the fixed reduced-motion view.

## Co-op through the Breach

Area events carry a unique event ID, location and scene identifier. The
original Oathsworn and Korvath events also accept legacy movie paths. A
rescue, object activation or quest turn-in must reach the saved campaign
before its scene starts. A failed save leaves the action available to retry.
Players arriving during an introduction join its viewing group. Quest
receipts in the area wait for the scene to finish.
Each viewer plays the same directed scene in a local copy of
that area with their own equipment and Wildkeeper form. Skipping, finishing or
disabling automatic playback acknowledges that viewer’s event. The worker owns
the area pause and the continuation. Early finishers see a waiting message
until the host releases the area. Other occupied areas keep advancing.
Disconnected viewers leave the wait set. At 45 seconds the worker releases any
remaining viewers by event ID and resumes the encounter once.

Replay constructs a separate map and hero presentation with the current class,
equipment and Wildkeeper form. That world is scoped to synchronous rendering;
loading never replaces the campaign's state. Replay cannot award loot, complete
quests, select an ending or save a hero. Production definitions contain no
progression writes.

`characterFlags.cinematics = {v:1, seen:{}, unlocked:{}}` belongs to the hero,
independent of difficulty. Unlocks are saved when a moment is reached. Completed
or deliberately skipped scenes become seen. Legacy video/illustration flags and
already-passed milestones across saved difficulty campaigns migrate on load,
avoiding a backlog for established heroes. Ending selection, its library unlock,
finale reward and difficulty unlock are saved before the ending starts. Loading
after an unchosen finale restores the three-choice prompt.

## Review and validation

Serve this checkout with `python serve.py`, then open
`tests/cinematics_review.html`. Its isolated in-memory store, scene/class/form/gear
pickers, two world seeds, timeline seeking, frame stepping, shot labels, caption hiding, playback,
pause, skip, reduced-motion and missing-asset controls cover all 20 scenes.
**Compare original** plays the frozen first-release catalog/director/CSS beside
the new direction. Hidden comparisons stop playing. A scene can be selected directly with
`tests/cinematics_review.html?scene=ilyan`. Real hero saves are never used.

Run `npm run test:cinematics` with Chrome and Playwright available. Set
`GAME_REVIEW_URL` when serving on a port other than 8741. On restricted Windows
hosts, use `node --preserve-symlinks --preserve-symlinks-main` for each test file.

- `cinematic_pose_contract.mjs`: all cinematic clips, classes and forms; independent
  sampling, planted feet, finite transforms and normal equipment restoration.
- `cinematics_contract.mjs`: 20 definitions, activation gates, freeze, duplicate
  triggers, natural completion, rapid skip, interruption, automatic-off behavior,
  difficulty-independent history, legacy saves and caption fallback.
- `cinematics_browser.cjs`: real rendering of every scene, five classes and four
  Wildkeeper forms, replay/save isolation, keyboard focus and durable choices.
- `cinematics_progression_browser.cjs`: actual beacons, quest rewards, separate
  shard/map recovery, Ilyan rescue, wards, portal continuation, interrupted-ending
  reload, library locks/transcripts and trusted touch on 844×390 and 568×320.
- `cinematics_direction_browser.cjs`: exact presentation-state equality after
  backward/forward seeking through all 97 shots, rendered-frame comparison with
  a small GPU/scenery blending tolerance, contact/cue timing, each ending-shot
  interruption, inward shard travel, pixel visibility through the Hell portal,
  real missing-atlas fallback and 54 class/form/gear/layout cases.
- `cinematics_review_browser.cjs`: timeline, stepping, stage switching, caption
  hiding, original comparison, form/gear pickers and storage isolation, plus
  the original campaign browser review.
- `cinematics_performance.cjs`: two alternating pairs on matching camera paths;
  ordinary zoom, matching-projection control and directed presentation at 844×390,
  1080p and 4K. Covers contact close shots, shatter, assembly and distant conflict.
  Reports CPU submission timing; it does not estimate phone FPS or GPU cost.

Browser screenshots and timing evidence are written to ignored `tmp/cinematics/`
and `tmp/cinematics-direction/`. To capture the immediate before-and-after
comparison, serve each revision in turn, set `GAME_REVIEW_URL` to that server
and run `node tests/cinematics_comparison.cjs before` or
`node tests/cinematics_comparison.cjs after` from the updated checkout.
Open `tmp/cinematics-overhaul/index.html` to compare 39 matched moments from
all 20 scenes with captions on or off, two map seeds and all three viewport sizes.
The co-op runtime and browser suites also exercise individual viewer completion,
automatic playback, disconnect and timeout.
The campaign and opening suites exercise story triggers and boss activation. Touch playthroughs exercise the complete opening and
the Captain’s courtyard approach. A three-client co-op run covers different
completion times alongside an occupied Frosthaven.

### Performance of the revised scenes

These Chrome measurements use seed `7136411` and the current scenes.
Each run has 45 warm-up frames and 90 measured frames over a three-second
camera path. Each value is the average of two runs, in milliseconds of CPU
submission time. Projection uses the ordinary renderer with the same camera
as the directed scene. The measurements exclude file loading and GPU completion.
Run `npm run test:cinematics:performance` to refresh the samples in
`tmp/cinematics/performance.json`.

| Viewport | Story beat | Gameplay median | Projection median | Scene median | Scene p95 |
|---|---|---:|---:|---:|---:|
| 844×390 | Contact close shot | 0.85 | 0.85 | 0.75 | 1.15 |
| 844×390 | Shatter peak | 0.80 | 0.95 | 0.90 | 2.10 |
| 844×390 | Island assembly | 1.30 | 1.30 | 1.25 | 2.35 |
| 844×390 | Distant conflict | 0.90 | 0.60 | 0.80 | 1.05 |
| 1920×1080 | Contact close shot | 1.15 | 0.75 | 0.70 | 0.95 |
| 1920×1080 | Shatter peak | 1.05 | 0.85 | 1.10 | 1.45 |
| 1920×1080 | Island assembly | 2.25 | 1.90 | 1.80 | 3.45 |
| 1920×1080 | Distant conflict | 0.70 | 0.60 | 0.60 | 0.85 |
| 3840×2160 | Contact close shot | 1.00 | 1.05 | 0.95 | 1.85 |
| 3840×2160 | Shatter peak | 1.05 | 1.05 | 1.20 | 1.55 |
| 3840×2160 | Island assembly | 3.45 | 3.75 | 3.30 | 6.65 |
| 3840×2160 | Distant conflict | 1.35 | 0.90 | 1.25 | 1.80 |

## Cinematic artwork

The built-in `image_gen` tool produced the 20 painted memories, the ledger
spread, the sea beyond the gate, Edran at the mirror and the Atlas homecoming illustration. [Exact prompts and file keys](../assets/cinematics/visions/prompts.json)
are stored beside the PNGs. The ledger's lettering, cancellations and route
are drawn at runtime. The 1672 × 941 source dimensions determine the ink
positions. Run `node tests/dialogue_contract.cjs` to verify the images and
timing windows. `node tests/dialogue_browser.cjs` decodes every take.

Five original transparent atlases were generated with the built-in `image_gen`
tool: `props`, `warden`, `people`, `walkers` and `warriors`. The 64 registered cells
include core/fracture parts, parchment, bindings, ward enclosures, portal layers,
debris, scholar/warden interactions, villager strides and Oathsworn awakenings.
Original RGBA PNGs are saved in `assets/cinematics/source/`; runtime lossless WebPs
are in `assets/cinematics/`. Exact prompt sets, identity references and output
paths are recorded in `assets/cinematics/prompts.json`. Rebuild encodings with
`python tools/build_cinematic_assets.py` (Pillow); no resizing or alpha removal.
Figure registration isolates connected silhouettes once during preload, retaining
feet/weapons that extend past grid boundaries and excluding neighboring figures.
