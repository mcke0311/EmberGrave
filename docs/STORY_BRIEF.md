# Campaign story contract

This is the campaign’s story reference, adapted from the supplied Act I ending
and Acts II–V brief. Keep the game’s original names, as explicitly chosen by the
user. New quests, dialogue, cinematics and art should preserve these beats.

| Brief name | Game name |
|---|---|
| Worldstone / fragments | Sunderstone / Embershards |
| Sanctuary | The Waking World |
| Deckard Cain / Horadrim | Archivist Edran Vael / the Archivists |
| Baal | The Render |
| Tyrael | Warden-Aspect Seraneth |
| Belial | Vethriss, the Veiled Lord |
| Tristram / Pandemonium Fortress / Mount Arreat | Cinderwatch / the Last Bastion / Mount Karrhal |

Act titles, the Silent Choir, Khal-Zahir, the Mire Mother, Azram, the Empty
Archangel and Malthoron retain their existing names. The Ashen Marches remains
an optional region; it is not an extra numbered act.

## Throughline

Seraneth guarded the Sunderstone under Mount Karrhal for three hundred
years. When the Render turned the seal against the Waking World, she broke
it. An Embershard punched through the lid of Korvath’s grave in the
Shattered Temple and lodged in his chest. It woke him in the last night
of his life. He gave the order to hold the gate until dawn.

On the road to Frosthaven, the hero rescues Mara and Iven. Out beyond
the wall, Bryn tells of burying his brother under the pines. Korvath’s
command called him out of the snow. He walked back to his post and
asked Bryn who was in his grave.
When the third beacon breaks, Korvath’s three Oathsworn rise as zombies,
one at each ruined stone. Put them to rest, enter the Shattered Temple,
defeat Korvath and recover the Silent Choir’s orders. Five wagons carried
harvested Embershards south to Greywater.

Oris watched six passengers step off his ferry and finish the crossing
underwater. Investigate the Quieting and follow the Choir’s trail to
Khal-Zahir. There Edran shows how little the excavators understood of
the buried city. The dome they studied for twenty years is a streetlamp.

The Cathedral builds rooms out of memory. In one, Ilyan finds his mother
at the supper table with another version of himself. Beyond the Breach,
the Last Watchman has seen strangers return wearing her face. Her warning
foreshadows the choice of whom to trust at the throne.

Three endings leave three different consequences. The Lost Atlas returns
to the missing drivers. All fifteen field notes unlock a letter from Bryn
whose first paragraph depends on the choice, followed by a chance to ask
Halla who made it home.

## Required campaign beats and implementation

**The Last Warm Wall** starts on the snowy road to Frosthaven. Bryn calls
the hero toward shelter. A fallen guard rises beside a roadside grave.
At a wrecked caravan the hero defeats three risen and rescues Mara
and Iven, who follow with Bryn toward the wall. Two more risen guard the approach.
The watch's supply cache contains two healing draughts. Beyond it, **the Rimebound
Captain**, an undead officer who can no longer end his watch, bars the courtyard.
His frost slams mark their exact damage radius for 1.1 seconds and leave a
1.25-second recovery window. At half health he moves faster and slams more often;
two risen answer him at 50% health and another two at 25%, with at most two living
reinforcements. His defeat releases the gate and ends any surviving summons.
The travelers appear safely beside the hearth after the rescue. Seraneth's
first response at the hearth is "The light spared you. It did not spare them."
The first campaign quest remains **The Light That Lied**, with its existing
eight wilderness kills and rewards. The prologue's kills do not count toward it.
Optional conversations expand on Seraneth’s account of the breaking.

The encounter uses installed art and soundtrack, nonblocking captions, and
movement/attack/healing hints. Its first-play pacing target is 6–7 minutes, with
no enforced waits. Companions cannot be attacked or block the hero; they shelter
outside the final fights, and town entry never waits on their pathfinding.
`flags.opening` version 2 stores checkpoints, rescue and supply progress, boss
health and phase, finite reinforcement waves and defeated enemies, along with
uncollected opening loot. Version 1 saves retain their stage: saves at gate combat
bypass the rescue but meet the captain, and an already-cleared gate stays open.
Completed or legacy heroes do not replay. Skip, normal death followed by
return to town, or early travel ends staging; hardcore death remains permanent.
Older saves without this record continue loading at their home town.

Review or play with isolated saves at `tests/opening.html`. Its walkthrough
uses actual starter equipment, movement and combat for every class, plus optional
Gravebinder and Wildkeeper summon walkthroughs. Scene controls inspect the rescue,
escort, supplies, captain, second phase, frost warning and hearth arrival. Run
`node --preserve-symlinks --preserve-symlinks-main tests/opening_contract.mjs`
for checkpoints, reachability, skipping, old saves and failed-transition checks.

| Act | Required story | Playable implementation |
|---|---|---|
| I ending | Someone harvests fragments and transports them south. | The orders recovered from the temple identify the Silent Choir, five loads of Embershards and the route to Greywater at the end of `q9`. |
| II | Fragments awaken buried spirits. The Quieting takes speech, dreams and fear; people calmly enter the swamp and disappear. | `q10` requires three separate conversations in Greywater Landing: Sella’s lost voice, Olli’s missing dreams and Ysra’s account of the disappearances. A separate narrator reads Sella’s written testimony. |
| II | Enter flooded crypts under an abandoned monastery and hunt the Silent Choir. | The monastery entrance leads to flooded crypts. `q11` requires destroying the Drowned Ritual Heart and defeating High Choirmaster Vorthel. |
| II boss and ending | The Mire Mother comprises the marsh’s consumed bodies and guards a fragment in her chest. Recover it before the cult transports it onward; discover a gateway under an ancient city. | `q12` requires the Choir quest, the boss kill and a separate shard recovery. Her remains carry plans for the gateway beneath Khal-Zahir. Killing her early cannot skip Oris’s quest chain. |
| III | Earthquakes uncover a buried desert city erased after its rulers contacted Hell. Shards restart machines and impossible passages. | Edran provides this history from the Dig Camp. `q13` leads into an accessible underground market, with three relays and six specifically identified Gilded Constructs to disable/destroy. |
| III | Explore shifting tombs, free an imprisoned scholar, and enter the undead king’s palace. | Each expedition generates its own tomb layout. `q14` requires finding and freeing Scholar Ilyan; ordinary kills cannot substitute. The scholar’s rescue leads to the palace. |
| III returning scholar | The town scholar recognizes links to the ancient antagonist’s forgotten experiments. | Edran connects the symbols to the Render’s forgotten Sunderstone experiments; Ilyan confirms the palace inscriptions. |
| III boss and ending | Azram is an undead king fused to a fragment, with gold plates and chained souls. He summons enemies from earlier areas through portals. His map reveals Malthoron’s suspended cathedral. | Azram’s combat summons earlier enemies after a health threshold. `q15` requires the scholar quest, the boss kill and collecting the fortress map at the throne. |
| IV | A dimensional gothic fortress changes every level and incorporates shard-touched memories. | The nave leads to three memory chapels. A circuit through the Heart links the seal chambers. Cinderwatch and the Last Bastion are required chapters, each with an optional quest from Edran. See [The Cathedral of the Fallen](CATHEDRAL_DESIGN.md). |
| IV | Rescue souls, break Quieting seals, find the shattered sword and confront demonic Choir priests. | `q16` requires freeing Cinderwatch, rescuing the other two souls and defeating the Empty Archangel. In `q17`, defeat three Hierophants, break their seals, recover three sword pieces, reforge the sword at the Bastion and defeat Malthoron. Progress survives regenerated maps. |
| IV midpoint | A soulless false angel, made from discarded Warden armor and corrupted stone, uses the Warden’s voice. | The Empty Archangel’s briefing and combat dialogue establish this identity. Rescue the souls to break its ward. |
| IV boss and ending | Malthoron sheds human armor, revealing darkness and screaming souls. His destruction collapses the shards into a portal into Hell; someone else guided him. | Health phases announce the armor shedding and change the final silhouette to a wraith. Complete the cathedral objectives and use the shard portal to enter the Breach; the turn-in establishes the hidden master. |
| V | A bleak Hell made from fallen demon kingdoms, with ash rivers, impaled fields, ruins and rival enemies. Stop a permanent bridge into the mortal world. | In the Cinderfields the Legion and Brood fight over a siege engine. Turn it on the Bastion, cross the River of Teeth, break through the Court of Masks and tear the veil at the Throne. See [Act V](CINDERS_DESCENT.md). |
| V twist | The Lord of Lies used Malthoron solely to gather fragments, intending to create a controllable core and manipulate kingdoms internally. | Both the final quest and Vethriss’s confrontation explicitly state this motive. |
| V final fight | A wounded friend asks for the shards, becomes a fast serpent with illusions, then a towering shadow copying previous act bosses. | Vethriss starts with authored wounded-Seraneth poses, a wounded display name and a surrender appeal. Health thresholds change the silhouette to serpent and then a towering shadow. The Warden’s safe aisle closes, the serpent sheds a ring after lunging, and the shadow recalls Kharos, Ossian and Irix in a single sequence. Earlier boss memories still appear. The player can weaken each ruler’s attack on the journey to the throne. |
| V choice | Destroy: permanently unstable barrier. Seal: eventual guardian corruption. Give to the Warden: the Warden returns visibly changed. | All three distinct endings are selectable and saved. Choosing an ending also claims the finale and unlocks the next difficulty. Reloading after the final kill restores an unchosen ending prompt. |

## Boss art and encounters

The six main bosses now have 96 authored combat poses across 16 forms. Mire
Mother's victims and chest fragment, Azram's gold plates and chained souls, the
Empty Archangel's hollow Warden armor and Malthoron's exposed screaming souls
appear in the sprites. Five separate armor pieces fall during Malthoron's
transitions. Their arena, warning, recovery, summon and retreat rules are described
in [the encounter guide](BOSS_ENCOUNTERS.md). The shard and map recoveries remain
separate interactive story actions after the kill.

## Campaign cinematics

[The seven films](CINEMATICS.md) include the solo prologue, five act
introductions and a short interlude when the third beacon shatters.
Seraneth tells how Korvath woke. Bryn’s memory shows the cost of his
command, and Halvar names the three guards and warns how they fight.
In co-op, the party shares the act introductions and the interlude in
the affected area. The core decision and epilogues play out in the world.

## Alternate routes and saved choices

The [regional guide](THE_LOST_ATLAS.md) lists the ferry, sundials and mirror
pairs. Rescue Nell to reach the crypt by water. Open the palace stair to
reach Azram without clearing the court. Restoring Jory or Fen frees their
respective flank. These routes satisfy passage requirements without granting
unearned combat rewards. The remaining main objectives still apply.

First-time players can hear the whole story in English. The [voice bank](../assets/voices/README.md)
contains the quest briefings and turn-ins, optional conversations, hero
questions for each class, written testimony, ritual encounters, bosses,
exploration notes, and every scene. The five acts and three endings are
playable solo. Co-op parties share the five act introductions.

## Regression checks

- `tests/story_campaign_contract.mjs`: production quest events, duplicate
  prevention, specific kill targets, early boss recovery, mandatory story
  prerequisites, soul/seal wards (including damage over time), saved progress,
  legacy completed quests and earned rewards, seeded objective reachability, required installed
  art, market travel links, Hell faction targeting, actual phase changes,
  copied boss attacks and all three ending records.
- `tests/story_campaign.html`: an isolated browser hero/save store checks the
  NPC dialogue UI, playable objectives, portal transition, loaded/rendered
  scenes, final silhouettes and ending choices. Its controls provide review
  scenes without modifying a real saved hero.
- `tests/cinematics_contract.mjs`, `tests/cinematics_browser.cjs` and
  `tests/cinematics_progression_browser.cjs`: scene lifecycle, combat freeze,
  viewing migration, every scene/class/form, replay isolation, campaign hooks,
  portal continuation, ending persistence and trusted phone input.

Run the Node check with `node tests/story_campaign_contract.mjs`. If a Windows
sandbox blocks Node’s entry-path canonicalization, use
`node --preserve-symlinks --preserve-symlinks-main tests/story_campaign_contract.mjs`.
Serve the game and open `tests/story_campaign.html` for browser QA.
