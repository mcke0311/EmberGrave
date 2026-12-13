# Sound effects

Open **Settings & Controls → Audio** to preview an impact, potion, rare drop or
level-up. The speaker buttons mute and restore each channel. Each preview uses
the current Sound Effects and Master levels and replaces the previous preview.

## Menus and world

The game preloads four short button sounds from `foley/interface.wav`. An
offline decoder prepares the first click without opening a sound output.
Only a user gesture starts playback. Each button uses one cue for a press,
tab switch, confirmation or dismissal. Keyboard activation uses the same
feedback. Typing and disabled controls stay silent.

The first gesture also starts loading `foley/world.wav`. Its 51 cues include
100 individual takes for movement, combat, monsters, dialogue, items and
rewards. Both banks use mono 24 kHz PCM and a matching JSON index of offsets
and durations in seconds. The game drops events that occur before decoding
finishes. Menu sounds have a four-voice limit. World sounds share 14 voices,
with the last four reserved for important cues such as damage and rare drops.
A soft limiter rounds off loud peaks where skills and world sounds overlap.

The same [credited CC0 recordings](skills/CREDITS.md) supply both banks and
the skill sounds. Run `python tools/fetch_skill_audio.py` followed by
`python tools/build_foley.py` with NumPy and SoundFile installed to reproduce
the banks. The builder checks the archive hashes in `skills/sources.json`.
The original mouse-click MP3 stays in this folder for reference.

## Player death

`Player Dies In Dark Fantasy Game. Yelling Sound.mp3` is the player death sound.
The game preloads the original file and decodes it once.
Each player death plays a one-shot through Sound Effects and Master volume.
Music volume does not affect it. Repeated death notifications for an already
dead hero do not replay it, and a later death replaces an unfinished voice tail.
Playback skips 260 ms of lead-in and lasts 2.6 seconds. A 25 ms entrance
and an 880 ms fade keep the voice below the return dialog. Its peak gain is
0.4 (about −8 dB). Respawning or leaving fades out the remaining voice over
80 ms. Fatal hits skip the usual hurt sound. Companions still collapse when their
owner dies, but their simultaneous bone/flesh sounds are suppressed in that case.
Ordinary nonfatal hits and independent companion deaths retain their feedback.
Enemies cannot acquire a dead player as a target. This prevents their alert
voices from retriggering every frame during the death/respawn delay and stacking
into a continuous buzz over the recording.

Background music stops as soon as the player dies. In normal mode, the death
screen waits for **Back to Town**; there is no automatic respawn timer. Town music
starts after that button's map transition succeeds. Music remains stopped while
waiting or retrying a failed town load.

## Skills

The [skill audio guide](../../docs/SKILL_AUDIO.md) covers the 116 assignments
for talents, basic attacks and Field Orders, along with the audition studio.
