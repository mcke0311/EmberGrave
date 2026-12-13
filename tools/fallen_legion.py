'''Render the six articulated Act IV sprite rigs and their picking masks.

All coordinates are in half-resolution actor space. The y=0 plane is the
actor root. Animate joints before projection, keeping planted feet anchored.
'''
from math import sin, cos, pi
from PIL import Image, ImageDraw, ImageFilter, ImageColor
from import_act4_animations import ROOT, MANIFEST, REPORT, digest
from build_sprite_assets import actor_hit_shape
import json

RIGS = {
    'hollow_knight': ('#86edff','#486696','basic cleave return_sweep death'),
    'phantom_lancer': ('#72ffdb','#1f816f','basic rush death'),
    'choir_priest': ('#ffcf75','#ad3648','bolt heal chorus death'),
    'soul_eater': ('#87fcad','#287164','basic rush death'),
    'memory_wraith': ('#c9a0ff','#674d9b','basic blink strike death'),
    'fallen_standard': ('#ff9451','#a32e27','basic rally death')
}
W,H=400,320
S=4
def rgb(c): return ImageColor.getrgb(c) if isinstance(c,str) else c
def mix(c,d,t): return tuple(round(a+(b-a)*t) for a,b in zip(rgb(c),rgb(d)))
ink='#101321'
gold='#d4ab62'
silver='#b3c7d7'

def render(name,seq,i):
    knight,lancer,priest,reaver,ghost,bearer=[name==n for n in RIGS]
    aura,cloth,_=RIGS[name]
    canvas=Image.new('RGBA',(W*2,H*2))
    lights=Image.new('RGBA',canvas.size)
    draw=ImageDraw.Draw(canvas)
    lamp=ImageDraw.Draw(lights)
    t=i*pi/3
    walk=seq=='walk'
    death=i/5 if seq=='death' else 0
    action=seq not in ('walk','idle','death')
    cast=seq in ('bolt','heal','rally','chorus','blink')
    reach=[0,-.24,-.58,1,.58,.14][i] if action else 0
    lift=[0,.35,.8,1,.72,.15][i] if action else 0
    if seq=='return_sweep':reach=-reach
    stride=sin(t+.24) if walk else 0
    bob=sin(t+.17)*1.6 if not walk else -abs(stride)*2
    dy=death*48+bob+(5 if reaver else -7 if bearer else 0)
    ox=reach*7+stride*1.5-death*14
    def pt(x,y):
        if death and y>-28:y=-28+(y+28)/(1+1.6*death)
        return (round((100+x)*S),round((141+y)*S))
    def line(points,c,width=1,lit=False):
        xy=[pt(*p) for p in points]
        draw.line(xy,c,max(1,round(width*S)),joint='curve')
        if lit:lamp.line(xy,c,max(1,round(width*S)),joint='curve')
    def poly(points,c,edge=None):
        draw.polygon([pt(*p) for p in points],c)
        if edge:line(points+[points[0]],edge,.85)
    def disk(x,y,r,c,lit=False):
        box=[pt(x-r,y-r),pt(x+r,y+r)]
        draw.ellipse(box,c)
        if lit:lamp.ellipse(box,c)
    def facet(points,base,focus=.44,rim=silver):
        x=sum(a for a,b in points)/len(points);y=sum(b for a,b in points)/len(points)
        for j,p in enumerate(points):
            q=points[(j+1)%len(points)]
            strength=max(.02,min(.94,focus+(y-(p[1]+q[1])/2)*.05+(x-(p[0]+q[0])/2)*.02))
            poly([p,q,(x,y)],mix(ink,base,strength))
        line(points+[points[0]],ink,.95)
        line(points[:3],rim,.63)
    def plate(x,y,w,h,metal=silver):
        facet([(x-w,y),(x-w*.48,y-h*.47),(x+w*.45,y-h*.55),(x+w,y-h*.1),
               (x+w*.76,y+h*.27),(x+w*.12,y+h*.54),(x-w*.86,y+h*.36)],metal)
    def joint(x,y,r):
        disk(x,y,r,ink);disk(x,y,r*.78,gold);disk(x+.35,y+.4,r*.62,'#334255')
    def jewel(x,y,r=2):
        poly([(x-r,y),(x,y-1.6*r),(x+r,y),(x,y+1.6*r)],aura)
        line([(x,y-r),(x,y+r)],'#ecffff',.9,True)
    def mask(x,y,k=1):
        def local(points):return [(x+a*k,y+b*k) for a,b in points]
        facet(local([(-8,0),(-7,-8),(1,-11),(8,-7),(9,0),(6,8),(2,11),(-5,7)]),gold if priest else silver,.54)
        poly(local([(-6,-1),(1,1),(9,-2),(7,3),(3,8),(-4,4)]),ink)
        for a,b in [(-4,1),(4,8)]:line(local([(a,.8),(b,.2)]),aura,1.4*k,True)
        line(local([(2,-9),(3,0),(3,8)]),gold,.9*k)
        for j in [-2,0,5]:line(local([(j,4),(j+1,7)]),silver,.6*k)
    # The tattered mantle has individually animated strips and fixed shoulders.
    x,y=ox,-61+dy
    if ghost:
        for n in [2,1]:
            for j in range(7):
                u=x-10*n-j*1.4;v=y-15+j*6
                line([(u,v),(u-7-n*2,v+1),(u-17-j,v+10+sin(t+j)*3)],(*rgb(aura),110-n*32),1.6)
    if priest:
        for r in [21,24]:
            line([(x+cos(j*pi/32)*r,y-10+sin(j*pi/32)*r) for j in range(65)],gold,1)
        for j in range(11):
            a=j*.49-4
            line([(x+23*cos(a),y-10+23*sin(a)),(x+29*cos(a),y-10+29*sin(a))],aura,.7,True)
    for j in range(7):
        length=(48 if priest or ghost else 38)+sin(j*2.73)*8
        u=x+j*3-12;v=y+3
        sway=sin(t-j*.62)*4-10-abs(stride)*6-(18 if lancer or reaver else 0)
        tail=min(0,v+length*(1-death))
        poly([(u,v),(u+5,v),(u+sway*.4+6,v+15*(1-death)),(u+sway+4,tail-6),
              (u+sway-2,tail),(u+sway*.4,v+13*(1-death))],mix(ink,cloth,.45+.45*(j%3)/2))
        line([(u,v),(u+sway*.4,v+13*(1-death)),(u+sway-2,tail)],aura if j in (0,6) else cloth,.7)
    # Knee and ankle targets are independent of the leaning torso.
    for side in [-1,1]:
        xx=side*(8+death*12)+side*stride*8
        yy=-3-max(0,cos(t)*side*6 if walk else 0)
        if priest or ghost or reaver:
            for j in range(4):
                u=xx+j*2-5
                line([(x+side*6,y+22),(u-4,yy-13),(u+sin(t+j)*6,yy-5),(u-6,yy+j*.5)],(*rgb(aura),150),.85,True)
            if priest or ghost:continue
        knee=(xx+3,-18+death*12+stride*side*4)
        line([(x+side*6,y+22),knee,(xx,yy)],ink,7)
        facet([(xx-4,yy-4),(knee[0]-4,knee[1]),(knee[0]+4,knee[1]),(xx+3,yy-3)],silver)
        plate(*knee,5,7)
        facet([(xx-4,yy),(xx-2,yy-6),(xx+4,yy-5),(xx+9,yy),(xx+7,yy+2),(xx-4,yy+2)],silver)
    if lancer or knight or bearer:
        # Split plume.
        for j in range(4):
            line([(x,y-18),(x-8,y-30+j),(x-21,y-31+j*1.5),(x-32,y-24+j*2+sin(t)*4),(x-39,y-10+j+sin(t)*5)],mix(cloth,aura,j/4),2)
    if lancer:
        # Horsehair crest and pointed chamfron.
        for j in range(6):
            line([(x+6,y-21),(x-1,y-36),(x-19-j,y-44+j*2),(x-32,y-43+j*3),(x-47,y-37+j*4+sin(t+j)*3)],mix(cloth,aura,j/6),2)
    if bearer:
        bx=x-20+lift*3;by=y-45+death*39
        line([(bx,by),(bx+6,-4)],ink,4);line([(bx,by),(bx+6,-4)],gold,1.6)
        for j in range(5):
            v=by+6+j*6;u=bx-41+sin(t+j)*5
            poly([(bx,v),(bx-18,v-5),(u,v+sin(t)*3),(u+9,v+5),(bx-18,v+1),(bx,v+6)],mix(cloth,ink,.11*j),gold if j==0 else None)
        line([(bx-22,by+5),(bx-19,by+23),(bx-13,by+8),(bx-27,by+18)],gold,1.8)
        jewel(bx,by,4)
    # Cuirass, overlapping lames, gorget and suspended helm.
    for j in range(4):
        plate(x,y+31-j*4,13-j,9,silver if not priest else gold)
    facet([(x-14,y+2),(x-8,y-4),(x+10,y-5),(x+15,y+2),(x+10,y+16),(x+2,y+22),(x-10,y+14)],silver if not priest else gold,.5)
    for j in range(3):
        line([(x-10,y+5+j*4),(x+3,y+11+j*4),(x+12,y+4+j*4)],aura if j==1 else gold,.8, j==1)
    jewel(x+3,y+9,2.6)
    for side in [1,-1]:
        ax=x+side*15;ay=y+2+side*stride*2
        for j in [2,1,0]:plate(ax+side*j,ay+j*4,9-j,11-j,silver if not priest else gold)
        if reaver or ghost:facet([(ax-4,ay),(ax+side*13,ay-14),(ax+4,ay+6)],silver)
        hx=ax+side*(5+cast*lift*9)+max(0,reach)*17
        hy=ay+19-lift*(32 if cast else 10)+side*stride*5
        elbow=(ax+side*5-3,ay+14-8*lift)
        line([(ax,ay+6),elbow,(hx,hy)],ink,6)
        line([elbow,(hx,hy)],aura,2,True)
        joint(*elbow,3.8);plate(hx,hy,4.4,8)
        if priest:
            mask(hx+side*6,hy-12+sin(t+side)*3,.68);continue
        if bearer and side<0:continue
        if knight and side<0:
            sx,sy=hx-2+lift*3,hy-2
            for k,c in [(1,gold),(.88,silver),(.72,cloth)]:
                facet([(sx+a*k,sy+b*k) for a,b in [(-14,-13),(-6,-21),(11,-18),(15,-7),(12,15),(1,27),(-12,15)]],c,.64,gold)
            line([(sx-10,sy-5),(sx+11,sy-5)],gold,2)
            line([(sx,sy-15),(sx,sy+18)],gold,2);jewel(sx,sy-5,3)
        elif side>0 or reaver:
            angle=(-.77+lift*.89 if lancer else -1.23+reach*1.52+side*.15)
            if reaver:angle=(.6 if side>0 else 2.48)-reach*1.6
            if death:angle=.12
            def blade(u,v):return (hx+u*cos(angle)-v*sin(angle),hy+u*sin(angle)+v*cos(angle))
            if lancer:
                line([blade(-54,0),blade(24,0)],ink,3);line([blade(-54,0),blade(24,0)],gold,1)
            else:line([blade(4,-7),blade(4,7)],gold,2)
            start=21 if lancer else 5
            facet([blade(start,-3),blade(29,-4),blade(41,0),blade(25,3),blade(start,2)],silver,.76)
            line([blade(start,0),blade(38,0)],aura,1,True)
    hx=x+3+reach*2;hy=y-16+sin(t)*2-death*2
    if priest or ghost:
        for side in [-1,1]:
            facet([(hx+side*8,hy),(hx+side*11,hy-19),(hx+side*3,hy-5)],gold if priest else silver)
    if reaver:hy+=5
    mask(hx,hy,.91 if reaver else 1)
    if lancer:
        facet([(hx+2,hy),(hx+9,hy-2),(hx+16,hy+8),(hx+11,hy+10),(hx+5,hy+6)],silver,.6,gold)
    if ghost:
        for j in range(4):
            line([(x+5,y+20),(x-6,y+32),(x-19-j*3,y+47),(x-32-j*4,y+47+sin(t+j)*5)],mix(cloth,aura,j*.25),2,True)
    if ghost or reaver:
        for j in range(6):
            u=x-21+sin(j*2.1+t)*6;v=y+6*j
            facet([(u,v),(u+3,v-6),(u+6,v+3)],silver,.5,aura)
    for j in range(9):
        u=x+sin(j*2.7+t*.3)*(16+lift*13);v=min(0,y+37-((i*3+j*13)%64))
        disk(u,v,.45+(j%3)*.22,aura,True)
    haze=lights.filter(ImageFilter.GaussianBlur(7))
    canvas.alpha_composite(haze)
    if death:canvas.putalpha(canvas.getchannel('A').point(lambda a:round(a*(1-.72*death))))
    return canvas.resize((W,H),Image.Resampling.LANCZOS)

def build():
    report={'version':2,'actors':{},'entries':{}}
    cfg={'enemies':[]}
    source='tools/fallen_legion.py'
    contact=Image.new('RGB',(W*6,H*4),'#1b1c29')
    for col,(name,(_,_,seq)) in enumerate(RIGS.items()):
        rows=seq.split()+['idle','walk']
        frames=[render(name,row,i) for row in rows for i in range(6)]
        atlas=Image.new('RGBA',(W*6,H*len(rows)))
        for j,f in enumerate(frames):atlas.paste(f,(j%6*W,j//6*H))
        for j,k in enumerate([-6,-11,9,rows.index('death')*6+4]):
            contact.paste(frames[k],(col*W,j*H),frames[k])
        output='assets/act4_animations/packed/'+name+'.webp'
        atlas.save(ROOT/output,lossless=True,method=4)
        spec=dict(id=name,sequences=rows,source=source,sourceHash=digest(ROOT/source))
        cfg['enemies'].append(spec)
        report['actors'][name]=dict(**spec,output=output,outputHash=digest(ROOT/output),frames=len(frames))
        report['entries']['actor.act4.'+name]=dict(kind='atlas',src=output,revision=digest(ROOT/output)[:12],
            cell=[W,H],cols=6,rows=len(rows),anchor=[W//2,H-38],anchors=[[W//2,H-38]]*len(frames),
            bundle='actors:act4',act4Art=True,isolateFrameSampling=True,hitShapes=[actor_hit_shape(f) for f in frames])
    contact.save(ROOT/'tmp/fallen-poses.jpg',quality=94)
    REPORT.write_text(json.dumps(report,indent=2)+'\n')
    (REPORT.parent/'generated.json').write_text(json.dumps(cfg,indent=2)+'\n')
    manifest=json.loads(MANIFEST.read_text().split('DATA.SPRITE_MANIFEST = ',1)[1].strip().removesuffix(';'))
    manifest['entries'].update(report['entries'])
    MANIFEST.write_text('/* Generated by tools/build_sprite_assets.py. Do not hand-edit. */\n"use strict";\n\nDATA.SPRITE_MANIFEST = '+json.dumps(manifest,indent=2,sort_keys=True)+';\n')
    coverage=ROOT/'assets/sprites/coverage.json'
    coverage.write_text(json.dumps({**json.loads(coverage.read_text()),'assetCount':len(manifest['entries'])},indent=2)+'\n')

if __name__=='__main__':build()
