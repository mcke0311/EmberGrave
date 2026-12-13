# Skill audio

Embergrave's five classes use recorded steel, shields, fire, ice, bone, bow
tension, mechanical traps, animals and other material sounds. The 78 mono PCM
WAV cuts total about 4.7 MB. `js/skill_audio_catalog.js` assigns a recipe to
each of the 114 talents, including 21 passives, plus basic attacks and Field
Orders. Related skills share textures and use distinct accents, weight and
playback rates.

Dragnet uses mechanical trap textures with a cloth accent. Exploit Weakness is a silent passive.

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
nested source identity in a `finally` block; projectile, field, minion and trap
audio keeps explicit ownership even with visual effects disabled. Dedicated hit
hooks carry actual contact and damage conversion. Existing skill-specific calls
to `Sfx.play` are translated only within this scope, preventing the former UI
clicks, chimes and simple synthesizers from also playing. Non-skill UI, music,
player hurt/death, loot and interaction sounds retain their existing paths.

The game fetches and decodes each skill cut once after the first user gesture.
Missing cuts are logged and skipped. The game discards events missed during
loading or suspension. The [menu and world effects](../assets/sound-effects/README.md)
load independently. Master and Sound Effects control skill playback.

The skill bus uses a gentle compressor, 0.7 output gain and bounded stereo
placement. It allows 24 voices, four instances of one cue and six simultaneous
sustained effects. Steel and critical impacts can add a low thud underneath
the main material. As the number of simultaneous voices rises, each new sound
plays more quietly. Area contacts within 70 ms coalesce per emitter and skill.
Takes avoid immediate repetition and vary playback speed by up to 3%. An
independent xorshift generator keeps the gameplay random stream intact.
Completed nodes disconnect and release ownership.

Channels, held bow draws and persistent fire/ground/cyclone fields sustain only
while their live emitter exists. Expiry, interruption, pause, death, respec,
loading, leaving play and map changes stop their sounds. Form reversion has a
short ending cue. Ordinary stat buffs do not have continuous hums.

## Authoring

Sources and licenses are in `assets/sound-effects/skills/CREDITS.md`; exact hashes
and cut recipes are in `sources.json`. The source packs are CC0, including their
use as modified layers. The existing click/death files have not been transcoded.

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

The rebuilt Veil uses four distinct steel attack recipes: Umbral Knife (breath accent), Dusk Cleave (blade), Shadow Flurry (cloth), and heavy Deathblow (blood). Killing Mark retains its own explosion identity and Shadowstep retains its movement identity. Flurry sounds follow actual released blades; cancelled releases are silent.
