# Embergrave English dialogue

The game includes 1,107 local recordings, about 84 minutes of speech at
24 kHz mono. The cast uses 95 synthetic voices created with VoxCPM2. The
five playable classes each have their own readings of 88 player lines.
Playing the game needs no speech service, microphone or model download.

Use **Settings → Audio → Voices** to adjust speech independently of music
and effects. The voice preview plays Bryn. **Listen again** in a conversation
replays the player's question and the reply. Returning to the list of topics
keeps the previous greeting quiet. The journal, field notes and Bryn’s letter
also support replay.

Open [Voices of Embergrave](../../tests/dialogue_review.html) to listen
without starting a game. **Five heroes** compares any player line across
the five classes. **Introductions** plays all eight scenes
with the corresponding illustrations. **All lines**
lets you filter the recordings by speaker and search the captions. The
last two collections contain story spoilers.

## Cast and performance

[Voice direction](../../tools/voice_direction.py) defines the cast, synthetic
auditions, pronunciations, acting notes and pauses. No human reference
recordings are needed. The miner Halvar keeps his voice in Frosthaven.
Residents who share a sprite can have different voices. A narrator reads
Sella’s written testimony. The Empty Archangel and the wounded impostor
borrow Seraneth’s voice, with distinct direction and room sound.

Seraneth opens the 30-second prologue. Korvath’s voice links his awakening
to Bryn’s account of his brother’s return. Halvar introduces the Oathsworn
in a 13-second interlude after the final beacon falls. Vorthel gives
the orders during the theft and Korvath calls after the riders. Oris,
Edran Vael, Ilyan and the Last Watchman introduce Acts II–V. The eight
films use 34 recordings. Each hero has a separate reading of the promise.
The hero’s journal, restoration of the Core and three epilogues use the
same bank. The narrator reads Little Tom’s message to Oris.

Each recording is keyed by the speaker and the exact text shown to players.
The [script](../../tools/voice_lines.cjs) covers introductions, alternate quests,
optional topics, changes after rescues and older saves. It passes the
available time in each film shot to the [renderer](../../tools/render_dialogue.py).
Long takes have to be performed again to fit. The mix preserves pitch,
allows time between speakers and keeps whispers softer than battle calls.

## Editing dialogue

1. Edit the line in [game data](../../js/data.js) or the
   [scene tracks](../../js/cinematic_scenes.js). Include new sources of
   speech in the script. Remove obsolete entries from the acting notes
   and [selected takes](../../tools/voice_takes.json).
2. Set the cast and cue. Check the audition before recording new dialogue.
   Use `--filter` to match actor, speaker or cue with a regular expression.
   `--take` tries a new reading. Zero is the default.
3. Listen to the mix in context. Check names, emotion, natural pauses and
   what the player has already done. Save the chosen nonzero take under
   its speaker and exact line in `voice_takes.json`. Timing checks cannot
   catch a mispronounced name or an unconvincing performance.
4. Render and verify the full selection before installing it. Ship
   [the catalogue](../../js/voice_catalog.js) and the MP3s together.

## Optional offline build

The build used Node.js and a separate Python 3.12.6 environment on a CUDA
GPU. The game itself only needs the checked-in assets. The following pins
describe the inference and mixing environment used here.

```text
python -m pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cu128
python -m pip install numpy==2.3.5 scipy==1.18.1 soundfile==0.14.0 lameenc==1.9.0 pyloudnorm==0.2.0
python -m pip install transformers==4.57.6 pydantic==2.14.4 librosa==0.11.0 einops==0.8.2 safetensors==0.8.0 sentencepiece==0.2.3
python -m pip install --no-deps voxcpm==2.0.3
```

Keep the [VoxCPM2 model and tokenizer](https://huggingface.co/openbmb/VoxCPM2/tree/7936080b41163874f38610f46f438e2c0757f9fd)
in `tmp/voice-pass/VoxCPM2/` or pass the local directory with `--model`.
Use the two weights below together with `config.json`, `tokenizer.json`,
`tokenizer_config.json`, `special_tokens_map.json` and `tokenization_voxcpm2.py`.

| Filename | SHA-256 |
|---|---|
| `model.safetensors` | `f7f964cfa9da23653baec6e6f7750719977ad944ed9f95fe52fe3a620506891d` |
| `audiovae.pth` | `94b5d51e107e0507d4acc976cfdadb64edd6fd06d1f751dadbf2fd1594274bf1` |

From the project root, audition or try a different take for a single scene.

```text
python tools/render_dialogue.py --audition --filter oris
python tools/render_dialogue.py --filter "scene[.]act2" --take 2
```

The build cache defaults to `tmp/voice-pass/studio/`. It contains cast
references, dry recordings, mixed MP3s and a manifest with paths and
durations. A partial render writes `preview.jsonl`. A full render writes
`selected.jsonl`. Keep this cache to remix the original performances.
Synthesis can vary on different hardware. Use a fresh `--cache` directory
to try a new model or new synthesis settings.

```text
python tools/render_dialogue.py
python tools/render_dialogue.py --cache-only --publish
node tests/dialogue_contract.cjs
```

`--cache-only` fails if a needed recording is missing. Add `--keep-installed`
when some unchanged takes lack dry recordings. It verifies the installed
speaker, exact caption and file hash and renders the remaining lines from
the cache. Omit it when replacing a performance of an unchanged line.
`--publish` installs the complete bank locally after checking timings and
archives replaced recordings in the cache.
The first 16 hexadecimal digits of each MP3’s SHA-256 identify its contents.

Start the game server on port 8741, or set `GAME_REVIEW_URL` to its address.
With the project’s browser test dependencies installed, run the end-to-end
check. It decodes the entire bank and exercises questions, replies, replay,
muting, interruptions, captions, combat, pausing, seeking and skipping.

```text
node tests/dialogue_browser.cjs
```
