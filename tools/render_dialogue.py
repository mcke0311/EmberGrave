"""Render offline English dialogue with Kokoro v1.0. The model stays out of the game.
Usage and dependency versions are documented in assets/voices/README.md.
"""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import lameenc
import numpy as np
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / "assets/voices"
RATE = 24000

# Voice, delivery speed, transposition and room. Small blends keep the returning
# voices related. Both impostors start from the Warden's performance.
CAST = {
    "hero_vanguard": ("am_michael+am_fenrir", .97, .94, .025),
    "hero_emberwitch": ("af_kore+bf_emma", .95, 1.02, .025),
    "hero_gravebinder": ("bm_george+bm_lewis", .94, .91, .06),
    "hero_wildkeeper": ("am_onyx+am_liam", .96, 1, .025),
    "hero_veilranger": ("bf_alice+af_sarah", .98, .98, .02),
    "sera": ("bf_emma", .94, .98, .07),
    "Seraneth, Wounded": ("bf_emma", .91, .99, .11),
    "empty_archangel": ("bf_emma", .91, .98, .39),
    "edran": ("bm_george", .97, .96, .02),
    "Ilyan": ("bm_lewis", 1.03, 1.02, .12),
    "bryn": ("am_michael", .99, .99, 0),
    "opening_mara": ("af_heart", 1.04, 1.02, 0),
    "opening_iven": ("am_puck", 1, 1.04, 0),
    "The Rimebound Captain": ("am_fenrir", .94, .92, .21),
    "First Oathsworn": ("am_eric", 1, .93, .28),
    "korvath": ("bm_daniel", .93, .89, .17),
    "oris": ("am_onyx", .94, .96, .01),
    "A drowned man": ("am_echo", .92, .97, .32),
    "mire_mother": ("af_nicole+af_kore", .91, .88, .37),
    "azram": ("bm_fable", .96, .87, .18),
    "Talla": ("af_sky", 1.02, 1.12, .16),
    "malthoron": ("am_fenrir", .88, .87, .27),
    "vael": ("bm_daniel+bm_george", 1, .96, .06),
    "vethriss": ("am_michael+am_onyx", .95, .91, .34),
    "narrator": ("bf_isabella", .99, .97, 0),
    "anwen": ("af_river", .94, .99, .04),
    "vessa": ("af_kore", .98, .95, 0),
    "korrin": ("am_santa", .99, .94, 0),
    "maesa": ("bf_lily", .95, .91, 0),
    "brom": ("bm_lewis", 1.02, .95, 0),
    "lysa": ("af_bella", .96, .96, 0),
    "pip": ("af_sky+af_heart", 1.09, 1.12, 0),
    "hask": ("am_echo", .97, .94, 0),
    "villager_fisher": ("am_eric", .98, 1, 0),
    "villager_smith": ("am_liam", 1.02, .97, 0),
    "villager_refugee": ("af_sarah", .99, 1, 0),
    "villager_digger": ("am_puck", 1.01, .98, 0),
    "villager_soldier": ("bm_fable", .98, 1, 0),
    "villager_child": ("af_nova", 1.06, 1.13, 0),
    "Brann": ("am_santa+am_onyx", .99, .97, .015),
    "Tovan": ("bm_daniel+bm_lewis", 1.03, 1.04, 0),
    "Hadi": ("am_puck+am_eric", 1.05, .97, 0),
    "Zara": ("bf_alice+bf_emma", .99, 1.03, 0),
    "Imren": ("af_kore+af_sarah", .97, .97, 0),
    "Samir": ("am_liam+am_onyx", .98, 1, .03),
    "Laleh": ("af_sky+af_nova", 1.08, 1.11, 0),
    "Nell": ("bf_lily+af_heart", .98, .99, .07),
    "Dain": ("am_eric+am_onyx", 1, .95, .08),
    "Ada": ("bf_emma+bf_lily", .99, .95, .07),
    "Pell": ("bm_lewis+bm_fable", 1.04, .98, .09),
    "Rue": ("af_nicole+af_sarah", .96, 1.02, .07),
    "Nessa": ("af_bella+af_kore", .98, .98, .23),
    "Jory": ("bm_fable", .99, 1.03, .21),
    "Fen": ("bf_alice+bf_lily", .95, .93, .22),
    "Elian": ("am_puck+am_michael", .96, 1.04, .24),
    "halla": ("bf_lily+bf_isabella", .95, .92, .01),
    "hewn": ("am_onyx+am_santa", .96, .92, 0),
    "wenna": ("bf_alice", 1.02, .97, 0),
    "sutler_smith": ("bm_fable+bm_lewis", 1.03, .95, 0),
    "sutler_quarter": ("bf_lily+bf_emma", 1.01, .94, 0),
    "surv_miner": ("am_eric", 1.01, .98, .11),
    "surv_woman": ("af_bella", 1.02, 1.01, .08),
    "surv_watch": ("am_liam", .99, .96, .08),
    "surv_elder": ("am_santa", .96, .96, .13),
    "freed": ("am_eric", .98, .98, 0),
    "dreams": ("af_nova", 1.02, 1.13, 0),
    "fear": ("af_sarah", .92, 1, 0),
    "barb_axe": ("am_eric", 1, .93, .28),
    "barb_pole": ("am_liam", 1, .94, .17),
    "barb_sword": ("am_fenrir", .95, .86, .15),
    "choirmaster": ("bm_george", .9, .92, .26),
    "hoarfang": ("am_onyx", .9, .86, .3),
    "brood_mother": ("af_bella", .91, .84, .32),
    "chained_sovereign": ("bm_lewis", .92, .85, .21),
    "kiln_tyrant": ("am_santa", .93, .82, .2),
    "tithe_keeper": ("am_echo", .94, .9, .25),
    "mask_weaver": ("af_nicole", .94, .97, .24),
}
ALIASES = {
    "Bryn": "bryn", "Iven": "opening_iven", "Mara": "opening_mara",
    "The Empty Archangel": "empty_archangel", "The Last Watchman": "vael",
    "Edran Vael": "edran", "Seraneth": "sera", "Mire Mother": "mire_mother"
}
NAMES = {
    "Bryn": "Brin", "Seraneth": "Seh ran eth", "Edran": "Ed ran",
    "Embershard": "Ember shard", "Sunderstone": "Sunder stone",
    "waystone": "way stone", "Waystone": "Way stone",
    "Khal-Zahir": "Kahl Zaheer", "Malthoron": "Mal thaw ron",
    "Ilyan": "Illy ann", "Korvath": "Core vath", "Karrhal": "Car hall",
    "Azram": "Az ram", "Vethriss": "Vethriss", "Olli": "Ollie",
    "Ysra": "Eezra", "Oathsworn": "Oath sworn", "Frosthaven": "Frost Haven",
    "Cinderwatch": "Cinder Watch", "Vorthel": "Vor thell", "Anwen": "Ann wen",
    "Tovan": "Toe van", "Brann": "Bran",
    "Irix": "Eye ricks", "Aether": "Ether", "aether": "ether", "Maesa": "May sa"
}


# Allow character beats time to land without stretching the released audio.
# A vertical bar separates independently performed phrases. Recorded breaths
# and room tone are preserved at each cut.
PAUSES = {
    "Talla? We buried you with it.": ("Talla?|We buried you with it.", .38),
    "Oh. The shadow. I always forget.": ("Oh.|The shadow.|I always forget.", .30),
    "I’m hurt. Please, put the shards in my hands.": ("I’m hurt.|Please, put the shards in my hands.", .30),
    "If I ever ask you to kneel, remember me like this.": ("If I ever ask you to kneel…|remember me like this.", .40),
    "They sent a letter asking for more guards. In my handwriting.": ("They sent a letter asking for more guards.|In my handwriting.", .54),
    "That night, her shadow came to the gate alone.": ("That night…|her shadow came to the gate alone.", .32),
    "I broke the stone once. This choice is yours.": ("I broke the stone once.|This choice is yours.", .38),
    "They’d thank me. Sit a while. Dry their feet.": ("They’d thank me.|Sit a while.|Dry their feet.", .20),
    "Tell me what I said next. Please.": ("Tell me what I said next.|Please.", .39),
}


def directed(script, scene, direction):
    if not scene:
        return script, direction, 0
    style, speed, pitch, room = direction
    pace = {"oathsworn": 1, "ilyan": .96, "breach": .98, "fortress_map": .84,
            "ending_give": .84, "ending_destroy": .86, "ending_seal": .87,
            "vethriss": .87, "hell_portal": .89, "cathedral": .90, "core": .85,
            "empty_archangel": .88, "malthoron": .88, "quieting": .92}.get(scene, .94)
    text, pause = PAUSES.get(script, (script, 0))
    return text, (style, max(.78, speed * pace), pitch, room), pause


def pronounce(line):
    text = line.replace("’", "'").replace("‘", "'").replace("—", ", ").replace("…", "...")
    for word, sound in NAMES.items():
        text = text.replace(word, sound)
    return re.sub(r"\b[A-Z]{2,}\b", lambda m: m[0].lower(), text)


def take(engine, script, direction, budget, pause=0):
    style, speed, pitch, room = direction
    voices = [engine.get_voice_style(v) for v in style.split("+")]
    blend = voices[0] if len(voices) == 1 else .69*voices[0] + .31*voices[1]
    lang = "en-gb" if style[0] == "b" else "en-us"
    for _ in range(3):
        parts = []
        for phrase in script.split("|"):
            track, rate = engine.create(phrase, voice=blend, speed=speed, lang=lang)
            assert rate == RATE
            if parts:
                parts.append(np.zeros(round(pause * rate), dtype=np.float32))
            parts.append(track)
        raw = np.concatenate(parts)
        live = np.flatnonzero(np.abs(raw) > .005)
        if not len(live):
            raise ValueError("Silent clip: " + script)
        raw = raw[max(0, live[0]-800):live[-1]+1900]
        length = len(raw)/RATE/pitch
        if not budget or length < budget-.22:
            break
        speed = min(1.24, speed * (length/(budget-.23))**.9)
    # Preserve the entire take including final consonants in short cuts.
    if budget and length > budget-.18:
        pitch *= length/(budget-.18)
    x = signal.resample_poly(raw, 1000, round(1000*pitch))
    x = signal.sosfilt(signal.butter(2, 75, 'highpass', fs=RATE, output='sos'), x)
    if room:
        # Early reflections, followed by a short dark diffuse tail.
        ir = np.random.default_rng(2026).normal(size=10080)
        ir = signal.lfilter([.3], [1, -.7], ir) * np.exp(np.linspace(0, -6, len(ir)))
        ir[:390] = 0
        ir /= np.linalg.norm(ir) * 1.7
        ir[1240] += .46
        ir[2120] += .32
        wet = signal.fftconvolve(x, ir)
        x = np.pad(x, (0, min(3100, len(wet)-len(x))))
        x += room*wet[:len(x)]
    # Gentle saturation catches peaks without making quiet speakers inaudible.
    rms = np.mean(x*x)**.5
    x = .94*np.tanh(x*(.158/max(.0001, rms)))
    x[:144] *= np.linspace(0,1,144)
    x[-360:] *= np.linspace(1,0,360)
    return x


def render():
    parser = argparse.ArgumentParser()
    parser.add_argument('--model', default='tmp/voice-model')
    parser.add_argument('--threads', type=int, default=4)
    parser.add_argument('--force', action='store_true')
    args = parser.parse_args()
    directory = Path(args.model)
    script = json.loads(subprocess.check_output(['node',str(ROOT/'tools/voice_lines.cjs')]))
    BANK.mkdir(exist_ok=True, parents=True)
    engine = None
    index = {}
    for i, row in enumerate(script):
        name, line = row['speaker'], row['text']
        speaker = ALIASES.get(name, name.lower())
        direction = CAST.get(speaker) or CAST.get(name)
        if not direction:
            raise ValueError(name)
        performance, direction, pause = directed(line, row.get('scene'), direction)
        text = pronounce(performance)
        window = row['window']
        signature = json.dumps([text, direction, window, 1, pause] if pause else [text, direction, window, 1]).encode()
        key = hashlib.sha256(signature).hexdigest()[:16]
        file = BANK/(key+'.mp3')
        if args.force or not file.exists():
            if engine is None:
                options = ort.SessionOptions()
                options.intra_op_num_threads = args.threads
                options.inter_op_num_threads = 1
                session = ort.InferenceSession(str(directory/'kokoro-v1.0.onnx'), options, providers=['CPUExecutionProvider'])
                engine = Kokoro.from_session(session, str(directory/'voices-v1.0.bin'))
            samples = take(engine, text, direction, window, pause)
            encoder = lameenc.Encoder()
            encoder.set_channels(1)
            encoder.set_in_sample_rate(RATE)
            encoder.set_bit_rate(64)
            encoder.set_quality(2)
            audio = encoder.encode((samples*32767).astype('<i2').tobytes()) + encoder.flush()
            file.write_bytes(audio)
        length = round(sf.info(file).duration, 3)
        if i%10 == 0 or window and length > window:
            print(i, name, length, window, text[:55],flush=True)
        index[name+'\n'+line] = [key, length]
    (ROOT/'js/voice_catalog.js').write_text('// Generated by tools/render_dialogue.py\nconst VoiceCatalog = '+
        json.dumps(index,ensure_ascii=False,indent=1)+';\n',encoding='utf8')
    print(len(index), 'lines,', round(sum(v[1] for v in index.values())), 'seconds')


if __name__ == '__main__':
    render()
