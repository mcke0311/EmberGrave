"""Register the standalone painted landmarks without repacking other sets."""
import hashlib
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def register_passages(entries, maps):
    """Register the painted sill of each cutout, independent of the roof line."""
    for sheet, anchors in {
        'crypt': [('crypt', 297, 470), ('cloister', 967, 494),
                  ('descent', 208, 1122), ('ascent', 931, 1154)],
        'roads': [('bough', 290, 426), ('watch', 935, 450),
                  ('reeds', 320, 1129), ('summit', 960, 1114)],
        'crossings': [('causeway', 443, 262), ('chapel', 877, 498),
                      ('gatehouse', 292, 1134), ('ritual', 918, 1127)],
        'citadels': [('outpost', 290, 549), ('keep', 872, 548),
                     ('winch', 274, 1186), ('court', 876, 1183)],
        'highlands': [('village', 310, 551), ('watchtower', 947, 553),
                      ('fir_bank', 290, 1197), ('abbey', 897, 1188)],
        'dunes': [('pyramid', 280, 469), ('dome', 931, 482),
                  ('bazaar', 275, 1147), ('colossi', 906, 1137)],
        'marsh': [('ruined_nave', 216, 512), ('culvert', 861, 512)],
        'trails': [('oaks', 106, 566), ('expedition', 723, 548),
                   ('ravine', 84, 1174), ('cypresses', 706, 1194)],
        'fixtures': [('chain', 317, 408), ('buffer', 946, 413),
                     ('guidepost', 268, 1162), ('plank', 911, 957)],
        'banks': [('glacier', 313, 520), ('quarry', 955, 527),
                  ('thicket', 308, 1155), ('oasis', 939, 1162)],
        'outskirts': [('basalt_road', 76, 552), ('old_town', 707, 548),
                      ('farmland', 549, 752), ('grove', 954, 1139)],
        'viaducts': [('abbey_bridge', 87, 363), ('sun_bridge', 713, 352),
                     ('choir_bridge', 76, 969), ('cinder_bridge', 700, 959)]
    }.items():
        src = f'assets/world/landmarks/passage_{sheet}.webp'
        path = ROOT / src
        with Image.open(path) as atlas:
            w, h = atlas.size
            assert w == h and 'A' in atlas.mode
        revision = hashlib.sha256(path.read_bytes()).hexdigest()[:12]
        for i, (part, x, y) in enumerate(anchors):
            # Fit the gutters between silhouettes, including the high roofs.
            row = {'crossings': 615, 'dunes': 596, 'citadels': 617,
                   'highlands': 619, 'marsh': 618, 'trails': 615,
                   'fixtures': 595, 'viaducts': 595}.get(sheet, 627)
            col = {'highlands': 585, 'trails': 615}.get(sheet, 627) if i >= 2 else 627
            split, mid = round(row*h/1254), round(col*w/1254)
            left, top = (i % 2) * mid, (i // 2) * split
            name = 'passage_' + part
            key = 'world.prop.' + name
            entries[key] = dict(anchor=[round(x*w/1254)-left, round(y*h/1254)-top],
                                rect=[left, top, w-left if left else mid, h-top if top else split], kind='static',
                                bundle='world', src=src, revision=revision)
            maps['props'][name] = key


def register(entries, maps):
    register_passages(entries, maps)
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
    # Pack each entire source sheet at game scale, retaining native alpha.
    for sheet, size in [('crypt', 640), ('roads', 768), ('crossings', 768),
                        ('citadels', 944), ('highlands', 920), ('dunes', 1024), ('marsh', 800),
                        ('trails', 1088), ('fixtures', 416), ('banks', 904),
                        ('viaducts', 1088), ('outskirts', 1200)]:
        source = ROOT / f'assets/sprites_src/gameplay_art_authored/passages/{sheet}.png'
        with Image.open(source) as image:
            assert image.size == (1254, 1254)
            image.resize((size, size), Image.Resampling.LANCZOS).save(
                ROOT / f'assets/world/landmarks/passage_{sheet}.webp', quality=95, method=6)
    target = ROOT / 'js/sprite_manifest.js'
    header, payload = target.read_text(encoding='utf8').split('DATA.SPRITE_MANIFEST = ')
    data = json.loads(payload.strip().removesuffix(';'))
    register(data['entries'], data['maps'])
    target.write_text(header + 'DATA.SPRITE_MANIFEST = ' + json.dumps(data, indent=2, sort_keys=True) + ';\n', encoding='utf8')
    path = ROOT / 'assets/sprites/coverage.json'
    coverage = json.loads(path.read_text(encoding='utf8'))
    coverage.update(assetCount=len(data['entries']), npcs=sorted(data['maps']['npcs']),
                    props=sorted(data['maps']['props']))
    path.write_text(json.dumps(coverage, indent=2)+'\n',encoding='utf8')
