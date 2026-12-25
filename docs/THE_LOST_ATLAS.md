# The roads home

At Frosthaven, six wagons set out to carry the wounded. The one you find on
the road is the only one that came back. Ask Iven at the hearth about the
caravan. When Seraneth opens the ledger, look for the first driver's name.

[Watch the eight campaign films](roads/introductions.mp4) or
[preview the towns and dialogue](roads/index.html) without loading a
hero. The gallery works offline. Click a name to play the line or use the
arrows to change the picture.

## Playing this update

- **Dialogue.** Choose **Settings → Audio → Voice** to hear Bryn. Set the
  **Voices** slider separately from music and effects. **Listen again**
  repeats a conversation, including your hero’s question. The journal
  keeps quest text and recorded replies. Sella's testimony is read by a
  narrator. Her silence is part of the investigation. Check back with the
  residents after a rescue or a crossing. Ask Zara about the marks on her
  paper both before and after you open the market road.
- **Film library.** Open **Pause → Cinematics** for unlocked scenes and
  transcripts. **Escape** or **Skip scene** ends the current scene. You
  can turn automatic playback off under **Settings → Gameplay**.
- **Caches.** Open an ordinary cache or finish both stages of a sealed
  encounter to put rewards on nearby safe ground. A full pack is fine.
  Pick up individual items by their labels. Hold **Alt** to reveal filtered
  loot. Gold still uses the normal proximity pickup. Loose cache rewards
  return near the entrance when their old map has been regenerated.
- **Strongbox.** Four 10 × 6 pages hold 240 cells. Existing storage starts
  in Box 1. Click the desired tab before transferring. Shift-click moves
  an item on desktop. On a phone, open **Pack**, choose the item, then
  **More actions → Store in box**. An item never spans two pages.
- **Shrines.** Each field rolls at most one optional shrine event. The four
  90-second blessings are Fury, Haste, Refuge and Fortune. Travel waystones
  are separate. Their act tabs show attuned destinations and the next
  undiscovered stop. Expand the list to see the rest.

## Three routes through the campaign

Each act has an activity with its own progress, map markings and recorded
conversations. The small on-screen guide opens the register for your current
act. Progress and combat bonuses belong to that difficulty and region,
including its boss arenas. The main story can also be cleared by fighting
through the original gates.

### Act II · Greywater Landing

The landing is built on timber docks over open water. Meet Oris and speak
to Sella, Olli and Ysra. The large ferry bell lists five stranded passengers.

Ring a bell in the field to call the boat. Defeat two waves and spend four
seconds in the circle during each. A full toll stuns the pursuers and heals
everyone inside for 8% of their maximum life. The attackers vary by landing. Dain hears
three knocks and then two. At the pools, cut through the larvae and step
clear of the bloat. The bell draws shooters close enough for a melee hero
to reach them from the circle. Back on the docks, find Nell in her yellow shawl by the well or look for
Pell’s coil of rope near the smith. Each passenger has a new story to tell. Each rescue reduces incoming
damage in the marsh by 3%.

**The boat under the monastery.** Take *Below the Black Water*, visit the
stilt hamlet and bring Nell home. Return to her landing in the Weeping Marsh
to sail past the cantors. The Ritual Heart, Choirmaster and the separate
recovery of the second Embershard remain part of the investigation. Open
**The Mire Mother** in the journal to hear Little Tom’s last words again.

### Act III · Khal-Zahir

The survey camp surrounds a brass orrery. Walk down the mosaic to the dig
and follow the road to the caravan court. The six areas each have two
linked sundials. Turn the three rings until the lower symbols match their
targets. Work from the left when a wheel also advances its neighbour.

Each alignment adds 3% damage in the ruins. The first crossing pays a reward.
You can then use the same road in either direction.

**The king’s stair.** After rescuing Ilyan and reporting to Edran, cross the
sun road at the palace. From either end, take the stair into Azram’s arena.
Take his map and the last Embershard together at the throne.

### Act IV · The Shattered Cathedral

Explore the nave and three chapels. Enter Cinderwatch, release its first
soul and free the other two before facing the Empty Archangel. In the Heart,
break the three seals and bring the hilt, edge and point of the Warden’s
sword to the Last Bastion. You still carry all three Embershards.

Each of the four maps has a pair of mirrors. Listen to both memories to put a
name to a life. You can defer the choice. Once made on this difficulty, each
**Shelter** vow reduces incoming damage by 4% and each **Defiance** vow adds
5% damage in the Cathedral. A name restored in Cinderwatch or the Bastion
opens a route past the corresponding flank. An avoided guard grants no kill
credit or loot.

## After the throne

Choose an ending, then return to town. A completed save also works.
Frosthaven’s waystone offers both modes.

### The Lost Atlas · Solo

Open **The Lost Atlas** at a camp waystone or from the pause menu in camp.
Choose one of three routes. Each card shows a place, a condition and its
base marks. The choices favour missing charts, then missing field notes.

1. Find three survey tables and uncover 35% of the walkable ground. Only
   reachable tiles count. The guide can lead you to tables, unexplored ground
   or leave the route entirely up to you.
2. Find the fourth table for a recorded field note and two more marks.
   Reaching 65% adds another two marks. Open **Expedition log** to review
   the survey or return to camp. Pick up loose loot before heading back.
3. Deliver the charts for gold and equipment, or risk the unclaimed bonus
   on another road. Each expedition can cover five roads. Three completed
   roads or 14 marks earn a unique roll.
4. Returned charts and notes stay in the hero's collection. Defeat or
   abandonment costs the unclaimed bonus and unfinished survey. Saving
   during an expedition preserves the route, fog, survey tables, position,
   defeated enemies and floor drops separately from the campaign.

| Milestone | Permanent benefit |
|---|---|
| 3 different places | Choose an equipment category for delivery |
| 6 different places | See two paces farther on expeditions |
| 10 different places | A jewel accompanies every delivery |
| 15 complete field notes | Read Bryn's letter, visit Halla beside Bryn and choose any first road |

Replay Bryn’s letter under **Collected charts**. Halla can arrange the first
leg of future expeditions from any of the 15 destinations. Later legs still
offer three choices.

### Sunderstone Echoes

**Classic** keeps the three original encounters. **Crossroads** lets you pick
a boss and a curse together at each fork. Five bosses can appear. No boss
or curse repeats within a run. Finish all three battles for an extra jewel
or claim sooner. Solo rewards land at your feet in Frosthaven. Co-op awards
remain private and wait at the waystone if a pack is full.

## Multiplayer and release notes

The shared story runs through the Breach. Only the occupied area pauses
for a cinematic. Each player can skip independently, and the group resumes
when the viewers finish. Anyone can help hold the ferry circle. The host
chooses the party’s vows and Echo routes. The Atlas uses a solo hero’s own
discovery ledger. The client and relay must both run `embergrave-coop-14`.

Run `npm run test:saga` for the story, voice, multiplayer and exploration
checks. `npm run test:saga:combat` exercises ordinary encounters and the
five classes at all five landings on two different maps per landing.
To play through the browser checks, start `python serve.py` and
run `npm run test:saga:browser` with Chrome, Playwright and the project’s
supported Node version. The browser tests use isolated saves.

See [Cinematics](CINEMATICS.md), [voice generation](../assets/voices/README.md),
[Echoes](ADVENTURE_UPGRADES.md) and [deployment](DEPLOYMENT.md). The new
art was generated with the built-in `image_gen` tool. Prompts and filenames
are recorded alongside the [painted scenes](../assets/cinematics/visions/prompts.json)
and [landmarks, travelers and passengers](../assets/world/landmarks/prompts.json).
