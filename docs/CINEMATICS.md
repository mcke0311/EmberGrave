# Embergrave · Campaign films

[Watch all eight · 2:36](roads/introductions.mp4) · [Chapter gallery](roads/index.html) · [Review player](../tests/cinematics_review.html)

An Embershard pierces Korvath’s tomb and wakes the dead commander.
Bryn remembers what happened to his brother when Korvath called the
watch back to the gate. Later, Halvar names each guard as the three
broken beacons flare up across the Fallen North. In the Shattered Temple,
Vorthel sees his chance to steal two of the three Embershards.

| Time | Film | Voices | First played | Scene ID |
|---|---|---|---|---|
| 00:00–00:30 | Embergrave | Seraneth and Korvath | New solo hero, before the road to Frosthaven | game_intro |
| 00:30–00:50 | The Fallen North | Bryn and Korvath | First departure into the northern wilderness | act1 |
| 00:50–01:03 | The Oathsworn Rise | Halvar | Third distinct beacon destroyed | oathsworn |
| 01:03–01:15.8 | The Silent Choir | Vorthel and Korvath | Korvath reaches half health in his arena | theft |
| 01:15.8–01:35.8 | The Weeping Marsh | Oris | Greywater Landing | act2 |
| 01:35.8–01:55.8 | The City Beneath the Sand | Edran Vael | Dig Camp | act3 |
| 01:55.8–02:15.8 | The Shattered Cathedral | Ilyan | The Drifting Cathedral | act4 |
| 02:15.8–02:35.8 | The Throne of Cinders | The Last Watchman | The Breach | act5 |

## Playback

- Choose **Skip scene** or press **Escape**. Co-op starts in town. The
  five act arrivals and two Act I interludes pause only their own area.
  Each viewer can skip independently. The host resumes the encounter
  once the viewers have finished or skipped.
- In solo play, **Pause → Cinematics** opens reached chapters for replay.
  **Read transcript** includes the action and the words spoken. Switch off
  **Automatic cinematics** in Gameplay settings to unlock films silently.
- The player respects the device’s reduced motion preference. A failed
  illustration load leaves a readable transcript and a way back to play.
- Serve the repository locally to use the review player without a hero
  save. The gallery video also works offline.

## Production notes

The catalog in `js/cinematic_scenes.js` pairs each of the 34
[illustrations](../assets/cinematics/introductions/) with one
[voice recording](../assets/voices/README.md). The
[art prompts](../assets/cinematics/introductions/prompts.json) use the
same names as the images. `js/cinematic_illustrations.js` handles framing,
the shard’s flight and impact, the beacon fires, transitions and weather.
`js/cinematics.js` manages loading, playback, captions, sound cues and replays.

The Oathsworn keep the same weapons and faces in the film and in combat.
See the animation sheets for [Brokkar](../assets/act1_animations/packed/identity_barbarian_axe.webp),
[Vandil](../assets/act1_animations/packed/identity_barbarian_spear.webp)
and [Sigrun](../assets/act1_animations/packed/identity_barbarian_sword.webp),
their [portraits](../assets/ui/portraits/oathsworn.webp) and the
[sprite and portrait prompts](../assets/act1_animations/generated.json).

Solo and co-op use `DATA.ACT_INTROS` for arrivals. The beacon quest
starts its interlude only when the third distinct stone breaks. Reloading
restores surviving guards to their own landmarks. Save migration uses
`DATA.introProgress`, `DATA.oathswornReached` and `DATA.embershardHunt` to check visits, quests and
viewing history across difficulties. A waystone alone leaves the next
introduction for the first visit.

At half health Korvath stops attacking as the thieves approach the altar.
The scene `theft` plays once, even on a retry. Skipping it leaves the
first Embershard in his chest until he dies. The retired `korvath` scene
remains unavailable. The final decision and three epilogues have their own
illustrations and voice playback outside the film library.

### New artwork

| Scene | In-game WebP files | ImageGen prompts |
|---|---|---|
| The Silent Choir | [Approach](../assets/cinematics/introductions/theft_1.webp) · [Theft](../assets/cinematics/introductions/theft_2.webp) · [Korvath’s reaction](../assets/cinematics/introductions/theft_3.webp) | [Film prompts](../assets/cinematics/introductions/prompts.json) |
| Live encounters | [Thieves and altar](../assets/cinematics/encounters/choir.webp) · [Shadow, blade and stone](../assets/cinematics/encounters/reveal.webp) | [Sprite prompts](../assets/cinematics/encounters/prompts.json) |
| The Core | [Restoration](../assets/cinematics/finale/restored.webp) · [Destroy](../assets/cinematics/finale/destroy.webp) · [Seal](../assets/cinematics/finale/seal.webp) · [Give](../assets/cinematics/finale/give.webp) | [Finale prompts](../assets/cinematics/finale/prompts.json) |

Run `npm run test:cinematics` and `npm run test:cinematics:performance`
with the game served at `GAME_REVIEW_URL` (default
`http://127.0.0.1:8741`). The screenplay times below refer to the combined
video. Each row starts at the picture change.

## PROLOGUE · Embergrave

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 00:00 | A solitary Warden stands beneath the Sunderstone in a cavern under Mount Karrhal. | Seraneth | For three hundred years I guarded the Sunderstone. |
| 00:06 | The stone blocks a narrow road. Beyond it, a host gathers in the fire. | Seraneth | It sealed the only road from Hell into our world. |
| 00:12 | A white light splits the black stone. Shards scatter above Seraneth. | Seraneth | When the Render turned it against us, I broke it. |
| 00:18 | In the Shattered Temple, snow lies undisturbed over a tomb bearing the name Korvath. | Seraneth | Korvath died trying to reach the wounded before dawn. |
| 00:22.6 | An Embershard falls into Korvath’s grave. Fire pours through the cracks in the stone lid. | Seraneth | An Embershard called him back to duty. |
| 00:27 | The shard burns in his breastplate. Korvath’s eyes snap open and his gauntlet grips the broken tomb. | Korvath | They’re coming through again! |

## ACT I · The Fallen North

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 00:30 | Two brothers carry a lantern along the wall above Frosthaven. | Bryn | My brother and I used to walk this wall. |
| 00:34 | A folded cloak lies on a grave among the firs. | Bryn | I buried him out by the pines. |
| 00:37.5 | Korvath rises from his shattered grave, the Embershard still burning in his chest. At his command, the watchman in the yellow cloak claws out of the snow. | Korvath | Hold the gate until dawn! |
| 00:40.5 | Bootprints lead back to the watch post. A lone man stands there. | Bryn | Last night he came back to his post. |
| 00:45 | The dead watchman looks back at you from under his hood. | Bryn | He asked me who was in his grave. |

## ACT I · The Oathsworn Rise

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 00:50 | The last stone bursts. Green fire streams from all three broken beacons across the valley. | Halvar | Korvath’s three best guards. |
| 00:53 | At the watch-post, Brokkar rises from the snow and hurls an axe. | Halvar | Brokkar throws axes. |
| 00:55.5 | Vandil leaps from an open grave, spear aimed at the ground below. | Halvar | Vandil leaps at you with a spear. |
| 00:58.5 | At the quarry, Sigrun sweeps a greatsword in a circle of sparks. | Halvar | When Sigrun starts spinning, stay clear of her blade. |

## ACT I · The Silent Choir

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 01:03 | While Korvath fights, two hooded figures slip past him. Two Embershards lie on the altar. | Vorthel | He’s turned his back. Take them both. |
| 01:07 | The thieves lift the two loose Embershards. A third still burns in Korvath’s chest. | Vorthel | Leave the one in his chest. Ride for Greywater. |
| 01:11.6 | Korvath wheels round. He reaches after the escaping thieves with an empty hand. | Korvath | Bring them back! I can still hear them! |

## ACT II · The Weeping Marsh

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 01:15.8 | A ferry waits at the bell beneath the willows of Greywater. | Oris | At Greywater, you pay when you get off the ferry. |
| 01:20.8 | Oris rows his passengers out into the fog. | Oris | This morning I took six people across. |
| 01:25.8 | The passengers step quietly into the water. | Oris | Halfway there, they stepped over the side. |
| 01:30.8 | Beneath the hull a procession of people walks along the riverbed. | Oris | I could see them walking on the bottom. |

## ACT III · The City Beneath the Sand

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 01:35.8 | A single brass dome breaks the surface of a vast desert. | Edran Vael | See that brass dome sticking out of the sand? |
| 01:40.8 | Scholars have excavated a ring of turquoise along its rim. | Edran Vael | For twenty years we thought it was a tomb. |
| 01:45.8 | Sand pours off a rising street. The brass dome hangs above the avenue. | Edran Vael | Then the Choir raised the city beneath it. |
| 01:50.8 | Beneath the dome, a lamp burns. A whole avenue of lights runs into the city. | Edran Vael | It’s the top of a streetlamp. |

## ACT IV · The Shattered Cathedral

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 01:55.8 | Ilyan sketches a cathedral suspended in pieces above the void. | Ilyan | I tried to draw a map of the cathedral. |
| 02:00.8 | An open door among the pillars leads into a warm kitchen. | Ilyan | I turned a corner and found myself back home. |
| 02:05.8 | His mother lays a blue plate before an empty chair. | Ilyan | My mother had set a place for me. |
| 02:10.8 | Across the table, another Ilyan looks up from his supper. | Ilyan | Then I saw myself sitting there. |

## ACT V · The Throne of Cinders

| Time | Picture | Speaker | Dialogue |
|---|---|---|---|
| 02:15.8 | The Last Watchman studies the figures approaching from a distant wall. | The Last Watchman | I’ve seen men come back from beyond that wall. |
| 02:20.8 | A man murmurs through the iron grille of the gate. | The Last Watchman | Every one of them knew the watchword. |
| 02:25.8 | Three strangers look up. Their faces are identical, down to the scar. | The Last Watchman | Every one of them wore my face. |
| 02:30.8 | The Watchman opens the door. Her face is the one you just saw. | The Last Watchman | Look at the shadow. That’s how you’ll know. |
