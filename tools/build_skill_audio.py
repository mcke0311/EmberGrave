"""Author the shipped skill textures from the approved CC0 archives.

Requires numpy and soundfile for this offline tool only. No synthesis, runtime
downloads, or generated gameplay randomness. Run fetch_skill_audio.py first.
"""
from pathlib import Path
import hashlib
import io
import json
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tmp' / 'skill_audio_deps'))
import numpy as np
import soundfile as sf

RATE = 44100
DEST = ROOT / 'assets' / 'sound-effects' / 'skills'
ARCHIVES = {name: zipfile.ZipFile(ROOT / 'tmp' / 'skill_audio_sources' / (name + '.zip'))
            for name in ['impact', 'rpg', 'creatures']}

# archive, file (three real takes), level, playback speed, lowpass Hz, offset s,
# reverse. These are recorded-material edits, not oscillator substitutes.
def layer(pack, names, gain=1, rate=1, low=8000, offset=0, reverse=False):
    return dict(pack=pack, names=names.split('|'), gain=gain, rate=rate,
                low=low, offset=offset, reverse=reverse)

def impact(family, gain=1, rate=1, low=7000, offset=0):
    return layer('impact', '|'.join('Audio/' + family + '_00%d.ogg' % i for i in range(3)), gain, rate, low, offset)

def rpg(names, *args, **kwargs):
    return layer('rpg', '|'.join('OGG/' + n + '.ogg' for n in names.split('|')), *args, **kwargs)

def creature(names, *args, **kwargs):
    return layer('creatures', '|'.join(n + '.ogg' for n in names.split('|')), *args, **kwargs)

# Limit in seconds followed by the layers in each edit. Levels are relative
# to the peak of each take. Put the recognisable attack first and any debris,
# hiss, equipment movement or room return *after* the contact.
c, i, r = creature, impact, rpg
RECIPES = {
    'cloth': (.29, [r('handleSmallLeather|handleSmallLeather2|bookOpen', .8, 1.18, 5200),
                    r('cloth2|cloth3|cloth4', .48, 1.34, 2800)]),
    'blade': (.34, [c('spell_fire_07', .95, 1.55, 4400), c('blade_01|blade_02|blade_03', .34, 1.26, 6700, .022),
                    r('cloth2|cloth3|cloth4', .35, 1.42, 1900)]),
    'steel': (.37, [c('metal_01|metal_03|metal_02', .73, 1.27, 6100), i('impactMining', .49, 1.17, 5600),
                    i('impactPunch_medium', .86, .88, 2400), c('blade_02|blade_03|blade_01', .3, .88, 4900, .022)]),
    'shield': (.52, [i('impactPlate_heavy', .9, .76, 4800), i('impactPlank_medium', .72, .71, 2000),
                     c('metal_01', .48, .88, 5000), c('chain_03|chain_02|chain_01', .47, .78, 4600, .047)]),
    'chain': (.56, [c('chain_01|chain_02|chain_03', 1, .74, 6500), r('clothBelt2|beltHandle1|clothBelt', .58, .71, 4600, .04),
                    c('lock_02|lock_03|lock_01', .45, .7, 4100, .136)]),
    'draw': (.6, [r('handleSmallLeather|handleSmallLeather2|drawKnife1', .76, .53, 3000),
                  r('creak3|creak1|creak2', .09, .24, 1200, .04), c('book_03|book_04|book_02', .20, 1.3, 2700, .044)]),
    'bow': (.412, [i('impactPlate_light', 1, 1.21, 4900), c('creature_misc_02', .7, .79, 6800),
                   c('spell_fire_07', .23, 2.21, 3900, .013), r('drawKnife1|drawKnife2|drawKnife3', .21, 2.02, 5500, .006)]),
    'arrow': (.31, [r('chop', .91, 1.29, 4700), c('wood_02|wood_03|wood_01', .64, .89, 4200),
                    i('impactPunch_medium', .75, 1.22, 1700), r('footstep01|footstep06|footstep02', .32, 1.34, 3300, .032)]),
    'latch': (.29, [c('lock_02|lock_03|lock_01', .8, .95, 6900), r('metalLatch', .66, 1.2, 5300, .043),
                    c('item_wood_02|item_wood_03|item_wood_01', .51, .94, 3000, .062)]),
    'stone': (.76, [c('misc_02', .88, .68, 2300), i('impactSoft_heavy', .78, .74, 970),
                    c('stones_03|stones_02|stones_01', .95, .86, 4700, .016),
                    c('item_stone_01|item_wood_01|stones_04', .49, .68, 3300, .13)]),
    'bone': (.47, [c('item_wood_01|item_wood_02|item_wood_03', .95, 1.06, 5200),
                   c('wood_04|wood_01|wood_02', .6, .84, 4700, .026), c('stones_01|stones_03|stones_04', .57, 1.25, 5400, .065)]),
    'ember': (.48, [c('spell_fire_07', 1, 1.21, 5800), c('spell_fire_02|spell_fire_01|spell_fire_06', .57, 1.42, 7200, .01),
                    c('creature_misc_06|creature_misc_08|creature_misc_07', .3, 1.38, 6000)]),
    'fire': (1.06, [c('misc_02', .73, .82, 2000), c('spell_01', .85, .77, 3800),
                    c('spell_fire_05|spell_fire_03|spell_fire_04', .66, 1.18, 5100, .025),
                    i('impactSoft_heavy', .73, .77, 1200, .018)]),
    'ice': (.46, [c('item_misc_05|item_misc_06|item_stone_03', .45, 1.52, 8500),
                  c('spell_fire_07', .74, 1.45, 5200, 0, True), i('footstep_snow', .39, 1.51, 7200),
                  i('impactMining', .84, 1.72, 8000, .045), c('item_misc_06|item_misc_05', .34, .94, 8100, .047)]),
    'frost': (.62, [c('wood_04', .81, 1.25, 6900), c('item_misc_02|item_misc_03|item_misc_01', .83, 1.28, 8400, .012),
                    c('stones_03|stones_02|stones_01', .77, 1.5, 7500, .036), c('item_misc_06', .46, 1.19, 8300, .09),
                    i('footstep_snow', .72, .64, 5600, .035), i('impactMining', .76, 1.49, 7200, .023),
                    i('impactGlass_light', .42, 1.31, 8100, .119)]),
    'spark': (.34, [c('creature_misc_08|creature_misc_07|creature_misc_06', .74, 1.72, 9800),
                    c('spell_fire_03|spell_fire_04|spell_fire_05', .76, 3.25, 10500),
                    c('creature_misc_02', .88, 1.63, 9400, .015), c('creature_misc_02', .55, 1.94, 9700, .055),
                    c('spell_02', .45, 2.9, 9700, .062), c('creature_misc_02', .62, 2.1, 9600, .081),
                    c('creature_misc_08', .46, 2.21, 9700, .139)]),
    'thunder': (1.31, [c('wood_04', .82, .55, 5100), c('misc_02', .95, .5, 1900),
                       c('spell_fire_07', 1, .42, 1850), i('impactSoft_heavy', .85, .48, 850, .025),
                       c('stones_02|stones_03|stones_01', .6, .38, 1450, .075), i('impactPlank_medium', .37, .48, 670, .235)]),
    'hex': (1.02, [c('creature_die_01', .75, .79, 3100), c('spell_fire_02|spell_fire_01|spell_fire_05', .37, .83, 2200, .01, True),
                   c('creature_monster_04|creature_monster_03|creature_roar_01', .55, .82, 1800, .036)]),
    'rot': (.54, [c('creature_slime_04|creature_slime_03|creature_slime_02', .95, .86, 5900),
                  c('creature_misc_03|creature_slime_01|creature_misc_04', .53, 1.17, 5300, .031),
                  c('spell_fire_02', .22, 1.35, 6800, .036)]),
    'shadow': (.61, [r('cloth3|cloth2|dropLeather', .67, .88, 1800), c('spell_fire_07', .9, .94, 3900, 0, True),
                     c('creature_monster_03|creature_monster_04|creature_die_01', .29, 1.32, 1200)]),
    'growl': (.75, [c('creature_roar_01|creature_roar_02|creature_roar_03', .93, 1.16, 4300),
                    c('creature_monster_04|creature_monster_03|creature_roar_01', .61, 1.07, 2800)]),
    'howl': (1.03, [c('creature_hurt_02|creature_hurt_01|creature_roar_03', .79, .84, 3700),
                    c('creature_roar_03|creature_roar_02|creature_monster_03', .86, .97, 3700, .016),
                    r('clothBelt2', .22, .83, 4200, .02)]),
    'roots': (.72, [c('wood_04|wood_01|wood_05', .76, .59, 4100), r('chop', .78, .72, 3400, .018),
                    c('book_03|book_04|book_02', .47, .74, 3000, .036),
                    c('item_wood_01|item_wood_03|item_wood_02', .61, .78, 3700, .081)]),
    'wind': (1.28, [c('spell_fire_07', .69, .47, 3500), r('cloth3|cloth2|cloth4', .52, .38, 2200, .01, True),
                    c('spell_fire_01|spell_fire_02|spell_fire_05', .29, .59, 2100, .076)]),
    'blood': (.35, [i('impactPunch_heavy', .88, .92, 2600), c('misc_03|misc_01|misc_02', .87, .88, 2900),
                    c('creature_slime_02|creature_slime_03|creature_slime_04', .54, 1.52, 4900, .009)]),
    'breath': (.46, [c('creature_hurt_01|creature_hurt_02|creature_hurt_01', .63, 1.09, 2900),
                     r('handleSmallLeather|cloth2|cloth3', .43, .98, 3800),
                     c('spell_fire_01|spell_fire_02|spell_fire_04', .26, 1.32, 3400, .029)]),
}
TAIL = {'fire', 'frost', 'thunder', 'hex', 'shadow', 'howl', 'wind'}

def read_layer(spec, variant):
    name = spec['names'][variant % len(spec['names'])]
    payload = ARCHIVES[spec['pack']].read(name)
    data, sr = sf.read(io.BytesIO(payload), always_2d=True)
    x = data.mean(axis=1)
    active = np.flatnonzero(np.abs(x) > max(.0006, np.max(np.abs(x)) * .006))
    if len(active):
        x = x[max(0, active[0] - int(sr * .003)):min(len(x), active[-1] + int(sr * .035))]
    x -= x.mean()
    # Smooth, zero-phase high/low shelves avoid filter ringing and DC/sub rumble.
    # Padding keeps an abrupt first transient out of the far end of a cut.
    pad = round(.035 * sr)
    x = np.pad(x, pad)
    freq = np.fft.rfftfreq(len(x), 1 / sr)
    low = min(spec['low'] / spec['rate'], RATE / (2 * spec['rate']) * .92)
    response = (1 / (1 + (freq / low) ** 8)) * (freq ** 2 / (freq ** 2 + (45 / spec['rate']) ** 2))
    x = np.fft.irfft(np.fft.rfft(x) * response, n=len(x))[pad:-pad]
    x = np.interp(np.arange(0, len(x), sr * spec['rate'] / RATE), np.arange(len(x)), x)
    if spec['reverse']:
        x = x[::-1].copy()
    # Align the first audible detail, including in reversed swells. Keep
    # 8 ms of the quiet approach so quick attacks still sound natural.
    peak = np.max(np.abs(x))
    active = np.flatnonzero(np.abs(x) >= peak * .077)
    lead = max(0, active[0] - round(.008 * RATE))
    x = x[lead:] * (spec['gain'] / max(peak, 1e-8))
    x[:44] *= np.linspace(0, 1, 44)
    return x, dict(leadFrames=int(lead), archive=spec['pack'], file=name, sha256=hashlib.sha256(payload).hexdigest(),
                   level=spec['gain'], playbackRate=spec['rate'], lowpass=spec['low'],
                   offset=spec['offset'], reverse=spec['reverse'])

def mix(specs, variant, limit, room=False):
    """Edit recorded layers on a consistent clock, with a short natural tail."""
    out = np.zeros(round(limit * RATE))
    sources = []
    for spec in specs:
        x, source = read_layer(spec, variant)
        start = round(spec['offset'] * RATE)
        count = min(len(x), len(out) - start)
        assert count > 0
        out[start:start+count] += x[:count]
        sources.append(source)
    if room:
        dry = out.copy()
        for delay, gain in [(.027, .12), (.049, -.07), (.073, .05), (.121, .034)]:
            n = round(delay * RATE)
            out[n:] += dry[:-n] * gain
    # Don't average arbitrary silence into the measured level.
    active = np.flatnonzero(np.abs(out) > np.max(np.abs(out)) * .002)
    out = out[:active[-1] + round(.018 * RATE)]
    rise = round(.001 * RATE)
    tail = min(round(.12 * RATE), len(out)//4)
    out[:rise] *= np.linspace(0, 1, rise)
    out[-tail:] *= np.linspace(1, 0, tail) ** 2
    return out, sources


def balance(out, rms_db, ceiling):
    """Match loudness, leaving the quiet detail and short transients intact."""
    rms = np.sqrt(np.mean(out*out))
    assert rms > 1e-6
    scaled = out * (10**(rms_db/20) / rms)
    return ceiling * np.tanh(scaled / ceiling)


def build():
    DEST.mkdir(parents=True, exist_ok=True)
    ledger = {'format': 'mono 44.1 kHz 16-bit PCM WAV', 'license': 'CC0-1.0',
              'processing': 'Trim silence, DC and sub-45 Hz. Filter, resample, trim lead, peak-match, layer, reflect and fade. Balance to -19 dBFS RMS with a 0.59 ceiling.',
              'archives': {k: hashlib.sha256((ROOT/'tmp'/'skill_audio_sources'/(k+'.zip')).read_bytes()).hexdigest() for k in ARCHIVES}, 'clips': {}}
    for key, (limit, specs) in RECIPES.items():
        for variant in range(3):
            out, sources = mix(specs, variant, limit, key in TAIL)
            out = balance(out, -19, .59)
            name = f'{key}_{variant+1}.wav'
            sf.write(DEST/name, out, RATE, subtype='PCM_16')
            ledger['clips'][name] = dict(sources=sources, duration=round(len(out)/RATE, 4),
                                        peakDb=round(20*np.log10(np.max(np.abs(out))), 2),
                                        rmsDb=round(20*np.log10(np.sqrt(np.mean(out*out))), 2),
                                        sha256=hashlib.sha256((DEST/name).read_bytes()).hexdigest())
    (DEST/'sources.json').write_text(json.dumps(ledger, indent=2)+'\n', encoding='utf-8')
    for key in ['impact', 'rpg']:
        z = ARCHIVES[key]
        name = next(n for n in z.namelist() if n.lower() == 'license.txt')
        (DEST/(key+'-license.txt')).write_text(z.read(name).decode().replace('\r', ''), encoding='utf-8')
    print(f"Authored {len(ledger['clips'])} clips, {sum(f.stat().st_size for f in DEST.glob('*.wav'))/1e6:.2f} MB")

if __name__ == '__main__':
    build()
