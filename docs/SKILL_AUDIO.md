# Skill audio

Embergrave's five classes use recorded steel, shields, fire, ice, bone, bow
tension, mechanical traps, animals and other material sounds. The 78 mono PCM
WAV cuts total about 4.06 MB. `js/skill_audio_catalog.js` assigns a recipe to
each of the 114 talents, including 21 passives, plus basic attacks and Field
Orders. Related skills share textures and use distinct accents, weight and
playback rates.

An attack has a preparation, a release and a contact. The basic attack reads
the weapon or the hero's current animal form. A crossbow uses a mechanical
latch, an arrow keeps its wooden impact after a weapon swap, and a mace
lands with more weight than a dagger. Combat resolves the target material
and any elemental conversion before the hit plays. A critical strike adds
a quieter layer under that contact.

Dragnet throws cloth and catches with a chain. Frost and powder traps click
on placement and wait for the trigger before playing ice or fire. A bowman
has separate recruiting and shooting sounds. Exploit Weakness is silent.

Stat-only passives are silent. Heat Haze, Brittle Bones, Marrow Pact, Grave
Whispers, Soul Harvest, Kindred Bond and Primal Surge have small accents at their
actual conditional effects. No audio event changes gameplay timers, damage, saves,
or the gameplay random stream.

## Runtime

`Sfx.playSkill(skillId, phase, context)` supports `activate`, `release`, `impact`,
`sustain`, and `end`. Context includes `owner`, optional `emitter` and `target`,
the resolved damage `elem`, `crit`, and a passive `trigger`. Sustains require an
object emitter and return an idempotent handle with `stop()` and `active`.
`Sfx.stopSkills(owner?)` stops all skill voices, optionally belonging to one hero.

`SkillAudio.cast` buffers legacy activation cues until the skill succeeds.
Delayed actions emit at existing release callbacks. `SkillAudio.scope` restores
nested source identity in a `finally` block. Projectiles, fields, minions and
traps keep their skill identity with visual effects disabled. Cast callbacks
suppress duplicate legacy sounds. A shield block or monster death can still
play during a cast.

The co-op worker sends the source, phase and contact information over the
existing visual event channel. Each client mixes its own effects at the
listener's position and volume. The worker never opens an audio device.

After the first user gesture the game loads up to six cuts at a time, starting
with one take per material. Interrupted fetches get one retry. A missing file
is logged and another take of the same material can play. The game discards
events missed during loading or suspension. The [menu and world effects](../assets/sound-effects/README.md)
load independently. Master and Sound Effects control skill playback.

The skill bus uses a gentle compressor, 0.7 output gain and bounded stereo
placement. It allows 24 voices, four instances of one cue and six simultaneous
sustained effects. As the number of simultaneous voices rises, each new sound
plays more quietly. Area contacts within 70 ms coalesce per emitter and skill.
Takes avoid immediate repetition and vary playback speed by up to 3%. An
independent xorshift generator keeps the gameplay random stream intact.
Completed nodes disconnect and release ownership.

Channels, held bow draws and persistent fire/ground/cyclone fields sustain only
while their live emitter exists. Crossfading the middle of the recording
keeps the initial attack out of the loop. Expiry, interruption, pause, death, respec,
loading, leaving play and map changes stop their sounds. Form reversion has a
short ending cue. Ordinary stat buffs do not have continuous hums.

## Authoring

See [sources and licenses](../assets/sound-effects/skills/CREDITS.md) and the
[cut recipes and hashes](../assets/sound-effects/skills/sources.json). The
source packs are CC0.

Run `python tools/fetch_skill_audio.py`, then run `tools/build_skill_audio.py`
using a Python environment with NumPy and SoundFile. These tools are offline
authoring dependencies only; the game remains vanilla JavaScript with no build
step. `tools/create_skill_audio_catalog.py` recreates the explicit identities from
the reviewed skill list, with independently authored audio families and accents.
The shipped runtime does not read or depend on the VFX catalog.

## Review and checks

Open `http://localhost:8741/tests/skill_audio_review.html`, enable sound, choose a
class/skill and replay it. Separate release and impact auditions, a frozen
previous-sound reference, two music backgrounds, rank/perk choices, visual-effect
toggle, pause and stepping are available. The arena uses temporary heroes and an
in-memory save store. Audio checks inspect real browser decoding, suspension,
mute, source limits, cleanup and an offline-rendered dense mix. The full skill
audit executes every active skill in the actual arena and audits silent passives.

`node --preserve-symlinks --preserve-symlinks-main tests/skill_audio_contract.mjs`
checks files/provenance, all assignments and phases, caching, failures, rejected
casts, delayed markers, nested ownership, randomness, voice bounds and lifetimes.
Run `node tests/skill_audio_gameplay_contract.mjs --current-gameplay` to test
current skill rules with audio present, including VFX-disabled cases. The
default mode compares against the historical combat baseline.

Retain the skill/perk, VFX, animation timing, projectile origin, Wildshape,
player-death, UI-click, and soundtrack checks. Do not regenerate gameplay
baselines to accommodate presentation changes. Timbral preference is assessed
through the studio's listening controls, separately from the numerical checks.

The Veil tree uses separate recordings for Umbral Knife, Dusk Cleave,
Shadow Flurry and Deathblow. Killing Mark retains its explosion and Shadowstep
its movement sound. Each released blade in Shadow Flurry can sound. Cancelling
the action silences the remaining releases.
