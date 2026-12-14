/* Film staging and art. All coordinates, poses and effects are absolute-time samples. */
'use strict';
const CinematicPresentation=(()=>{
  const TAU=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);},lerp=(a,b,t)=>a+(b-a)*t;
  const noise=(i)=>{const v=Math.sin(i*73.19+17.1)*43758.54;return v-Math.floor(v);};
  const effect=(s,kind)=>s.d.effects.find(e=>e.kind===kind);
  const progress=(s,kind,offset=0)=>{const e=effect(s,kind);return e?smooth((s.time-e.from-offset)/(e.to-e.from)):0;};
  const activeEffect=(s,kind)=>{const e=effect(s,kind);return !!e&&s.time>=e.from&&s.time<e.to;};
  const contact=(s,id,fallback)=>s.d.contacts.find(c=>c.id===id)?.at??fallback;
  const images=new Map(),frames=new Map();
  const assets={props:{url:'assets/cinematics/props.webp',cols:4,rows:4,rects:[
    [0,0,.25,.245],[.25,0,.25,.245],[.5,0,.25,.245],[.75,0,.25,.245],
    [0,.246,.25,.206],[.25,.244,.25,.224],[.5,.244,.25,.236],[.75,.24,.25,.228],
    [0,.452,.25,.26],[.25,.47,.25,.22],[.5,.47,.25,.229],[.75,.50,.25,.205],
    [0,.712,.25,.288],[.25,.69,.25,.31],[.5,.70,.25,.3],[.75,.715,.25,.285]]},
    warden:{url:'assets/cinematics/warden.webp',cols:4,rows:2},people:{url:'assets/cinematics/people.webp',cols:4,rows:4},walkers:{url:'assets/cinematics/walkers.webp',cols:4,rows:3},warriors:{url:'assets/cinematics/warriors.webp',cols:4,rows:3}};
  async function loadArt(){
    await Promise.all(Object.entries(assets).map(async([name,def])=>{
      if(images.has(name))return images.get(name);
      const pending=new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{register(name,img,def);resolve(img);};img.onerror=()=>reject(Error('Missing cinematic artwork: '+def.url));img.src=def.url;});
      images.set(name,pending);try{await pending;}catch(e){images.delete(name);throw e;}
    }));
  }
  function register(name,img,def){
    const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
    const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0);
    const pixels=cx.getImageData(0,0,img.width,img.height).data,cw=img.width/def.cols,ch=img.height/def.rows;
    // Figure silhouettes may extend beyond a grid cell. Register connected figures
    // once at preload, retaining their feet and excluding neighboring cloaks/weapons.
    const parts=name==='props'?null:figureParts(pixels,img.width,img.height);
    for(let i=0;i<def.cols*def.rows;i++){
      const rect=def.rects?.[i],ox=Math.round(rect?rect[0]*img.width:i%def.cols*cw),oy=Math.round(rect?rect[1]*img.height:Math.floor(i/def.cols)*ch),ex=Math.round(rect?(rect[0]+rect[2])*img.width:ox+cw),ey=Math.round(rect?(rect[1]+rect[3])*img.height:oy+ch);
      if(parts){
        const counts=new Map();for(let y=oy;y<ey;y++)for(let x=ox;x<ex;x++){const id=parts.labels[x+y*img.width];if(id)counts.set(id,(counts.get(id)||0)+1);}
        const id=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0],box=parts.boxes[id];if(!box)throw Error('Empty cinematic figure '+name+':'+i);
        const cut=document.createElement('canvas');cut.width=box.x1-box.x0+1;cut.height=box.y1-box.y0+1;
        const cc=cut.getContext('2d'),data=cc.createImageData(cut.width,cut.height);
        for(let y=0;y<cut.height;y++)for(let x=0;x<cut.width;x++){const src=(x+box.x0+(y+box.y0)*img.width),dst=(x+y*cut.width)*4;if(parts.labels[src]===id||pixels[src*4+3]<24)for(let n=0;n<4;n++)data.data[dst+n]=pixels[src*4+n];}
        cc.putImageData(data,0,0);frames.set(name+':'+i,{image:cut,x:0,y:0,w:cut.width,h:cut.height});continue;
      }
      let x0=ex,y0=ey,x1=ox,y1=oy;
      for(let y=oy;y<ey;y++)for(let x=ox;x<ex;x++)if(pixels[(x+y*img.width)*4+3]>24){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
      if(x1<=x0||y1<=y0)throw Error('Empty cinematic atlas cell '+name+':'+i);
      frames.set(name+':'+i,{image:img,x:x0,y:y0,w:x1-x0+1,h:y1-y0+1});
    }
  }
  function figureParts(pixels,w,h){
    const labels=new Int32Array(w*h),stack=new Int32Array(w*h),boxes=[null];
    for(let at=0;at<labels.length;at++){
      if(labels[at]||pixels[at*4+3]<=24)continue;const id=boxes.length,box={x0:w,y0:h,x1:0,y1:0};boxes.push(box);let size=1;stack[0]=at;labels[at]=id;
      while(size){const p=stack[--size],x=p%w,y=Math.floor(p/w);box.x0=Math.min(box.x0,x);box.y0=Math.min(box.y0,y);box.x1=Math.max(box.x1,x);box.y1=Math.max(box.y1,y);
        for(const n of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(n>=0&&!labels[n]&&pixels[n*4+3]>24){labels[n]=id;stack[size++]=n;}
      }
    }
    return {labels,boxes};
  }
  function art(ctx,name,index,x,y,height,alpha=1,feet=false,rotation=0){
    if(alpha<=0)return;const f=frames.get(name+':'+index);if(!f)throw Error('Unloaded cinematic frame '+name+':'+index);
    const w=f.w/f.h*height;ctx.save();ctx.globalAlpha*=clamp(alpha);ctx.translate(x,y);if(rotation)ctx.rotate(rotation);
    ctx.drawImage(f.image,f.x,f.y,f.w,f.h,-w/2,feet?-height:-height/2,w,height);ctx.restore();
  }
  const pt=(o,z=o.lift||0)=>({x:o.x,y:o.y,surfaceId:o.surfaceId||0,lift:z});
  const between=(a,b,k=.5)=>({x:lerp(a.x,b.x,k),y:lerp(a.y,b.y,k),lift:lerp(a.lift||0,b.lift||0,k),surfaceId:a.surfaceId||0});
  // A horizontal offset in the projected isometric plane leaves ground depth unchanged.
  const across=(p,pixels,lift=0)=>({x:p.x+pixels/64,y:p.y-pixels/64,surfaceId:p.surfaceId||0,lift});
  function composedBounds(points){
    const xs=points.map(p=>U.isoX(p.x,p.y)),ys=points.map(p=>U.isoY(p.x,p.y)-(p.lift||0));
    const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys)-48,bottom=Math.max(...ys)+28;
    return {x:U.unisoX((left+right)/2,(top+bottom)/2),y:U.unisoY((left+right)/2,(top+bottom)/2),
      surfaceId:points[0].surfaceId||0,lift:0,width:right-left+96,height:bottom-top+45};
  }
  function bossDetail(actor,bounds,u,v){
    const x=bounds.a<0?lerp(bounds.right,bounds.left,u):lerp(bounds.left,bounds.right,u);
    return across(actor,x,-lerp(bounds.top,bounds.bottom,v)+(actor.cinematicZ||0));
  }
  function clearFloor(map,body,radius){
    const box=SpriteAssets.actorGeometry(body.spriteOpts,body.pose(),0,0,1.1);
    let best=null,bestGap=-Infinity;
    for(const dx of [box.right+radius+28,box.left-radius-28]){
      const aim=across(body,dx),spot=safe(map,aim.x,aim.y,body.surfaceId);
      const offset=U.isoX(spot.x-body.x,spot.y-body.y),gap=Math.max(offset-box.right,box.left-offset);
      if(gap>=radius)return spot;
      if(gap>bestGap){best=spot;bestGap=gap;}
    }
    return best;
  }
  function bridgePath(link){
    const segments=[];
    let length=0;
    for(let i=1;i<link.points.length;i++){
      const a=link.points[i-1],b=link.points[i],dx=b.x-a.x,dy=b.y-a.y,size=Math.hypot(dx,dy);
      if(!size)continue;
      const r=(link.width||5)/2+1;
      segments.push({a,b,start:length,size,ox:-dy/size*r,oy:dx/size*r});length+=size;
    }
    return {link,segments,length};
  }
  function onBridge(path,k){
    const distance=path.length*clamp(k);
    const segment=path.segments.find(p=>p.start+p.size>=distance)||path.segments.at(-1);
    return between(segment.a,segment.b,clamp((distance-segment.start)/segment.size));
  }
  const facing=(dx,dy)=>Math.atan2(U.isoY(dx,dy),U.isoX(dx,dy));
  function safe(m,x,y,surfaceId=0){
    for(let r=0;r<8;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
      if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
      if(MapGen.walkable(m,Math.floor(x)+dx,Math.floor(y)+dy))return {x:Math.floor(x)+dx+.5,y:Math.floor(y)+dy+.5,surfaceId};
    }
    return pt(m.spawns.default);
  }
  function actor(s,source){
    const v=Object.create(source);Object.assign(v,{x:source.x,y:source.y,surfaceId:source.surfaceId||0,action:null,command:null,path:null,
      flashT:0,jumpZ:0,moving:false,cinematicView:true,cinematicAlpha:1,cinematicZ:0,cinematicClip:'watch',clipU:0});
    if(source.spriteOpts)v.spriteOpts={...source.spriteOpts};
    const base=source.pose?source.pose():{state:'idle',t:0,ang:0,ex:{}};
    const ex={...base.ex};for(const k of ['animation','wildshape','bossMotion','act2Animation','act3Animation','act4Animation','act5Animation'])delete ex[k];
    if(source.isBoss)delete ex.act1Animation;
    v.pose=()=>{
      const e={...ex,walkPh:v.moving?v.walkPhase:undefined,cinematic:source.classId?{clip:v.cinematicClip,u:v.clipU,time:s.time,travel:v.cinematicTravel,hand:v.handTarget,light:v.cinematicLight}:undefined};
      if(e.act1Animation)e.act1Animation={...e.act1Animation,clock:s.time,walkPhase:v.moving?s.time*5:null};
      return {state:v.moving?'walk':v.dead?'dead':'idle',t:v.moving?s.time:v.dead?1:s.time,ang:v.visAng||0,ex:e};
    };
    s.views.set(source,v);return v;
  }
  function npc(s,g,name,sheet,index,pos){
    const source={...pos,name,visAng:0,spriteOpts:{kind:'human'},pose:()=>({state:'idle',t:0,ang:0,ex:{}})};
    const v=actor(s,source);v.cineArt=sheet;v.cineFrame=index;v.artHeight=92;g.extras.push(v);return v;
  }
  function prop(g,kind,pos,extra={}){const p={kind,...pt(pos),alpha:1,...extra};g.props.push(p);return p;}
  function landmark(m,pattern,fallback){
    return m.props.filter(p=>!p.hidden&&pattern.test([p.visual,p.type,p.id,p.art].filter(Boolean).join(' ')))
      .sort((a,b)=>Math.hypot(a.x-fallback.x,a.y-fallback.y)-Math.hypot(b.x-fallback.x,b.y-fallback.y))[0]||fallback;
  }
  function breachVista(world){
    const gate=world.map.thresholds?.find(p=>p.act===5)||world.map.spawns.default;
    Object.assign(world.player,gate.approach||{x:gate.x,y:gate.y},{cinematicAlpha:0});
    const road=Game.cinematicSnapshot(world,{x:gate.x,y:gate.y,surfaceId:0,lift:45,height:320});
    const sky=SpriteAssets.getFrame(SpriteAssets.maps.backdrops.hellwild);
    const vista=document.createElement('canvas');vista.width=320;vista.height=576;
    const ctx=vista.getContext('2d'),w=vista.width,h=vista.height;
    // The threshold underfoot gives way to the painted horizon of the Burning Hells.
    const lane=Math.min(road.width,road.height*w/h);
    ctx.drawImage(road,(road.width-lane)/2,0,lane,road.height,0,0,w,h);
    const falloff=ctx.createLinearGradient(0,h*.58,0,h*.94);
    falloff.addColorStop(0,'transparent');falloff.addColorStop(1,'#000');
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=falloff;ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='destination-over';
    const crop=sky.sh*w/h;
    ctx.drawImage(sky.image,sky.sx+(sky.sw-crop)*.66,sky.sy,crop,sky.sh,0,0,w,h);
    return vista;
  }
  function buildStage(s,world,id){
    const d=s.d,m=world.map,g={id,world,extras:[],props:[],named:{},visible:new Set(),islands:[]};
    const hero=actor(s,world.player);g.hero=hero;g.visible.add(world.player);
    let focus=id==='main'?(s.replay?null:s.context.subject)||(d.boss&&world.monsters.find(a=>a.defId===d.boss))||(d.object&&m.props.find(a=>a.storyId===d.object))||(d.object&&world.npcs.find(a=>a.storyId===d.object)):null;
    if(d.id==='ledger'&&id==='main')focus=world.npcs.find(n=>n.id==='sera')||focus;
    if(d.id==='oathsworn')focus=s.context.anchor||world.quests.q8b?.trioAnchor||m.frontier?.anchors.beacons?.[0]||focus;
    focus=focus||m.bossArena&&{x:m.bossArena.cx,y:m.bossArena.cy}||{x:hero.x+1.5,y:hero.y-1.5};
    g.focus=pt(focus);
    if(d.visual==='excavation'||d.visual==='breach')g.focus=pt(landmark(m,d.visual==='excavation'?/saga_orrery|excavat|mechanism/:/gate|fort|tower/,focus));
    g.named.focus=g.focus;
    if(focus.pose&&(!focus.spriteOpts?.npcArt||d.boss)){g.focusActor=actor(s,focus);g.visible.add(focus);if(!world.monsters.includes(focus)&&!world.npcs.includes(focus))g.extras.push(g.focusActor);}
    // A compact acting space is chosen on existing floor; only the render proxy moves.
    const dx=hero.x-g.focus.x,dy=hero.y-g.focus.y,distance=Math.hypot(dx,dy);
    // Keep the player's actual approach side on the cut back to combat.
    const reach=Math.min(1,4.5/Math.max(.01,distance));
    let mark=safe(m,g.focus.x-.5,g.focus.y+.5,hero.surfaceId),start=safe(m,mark.x-1,mark.y+1,hero.surfaceId);
    if(d.boss&&distance>.5)start=safe(m,g.focus.x+dx*reach,g.focus.y+dy*reach,hero.surfaceId);
    Object.assign(hero,start);g.named.heroStart=pt(start);g.named.heroMark=pt(mark);
    if(id==='main'&&['ledger','rescue','shard','map','seal','give','core'].includes(d.visual))Object.assign(hero,mark);
    g.named.vista=pt(landmark(m,/tower|colossus|gate|crane|palace/,g.focus));
    g.named.defenses=pt(landmark(m,/pillar|ruin|wall|barricade/,g.focus));
    g.named.waystone=pt(m.props.find(p=>p.type==='shrine')||g.focus,28);
    g.named.mechanism=pt(landmark(m,/mechanism|relay|machine|crane/,g.focus),35);
    g.named.gateway=pt(landmark(m,/gateway|gate|portal|entrance/,g.focus),55);
    g.named.core={x:mark.x+.42,y:mark.y-.42,surfaceId:mark.surfaceId,lift:36};
    g.named.document={x:mark.x+.2,y:mark.y-.2,surfaceId:mark.surfaceId,lift:48};
    g.named.contact={...g.named.core};g.named.remains={...g.focus,lift:20};
    const fallen=d.bossDead||({shard:'mire_mother',map:'azram',portal:'malthoron'}[d.visual]);
    if(id==='main'&&fallen){
      const corpse=world.monsters.find(a=>a.dead&&a.defId===fallen);
      const remains=actor(s,corpse||(focus.pose&&focus.defId===fallen?focus:Game.cinematicActor(fallen,g.focus,world)));
      g.visible.delete(focus);g.focusActor=null;remains.dead=true;remains.corpseT=99;remains.spriteOpts.bossPose='death';remains.cinematicDepth=hero.x+hero.y-.8;
      if(fallen==='vethriss'){remains.spriteOpts.bossPhase=2;remains.spriteOpts.kind='wraith';delete remains.spriteOpts.npcArt;remains.name='Vethriss, Unveiled';}
      g.extras.push(remains);g.remains=remains;g.named.remains={...pt(remains),lift:20};
      if(['portal','map','core'].includes(d.visual)){
        const open=clearFloor(m,remains,d.visual==='portal'?82:64);
        g.named.core=pt(open,d.visual==='portal'?61:39);
        mark=safe(m,open.x-.8,open.y+.8);
        start=safe(m,mark.x-.9,mark.y+.9);
        g.named.heroStart=pt(start);g.named.heroMark=pt(mark);
        Object.assign(hero,d.visual==='portal'?start:mark);
        g.named.pair=between(pt(remains,32),g.named.core);
      }
    }
    if(id==='home'){
      const gate=m.opening?.gate||landmark(m,/gate|wall/,m.spawns.default),road=safe(m,gate.x-7,gate.y+7);
      Object.assign(hero,road);g.named.heroStart=pt(road);g.named.heroMark=pt(safe(m,gate.x-2,gate.y+2));g.named.focus=pt(gate);g.focus=pt(gate);
    }else if(id==='vault'){
      g.focus=pt(safe(m,hero.x+1,hero.y-1));g.named.vault=pt(g.focus,41);
      prop(g,'reliquary',g.named.vault,{closed:true});
      const pos=safe(m,g.focus.x+1.8,g.focus.y+.25);
      g.guardian=npc(s,g,'The guardian','warriors',10,pos);g.guardian.cineSilhouette=true;g.named.guardian={...pos,lift:55};
      g.named.vaultWatch=between(pt(g.focus,24),pt(pos,40));
      hero.cinematicAlpha=0;
    }else{
      if(['destroy','seal','give','core','portal','shard'].includes(d.visual))g.core=prop(g,'core',g.named.core,{height:d.visual==='give'?22:d.visual==='shard'?23:42});
      if(d.visual==='destroy')g.held=prop(g,'heldShard',g.named.core,{height:34});
      if(d.visual==='seal')g.named.sealCase=pt(g.named.core,42);
      if(['ledger','map','shard'].includes(d.visual))g.document=prop(g,'document',g.named.document,{frame:d.visual==='ledger'?4:d.visual==='map'?5:6,height:d.visual==='ledger'?32:d.visual==='map'?42:34});
      if(d.visual==='ledger'||d.visual==='give'){
        const pos=d.visual==='ledger'?g.focus:{x:mark.x+1.6,y:mark.y-.4};
        g.warden=npc(s,g,'Seraneth','warden',0,pos);g.named.warden=g.warden;g.named.wardenEyes={...pos,lift:78};
        g.named.pair={x:(hero.x+pos.x)/2,y:(hero.y+pos.y)/2,lift:40};
        g.named.shadow={x:pos.x-1,y:pos.y+1,lift:0};
        if(d.visual==='give'){g.gateway=prop(g,'gateway',{x:pos.x+.2,y:pos.y-.2,lift:0},{height:130});}
      }
      if(d.id==='vethriss'){
        // The combat sprite is scaled for boss readability. Its human disguise
        // uses Seraneth's wounded/appealing poses at character scale in this scene.
        g.visible.delete(focus);g.wounded=npc(s,g,'Seraneth, Wounded','warden',7,g.focus);g.focusActor=g.wounded;
        g.named.woundedFace={...g.focus,lift:54};g.named.woundedHands={...g.focus,lift:57};
      }
      if(d.visual==='rescue'){
        g.scholar=npc(s,g,'Ilyan','people',0,g.focus);g.named.scholar=g.scholar;g.binding=prop(g,'binding',g.focus,{height:48,lift:32});
        g.named.contact={...g.focus,lift:35};g.named.inscription=across(g.focus,78,43);
        prop(g,'inscription',g.named.inscription,{height:65});
      }
      if(d.visual==='quieting'){
        let best=null,dist=Infinity;const water=m.act2?.water;
        if(water)for(let i=0;i<water.length;i++)if(water[i]){
          const x=i%m.w,y=Math.floor(i/m.w),q={x:x+.5,y:y+.5},distance=Math.hypot(q.x-world.player.x,q.y-world.player.y);
          if(distance>=dist||!MapGen.walkable(m,q.x-3,q.y+3))continue;
          let open=x>0&&y>0&&x<m.w-1&&y<m.h-1;
          for(let dy=-1;dy<=1&&open;dy++)for(let dx=-1;dx<=1;dx++)if(!water[x+dx+(y+dy)*m.w]){open=false;break;}
          if(open){best=q;dist=distance;}
        }
        g.named.water=pt(best||g.focus);g.focus=g.named.water;g.named.pair={x:g.focus.x-1,y:g.focus.y+1,lift:35};
        Object.assign(hero,safe(m,g.focus.x-4,g.focus.y+4));g.walkers=[];
        for(let i=0;i<3;i++){
          const start=safe(m,g.focus.x-3.3+i*1.25,g.focus.y+3.3+i*.2),v=npc(s,g,'The Quieted','walkers',i*4,start);
          v.walkStart=start;v.walkEnd={x:g.focus.x+i*.75,y:g.focus.y-i*.45};v.row=i;g.walkers.push(v);g.named['walker'+i]=v;
        }
      }
      if(d.visual==='rise'){
        prop(g,'beaconRuin',g.focus,{height:84});
        g.warriors=[];
        for(const [i,[x,y]]of [[1.4,-1.3],[-1.6,.6],[1.1,2]].entries()){
          const pos=safe(m,g.focus.x+x,g.focus.y+y),v=npc(s,g,'The Oathsworn','warriors',i*4,pos);v.row=i;
          g.warriors.push(v);g.named['warrior'+i]=v;
        }
        const ring=composedBounds([pt(hero,40),...g.warriors.map(v=>pt(v,42))]);g.named.ring=ring;
        prop(g,'debris',g.focus,{height:52});
      }
      if(d.visual==='assembly'){
        const rooms=m.cathedral?.rooms||[];
        for(const r of rooms){const q={id:r.id,x:r.cx??r.x,y:r.cy??r.y,lift:0,w:r.w,h:r.h};if(r.id!=='entry'&&Number.isFinite(q.x)&&Number.isFinite(q.y))g.islands.push(q);}
        g.islands.sort((a,b)=>Math.hypot(a.x-hero.x,a.y-hero.y)-Math.hypot(b.x-hero.x,b.y-hero.y));
        g.islandOpacity=new Float32Array(g.islands.length);
        g.sceneryIslands=new WeakMap();
        g.named.island0=g.islands[0]||pt(g.focus);g.named.island1=g.islands[1]||g.named.island0;g.named.vista=g.named.island1;
        g.bridges=(m.cathedral?.connections||[]).map(bridgePath).filter(path=>path.length);
        const bridge=g.entryBridge=g.bridges.find(p=>p.link.from==='entry')||g.bridges[0];
        g.named.bridgeGap=g.named.island0;g.named.bridgeEnd=g.named.island1;
        if(bridge){
          const banks=rooms.filter(r=>r.id===bridge.link.from||r.id===bridge.link.to),gap=[];
          for(let i=0;i<=64;i++){
            const p=onBridge(bridge,i/64);
            if(!banks.some(r=>Math.abs(p.x-r.x)<=r.w/2&&Math.abs(p.y-r.y)<=r.h/2))gap.push(i/64);
          }
          const first=gap[0]??.3,last=gap.at(-1)??.7;
          g.gapStart=first;g.gapEnd=last;
          g.named.bridgeGap=onBridge(bridge,(first+last)/2);g.named.bridgeEnd=onBridge(bridge,Math.min(1,last+.04));
          g.bridgeBounds=composedBounds([onBridge(bridge,Math.max(0,first-.04)),g.named.bridgeEnd]);
        }
      }
      if(d.visual==='excavation'){
        // Keep the globe in the same position as the interactive orrery.
        // Follow the brass planetary band, then open the gate at its edge.
        g.named.mechanism=pt(g.focus,124);
        prop(g,'orrery',g.focus,{depth:g.focus.x+g.focus.y+.15});
        const door=safe(m,g.focus.x+3,g.focus.y-2);
        g.gateway=prop(g,'gateway',door,{height:178});g.named.gateway=pt(door,89);
      }
      if(d.visual==='assembly'){
        const glass=landmark(m,/saga_mirror/,g.named.bridgeEnd);
        g.named.mirror=pt(glass,51);
        if(glass.type==='saga_mirror')g.reflection=prop(g,'reflection',glass,{depth:glass.x+glass.y+.62});
      }
      if(d.visual==='portal'){
        g.gateway=prop(g,'gateway',g.named.core,{height:157,lift:0});
        g.named.gateway=pt(g.gateway,g.gateway.height*.46);
        g.named.threshold=between(pt(mark,48),g.named.gateway);
      }
      if(d.visual==='map')g.projection=prop(g,'projection',{...g.named.document,lift:105},{height:75});
      if(d.visual==='breach'){
        const site=m.composition?.landmarks?.find(l=>l.id==='siege')||g.named.vista,battle=safe(m,site.x-3,site.y+3);g.named.battle={...battle,lift:35};g.rivals=[];
        if(id==='outlook'){
          hero.cinematicAlpha=0;g.named.vista=pt(site,45);
          const ranks=['ironhorn','brand_scribe','ironhorn','brand_scribe','gorewing','ash_jackal','gorewing','ash_jackal'];
          for(let i=0;i<ranks.length;i++){
            const lane=(i%4-1.5)*1.08,side=i<4?-1:1;
            const pos=safe(m,battle.x+lane+side*2.2,battle.y+lane-side*2.2),v=actor(s,Game.cinematicActor(ranks[i],pos,world));
            g.extras.push(v);g.rivals.push(v);
          }
          g.named.battle=composedBounds(g.rivals.map(v=>pt(v,30)));
        }
      }
    }
    const stillPoints=[pt(hero,42),pt(g.focus,50)];
    if(id==='vault')stillPoints.splice(0,2,g.named.vault,g.named.guardian);
    else if(id==='outlook')stillPoints.splice(0,2,...g.rivals.map(v=>pt(v,30)));
    else if(id==='home')stillPoints.splice(0,2,pt(hero,40),pt(g.focus,50));
    else if(d.visual==='assembly')stillPoints.splice(0,2,g.named.bridgeGap,g.named.bridgeEnd);
    else{
      for(const v of [g.warden,g.scholar,...(g.warriors||[])].filter(Boolean))stillPoints.push(pt(v,50));
      if(g.core)stillPoints.push(g.named.core);
      if(d.visual==='ledger')stillPoints.push(g.named.waystone);
      if(g.gateway)stillPoints.push(pt(g.gateway,g.gateway.height*.48));
    }
    g.reducedFrame=composedBounds(stillPoints);
    g.sightlines=[hero,g.focusActor,g.warden,g.scholar,g.guardian,...(g.walkers||[]),...(g.warriors||[]),...g.props].filter(Boolean);
    for(const v of [hero,g.focusActor,...g.extras].filter(Boolean)){
      v.base=pt(v);
      const aim=v===g.focusActor&&d.boss?hero:v===hero&&['destroy','seal','core','shard','map','portal'].includes(d.visual)?g.named.core:g.focus;
      v.baseAngle=facing(aim.x-v.x,aim.y-v.y);v.visAng=v.baseAngle;
    }
    g.named.focus=g.focus;return g;
  }
  async function prepare(s){
    const stages=new Map();s.stages=stages;
    const worlds=[{id:'main',world:s.world}];
    await loadArt();
    for(const def of s.d.stages.filter(d=>d.id!=='main')){
      if(s.disposed||s.fallback)return;const world=await Game.cinematicWorld({...s.d,zone:def.zone,boss:null,object:null,visual:'vignette'});
      await SpriteAssets.loadBundle('zone:'+(world.map.zone.artZone||def.zone));await SpriteAssets.loadBundle('zone:'+def.zone);
      worlds.push({id:def.id,world});
    }
    if(s.d.visual==='portal'){
      const peek=await Game.cinematicWorld({...s.d,zone:'hellgate',boss:null,object:null,visual:'vignette'});
      await SpriteAssets.loadBundle('zone:hellgate');await SpriteAssets.loadBundle('zone:'+(peek.map.zone.artZone||'hellgate'));
      if(s.disposed||s.fallback)return;
      s.portalImage=breachVista(peek);
    }
    if(s.disposed||s.fallback)return;for(const {id,world}of worlds)stages.set(id,buildStage(s,world,id));
    update(s);
  }
  function shotAt(s){return [...s.d.shots].reverse().find(k=>k.at<=s.time)||s.d.shots[0];}
  function handTarget(g,clip,u){
    const h=g.hero,core=g.named.core;
    let target={x:core.x-h.x,y:core.y-h.y,lift:core.lift+31};
    if(clip==='strike'){
      const k=smooth((u-.38)/.22)*(1-smooth((u-.7)/.25));
      target={x:lerp(-.15,target.x,k),y:lerp(.15,target.y,k),lift:lerp(91,target.lift,k)};
    }else if(['grasp','kneel','extract','unbind'].includes(clip))target={x:target.x*.7,y:target.y*.7,lift:clip==='extract'?lerp(27,58,smooth(u)):37};
    else if(clip==='examine')target={x:.23,y:-.23,lift:50};
    else if(clip==='offer')target={x:.42,y:-.42,lift:54};
    else if(clip==='withdraw')target={x:lerp(.42,.05,smooth(u)),y:lerp(-.42,-.05,smooth(u)),lift:lerp(54,35,smooth(u))};
    else if(clip==='recoil')target={x:.25,y:-.25,lift:lerp(81,65,smooth(u))};
    else if(clip==='recover')target={x:lerp(.25,.1,smooth(u)),y:lerp(-.25,-.1,smooth(u)),lift:lerp(65,30,smooth(u))};
    else if(clip==='ward'){const angle=u*TAU*2;target={x:target.x+Math.cos(angle)*.34,y:target.y+Math.sin(angle)*.34,lift:45+Math.sin(angle)*5};}
    return target;
  }
  function update(s){
    const shot=shotAt(s),g=s.stages.get(shot.stage||'main');if(!g)return;
    if(s.shot!==shot&&typeof LevelTerrain!=='undefined')LevelTerrain.resetView?.();
    s.framing=null;
    s.stage=g;s.shot=shot;s.hero=g.hero;s.focus=g.focus;s.focusActor=g.focusActor;s.props=g.props;s.extras=g.extras;s.world=g.world;
    const t=s.time,d=s.d;
    if(g.islandOpacity)for(let i=0;i<g.islands.length;i++)g.islandOpacity[i]=progress(s,'islands',i*1.8);
    for(const v of [g.hero,g.focusActor,...g.extras].filter(Boolean)){Object.assign(v,v.base);v.visAng=v.baseAngle;v.cinematicAlpha=1;v.cinematicZ=0;v.cinematicClip='watch';v.clipU=0;v.moving=false;v.walkPhase=0;v.cinematicTravel=0;v.handTarget=null;}
    if(g.id==='vault'||g.id==='outlook')g.hero.cinematicAlpha=0;
    for(const track of d.actors){
      if((track.stage||'main')!==g.id||t<track.from)continue;
      const v=track.target==='hero'?g.hero:g.focusActor;if(!v)continue;
      const u=clamp((t-track.from)/(track.to-track.from)),active=t<track.to||track.to===d.duration;
      if(track.path){const from=g.named[track.path[0]],to=g.named[track.path[1]],k=smooth(u);v.x=lerp(from.x,to.x,k);v.y=lerp(from.y,to.y,k);v.cinematicTravel=Math.hypot(to.x-from.x,to.y-from.y)*Math.SQRT2*32/44*k;v.walkPhase=v.cinematicTravel/.68*TAU;if(active)v.visAng=facing(to.x-from.x,to.y-from.y);}
      if(active){v.cinematicClip=track.clip;v.clipU=u;v.moving=track.clip==='walk';}
    }
    const h=g.hero;h.handTarget=handTarget(g,h.cinematicClip,h.clipU);
    h.cinematicLight={x:g.named.core.x-h.x,y:g.named.core.y-h.y,lift:42,intensity:['destroy','seal','give','core','shard'].includes(d.visual)?d.visual==='destroy'&&t>=contact(s,'shatter',14)?7*(1-progress(s,'coreIllumination')):.65:0};
    if(g.focusActor?.spriteOpts?.bossArt){
      const v=g.focusActor;v.spriteOpts.bossPose=v.cinematicClip==='watch'?'idle':v.cinematicClip==='awaken'?'recovery':'windup';
      if(d.boss==='azram')v.spriteOpts.bossPose=t<5?'recovery':t<7.2?'windup':'idle';
      if(d.boss==='empty_archangel')v.spriteOpts.bossPose=t<1.3?'death':t<3.5?'recovery':'idle';
      if(v.cinematicClip==='rise')v.cinematicZ=s.reduced?0:-30*(1-progress(s,'armorRise'));
      const box=SpriteAssets.actorGeometry(v.spriteOpts,v.pose(),0,0,1.1);
      g.named.bossFace=bossDetail(v,box,.50,.17);g.named.bossChest=bossDetail(v,box,.50,.43);
      if(d.boss==='korvath'){
        const raised=v.spriteOpts.bossPose==='windup';
        g.named.fireHilt=bossDetail(v,box,raised?.60:.40,raised?.29:.65);
        g.named.bossWeapon=bossDetail(v,box,raised?.10:.21,raised?.07:.91);
        g.named.fireEdge=between(g.named.fireHilt,g.named.bossWeapon,progress(s,'oathfire'));
      }
    }
    if(g.warden){
      const v=g.warden;v.cineFrame=d.visual==='ledger'?(t<5?2:0):(t<5?0:t<11.5?2:t<16?3:t<22?4:t<25?5:6);
      if(d.visual==='give'){v.cinematicAlpha=smooth(t/1.5)*(1-smooth((t-25)/3));v.x+=s.reduced?0:smooth((t-22)/6)*.6;v.y-=s.reduced?0:smooth((t-22)/6)*.6;}
      g.named.wardenEyes=across(v,-2,80);g.named.shadow=across(v.base,66,9);
    }
    if(g.wounded){g.wounded.cineFrame=7;g.named.shadow=across(g.wounded,57,9);}
    if(g.scholar)g.scholar.cineFrame=t<1.8?0:t<3.3?1:t<5?2:3;
    for(const [i,v]of (g.walkers||[]).entries()){
      const u=progress(s,'quietWalk',i*1.7);v.x=lerp(v.walkStart.x,v.walkEnd.x,u);v.y=lerp(v.walkStart.y,v.walkEnd.y,u);
      v.submerge=smooth((u-.55)/.45);v.cineFrame=v.row*4+(u>0&&u<1?(Math.floor(t*3)%2?1:2):0);v.cinematicAlpha=v.submerge>=1?0:1;
    }
    if(g.walkers){
      const lead=g.walkers[0];g.named.waterline=pt(lead,44*(1-lead.submerge)+4);
      g.named.lastRipple=pt(g.walkers.at(-1).walkEnd);
    }
    for(const [i,v]of (g.warriors||[]).entries()){
      const u=progress(s,'awakening',i*2);v.cinematicAlpha=u;v.cinematicZ=s.reduced?0:-28*(1-u);
      v.visAng=facing(h.x-v.x,h.y-v.y);v.cinematicClip=u<1?'kneel':'raise';v.clipU=u;
      v.cineFrame=i*4+(u<.3?0:u<.8?1:t<7?2:3);
    }
    for(const [i,v]of (g.rivals||[]).entries()){
      const lane=i%4,enemy=g.rivals[(i+4)%8].base,elapsed=t-effect(s,'distantConflict').from;
      const phase=(Math.max(0,elapsed-1.4)+lane*.13)%2.4/2.4,advance=smooth(elapsed/1.4);
      const k=advance*(.36+.10*smooth(phase/.38)*(1-smooth((phase-.62)/.38)));
      v.x=lerp(v.base.x,enemy.x,k);v.y=lerp(v.base.y,enemy.y,k);v.visAng=facing(enemy.x-v.x,enemy.y-v.y);
      const state=s.reduced||elapsed<0?'idle':elapsed<1.4?'walk':phase<.72?'attack':'idle';
      const clock=state==='attack'?clamp(phase/.72):s.reduced?0:t+lane*.23;
      v.pose=()=>({state,t:clock,ang:v.visAng,ex:{act5Animation:Act5EnemyAnimation.cinematic(v.defId,state,clock)}});
    }
    if(g.id==='home')g.named.homeVista={x:(h.x+g.focus.x)/2,y:(h.y+g.focus.y)/2,lift:55};
    const hand=Player3D.cinematicAnchors?.(h,h.pose(),1.1)?.hand;
    g.hand=hand?{x:h.x+hand.x,y:h.y+hand.y,lift:hand.lift,surfaceId:h.surfaceId}:{x:h.x+.25,y:h.y-.25,lift:53,surfaceId:h.surfaceId};
    if(g.held){Object.assign(g.held,g.hand);g.held.alpha=t>=7&&t<14?1:0;g.held.striking=h.cinematicClip==='strike';g.held.contactWeight=g.held.striking?smooth((h.clipU-.38)/.22)*(1-smooth((h.clipU-.7)/.25)):0;g.held.tip=g.named.core;}
    if(g.core){
      Object.assign(g.core,g.named.core);g.core.alpha=1;g.core.cracks=d.visual==='destroy'?(t>=contact(s,'strike2',12.92)?.45+.55*progress(s,'secondFracture'):t>=contact(s,'strike1',10.38)?.18+.27*progress(s,'firstFracture'):0):0;
      const broken=contact(s,'shatter',14);g.core.breakAge=d.visual==='destroy'&&t>=broken?t-broken:null;
      g.core.assembly=d.visual==='core'?progress(s,'coreAssembly'):d.visual==='portal'?progress(s,'convergence'):1;
      g.core.fragmentRadius=68*(1-g.core.assembly);
      if(d.visual==='portal')g.core.alpha=1-progress(s,'gateway');
      if(d.visual==='shard'){
        Object.assign(g.core,between(pt(g.remains,30),g.hand,progress(s,'extraction')));
        g.core.alpha=1-smooth((t-8)/1);g.named.shard=pt(g.core);
      }
      if(d.visual==='seal'){g.core.alpha=1-progress(s,'concealCore');g.core.lift=36-25*progress(s,'concealCore');}
      if(d.visual==='give'){
        const wh={x:g.warden.x-.27,y:g.warden.y+.27,lift:60},k=progress(s,'transfer');
        Object.assign(g.core,between(g.hand,wh,k));
        // Match the painted core in the receiving pose, then let that pose carry it.
        g.core.alpha=(1-smooth((t-11.5)/.38))*(t<5?smooth(t/1.2):1);
      }
    }
    if(g.document){
      Object.assign(g.document,g.hand);g.document.alpha=d.visual==='shard'?progress(s,'plansReveal'):1;
      if(d.visual==='ledger'){
        const hand=across(g.warden,-16,59);
        Object.assign(g.document,between(hand,g.hand,progress(s,'ledgerTransfer')));
        const insert=t>=5&&t<14;
        g.document.height=insert?72:25;g.document.alpha=t<14&&!(insert&&s.ledger)?1:0;
        g.document.depth=Math.max(h.x+h.y,g.warden.x+g.warden.y)+.4;
      }
      if(d.visual==='map'){g.document.alpha=progress(s,'mapReveal');g.document.unfold=progress(s,'mapUnfold');}
      if(d.visual==='shard')g.document.unfold=progress(s,'plansUnfold');
      g.named.document={...g.document};
    }
    if(g.binding)g.binding.alpha=1-progress(s,'bindingBreak');
    if(g.gateway){
      const forming=d.visual==='portal'||d.visual==='excavation';
      g.gateway.alpha=forming?progress(s,'gateway'):1-smooth((t-26)/2);
      g.gateway.aperture=forming?g.gateway.alpha:1-progress(s,'portalCollapse');
    }
    if(g.projection){
      Object.assign(g.projection,across(g.document,6,g.document.lift+36+58*progress(s,'projection')));
      g.projection.alpha=progress(s,'projection')*(1-progress(s,'projectionFade'));g.projection.depth=h.x+h.y+.6;
      g.named.projection=pt(g.projection);
    }
    if(d.boss||!g.named.pair)g.named.pair=between(pt(h,48),g.named.bossChest||pt(g.focus,44));
    g.named.contact=d.visual==='give'?{...g.core}:d.visual==='rescue'?{...g.focus,lift:34}:{...g.named.core};
    if(s.heading)s.heading.style.opacity=String(1-smooth((t-2)/1));
  }
  function target(g,name){
    if(name==='hero')return g.hero;
    return g.named[name]||g.focus;
  }
  function camera(s){
    if(s.framing&&s.frameWidth===innerWidth&&s.frameHeight===innerHeight)return s.framing;
    if(!s.stage)return null;const shot=s.shot,g=s.stage,next=s.d.shots.find(k=>k.at>shot.at),u=smooth((s.time-shot.at)/((next?.at||s.d.duration)-shot.at));
    let q=target(g,shot.target),zoom=lerp(shot.zoom,shot.endZoom??shot.zoom,u);
    // Follow the leading edge around bends. A fixed midpoint can show only
    // sky until the stone reaches it, especially on a long entrance span.
    if(shot.target==='bridgeFront'&&g.entryBridge){
      const k=progress(s,'bridges',g.bridges.indexOf(g.entryBridge)*.7);
      q=onBridge(g.entryBridge,Math.max(g.gapStart-.02,Math.min(k,g.gapEnd+.03)));
    }
    if(shot.pan&&!s.reduced)q={...q,x:q.x+shot.pan.x*u,y:q.y+shot.pan.y*u};
    const mobile=innerHeight<500||innerWidth<900;
    if(mobile)zoom*=Math.max(.52,Math.min(.86,innerHeight/660));
    if(shot.target==='mirror')zoom=Math.min(zoom,innerHeight*.0055);
    if(shot.target==='gateway'&&s.d.visual==='excavation')zoom=Math.min(zoom,innerHeight*.00395);
    if(shot.target==='bridgeGap'&&g.bridgeBounds)zoom=Math.min(zoom,innerWidth*.84/g.bridgeBounds.width,innerHeight*.66/g.bridgeBounds.height);
    if(s.reduced){
      q=g.reducedFrame;
      zoom=Math.min(mobile?1.28:1.85,innerWidth*.83/q.width,innerHeight*.67/q.height);
    }
    const [anchorX,anchorY]=s.reduced?[.5,.46]:(shot.frame||[.5,.47]);
    s.frameWidth=innerWidth;s.frameHeight=innerHeight;
    return s.framing={x:q.x,y:q.y,surfaceId:q.surfaceId||0,zoom,lift:(q.lift||0)+(s.reduced?0:shot.lift||0),anchorX,anchorY,shot:shot.id,stage:g.id};
  }
  const screen=(q,cam)=>({x:U.isoX(q.x,q.y)-cam.x,y:U.isoY(q.x,q.y)-cam.y-(q.lift||0)});
  function append(s,draws,cam){
    const g=s.stage;if(!g)return;
    for(const v of g.extras){const p=screen(v,cam);draws.push({kind:'cinematicActor',d:v.cinematicDepth??v.x+v.y,sx:p.x,sy:p.y,actor:v});}
    for(const p of g.props){if(p.alpha<=0)continue;const q=screen(p,cam);draws.push({kind:'cinematicProp',d:p.depth??(p.x+p.y+(p.kind==='gateway'?-.15:.1)),sx:q.x,sy:q.y,pr:p});}
  }
  function drawActor(s,ctx,v,x,y){
    if(!v.cineArt)return false;
    ctx.save();ctx.globalAlpha*=v.cinematicAlpha;
    ctx.fillStyle='#03040a';ctx.globalAlpha*=.3*(1-(v.submerge||0));ctx.beginPath();ctx.ellipse(x,y+2,16,6,0,0,TAU);ctx.fill();ctx.globalAlpha=v.cinematicAlpha;
    if(v.submerge){ctx.beginPath();ctx.rect(x-65,y-v.artHeight-10,130,v.artHeight+10);ctx.clip();}
    const f=frames.get(v.cineArt+':'+v.cineFrame),standing=frames.get(v.cineArt+':'+(v.cineArt==='people'?2:v.cineArt==='warriors'?Math.floor(v.cineFrame/4)*4+2:0));
    if(v.cineSilhouette)ctx.filter='brightness(.37) saturate(.35)';
    art(ctx,v.cineArt,v.cineFrame,x,y+(v.submerge||0)*v.artHeight,v.artHeight*(['people','warriors'].includes(v.cineArt)||v.cineArt==='warden'&&v.cineFrame===7?f.h/standing.h:1),1,true);
    if(s.d.visual==='give'&&v===s.stage.warden&&s.time>=16){const k=smooth((s.time-16)/1.2);glow(ctx,x-2,y-79,6,'#ffdca455',k*.5);ctx.globalAlpha*=k;ctx.fillStyle='#ffe9b7';ctx.fillRect(x-3,y-80,.8,.8);ctx.fillRect(x-.5,y-80,.8,.8);}
    ctx.restore();return true;
  }
  function drawProp(s,ctx,d){
    const p=d.pr,g=s.stage,t=s.time,x=d.sx,y=d.sy;ctx.save();
    if(p.kind==='core'){
      if(p.breakAge!==null&&p.breakAge!==undefined){
        const age=p.breakAge;
        ctx.filter='brightness('+lerp(1,.62,progress(s,'cooling'))+') saturate('+lerp(1,.3,progress(s,'cooling'))+')';
        for(let i=0;i<9;i++){
          const angle=i*2.399,land=smooth(age/1.4),distance=18+land*(30+noise(i)*38),z=Math.max(0,Math.sin(Math.min(1,age/1.4)*Math.PI)*(28+noise(i+2)*32));
          art(ctx,'props',3,x+Math.cos(angle)*distance,y+36+Math.sin(angle)*distance*.42-z,9+noise(i+9)*12,1,false,angle+land*1.3);
        }
      }else{
        const k=p.assembly??1;
        if(k<1)for(let i=0;i<8;i++){
          const ang=i*2.399,r=p.fragmentRadius,size=lerp(13+noise(i)*6,6,k);
          art(ctx,'props',3,x+Math.cos(ang)*r,y+Math.sin(ang)*r*.50,size,p.alpha*(1-smooth((k-.78)/.22)),false,ang+k*.45);
        }
        if(s.d.visual==='shard')glow(ctx,x,y,30,'#fbd084aa',p.alpha*(.58+.14*Math.cos(t*3)));
        if(k>=1&&!s.reduced){
          for(let i=0;i<5;i++){const a=i*TAU/5,b=(i+1)*TAU/5,r=p.height;ctx.save();ctx.translate(Math.cos(a+.6)*Math.sin(t*2.1+i)*.65,Math.sin(a+.6)*Math.sin(t*2.1+i)*.4);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.lineTo(x+Math.cos(b)*r,y+Math.sin(b)*r);ctx.closePath();ctx.clip();art(ctx,'props',0,x,y,p.height,p.alpha);ctx.restore();}
        }else art(ctx,'props',0,x,y,p.height,k*p.alpha);
        if(p.cracks)art(ctx,'props',1,x,y,p.height,p.cracks*.95);
      }
    }else if(p.kind==='heldShard'){
      const f=frames.get('props:2'),tip=screen(p.tip,{x:U.isoX(p.x,p.y)-x,y:U.isoY(p.x,p.y)-p.lift-y});
      const dx=tip.x-x,dy=tip.y-y,k=p.contactWeight||0,length=lerp(34,Math.hypot(dx,dy),k);
      const angle=p.striking?Math.atan2(dy,dx)-1.6*(1-k):-.9,scale=length/Math.hypot(f.w*.76,f.h*.76);
      ctx.translate(x,y);ctx.rotate(angle-Math.atan2(-f.h,f.w));ctx.globalAlpha*=p.alpha;
      ctx.drawImage(f.image,f.x,f.y,f.w,f.h,-f.w*.12*scale,-f.h*.88*scale,f.w*scale,f.h*scale);
    }
    else if(p.kind==='beaconRuin'){
      const k=progress(s,'beaconCollapse');if(k<1){ctx.globalAlpha*=1-k;ctx.translate(x,y);ctx.rotate(s.reduced?0:k*.22);ctx.scale(1,1-k*.35);SpriteAssets.drawFrame(ctx,SpriteAssets.getFrame(SpriteAssets.maps.props.beacon,0),0,0);}
    }
    else if(p.kind==='document'){
      if(p.unfold!==undefined){ctx.translate(x,y);ctx.scale(.18+.82*p.unfold,1);ctx.translate(-x,-y);}
      if(s.d.visual==='shard')glow(ctx,x,y,39,'#f9bd6f99',p.alpha*(1-.65*smooth((t-9)/4)));
      art(ctx,'props',p.frame,x,y,p.height,p.alpha);
      if(s.d.visual==='ledger'&&!s.ledger&&t>=5&&t<14)ledgerRoute(ctx,x,y,progress(s,'southernRoute'));
    }else if(p.kind==='reliquary')art(ctx,'props',p.closed?9:8,x,y,85,p.alpha);
    else if(p.kind==='binding')art(ctx,'props',10,x,y,48,p.alpha);
    else if(p.kind==='debris')art(ctx,'props',11,x,y,p.height,p.alpha);
    else if(p.kind==='orrery')orreryLight(s,ctx,x,y);
    else if(p.kind==='reflection')glassMemory(s,ctx,x,y);
    else if(p.kind==='inscription')art(ctx,'props',14,x,y,p.height,p.alpha);
    else if(p.kind==='projection'){
      glow(ctx,x,y,58,'#b5c0f88a',p.alpha*.72);
      ctx.filter='brightness(1.35) saturate(.85)';
      art(ctx,'props',13,x,y,p.height,p.alpha);
    }
    else if(p.kind==='gateway'&&s.d.visual==='excavation')seaDoor(s,ctx,p,x,y);
    else if(p.kind==='gateway'){
      if(p.aperture!==undefined){ctx.translate(x,y);ctx.scale(.06+.94*p.aperture,1);ctx.translate(-x,-y);}
      ctx.save();ctx.globalAlpha*=p.alpha;ctx.beginPath();ctx.ellipse(x,y-p.height*.42,p.height*.26,p.height*.43,0,0,TAU);ctx.clip();
      if(s.portalImage)ctx.drawImage(s.portalImage,x-p.height*.6,y-p.height,p.height*1.2,p.height*1.1);
      else{const grad=ctx.createLinearGradient(x,y-p.height,x,y);grad.addColorStop(0,'#100e18');grad.addColorStop(1,'#a94620');ctx.fillStyle=grad;ctx.fillRect(x-p.height,y-p.height,p.height*2,p.height);}
      ctx.restore();art(ctx,'props',12,x,y-p.height*.42,p.height,p.alpha);
      if(s.portalImage){
        const vista=s.portalImage,w=p.height*.40,h=p.height*.72,crop=Math.min(vista.width,vista.height*w/h);
        ctx.save();ctx.globalAlpha*=p.alpha;ctx.beginPath();ctx.ellipse(x,y-p.height*.46,w/2,h/2,0,0,TAU);ctx.clip();
        ctx.drawImage(vista,(vista.width-crop)*.5,0,crop,vista.height,x-w/2,y-p.height*.46-h/2,w,h);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  // Coordinates follow the actual brass moons in orrery.png, measured from
  // its pivot. A travelling light connects the three before the door opens.
  function orreryLight(s,ctx,x,y){
    const k=progress(s,'mechanism'),a=1-progress(s,'gateway');
    if(!k||!a)return;
    const stars=[[-50,-156],[-21,-109],[48,-132],[30,-151],[-4,-170]];
    ctx.save();ctx.translate(x,y);
    const path=u=>{
      // Two arcs around the sphere. The rear arc is eclipsed by the globe.
      const front=u<=.5,v=front?2*u:2*u-1;
      const [p,q,r]=front?stars:stars.slice(2);
      const w=1-v;
      return [0,1].map(i=>w*w*p[i]+2*w*v*(2*q[i]-.5*(p[i]+r[i]))+v*v*r[i]);
    };
    for(let i=0;i<5;i++){
      const u=smooth((k-i*.236)*14),[mx,my]=stars[i];
      if(!u)continue;
      glow(ctx,mx,my,18,'#ffaf40cc',a*u);
      glow(ctx,mx,my,7,'#ffffdb',a*u);
    }
    const end=Math.floor(120*k);
    ctx.globalCompositeOperation='lighter';
    for(let i=0;i<=end;i++){
      const u=i/120,[sx,sy]=path(u);
      if(u>.51&&u<.72&&sx<35)continue;
      const dim=1-clamp((k-u)*6),r=.48+dim*.48;
      ctx.globalAlpha=a*(.36+.5*dim);ctx.fillStyle='#ffc864';
      ctx.beginPath();ctx.arc(sx,sy,r,0,TAU);ctx.fill();
    }
    const [mx,my]=path(k);
    glow(ctx,mx,my,9,'#ffd062',a);
    glow(ctx,mx,my,3,'#fff5db',a);
    ctx.restore();
  }
  function seaDoor(s,ctx,p,x,y){
    const h=p.height,k=p.aperture,t=s.time;
    if(k<=0)return;
    ctx.save();ctx.translate(x,y);
    ctx.save();ctx.scale(1,.28);
    const shadow=ctx.createRadialGradient(0,0,2,0,0,h*.53);
    shadow.addColorStop(0,'#191009c9');shadow.addColorStop(.7,'#2c1f176a');shadow.addColorStop(1,'#28190500');
    ctx.fillStyle=shadow;ctx.globalAlpha=k;ctx.fillRect(-h,-h,2*h,2*h);
    glow(ctx,-h*.05,0,h*.53,'#ffdc927d',k);
    ctx.restore();
    // Keep the stone piers planted and reveal the sea only through the arch.
    // A sliver of reflected sunset travels down onto the floor of the dig.
    ctx.save();ctx.scale(h,h);
    ctx.globalAlpha=k;
    ctx.beginPath();ctx.moveTo(-.171,-.113);ctx.lineTo(-.171,-.555);
    ctx.quadraticCurveTo(-.171,-.70,0,-.774);
    ctx.quadraticCurveTo(.171,-.70,.171,-.555);
    ctx.lineTo(.171,-.113);ctx.closePath();ctx.clip();
    if(s.sea)ctx.drawImage(s.sea,-.236,-.778,.444,.666);
    else{
      const coast=ctx.createLinearGradient(0,-.774,0,-.04);
      for(const [u,c] of [[0,'#2f3846'],[.37,'#ffce76'],[.38,'#2d7678'],[1,'#072835']])coast.addColorStop(u,c);
      ctx.fillStyle=coast;ctx.fillRect(-.2,-.78,.4,.75);
    }
    ctx.globalCompositeOperation='lighter';ctx.fillStyle='#ffce8e';
    for(let i=0;i<52;i++){
      const u=noise(i),swell=s.reduced?.45:.5+.5*Math.cos(5*t+18*u+i);
      ctx.globalAlpha=k*swell*.4;ctx.fillRect(.064+(noise(i+47)-.6)*(.042+u*.2),-.52+.265*u,.011+.019*noise(8+i),.0024);
    }
    ctx.restore();
    // Project the edge of the submerged step onto the courtyard.
    ctx.save();ctx.scale(h,h);ctx.globalAlpha=k;
    const step=ctx.createLinearGradient(0,-.114,0,.027);
    for(const [u,color] of [[0,'#35302d'],[.24,'#ae8f6a'],[.28,'#48392c'],[.45,'#524033'],[.5,'#caa777'],[1,'#87654400']])step.addColorStop(u,color);
    ctx.fillStyle=step;ctx.beginPath();ctx.moveTo(-.19,-.117);ctx.lineTo(.19,-.117);
    ctx.lineTo(.26,.027);ctx.lineTo(-.26,.027);ctx.closePath();ctx.fill();
    for(let i=0;i<32;i++){
      ctx.globalAlpha=k*noise(14+i)*.65;ctx.fillStyle=i%2?'#f4dfae':'#48311e';
      ctx.fillRect((noise(i+44)-.56)*.36,-.108+noise(35+i)*.10,.014+noise(i)*.03,.0019);
    }
    ctx.restore();
    art(ctx,'props',12,0,-h*.5,h,k);
    glow(ctx,h*.05,-h*.51,h*.22,'#ffc1647d',k*k);
    ctx.restore();
  }
  function glassMemory(s,ctx,x,y){
    if(s.time<8.7||s.reduced)return;
    const light=smooth((s.time-8.9)/1.2)*(1-smooth((s.time-17.65)/1.46));
    const img=s.picture;
    ctx.save();ctx.translate(x,y);
    if(img?.naturalWidth&&light>0){
      // The reflected portrait is a detail of the same bakery painting
      // that fills the screen between the two views of the mirror.
      ctx.save();ctx.beginPath();
      ctx.moveTo(-7,-65);ctx.quadraticCurveTo(0,-84,9,-66);
      ctx.lineTo(8,-25);ctx.quadraticCurveTo(1,-9,-7,-22);ctx.closePath();ctx.clip();
      const u=img.naturalWidth/1672,v=img.naturalHeight/941;
      ctx.globalAlpha=.9*light;
      ctx.drawImage(img,932*u,102*v,272*u,839*v,-9,-76,19,62);
      ctx.restore();
      glow(ctx,0,-48,22,'#ffe7c233',light);
    }
    if(s.edran){
      ctx.save();ctx.translate(-39,5);ctx.scale(1,.38);
      const shade=ctx.createRadialGradient(0,0,0,0,0,19);
      shade.addColorStop(0,'#110b19b8');shade.addColorStop(.55,'#10081a74');shade.addColorStop(1,'#170b2200');
      ctx.fillStyle=shade;ctx.fillRect(-19,-19,38,38);ctx.restore();
      ctx.drawImage(s.edran,-61,-74,55,82.5);
      glow(ctx,-8,-65,9,'#ffc984ad',light*.7);
      glow(ctx,-37,-60,18,'#ffc27766',light*.52);
      // Flecks of gold hang in the air after her reflection is gone.
      for(let i=0;i<34;i++){
        const u=(noise(i+3)+s.time*.14)%1;
        ctx.globalAlpha=.81*(.48+.52*light)*Math.sin(u*Math.PI);
        ctx.fillStyle=i%3?'#ffcf70':'#feffea';
        const size=.18+.45*noise(i+7);
        ctx.fillRect(-36+noise(i+135)*64+Math.sin(u*5+i)*5,-21-u*81,size,size);
      }
    }
    ctx.restore();
  }
  // A table insert, separate from the little book passed between the actors.
  // All marks are sampled from scene time, including the ink and the lamplight.
  function ledgerInsert(s,ctx,W,H){
    const t=s.time,k=progress(s,'southernRoute'),narrow=W/H<1.4;
    const size=Math.min(W/(narrow?995:1170),Math.max(H/815,Math.min(H/730,W/1668)));
    const room=Math.max(0,836-W/(2*size)-1);
    const cx=s.reduced||narrow?836:U.clamp(lerp(779,900,smooth((t-8.5)/4.5)),836-room,836+room);
    ctx.save();ctx.fillStyle='#170e0b';ctx.fillRect(0,0,W,H);
    ctx.translate(W*.5-size*cx,H*.449-size*402);ctx.scale(size,size);
    ctx.drawImage(s.ledger,0,0,1672,941);
    glow(ctx,145,147,307,'#fb942c55',s.reduced?.55:.52+.08*Math.sin(t*4)+.04*Math.sin(t*9));
    ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.globalCompositeOperation='multiply';ctx.fillStyle='#4e321e';
    ctx.font='bold 31px Georgia';ctx.fillText('WAGON   VI',588,170);
    ctx.font='italic 31px Georgia';ctx.fillText('For the wounded',588,218);
    ctx.strokeStyle='#754b2e';ctx.lineWidth=1.5;
    for(const y of [186,238,470]){
      ctx.beginPath();ctx.moveTo(427,y);ctx.lineTo(752,y-3);ctx.stroke();
    }
    ctx.font='italic 36px Georgia';
    for(const [i,name] of ['Halla','Sten','Enid','Tomas'].entries()){
      const y=288+i*51;
      ctx.save();ctx.translate(578,y);ctx.rotate((noise(i+1)-.58)*.075);
      ctx.fillStyle='#392719';ctx.fillText(name,0,0);
      ctx.strokeStyle='#652117';ctx.lineWidth=4;ctx.lineCap='round';
      const q=62+noise(i*3)*24;
      ctx.beginPath();ctx.moveTo(-q,-3);ctx.quadraticCurveTo(-12,-9,q,-24);ctx.stroke();
      ctx.globalAlpha=.72;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(-q-9,-10);ctx.lineTo(q+3,-19);ctx.stroke();ctx.restore();
    }
    ctx.save();ctx.translate(592,548);ctx.rotate(-.056);
    ctx.fillStyle='#792414';ctx.globalAlpha=.36+.64*smooth((t-7.1)/1.4);
    ctx.font='bold italic 45px Georgia';ctx.fillText('Embershards',0,0);
    ctx.strokeStyle='#8b2816';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-144,10);ctx.quadraticCurveTo(-24,6,138,14);ctx.stroke();ctx.restore();
    // Surveyor's hatching, peaks and shoreline on the facing page.
    ctx.strokeStyle='#6a4327';ctx.lineWidth=1.9;ctx.globalAlpha=.74;
    for(let i=0;i<25;i++){
      const x=897+noise(130+i)*284,y=229+noise(160+i)*96,r=10+noise(i)*14;
      if(x<1010&&y>242)continue;
      ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x,y-r*1.3);ctx.lineTo(x+r,y-1);
      ctx.moveTo(x,y-r);ctx.lineTo(x+r*.5,y-3);ctx.stroke();
    }
    for(let i=0;i<7;i++){
      ctx.beginPath();ctx.moveTo(890,451+i*11);ctx.bezierCurveTo(964,419+i*10,1080,503+i*10,1239,417+i*11);ctx.stroke();
    }
    ctx.globalAlpha=1;
    const road=[[953,205],[977,251],[955,295],[1024,325],[1054,379],[1108,396],[1146,451]];
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#921e14';ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(...road[0]);
    for(let i=1;i<road.length;i++){
      const u=clamp(k*(road.length-1)-i+1),[ax,ay]=road[i-1],[bx,by]=road[i];
      ctx.lineTo(lerp(ax,bx,u),lerp(ay,by,u));if(u<1)break;
    }
    ctx.stroke();ctx.fillStyle='#362719';ctx.font='bold 35px Georgia';ctx.fillText('Frosthaven',993,175);
    ctx.fillRect(944,196,18,18);
    ctx.globalAlpha=smooth((k-.7)/.3);ctx.fillStyle='#214846';
    ctx.beginPath();ctx.arc(1146,451,12,0,TAU);ctx.fill();
    ctx.font='bold italic 41px Georgia';ctx.fillText('Greywater',1070,562);
    if(W/size>1672){
      ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
      const shade=ctx.createLinearGradient(0,0,1672,0);
      for(const [x,col] of [[0,'#170e0b'],[.065,'#170e0b00'],[.935,'#170e0b00'],[1,'#170e0b']])shade.addColorStop(x,col);
      ctx.fillStyle=shade;ctx.fillRect(0,0,1672,941);
    }
    ctx.restore();
  }
  function ledgerRoute(ctx,x,y,k){
    // Use the book's right-hand page. The waystone shares the route's final blue light.
    ctx.save();ctx.translate(x,y);ctx.rotate(-.19);
    const points=[[6,-20],[12,-13],[10,-6],[19,0],[15,9],[22,15]];
    ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=1.7;ctx.strokeStyle='#873321';
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++){
      const part=clamp(k*(points.length-1)-i+1),[a,b]=points[i-1],[c,d]=points[i];
      ctx.lineTo(lerp(a,c,part),lerp(b,d,part));if(part<1)break;
    }
    ctx.stroke();ctx.font='bold 4.7px Georgia';ctx.fillStyle='#372719';ctx.fillText('Frosthaven',1,-23);
    ctx.fillRect(4.6,-21.5,3,3);
    if(k>.82){ctx.globalAlpha=smooth((k-.82)/.18);ctx.fillStyle='#254b51';ctx.beginPath();ctx.arc(22,15,2.4,0,TAU);ctx.fill();ctx.fillText('Marsh',15,22);}
    ctx.restore();
  }
  function glow(ctx,x,y,r,color,alpha){
    if(alpha<=0)return;const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'#00000000');ctx.save();ctx.globalAlpha=alpha;ctx.globalCompositeOperation='lighter';ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function ribbon(ctx,points,width,color){
    ctx.beginPath();
    for(const side of [1,-1])for(let n=0;n<points.length;n++){
      const i=side===1?n:points.length-1-n,p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy)||1,w=width*(1-i/points.length*.87);
      const x=p.x-dy/length*w*side,y=p.y+dx/length*w*side;
      n===0&&side===1?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function crack(ctx,x,y,index,k,age){
    const angle=index*2.399,r=150*k*(.65+noise(index)*.6),points=[{x,y}];
    for(let j=1;j<=8;j++){const d=r*j/8,off=(noise(index*11+j)-.5)*17;points.push({x:x+Math.cos(angle)*d+off,y:y+Math.sin(angle)*d*.43+off*.3});}
    ribbon(ctx,points,2.3,'#312423');ribbon(ctx,points,1.25,'#0b080b');
    ctx.save();ctx.globalAlpha=.68*(1-smooth((age-3)/10)*.7);ribbon(ctx,points,.35,'#ddb687');ctx.restore();
    for(const j of [3,6]){const p=points[j],turn=angle+(noise(index+j)>.5?1:-1)*.7,len=r*(.15+noise(index*4+j)*.1),branch=[p,{x:p.x+Math.cos(turn)*len*.45,y:p.y+Math.sin(turn)*len*.2},{x:p.x+Math.cos(turn)*len,y:p.y+Math.sin(turn)*len*.43}];ribbon(ctx,branch,.7,'#160f13');}
  }
  function tornSky(ctx,W,H,t,reduced){
    // A cloud shelf establishes the depth of the scar above the live road.
    const haze=ctx.createLinearGradient(0,0,0,H*.43);haze.addColorStop(0,'#151c2aee');haze.addColorStop(.45,'#354456aa');haze.addColorStop(1,'#75829200');ctx.fillStyle=haze;ctx.fillRect(0,0,W,H*.43);
    for(let i=0;i<7;i++){const x=W*(i/6+.025*Math.sin(i*2.7)),y=H*(.07+noise(i+410)*.07),r=W*.19,cloud=ctx.createRadialGradient(x,y,0,x,y,r);cloud.addColorStop(0,'#afbdce33');cloud.addColorStop(1,'#b6bdcb00');ctx.fillStyle=cloud;ctx.fillRect(x-r,y-r,r*2,r*2);}
    const points=[];for(let i=0;i<35;i++){const u=i/34;points.push({x:W*(.13+.73*u),y:H*(.16+.017*Math.sin(u*10)+.006*(noise(i+900)-.5))+(reduced?0:Math.sin(t*.15+u*2)*.4)});}
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    for(const [width,color]of [[H*.035,'#84789512'],[H*.018,'#b6aac21c'],[H*.008,'#bfc5d650']]){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
    // A torn opening has separate, irregular edges and visible depth inside it.
    // Both ends taper into the cloud; it must read as a wound rather than a line.
    const edges=[[],[]];
    points.forEach((p,i)=>{const u=i/(points.length-1),a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1;
      for(let side=0;side<2;side++){const w=H*(.007+.009*noise(i+side*61+1210))*Math.pow(Math.sin(u*Math.PI),.45)*(side?1:-1);edges[side].push({x:p.x-dy/len*w,y:p.y+dx/len*w});}
    });
    ctx.beginPath();[...edges[0],...edges[1].slice().reverse()].forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();
    const depth=ctx.createLinearGradient(0,H*.14,0,H*.19);depth.addColorStop(0,'#382640');depth.addColorStop(.5,'#050710');depth.addColorStop(1,'#252438');ctx.fillStyle=depth;ctx.fill();
    ctx.save();ctx.clip();for(let i=0;i<18;i++){const p=points[2+i*29/18|0];ctx.fillStyle='#c8b9d655';ctx.fillRect(p.x,p.y+(noise(i+1320)-.5)*H*.012,1.1,1.1);}ctx.restore();
    for(const edge of edges){ctx.beginPath();edge.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='#d1c6db88';ctx.lineWidth=H*.0014;ctx.stroke();}
    for(let i=5;i<30;i+=7){const p=points[i],dir=i%2?1:-1,branch=[p,{x:p.x+W*.008,y:p.y+H*.018*dir},{x:p.x-W*.012,y:p.y+H*.032*dir},{x:p.x-W*.006,y:p.y+H*.056*dir}];ribbon(ctx,branch,H*.0019,'#191529aa');}
    ctx.restore();
  }
  function ground(s,ctx,cam){
    const g=s.stage;if(!g)return;const t=s.time,visual=s.d.visual,q=screen(g.named.core,cam),f=screen(g.focus,cam);
    ctx.save();
    if(g.id==='main'&&visual==='destroy'&&t>=contact(s,'shatter',14)){for(let i=0;i<7;i++)crack(ctx,q.x,q.y+36,i,progress(s,'fissures'),g.core.breakAge);}
    if(g.id==='main'&&visual==='seal'){
      const k=progress(s,'wardTrace');ctx.strokeStyle='#e3d4a1';ctx.lineWidth=1.4;ctx.globalAlpha=.7;
      for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(q.x,q.y+36,32+i*17,16+i*8.5,0,0,TAU*k);ctx.stroke();}
      for(let i=0;i<8;i++){const a=i*TAU/8;art(ctx,'props',7,q.x+Math.cos(a)*66,q.y+36+Math.sin(a)*33,10,smooth((t-5-i*.5)/2));}
    }
    if(g.id==='vault'){
      const v=screen(g.guardian,cam),k=progress(s,'encroachingShadow'),tip={x:lerp(f.x,v.x,k),y:lerp(f.y,v.y,k)};
      ctx.fillStyle='#100719';ctx.globalAlpha=.76*k;ctx.beginPath();ctx.moveTo(f.x-4,f.y);ctx.quadraticCurveTo(tip.x-20,tip.y+13,tip.x+4,tip.y+2);ctx.quadraticCurveTo(tip.x-6,tip.y-4,f.x+3,f.y);ctx.fill();
    }
    if(visual==='give'||s.d.id==='vethriss'){
      const v=g.warden||g.wounded;
      if(v){
        const p=screen(v.base,cam),k=progress(s,'unevenShadow');
        ctx.save();ctx.translate(p.x,p.y+3);ctx.transform(1,0,lerp(.36,-1.28,k),.28,0,0);
        ctx.filter='brightness(0)';ctx.globalAlpha=(visual==='give'?smooth(t/1.5):1)*(.25+.51*k);
        if(g.wounded&&k<1)art(ctx,'warden',7,0,0,47,1-k,true);
        art(ctx,'warden',0,0,0,93,g.wounded?k:1,true);ctx.restore();
      }
    }
    if(visual==='quieting'){
      const p=screen(g.named.water,cam);
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(1,.51);
      const water=ctx.createRadialGradient(0,0,0,0,0,117);
      water.addColorStop(0,'#02192190');water.addColorStop(.74,'#0b323836');water.addColorStop(1,'#16414b00');
      ctx.fillStyle=water;ctx.fillRect(-118,-118,236,236);ctx.restore();
      for(const v of g.walkers){
        if(v.submerge<=0||v.submerge>=1)continue;
        const pos=screen(v,cam),depth=v.submerge;
        ctx.save();ctx.translate(pos.x,pos.y);
        for(let j=0;j<3;j++){
          const u=(depth*2+j/3)%1,r=10+u*22;
          ctx.strokeStyle='#9bc9c6';ctx.globalAlpha=.55*(1-u)*Math.sin(Math.PI*depth);
          ctx.lineWidth=.82;ctx.beginPath();ctx.ellipse(0,0,r,r*.32,0,.2+j,5.8+j);ctx.stroke();
        }
        ctx.restore();
      }
      if(activeEffect(s,'lastRipple')){
        const q=screen(g.named.lastRipple,cam),k=progress(s,'lastRipple');
        ctx.strokeStyle='#a0c4c0';ctx.globalAlpha=.66*(1-k);ctx.lineWidth=.95;
        ctx.beginPath();ctx.ellipse(q.x,q.y,9+34*k,3+10*k,0,0,TAU);ctx.stroke();
      }
    }
    if(visual==='rescue'&&t>=1.8)for(let i=0;i<3;i++)art(ctx,'props',10,f.x+(i-1)*18,f.y+4,15,smooth((t-1.8)/.3),false,i*.8);
    ctx.restore();
  }
  function atmosphere(s,ctx,cam,W,H){
    const g=s.stage;if(!g)return;const t=s.time,d=s.d,q=screen(g.named.core,cam);ctx.save();
    if(g.id==='main'&&['destroy','core','seal','give','shard','portal'].includes(d.visual)){
      const breakFade=d.visual==='destroy'?1-smooth((t-14)/2):1;
      const light=g.core?screen(g.core,cam):q;
      glow(ctx,light.x,light.y,86,'#f6c47766',.6*breakFade*(g.core?.alpha??1));
      if(d.visual==='destroy'&&activeEffect(s,'coreRelease')){
        const age=t-effect(s,'coreRelease').from;glow(ctx,q.x,q.y,40+age*110,'#ffe8b888',(1-smooth(age/3))*(s.reduced?.12:.8));
        ctx.strokeStyle='#edd6a577';ctx.lineWidth=2*(1-smooth(age/2));if(!s.reduced&&age<2){ctx.beginPath();ctx.ellipse(q.x,q.y+36,age*145,age*72,0,0,TAU);ctx.stroke();}
      }
    }
    if(g.id==='main'&&d.visual==='seal'&&t>=13){const box=screen(g.named.sealCase,cam);art(ctx,'props',t<17?8:9,box.x,box.y,85,progress(s,'enclosure'));}
    if(d.boss&&g.focusActor){
      const chest=target(g,'bossChest'),p=screen(chest,cam);
      if(d.boss==='korvath'&&t>=4){
        const h=screen(g.named.fireHilt,cam),edge=screen(g.named.fireEdge,cam),k=progress(s,'oathfire');
        ctx.save();ctx.strokeStyle='#ffb65e';ctx.globalAlpha=.8;ctx.lineWidth=1.8;ctx.beginPath();ctx.moveTo(h.x,h.y);ctx.lineTo(edge.x,edge.y);ctx.stroke();ctx.restore();
        glow(ctx,edge.x,edge.y,28,'#ff9d40aa',k);
        if(!s.reduced)for(let i=0;i<6;i++){const rise=(t*13+i*4)%24;ctx.fillStyle='#edb36e';ctx.globalAlpha=.5*(1-rise/24)*k;ctx.fillRect(edge.x+(noise(i)-.5)*12,edge.y-rise,1,2);}
      }
      if(['mire_mother','azram','malthoron'].includes(d.boss)){
        const pull=progress(s,'chains'),escape=progress(s,'souls'),count=d.boss==='azram'?3:2;
        for(let i=0;i<count;i++){
          const side=i-(count-1)/2,spread=d.boss==='azram'?lerp(69,38,pull):d.boss==='malthoron'?24+escape*63:38;
          const x=p.x+side*spread,y=p.y+(d.boss==='malthoron'?-escape*(24+i*15):d.boss==='azram'?14-23*pull:0)+(s.reduced?0:Math.sin(t*.8+i)*3);
          if(d.boss==='azram'){
            ctx.save();ctx.strokeStyle='#d5b377';ctx.lineWidth=1.4;ctx.setLineDash([2.4,1.2]);ctx.beginPath();ctx.moveTo(p.x+side*9,p.y+10);
            ctx.quadraticCurveTo((p.x+x)/2,(p.y+y)/2+lerp(30,3,pull),x,y);ctx.stroke();ctx.restore();
          }
          if(d.boss==='malthoron')glow(ctx,x,y,17,'#c2a4d577',.7*escape);
          art(ctx,'props',15,x,y,23,.15+escape*.5);
        }
        if(d.boss==='mire_mother'){
          const k=t<5.2?0:.42+.58*progress(s,'chestPulse'),pulse=s.reduced?1:.72+.28*Math.cos((t-5.7)*4);
          glow(ctx,p.x,p.y,38,'#ffbc61cc',k*pulse);art(ctx,'props',0,p.x,p.y,19,k);
        }else glow(ctx,p.x,p.y,37,'#cbbfee55',.65);
      }
    }
    if(d.id==='ledger'&&t>=14){const p=screen(g.named.waystone,cam);glow(ctx,p.x,p.y,65,'#a2dacf55',progress(s,'waystone'));}
    if(!s.reduced&&activeEffect(s,'dust')){
      const origin=d.visual==='destroy'?q:screen(g.focus,cam),count=innerWidth<900?22:48;
      for(let i=0;i<count;i++){const age=d.visual==='destroy'?t-14:(t+i*.31)%6,k=clamp(age/7),x=origin.x+(noise(i)-.5)*(100+k*180),y=origin.y-20-noise(i+60)*80+k*90;ctx.fillStyle=d.visual==='breach'?'#cd8656':'#c4b9a0';ctx.globalAlpha=.32*(1-k);ctx.fillRect(x,y,1+noise(i+4)*2,1+noise(i+9)*2);}
    }
    if(g.id==='home')tornSky(ctx,W,H,t,s.reduced);
    if(g.id==='vault'){ctx.fillStyle='#0b092833';ctx.fillRect(0,0,W,H);}
    if(g.rivals?.length&&!s.reduced&&activeEffect(s,'distantConflict')&&t>=9.4)for(let i=0;i<4;i++){
      const a=g.rivals[i],b=g.rivals[i+4],phase=(t-9.4+i*.13)%2.4/2.4,hit=clamp(1-Math.abs(phase-.49)/.1),p=screen({x:(a.x+b.x)/2,y:(a.y+b.y)/2,lift:30},cam);
      glow(ctx,p.x,p.y,24,i%2?'#c1aff577':'#e88f4477',hit*.7);
      if(hit>0)for(let j=0;j<4;j++){const angle=noise(i*4+j)*TAU,r=(1-hit)*18;ctx.fillStyle=i%2?'#c6bae3':'#efb370';ctx.globalAlpha=hit*.65;ctx.fillRect(p.x+Math.cos(angle)*r,p.y+Math.sin(angle)*r*.7,1,2);}
      ctx.globalAlpha=1;
    }
    if(s.ledger&&d.visual==='ledger'&&t>=5&&t<14)ledgerInsert(s,ctx,W,H);
    // Transitions and exposure are short and leave the acting area readable.
    const fade=!s.reduced&&s.shot.transition==='fade'?1-smooth((t-s.shot.at)/.38):0;
    if(fade>0){ctx.fillStyle='#05080c';ctx.globalAlpha=fade;ctx.fillRect(0,0,W,H);}ctx.restore();
  }
  function hide(s,e){return !!s.stage&&!s.stage.visible.has(e);}
  function architectureAlpha(s,d){
    const g=s.stage;if(!g)return 1;
    // The collected marker is replaced by the hand-held prop or staged portal.
    // Suppress its original draw only; the campaign object remains untouched.
    if(g.id==='main'&&s.d.object&&d.kind==='prop'&&d.pr?.storyId===s.d.object)return 0;
    if(['mon','npc','player','cinematicActor','cinematicProp','minion'].includes(d.kind))return 1;
    let alpha=1;
    if(s.d.visual==='assembly'){
      const p=d.pr||d.sc||d.payload||d;
      const q=Number.isFinite(p.x)?p:Number.isFinite(d.wx)?{x:U.unisoX(d.wx,d.wy),y:U.unisoY(d.wx,d.wy)}:null;
      if(q&&Math.hypot(q.x-g.hero.x,q.y-g.hero.y)>8&&g.islands.length){
        const scenery=d.pr||d.sc;let index=scenery&&g.sceneryIslands.get(scenery);
        if(index==null){
          let best=Infinity;
          for(const [i,r] of g.islands.entries()){const dist=(r.x-q.x)**2+(r.y-q.y)**2;if(dist<best){best=dist;index=i;}}
          if(scenery)g.sceneryIslands.set(scenery,index);
        }
        alpha=g.islandOpacity[index];
      }
    }
    if(s.d.visual==='quieting'&&d.kind==='act2Boundary'){
      // This bank is generated from the map seed. Clear only the branches
      // and rails crossing the actors' path, keeping the rest of the pier.
      const half=d.tree?d.f.sw*d.scale*.4:d.s.length*16+12;
      for(const v of g.sightlines){
        const front=d.d-v.x-v.y,dx=Math.abs(d.cx-U.isoX(v.x,v.y));
        if(front>=-.3&&front<7&&dx<half+18)alpha=Math.min(alpha,.06+.94*smooth((dx-half)/18));
      }
    }
    // Open foreground facades instead of letting a tower cover the acting space.
    if(/wall|cap|prop|scenery|building|pillar|landmark|support|rail|corner/i.test(d.kind)){
      const c=camera(s),camX=U.isoX(c.x,c.y)-innerWidth/c.zoom*c.anchorX;
      if(g.sightlines.some(v=>(v.alpha??v.cinematicAlpha??1)>.1&&d.d>v.x+v.y+.35&&Math.abs(d.sx-(U.isoX(v.x,v.y)-camX))<85&&Math.abs(d.d-v.x-v.y)<8))alpha*=.12;
    }
    return alpha;
  }
  function terrain(s,ctx,m,cam,draw){
    const g=s.stage;
    if(s.d.visual!=='assembly'||!m.cathedral||s.time>=18){draw();return;}
    const solid=new Path2D(),width=ctx.canvas.width/cam.zoom,height=ctx.canvas.height/cam.zoom;
    function polygon(path,points){points.forEach((p,i)=>{const x=U.isoX(p.x,p.y)-cam.x,y=U.isoY(p.x,p.y)-cam.y;i?path.lineTo(x,y):path.moveTo(x,y);});path.closePath();}
    for(const room of m.cathedral.rooms){
      const index=g.islands.findIndex(r=>r.id===room.id),k=room.id==='entry'?1:g.islandOpacity[index];if(k<=0)continue;
      const x=room.x,y=room.y,w=room.w/2+1.5,h=room.h/2+1.5;
      const center=screen(room,cam),rx=(w+h)*U.TW/2,ry=(w+h)*U.TH/2;
      if(center.x+rx<0||center.x-rx>width||center.y+ry<0||center.y-ry>height)continue;
      const shape=k<1?new Path2D():solid;
      polygon(shape,[{x:x-w,y:y-h},{x:x+w,y:y-h},{x:x+w,y:y+h},{x:x-w,y:y+h}]);
      if(k<1){ctx.save();ctx.clip(shape);ctx.globalAlpha*=k;if(!s.reduced)ctx.translate(0,(1-k)*30);draw();ctx.restore();}
    }
    for(const [i,path]of g.bridges.entries()){
      const distance=progress(s,'bridges',i*.7)*path.length;
      for(const {a,b,start,size,ox,oy}of path.segments){
        if(start>=distance)break;
        const end=between(a,b,clamp((distance-start)/size));
        polygon(solid,[{x:a.x-ox,y:a.y-oy},{x:end.x-ox,y:end.y-oy},{x:end.x+ox,y:end.y+oy},{x:a.x+ox,y:a.y+oy}]);
      }
    }
    ctx.save();ctx.clip(solid);draw();ctx.restore();
  }
  return {prepare,update,camera,append,drawActor,drawProp,ground,atmosphere,hide,architectureAlpha,terrain,loadArt,
    get assets(){return assets;},get frameCount(){return frames.size;}};
})();
