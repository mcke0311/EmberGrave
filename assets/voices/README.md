# Embergrave English dialogue

The game ships 971 local MP3 performances, about 58 minutes at 24 kHz mono.
These are synthetic voices rendered with Kokoro. There are no microphone or
network permissions, speech services or model downloads during play. The
player selects a speaking voice through their hero class. The five classes
share questions but use separate takes. Dialogue, combat lines and scenes
share the **Voices** channel in **Settings → Audio**. Click **Voice** to
preview Bryn, including when sound effects are muted.

The speaker and the displayed text identify a line. Sella lost her voice,
so a narrator reads her written answers. The Empty Archangel and the wounded
impostor use the Warden's voice with different acoustic treatments. The
script includes old quest variants, answers to optional topics, choices in
the regional stories and all four possible openings of Bryn's last letter.
Ten residents of Greywater and Khal-Zahir have personal conversations that
change when you rescue a passenger or align a road. Their voices follow the
character even when two townsfolk share an animation rig.

## Changing the script

1. Edit the game text in [data.js](../../js/data.js) or the
   [scene tracks](../../js/cinematic_scenes.js). Add any new sources of
   spoken text to [voice_lines.cjs](../../tools/voice_lines.cjs).
2. Set the cast, pronunciations and deliberate pauses in
   [render_dialogue.py](../../tools/render_dialogue.py). The renderer measures
   the available time in each shot. The text shown to players stays intact.
3. Rebuild the catalogue and run the two checks below. A change of text,
   cast, pacing or time window creates a new audio file. Use `--force` after
   changing the synthesis model or processing code. Keep the bank and
   [catalogue](../../js/voice_catalog.js) together when publishing.

## Optional offline rendering tools

The runtime only needs the checked-in files. The build used Python 3.12.6,
Node.js, and the following packages in a separate build environment.

```text
python -m pip install kokoro-onnx==0.6.1 onnxruntime==1.32.0 numpy==2.5.5 scipy==1.18.1 soundfile==0.14.0 lameenc==1.9.0 espeakng-loader==0.2.4 phonemizer==3.6.0
```

The [Kokoro-82M model](https://huggingface.co/hexgrad/Kokoro-82M)
and [Kokoro ONNX v1.0 files](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0)
stay outside the shipped game. Put these two build inputs in
`tmp/voice-model/`, or set `--model` to their directory.

| Filename | SHA-256 |
|---|---|
| `kokoro-v1.0.onnx` | `7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5` |
| `voices-v1.0.bin` | `bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d` |

From the project root, run the renderer and the script check. Start the local
game server before running the final browser check.

```text
python tools/render_dialogue.py
node tests/dialogue_contract.cjs
node tests/dialogue_browser.cjs
```

The script check verifies the bank, individual hero takes, timed opening
transitions, caption lengths and scene artwork. The browser check decodes the
entire bank and verifies player questions, answers, replay, interruption,
concurrent combat lines, muting, pausing, seeking and skipping.
