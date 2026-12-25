"""Build English voice assets offline. See assets/voices/README.md for inputs.

Keep audition references and dry performances in the build directory. Reuse
them when only the mix changes. The game reads just the catalogue and MP3s.
"""
import argparse
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import lameenc
import numpy as np
import pyloudnorm as pyln
import soundfile as sf
from scipy import signal

from voice_direction import CAST, actor, acting, audition, check_direction, pronounce

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / "assets/voices"
RATE = 24000
STEPS = 10
MODEL = "VoxCPM2-7936080b"
METER = pyln.Meter(RATE)
os.environ.setdefault("TQDM_DISABLE", "1")


def digest(*parts):
    return hashlib.sha256(json.dumps(parts, ensure_ascii=False).encode()).hexdigest()[:16]


def script():
    return json.loads(subprocess.check_output(["node", str(ROOT / "tools/voice_lines.cjs")]))


def word_count(text):
    return len(re.findall(r"\w+(?:['’]\w+)*", text))


class Studio:
    def __init__(self, model_dir, cache, cache_only=False):
        self.model_dir = model_dir
        self.cache = cache
        self.cache_only = cache_only
        self.model = None
        self.references = {}

    def record(self, folder, text, seed, reference=None, cfg=2.0, previous=None):
        ref = reference and reference.stem
        key = digest(MODEL, STEPS, cfg, seed, text, (ref, previous) if previous else ref)
        file = self.cache / folder / (key + ".wav")
        if file.is_file():
            return file
        if self.cache_only:
            raise FileNotFoundError(f"Record the missing take first: {file} for {text}")
        if self.model is None:
            if not (self.model_dir / "model.safetensors").is_file():
                raise FileNotFoundError(f"Missing local model in {self.model_dir}")
            from voxcpm import VoxCPM
            self.model = VoxCPM.from_pretrained(
                str(self.model_dir), local_files_only=True, load_denoiser=False, optimize=False
            )
        import torch
        torch.manual_seed(seed)
        # The upper limit only protects against runaway synthesis. A shot's
        # deadline never changes the pitch or cuts a performance mid-word.
        words = word_count(text.rpartition(")")[-1])
        limit = max(44, words * 6 + 20)
        wav = self.model.generate(
            text=text, reference_wav_path=str(reference) if reference else None,
            prompt_text=previous, prompt_wav_path=str(reference) if previous else None,
            cfg_value=cfg, inference_timesteps=STEPS, max_len=limit,
            normalize=False, denoise=False, retry_badcase=False,
        )
        if not np.all(np.isfinite(wav)) or np.max(np.abs(wav)) < .001:
            raise ValueError(f"Empty take for {text}")
        file.parent.mkdir(parents=True, exist_ok=True)
        temp = file.with_suffix(".part.wav")
        sf.write(temp, wav, self.model.tts_model.sample_rate, subtype="FLOAT")
        temp.replace(file)
        return file

    def reference(self, role):
        if role not in self.references:
            seed, description = CAST[role]
            text = f"({description}, measured natural pace, clean studio recording){audition(role)}"
            self.references[role] = self.record("cast", text, seed)
        return self.references[role]

    def perform(self, row, take):
        role = actor(row["speaker"])
        text = performance(row, take)
        seed = int(digest(role, row["text"], take)[:8], 16)
        previous = audition(role) + " " if row["cue"] == "hero" and 27 <= take < 30 else None
        return self.record("dry", text, seed, self.reference(role), previous=previous)


def performance(row, take):
    if row["cue"] == "hero" and 27 <= take < 30:
        # A short follow-up in the same conversation as the audition can
        # keep its natural register when a standalone question sounds forced.
        return pronounce(row["text"], take)
    if row["cue"] == "hero" and take >= 30:
        delivery = ("A thoughtful question in a low voice, speaking very slowly and clearly",
                    "Wary curiosity. Quiet, deliberate, unhurried, each word distinct",
                    "Speaking very slowly, a patient question to a friend, with a little warmth",
                    "Calm, gentle. A sincere question. Careful slow speech. Clear diction")[take % 4]
        return f"({delivery}){pronounce(row['text'], take)}"
    words = word_count(row["text"])
    pace = "speaking slowly and clearly, natural pauses"
    intention = acting(row)
    if row["window"]:
        pace = "clear, natural pace" if take % 3 == 0 else "slow deliberate speech" if take % 3 == 1 else "clear and direct, no long pauses"
    elif take % 3 == 1:
        pace = "very slow pace, careful enunciation, let each thought land"
    elif take % 3 == 2 or words < 5:
        pace = "measured conversational pace, clear diction"
    if row["cue"] == "hero" and take >= 3:
        # A private conversation, even for a hero with a commanding voice.
        pace = ("quiet unhurried conversation, natural and understated",
                "a slow sincere question in a calm speaking voice, clear words",
                "very deliberate and gentle, pause briefly between phrases")[take % 3]
    if take >= 9:
        # For rapid, breathless deliveries start a fresh, quieter read.
        # Spell out the character's age again to prevent drift on long lines.
        role = actor(row["speaker"])
        inflection = CAST[role][1].split(",")[0].split(".")[0]
        intention = f"{inflection}, {intention}"
        pace = ("soft and sincere conversation, at an unhurried pace",
                "speaking slowly, in a low calm voice, deliberate and distinct",
                "slow and thoughtful, clear and expressive, clean studio audio")[take % 3]
    if take >= 15 and row["cue"] == "hero":
        intention = {
            "hero_vanguard": "A warm adult American man, relaxed and down to earth",
            "hero_emberwitch": "An English woman with a warm natural voice, curious, understated",
            "hero_veilranger": "A young woman in a quiet conversation, thoughtful and warm",
            "hero_wildkeeper": "A man with an earthy low voice, sincere and curious",
            "hero_gravebinder": "An older man with a quiet deep voice, curious and patient",
        }[actor(row["speaker"])]
        pace = ("a gentle question, an unhurried conversation with a friend",
                "speaking naturally at a slow pace, clear words",
                "a quiet question, curious but calm, slow and clear")[take % 3]
    return f"({intention}, {pace}){pronounce(row['text'], take)}"


def trim(path):
    x, rate = sf.read(path)
    if rate != RATE:
        x = signal.resample_poly(x, RATE, rate)
    x = signal.sosfilt(signal.butter(2, 58, "highpass", fs=RATE, output="sos"), x)
    # Use 5 ms frames rather than a hard noise gate. Keep soft consonants,
    # breaths and all internal pauses. Never chop the end to fit a caption.
    frame = RATE // 200
    power = np.mean(x[:len(x)//frame*frame].reshape(-1, frame)**2, axis=1)
    live = np.flatnonzero(power > max(power.max() * .00004, 1e-10))
    if not live.size:
        raise ValueError(f"Silent file {path}")
    x = x[max(0, live[0]-9)*frame:(live[-1]+15)*frame]
    x[:120] *= np.linspace(0, 1, 120)
    x[-240:] *= np.linspace(1, 0, 240)
    return x


def settle_pace(row, x):
    # Treat the text as an upper pace guide. Leave the quiet takes alone.
    words = word_count(row["text"])
    if words < 3:
        return x
    goal = words * 60 / (158 if words >= 5 else 174)
    if row["window"]:
        goal = min(goal, row["window"] - .32)
    if len(x) / RATE >= goal:
        return x

    # Give short, already quiet breaks between sentences a little more air.
    breaks = len(re.findall(r"[.!?]+\s+", row["text"]))
    if breaks:
        frame = RATE // 200
        level = np.mean(x[:len(x)//frame*frame].reshape(-1, frame)**2, axis=1)
        quiet = level < np.quantile(level, .9) * .0005
        bounds = np.flatnonzero(np.diff(np.r_[0, quiet, 0])).reshape(-1, 2)
        gaps = sorted(((b-a, (a+b)//2*frame) for a, b in bounds
                       if a > 48 and b+48 < len(level) and 18 <= b-a <= 76), reverse=True)
        for width, pos in sorted(gaps[:breaks], key=lambda g: -g[1]):
            pause = min(.16, goal-len(x)/RATE, .4-width/200)
            if pause < .03:
                continue
            fade = np.linspace(0, 1, 120)
            x[pos-120:pos] *= 1-fade
            x[pos:pos+120] *= fade
            x = np.r_[x[:pos], np.zeros(round(pause*RATE)), x[pos:]]

    # Small pitch-preserving adjustments only. Crossfade at a matching part
    # of the waveform (WSOLA). An outlier still needs another performance.
    ratio = min(1.10, goal * RATE / len(x))
    if ratio <= 1.015:
        return x
    hop, radius = 720, 310
    n = round(len(x) * ratio)
    out = np.zeros(n + 2*hop)
    out[:2*hop] = x[:2*hop]
    src = np.pad(x, (0, 2*hop + radius))
    fade = .5 - .5*np.cos(np.linspace(0, np.pi, hop))
    bias = .06*np.linspace(-1, 1, 2*radius+1)**2
    for dst in range(hop, n, hop):
        start = round(dst/ratio) - radius
        old = out[dst:dst+hop]
        region = src[start:start+2*radius+hop]
        cross = signal.correlate(region, old, mode="valid", method="direct")
        energy = np.cumsum(np.r_[0., region*region])
        strength = (energy[hop:]-energy[:-hop] + old@old) * .5
        match = start + np.argmax(cross/(1e-9 + strength) - bias)
        patch = src[match:match+2*hop]
        old += fade*(patch[:hop]-old)
        out[dst+hop:dst+2*hop] = patch[hop:]
    return out[:n]


def room_for(row):
    role = actor(row["speaker"])
    if row["speaker"] in ("The Empty Archangel", "empty_archangel"):
        return .34
    if row["speaker"] == "Seraneth, Wounded":
        return .10
    if role in ("A drowned man", "mire_mother", "vethriss", "hoarfang",
                "chained_sovereign", "brood_mother", "mask_weaver"):
        return .26
    if role in ("azram", "malthoron", "choirmaster", "kiln_tyrant", "tithe_keeper",
                "The Rimebound Captain", "Keeper of Karrhal", "korvath"):
        return .17
    if role in ("Nessa", "Jory", "Fen", "Elian", "Talla", "Ilyan") or row["cue"] == "whisper":
        return .14
    return .05 if role == "sera" else 0


def mix(row, dry):
    room = room_for(row)
    # Give the next player or NPC their own entrance, even in an immediate
    # question / answer pair. Finished MP3 duration includes encoder delay.
    tail = .09 if row["window"] else .18 if row["cue"] == "hero" else .13
    x = np.pad(dry, (0, round(tail * RATE)))
    if room:
        ir = np.random.default_rng(2026).normal(size=10080)
        ir = signal.lfilter([.3], [1, -.7], ir) * np.exp(np.linspace(0, -6, len(ir)))
        ir[:450] = 0
        ir /= np.linalg.norm(ir) * 1.6
        ir[1240] += .43
        ir[2120] += .26
        x += room * signal.fftconvolve(dry, ir)[:len(x)]
    # Preserve differences in performance within the line. Small loudness
    # offsets let a whisper stay intimate and a warning rise above battle.
    # Measure even very short replies. The meter needs a 400 ms block.
    loudness = METER.integrated_loudness(np.pad(x, (0, max(0, RATE*2//5 - len(x)))))
    if not np.isfinite(loudness):
        raise ValueError(f"Silent performance for {row['speaker']}: {row['text']}")
    target = -18 if row["cue"].startswith("combat.") else -21 if row["cue"] == "whisper" else -19
    x *= 10 ** ((target - loudness) / 20)
    x = .91 * np.tanh(x / .91)
    x[-540:] *= np.linspace(1, 0, 540)
    return x


def encode(samples):
    encoder = lameenc.Encoder()
    encoder.set_channels(1)
    encoder.set_in_sample_rate(RATE)
    encoder.set_bit_rate(64)
    encoder.set_quality(2)
    audio = encoder.encode((samples * 32767).astype("<i2").tobytes()) + encoder.flush()
    seconds = round(sf.info(io.BytesIO(audio)).duration, 3)
    return audio, seconds


def stage(studio, row, i, take):
    file = studio.perform(row, take)
    dry = settle_pace(row, trim(file))
    mixed = mix(row, dry)
    audio, seconds = encode(mixed)
    key = hashlib.sha256(audio).hexdigest()[:16]
    path = studio.cache / "mix" / (key + ".mp3")
    path.parent.mkdir(exist_ok=True, parents=True)
    if not path.exists() or path.read_bytes() != audio:
        path.write_bytes(audio)
    words = word_count(row["text"])
    return dict(i=i, s=row["speaker"], t=row["text"], w=row["window"], c=row["cue"],
                id=key, d=seconds, n=words, r=round(words * 60 / seconds), dry=file.stem,
                speed=round(words * 60 * RATE / len(dry)), take=take, path=str(path))


def installed_take(bank, row, i, take):
    """Carry forward only an exact, intact performance, even without the dry WAV."""
    entry = bank.get(row["speaker"] + "\n" + row["text"])
    if not entry:
        return None
    key, seconds = entry
    if not re.fullmatch("[a-f0-9]{16}", key):
        raise ValueError("Invalid recording ID in voice catalogue")
    path = BANK / (key + ".mp3")
    if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()[:16] != key:
        raise ValueError(f"Missing or damaged installed recording: {key}")
    words = word_count(row["text"])
    return dict(i=i, s=row["speaker"], t=row["text"], w=row["window"], c=row["cue"],
                id=key, d=seconds, n=words, r=round(words * 60 / seconds), dry=None,
                speed=None, take=take, path=str(path), installed=True)


def problem(line):
    if line["d"] < .4 or (line["speed"] or 0) > 250:
        return "check for missing words"
    if line["w"] and line["d"] > line["w"] - .1:
        return "missed cue"
    if line["r"] > 178 and line["n"] >= 5:
        return "rushed"
    if line["d"] > 3 + line["n"] * .75:
        return "check timing"
    return ""


def publish(lines, cache):
    problems = [(r["i"], problem(r)) for r in lines if problem(r)]
    if problems:
        raise ValueError(f"Review timings before publishing: {problems}")
    ids = {r["id"] for r in lines}
    if not lines or len(ids) != len(lines):
        raise ValueError("Duplicate audio in the selected takes")
    # Only retire recordings that belonged to the previous catalogue. Leave
    # unrelated files alone. Keep the previous index alongside the old takes.
    catalogue = ROOT / "js/voice_catalog.js"
    retired = []
    if catalogue.is_file():
        old = catalogue.read_text(encoding="utf8").partition("const VoiceCatalog = ")[2]
        for key, _ in json.loads(old.strip().removesuffix(";")).values():
            if not re.fullmatch("[a-f0-9]{16}", key):
                raise ValueError(f"Unexpected recording ID in {catalogue}: {key}")
            file = BANK / (key + ".mp3")
            if key not in ids and file.is_file() and file.resolve().parent == BANK.resolve():
                retired.append(file)
    index = {}
    BANK.mkdir(parents=True, exist_ok=True)
    for r in lines:
        source = Path(r["path"])
        dest = BANK / source.name
        if not dest.exists() or source.read_bytes() != dest.read_bytes():
            shutil.copyfile(source, dest)
        index[r["s"] + "\n" + r["t"]] = [r["id"], r["d"]]
    text = "// Generated by tools/render_dialogue.py\nconst VoiceCatalog = "
    text += json.dumps(index, ensure_ascii=False, indent=1) + ";\n"
    if retired:
        backup = Path(tempfile.mkdtemp(dir=cache, prefix="retired-"))
        shutil.copyfile(catalogue, backup / catalogue.name)
    staging = catalogue.with_suffix(".tmp")
    staging.write_text(text, encoding="utf8", newline="\n")
    staging.replace(catalogue)
    if retired:
        for file in set(retired):
            shutil.move(file, backup / file.name)
        print("Previous recordings saved in", backup)
    print(len(index), "lines,", round(sum(v[1] for v in index.values())), "seconds")


def selections(rows):
    # Key retakes by the displayed line, so reordering scenes can't silently
    # switch performances. An edited line needs a fresh listen.
    path = Path(__file__).with_name("voice_takes.json")
    picks = json.loads(path.read_text(encoding="utf8"))
    valid = {(r["speaker"], r["text"]) for r in rows}
    for speaker, lines in picks.items():
        for text, take in lines.items():
            if (speaker, text) not in valid:
                raise ValueError(f"Retired line in {path.name}: {speaker} / {text}")
            if type(take) is not int or take < 1:
                raise ValueError(f"Invalid take in {path.name}: {speaker} / {text}")
    return picks


def render():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", type=Path, default=ROOT / "tmp/voice-pass/VoxCPM2")
    parser.add_argument("--cache", type=Path, default=ROOT / "tmp/voice-pass/studio")
    parser.add_argument("--filter", help="Match actor, speaker or cue with a regular expression")
    parser.add_argument("--audition", action="store_true", help="Generate character references only")
    parser.add_argument("--take", type=int, help="Audition a different take")
    parser.add_argument("--cache-only", action="store_true", help="Remix recorded performances without loading the model")
    parser.add_argument("--keep-installed", action="store_true",
                        help="Keep unchanged speaker/text pairs. Omit when retaking an existing line.")
    parser.add_argument("--publish", action="store_true", help="Install a complete bank into the game")
    args = parser.parse_args()
    if args.publish and (args.filter or args.audition or args.take is not None):
        parser.error("Can only publish the complete directed script")
    if args.take is not None and args.take < 0:
        parser.error("Take numbers start at zero")
    if args.keep_installed and (args.take is not None or args.audition):
        parser.error("Installed takes cannot be used for an audition or retake")
    bank = {}
    if args.keep_installed:
        installed = (ROOT / "js/voice_catalog.js").read_text(encoding="utf8")
        bank = json.loads(installed.partition("const VoiceCatalog = ")[2].strip().removesuffix(";"))
    rows = script()
    check_direction(rows)
    picks = selections(rows)
    studio = Studio(args.model, args.cache, args.cache_only)
    selected = []
    for i, row in enumerate(rows):
        if not args.filter or any(re.search(args.filter, s) for s in
                                  (actor(row["speaker"]), row["speaker"], row["cue"])):
            selected.append((i, row))
    if not selected:
        parser.error("Nothing matched")
    if args.audition:
        for role in dict.fromkeys(actor(r["speaker"]) for _, r in selected):
            print(role, studio.reference(role), flush=True)
        return
    args.cache.mkdir(exist_ok=True, parents=True)
    manifest = args.cache / ("preview.jsonl" if args.filter or args.take is not None else "selected.jsonl")
    lines = []
    with manifest.open("w", encoding="utf8") as f:
        for i, row in selected:
            take = args.take if args.take is not None else picks.get(row["speaker"], {}).get(row["text"], 0)
            line = installed_take(bank, row, i, take) or stage(studio, row, i, take)
            lines.append(line)
            print(json.dumps(line, ensure_ascii=False), file=f, flush=True)
            print(i, line["s"], line["d"], line["r"], problem(line), line["t"][:50], flush=True)
    if args.publish:
        publish(lines, args.cache)


if __name__ == "__main__":
    render()
