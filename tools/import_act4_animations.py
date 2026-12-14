"""Pack approved transparent Act 4 sequences; originals remain unchanged.

Input must have real alpha. Opaque/checkerboard generations are rejected rather
than accidentally shipped as rectangular sprites. Use --only for staged imports.
"""
import argparse
import hashlib
import json
from pathlib import Path
from statistics import median
from PIL import Image, ImageFilter, ImageChops

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'assets/act4_animations/generated.json'
REPORT = ROOT / 'assets/act4_animations/import.json'
MANIFEST = ROOT / 'js/sprite_manifest.js'

def digest(path):
    data=path.read_bytes()
    if path.suffix=='.py':
        data=data.replace(b'\r\n', b'\n')
    return hashlib.sha256(data).hexdigest()

def cutouts(image, rows):
    """Find complete silhouettes, including lances that cross cell boundaries."""
    w, h = image.size
    alpha = image.getchannel('A')
    mask = bytearray(alpha.point(lambda a: 255 if a >= 110 else 0).tobytes())
    frames = [None] * (6 * rows)
    for seed in range(w * h):
        if not mask[seed]:
            continue
        queue = [seed]
        mask[seed] = 0
        xs, ys = [], []
        for k in queue:
            x, y = k % w, k // w
            xs.append(x)
            ys.append(y)
            for n in (k-1 if x else -1, k+1 if x+1 < w else -1, k-w, k+w):
                if 0 <= n < len(mask) and mask[n]:
                    mask[n] = 0
                    queue.append(n)
        if len(queue) < 500:
            continue
        row = sum(ys) * rows // (len(ys) * h)
        col = sum(xs) * 6 // (len(xs) * w)
        index = row * 6 + col
        if frames[index] is not None:
            raise ValueError(f'Multiple bodies in row {row}, column {col}')
        # Preserve the fringe of antialiased edges and glows, without pulling
        # in the neighboring silhouettes or the speckle in empty gutters.
        box = min(xs)-4, min(ys)-4, max(xs)+5, max(ys)+5
        frame = image.crop(box)
        owned = Image.new('L', frame.size)
        pixels = owned.load()
        for x, y in zip(xs, ys):
            pixels[x-box[0], y-box[1]] = 255
        fringe = owned.filter(ImageFilter.MaxFilter(9))
        frame.putalpha(ImageChops.multiply(frame.getchannel('A'), fringe))
        frames[index] = frame
    if None in frames:
        raise ValueError(f'Missing pose in source cell {frames.index(None)}')
    return frames

def install(entries, maps):
    if not REPORT.exists(): return
    report = json.loads(REPORT.read_text())
    for spec in report['actors'].values():
        for key in ['source', 'output']:
            if digest(ROOT / spec[key]) != spec[key+'Hash']:
                raise ValueError('Act 4 art changed; rerun importer: '+spec[key])
    entries.update(report['entries'])

def pack(spec, act=4):
    from build_sprite_assets import actor_hit_shape
    source = ROOT / spec['source']
    image = Image.open(source)
    if image.mode != 'RGBA' or image.getchannel('A').getextrema()[0] != 0:
        raise ValueError(spec['id']+': source requires real transparent alpha')
    if digest(source) != spec['sourceHash']:
        raise ValueError('Unexpected source change: '+str(source))

    sequences = spec['sequences']
    # The painted sheets start with idle and walk, then attacks and death.
    # Keep the game row order stable for combat, corpses and summoned knights.
    rows = len(sequences)
    assert sequences[-3:] == ['death', 'idle', 'walk']
    frames = cutouts(image, rows)
    axis = 0 if 'width' in spec else 1
    reference = median(f.size[axis] - 8 for f in frames[:6])
    scale = (spec.get('width') or spec['height']) / reference
    bodies = []
    for row, name in enumerate(sequences):
        order = spec.get('order', {}).get(name, range(6))
        assert sorted(order) == list(range(6))
        for n in order:
            frame = frames[((row + 2) % rows) * 6 + n]
            # Anchor around the mass of the torso. Banners, outstretched hands
            # and trailing cloth should not drag the actor across its tile.
            alpha = frame.getchannel('A')
            strip = alpha.crop((0, frame.height//3, frame.width, frame.height*5//6))
            solid = strip.point(lambda a: 1 if a >= 110 else 0).tobytes()
            weights = [sum(solid[x::frame.width]) for x in range(frame.width)]
            root = sum(x*v for x,v in enumerate(weights)) / sum(weights)
            size = round(frame.width*scale), round(frame.height*scale)
            bodies.append((frame.resize(size, Image.Resampling.LANCZOS), round(root*scale)))

    radius = max(max(root, body.width-root) for body,root in bodies)
    cell_w = 16 * ((2*radius + 16 + 15)//16)
    cell_h = 16 * ((max(body.height for body,_ in bodies) + 16 + 15)//16)
    anchor = [cell_w//2, cell_h-8]
    atlas = Image.new('RGBA', (cell_w*6, cell_h*rows))
    shapes = []
    for i, (body,root) in enumerate(bodies):
        cell = Image.new('RGBA', (cell_w, cell_h))
        cell.paste(body, (anchor[0]-root, anchor[1]-body.height))
        shapes.append(actor_hit_shape(cell))
        atlas.paste(cell, ((i%6)*cell_w, (i//6)*cell_h))

    output = ROOT / f'assets/act{act}_animations/packed' / (spec['id']+'.webp')
    output.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(output, 'WEBP', lossless=True, method=4)
    report = dict(**spec, output=output.relative_to(ROOT).as_posix(), outputHash=digest(output),
                  frames=len(bodies), scale=scale)
    entry = dict(kind='atlas', src=report['output'], revision=report['outputHash'][:12],
                 cell=[cell_w,cell_h], cols=6, rows=rows, anchor=anchor, anchors=[anchor]*len(bodies),
                 bundle=f'actors:act{act}', isolateFrameSampling=True, hitShapes=shapes)
    entry[f'act{act}Art'] = True
    return entry, report

def main():
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--only',nargs='+');parser.add_argument('--check',action='store_true');parser.add_argument('--install-only',action='store_true');args=parser.parse_args()
    if args.check:
        entries={};install(entries,{})
        config=json.loads(CONFIG.read_text());expected={"actor.act4."+e['id'] for e in config['enemies']}
        assert set(entries)==expected,'Incomplete Act 4 atlas roster'
        report=json.loads(REPORT.read_text())
        assert report['version']==config['version'], 'Repack all actors after a version change'
        for spec in config['enemies']:
            assert digest(ROOT/spec['source'])==spec['sourceHash'],'Original generation changed: '+spec['id']
            actor = report['actors'][spec['id']]
            packed = {k:v for k,v in actor.items() if k not in ('output','outputHash','frames','scale')}
            assert spec==packed, 'Stale atlas: '+spec['id']
            entry=entries['actor.act4.'+spec['id']]
            assert entry['revision']==actor['outputHash'][:12] and entry['src']==actor['output']
            assert entry['rows']==len(spec['sequences']) and entry['cols']==6
        manifest=json.loads(MANIFEST.read_text().split('DATA.SPRITE_MANIFEST = ',1)[1].strip().removesuffix(';'))
        for key,entry in entries.items():
            assert entry==manifest['entries'][key],key
            image=Image.open(ROOT/entry['src']);assert image.mode=='RGBA'
            assert len(entry['anchors'])==entry['rows']*6 and len(entry['hitShapes'])==entry['rows']*6,key
            distinct=[]
            for n in range(entry['rows']*6):
                w,h=entry['cell'];cell=image.crop((n%6*w,n//6*h,n%6*w+w,n//6*h+h));bounds=cell.getbbox()
                assert bounds and bounds[0]>0 and bounds[1]>0 and bounds[2]<w and bounds[3]<h,key
                assert entry['hitShapes'][n]['bounds']==list(bounds),key+' mask'
                distinct.append(hashlib.sha256(cell.tobytes()).hexdigest())
                if n%6==5:assert len(set(distinct[-6:]))==6,key+' repeated authored frames'
        print('PASS:',len(entries),'atlases; source hashes, alpha, padding, anchors and targeting masks');return
    config=json.loads(CONFIG.read_text())
    report={'version':config['version'],'actors':{},'entries':{}}
    if args.only or args.install_only:
        report=json.loads(REPORT.read_text())
        assert report['version']==config['version'], 'Repack all actors after a version change'
    for spec in config['enemies']:
        if args.install_only:continue
        if args.only and spec['id'] not in args.only:continue
        print('Packing',spec['id'],flush=True)
        entry,actor=pack(spec);report['entries']['actor.act4.'+spec['id']]=entry;report['actors'][spec['id']]=actor
    REPORT.write_text(json.dumps(report,indent=2)+'\n')
    manifest=json.loads(MANIFEST.read_text().split('DATA.SPRITE_MANIFEST = ',1)[1].strip().removesuffix(';'));install(manifest['entries'],manifest['maps'])
    MANIFEST.write_text('/* Generated by tools/build_sprite_assets.py. Do not hand-edit. */\n"use strict";\n\nDATA.SPRITE_MANIFEST = '+json.dumps(manifest,indent=2,sort_keys=True)+';\n')
    coverage_path=ROOT/'assets/sprites/coverage.json';coverage=json.loads(coverage_path.read_text());coverage['assetCount']=len(manifest['entries']);coverage_path.write_text(json.dumps(coverage,indent=2)+'\n')
    print('Packed',sum(a['frames'] for a in report['actors'].values()),'authored frames')

if __name__=='__main__':main()
