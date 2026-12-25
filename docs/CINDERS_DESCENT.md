# Act V · The Throne of Cinders

After turning in **The Hollow King**, take the caravan, shrine or portal to
**the Breach**. Speak to **the Last Watchman** (Vael) and accept **The Veiled
Lord**. Talk to him again for the three optional quests. His three monuments
offer clues. Each time one of Hell’s rulers falls, its monument changes and
the Watch lights a fire.

Pin a quest in the journal for directions. In a discovered room, the marker
can point down the next road while the destination is still under the fog.
Every field has a travel shrine near its entrance. Attune it before moving on.

## The road through Hell

Each session rebuilds the roads through 40 named places. The five fields
hold 65 packs in total, plus three rulers. You can avoid some fights, lure
rival factions into each other or leave the main road to hunt for treasure.

| Normal level | Field | How to advance |
| --- | --- | --- |
| 21 | The Cinderfields | Kill the three Siege Guards. Turn the captured engine on the Bastion. |
| 22 | The Cinder Bastion | Defeat Kharos in the casting hall. Leave through the slag spillway. |
| 23 | The River of Teeth | Kill the three Debt Collectors and steal the ledger **or** defeat Ossian on the toll island. Lower the chain at the far landing. |
| 24 | The Court of Masks | Defeat Irix in the robing room. Take the road through the black stage. |
| 25 | The Throne of Cinders | Kill the four Veil Guards on the causeway. Tear the veil and enter the final arena. |

Listen for two hammer blows from Kharos, a low bell from Ossian and the
sound of splintering glass from Irix. The same sounds warn you when the
Veiled Lord uses their attacks. The visible warnings give you the same
information with sound off.

### Three ways to weaken the enemy

You can do these on the way in, before facing the local ruler. The changes
take effect immediately. Return to the Watchman to collect the quest rewards.

- **Cold Iron** — Flood the intake in the furnace gallery and choke the
  battlement flue. Each removes one blast from Kharos’s eruption. On low
  life he can still pour iron in front of him, then behind him.
- **The Price of Passage** — Steal the ledger to stop Ossian healing from
  the damage he deals with his special attacks. Stay in the eye of his ring
  and leave as it collapses. Complete **both** river routes for a unique item.
- **A Face of Her Own** — Break the mirrors in the Galleries of Fear and
  Mercy. Each removes one of Irix’s reflections. The real Irix keeps her
  beam and can raise a hollow crown at low life.

## Reading the packs

| Enemy | What to look for | Response |
| --- | --- | --- |
| Ironhorn | A straight charge lane, or a horn sweep up close | Step across the lane or behind the sweep. Strike while it’s exposed. |
| Brand Scribe | Two parallel brands with a gap between them | Start in the gap and leave it as soon as the first brands fade. |
| Scoria Jackal | A flanking run and a marked landing | Move out of the landing circle. Let it retreat while you deal with the pack. |
| Gorewing | Two overlapping wing sweeps | Get behind it or move into the first sweep after it ends. |
| Kiln Beetle | The shell flares and a circle appears under its target | Draw the pack into the circle and get out. The slag burns the beetle’s own pack. |
| Marrow Eel | A line of eruptions moving toward and past you | Dodge sideways. Backing straight up can take you into the next one. |
| Pallbearer | Green threads to wounded allies | Damage it before the chant finishes. When it casts a ring, stay in the eye or get outside. |
| Gilt Dancer | A narrow gold line, followed by a turn and a slash | Sidestep the first cut. Run behind the dancer as she turns back toward her starting point. |
| Crown Warden | Blue bonds protect its pack while it raises its shield | Step inside the ring and strike the Warden. That drops the protection and leaves it exposed. |

Defeat the last member of a nearby pack to free a soul and recover life and
aether. When an Ironhorn misses, a Warden’s guard breaks or a ruler finishes a special attack, it takes
35% extra damage for a short time. Your first hit in that window also restores
life and aether. Taking a new story objective or defeating a ruler for the
first time adds up to two healing and two aether draughts to available belt
space.

## The Last Veil

<details>
<summary>Final boss spoilers and tactics</summary>

The wounded Warden asks for the Embershards. Remember the promise you
made at the fire and look at her shadow. At 70% health, Seraneth’s sword
cuts through the disguise. The last shadow form begins at 35%.

Vethriss first offers a safe aisle and then burns it. His serpent form coils
and sheds its skin. In his last form, he turns the three rulers’ attacks
against you in order. Leave the marked kiln, return to the eye and slip past
the beams. Evade all three and the veil tears for four seconds, increasing
damage to Vethriss by 25%.

Every disabled bellows shrinks the kiln. The stolen ledger widens the safe
eye. Each broken mirror removes a beam. Once Vethriss falls, the hero joins
the three Embershards into the Core and seals the gates. Seraneth’s shadow
matches her movements. The quiet sword confirms her identity. She releases
the hero from the promise before the three choices appear. Any choice unlocks
the next difficulty and leaves the spoils available at the throne.

</details>

### Returning heroes

Progress is saved separately on each difficulty. Older saves with an earned
ending or a defeated Vethriss retain access. An unfinished descent uses the
new gates, even if an older save has the Throne shrine. Start at the Breach
and follow the first unfinished step. Broken machinery, the empty lectern and
shattered glass mark what you’ve already done. Optional rewards can be claimed once
per difficulty.

## Art and verification

The new attack and rescue sounds combine takes from the
[existing foley bank](../assets/sound-effects/README.md) on the audio clock.
They share the game’s sound effects volume and voice limits.

The [painted sources and prompts](../assets/act5_animations/painted/) include
twelve illustrated animation sheets and six environment paintings. The game
loads [packed WebP assets](../assets/act5_animations/packed/). Each enemy has
six distinct frames for each of idle, walk, basic attack, signature and death.
Rebuild the atlases and manifest with `python tools/import_act5_animations.py`
using Pillow. Use `--scenery-only` for the environment art or `--check` for a
read-only verification.

| Command from the repository root | Coverage |
| --- | --- |
| `npm run test:cinders` | Attack timing, counters, quest locks, saves, shrines, terrain, generated paths and packed art |
| `npm run test:cinders:browser` | Chrome through Playwright, with a desktop and two landscape phone sizes. Uses isolated saves and writes captures under `tmp/descent/` |
| `npm run test:cinders:expedition` | Full Normal run for each class on seed 7, including all three side objectives and Vethriss |
| `node tests/cinders_balance.mjs` | Isolated room trials for five classes across three seeds. Repeat with `--sabotage` for the weakened encounters |

The expedition pilot knows the map, uses level-21 ordinary gear and brings
a full belt. It moves and attacks through game commands. It can die. Try
`node tests/cinders_expedition.mjs --class=vanguard --seed=518 --route=ledger`
for a riskier route. Routes are `ledger`, `ossian` and `both`. The last
includes the forge and gallery detours. Simulated time excludes menus and
exploration time spent figuring out where to go.
