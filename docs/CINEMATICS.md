# Embergrave · Six introductions

[Watch all six · 2:04](roads/introductions.mp4) · [Chapter gallery](roads/index.html) · [Review player](../tests/cinematics_review.html)

Seraneth tells you how the Sunderstone broke. After the playable journey to
Frosthaven, Bryn tells you what happened to his brother. At the entrance to
each new act, another witness takes over.

| Time | Film | Narrator | First played | Scene ID |
|---|---|---|---|---|
| 00:00–00:24 | Embergrave | Seraneth | New solo game, before the rescue on the road | game_intro |
| 00:24–00:44 | The Fallen North | Bryn | First departure into the northern wilderness | act1 |
| 00:44–01:04 | The Weeping Marsh | Oris | Greywater Landing | act2 |
| 01:04–01:24 | The City Beneath the Sand | Edran Vael | Dig Camp | act3 |
| 01:24–01:44 | The Shattered Cathedral | Ilyan | The Drifting Cathedral | act4 |
| 01:44–02:04 | The Throne of Cinders | The Last Watchman | The Breach | act5 |

## Playback

- Choose **Skip scene** or press **Escape**. Co-op starts in town and shares
  the five act arrivals. Each player can skip independently.
- In solo play, **Pause → Cinematics** opens reached chapters for replay.
  **Read transcript** includes the action and the words spoken. Switch off
  **Automatic cinematics** in Gameplay settings to unlock films silently.
- The player respects the device’s reduced motion preference. A failed
  illustration load leaves a readable transcript and a way back to play.
- The review player runs the same scenes with an isolated hero. Serve the
  repository locally to use it. The gallery video also works offline.

## Production notes

The catalog in `js/cinematic_scenes.js` pairs each of the 24
[illustrations](../assets/cinematics/introductions/) with one
[voice recording](../assets/voices/README.md). The
[art prompts](../assets/cinematics/introductions/prompts.json) use the
same names as the images. `js/cinematic_illustrations.js` handles framing,
transitions and weather. `js/cinematics.js` manages loading, playback,
captions, sound cues and the replay library.

Solo and co-op use `DATA.ACT_INTROS` for arrivals. Save migration uses
`DATA.introProgress` to check prior visits, quests and viewing history
across difficulties. Version 2 of the library marks chapters already
reached as available and seen. Earning a waystone alone leaves the next
introduction for the first visit.

Run `npm run test:cinematics` and `npm run test:cinematics:performance`
with the game served at `GAME_REVIEW_URL` (default
`http://127.0.0.1:8741`). The screenplay times below refer to the combined
video. Each row starts at the picture change.

## PROLOGUE · Embergrave

| Time | Picture | Seraneth |
|---|---|---|
| 00:00 | A solitary Warden stands beneath the Sunderstone in a cavern under Mount Karrhal. | For three hundred years I guarded the Sunderstone. |
| 00:06 | The stone blocks a narrow road. Beyond it, a host gathers in the fire. | It sealed the only road from Hell into our world. |
| 00:12 | A white light splits the black stone. Shards scatter above Seraneth. | When the Render turned it against us, I broke it. |
| 00:18 | A smoking ember melts through the snow beside a single bootprint. | One of the pieces fell beside you. |

## ACT I · The Fallen North

| Time | Picture | Bryn |
|---|---|---|
| 00:24 | Two brothers carry a lantern along the wall above Frosthaven. | My brother and I used to walk this wall. |
| 00:29 | A folded cloak lies on a grave among the firs. | I buried him out by the pines. |
| 00:34 | Bootprints lead back to the watch post. A lone man stands there. | Last night he came back to his post. |
| 00:39 | The dead watchman looks back at you from under his hood. | He asked me who was in his grave. |

## ACT II · The Weeping Marsh

| Time | Picture | Oris |
|---|---|---|
| 00:44 | A ferry waits at the bell beneath the willows of Greywater. | At Greywater, you pay when you get off the ferry. |
| 00:49 | Oris rows his passengers out into the fog. | This morning I took six people across. |
| 00:54 | The passengers step quietly into the water. | Halfway there, they stepped over the side. |
| 00:59 | Beneath the hull a procession of people walks along the riverbed. | I could see them walking on the bottom. |

## ACT III · The City Beneath the Sand

| Time | Picture | Edran Vael |
|---|---|---|
| 01:04 | A single brass dome breaks the surface of a vast desert. | See that brass dome sticking out of the sand? |
| 01:09 | Scholars have excavated a ring of turquoise along its rim. | For twenty years we thought it was a tomb. |
| 01:14 | Sand pours into a chasm. The dome remains suspended above it. | Then the earth opened under our feet. |
| 01:19 | Beneath the dome, a lamp burns. A whole avenue of lights runs into the city. | It’s the top of a streetlamp. |

## ACT IV · The Shattered Cathedral

| Time | Picture | Ilyan |
|---|---|---|
| 01:24 | Ilyan sketches a cathedral suspended in pieces above the void. | I tried to draw a map of the cathedral. |
| 01:29 | An open door among the pillars leads into a warm kitchen. | I turned a corner and found myself back home. |
| 01:34 | His mother lays a blue plate before an empty chair. | My mother had set a place for me. |
| 01:39 | Across the table, another Ilyan looks up from his supper. | Then I saw myself sitting there. |

## ACT V · The Throne of Cinders

| Time | Picture | The Last Watchman |
|---|---|---|
| 01:44 | The Last Watchman studies the figures approaching from a distant wall. | I’ve seen men come back from beyond that wall. |
| 01:49 | A man murmurs through the iron grille of the gate. | Every one of them knew the watchword. |
| 01:54 | Three strangers look up. Their faces are identical, down to the scar. | Every one of them wore my face. |
| 01:59 | The Watchman opens the door. Her face is the one you just saw. | If you see me in there, keep walking. |
