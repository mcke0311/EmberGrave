"""Pack approved transparent Act 5 sequences; originals remain unchanged.

Input must have real alpha. Opaque/checkerboard generations are rejected rather
than accidentally shipped as rectangular sprites. Use --only for staged imports.
"""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image
from import_act4_animations import pack

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'assets/act5_animations/descent.json'
REPORT = ROOT / 'assets/act5_animations/import.json'
MANIFEST = ROOT / 'js/sprite_manifest.js'

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def scenery(report):
    """Pack each painted prop at its game scale. The gutter heights vary by column."""
    catalog = report['scenery'] = {'hashes': {}, 'props': {}}

    def register(name, sprite, anchor, origin):
        output = CONFIG.parent / 'packed' / (name+'.webp')
        sprite.save(output,'WEBP',lossless=True,method=4)
        key = 'world.props.'+name
        catalog['props'][name] = key
        report['entries'][key] = dict(kind='static', src=output.relative_to(ROOT).as_posix(),
                                      anchor=anchor, bundle='arena:vethriss' if name=='cinders_seal' else 'zone:hellgate' if name.startswith('vigil_') else 'world:act5', revision=digest(output)[:12],
                                      source='assets/act5_animations/painted/'+origin+'.png', size=list(sprite.size))

    def sheet(name):
        path = CONFIG.parent / 'painted' / (name+'.png')
        catalog['hashes'][name] = digest(path)
        return Image.open(path)

    def props(name, items, edges, gutters):
        source = sheet(name)
        assert source.mode == 'RGBA' and source.size == (1536, 1024)
        for i, (key, height) in enumerate(items):
            col = i % 3
            top, bottom = (0, gutters[col]) if i < 3 else (gutters[col], 1024)
            cell = source.crop((edges[col], top, edges[col+1], bottom))
            # These paired sheets share a canvas and foot position. Cropping
            # each frame separately would move the plinth during the swap.
            if name not in ('relics', 'spent'):
                cell = cell.crop(cell.getbbox())
            sprite = cell.resize((round(cell.width * height / cell.height), height), Image.Resampling.LANCZOS)
            register(key, sprite, [sprite.width//2, height - (10 if name in ('relics', 'spent') else height//7)], name)

    relics = [
        ('siege_wheel', 92), ('kiln_bellows', 85), ('soul_ledger', 78),
        ('chain_winch', 88), ('veil_mirror', 117), ('veil_dais', 104)
    ]
    for name, suffix in [('relics', ''), ('spent', '_spent')]:
        props(name, [(key+suffix, height) for key, height in relics], [0,512,1024,1536], [512,512,512])
    props('monuments', [
        ('cinders_skull', 210), ('cinders_ribs', 185), ('cinders_stacks', 285),
        ('cinders_idol', 245), ('cinders_spire', 300), ('cinders_pyre', 185)
    ], [0,514,1015,1536], [462,444,474])
    props('vigils', [
        ('vigil_horns', 108), ('vigil_lantern', 108), ('vigil_face', 108),
        ('vigil_horns_lit', 103), ('vigil_lantern_lit', 103), ('vigil_face_lit', 103)
    ], [0,512,1024,1536], [512,512,512])
    register('cinders_magma', sheet('magma').resize((768,768), Image.Resampling.LANCZOS), [384,384], 'magma')
    seal = sheet('last_veil')
    register('cinders_seal', seal, [seal.width//2, seal.height//2], 'last_veil')


def install(entries, maps):
    if not REPORT.exists(): return
    report = json.loads(REPORT.read_text())
    for spec in report['actors'].values():
        for key in ['source', 'output']:
            if digest(ROOT / spec[key]) != spec[key+'Hash']:
                raise ValueError('Act 5 art changed; rerun importer: '+spec[key])
    for name, expected in report['scenery']['hashes'].items():
        assert digest(CONFIG.parent / 'painted' / (name+'.png')) == expected, name
    for key in report['scenery']['props'].values():
        asset = report['entries'][key]
        assert digest(ROOT / asset['src'])[:12] == asset['revision'], key
    maps.setdefault('props',{}).update(report['scenery']['props'])
    entries.update(report['entries'])

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--only',nargs='+')
    mode.add_argument('--check',action='store_true')
    mode.add_argument('--install-only',action='store_true')
    mode.add_argument('--scenery-only',action='store_true')
    args=parser.parse_args()
    if args.check:
        entries={};install(entries,{})
        config=json.loads(CONFIG.read_text(encoding='utf-8-sig'));expected={"actor.act5."+e['id'] for e in config['enemies']}
        assert {k for k in entries if k.startswith('actor.act5.')}==expected,'Incomplete Act 5 atlas roster'
        for spec in config['enemies']:
            assert digest(ROOT/spec['source'])==spec['sourceHash'],'Original generation changed: '+spec['id']
        manifest=json.loads(MANIFEST.read_text().split('DATA.SPRITE_MANIFEST = ',1)[1].strip().removesuffix(';'))
        for key,entry in entries.items():
            assert entry==manifest['entries'][key],key
            image=Image.open(ROOT/entry['src']);assert image.mode==('RGB' if key in ('world.props.cinders_magma','world.props.cinders_seal') else 'RGBA')
            if entry['kind']=='static':
                assert manifest['maps']['props'][key.split('.')[-1]]==key
                if entry['source'].endswith('/relics.png'):
                    after=entries[key+'_spent']
                    assert entry['anchor']==after['anchor'] and entry['size']==after['size'],key+' shifted after use'
                    assert entry['revision']!=after['revision'],key+' unchanged after use'
                continue
            assert len(entry['anchors'])==entry['rows']*6 and len(entry['hitShapes'])==entry['rows']*6,key
            distinct=[]
            for n in range(entry['rows']*6):
                w,h=entry['cell'];cell=image.crop((n%6*w,n//6*h,n%6*w+w,n//6*h+h));bounds=cell.getbbox()
                assert bounds and bounds[0]>0 and bounds[1]>0 and bounds[2]<w and bounds[3]<h,key
                assert entry['hitShapes'][n]['bounds']==list(bounds),key+' mask'
                distinct.append(hashlib.sha256(cell.tobytes()).hexdigest())
                if n%6==5:assert len(set(distinct[-6:]))==6,key+' repeated authored frames'
        print('PASS:',len(expected),'atlases,',len(entries)-len(expected)-2,'props and two terrain paintings; source hashes, alpha, padding, anchors and targeting masks');return
    config=json.loads(CONFIG.read_text(encoding='utf-8-sig'));report=json.loads(REPORT.read_text()) if REPORT.exists() else {'version':1,'actors':{},'entries':{}}
    for spec in config['enemies']:
        if args.install_only or args.scenery_only:continue
        if args.only and spec['id'] not in args.only:continue
        print('Packing',spec['id'],flush=True)
        entry,actor=pack(spec,act=5)
        entry['sequences']=spec['sequences']
        report['entries']['actor.act5.'+spec['id']]=entry;report['actors'][spec['id']]=actor
    if not args.install_only:
        report.pop('relics', None)
        scenery(report)
    REPORT.write_text(json.dumps(report,indent=2)+'\n')
    manifest=json.loads(MANIFEST.read_text().split('DATA.SPRITE_MANIFEST = ',1)[1].strip().removesuffix(';'));install(manifest['entries'],manifest['maps'])
    MANIFEST.write_text('/* Generated by tools/build_sprite_assets.py. Do not hand-edit. */\n"use strict";\n\nDATA.SPRITE_MANIFEST = '+json.dumps(manifest,indent=2,sort_keys=True)+';\n')
    coverage_path=ROOT/'assets/sprites/coverage.json';coverage=json.loads(coverage_path.read_text());coverage['assetCount']=len(manifest['entries']);coverage_path.write_text(json.dumps(coverage,indent=2)+'\n')
    print('Packed',sum(a['frames'] for a in report['actors'].values()),'authored frames')

if __name__=='__main__':main()
