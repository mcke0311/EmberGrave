# Character animation

Five playable heroes and four Wildkeeper forms share a simulation clock.
Each has its own model, poses and movement. The game constructs the meshes and
rigs in Three.js at runtime. See [Character art](CHARACTER_ART.md) for the
model sources and painted surfaces.

## Review

Run `python serve.py` and open the
[character gallery](http://localhost:8741/tests/character_showcase.html).
Select **Portrait** and **Conversation** for facial and hand motion, or use
**Game angle** and quarter speed to follow footwork and cloth. Select an
outfit to inspect how movement changes under armor. The gallery offers 16
gameplay choices, dialogue and 14 cinematic clips. The guardian forms omit
the held draw and use their own natural surfaces.

For side-by-side review, open
[the animation comparison](http://localhost:8741/tests/class_animation_styles.html).
Enable **Show baseline** to compare the saved original renderer and the refined
renderer at the same time. The fixture is frozen under
`tests/fixtures/animation_before/` and is loaded only by review/tests.

The comparison covers nine rigs, all ten base states, held draw/channel,
charge/spin, airborne poses, and a twelve-second movement/combat/death sequence.
Use quarter speed, frame stepping, front/side/back views, field/veteran/mythic
equipment, contact rings, and gameplay-sized rendering. **Save comparison PNG**
creates a full-resolution image preview and a download link for the displayed
before/after boards. The saved renderer predates reach and search, so the
baseline panel holds idle for those two gestures.

## Poses and performance

`js/character_choreography3d.mjs` holds class stances and action keyframes.
`js/character_animation3d.mjs` evaluates 50 class clips across idle, walk,
attack, cast, kick, reach, search, hit, death and dead. Running adjusts stride
and the phase of the arm swing. Each action shifts the pelvis and shoulders
through anticipation, contact and recovery. During a fall the last pose also
serves as the held pose, with eyelids shut and cloth settled.

`js/character_cinematic3d.mjs` uses the scene clock for eye line, head tilt,
voice gestures, prop contact and kneeling. The performer can stow equipment,
point, open a palm or close a hand. Speech follows the gesture envelope and
class tempo. Hair, the four cape shapes and sixteen coat bones follow turns
and changes of speed. `js/character_focus3d.mjs` places the class spell effect
at the animated hand or staff.

`js/character_form_motion3d.mjs` samples each transformed pose. The wolf and
bear transfer weight through a skinned back. The Stone and Wrath forms move
their arms, fingers or fists independently of their planted legs. The
[Wildkeeper notes](WILDSHAPE.md) cover transitions and paw placement.

## Motion and ownership

`createAnimationController()` in `js/character_motion3d.mjs` owns simulation
history. `Player3D.update(player, dt)` updates a non-enumerable controller on the
player once per game tick, after movement and incoming damage. Renderers only
consume snapshots. Repeated views, equipment preparation, and afterimages do
not advance the live player's animation.

The compatible pose envelope remains `{ state, t, ang, ex }`. Optional
`ex.animation` carries ground contacts, gait phase, filtered speed, turn rate,
acceleration lean, secondary-motion lag, landing compression, action identity,
release markers, reaction direction, and a transition source snapshot. Existing
preview callers without that context sample deterministic standalone poses.

Contacts lock in the same ground coordinate system as the game's isometric
projection. Swing feet lift and travel to their next support position. On a
stop, lifted feet settle and feet step back into a comfortable stance one at a
time. Leg IK lowers the pelvis as needed to keep each foot within reach.
Footstep audio follows contacts, with simultaneous paw contacts combined into
one sound. Hops suspend foot locking. Transitions into and out of flight blend
the solved leg poses, avoiding a switch back to unsolved joint angles.

The Vanguard marches, the Ember Witch glides and the Gravebinder shuffles.
The Wildkeeper carries weight through a broader stance. The Veil Ranger
stays low. Wolf changes from walk to trot, Bear staggers its paw contacts,
Stone takes deliberate steps and Wrath has a longer predatory stride.

Controllers reset on loading a new player, changing map/form, explicit blinks,
afterimage travel, debug teleporting, and discontinuous position changes. No
controller state or reaction history is added to saves.

## Gameplay timing

`Player.startAction` adds visual identity and the simulation start timestamp.
`afterActionDelay` records a normalized release marker while forwarding the
original delay and callback unchanged. The controller uses simulation time so
actions begun before or during a player update do not acquire different visual
timing. Immediate releases, including a held shot's release, start at contact.
The animation sampler also supports multiple release markers.

Traveling cracks, delayed meteor impacts, and chained world explosions remain
world effects; they do not make the caster repeatedly re-wind a gesture. Damage,
projectile creation, movement, cooldowns, action durations, input gating, and
hit pauses retain their existing behavior. Hurt and block presentation uses
additive visual reactions, never a replacement gameplay action.

## Two-handed weapon grips

Bows use an open archery stance, an extended support arm, a cheek-level draw,
and a drawing elbow that stays back. The string and arrow nock travel together;
the bow limbs flex under tension. At release, the string returns immediately
while the drawing hand follows through before recovering. Held shots retain
the full draw until their existing release event.

The bow raises before drawing, and the torso turns with the drawing hand.
The drawing elbow travels in front of the body while the hand is low, then
lifts into the anchor. Recovery returns the hand forward before lowering the
bow. Interrupted draws blend along a raised arc with a smoothly changing elbow
direction, preventing the forearm from cutting through the chest.

Crossbows use a trigger-hand grip and an under-barrel support hand, rise to a
level aim, recoil at release, and recock during recovery. The bolt disappears
at the existing projectile marker. The hand, string, and bolt are separate
visual parts; this does not introduce a gameplay reload delay.

Arrows now spawn at the animated bow rest or crossbow rail socket. The release
sampler uses the live action clock, including immediate held shots, without
advancing animation history or relying on the last preview/rendered model.
Socket position includes facing, class proportions and actor scale. Shots retain
their launch height, including terrain elevation and jumps, as they travel;
their drawn direction follows the isometric velocity. All weapon-arrow skills
share this spawn path, including fans, piercing shots and ricochets.

Staffs and spears have the support grip ahead of the dominant hand. Their
guards, casting gestures, and thrusts are authored in the character's facing
frame so chest rotation cannot sweep the rear shaft through the torso. A shared
weapon reach constraint keeps both wrists within the existing arm lengths,
including interrupted actions and falls. Pose sampling resets every moving
weapon part, preserving deterministic previews and afterimages.

## Verification

Run `npm run test:characters` from the project root to exercise the rebuilt
surfaces, class and guardian motion, timing, transitions, cinematic poses and
gallery. The browser check uses the project's Playwright dependency, a local
Chrome installation and an ephemeral loopback server. It checks six viewport
sizes, keyboard controls, reduced motion, equipment restoration, transparent
PNG export and 8,870 full-length WebGL samples across all six outfits.

The following commands run individual checks and related regressions.

```text
node tests/character_rebuild_contract.mjs
node tests/character_animation3d_contract.mjs
node tests/character_showcase_browser.cjs
node tests/cinematic_pose_contract.mjs
node tests/wildshape_transition_contract.mjs
node tests/character_forms3d_contract.mjs
node tests/player_motion_contract.mjs
node tests/player_weapon_pose_contract.mjs
node tests/weapon_projectile_origin_contract.mjs
node tests/bow_arm_clearance_contract.mjs
node tests/player_animation_timing_contract.mjs
node tests/navigation_contract.mjs
node tests/player_death_sound_contract.mjs
node tests/three_character_contract.mjs
node tests/player_animation_benchmark.mjs --write
```

The rebuild contract checked 679 geometries over 3,534 sampled frames.
It verifies skin weights, mesh indices, deformed hems, robe lining, fingers,
expression and cast placement. It measures the visible surfaces of planted paws at
three speeds and tests repeatability after a fall or a change of outfit.

The animation contracts cover every class and weapon family, exact grips,
grounding, loop endpoints, corpses, finite transforms, and deterministic
scrubbing. New checks cover planted-foot drift, stop/start, reversals, repeated
attacks, held release, channel interruption, takeoff/landing, reactions,
teleports, death, render-order isolation, and 30/60/120 Hz consistency.

The weapon-specific contract adds 644,324 checks over all five classes, field
and mythic outfits, base and held/traversal states, and interrupted actions.
It checks shaft clearance against pelvis/spine/chest armor envelopes, exact
wrist attachment, a 0.58-unit full bow draw, bow-tip/string/nock alignment,
independent hand follow-through, crossbow recocking, release visibility, and
render-order isolation. The closest sampled shaft remained outside the armor
envelopes; maximum measured wrist error was below 0.000001 units.

The bow arm-clearance regression adds 873,600 checks for both upper arms and
forearms against a torso envelope expanded for sleeve/bracer thickness. It
covers all classes, field/mythic outfits, eight facings, complete clips,
repeated releases, and seven interrupted-action combinations. The shoulder
socket region is excluded because it joins the arm to the torso.

The projectile-origin contract checks socket projection against an independent
camera across all classes, both weapons, base/mythic gear, 16 facings, release
markers, elevation and jump offsets. It also checks stale animation snapshots,
render-order isolation, fan origins, aim, speed and target hits. Open
`tests/weapon_projectile_origin.html` for rendered checks and a frame-by-frame
gallery of ordinary and charged releases.

The timing regression executes both original and revised Player code and
compares accepted skills, action durations, scheduled callbacks, and resulting
event order/timestamps across 25 skill/ranged cases plus held-shot release.
The browser integration page `tests/character_game_integration.html` passed
798 checks covering every class and form, equipment changes, all 118 bespoke
items, afterimages, old saves and save/reload using an isolated in-memory store.
The armory passed 57,620 rendered checks across five classes, twelve weapon
families, ten states, eight directions and six samples, including GPU cleanup.
The form gallery passed 2,112 visibility and clipping checks. The cinematic
browser test covered all 20 scenes, including skip, fallback and replay.

The motion test measured planted-anchor drift and IK target error below
0.000001 model units. These measurements track the controller's target
positions. The rebuild test also checks the lowest deformed point of every
support paw against a separate tolerance of 0.008 units.

The saved [CPU benchmark](../tests/player_animation_performance.json) measures
nine equipped rigs per batch over 120 frames, with three warmups and nine
alternating runs. The 95th percentile was 0.985 ms for the saved baseline
and 0.717 ms for the new rigs, a 27.3% reduction on the test machine. The
measurement includes controller and skeleton updates and excludes GPU
rendering. It measures pose evaluation only. The renderer limits matrix
updates to the affected branches during IK and caches bounds on boot
vertices to skip parts that cannot touch the ground.
