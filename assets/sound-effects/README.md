# Sound effects

In **Settings & Controls → Audio** you can preview an impact, a potion, a rare
drop and a level-up. Each preview respects the Sound Effects and Master levels
and replaces the previous preview. The speaker buttons mute or restore a channel.

## What you hear

| Action | Sound and timing |
| --- | --- |
| Walk or jump | The animation triggers steps at foot contact. A jump ends with a body thud and a step on the landing surface. Decks, hazards, paved paths, terrain and animal forms affect the sound. |
| Attack | Weapon draws, releases and contacts are separate. A blocked strike uses a shield sound. Bone, plate, flesh, wood, stone, ooze and spirits have different contacts. |
| Cast | Elemental projectiles launch at release and hit at the point of contact. Traps make a setting sound before the payload goes off. |
| Meet an enemy | Alerts, attack warnings and deaths reflect the creature. Nearby attacks pan toward the source. Groups share short cooldowns. |
| Open or break a prop | Wood, ceramic, stone and ice break at contact. Strongboxes, searches, the forge and the caravan have their own cues. |
| Drop loot | Gear sounds when the toss ends. The first matching filter rule can replace the sound or silence it, including a unique drop. Hidden items are quiet unless a rule explicitly requests a sound. Auto-collected gold gives one pickup cue. |
| Manage items | Pickups, equipping, socketing, identifying, buying and selling have separate feedback. Aether and healing draughts have different sounds. |
| Use the menus | A press, tab switch, confirmation or dismissal plays one short button sound. Typing and disabled controls stay quiet. |
| Watch an introduction | The scene schedules recorded layers on the audio clock. Pausing or skipping releases the scene's sounds, including delayed layers. |

## Files and playback

The 318 recorded cuts include the following groups.

| Files | Contents |
| --- | --- |
| `foley/interface.wav` | 4 button cues, 8 takes |
| `foley/world.wav` | 112 cues, 225 takes |
| [Skills](../../docs/SKILL_AUDIO.md) | 26 textures, 78 takes for 114 talents, basic attacks and Field Orders |
| [Interactions](interactions/CREDITS.md) | 6 portal, travel and quest cues |
| `playerDeath.wav` | 1 fall with a hurt sound, body impact and settling gear |

The interface and world banks use mono 24 kHz PCM. Their JSON indexes give
start times and lengths in seconds. An offline decoder prepares the first
button click. The first gesture opens the audio output and loads the remaining
effects. The game skips events missed during loading. Variation uses a separate
random stream. Consecutive uses of a cue with multiple takes change recordings.

Menu clicks share four voices. The world mix allows 14 voices with four slots
reserved for feedback such as player damage, boss warnings and valuable drops.
A soft limiter rounds off peaks when combat sounds overlap. Travel and journal
sounds share a separate six-voice limit.

The death sound plays once at 0.4 gain. It fades in over 6 ms and fades out
over the last 470 ms. Respawning or leaving fades the remaining sound over
80 ms. A fatal blow skips the normal hurt sound and companion death sounds.
The original click and death MP3s are kept for reference.

## Rebuild and verify

The [source credits](skills/CREDITS.md) identify the licensed recordings.
The offline tools require Python, NumPy and SoundFile. If the source archives
are absent from `tmp/skill_audio_sources`, run `python tools/fetch_skill_audio.py`
first. Rebuild in this order so the interaction ledger refers to the new banks.

```sh
python tools/build_skill_audio.py
python tools/build_foley.py
python tools/build_interaction_audio.py
python tools/create_skill_audio_catalog.py
python tests/interaction_audio_contract.py
npm run test:audio
```

With the game served locally by `python serve.py`, run
`npm run test:audio:browser` in another terminal. Chrome uses temporary storage
for the test hero. The tests inspect decoded clips, source timing, muting,
overlap limits, the isolated skill arena and cleanup after interruptions.
