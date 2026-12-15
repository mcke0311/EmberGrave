"""Register the standalone painted landmarks without repacking other sets."""
import hashlib
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def register(entries, maps):
    for part, base in (('bell', .88), ('orrery', .87), ('mirror', .89)):
        src = f'assets/world/landmarks/{part}.png'
        file = ROOT / src
        with Image.open(file) as im:
            w, h = im.size
            assert 'A' in im.mode
        name = 'saga_' + part
        key = 'world.prop.' + name
        entries[key] = dict(anchor=[w // 2, round(h * base)], cell=[w, h], kind='static', bundle='landmark:'+part,
                            src=src, revision=hashlib.sha256(file.read_bytes()).hexdigest()[:12])
        maps['props'][name] = key

    src = 'assets/world/landmarks/halla.png'
    file = ROOT / src
    with Image.open(file) as im:
        w, h = im.size
        assert 'A' in im.mode
    key = 'actor.npc.halla'
    entries[key] = dict(anchor=[w // 2, round(h * .98)], cell=[w, h], kind='static',
                        bundle='landmark:homecoming', src=src, actorScale=112 / h,
                        revision=hashlib.sha256(file.read_bytes()).hexdigest()[:12])
    maps['npcs']['halla'] = key

    # Individual frames use the sheet's native coordinates. Place the actor
    # pivot at the boots and use the same scale for rendering and picking.
    # name, left, top, right, bottom, height in the game world
    for sheet, cast in {
        'rescues': [
            ('anwen', 83, 126, 365, 813, 62),
            ('surv_woman', 426, 128, 660, 811, 62),
            ('surv_watch', 740, 117, 1003, 813, 64),
            ('surv_elder', 1051, 144, 1328, 807, 59),
            ('surv_miner', 1411, 118, 1717, 814, 63)],
        'passengers': [
            ('passenger_nell', 100, 158, 327, 752, 61),
            ('passenger_dain', 419, 144, 667, 754, 66),
            ('passenger_ada', 752, 165, 1020, 754, 59),
            ('passenger_pell', 1093, 148, 1344, 756, 64),
            ('passenger_rue', 1440, 165, 1680, 756, 62)],
        'travelers': [
            ('opening_mara', 57, 73, 532, 1211, 60),
            ('opening_iven', 698, 70, 1172, 1215, 63)]
    }.items():
        extension = 'webp' if sheet == 'rescues' else 'png'
        src = f'assets/world/landmarks/{sheet}.{extension}'
        bundle = {'passengers': 'zone:marshcamp', 'travelers': 'zone:frosthaven', 'rescues': 'zone:mines'}[sheet]
        file = ROOT / src
        with Image.open(file) as im:
            assert 'A' in im.mode
            width, height = im.size
        revision = hashlib.sha256(file.read_bytes()).hexdigest()[:12]
        pad = 10
        for name, left, top, right, bottom, size in cast:
            assert left >= pad and top >= pad and right+pad <= width and bottom+pad <= height
            w, h = right-left+2*pad, bottom-top+2*pad
            key = 'actor.npc.' + name
            entries[key] = dict(anchor=[w//2, round((bottom-top)*.963)+pad], cell=[w, h],
                                rect=[left-pad, top-pad, w, h], kind='static',
                                bundle='zone:hollow_reeds' if name == 'anwen' else bundle,
                                src=src, actorScale=2*size/(bottom-top), revision=revision)
            maps['npcs'][name] = key

    src = 'assets/world/landmarks/roads.png'
    file = ROOT / src
    with Image.open(file) as im:
        w, h = im.size
        assert 'A' in im.mode and w == h
    revision = hashlib.sha256(file.read_bytes()).hexdigest()[:12]
    # The lower row has taller artwork. Trim only at the clear gutter.
    half, split = w // 2, round(h * .45)
    for i, (part, base) in enumerate((('ferry', .35), ('wagon', .352),
                                       ('organ', .924), ('chart', .927))):
        left, top = (i % 2) * half, split if i >= 2 else 0
        name = 'saga_' + part
        key = 'world.prop.' + name
        entries[key] = dict(anchor=[half // 2, round(h * base) - top],
                            rect=[left, top, half, h - top if top else split],
                            kind='static', bundle='landmark:roads', src=src, revision=revision)
        maps['props'][name] = key


if __name__ == '__main__':
    target = ROOT / 'js/sprite_manifest.js'
    header, payload = target.read_text(encoding='utf8').split('DATA.SPRITE_MANIFEST = ')
    data = json.loads(payload.strip().removesuffix(';'))
    register(data['entries'], data['maps'])
    target.write_text(header + 'DATA.SPRITE_MANIFEST = ' + json.dumps(data, indent=2, sort_keys=True) + ';\n', encoding='utf8')
    path = ROOT / 'assets/sprites/coverage.json'
    coverage = json.loads(path.read_text(encoding='utf8'))
    coverage.update(assetCount=len(data['entries']), npcs=sorted(data['maps']['npcs']))
    path.write_text(json.dumps(coverage, indent=2)+'\n',encoding='utf8')
