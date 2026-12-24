"""Reproducible travel and quest cues from the checked-in CC0 material cuts.

Requires NumPy. Uses stdlib PCM decoding; no downloads or audio codec packages.
The source ledger links each material to its original archive and license.
"""
from pathlib import Path
import hashlib
import json
import wave
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/sound-effects/skills'
DEST = ROOT / 'assets/sound-effects/interactions'
RATE = 44100
# A prefix of @ selects a cut in the indexed world WAV. Other names select
# skill takes. Layers are (material, offset, rate, level, reverse, lowpass).
RECIPES = {
    'portalOpen': [('shadow', 0, .83, .62, True, 3800), ('wind', .03, .86, .7, True, 4200),
                   ('@shrine', .075, 1.32, .38, False, 5600), ('ice', .27, .72, .23, False, 6500)],
    'teleportTravel': [('@portal', 0, 1.04, .61, True, 5100), ('wind', 0, 1.34, .53, False, 4900),
                       ('thunder', .23, 1.13, .56, False, 2100), ('@gem', .34, .75, .42, False, 5700),
                       ('@wind', .34, 1.55, .36, False, 3800)],
    'questAccepted': [('@quest', 0, .96, .82, False, 5400), ('@quill', .18, 1.06, .56, False, 5600),
                      ('@timber', .353, 1.43, .58, False, 3400)],
    'questProgress': [('@quill', 0, 1.18, .69, False, 6200), ('@quill', .087, 1.62, .46, True, 4900),
                      ('latch', .137, 1.54, .54, False, 4900)],
    'questReady': [('@paper', 0, 1.4, .74, False, 5600), ('@dropRare', .043, 1.44, .7, False, 6600)],
    'questCompleted': [('@timber', 0, 1.15, .86, False, 3600), ('@quest', .017, 1.27, .55, False, 5600),
                       ('@buy', .094, .89, .84, False, 6700), ('@watchBell', .137, 1.43, .55, False, 5500),
                       ('@gem', .267, 1.13, .34, False, 6400)],
}
LENGTH = dict(portalOpen=1.46, teleportTravel=1.46, questAccepted=.64, questReady=.713, questCompleted=1.54, questProgress=.351)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def build():
    DEST.mkdir(parents=True, exist_ok=True)
    source_ledger = json.loads((SOURCE/'sources.json').read_text())
    ledger = {'format': 'mono 44.1 kHz 16-bit PCM WAV', 'license': 'CC0-1.0',
              'sourceLedger': 'assets/sound-effects/skills/sources.json', 'clips': {}}
    world = SOURCE.parent/'foley/world.wav'
    index = json.loads(world.with_suffix('.json').read_text())
    for name, recipe in RECIPES.items():
        out = np.zeros(round(LENGTH[name]*RATE))
        sources = []
        for material, offset, rate, level, reverse, cutoff in recipe:
            if material.startswith('@'):
                path = world
                start, length = index[material[1:]][0]
                origin = dict(worldCut=material[1:], start=start, duration=length)
            else:
                path = SOURCE/(material+'_1.wav')
                origin = dict(originalSources=source_ledger['clips'][path.name]['sources'])
            with wave.open(str(path), 'rb') as f:
                sr = f.getframerate()
                assert f.getsampwidth()==2 and f.getnchannels()==1
                if path == world:
                    f.setpos(round(sr*start))
                raw = f.readframes(round(sr*length) if path == world else f.getnframes())
                x = np.frombuffer(raw, '<i2').astype(float)/32768
            x=np.interp(np.arange(0,len(x),rate*sr/RATE),np.arange(len(x)),x)
            if reverse: x=x[::-1].copy()
            x-=x.mean()
            freq=np.fft.rfftfreq(len(x),1/RATE)
            x=np.fft.irfft(np.fft.rfft(x)*(freq**2/(freq**2+45**2))/(1+(freq/cutoff)**8),n=len(x))
            x /= max(np.max(np.abs(x)), 1e-8)
            start=round(offset*RATE);count=min(len(x),len(out)-start)
            out[start:start+count]+=x[:count]*level
            sources.append(dict(file=path.relative_to(ROOT).as_posix(),sha256=sha(path),
                                **origin,
                                offset=offset,rate=rate,gain=level,reverse=reverse,lowpass=cutoff))
        dry=out.copy()
        for delay,gain in [(.043,.13),(.087,.07),(.151,.035)]:
            n=round(delay*RATE);out[n:]+=dry[:-n]*gain
        out[:220]*=np.linspace(0,1,220)
        n=min(round(.13*RATE),len(out)//3);out[-n:]*=np.linspace(1,0,n)
        out*=min(.48/max(np.max(np.abs(out)),1e-9),.07/max(np.sqrt(np.mean(out*out)),1e-9))
        path=DEST/(name+'.wav')
        with wave.open(str(path),'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(RATE);f.writeframes(np.round(out*32767).astype('<i2').tobytes())
        ledger['clips'][path.name]=dict(duration=len(out)/RATE,peakDb=float(20*np.log10(np.max(np.abs(out)))),
            rmsDb=float(20*np.log10(np.sqrt(np.mean(out*out)))),sha256=sha(path),sources=sources)
    (DEST/'sources.json').write_text(json.dumps(ledger,indent=2)+'\n')
    (DEST/'CREDITS.md').write_text('# Travel and quest sounds\n\nOriginal Embergrave mixes of CC0 material recordings by Kenney and rubberduck.\n'
        'See [original sources and licenses](../skills/CREDITS.md). The source hashes, exact recipes, and output measurements are retained in `sources.json`.\n\n'
        'Rebuild with `python tools/build_interaction_audio.py` using NumPy and the shipped world and skill recordings. No network access is required.\n')
    print('Authored',len(RECIPES),'travel and quest cues.')

if __name__=='__main__': build()
