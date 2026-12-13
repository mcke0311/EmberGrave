"""Bake Embergrave's UI and world cues from the same CC0 archives as skill audio.

Run fetch_skill_audio.py first. Only the two mono PCM WAVs and their index
ship to browsers. All slicing, EQ, transient control and room tails are offline.
"""
import hashlib
import json

from build_skill_audio import RATE, ROOT, creature as c, impact as i, rpg as r, read_layer, np, sf

DEST = ROOT / 'assets' / 'sound-effects' / 'foley'
OUT_RATE = 24000
# Each tuple is (take count, maximum seconds, target RMS dBFS, layers).
# Layer levels are relative to a normalized recording. Last argument is delay.
UI = {
    'press': (1, .14, -32, [i('impactWood_light', 1, 1.17, 3800), r('metalClick', .36, .92, 4000, .009)]),
    'tab': (1, .14, -34, [r('beltHandle1', .6, 1.23, 4200), r('bookFlip1', .55, 1.8, 3200)]),
    'confirm': (1, .23, -29, [i('impactPlate_light', .55, .66, 3300), c('lock_02', .7, 1.16, 4600, .018)]),
    'close': (1, .18, -32, [r('bookClose', 1, 1.12, 3200), i('impactSoft_medium', .36, .84, 1800, .012)]),
}

WORLD = {
    # Boots. Alternate left and right recordings on the current surface.
    'stoneStep': (3, .28, -37, [i('footstep_concrete', .88, .89, 3800), r('clothBelt|cloth1|clothBelt2', .2, 1.22, 4200, .02)]),
    'snowStep': (3, .30, -36, [i('footstep_snow', 1, .86, 4800), i('impactSoft_medium', .36, .76, 900)]),
    'grassStep': (3, .26, -36, [i('footstep_grass', .8, .86, 4500), i('footstep_carpet', .36, .86, 1300)]),
    'sandStep': (3, .30, -36, [i('footstep_carpet', .84, .83, 1800), i('footstep_snow', .45, 1.25, 3800, .019)]),
    'swing': (3, .32, -30, [r('knifeSlice|cloth3|knifeSlice2', .65, .93, 4500), r('cloth4|cloth2|cloth1', .44, .83, 2200)]),
    'hit': (3, .29, -24, [i('impactPunch_heavy', 1, .83, 3100), i('impactWood_medium', .48, .92, 5400, .009)]),
    'crit': (3, .56, -22, [i('impactPunch_heavy', .92, .72, 2600), i('impactPlate_heavy', .7, .76, 4600, .012), i('impactSoft_heavy', .8, .55, 1200, .036)]),
    'block': (2, .46, -26, [i('impactMetal_medium', .75, .79, 4700), i('impactPlank_medium', .8, .66, 2900, .007)]),
    'bow': (2, .36, -29, [r('creak2|creak1', .45, 1.45, 4200), r('knifeSlice2|knifeSlice', .9, 1.3, 5600, .034)]),
    'arrowHit': (2, .29, -25, [i('impactWood_medium', .8, 1.17, 4200), i('impactPunch_medium', .9, .8, 3200)]),
    'playerHurt': (3, .39, -25, [i('impactPunch_medium', 1, .68, 2200), r('cloth3|cloth4|cloth1', .6, 1, 3700), c('chain_03|chain_01|chain_02', .19, 1.12, 4600, .028)]),
    'vox_bone': (2, .55, -30, [c('wood_01|wood_03', 1, .93, 3600), c('chain_02|chain_01', .48, .75, 4900, .055)]),
    'vox_beast': (3, .64, -29, [c('creature_monster_02|creature_monster_03|creature_monster_04', .85, .76, 3300), c('creature_roar_02', .5, 1.21, 2100, .03)]),
    'vox_human': (2, .50, -30, [c('creature_hurt_01|creature_misc_05', .65, .83, 2400), r('clothBelt|clothBelt2', .6, .9, 4000)]),
    'vox_brute': (2, .66, -28, [c('creature_roar_01|creature_roar_03', .9, .74, 2600), i('impactSoft_heavy', .4, .56, 850)]),
    'vox_metal': (2, .57, -29, [c('chain_01|chain_03', 1, .65, 3200), i('impactPlate_medium', .64, .51, 2600, .052)]),
    'vox_insect': (2, .34, -32, [c('creature_monster_01|creature_slime_03', .8, 1.2, 5200), r('creak1|creak2', .54, 1.55, 3000)]),
    'vox_boss': (2, 1.55, -24, [c('creature_roar_02|creature_roar_03', .87, .53, 3400), c('creature_roar_01', .53, .75, 1800, .106), i('impactMetal_heavy', .4, .34, 1100)]),
    'die_bone': (2, .61, -29, [c('stones_03|stones_01', .77, 1.05, 4900), c('wood_02|wood_04', .75, 1.08, 3800, .052), i('impactWood_light', .38, .83, 3200, .132)]),
    'die_flesh': (2, .68, -28, [c('creature_die_01|creature_hurt_01', .47, .74, 2400), i('impactSoft_heavy', .86, .8, 1900, .1), r('dropLeather', .64, .94, 3100, .136)]),
    # Dialogue gets a single rustle at the start, leaving the line clear.
    'dialogue': (3, .36, -35, [r('bookFlip1|bookFlip2|bookFlip3', .86, .87, 3700), r('cloth1|cloth4|cloth2', .4, .68, 1800)]),
    'potion': (2, .61, -28, [i('impactGlass_light', .42, .91, 5100), c('creature_slime_02|creature_slime_03', .75, 1.3, 2900, .09), c('item_gem_03', .36, 1.06, 4300, .19)]),
    'drop': (2, .3, -32, [r('dropLeather', .76, 1.12, 3600), i('impactWood_light', .5, .88, 3200, .036)]),
    'dropRare': (1, .86, -26, [r('dropLeather', .76, .82, 2400), c('item_gem_01', .66, .86, 4600, .02), c('item_gem_03', .49, 1.58, 5500, .096), i('impactBell_heavy', .29, 1.4, 2500, .026)]),
    'dropUnique': (1, 1.56, -23, [i('impactBell_heavy', .75, .76, 2900), c('item_gem_01', .45, .86, 5400, .021), c('item_gem_03', .61, 1.58, 4500, .19), r('cloth2', .23, .57, 2600, .02, True)]),
    'coin': (3, .36, -31, [r('handleCoins|handleCoins2|handleCoins', .79, 1.15, 5900), c('item_coins_01|item_coins_02|item_coins_03', .35, .94, 5400), r('handleSmallLeather', .38, 1.1, 2700)]),
    'pickup': (2, .29, -31, [r('handleSmallLeather|handleSmallLeather2', .81, 1.1, 3400), r('beltHandle1|beltHandle2', .44, 1.17, 3800, .025)]),
    'buy': (1, .56, -29, [r('handleCoins', .82, 1.15, 4300), c('item_coins_04', .53, .82, 4900, .053), r('dropLeather', .34, 1, 2600)]),
    'error': (1, .25, -30, [i('impactWood_medium', 1, .77, 1650), i('impactWood_medium', .56, .55, 1300, .085)]),
    'chest': (2, .66, -28, [c('lock_01|lock_03', .72, .92, 4700), r('creak1|creak2', .42, .76, 2300, .08), i('impactWood_medium', .55, .64, 2500, .24)]),
    'forge': (1, .95, -24, [i('impactMetal_heavy', 1, .77, 4400), c('spell_fire_03', .44, 1.1, 3800, .05), i('impactBell_heavy', .34, 1.4, 2900)]),
    'barrel': (2, .49, -27, [i('impactPlank_medium', .93, .68, 3900), c('wood_03|wood_05', .83, 1.11, 4800, .037), i('impactWood_light', .49, .97, 3700, .105)]),
    'propStone': (2, .62, -28, [c('stones_01|stones_03', .81, .82, 4100), i('impactMining', .68, .69, 3100)]),
    'propCeramic': (2, .56, -29, [i('impactGlass_heavy', .65, .74, 5400), c('stones_02|stones_04', .94, 1.2, 4100, .062)]),
    'propIce': (2, .54, -29, [i('impactGlass_medium', .6, 1.14, 6000), c('stones_03|stones_02', .67, 1.23, 5000, .047), i('footstep_snow', .64, .92, 3500)]),
    'slam': (2, .74, -24, [i('impactSoft_heavy', .88, .53, 1600), i('impactMining', .77, .64, 2700), c('stones_01|stones_02', .56, .66, 3200, .043)]),
    'roar': (2, .89, -27, [c('creature_roar_01|creature_roar_02', .93, .87, 3500), c('creature_monster_03', .28, .6, 1800)]),
    'firebolt': (2, .5, -28, [c('spell_fire_01|spell_fire_03', .84, .91, 4800), r('cloth4', .33, .74, 2600)]),
    'frost': (2, .72, -28, [i('impactGlass_heavy', .7, .59, 4700), i('footstep_snow', .8, .55, 3500)]),
    'zap': (2, .41, -29, [i('impactTin_medium', .8, 1.24, 5100), c('spell_fire_03|spell_fire_02', .48, 1.38, 3700, .021)]),
    'blast': (2, .87, -24, [i('impactPunch_heavy', .72, .64, 2300), c('spell_fire_07|spell_fire_04', .94, .76, 3800, .015)]),
    'curse': (2, .81, -28, [c('creature_misc_06|creature_misc_08', .68, .73, 2300), r('cloth3', .58, .62, 2300, 0, True)]),
    'fireHit': (2, .47, -28, [i('impactSoft_heavy', .7, .85, 2200), c('spell_fire_04|spell_fire_05', .81, 1.1, 4600)]),
    'portal': (1, 1.26, -27, [r('cloth4', .68, .46, 3100, 0, True), c('spell_01', .83, .64, 3700, .08)]),
    'shrine': (1, 1.25, -27, [i('impactBell_heavy', .65, .84, 2400), c('item_gem_03', .34, .79, 3800, .098), c('spell_01', .52, .82, 2900, .024)]),
    'skillup': (1, .71, -27, [r('bookOpen', .58, 1.4, 3900), c('item_gem_03', .7, 1.05, 4300, .027), c('item_gem_01', .46, 1.29, 4600, .11)]),
    'levelup': (1, 1.65, -23, [i('impactSoft_heavy', .76, .63, 1700), c('spell_fire_06', .57, .76, 3400), c('item_gem_03', .53, .79, 3800, .035), i('impactBell_heavy', .81, 1.13, 3700, .17), c('item_gem_01', .42, 1.29, 5200, .2)]),
    'quest': (1, .75, -28, [r('bookFlip3', .57, .91, 3700), c('item_gem_03', .62, 1.05, 4200, .09)]),
    'watchBell': (1, 1.8, -27, [i('impactBell_heavy', 1, .78, 3200), i('impactMetal_light', .28, 1.12, 3500)]),
    'cryptBell': (1, 2.1, -27, [i('impactBell_heavy', 1, .51, 2500), i('impactMetal_heavy', .41, .49, 1700)]),
    'reedChorus': (1, 1.3, -30, [c('spell_01', .65, .77, 2300, 0, True), r('cloth1', .72, .44, 1800), c('item_gem_03', .21, .83, 2600, .37)]),
}

# The same small struck-glass motif resolves differently for each reward.
# Tuples are onset, resonant frequency, relative strength.
REWARDS = {
    'dropRare': [(.04, 659, .8), (.113, 988, .67)],
    'dropUnique': [(.01, 247, .74), (.09, 494, .6), (.165, 740, .8), (.28, 1109, .48)],
    'skillup': [(.035, 587, .65), (.14, 880, .55)],
    'levelup': [(.025, 196, .78), (.042, 392, .6), (.167, 587, .83), (.30, 784, .86), (.307, 987, .3)],
    'shrine': [(.07, 294, .55), (.098, 440, .52), (.183, 880, .36)],
}


def resonate(signal, notes):
    # Narrow bands in the recorded strike excite detuned glass partials.
    excitation, _ = read_layer(c('item_gem_01', 1, 1, 5200), 0)
    n = len(signal)
    bins = np.fft.rfftfreq(n, 1 / RATE)
    source = np.fft.rfft(excitation, n)
    for delay, pitch, level in notes:
        start = round(delay * RATE)
        note = np.zeros(n)
        for ratio, weight in [(1, 1), (1.004, .34), (2.012, .28), (3.06, .09), (4.21, .08)]:
            width = ratio * 1.4
            response = width / (width + 1j * (bins - pitch * ratio))
            band = np.fft.irfft(source * response, n)
            note += weight * band / max(abs(band))
        note[:500] *= np.linspace(0, 1, 500)
        signal[start:] += level * note[:n - start] / max(abs(note))


def mix(name, layers, take, duration, db):
    out = np.zeros(round(RATE * duration))
    for layer in layers:
        x, _ = read_layer(layer, take)
        # Match the source peaks before applying the authored layer balance.
        x *= layer['gain'] / max(1e-6, np.max(abs(x)))
        start = round(RATE * layer['offset'])
        size = min(len(x), len(out) - start)
        out[start:start + size] += x[:size]
    if name in REWARDS:
        out *= .43
        resonate(out, REWARDS[name])
    if duration > .68:
        # Diffuse reflections for dramatic cues, leaving clicks and steps dry.
        n = round(RATE * min(duration * .62, .85))
        impulse = np.random.default_rng(87).normal(size=n) * np.exp(-np.arange(n) * 5 / n)
        impulse[:round(.024 * RATE)] = 0
        impulse *= .32 / np.linalg.norm(impulse)
        size = len(out) + n
        out += np.fft.irfft(np.fft.rfft(out, size) * np.fft.rfft(impulse, size), size)[:len(out)]
    # Anti-alias before resampling. Gentle saturation keeps impact transients.
    hz = np.fft.rfftfreq(len(out), 1 / RATE)
    out = np.fft.irfft(np.fft.rfft(out) / (1 + (hz / 8800) ** 16), len(out))
    out = np.interp(np.arange(0, len(out), RATE / OUT_RATE), np.arange(len(out)), out)
    rise, tail = 36, round(min(duration * .28, .13) * OUT_RATE)
    out[:rise] *= np.linspace(0, 1, rise)
    out[-tail:] *= np.linspace(1, 0, tail) ** 2
    rms = np.sqrt(np.mean(out * out))
    ceiling = .47 if db > -30 else .22
    return ceiling * np.tanh(out * 10 ** (db / 20) / (ceiling * rms))


def build():
    DEST.mkdir(parents=True, exist_ok=True)
    # Use the pinned archives recorded in the existing CC0 provenance ledger.
    ledger = json.loads((DEST.parent / 'skills' / 'sources.json').read_text())
    for name, expected in ledger['archives'].items():
        archive = ROOT / 'tmp' / 'skill_audio_sources' / (name + '.zip')
        assert hashlib.sha256(archive.read_bytes()).hexdigest() == expected
    for bank, cues in [('interface', UI), ('world', WORLD)]:
        samples, index, position = [], {}, 0
        for name, (count, duration, db, layers) in cues.items():
            index[name] = []
            for take in range(count):
                audio = mix(name, layers, take, duration, db)
                assert np.isfinite(audio).all() and .04 < max(abs(audio)) < .48
                index[name].append([position / OUT_RATE, len(audio) / OUT_RATE])
                silence = np.zeros(round(.008 * OUT_RATE))
                samples.extend([audio, silence])
                position += len(audio) + len(silence)
        sf.write(DEST / (bank + '.wav'), np.concatenate(samples), OUT_RATE, subtype='PCM_16')
        (DEST / (bank + '.json')).write_text(json.dumps(index, separators=(',', ':')) + '\n', encoding='utf8')
        print(bank, len(cues), 'cues,', sum(map(len, index.values())), 'takes,', position * 2, 'PCM bytes')


if __name__ == '__main__':
    build()
