# Wildkeeper forms

Wolf, Bear, Stone and Wrath of the Wild have their own geometry and movement
while retaining the gameplay footprints of the original forms. The
[character gallery](http://localhost:8741/tests/character_showcase.html?hero=form_apex)
lets you turn each form and inspect its face, gait and gestures.

`js/character_creatures3d.mjs` builds the four skeletons and their surfaces.
Wolf has a silver ruff, a tapered muzzle, separate toes and a long articulated
tail. Bear carries a pronounced shoulder hump over a broad tawny chest.
Stone has overlapping slabs, carved brows, moss and luminous cracks. Wrath
combines a branching crown, bark bindings, shoulder thorns and a heartstone.

`js/character_form_motion3d.mjs` coordinates the head, torso, pelvis and
limbs. The quadrupeds have a skinned back and separate foreleg and hindleg
bends. The paws roll through the stride. Ears, eyelids, jaws and tails move
with each animal's breathing, alertness and effort. The two upright forms
use broad gestures with their free arms. Each form has a distinct cast and
a collapse that settles into its resting pose.

`js/character_forms3d.mjs` uses each paw's sole, toe and rear edge to place
a tilted foot. The leg solver sets the hock angle, keeps the body within
reach of its contacts and locates the knee or elbow. Support blends out at
takeoff and back in on landing. The rebuild test measures the actual mesh
under every planted paw.

## Transformation presentation

`js/character_wildshape3d.mjs` owns the transition sampler, controller and
effects. The source model gathers down, dissolves into the destination,
and the destination unfolds before settling into its current action.
The sampler applies the gathering and rising poses to the skeleton before
solving contacts. A short crossfade and a small uniform scale change connect
the two silhouettes.

Entry takes 0.84 s for Wolf, 1.00 s for Bear, 1.12 s for Stone and 1.08 s for Wrath.
Reverting uses the departing form's duration. Leaf spirals, a ground ring
and a restrained central glow share each form's palette. Stone sheds
angular fragments. Both model layers are rendered only during their overlap.
Human weapon grips remain solved while the torso gathers.

`Player3D.update` advances a per-player controller using simulation delta.
`Player3D.draw` only consumes its snapshot. Loading a character does not
replay a shift. Map changes and death cancel it. Rapid changes select the
dominant silhouette and preserve the corresponding skeleton's pose.
Controllers and frames live in WeakMaps and never enter saves.

Stats, mana costs, damage, action release times, input and movement apply
on their existing game timings. Presentation does not lock the player.

## Review and verification

Run `python serve.py`, then open
[the form gallery](http://localhost:8741/tests/character_forms3d.html).
Use Transform, Revert, Change beast, Pause and Transition progress to
inspect each transition. The facing and animation selectors also review
normal movement and combat. The gallery checks 2,112 visible, unclipped
frames across eight facings and all three transition paths.

`tests/wildshape_game.html` drives the real game loop with an isolated hero
and in-memory saves. It exercises actual form skills, reversion, immediate
gameplay effects, equipment restoration, repeated draws, rapid changes,
death cancellation and save isolation.

Run the regression checks from the project root.

```text
node tests/character_rebuild_contract.mjs
node tests/character_forms3d_contract.mjs
node tests/wildshape_transition_contract.mjs
node tests/player_motion_contract.mjs
node tests/character_animation3d_contract.mjs
node tests/player_animation_timing_contract.mjs
```

The existing `tests/character_game_integration.html` also passes its 798
checks for equipment transactions, all classes and forms, older saves,
mandatory 3D rendering and WebGL failure handling.

## Summoned companions

The wolf, Thornback Boar, Spirit Hawk, Guardian Bear and Ent Guardian
have their own [models and motion](../tools/wildkeeper_models.mjs).
The wolf trots in diagonal pairs. The boar and bear use a four-beat
gait. The hawk extends its talons on contact as it continues its orbit.
The Ent has its own branching crown and root hands.

The [companion renderer and checks](GRAVEBINDER.md#art-and-checks) cover
both classes. Run `node tools/bake_gravebinder_minions.cjs --preview wolf boar hawk bear ent`
to view just the Wildkeeper's group. The browser uses a
[packed sheet](../assets/sprites/packed/actors/summons/) for each summon,
leaving the live 3D player transformations independent.
