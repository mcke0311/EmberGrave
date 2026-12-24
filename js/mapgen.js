/* =========================================================================
   EMBERGRAVE — mapgen.js
   Map construction. The town is hand-laid; wilderness and crypt levels are
   procedurally assembled from a session world seed. Explicit seeds reproduce
   the same geometry; gameplay starts a fresh world on each session.
   ========================================================================= */
"use strict";

const MapGen = (() => {

  const LAYOUT_VERSION = 7;
  const looseProps = new WeakSet();
  const cryptRooms = new WeakMap();
  let planningLayout = true;

  function layoutBands(zoneId, c) {
    if(zoneId==='north_wild')return [{axis:'y',at:32,side:-1,low:0,high:2}];
    if(zoneId==='shardpeak_shrine')return [{axis:'x',at:49,side:1,low:0,high:2},{axis:'x',at:87,side:1,low:2,high:4}];
    if(zoneId==='shard_flats')return [{axis:'y',at:58,side:-1,low:0,high:2}];
    if(zoneId==='tomb_sanctum')return [{axis:'x',at:60,side:-1,low:0,high:2}];
    return c.band?[{axis:'y',at:c.band,side:1,low:0,high:2}]:[];
  }

  // Semantic room identities survive rerolls. Coordinates and links do not.
  // Place large rooms first, keeping entire courts on a single terrace and
  // enough room around them for architecture, thresholds and route shoulders.
  // Cells describe possible neighbours, not tile coordinates. Each expedition
  // deals the side courts again, chooses a spanning tree and opens extra links.
  // No connection can cross another room or skip a story tier.
  // Row-major districts, protected destinations, approach, swappable courts.
  // Fields enter from the west bank. A landing or lens is part of the route
  // graph, so the player has a fresh district to find even on an old save.
  const expeditions = {
    weeping_marsh:['wreck landing reeds graveyard entry hamlet bell procession - pools monastery -','procession monastery','entry hamlet bell','wreck graveyard'],
    drowned_crypt:['entry cloister landing stores aisle reliquary - ossuary nave','nave','entry cloister','reliquary stores'],
    hollow_reeds:['entry fork boats grove island landing - skiff shrine','shrine','entry fork','boats grove'],
    spawn_pools:['entry nursery nest west cistern landing - east brood','brood','entry nursery','west east'],
    ritual_site:['entry stalls side offering gallery landing - threshold basin','basin threshold','entry stalls','offering side'],
    desert_wastes:['overlook survey market - entry caravan crossroads palace - flats tombs sanctum','market tombs palace','entry caravan crossroads','flats sanctum'],
    underground_market:['entry bazaar survey - stores relay_1 - relay_2 relay_0','relay_0 relay_1 relay_2','entry bazaar stores','relay_0 relay_1 relay_2'],
    sand_tombs:['entry burial vault survey engine reliquary - prison -','prison','entry burial engine','vault reliquary'],
    khal_palace:['entry avenue east west audience survey - approach throne','approach throne','entry avenue audience','east west'],
    shard_flats:['entry basin causeway - lowroad quarry - survey overlook','quarry','entry basin','causeway lowroad'],
    tomb_sanctum:['entry procession reliquary survey ossuary vigil - - sovereign','sovereign','entry procession','reliquary ossuary']
  };
  const districts = {
    weeping_marsh:['landing','Netmakers’ quay',0,0,13,10,'stilt_hut'],
    drowned_crypt:['landing','The flooded foundations',0,0,10,15,'cloister'],
    hollow_reeds:['landing','The willow ferry',0,0,15,10,'boat_wreck'],
    spawn_pools:['landing','The dry dock',0,0,11,13,'boat_wreck'],
    ritual_site:['landing','The singers’ quay',0,0,14,11,'ossuary'],
    desert_wastes:['survey','The dry canal',0,0,14,10,'aqueduct','dial'],
    underground_market:['survey','The water exchange',0,0,12,13,'awning','dial'],
    sand_tombs:['survey','The brass calendar',0,0,13,13,'mechanism','dial'],
    khal_palace:['survey','The sluice gallery',0,0,11,15,'columns','dial'],
    shard_flats:['survey','The glassworks',0,0,15,10,'shards','dial'],
    tomb_sanctum:['survey','The counting house',0,0,12,12,'columns','dial']
  };
  function expeditionPlan(zone,source,rows,r){
    const [cells,,road,swap]=expeditions[zone],ids=cells.split(' '),cols=ids.length/3;
    const main=road.split(' '),terminal=source.bossNode,slots=swap.split(' ');
    for(let j=slots.length-1;j>0;j--){
      const a=ids.indexOf(slots[j]),b=ids.indexOf(slots[U.riR(r,0,j)]);
      [ids[a],ids[b]]=[ids[b],ids[a]];
    }
    if(zone==='tomb_sanctum'){
      const j=U.pickR(r,[2,4,5]);[ids[5],ids[j]]=[ids[j],ids[5]];
    }
    if(zone==='shard_flats'){
      // Keep the quarry beyond the high and low roads. The lookout can sit
      // beyond the quarry or reconnect to either road around the outside.
      const k=U.pickR(r,[7,8,8]);[ids[k],ids[8]]=[ids[8],ids[k]];
    }
    rows.push(districts[zone].slice());
    // Reconfigure the approach through either side of the first loop.
    if(cols===3&&!['underground_market','shard_flats','tomb_sanctum'].includes(zone)&&r()<.5){
      [ids[1],ids[3]]=[ids[3],ids[1]];
    }
    // Leave the north face of the throne and basin intact for their arena
    // doors. The party can approach along either wing or from below.
    const flipX=cols===3&&r()<.5,flipY=r()<.5||zone==='khal_palace'||zone==='ritual_site',transpose=cols===3&&r()<.5;
    const positions=new Map(),bands=layoutBands(zone,source).map(b=>({...b,at:42+U.riR(r,-2,2)}));
    for(const n of rows){
      const k=ids.indexOf(n[0]);if(k<0)throw Error('Missing room '+n[0]);
      let x=k%cols,y=Math.floor(k/cols);if(transpose)[x,y]=[y,x];
      if(flipX)x=cols-1-x;if(flipY)y=2-y;
      positions.set(n[0],{x,y});
      const west=cols===4&&n[0]==='entry';
      n[2]=west?n[2]:Math.round(22+x*(source.size-44)/(cols-1))+U.riR(r,-4,4);
      n[3]=Math.round(24+y*(source.size-46)/2)+U.riR(r,-4,4);
      // Keep terrace steps wholly in the channels between courts.
      for(const b of bands){
        const col=b.axis==='x'?x:y;
        n[b.axis==='x'?2:3]=[20,64,106][col]+U.riR(r,-3,3);
      }
    }
    const edges=[],choices=[],joined=new Set(['entry']);
    const link=(a,b,optional=false)=>{edges.push([a,b,optional]);joined.add(b);};
    for(let i=1;i<main.length;i++)link(main[i-1],main[i]);

    for(const [a,p] of positions)for(const [b,q] of positions){
      if(a>=b||Math.abs(p.x-q.x)+Math.abs(p.y-q.y)!==1||a==='entry'||b==='entry')continue;
      if(edges.some(e=>e.includes(a)&&e.includes(b)))continue;
      // Prefer two approaches to the ferry and a long physical return trip
      // from an instrument. Opening the sun road shortens that trip.
      const weight=[a,b].includes('landing')?-.32:[a,b].includes('survey')?.28:0;
      choices.push({a,b,rank:r()+weight});
    }
    choices.sort((a,b)=>a.rank-b.rank);
    while(joined.size<rows.length){
      const i=choices.findIndex(({a,b})=>joined.has(a)!==joined.has(b)&&!(joined.has(terminal)&&(a===terminal||b===terminal)));
      if(i<0)throw Error('Disconnected '+zone);
      const {a,b}=choices.splice(i,1)[0];if(joined.has(a))link(a,b);else link(b,a);
    }
    for(const {a,b} of choices)if(a!==terminal&&b!==terminal&&(edges.length<rows.length||r()<.55))link(a,b,true);
    // A diagonal cut through a vacant corner makes a different return route.
    // Only connect peers or adjacent tiers, never the entry or boss chamber.
    const levels=new Map([['entry',0]]);
    for(const [id,d] of levels)for(const [a,b] of edges){
      const other=a===id?b:b===id?a:null;
      if(other&&!levels.has(other))levels.set(other,d+1);
    }
    const links=[];
    for(const [a,p] of positions)for(const [b,q] of positions){
      if(a>=b||[a,b].some(k=>k==='entry'||k===terminal)||Math.abs(levels.get(a)-levels.get(b))>1)continue;
      if(Math.abs(p.x-q.x)===1&&Math.abs(p.y-q.y)===1)links.push([a,b,true]);
    }
    if(!['desert_wastes','tomb_sanctum','shard_flats'].includes(zone)&&links.length&&(edges.length<rows.length||r()<.72))edges.push(U.pickR(r,links));
    return {...source,planned:true,nodes:rows,layoutBands:bands,edges,branches:[]};
  }

  function checkExpedition(m){
    const plan=expeditions[m.id];if(!plan)return;
    const f=m.act2||m.act3,depth=new Map([['entry',0]]);
    for(const [id,d] of depth)for(const e of f.routes){
      const next=e.from===id?e.to:e.to===id?e.from:null;
      if(next&&!depth.has(next))depth.set(next,d+1);
    }
    if(depth.size!==f.landmarks.length||f.routes.length<depth.size)throw Error('Disconnected or missing loop in '+m.id);
    const goals=plan[1].split(' ').map(id=>f.landmarks.find(n=>n.id===id));
    // Cut the finished floor at each intermediate tier. Crossing corridors,
    // extra door aprons and neighbouring courts can otherwise bypass the graph.
    for(const tier of [1,2]){
      const closed=new Uint8Array(m.w*m.h);
      for(const n of f.landmarks)if(depth.get(n.id)===tier)
        protectRect(m,closed,{x0:n.x-n.rx,y0:n.y-n.ry,x1:n.x+n.rx,y1:n.y+n.ry},1);
      const start=m.spawns.default,q=[(start.x|0)+(start.y|0)*m.w],seen=new Uint8Array(closed.length);
      seen[q[0]]=1;
      for(let k=0;k<q.length;k++){
        const i=q[k],x=i%m.w,y=i/m.w|0;
        for(const j of [i-1,i+1,i-m.w,i+m.w]){
          if(j<0||j>=seen.length||closed[j]||seen[j]||Math.abs(j%m.w-x)>1||!walkable(m,j%m.w+.5,(j/m.w|0)+.5))continue;
          seen[j]=1;q.push(j);
        }
      }
      for(const n of goals){
        const points=[n,n.exit,n.entrance,m.arenaEntrance?.approach];
        if(depth.get(n.id)<3||points.some(p=>p&&seen[(p.x|0)+(p.y|0)*m.w]))throw Error('Shortcut to '+m.id+'/'+n.id);
      }
    }
    f.depth=Object.fromEntries(depth);
  }
  function planComposition(zoneId, seed, source) {
    if(!planningLayout&&!expeditions[zoneId])return source;
    const r=U.rng(seed^U.hash('layout:'+zoneId)),size=source.size;
    const oldBands=layoutBands(zoneId,source),bandJitter=zoneId==='shardpeak_shrine'?1:3,bands=oldBands.map(b=>({...b,at:b.at+U.riR(r,-bandJitter,bandJitter)}));
    const bossId=source.bossNode||(zoneId==='throne'?'boss':source.cathedral?'sanctuary':null);
    const rows=source.nodes.map(row=>{
      const n=row.slice(),fixed=n[0]==='entry'||n[0]===bossId;
      if(!fixed){const min=source.cathedral?6:9;n[4]=Math.max(min,n[4]+U.riR(r,-1,1));n[5]=Math.max(min,n[5]+U.riR(r,-1,1));}
      return n;
    });
    if(expeditions[zoneId])return expeditionPlan(zoneId,source,rows,r);
    // Keep the guarded crossing direct and the sheltered fork around the ridge.
    // Mirror the pass and move its courts each expedition without rewiring that choice.
    if(zoneId==='shardpeak_shrine'){
      const mirror=r()<.5,offset=U.riR(r,-6,6);
      for(const node of rows){
        node[2]+=U.riR(r,-3,3);
        node[3]=U.clamp((mirror?size-node[3]:node[3])+offset+U.riR(r,-3,3),node[5]+7,size-node[5]-8);
      }
      const overlookLoop=r()<.33;
      const edges=overlookLoop?[...source.edges,['lee','cache',true],['cache','summit',true]]:source.edges;
      return {...source,nodes:rows,edges,branches:overlookLoop?[]:source.branches,layoutBands:bands,planned:true};
    }
    const placed=[],positions=new Map();
    const ordered=rows.slice().sort((a,b)=>a[0]==='entry'?-1:b[0]==='entry'?1:a[0]===bossId?-1:b[0]===bossId?1:(b[4]*b[5]-a[4]*a[5]));
    for(const row of ordered){
      const [id,,oldX,oldY,rx,ry]=row,pad=source.outdoor?3:source.compact?-5:1;
      let loX=rx+pad+4,hiX=size-rx-pad-5,loY=ry+pad+5,hiY=size-ry-pad-6;
      for(let k=0;k<bands.length;k++){
        const old=oldBands[k],b=bands[k],oldCoord=old.axis==='x'?oldX:oldY,rad=old.axis==='x'?rx:ry;
        const high=(oldCoord-old.at)*old.side>=0,positive=high?b.side>0:b.side<0;
        if(b.axis==='x'){if(positive)loX=Math.max(loX,b.at+rad+2);else hiX=Math.min(hiX,b.at-rad-2);}
        else{if(positive)loY=Math.max(loY,b.at+rad+2);else hiY=Math.min(hiY,b.at-rad-2);}
      }
      // West-edge hub passages retain their direction. Dungeon arrivals vary
      // among corners, keeping enough travel between progression landmarks.
      const edgeEntry=id==='entry'&&['north_wild','weeping_marsh','desert_wastes'].includes(zoneId);
      if(edgeEntry)loX=hiX=oldX;
      else if(id==='entry'){
        // Vary the entrance corner while retaining a substantial journey across
        // the dungeon. A central arrival makes every objective a short detour.
        loX=Math.max(loX,rx+5);hiX=Math.min(hiX,size-rx-5);
        loY=Math.max(loY,ry+10);hiY=Math.min(hiY,size-ry-6);
        const x=r()<.5?loX:hiX,y=r()<.5?loY:hiY;loX=hiX=x;loY=hiY=y;
      }
      if(loX>hiX||loY>hiY)throw Error('Layout terrace is too small: '+zoneId+'/'+id);
      let point=null;
      for(let attempt=0;attempt<700&&!point;attempt++){
        const x=U.riR(r,loX,hiX),y=U.riR(r,loY,hiY);
        if(placed.some(p=>Math.abs(x-p.x)<rx+p.rx+pad+1&&Math.abs(y-p.y)<ry+p.ry+pad+1))continue;
        const entry=positions.get('entry');
        if(id===bossId&&entry&&Math.hypot(x-entry.x,y-entry.y)<size*.43)continue;
        point={id,x,y,rx,ry};
      }
      if(!point)throw Error('Cannot pack layout rooms: '+zoneId+'/'+id);
      placed.push(point);positions.set(id,point);row[2]=point.x;row[3]=point.y;
    }
    // A randomized distance-weighted spanning tree guarantees connectivity.
    // Boss courts have a dedicated approach; optional shortcuts join the rest
    // of the graph instead of turning the combat floor into a thoroughfare.
    const approach=({shattered_temple:'vigil',ritual_site:'threshold',khal_palace:'approach',throne:'causeway',cathedral1:'nave',cathedral2:'bastion'})[zoneId];
    const terminal=approach&&bossId,main=rows.filter(n=>!terminal||n[0]!==bossId),edges=[],joined=new Set(['entry']);
    const pairKey=(a,b)=>[a,b].sort().join(':');
    const keys=new Set(),add=(a,b,optional=false)=>{const key=pairKey(a,b);if(a!==b&&!keys.has(key)){keys.add(key);edges.push([a,b,optional]);}};
    while(joined.size<main.length){
      const choices=[];
      for(const a of main)if(joined.has(a[0]))for(const b of main)if(!joined.has(b[0]))
        choices.push({a:a[0],b:b[0],score:Math.hypot(a[2]-b[2],a[3]-b[3])*(.65+r()*.9)});
      choices.sort((a,b)=>a.score-b.score);const best=choices[0];add(best.a,best.b);joined.add(best.b);
    }
    if(terminal)add(approach,bossId);
    const extras=[];
    for(let i=0;i<main.length;i++)for(let j=i+1;j<main.length;j++){
      const a=main[i],b=main[j];if(!keys.has(pairKey(a[0],b[0])))extras.push({a:a[0],b:b[0],score:Math.hypot(a[2]-b[2],a[3]-b[3])*(.55+r())});
    }
    extras.sort((a,b)=>a.score-b.score);
    const count=Math.max(2,Math.round(rows.length*.3)+U.riR(r,0,1));
    for(const edge of extras.slice(0,count))add(edge.a,edge.b,true);
    return {...source,nodes:rows,edges,branches:[],planned:true,layoutBands:bands,...(source.band?{band:bands[0].at}:{})};
  }

  /* World scale: explorable maps (wilds / fields / forest / crypts) are this many times
     bigger per side, so 4× the play area at SIZE_MUL=2. Hand-laid hubs (town/camps) are
     unaffected. Content density is scaled per generator from AREA_MUL so big maps stay full. */
  const SIZE_MUL = 2;
  const AREA_MUL = SIZE_MUL * SIZE_MUL;                 // prop/decor density multiplier (×4)
  const MOB_MUL = Math.min(AREA_MUL, 2.75);             // monster density (capped for perf on huge maps)
  const sz = n => Math.round(n * SIZE_MUL);             // scale a base dimension
  const dn = (n, mul) => Math.max(1, Math.round(n * (mul === undefined ? AREA_MUL : mul)));  // scale a count

  function blank(zoneId, w, h) {
    const zone = DATA.ZONES[zoneId];
    return {
      id: zoneId, zone, w, h,
      floor: new Uint8Array(w * h),
      walls: new Uint8Array(w * h),      // 1 = solid wall block
      blocked: new Uint8Array(w * h),    // walls + blocking props
      hazard: new Uint8Array(w * h),     // terrain-hazard code per tile (0=none -> DATA.HAZARDS). NEVER serialized.
      elev: new Uint8Array(w * h),       // terrain HEIGHT per tile (0=ground). NEVER serialized.
      explored: new Uint8Array(w * h),
      props: [], npcs: [], monsterSpawns: [], exits: [], lights: [], chimneys: [],
      spawns: {}, shrine: null, rain: false,
      minimapBase: null,
    };
  }
  const idx = (m, x, y) => x + y * m.w;
  function setWall(m, x, y, v) { if (x < 0 || y < 0 || x >= m.w || y >= m.h) return; m.walls[idx(m, x, y)] = v; m.blocked[idx(m, x, y)] = v; }
  function isWall(m, x, y) { return x < 0 || y < 0 || x >= m.w || y >= m.h ? 1 : m.walls[idx(m, x, y)]; }
  function block(m, x, y) { if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.blocked[idx(m, x, y)] = 1; }
  function setHaz(m, x, y, code) { if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.hazard[idx(m, x, y)] = code; }
  function setElev(m, x, y, v) { if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.elev[idx(m, x, y)] = v; }
  const elevAt = (m, x, y, surfaceId) => {if(m.layers)m=TerrainLayers.view(m,surfaceId);return (x < 0 || y < 0 || x >= m.w || y >= m.h) ? 0 : m.elev[idx(m, x, y)];};
  /* may an entity step from tile a to tile b? blocked-aware AND height-aware (climb/descend <=1). */
  function canStep(m, ax, ay, bx, by, surfaceId) {
    if(m.layers)m=TerrainLayers.view(m,surfaceId);
    return walkable(m,bx,by) && (m.surfaceVersion ? TerrainSurface.connected(m,Math.floor(ax),Math.floor(ay),Math.floor(bx),Math.floor(by)) : Math.abs(elevAt(m,ax|0,ay|0)-elevAt(m,bx|0,by|0))<=1);
  }
  function walkable(m, x, y, surfaceId) { if(m.layers)m=TerrainLayers.view(m,surfaceId); x |= 0; y |= 0; return x >= 0 && y >= 0 && x < m.w && y < m.h && !m.blocked[idx(m, x, y)]; }

  function addProp(m, type, x, y, opts) {
    const p = Object.assign({ type, x, y, seed: ((x * 31 + y * 17) | 0), blocks: true }, opts || {});
    m.props.push(p);
    if (p.blocks) block(m, x | 0, y | 0);
    return p;
  }
  function addLight(m, x, y, r, color, flicker) { m.lights.push({ x, y, r, color: color || "#ff9c50", flicker: flicker !== false }); }

  // Keep the original rolls, blockers and save identities during layout planning.
  // Once quests and encounters have their places, arrange just these loose objects.
  function addLooseProp(m, type, x, y, options) {
    const prop = addProp(m, type, x, y, options);
    looseProps.add(prop);
    return prop;
  }

  /* keep every arrival/spawn tile (and its neighbors) free of TRAPPING decor,
     so a randomly-placed brazier/urn can never box the player in on entry.
     Interactables (shrines, forge, storage, the board) are MEANT to sit beside
     spawns — never remove them, and never carve their tile open (so the player
     stands next to them and clicks, rather than walking onto them). */
  function clearSpawns(m) {
    const pts = Object.values(m.spawns || {});
    if (m.shrine) pts.push(m.shrine);
    for (const sp of pts) {
      if (!sp) continue;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const tx = (sp.x | 0) + ox, ty = (sp.y | 0) + oy;
        if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) continue;
        m.hazard[idx(m, tx, ty)] = 0;                     // never strand an arrival tile on a hazard
        if(!m.frontier&&!m.composition)m.elev[idx(m, tx, ty)] = 0; // authored arrivals retain their connected terrace height
        if (m.walls[idx(m, tx, ty)]) continue;            // never carve actual walls open
        if (m.buildings?.some(b => (b.footprints||[b.footprint]).some(a=>a&&tx>=a.x0&&tx<a.x1&&ty>=a.y0&&ty<a.y1))) continue;
        let interactable = false;
        for (let i = m.props.length - 1; i >= 0; i--) {
          const pr = m.props[i];
          if ((pr.x | 0) !== tx || (pr.y | 0) !== ty || !pr.blocks) continue;
          if (pr.interact) { interactable = true; continue; }  // KEEP shrine/forge/storage/board
          m.props.splice(i, 1);                                // clear incidental decor only
        }
        if (!interactable) {
          m.blocked[idx(m, tx, ty)] = 0;
          if(m.act2)m.act2.water[idx(m,tx,ty)]=0;
        }
      }
    }
  }

  function bakeMinimap(m) {
    clearSpawns(m);   // ensure no spawn tile is blocked before we finalize the map
    if(globalThis.COOP_WORKER)return;
    const c = document.createElement("canvas");
    c.width = m.w; c.height = m.h;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(m.w, m.h);
    const cinders=DATA.CINDERS.whispers[m.id];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const i = idx(m, x, y) * 4;
      if (m.void?.[x+y*m.w]) { img.data.set([13,12,23,255],i); }
      else if(cinders){
        const tile=x+y*m.w,river=m.id==='teeth_river',court=m.id==='mask_court';
        const edge=m.walls[tile]&&((x&&!m.walls[tile-1])||(x+1<m.w&&!m.walls[tile+1])||
          (y&&!m.walls[tile-m.w])||(y+1<m.h&&!m.walls[tile+m.w]));
        const color=edge?(river?[178,74,30]:court?[146,104,157]:[153,103,62]):
          m.walls[tile]?(river?[48,15,12]:[20,13,19]):m.blocked[tile]?[31,23,26]:
          m.hazard[tile]?[222,84,31]:m.floor[tile]>=4?[121,93,68]:
          court?[79,56,86]:m.elev[tile]?[91,70,54]:[75,60,49];
        img.data.set([...color,255],i);
      }
      else if (m.walls[idx(m, x, y)]) { img.data[i] = 120; img.data[i + 1] = 110; img.data[i + 2] = 96; img.data[i + 3] = 255; }
      else if (m.act2) {
        const tile=x+y*m.w,color=m.act2.water[tile]?[20,43,48]:m.blocked[tile]?[98,103,94]:m.floor[tile]>=4?[105,101,79]:[57,65,55];
        img.data.set([...color,255],i);
      } else if (m.settlement) {
        const tile=x+y*m.w, color=m.settlementWater?.[tile]?[24,55,61]:m.blocked[tile]?[112,101,84]:m.floor[tile]===5?[116,110,91]:[47,50,43];
        img.data.set([...color,255],i);
      } else {
        const e = m.elev ? m.elev[idx(m, x, y)] : 0;   // higher terraces read brighter on the map
        img.data[i] = 42 + e * 24; img.data[i + 1] = 40 + e * 22; img.data[i + 2] = 36 + e * 17; img.data[i + 3] = 220;
      }
    }
    ctx.putImageData(img, 0, 0);
    m.minimapBase = c;
  }
  function scatterFloor(m, r) {
    for (let i = 0; i < m.floor.length; i++) m.floor[i] = (r() * 4) | 0;
  }
  /* carve a wandering walkable trail between two points, painting a visible tan
     path (floor=4) along its centre so it reads as a road to the objective.
     OUTDOOR-ONLY (genFields/genWilds callers); genCrypt uses its own carveCorr. */
  function carveTrail(m, r, x0, y0, x1, y1) {
    let px = x0 | 0, py = y0 | 0;
    const tx = U.clamp(x1 | 0, 2, m.w - 3), ty = U.clamp(y1 | 0, 2, m.h - 3);
    let guard = 0;
    while ((px !== tx || py !== ty) && guard++ < 900) {
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) setWall(m, px + ox, py + oy, 0);
      if (!m.walls[idx(m, px, py)]) m.floor[idx(m, px, py)] = 4;   // visible tan path
      const dx = Math.sign(tx - px), dy = Math.sign(ty - py);
      if (dx !== 0 && (dy === 0 || r() < 0.5)) px += dx;
      else if (dy !== 0) py += dy;
      px = U.clamp(px, 2, m.w - 3); py = U.clamp(py, 2, m.h - 3);
    }
    if (!m.walls[idx(m, tx, ty)]) m.floor[idx(m, tx, ty)] = 4;     // paint the terminus too
  }
  /* sizeable open pockets sealed behind dense terrain get a trail carved back to known
     ground (wall-level connectivity; elevation ramps are the elevation carver's job) */
  function connectPockets(m, r, sx, sy, minSize) {
    sx |= 0; sy |= 0;
    if (!walkable(m, sx, sy)) return;
    const seen = new Uint8Array(m.w * m.h), st = [[sx, sy]];
    seen[idx(m, sx, sy)] = 1;
    while (st.length) {
      const c = st.pop();
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c[0] + d[0], ny = c[1] + d[1];
        if (nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1 || seen[idx(m, nx, ny)] || m.blocked[idx(m, nx, ny)]) continue;
        seen[idx(m, nx, ny)] = 1; st.push([nx, ny]);
      }
    }
    const done = new Uint8Array(m.w * m.h);
    for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
      const i = idx(m, x, y);
      if (seen[i] || done[i] || m.blocked[i]) continue;
      const st2 = [[x, y]]; done[i] = 1; let n = 0, cx = 0, cy = 0;
      while (st2.length) {
        const c = st2.pop(); n++; cx += c[0]; cy += c[1];
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = c[0] + d[0], ny = c[1] + d[1], j = idx(m, nx, ny);
          if (nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1 || done[j] || seen[j] || m.blocked[j]) continue;
          done[j] = 1; st2.push([nx, ny]);
        }
      }
      if (n < (minSize || 30)) continue;
      /* trail from the pocket's centroid to the nearest already-reached tile */
      const px = cx / n, py = cy / n;
      let bx = sx, by = sy, bd = 1e9;
      for (let ty = 1; ty < m.h - 1; ty += 2) for (let tx = 1; tx < m.w - 1; tx += 2) {
        if (!seen[idx(m, tx, ty)]) continue;
        const dd = U.dist2(tx, ty, px, py);
        if (dd < bd) { bd = dd; bx = tx; by = ty; }
      }
      carveTrail(m, r, px, py, bx, by);
    }
  }

  /* ---- biome terrain hazards (walkable-but-dangerous tiles; never walls, never the road) ----
     paints into m.hazard. Connectivity-safe: only walkable, non-road tiles are touched. */
  function paintHazBlob(m, r, cx, cy, rad, code, scorchCode) {
    for (let y = (cy - rad - 1) | 0; y <= cy + rad + 1; y++)
      for (let x = (cx - rad - 1) | 0; x <= cx + rad + 1; x++) {
        if (!walkable(m, x, y)) continue;            // never on walls/blocked
        if (m.floor[idx(m, x, y)] >= 4) continue;    // keep the road safe
        const d = U.dist(x, y, cx, cy);
        if (d < rad * (0.6 + r() * 0.4)) setHaz(m, x, y, code);
        else if (scorchCode && d < rad + 1.2 && !m.hazard[idx(m, x, y)]) setHaz(m, x, y, scorchCode);
      }
  }
  function carveHazClumps(m, r, code, blobs, radR, scorch) {
    for (let c = 0; c < blobs; c++)
      paintHazBlob(m, r, 6 + r() * (m.w - 12), 6 + r() * (m.h - 12), radR[0] + r() * (radR[1] - radR[0]), code, scorch);
  }
  function carveHazBasin(m, r, code, scorch) {            // one large central field
    paintHazBlob(m, r, m.w * (0.4 + r() * 0.2), m.h * (0.4 + r() * 0.2), Math.min(m.w, m.h) * (0.18 + r() * 0.07), code, scorch);
  }
  function carveHazVeins(m, r, code) {                    // 2-3 drifting diagonal channels
    const n = 2 + (r() * 2 | 0);
    for (let v = 0; v < n; v++) {
      const horiz = r() < 0.5, len = horiz ? m.w : m.h, drift = (r() - 0.5) * 0.5;
      let p = 4 + r() * ((horiz ? m.h : m.w) - 8);
      for (let t = 2; t < len - 2; t++, p += drift)
        for (let w = -1; w <= 1; w++) {
          const x = horiz ? t : ((p + w) | 0), y = horiz ? ((p + w) | 0) : t;
          if (walkable(m, x, y) && m.floor[idx(m, x, y)] < 4) setHaz(m, x, y, code);
        }
    }
  }

  /* ---- terrain ELEVATION v2: coherent terraced LANDFORMS from smooth value-noise —
     broad plateaus / flat-top mesas / bog hummocks with REAL cliffs (Δ>1 blocks steps),
     then deliberately-carved stepped ramps so every terrace is foot-reachable.
     Roads, spawn yards and massif feet always stay at grade. ---- */
  function nearSpawn(m, x, y) {
    const pts = Object.values(m.spawns || {}); if (m.shrine) pts.push(m.shrine);
    for (const sp of pts) if (sp && Math.abs((sp.x | 0) - x) <= 3 && Math.abs((sp.y | 0) - y) <= 3) return true;
    return false;
  }
  /* smooth deterministic 2D field in [0,1) — bilinear-interpolated random lattice */
  function valueNoise(r, w, h, cell) {
    const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = r();
    const sm = t => t * t * (3 - 2 * t);
    return (x, y) => {
      const fx = x / cell, fy = y / cell, ix = fx | 0, iy = fy | 0;
      const tx = sm(fx - ix), ty = sm(fy - iy);
      const a = g[ix + iy * gw], b = g[ix + 1 + iy * gw], c = g[ix + (iy + 1) * gw], d = g[ix + 1 + (iy + 1) * gw];
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    };
  }
  /* BFS of every tile the player can FOOT-reach (walkable + |Δelev|<=1 per step) */
  function footReach(m, sx, sy) {
    const seen = new Uint8Array(m.w * m.h);
    sx |= 0; sy |= 0;
    if (!walkable(m, sx, sy)) return seen;
    const st = [[sx, sy]];
    seen[idx(m, sx, sy)] = 1;
    while (st.length) {
      const c = st.pop();
      for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c[0] + d[0], ny = c[1] + d[1];
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || seen[idx(m, nx, ny)]) continue;
        if (canStep(m, c[0], c[1], nx, ny)) { seen[idx(m, nx, ny)] = 1; st.push([nx, ny]); }
      }
    }
    return seen;
  }
  function elevConnected(m) {       // can the player foot-reach every exit/shrine/spawn from the default spawn?
    const sp = m.spawns && m.spawns.default; if (!sp) return true;
    const seen = footReach(m, sp.x, sp.y);
    const targets = [];
    if (m.shrine) targets.push(m.shrine);
    for (const k in (m.spawns || {})) targets.push(m.spawns[k]);
    for (const e of (m.exits || [])) targets.push({ x: (e.x0 + e.x1) / 2, y: (e.y0 + e.y1) / 2 });
    for (const t of targets) {
      if (!t || isNaN(t.x)) continue;
      const tx = U.clamp(t.x | 0, 0, m.w - 1), ty = U.clamp(t.y | 0, 0, m.h - 1);
      let ok = false;
      for (let oy = -2; oy <= 2 && !ok; oy++) for (let ox = -2; ox <= 2; ox++)
        if (seen[idx(m, U.clamp(tx + ox, 0, m.w - 1), U.clamp(ty + oy, 0, m.h - 1))]) ok = true;
      if (!ok) return false;
    }
    return true;
  }
  /* cut stepped, path-tinted ramps into terrace edges until the whole map is foot-reachable.
     Leaves at most a small remainder (jump-only shelves — see the treasure drop below). */
  function carveRamps(m, r) {
    const sp = m.spawns && m.spawns.default; if (!sp) return;
    for (let attempt = 0; attempt < 40; attempt++) {
      const seen = footReach(m, sp.x, sp.y);
      const edges = [];
      for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
        if (!seen[idx(m, x, y)]) continue;
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + d[0], ny = y + d[1];
          if (walkable(m, nx, ny) && !seen[idx(m, nx, ny)] && !nearSpawn(m, nx, ny) &&
              Math.abs(elevAt(m, x, y) - elevAt(m, nx, ny)) > 1) edges.push([x, y, d[0], d[1]]);
        }
      }
      if (!edges.length) break;
      const [x0, y0, dx, dy] = edges[(r() * edges.length) | 0];
      const e0 = elevAt(m, x0, y0), e1 = elevAt(m, x0 + dx, y0 + dy);
      const s = Math.sign(e1 - e0), rise = Math.abs(e1 - e0);
      /* grade a 3-wide stepped cut climbing one level per tile, tinted as a trail */
      for (let k = 1; k <= rise; k++) {
        for (let w = -1; w <= 1; w++) {
          const tx = x0 + dx * k + (dy !== 0 ? w : 0), ty = y0 + dy * k + (dx !== 0 ? w : 0);
          if (tx < 1 || ty < 1 || tx >= m.w - 1 || ty >= m.h - 1) continue;
          if (m.walls[idx(m, tx, ty)] || nearSpawn(m, tx, ty)) continue;
          setElev(m, tx, ty, Math.max(0, e0 + s * k));
          if (w === 0) m.floor[idx(m, tx, ty)] = 4;   // the ramp reads as a climbing trail
        }
      }
    }
  }
  function carveElevation(m, r, cfg) {
    const maxH = cfg.maxH || 2;
    const style = cfg.style || "shelves";
    const cell = cfg.cell || Math.max(8, Math.round(Math.min(m.w, m.h) / 7));
    const n = valueNoise(r, m.w, m.h, cell);
    const protectedTile = (x, y) => m.floor[idx(m, x, y)] >= 4 || nearSpawn(m, x, y);
    /* 1. broad terraces straight from the noise field (continents of height, not pimples) */
    for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
      if (m.walls[idx(m, x, y)] || protectedTile(x, y)) continue;
      let v = n(x, y);
      if (style === "mesa" && v < 0.62) v = 0;       // flats dominate; what rises is a mesa
      if (style === "hummock" && v < 0.68) v = 0;    // low wet ground with raised hummocks
      let e = Math.min(maxH, Math.floor(v * (maxH + 1.35)));
      if (style === "mesa" && e > 0) e = maxH;       // sheer flat-topped mesas
      if (e > 0) setElev(m, x, y, e);
    }
    /* 2. de-speckle: majority filter twice so terrace edges are clean lines */
    for (let pass = 0; pass < 2; pass++) {
      const src = m.elev.slice();
      for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
        if (m.walls[idx(m, x, y)] || protectedTile(x, y)) continue;
        const cnt = {};
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { const v = src[idx(m, x + ox, y + oy)]; cnt[v] = (cnt[v] || 0) + 1; }
        let best = src[idx(m, x, y)], bn = 0;
        for (const k in cnt) if (cnt[k] > bn) { bn = cnt[k]; best = +k; }
        m.elev[idx(m, x, y)] = best;
      }
    }
    /* 3. massif feet stay at grade (walls never float against cliffs) */
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (!m.walls[idx(m, x, y)]) continue;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) setElev(m, x + ox, y + oy, 0);
    }
    if(m.id==='north_wild') {
      buildTerraceRamps(m);
      m.hasElev=m.elev.some(v=>v>0);
      return;
    }
    /* 4. carve stepped ramps until the terraces are foot-connected */
    carveRamps(m, r);
    /* 5. any surviving pocket is jump-only bonus ground — drop a treasure chest on the biggest one */
    const sp = m.spawns && m.spawns.default;
    if (sp) {
      const seen = footReach(m, sp.x, sp.y);
      let bestPocket = null, bestN = 0, comp = new Int32Array(m.w * m.h).fill(-1), nComp = 0;
      for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
        const i = idx(m, x, y);
        if (seen[i] || !walkable(m, x, y) || comp[i] >= 0) continue;
        const st = [[x, y]]; comp[i] = nComp; let count = 0; let cx = 0, cy = 0;
        while (st.length) {
          const c = st.pop(); count++; cx += c[0]; cy += c[1];
          for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = c[0] + d[0], ny = c[1] + d[1], j = idx(m, nx, ny);
            if (nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1 || comp[j] >= 0 || seen[j] || !walkable(m, nx, ny)) continue;
            comp[j] = nComp; st.push([nx, ny]);
          }
        }
        if (count > bestN && count >= 8 && count <= 120) { bestN = count; bestPocket = { x: cx / count, y: cy / count }; }
        nComp++;
      }
      if (bestPocket) addProp(m, "chest", bestPocket.x, bestPocket.y, { lootable: true, rich: true });
    }
    if (!elevConnected(m)) m.elev.fill(0);   // absolute safety: never soft-lock — fall back to flat
    m.hasElev = m.elev.some(v => v > 0);
  }

  function buildTerraceRamps(m) {
    clearSpawns(m);
    m.surfaceVersion=1;m.ramps=[];
    const protectedCells=new Uint8Array(m.w*m.h);
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++) {
      const i=idx(m,x,y);
      if(m.floor[i]>=4||nearSpawn(m,x,y)||m.props.some(p=>(p.interact||p.lootable)&&Math.abs(p.x-x-.5)<2&&Math.abs(p.y-y-.5)<2)) {
        protectedCells[i]=1;m.elev[i]=0;
      }
    }
    TerrainSurface.rebuild(m);
    const rampLandings=new Uint8Array(m.w*m.h);
    const cells=(r,landings=false)=>{
      const out=[];
      for(let k=landings?-1:0;k<(landings?r.length+1:r.length);k++)for(let w=-1;w<=1;w++)
        out.push({x:r.x+r.dx*k+(r.dy?w:0),y:r.y+r.dy*k+(r.dx?w:0),k});
      return out;
    };
    const valid=r=>cells(r,true).every(({x,y,k})=>{
      if(x<1||y<1||x>=m.w-1||y>=m.h-1)return false;
      const i=idx(m,x,y);
      if(m.blocked[i]||m._rampTiles[i]>=0)return false;
      if(k===-1)return m.elev[i]===r.low;
      if(k===r.length)return m.elev[i]===r.high;
      return !protectedCells[i]&&!rampLandings[i]&&m.elev[i]>=r.low&&m.elev[i]<=r.high;
    });
    const candidates=[];
    for(let y=2;y<m.h-2;y++)for(let x=2;x<m.w-2;x++) {
      if(m.blocked[idx(m,x,y)])continue;
      const low=m.elev[idx(m,x,y)];
      for(const [dx,dy] of TerrainSurface.directions)for(let high=low+1;high<=3;high++) {
        const ramp={x:x+dx,y:y+dy,dx,dy,width:3,length:2*(high-low),low,high};
        if(valid(ramp))candidates.push(ramp);
      }
    }
    // Short connections first; row/direction order supplies deterministic ties.
    candidates.sort((a,b)=>a.length-b.length);
    const sp=m.spawns.default;
    const physical=new Uint8Array(m.w*m.h),open=[idx(m,sp.x|0,sp.y|0)];physical[open[0]]=1;
    for(let q=0;q<open.length;q++)for(const [dx,dy] of TerrainSurface.directions) {
      const x=open[q]%m.w+dx,y=Math.floor(open[q]/m.w)+dy,i=idx(m,x,y);
      if(x>=0&&y>=0&&x<m.w&&y<m.h&&!m.blocked[i]&&!physical[i]){physical[i]=1;open.push(i);}
    }
    let reach=footReach(m,sp.x,sp.y);
    for(;;) {
      const r=candidates.find(r=>{
        const a=idx(m,r.x-r.dx,r.y-r.dy),b=idx(m,r.x+r.dx*r.length,r.y+r.dy*r.length);
        return !!reach[a]!==!!reach[b]&&valid(r);
      });
      if(!r)break;
      TerrainSurface.addRamp(m,r);
      for(const {x,y,k} of cells(r,true))if(k===-1||k===r.length)rampLandings[idx(m,x,y)]=1;
      for(const {x,y} of cells(r)) {m.floor[idx(m,x,y)]=4;m.hazard[idx(m,x,y)]=0;}
      reach=footReach(m,sp.x,sp.y);
    }
    // Ordinary pockets without room for a safe ramp return to grade. If a
    // zero-height basin is enclosed by a reachable terrace, cut a short access
    // trail to reachable grade. No walls, props or protected roads are moved.
    for(let pass=0;pass<m.w*m.h;pass++) {
      let changed=false;
      for(let i=0;i<m.elev.length;i++)if(!reach[i]&&!m.blocked[i]&&m.elev[i]) {m.elev[i]=0;changed=true;}
      const retained=m.ramps.filter(r=>cells(r,true).every(({x,y,k})=>k!==-1&&k!==r.length||m.elev[idx(m,x,y)]===(k===-1?r.low:r.high)));
      if(retained.length!==m.ramps.length){m.ramps=retained;changed=true;}
      if(changed){TerrainSurface.rebuild(m);reach=footReach(m,sp.x,sp.y);}
      const stranded=physical.findIndex((v,i)=>v&&!reach[i]);
      if(stranded<0)break;
      const queue=[stranded],prev=new Int32Array(m.w*m.h).fill(-1);prev[stranded]=stranded;
      let end=-1;
      for(let q=0;q<queue.length;q++) {
        const i=queue[q],x=i%m.w,y=Math.floor(i/m.w);
        if(reach[i]&&m.elev[i]===0&&m._rampTiles[i]<0){end=i;break;}
        for(const [dx,dy] of TerrainSurface.directions) {
          const nx=x+dx,ny=y+dy,j=idx(m,nx,ny);
          if(nx<0||ny<0||nx>=m.w||ny>=m.h||m.blocked[j]||prev[j]>=0)continue;
          prev[j]=i;queue.push(j);
        }
      }
      if(end<0)throw Error('Disconnected wilderness floor at '+stranded);
      const cut=new Set();
      for(let i=end;;i=prev[i]){cut.add(i);m.elev[i]=0;m.floor[i]=4;m.hazard[i]=0;if(i===stranded)break;}
      // A cut touching a ramp or either landing removes the complete ramp.
      m.ramps=m.ramps.filter(r=>!cells(r,true).some(({x,y})=>cut.has(idx(m,x,y))));
      TerrainSurface.rebuild(m);reach=footReach(m,sp.x,sp.y);
    }
    m.terrainDiagnostics={ramps:m.ramps.length,raisedTiles:m.elev.reduce((n,h)=>n+(h>0),0)};
  }

  /* ---- landform FEATURES the wilds archetypes compose ---- */
  /* a winding hazard river crossing the whole map edge-to-edge (roads stay dry) */
  function carveRivers(m, r, cfg) {
    const code = DATA.HAZARD_BY_ID[cfg.haz]; if (!code) return;
    const scorch = cfg.scorch ? DATA.HAZARD_BY_ID.scorch : 0;
    const W = cfg.width || 2;
    for (let v = 0; v < (cfg.n || 3); v++) {
      const horiz = r() < 0.5;
      let x = horiz ? 2 : 6 + r() * (m.w - 12);
      let y = horiz ? 6 + r() * (m.h - 12) : 2;
      let guard = 0;
      while (guard++ < (m.w + m.h) * 2 && x >= 2 && y >= 2 && x < m.w - 2 && y < m.h - 2) {
        for (let oy = -W - 1; oy <= W + 1; oy++) for (let ox = -W - 1; ox <= W + 1; ox++) {
          const tx = (x + ox) | 0, ty = (y + oy) | 0;
          if (!walkable(m, tx, ty) || m.floor[idx(m, tx, ty)] >= 4) continue;
          const dd = Math.hypot(ox, oy);
          if (dd <= W * 0.85) setHaz(m, tx, ty, code);
          else if (scorch && dd <= W + 1 && !m.hazard[idx(m, tx, ty)]) setHaz(m, tx, ty, scorch);
        }
        if (horiz) { x += 1; y += (r() - 0.5) * 1.7; } else { y += 1; x += (r() - 0.5) * 1.7; }
      }
    }
  }
  /* a ring-walled volcanic crater with two entrances and a molten heart */
  function carveCrater(m, r, near) {
    const angDist = (a, b) => { let d = Math.abs(a - b) % (Math.PI * 2); return d > Math.PI ? Math.PI * 2 - d : d; };
    const cx = U.clamp((near.x + U.riR(r, -18, -8)) | 0, 12, m.w - 12), cy = U.clamp((near.y + U.riR(r, 8, 18)) | 0, 12, m.h - 12);
    const rad = 6 + r() * 3, gapA = r() * Math.PI * 2;
    for (let a = 0; a < Math.PI * 2; a += 0.04) {
      if (Math.min(angDist(a, gapA), angDist(a, gapA + Math.PI)) < 0.55) continue;   // two gateways
      const wx = (cx + Math.cos(a) * rad) | 0, wy = (cy + Math.sin(a) * rad) | 0;
      if (m.floor[idx(m, wx, wy)] < 4) setWall(m, wx, wy, 1);
    }
    const lava = DATA.HAZARD_BY_ID.lava, scorch = DATA.HAZARD_BY_ID.scorch;
    for (let y = (cy - rad) | 0; y <= cy + rad; y++) for (let x = (cx - rad) | 0; x <= cx + rad; x++) {
      if (!walkable(m, x, y) || m.floor[idx(m, x, y)] >= 4) continue;
      const d = U.dist(x, y, cx, cy);
      if (d < rad * 0.45) setHaz(m, x, y, lava);
      else if (d < rad * 0.75 && scorch) setHaz(m, x, y, scorch);
    }
    addProp(m, "embershard", cx, cy - rad * 0.85, { blocks: true });
    addLight(m, cx, cy, 6, "#ff5040", false);
  }
  /* small hand-shaped SETPIECES scattered off the road so exploring finds real places */
  function nearExit(m,x,y,padding){
    return m.exits.some(e=>x>e.x0-padding&&x<e.x1+padding&&y>e.y0-padding&&y<e.y1+padding);
  }
  function placePOIs(m, r, road, entry, n) {
    const kinds = ["stone_ring", "lost_caravan", "old_watch", "bone_garden"];
    for (let i = kinds.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; const t = kinds[i]; kinds[i] = kinds[j]; kinds[j] = t; }
    for (let p = 0; p < Math.min(n, kinds.length); p++) {
      const rp = road[Math.min(road.length - 1, ((0.18 + 0.64 * r()) * road.length) | 0)] || { x: m.w / 2, y: m.h / 2 };
      const px = U.clamp((rp.x + U.riR(r, -18, 18)) | 0, 8, m.w - 9), py = U.clamp((rp.y + U.riR(r, 10, 20) * (p % 2 ? 1 : -1)) | 0, 8, m.h - 9);
      // Allow for the whole ring of props and a path past the jambs.
      if (U.dist(px, py, entry.x, entry.y) < 12 || nearExit(m,px,py,5)) continue;
      for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) setWall(m, px + ox, py + oy, 0);
      carveTrail(m, r, rp.x, rp.y, px, py);
      const kind = kinds[p];
      if (kind === "stone_ring") {
        for (let a = 0; a < 8; a++) addProp(m, "rock", px + Math.cos(a / 8 * Math.PI * 2) * 2.6, py + Math.sin(a / 8 * Math.PI * 2) * 2.6, { seed: (r() * 9999) | 0 });
        addProp(m, "embershard", px, py, { blocks: true }); addLight(m, px, py, 4.5, "#ff5040", false);
      } else if (kind === "lost_caravan") {
        addProp(m, "cart", px, py); addProp(m, "hay", px + 1.6, py + 0.8, { blocks: false });
        addProp(m, "crate", px - 1.5, py + 1, { breakable: true }); addProp(m, "barrel", px + 1.2, py - 1.2, { breakable: true });
        addProp(m, "chest", px - 0.6, py - 1.6, { lootable: true });
      } else if (kind === "old_watch") {
        for (const [ox, oy] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) addProp(m, "pillar", px + ox, py + oy);
        addProp(m, "brazier", px, py - 1, { light: true }); addLight(m, px, py - 1, 4.5, "#ff9c50");
        addProp(m, "chest", px + 0.6, py + 1, { lootable: true });
      } else {   /* bone_garden */
        for (let a = 0; a < 6; a++) addProp(m, "grave", px + Math.cos(a / 6 * Math.PI * 2) * 2.4, py + Math.sin(a / 6 * Math.PI * 2) * 2.4, { seed: (r() * 9999) | 0 });
        addProp(m, "deadtree", px, py, { seed: (r() * 9999) | 0 });
        for (let u = 0; u < 3; u++) addProp(m, "urn", px + U.riR(r, -2, 2), py + U.riR(r, -2, 2), { breakable: true });
      }
    }
  }

  /* one call per generator: per-seed hazard macro + (for big outdoor maps) terrain elevation */
  function biomeApply(m, r) {
    const bio = DATA.BIOMES && DATA.BIOMES[m.zone.theme];
    if (!bio) return;
    if (bio.hazard) {
      const hz = bio.hazard, code = DATA.HAZARD_BY_ID[hz.id];
      if (code) {
        const scorch = hz.scorchRing ? DATA.HAZARD_BY_ID.scorch : 0;
        const macro = U.pickR(r, bio.macro || ["plain"]);
        m._macro = macro;
        if (macro === "basin") carveHazBasin(m, r, code, scorch);
        else if (macro === "ravine") carveHazVeins(m, r, code);
        else if (macro === "cluster") carveHazClumps(m, r, code, (hz.blobs || 3) * 2, [Math.max(1, hz.rad[0] - 1), Math.max(1, hz.rad[1] - 1)], scorch);
        else carveHazClumps(m, r, code, hz.blobs || 3, hz.rad || [2, 4], scorch);
      }
    }
    /* terraced terrain only on big open maps — never inside 30-tile camps/hubs */
    if (bio.elev && m.w >= 50) carveElevation(m, r, bio.elev);
  }

  /* =====================================================================
     TOWN — Cinderwatch (hand-laid)
     ===================================================================== */
  /* Hand-authored districts. Coordinates are world tiles, not screen pixels.
     Architecture, routes and service approaches share this one layout. */
  const SETTLEMENTS = {
    town: {
      size:[44,36], gate:19, color:'#d99a3a', identity:'The market borough',
      courts:[[21.5,19.5,5.7,4.1]],
      roads:[[2.6,[[5,19],[12,18.2],[21,20],[31,19.5],[43.7,19]]],[1.8,[[21,10],[20,13],[20,17]]],[1.65,[[8.5,14],[10,18],[10.5,23],[14,26.5],[20,26],[22,22]]],[1.6,[[21,21],[25,24.5],[31,26.5],[34,23]]],[1.7,[[28,19],[28.3,15.5],[30.5,13.5]]]],
      buildings:[['hall',21,8],['workshop',8,11],['market',31,11],['dwelling',7,24],['dwelling',13,30],['dwelling',31,29],['dwelling',36,7],['tower',40,14],['tower',40,24]],
      shrine:[26,24], storage:[23,25], forge:[9,14], renewal:[15,21], caravan:[34,23], board:[34,17], fire:[18,16], well:[24,15],
      spawn:[21.5,20.5], portal:[27.5,27],
      npcs:[['vessa',32,20.5],['korrin',10.5,14.5],['maesa',9,27],['brom',39,17],['lysa',29,15],['pip',26,17],['hask',33,24]],
      folk:[['villager_refugee',17,20],['villager_child',24,21],['villager_smith',7,15],['villager_soldier',36,20],['villager_fisher',12,24]],
      decor:[['woodpile',6,13],['woodpile',11,29],['marketgoods',29,13],['barrel',33,12],['hay',36,24],['tree',5,30],['tree',35,30],['tree',5,6],['tree',27,5]],
      fireBowls:[[15,14],[29,22]], dressing:[[12,16],[27,13],[17,28],[34,21],[10,26],[24,29]],
    },
    frosthaven: {
      size:[36,30], gate:17, color:'#8fd8ff', identity:'The hearth square',
      courts:[[18.5,17.5,4.6,3.2]],
      roads:[[2.4,[[5,17],[12,16.8],[18,18.1],[26,17.3],[35.7,17]]],[1.9,[[18,10],[17,13],[18,18],[19.5,22],[18,26.5]]],[1.65,[[8,14],[10,17],[10,22],[15,24],[23,24],[27,22]]],[1.7,[[26,13],[26,16],[25,18]]]],
      buildings:[['hall',18,7],['workshop',7,11],['market',27,10],['dwelling',7,23],['dwelling',28,25],['dwelling',7,5],['tower',32,12],['tower',32,22]],
      shrine:[18,23], storage:[15,23], forge:[8,14], renewal:[15,12], caravan:[29,20], fire:[20,14], well:[23,20],
      spawn:[18.5,18.5], portal:[21,25.5], shard:[5,26],
      npcs:[['sera',16,11],['bryn',24,16],['hewn',9.5,14.5],['wenna',26,13]],
      folk:[['villager_refugee',14,19],['villager_refugee',20,20],['villager_child',17,15],['villager_soldier',29.5,15],['villager_smith',6,15]],
      decor:[['woodpile',4,12],['woodpile',6,25],['woodpile',29,27],['marketgoods',29,12],['deadtree',4,19],['deadtree',25,5],['rock',3,26]],
      fireBowls:[[12.5,13],[24.5,21]], dressing:[[11,11],[23,12],[27,20],[13,26],[22,27],[4,21]],
    },
    marshcamp: {
      size:[44,36], gate:17, color:'#deaf68', identity:'The ferry quays',
      // Two long jetties feed a market pier and a lantern-lit refuge.
      courts:[[19,17,6,4],[26,16,4.6,5],[9,21,3,3],[15,26,4,2.5]],
      roads:[[4,[[5,17],[14,17],[23,17],[32,17],[43.9,17]]],
        [2.3,[[8,10],[8,17],[8,26],[16,26],[22,26],[30,26],[30,17]]],
        [2.6,[[17,8],[17,17],[17,26]]],[2.2,[[25,10],[25,17],[25,26]]],
        [2,[[8,11],[17,11],[26,11]]],[2,[[8,21],[16,21],[23,21],[30,21]]]],
      buildings:[['hall',16,6],['dwelling',7,8],['market',26,10],['workshop',31,15],['dwelling',6,24],['dwelling',24,29],['tower',40,12],['tower',38,22]],
      decks:[[4,5,11,13],[12,3,20,10],[22,7,30,13],[27,12,34,19],[4,22,10,28],[21,26,28,33],[35,10,42,23],[14,14,24,21],[11,24,19,29],[21,12,22,14],[12,19,14,20]],
      shrine:[17,21], storage:[23,20], forge:[27,19], renewal:[14,16], caravan:[34,19], fire:[21,13], well:[10,19],
      focus:['saga_bell',15.5,13.5,.161,'Ferry bell'],spawn:[20.5,17.5], portal:[20.5,21.5], shard:[9,10],
      water:[[1,1,43,34]],
      npcs:[['oris',20.5,15.5],['sutler_smith',28.5,16.5],['sutler_quarter',24,13]],
      folk:[['villager_fisher',12.5,17.5],['villager_fisher',9.5,25.5],['villager_child',17.5,18.5],['villager_refugee',19.5,12],['villager_refugee',23.5,25.5]],
      decor:[['fishnet',7,10],['fishnet',6,22],['fishnet',29,24],['marketgoods',28,12],['barrel',32,18],['deadtree',4,5],['deadtree',27,31]],
      fireBowls:[[12,21],[22,25],[33,15],[9,13],[15,25]],dressing:[[5,18],[11,23],[13,28],[22,29],[31,11],[10,12],[32,25],[35,14]],
    },
    khalcamp: {
      size:[42,39], gate:18, color:'#efb76d', identity:'The sun court',
      courts:[[18,17,8.3,8.3],[10,26,3.7,3.4],[32,18,4.5,3.7],[24,8,3.2,2.6]],
      roads:[[3.8,[[8,18],[17,18],[26,18],[34,18],[41.9,18]]],
        [2.9,[[18,7],[18,13],[18,21],[18,28],[24,30],[32,25],[33,19]]],
        [2.5,[[8,17],[10,12],[17,9],[24,8],[31,11],[33,18]]],
        [2.5,[[10,13],[10,20],[10,26],[16,28],[22,27],[26,21],[27,15],[24,9]]]],
      buildings:[['hall',12,8],['market',26,10],['workshop',27,25],['dwelling',6,16],['dwelling',17,32],['dwelling',32,7],['tower',8,29],['tower',36,13],['tower',36,24]],
      shrine:[12,21], storage:[18,23], forge:[23,23], renewal:[21,16], caravan:[31,14], fire:[22,12], well:[8,23],
      focus:['saga_orrery',17.5,16.5,.157,'Survey orrery'],spawn:[20.5,19.5], portal:[16.5,22.5], shard:[10,27],
      npcs:[['edran',13.5,17.5],['sutler_smith',24.5,21.5],['sutler_quarter',24.5,14.5]],
      folk:[['villager_digger',10.5,25],['villager_digger',13,11],['villager_smith',25,22.5],['villager_soldier',32,19],['villager_child',16,19.5]],
      decor:[['scaffold',9,8],['scaffold',11,29],['scaffold',31,26],['marketgoods',27,12],['urn',10,10],['urn',22,8],['crate',30,24],['rock',5,31]],
      fireBowls:[[13,13],[21,25],[29,20]],dressing:[[7,20],[9,15],[29,14],[20,27],[12,30],[28,29]],
    },
    hellgate: {
      size:[40,30], gate:15, color:'#d86946', identity:'The last redoubt',
      courts:[[20.5,15.5,4.9,3.2]],
      roads:[[2.8,[[6,15],[13,14.7],[21,16],[29,15.5],[39.7,15]]],[1.8,[[11,10],[12,13],[12,17],[13,21],[19,22],[26,21],[29,18],[29,11]]],
        // Keep the smith and caravan connected along the workshop frontage.
        [1.45,[[23,21],[28,21],[32,19]]]],
      buildings:[['hall',11,7],['market',29,7],['workshop',29,24],['dwelling',6,23],['dwelling',21,25],['dwelling',21,5],['tower',35,10],['tower',35,21]],
      shrine:[12,22], storage:[15,23], forge:[23,22], renewal:[24,14], caravan:[32,18], fire:[20,12], well:[23,19],
      spawn:[20.5,16.5], portal:[17,24.5], shard:[5,27],
      npcs:[['vael',13,11],['sutler_smith',27,21],['sutler_quarter',27,10]],
      folk:[['villager_soldier',16,15],['villager_soldier',30,15],['villager_refugee',17,20],['villager_smith',25,24],['villager_refugee',10,25]],
      decor:[['crate',28,26],['crate',32,25],['barrel',29,10],['marketgoods',31,10],['woodpile',6,25],['rock',3,8],['rock',37,26]],
      fireBowls:[[15,11],[27,19]], dressing:[[8,12],[15,18],[26,11],[33,17],[17,25],[28,27]],
    },
  };

  function settlementCurve(controls) {
    const points=[];
    for(let n=0;n<controls.length-1;n++) {
      const a=controls[Math.max(0,n-1)],b=controls[n],c=controls[n+1],d=controls[Math.min(controls.length-1,n+2)];
      for(let k=0;k<16;k++) {
        const t=k/16,t2=t*t,t3=t2*t;
        const sample=i=>.5*((2*b[i])+(-a[i]+c[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t2+(-a[i]+3*b[i]-3*c[i]+d[i])*t3);
        points.push({x:sample(0),y:sample(1)});
      }
    }
    const last=controls[controls.length-1];points.push({x:last[0],y:last[1]});return points;
  }
  function settlementOutline(cx,cy,rx,ry,phase) {
    return Array.from({length:80},(_,i)=>{
      const a=i/80*Math.PI*2,wear=1+.055*Math.sin(a*3+phase)+.035*Math.cos(a*5-phase);
      return {x:cx+Math.cos(a)*rx*wear,y:cy+Math.sin(a)*ry*wear};
    });
  }
  function settlementContains(points,x,y) {
    let inside=false;
    for(let i=0,j=points.length-1;i<points.length;j=i++) {
      const a=points[i],b=points[j];
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  }
  function genSettlement(zoneId, seed, cfg) {
    const c=SETTLEMENTS[zoneId], m=blank(zoneId,...c.size);
    const phase=U.hash(zoneId)%31;
    m.settlement={revision:3,identity:c.identity,color:c.color,
      routes:c.roads.map(([width,controls])=>({width,points:settlementCurve(controls)})),
      courts:c.courts.map(p=>settlementOutline(...p,phase)),
      pools:(c.water||[]).map(([x0,y0,x1,y1],i)=>settlementOutline((x0+x1)/2,(y0+y1)/2,(x1-x0+1)/2,(y1-y0+1)/2,phase+i))};
    m.buildings=[];
    scatterFloor(m,U.rng(seed ^ U.hash(zoneId)));
    // A single boundary course leaves room for districts and a wide gate.
    for(let x=0;x<m.w;x++) { setWall(m,x,0,1);setWall(m,x,m.h-1,1); }
    for(let y=0;y<m.h;y++) { setWall(m,0,y,1);setWall(m,m.w-1,y,1); }
    for(let y=c.gate-2;y<=c.gate+2;y++) setWall(m,m.w-1,y,0);
    const pave=(x,y)=>{if(x>=1&&y>=1&&x<m.w&&y<m.h-1&&!m.walls[idx(m,x,y)])m.floor[idx(m,x,y)]=5;};
    for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w;x++){
      if(m.settlement.courts.some(poly=>settlementContains(poly,x+.5,y+.5)))pave(x,y);
      for(const {points,width} of m.settlement.routes) {
        if(points.some((a,n)=>{
          if(!n)return false;const b=points[n-1],dx=b.x-a.x,dy=b.y-a.y;
          const t=U.clamp(((x+.5-a.x)*dx+(y+.5-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
          return Math.hypot(x+.5-a.x-dx*t,y+.5-a.y-dy*t)<=width/2+.08;
        })){pave(x,y);break;}
      }
    }
    function building(type,x,y,interact) {
      const span=type==='hall'?4:(type==='tower'||type==='shrine')?2:3;
      const x0=Math.floor(x-span/2),y0=Math.floor(y-span/2);
      const footprint={x0,y0,x1:x0+span,y1:y0+span};
      for(let yy=y0;yy<y0+span;yy++)for(let xx=x0;xx<x0+span;xx++){
        block(m,xx,yy);m.floor[idx(m,xx,yy)]=1;
      }
      const pr=addProp(m,type,x,y,{blocks:true,footprint,building:true,...(interact?{interact,interactionRange:2,label:'Waystone'}:{})});
      m.buildings.push(pr);
      addLight(m,x-.4,y+1.1,type==='hall'?4.5:3,c.color);
      return pr;
    }
    for(const b of c.buildings)building(...b);
    if(c.focus){
      const [type,x,y,displayScale,label]=c.focus;
      const pr=addProp(m,type,x,y,{displayScale,label,building:true,interact:'district',interactionRange:2.65});
      m.settlement.focus={x,y,type};addLight(m,x,y,7,type==='saga_bell'?'#ffc073':'#6fdad8',false);
      for(const [dx,dy] of [[-1,0],[0,-1],[-1,-1],[1,0],[0,1]])block(m,(x+dx)|0,(y+dy)|0);
      if(zoneId==='marshcamp'){
        // The gangway ends at the marked crossing. Keep the boat's
        // attachment on the last plank and its hull over open water.
        addProp(m,'saga_ferry',m.w-.5,c.gate+.5,{blocks:false,building:true,displayScale:.51,mooring:3.15});
        for(const [x,y,flipX] of [[3,13,true],[11,30,false],[31,30,true],[32,9,false]]){
          addProp(m,'saga_ferry',x,y,{blocks:false,building:true,displayScale:.37,flipX});
        }
      }else{
        for(const [type,x,y,displayScale,flipX] of [['colossus',6,7,.55,false],['crane',12,30,.65,true],
          ['columns',20,6,.5,false],['awning',9,13,.74,false],['stall',30,11,.6,true],['shards',7,26,.55,false]]){
          addProp(m,type,x,y,{blocks:true,artZone:'act3',displayScale,flipX,building:true});
        }
      }
    }
    building('shrine',...c.shrine,'shrine');
    m.shrine={x:c.shrine[0]+.5,y:c.shrine[1]+2.5};
    m.spawns.shrine={...m.shrine};
    for(const [key,type,label] of [['storage','strongbox','Strongbox'],['forge','forge','Forge Altar'],['caravan','cart','Caravan'],['board','board','Notice Board']]) {
      if(c[key])addProp(m,type,...c[key],{interact:key,label});
    }
    if(zoneId==='hellgate'){
      // The Vigil stands along the back of the arrival court, off the main road.
      const [cx,cy]=c.fire;
      for(const [i,[boss,v]] of Object.entries(DATA.CINDERS.vigils).entries()){
        const shift=2*(i-1),x=cx+.5+shift,y=cy-.5-shift;
        addProp(m,v.art,x,y,{vigil:boss,label:v.name,lore:v.warning,interact:'hunt_lore',visualDone:v.art+'_lit'});
        addLight(m,x,y,3.5,v.color);
        m.lights.at(-1).vigil=boss;
      }
    }else{
      addProp(m,'firebowl',...c.fire,{light:true});addLight(m,...c.fire,6,'#ffab60');
    }
    addProp(m,'shrine',...c.renewal,{propFamily:'altar',interact:'respec',label:'Altar of Renewal'});
    addLight(m,...c.renewal,4,'#7ddfc9',false);
    addLight(m,...c.forge,4,'#ff8545');addLight(m,...c.shrine,4,'#8fd8ff',false);
    addProp(m,'well',...c.well);
    if(c.shard){addProp(m,'embershard',...c.shard);addLight(m,...c.shard,3.5,'#ff7050',false);}
    for(const [index,[id,x,y]] of [...c.npcs,...c.folk].entries()){
      const resident=DATA.TOWN_RESIDENTS[zoneId][index];
      if(!resident||resident.id!==id)throw new Error('Missing town resident: '+zoneId+'/'+index);
      m.npcs.push({id,x,y,npcArt:resident.art,displayName:/^(villager_|sutler_)/.test(id)?resident.name:DATA.NPCS[id].name});
    }
    for(const [type,x,y] of c.decor)if(!m.blocked[idx(m,x|0,y|0)]&&m.floor[idx(m,x|0,y|0)]<5)
      addProp(m,type,x,y,{blocks:['tree','deadtree','rock','crate','barrel'].includes(type)});
    for(const [x,y] of c.fireBowls){addProp(m,'firebowl',x,y);addLight(m,x,y,3.2,'#ffb26a');}
    for(const [x,y] of c.dressing)if(!m.blocked[idx(m,x|0,y|0)])addProp(m,'verge',x,y,{blocks:false});
    // Clear, named arrivals survive existing save files and all act links.
    m.spawns.default={x:c.spawn[0],y:c.spawn[1]};m.spawns.portal={x:c.portal[0],y:c.portal[1]};
    const exit=cfg.exit;
    m.exits.push({x0:m.w-1.2,y0:c.gate-2.5,x1:m.w,y1:c.gate+2.5,target:exit.target,spawnKey:exit.spawnKey,label:exit.label});
    m.spawns[exit.returnKey]={x:zoneId==='town'?m.w-5.75:m.w-3.5,y:c.gate+.5};
    // Short door/service approaches attach to the existing road network via
    // walkable tiles. They never tunnel through a building or decorate a gate.
    const approaches=[...Object.values(m.spawns),
      ...m.buildings.map(b=>({x:b.x+.5,y:b.footprint.y1+.5})),
      ...m.props.filter(p=>p.interact&&!p.building).map(p=>({x:p.x+.5,y:p.y+1.5}))];
    function connectApproach(point,connected) {
      const sx=point.x|0,sy=point.y|0,start=idx(m,sx,sy);
      if(!walkable(m,sx,sy))throw Error(zoneId+': blocked service approach '+sx+','+sy);
      const prev=new Int32Array(m.w*m.h).fill(-1),queue=[start];prev[start]=start;
      let found=-1;
      for(let q=0;q<queue.length;q++){
        const i=queue[q],x=i%m.w,y=(i/m.w)|0;
        if(m.floor[i]===5&&(!connected||connected.has(i))){found=i;break;}
        for(const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]){
          const nx=x+dx,ny=y+dy,ni=idx(m,nx,ny);
          if(walkable(m,nx,ny)&&prev[ni]===-1){prev[ni]=i;queue.push(ni);}
        }
      }
      if(found<0)throw Error(zoneId+': disconnected approach');
      const controls=[];
      for(let i=found;;i=prev[i]){m.floor[i]=5;controls.push([i%m.w+.5,Math.floor(i/m.w)+.5]);if(i===start)break;}
      if(controls.length>1)m.settlement.routes.push({width:1.15,points:settlementCurve(controls)});
    }
    for(const point of approaches)connectApproach(point);
    // A forge or a building corner may split a narrow curved road's tile mask.
    // Join such components around the obstacle, and draw that same short detour.
    function roadReach() {
      const start=idx(m,m.spawns.default.x|0,m.spawns.default.y|0),seen=new Set([start]),queue=[start];
      for(let q=0;q<queue.length;q++)for(const i of [queue[q]-1,queue[q]+1,queue[q]-m.w,queue[q]+m.w])
        if(m.floor[i]===5&&!m.blocked[i]&&!seen.has(i)){seen.add(i);queue.push(i);}
      return seen;
    }
    for(let joined=0;joined<30;joined++) {
      const connected=roadReach();let gap=-1;
      for(let i=0;i<m.floor.length;i++)if(m.floor[i]===5&&!m.blocked[i]&&!connected.has(i)){gap=i;break;}
      if(gap<0)break;
      connectApproach({x:gap%m.w+.5,y:Math.floor(gap/m.w)+.5},connected);
    }
    if(zoneId==='hellgate'){
      const e=m.exits[0],x=(e.x0+e.x1)/2,y=(e.y0+e.y1)/2;
      const gate=addProp(m,'cinders_breach_gate',x,y,{blocks:false,building:true,gate:true,label:e.label,footprints:[]});
      for(const [px,py] of [[36,18],[39,11]]){
        const footprint={x0:px,y0:py,x1:px+1,y1:py+1};block(m,px,py);m.floor[idx(m,px,py)]=1;
        gate.footprints.push(footprint);m.buildings.push({type:'breach_gate',x:px,y:py,footprint,gate:true});
      }
      m.composition={revision:1,identity:'fallen-demon-kingdoms',terrainWalls:false,
        landmarks:[{id:'entry',label:'The last redoubt',...m.spawns.default},{id:'gate',label:'The battlefield gate',x:x-3,y:y+.5,exit:{x,y,target:e.target}}],
        routes:[],reserved:[],decals:[],encounters:[],anchors:{events:[]},scenery:[]};
      addLight(m,x-2,y,5,'#ff9c50');
    }
    // Only the platforms and causeways above the tide are walkable.
    if(c.decks){
      const deck=m.settlement.deck=new Uint8Array(m.w*m.h);
      const points=[...m.npcs,...m.props.filter(p=>p.interact),...Object.values(m.spawns)];
      for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
        const i=idx(m,x,y);
        if(m.floor[i]===5||c.decks.some(([l,t,r,b])=>x>=l&&y>=t&&x<r&&y<b)||
           points.some(p=>Math.hypot(x+.5-p.x,y+.5-p.y)<1.65))deck[i]=1;
        else block(m,x,y);
      }
    }
    // Recessed shallow-water scenery is separate from combat hazards.
    if(c.water){
      m.settlementWater=new Uint8Array(m.w*m.h);
      for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++)
        if(m.settlement.deck?!m.settlement.deck[idx(m,x,y)]:m.settlement.pools.some(poly=>settlementContains(poly,x+.5,y+.5)))m.settlementWater[idx(m,x,y)]=1;
    }
    bakeMinimap(m);
    return m;
  }

  function genTown(seed) {
    return genSettlement('town',seed,{exit:{target:'fields',spawnKey:'from_town',returnKey:'from_fields',label:'The Ashen Fields'}});
  }


  /* =====================================================================
     WILDERNESS — The Ashen Fields (procedural)
     ===================================================================== */
  function genFields(seed) {
    const m = blank("fields", sz(86), sz(86));
    m.outdoor = true;   // walls render as grassy boulder/hillock massifs
    const r = U.rng(seed ^ 0xF1E1D5);
    scatterFloor(m, U.rng(seed ^ 99));
    m.rain = r() < 0.4;

    /* border forest ring */
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const edge = Math.min(x, y, m.w - 1 - x, m.h - 1 - y);
      if (edge < 2 || (edge < 4 && r() < 0.55)) setWall(m, x, y, 1);
    }
    /* abandoned FARMLAND: gapped hedgerow lines divide the fields into paddocks,
       with a few small woods — reads as tilled country gone to ruin, not random noise */
    for (let i = 1; i <= 4; i++) {
      const y = (i * m.h / 5 + U.riR(r, -3, 3)) | 0;
      const g1 = 8 + r() * (m.w - 16), g2 = 8 + r() * (m.w - 16);
      for (let x = 3; x < m.w - 3; x++)
        if (Math.abs(x - g1) > 3 && Math.abs(x - g2) > 3 && r() < 0.9) setWall(m, x, y, 1);
    }
    for (let i = 1; i <= 3; i++) {
      const x = (i * m.w / 4 + U.riR(r, -3, 3)) | 0;
      const g1 = 8 + r() * (m.h - 16), g2 = 8 + r() * (m.h - 16);
      for (let y = 3; y < m.h - 3; y++)
        if (Math.abs(y - g1) > 3 && Math.abs(y - g2) > 3 && r() < 0.9) setWall(m, x, y, 1);
    }
    for (let c = 0; c < dn(10); c++) {   // small copses in the corners of paddocks
      const cx = 6 + r() * (m.w - 12), cy = 6 + r() * (m.h - 12), rad = 2 + r() * 3.5;
      for (let y = cy - rad | 0; y <= cy + rad; y++) for (let x = cx - rad | 0; x <= cx + rad; x++) {
        if (U.dist(x, y, cx, cy) < rad * (0.6 + r() * 0.5)) setWall(m, x, y, 1);
      }
    }
    /* entry on west edge, crypt on far east */
    const entry = { x: 4, y: 38 + (r() * 10 | 0) };
    const cryptAt = { x: m.w - 8, y: 8 + (r() * (m.h - 20) | 0) };
    /* carve a winding road between them (guarantees connectivity) */
    let px = entry.x, py = entry.y;
    const road = [];
    while (U.dist(px, py, cryptAt.x, cryptAt.y) > 2) {
      road.push({ x: px, y: py });
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++)
        if (ox * ox + oy * oy <= 5) setWall(m, (px + ox) | 0, (py + oy) | 0, 0);
      const dx = Math.sign(cryptAt.x - px), dy = Math.sign(cryptAt.y - py);
      if (r() < 0.65) px += dx; else if (r() < 0.5) py += dy; else { px += (r() < 0.5 ? 1 : -1); py += (r() < 0.5 ? 1 : -1); }
      px = U.clamp(px, 3, m.w - 4); py = U.clamp(py, 3, m.h - 4);
    }
    /* mark road tiles with a dirt floor variant */
    m.watchBellSite=road[Math.floor(road.length*.32)]||entry;
    for (const p of road) { const i = idx(m, p.x | 0, p.y | 0); m.floor[i] = 4; }
    m.trail = road;

    /* clear entry/crypt yards */
    for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) {
      setWall(m, entry.x + ox, entry.y + oy, 0);
      setWall(m, cryptAt.x + ox, cryptAt.y + oy, 0);
    }
    /* west exit back to town */
    for (let y = entry.y - 2; y <= entry.y + 2; y++) { setWall(m, 0, y, 0); setWall(m, 1, y, 0); setWall(m, 2, y, 0); }
    m.exits.push({ x0: 0, y0: entry.y - 2.5, x1: 1.4, y1: entry.y + 2.5, target: "town", spawnKey: "from_fields", label: "Cinderwatch" });
    m.spawns.from_town = { x: 5, y: entry.y };
    m.spawns.default = m.spawns.from_town;
    m.spawns.portal = { x: 4.5, y: entry.y + 1 };

    /* crypt entrance */
    addProp(m, "cryptdoor", cryptAt.x, cryptAt.y - 0.6, { blocks: true });
    m.exits.push({ x0: cryptAt.x - 1.4, y0: cryptAt.y - 0.4, x1: cryptAt.x + 1.4, y1: cryptAt.y + 1.4, target: "crypt1", spawnKey: "from_fields", label: "The Sunken Crypt" });
    addProp(m, "grave", cryptAt.x - 2.5, cryptAt.y + 1.5); addProp(m, "grave", cryptAt.x + 2.4, cryptAt.y + 1.2);
    addProp(m, "deadtree", cryptAt.x + 3.4, cryptAt.y - 1.6);
    addLight(m, cryptAt.x, cryptAt.y, 4, "#7090c0", false);
    m.spawns.from_crypt1 = { x: cryptAt.x, y: cryptAt.y + 3.5 };

    /* travel shrine near the middle of the road */
    const mid = road[(road.length / 2) | 0] || { x: m.w / 2, y: m.h / 2 };
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) setWall(m, mid.x + ox | 0, mid.y + oy | 0, 0);
    addProp(m, "shrine", mid.x + 0.5, mid.y - 1, { interact: "shrine", label: "Waystone" });
    addLight(m, mid.x + 0.5, mid.y - 1, 3.5, "#8fd8ff");
    m.shrine = { x: mid.x + 0.5, y: mid.y + 0.4 };
    m.spawns.shrine = { x: mid.x + 0.5, y: mid.y + 0.6 };

    /* the Ruined Chapel waits in the south */
    const chapelAt = { x: 16 + (r() * (m.w - 32) | 0), y: m.h - 9 };
    carveTrail(m, r, mid.x, mid.y, chapelAt.x, chapelAt.y);
    for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) setWall(m, chapelAt.x + ox, chapelAt.y + oy, 0);
    addProp(m, "chapelruin", chapelAt.x, chapelAt.y - 0.6, { blocks: true });
    m.exits.push({ x0: chapelAt.x - 1.4, y0: chapelAt.y - 0.4, x1: chapelAt.x + 1.4, y1: chapelAt.y + 1.4, target: "chapel", spawnKey: "from_fields", label: "The Ruined Chapel" });
    addLight(m, chapelAt.x, chapelAt.y, 4, "#9080c0", false);
    addProp(m, "grave", chapelAt.x - 2.6, chapelAt.y + 1.4); addProp(m, "deadtree", chapelAt.x + 2.8, chapelAt.y + 1.0);
    m.spawns.from_chapel = { x: chapelAt.x, y: chapelAt.y + 3.5 };

    /* the north road into the Blackbough */
    const forestAt = { x: 16 + (r() * (m.w - 32) | 0), y: 5 };
    carveTrail(m, r, mid.x, mid.y, forestAt.x, forestAt.y);
    for (let oy = -2; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) setWall(m, forestAt.x + ox, forestAt.y + oy, 0);
    for (let x = forestAt.x - 2; x <= forestAt.x + 2; x++) for (let y = 0; y <= 4; y++) setWall(m, x, y, 0);
    m.exits.push({ x0: forestAt.x - 2.5, y0: 0, x1: forestAt.x + 2.5, y1: 1.4, target: "forest", spawnKey: "from_fields", label: "The Blackbough" });
    m.spawns.from_forest = { x: forestAt.x, y: 5 };

    /* hand-shaped places worth finding (ruined farmsteads and the like) */
    placePOIs(m, r, road, entry, 2);
    /* decorative props */
    for (let i = 0; i < dn(90); i++) {
      const x = 4 + r() * (m.w - 8), y = 4 + r() * (m.h - 8);
      if (!walkable(m, x, y) || U.dist(x, y, entry.x, entry.y) < 6) continue;
      const t = r();
      if (t < 0.42) addLooseProp(m, "tree", x, y, { seed: (r() * 9999) | 0 });
      else if (t < 0.62) addLooseProp(m, "deadtree", x, y, { seed: (r() * 9999) | 0 });
      else if (t < 0.8) addLooseProp(m, "rock", x, y, { seed: (r() * 9999) | 0 });
      else addLooseProp(m, "grave", x, y, { seed: (r() * 9999) | 0 });
    }
    /* breakables */
    for (let i = 0; i < dn(26); i++) {
      const x = 5 + r() * (m.w - 10), y = 5 + r() * (m.h - 10);
      if (!walkable(m, x, y)) continue;
      addLooseProp(m, r() < 0.6 ? "barrel" : (r() < 0.5 ? "crate" : "urn"), x, y, { breakable: true, seed: (r() * 9999) | 0 });
    }
    /* a lootable chest somewhere off the road */
    for (let tries = 0; tries < 40; tries++) {
      const x = 10 + r() * (m.w - 20), y = 10 + r() * (m.h - 20);
      if (walkable(m, x, y) && U.dist(x, y, entry.x, entry.y) > 25) { addLooseProp(m, "chest", x, y, { lootable: true }); break; }
    }

    /* monster camps */
    const zone = m.zone;
    for (let c = 0; c < dn(13, MOB_MUL); c++) {
      const cx = 8 + r() * (m.w - 16), cy = 8 + r() * (m.h - 16);
      if (U.dist(cx, cy, entry.x, entry.y) < 14 || !walkable(m, cx, cy)) continue;
      const members=DATA.familyMembers(zone.id,{id:'territory_'+Math.floor(cx/32)+'_'+Math.floor(cy/32)},r),eid=members[0];
      const def = DATA.ENEMIES[eid]; if (!def) continue;
      const count = def.pack ? U.riR(r, def.pack[0], def.pack[1]) : U.riR(r, 2, 4);
      const elite = r() < 0.16;
      for (let i = 0; i < count; i++) {
        m.monsterSpawns.push({ id: members[i%members.length], x: cx + (r() - 0.5) * 4, y: cy + (r() - 0.5) * 4, elite: elite && i === 0, minion: elite && i > 0, packId:zone.id+':camp:'+c });
      }
      if (eid === "cult_acolyte" && !nearExit(m,cx+1,cy+1,3)) { addProp(m, "brazier", cx + 1, cy + 1, { light: true }); addLight(m, cx + 1, cy + 1, 4, "#ff9c50"); }
    }
    connectPockets(m, r, entry.x, entry.y, 40);   // no paddock stays sealed behind hedges
    biomeApply(m, r);
    bakeMinimap(m);
    return m;
  }

  /* =====================================================================
     ACT CAMPS — small fortified hubs (shrine, storage, fire, tents, folk)
     ===================================================================== */
  function genCamp(zoneId, seed, cfg) { return genSettlement(zoneId, seed, cfg); }

  /* A fixed first journey: the road, cover and encounter clearings must agree
     across checkpoints. Only surface wear varies with the hero's world seed. */
  function genOpening(seed) {
    const m = blank("frosthaven_approach", 102, 84);
    m.outdoor = true;
    scatterFloor(m, U.rng(seed ^ 7129));
    const road = [[9,73],[32,71],[58,74],[81,65],[90,55],[70,46],[48,48],[25,43],[10,32],[24,18],[49,22],[76,16],[88,7]];
    const distance = (x,y) => Math.min(...road.slice(1).map((b,i) => {
      const a=road[i],dx=b[0]-a[0],dy=b[1]-a[1];
      const t=U.clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1);
      return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
    }));
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++) {
      const d=distance(x+.5,y+.5);
      const clearing = [[14,73,7],[28,42,8.5],[73,20,7],[87,14,11]].some(([cx,cy,r])=>Math.hypot(x+.5-cx,y+.5-cy)<r);
      if((d>4 && !clearing) || x<2 || y<2 || x>=m.w-2 || y>=m.h-2)setWall(m,x,y,1);
      else if(d<1.65)m.floor[idx(m,x,y)]=5;
    }
    m.spawns={default:{x:9.5,y:73.5},awakening:{x:77.5,y:66.5},rescue:{x:35.5,y:43.5},
      escort:{x:28.5,y:42.5},combat:{x:68.5,y:17.5},provision:{x:78.5,y:18.5},boss:{x:83.5,y:17.5},gate:{x:88.5,y:11.5}};
    m.opening={road,guard:{x:81.5,y:64.5},grave:{x:83,y:66},cover:{x:76.5,y:68},secondCover:{x:73,y:19},
      rescue:{x:28,y:42},rescueEnemies:[{x:31,y:39},{x:26,y:38},{x:23,y:42}],
      travelers:[{x:27,y:45},{x:29,y:45}],rescueCover:{x:34,y:45},
      shelter:[{x:74,y:20},{x:73,y:21},{x:72,y:20}],cache:{x:78,y:21},
      // Cover the courtyard and gate approaches; keep the supply stop outside.
      captain:{x:91,y:10},bossTrigger:{x:86,y:15,x0:83,y0:2,x1:99,y1:23},reinforcements:[{x:92,y:18},{x:84,y:7}],
      pair:[{x:80.5,y:12.5},{x:83.5,y:10.5}],gate:{x:94.5,y:6.5},brynGate:{x:90,y:11}};
    m.npcs=[{id:"bryn",x:14.5,y:72,npcArt:"resident_frosthaven_1"},
      {id:"opening_mara",x:27,y:45,npcArt:"opening_mara"},
      {id:"opening_iven",x:29,y:45,npcArt:"opening_iven"}];
    addProp(m,"cart",7.5,71,{blocks:true});
    addProp(m,"woodpile",9,70.5,{blocks:true});
    addProp(m,"brazier",12,75,{blocks:true,extinguished:true});
    for(const [type,x,y] of [["cart",17,69],["crate",18,71],["crate",6,76],["woodpile",16,77],
      ["grave",23,71],["deadtree",22,77],["brazier",37,69],["crate",40,73],
      ["cart",25,46],["cart",31,47],["woodpile",24,44],["crate",32,46],["crate",25,36],
      ["grave",20,40],["deadtree",35,38],["brazier",29,46],["grave",57,23],
      ["woodpile",70,21],["crate",71,23],["grave",80,24],["grave",94,20],["grave",94,17]])
      addProp(m,type,x,y,{blocks:true,...(type==="brazier"?{extinguished:true}:{})});
    addProp(m,"crate",78,21,{blocks:true,interact:"opening_supply",label:"Watch supplies — two healing draughts"});
    addProp(m,"grave",m.opening.grave.x,m.opening.grave.y,{blocks:true});
    // Three visual chapters along the continuous trail: abandoned watch posts,
    // the watch burial ground, then the warm lights of the refuge.
    for(const [type,x,y] of [["crate",7,74],["deadtree",31,74],["rock",48,71],
      ["cart",59,71],["woodpile",62,70],["grave",78,64],["grave",79,62],["grave",85,65],
      ["rock",92,56],["deadtree",72,43],["grave",51,45],["grave",48,45],["grave",45,45],
      ["deadtree",8,30],["rock",22,16],["deadtree",47,25],
      ["grave",66,15],["rock",75,13]])
      addProp(m,type,x,y,{blocks:true});
    // Town architecture uses its installed art, without treating this road as a hub.
    for(const [type,x,y,oldX=x,oldY=y] of [["tower",91,3],["tower",99,4,98,8],["firebowl",91,7,92,5],["firebowl",98,7,96,9],["firebowl",75,23]]) {
      addProp(m,type,x,y,{artZone:"frosthaven",blocks:true,propId:propIdentity(m,{type,x:oldX,y:oldY})});
      if(type==="firebowl")addLight(m,x,y,4,"#ffb56a");
    }
    // A short paved neck joins the courtyard to the gate between its towers.
    for(let y=5;y<=9;y++)for(let x=93;x<=96;x++){setWall(m,x,y,0);m.floor[idx(m,x,y)]=5;}
    for(const p of m.props)if(p.blocks)block(m,p.x|0,p.y|0);
    m.exits.push({x0:93,y0:5,x1:96,y1:8,target:"frosthaven",spawnKey:"from_wild",label:"Frosthaven — clear the road",openingGate:true});
    clearSpawns(m);
    bakeMinimap(m);
    return m;
  }

  /* =====================================================================
     ACT WILDS — generic procedural wilderness for the later acts
     ===================================================================== */
  function genWilds(zoneId, seed, cfg) {
    const m = blank(zoneId, sz(cfg.size || 84), sz(cfg.size || 84));
    m.outdoor = true;   // walls render as thematic massifs (mountains/rock/spires)
    const r = U.rng(seed ^ U.hash(zoneId));
    scatterFloor(m, U.rng(seed ^ 13));
    m.rain = r() < (cfg.rainCh || 0);
    /* ---- per-zone ARCHETYPE: each act's wilderness is a different LANDFORM, not a recolour.
       Terrain walls + signature features + elevation style all follow the archetype. ---- */
    const ARCHS = {
      broken:         { blobMul: 1.0,  radK: 1.0,  clearings: 3, canyons: 1 },  // classic scattered badlands
      tundra_shelves: { blobMul: 0.55, radK: 1.25, clearings: 2, canyons: 0 },  // open highland; terraced snow shelves dominate
      fen_channels:   { blobMul: 0.35, radK: 0.85, clearings: 4, canyons: 0, rivers: { n: 4, haz: "bog", width: 2 } },       // flat drowned fen veined by bog channels
      dune_mesas:     { blobMul: 0.30, radK: 1.15, clearings: 1, canyons: 0, rivers: { n: 2, haz: "quicksand", width: 2 } }, // huge open flats; sheer flat-top mesas
      cinder_rifts:   { blobMul: 1.35, radK: 1.1,  clearings: 1, canyons: 2, rivers: { n: 3, haz: "lava", width: 2, scorch: true }, crater: true }, // dense hellscape split by lava rifts
    };
    const layout = ARCHS[cfg.arch] || ARCHS.broken;
    m._arch = cfg.arch || "broken";
    /* border + blobs */
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const edge = Math.min(x, y, m.w - 1 - x, m.h - 1 - y);
      if (edge < 2 || (edge < 4 && r() < 0.55)) setWall(m, x, y, 1);
    }
    for (let c = 0; c < dn((cfg.blobs || 30) * layout.blobMul); c++) {
      const cx = 6 + r() * (m.w - 12), cy = 6 + r() * (m.h - 12), rad = (2 + r() * 5) * layout.radK;
      for (let y = cy - rad | 0; y <= cy + rad; y++) for (let x = cx - rad | 0; x <= cx + rad; x++)
        if (U.dist(x, y, cx, cy) < rad * (0.6 + r() * 0.5)) setWall(m, x, y, 1);
    }
    /* gouge open clearings (rooms of clear ground) so the map has landmarks, not uniform noise */
    for (let c = 0; c < layout.clearings; c++) {
      const cx = 10 + r() * (m.w - 20), cy = 10 + r() * (m.h - 20), rad = 4 + r() * 5;
      for (let y = cy - rad | 0; y <= cy + rad; y++) for (let x = cx - rad | 0; x <= cx + rad; x++)
        if (U.dist(x, y, cx, cy) < rad) setWall(m, x, y, 0);
    }
    /* west entry back to camp; far gate east */
    const entry = { x: 4, y: (m.h / 2 | 0) + U.riR(r, -8, 8) };
    const gateAt = { x: m.w - 8, y: 8 + (r() * (m.h - 20) | 0) };
    let px = entry.x, py = entry.y, guard = 0;
    const road = [];
    while (U.dist(px, py, gateAt.x, gateAt.y) > 2 && guard++ < 2500) {
      road.push({ x: px, y: py });
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++)
        if (ox * ox + oy * oy <= 5) setWall(m, (px + ox) | 0, (py + oy) | 0, 0);
      const dx = Math.sign(gateAt.x - px), dy = Math.sign(gateAt.y - py);
      if (dx !== 0 && (dy === 0 || r() < 0.6)) px += dx;
      else if (dy !== 0) py += dy;
      else px += (r() < 0.5 ? 1 : -1);
      px = U.clamp(px, 3, m.w - 4); py = U.clamp(py, 3, m.h - 4);
    }
    for (const p of road) m.floor[(p.x | 0) + (p.y | 0) * m.w] = 4;
    m.trail=road;
    /* extra carved canyons/gaps for exploration variety (the road already guarantees the critical path) */
    for (let c = 0; c < layout.canyons; c++)
      carveTrail(m, r, 6 + r() * (m.w - 12), 6 + r() * (m.h - 12), 6 + r() * (m.w - 12), 6 + r() * (m.h - 12));
    for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) {
      setWall(m, entry.x + ox, entry.y + oy, 0);
      setWall(m, gateAt.x + ox, gateAt.y + oy, 0);
    }
    for (let y = entry.y - 2; y <= entry.y + 2; y++) for (let x = 0; x < 3; x++) setWall(m, x, y, 0);
    m.exits.push({ x0: 0, y0: entry.y - 2.5, x1: 1.4, y1: entry.y + 2.5, target: cfg.back.target, spawnKey: cfg.back.spawnKey, label: cfg.back.label });
    m.spawns[cfg.entryKey] = { x: 3.5, y: entry.y };
    m.spawns.default = m.spawns[cfg.entryKey];
    m.spawns.portal = { x: 4.5, y: entry.y + 1 };
    /* main gate (act boss path) */
    addProp(m, cfg.gate.prop, gateAt.x, gateAt.y - 0.6, { blocks: true });
    m.exits.push({ x0: gateAt.x - 1.6, y0: gateAt.y - 0.4, x1: gateAt.x + 1.6, y1: gateAt.y + 1.5, target: cfg.gate.target, spawnKey: cfg.gate.spawnKey, label: cfg.gate.label });
    addLight(m, gateAt.x, gateAt.y, 4.5, cfg.gate.glow || "#d0a060", false);
    m.spawns[cfg.gate.returnKey] = { x: gateAt.x, y: gateAt.y + 2.4 };
    /* optional side dungeons off the road (cfg.side + any cfg.sides[] — e.g. optional quest areas) */
    const sideList = [cfg.side].concat(cfg.sides || []).filter(Boolean);
    sideList.forEach((side, si) => {
      const frac = U.clamp(0.35 + si * 0.2, 0.2, 0.85);
      const midRoad = road[Math.min(road.length - 1, (road.length * frac) | 0)] || { x: m.w / 2, y: m.h / 2 };
      const sgn = (si % 2 === 0) ? 1 : -1;
      const sideAt = { x: U.clamp(midRoad.x + U.riR(r, -12, 12), 8, m.w - 9), y: U.clamp(midRoad.y + U.riR(r, 9, 18) * sgn, 8, m.h - 9) };
      carveTrail(m, r, midRoad.x, midRoad.y, sideAt.x, sideAt.y);
      for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) setWall(m, sideAt.x + ox, sideAt.y + oy, 0);
      addProp(m, side.prop, sideAt.x, sideAt.y - 0.6, { blocks: true });
      m.exits.push({ x0: sideAt.x - 1.4, y0: sideAt.y - 0.4, x1: sideAt.x + 1.4, y1: sideAt.y + 1.4, target: side.target, spawnKey: side.spawnKey, label: side.label });
      addLight(m, sideAt.x, sideAt.y, 4, side.glow || "#9080c0", false);
      m.spawns[side.returnKey] = { x: sideAt.x, y: sideAt.y + 2.2 };
    });
    /* travel shrine mid-road */
    const mid = road[(road.length / 2) | 0] || { x: m.w / 2, y: m.h / 2 };
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) setWall(m, mid.x + ox | 0, mid.y + oy | 0, 0);
    addProp(m, "shrine", mid.x + 0.5, mid.y - 1, { interact: "shrine", label: "Waystone" });
    addLight(m, mid.x + 0.5, mid.y - 1, 3.5, "#8fd8ff");
    m.shrine = { x: mid.x + 0.5, y: mid.y + 0.4 };
    m.spawns.shrine = { x: mid.x + 0.5, y: mid.y + 0.6 };
    /* ---- archetype signature features (rivers, craters), then scrub roads dry ---- */
    if (layout.rivers) carveRivers(m, r, layout.rivers);
    if (layout.crater) carveCrater(m, r, gateAt);
    for (let i = 0; i < m.floor.length; i++) if (m.floor[i] >= 4) m.hazard[i] = 0;   // roads & ramps stay hazard-free
    /* ---- hand-shaped places worth finding, linked to the road by trails ---- */
    placePOIs(m, r, road, entry, 2 + (r() < 0.5 ? 1 : 0));
    /* ---- CLUSTERED decoration: groves / boneyards / rockfields, not uniform confetti ---- */
    const decor = cfg.decor || ["deadtree", "rock"];
    const dClusters = [];
    for (let c = 0; c < 8; c++) dClusters.push({ x: 8 + r() * (m.w - 16), y: 8 + r() * (m.h - 16), t: U.pickR(r, decor), rad: 4 + r() * 4 });
    for (let i = 0; i < dn(cfg.decorCount || 100); i++) {
      let x, y, t;
      if (r() < 0.62) {   // most decor gathers into themed clusters -> readable landmarks
        const cl = U.pickR(r, dClusters); const a = r() * Math.PI * 2, d = r() * cl.rad;
        x = cl.x + Math.cos(a) * d; y = cl.y + Math.sin(a) * d; t = cl.t;
      } else { x = 4 + r() * (m.w - 8); y = 4 + r() * (m.h - 8); t = U.pickR(r, decor); }
      if (!walkable(m, x, y) || U.dist(x, y, entry.x, entry.y) < 6) continue;
      addProp(m, t, x, y, { seed: (r() * 9999) | 0 });
    }
    /* fallen embershards smoulder in the dark */
    for (let i = 0; i < dn(cfg.shards || 3); i++) {
      const x = 8 + r() * (m.w - 16), y = 8 + r() * (m.h - 16);
      if (!walkable(m, x, y)) continue;
      addProp(m, "embershard", x, y, { blocks: true });
      addLight(m, x, y, 4.5, "#ff5040", false);
    }
    for (let i = 0; i < dn(cfg.breakables || 18); i++) {
      const x = 5 + r() * (m.w - 10), y = 5 + r() * (m.h - 10);
      if (!walkable(m, x, y)) continue;
      addProp(m, r() < 0.5 ? "urn" : (r() < 0.5 ? "barrel" : "crate"), x, y, { breakable: true, seed: (r() * 9999) | 0 });
    }
    for (let tries = 0; tries < 40; tries++) {
      const x = 10 + r() * (m.w - 20), y = 10 + r() * (m.h - 20);
      if (walkable(m, x, y) && U.dist(x, y, entry.x, entry.y) > 26) { addProp(m, "chest", x, y, { lootable: true }); break; }
    }
    /* packs */
    const zone = m.zone;
    for (let c = 0; c < dn(cfg.camps || 15, MOB_MUL); c++) {
      const cx = 8 + r() * (m.w - 16), cy = 8 + r() * (m.h - 16);
      if (U.dist(cx, cy, entry.x, entry.y) < 13 || !walkable(m, cx, cy)) continue;
      const members=DATA.familyMembers(zone.id,{id:'territory_'+Math.floor(cx/32)+'_'+Math.floor(cy/32)},r),eid=members[0];
      const def = DATA.ENEMIES[eid]; if (!def) continue;
      const count = def.pack ? U.riR(r, def.pack[0], def.pack[1]) : U.riR(r, 2, 4);
      const elite = r() < 0.2;
      for (let i = 0; i < count; i++) {
        m.monsterSpawns.push({ id: members[i%members.length], x: cx + (r() - 0.5) * 4, y: cy + (r() - 0.5) * 4, elite: elite && i === 0, minion: elite && i > 0, packId:zone.id+':camp:'+c });
      }
    }
    connectPockets(m, r, entry.x, entry.y, 40);   // dense archetypes never seal off ground
    biomeApply(m, r);
    bakeMinimap(m);
    return m;
  }

  /* =====================================================================
     WILDERNESS — The Blackbough (corrupted forest, procedural)
     ===================================================================== */
  function genForest(seed) {
    const m = blank("forest", sz(90), sz(90));
    m.outdoor = true;   // walls render as dense tree-thicket massifs
    const r = U.rng(seed ^ 0xB1ACB);
    scatterFloor(m, U.rng(seed ^ 41));
    m.rain = r() < 0.55;

    /* heavy border + MUCH denser woods — the Blackbough is a wall of trees ... */
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const edge = Math.min(x, y, m.w - 1 - x, m.h - 1 - y);
      if (edge < 2 || (edge < 5 && r() < 0.6)) setWall(m, x, y, 1);
    }
    for (let c = 0; c < dn(60); c++) {
      const cx = 6 + r() * (m.w - 12), cy = 6 + r() * (m.h - 12), rad = 2.5 + r() * 5.5;
      for (let y = cy - rad | 0; y <= cy + rad; y++) for (let x = cx - rad | 0; x <= cx + rad; x++) {
        if (U.dist(x, y, cx, cy) < rad * (0.6 + r() * 0.5)) setWall(m, x, y, 1);
      }
    }
    /* ... broken by a winding CHAIN OF GLADES — the forest reads as rooms, not noise */
    const glades = [];
    let gx = m.w * (0.3 + r() * 0.4), gy = m.h - 14;
    for (let g = 0; g < 7; g++) {
      const rad = 4.5 + r() * 3.5;
      for (let y = (gy - rad) | 0; y <= gy + rad; y++) for (let x = (gx - rad) | 0; x <= gx + rad; x++)
        if (x > 2 && y > 2 && x < m.w - 3 && y < m.h - 3 && U.dist(x, y, gx, gy) < rad) setWall(m, x, y, 0);
      glades.push({ x: gx, y: gy, rad });
      if (g > 0) carveTrail(m, r, glades[g - 1].x, glades[g - 1].y, gx, gy);
      gx = U.clamp(gx + U.riR(r, -16, 16), 10, m.w - 10);
      gy = U.clamp(gy - U.riR(r, 9, 14), 8, m.h - 8);
    }
    /* the HEARTWOOD: one glade holds a ring of old trees around a buried shard */
    const heart = glades[2 + (r() * (glades.length - 2) | 0)];
    m.heartwoodSite={x:heart.x,y:heart.y};
    for (let a = 0; a < 7; a++) addProp(m, "tree", heart.x + Math.cos(a / 7 * Math.PI * 2) * (heart.rad - 1.2), heart.y + Math.sin(a / 7 * Math.PI * 2) * (heart.rad - 1.2), { seed: (r() * 9999) | 0 });
    addProp(m, "embershard", heart.x, heart.y, { blocks: true });
    addLight(m, heart.x, heart.y, 5, "#7fd8c0", false);
    /* south entry (back to the fields), monastery gate far north */
    const entry = { x: 30 + (r() * 30 | 0), y: m.h - 5 };
    const gateAt = { x: 20 + (r() * (m.w - 40) | 0), y: 8 };
    let px = entry.x, py = entry.y;
    const road = [];
    let guard = 0;
    while (U.dist(px, py, gateAt.x, gateAt.y) > 2 && guard++ < 2500) {
      road.push({ x: px, y: py });
      for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++)
        if (ox * ox + oy * oy <= 5) setWall(m, (px + ox) | 0, (py + oy) | 0, 0);
      const dx = Math.sign(gateAt.x - px), dy = Math.sign(gateAt.y - py);
      if (r() < 0.6 && dy !== 0) py += dy;
      else if (dx !== 0 && r() < 0.75) px += dx;
      else { px += (r() < 0.5 ? 1 : -1); if (dy !== 0) py += dy; }
      px = U.clamp(px, 3, m.w - 4); py = U.clamp(py, 3, m.h - 4);
    }
    for (const p of road) m.floor[(p.x | 0) + (p.y | 0) * m.w] = 4;
    m.trail=road;
    for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) {
      setWall(m, entry.x + ox, entry.y + oy, 0);
      setWall(m, gateAt.x + ox, gateAt.y + oy, 0);
    }
    /* south edge back to the fields */
    for (let x = entry.x - 2; x <= entry.x + 2; x++) for (let y = m.h - 4; y < m.h; y++) setWall(m, x, y, 0);
    m.exits.push({ x0: entry.x - 2.5, y0: m.h - 1.4, x1: entry.x + 2.5, y1: m.h, target: "fields", spawnKey: "from_forest", label: "The Ashen Fields" });
    m.spawns.from_fields = { x: entry.x, y: m.h - 4.5 };
    m.spawns.default = m.spawns.from_fields;
    m.spawns.portal = { x: entry.x + 1, y: m.h - 5.5 };

    /* the Greymonastery gate */
    addProp(m, "monasterygate", gateAt.x, gateAt.y - 0.6, { blocks: true });
    m.exits.push({ x0: gateAt.x - 1.6, y0: gateAt.y - 0.4, x1: gateAt.x + 1.6, y1: gateAt.y + 1.5, target: "monastery1", spawnKey: "from_forest", label: "The Greymonastery" });
    addLight(m, gateAt.x, gateAt.y, 4.5, "#d0a060", false);
    m.spawns.from_monastery = { x: gateAt.x, y: gateAt.y + 3.5 };

    /* travel shrine mid-road */
    const mid = road[(road.length / 2) | 0] || { x: m.w / 2, y: m.h / 2 };
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) setWall(m, mid.x + ox | 0, mid.y + oy | 0, 0);
    addProp(m, "shrine", mid.x + 0.5, mid.y - 1, { interact: "shrine", label: "Waystone" });
    addLight(m, mid.x + 0.5, mid.y - 1, 3.5, "#8fd8ff");
    m.shrine = { x: mid.x + 0.5, y: mid.y + 0.4 };
    m.spawns.shrine = { x: mid.x + 0.5, y: mid.y + 0.6 };

    /* black trees everywhere, the occasional grave of someone unlucky */
    for (let i = 0; i < dn(120); i++) {
      const x = 4 + r() * (m.w - 8), y = 4 + r() * (m.h - 8);
      if (!walkable(m, x, y) || U.dist(x, y, entry.x, entry.y) < 6) continue;
      const t = r();
      if (t < 0.55) addLooseProp(m, "tree", x, y, { seed: (r() * 9999) | 0 });
      else if (t < 0.8) addLooseProp(m, "deadtree", x, y, { seed: (r() * 9999) | 0 });
      else if (t < 0.93) addLooseProp(m, "rock", x, y, { seed: (r() * 9999) | 0 });
      else addLooseProp(m, "grave", x, y, { seed: (r() * 9999) | 0 });
    }
    for (let i = 0; i < dn(16); i++) {
      const x = 5 + r() * (m.w - 10), y = 5 + r() * (m.h - 10);
      if (!walkable(m, x, y)) continue;
      addLooseProp(m, r() < 0.5 ? "urn" : "crate", x, y, { breakable: true, seed: (r() * 9999) | 0 });
    }
    for (let tries = 0; tries < 40; tries++) {
      const x = 10 + r() * (m.w - 20), y = 10 + r() * (m.h - 20);
      if (walkable(m, x, y) && U.dist(x, y, entry.x, entry.y) > 28) { addLooseProp(m, "chest", x, y, { lootable: true }); break; }
    }
    /* hunting packs */
    const zone = m.zone;
    for (let c = 0; c < dn(16, MOB_MUL); c++) {
      const cx = 8 + r() * (m.w - 16), cy = 8 + r() * (m.h - 16);
      if (U.dist(cx, cy, entry.x, entry.y) < 13 || !walkable(m, cx, cy)) continue;
      const members=DATA.familyMembers(zone.id,{id:'territory_'+Math.floor(cx/32)+'_'+Math.floor(cy/32)},r),eid=members[0];
      const def = DATA.ENEMIES[eid]; if (!def) continue;
      const count = def.pack ? U.riR(r, def.pack[0], def.pack[1]) : U.riR(r, 2, 4);
      const elite = r() < 0.2;
      for (let i = 0; i < count; i++) {
        m.monsterSpawns.push({ id: members[i%members.length], x: cx + (r() - 0.5) * 4, y: cy + (r() - 0.5) * 4, elite: elite && i === 0, minion: elite && i > 0, packId:zone.id+':camp:'+c });
      }
    }
    connectPockets(m, r, entry.x, entry.y, 30);   // the thicket never seals a glade away
    biomeApply(m, r);
    bakeMinimap(m);
    return m;
  }

  /* =====================================================================
     DUNGEONS — Sunken Crypt levels (rooms + corridors)
     ===================================================================== */
  function genCrypt(zoneId, seed, opts) {
    const m = blank(zoneId, sz(64), sz(64));
    const r = U.rng(seed ^ U.hash(zoneId));
    scatterFloor(m, U.rng(seed ^ 7));
    m.walls.fill(1); m.blocked.fill(1);

    /* ---- per-zone dungeon ARCHETYPE: crypts are winding catacombs, temples are pillared
       great halls, mines are organic caverns, drowned places are flooded galleries.
       Every archetype produces the same rooms[] contract the shared content code uses. ---- */
    const arch = opts.arch || "rooms";
    m._arch = arch;
    const rooms = [];
    cryptRooms.set(m, rooms);
    const wet = [];                                   // corridor water-line tiles (flooded arch)
    const carveRect = (x, y, w, h) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { const i = idx(m, U.clamp(xx, 1, m.w - 2), U.clamp(yy, 1, m.h - 2)); m.walls[i] = 0; m.blocked[i] = 0; } };
    const placeRooms = (cap, lo, hi, gap) => {
      for (let tries = 0; tries < dn(240, 2.2) && rooms.length < cap; tries++) {
        const w = U.riR(r, lo, hi), h = U.riR(r, lo, hi);
        const x = U.riR(r, 2, m.w - w - 3), y = U.riR(r, 2, m.h - h - 3);
        let ok = true;
        for (const o of rooms) if (x < o.x + o.w + gap && o.x < x + w + gap && y < o.y + o.h + gap && o.y < y + h + gap) { ok = false; break; }
        if (!ok) continue;
        rooms.push({ x, y, w, h, cx: x + w / 2, cy: y + h / 2 });
      }
      for (const ro of rooms) carveRect(ro.x, ro.y, ro.w, ro.h);
    };
    /* straight L-corridor of a given width; optionally records its centre line (for water) */
    const carveCorr = (a, b, wide, rec) => {
      let x = a.cx | 0, y = a.cy | 0;
      const tx = b.cx | 0, ty = b.cy | 0;
      const horizFirst = r() < 0.5;
      const carve = (x, y) => {
        for (let oy = 0; oy <= wide; oy++) for (let ox = 0; ox <= wide; ox++) { const i = idx(m, U.clamp(x + ox, 1, m.w - 2), U.clamp(y + oy, 1, m.h - 2)); m.walls[i] = 0; m.blocked[i] = 0; }
        if (rec) rec.push(idx(m, U.clamp(x + (wide >> 1), 1, m.w - 2), U.clamp(y + (wide >> 1), 1, m.h - 2)));
      };
      if (horizFirst) { while (x !== tx) { carve(x, y); x += Math.sign(tx - x); } while (y !== ty) { carve(x, y); y += Math.sign(ty - y); } }
      else { while (y !== ty) { carve(x, y); y += Math.sign(ty - y); } while (x !== tx) { carve(x, y); x += Math.sign(tx - x); } }
      carve(tx, ty);
    };
    /* narrow wandering passage (catacombs) — turns pure-greedy after a while so it
       ALWAYS reaches the far room (a broken chain here once sealed off whole dungeons) */
    const carveWinding = (a, b) => {
      let x = a.cx | 0, y = a.cy | 0; const tx = b.cx | 0, ty = b.cy | 0; let guard = 0;
      const open = (x, y) => { const i = idx(m, U.clamp(x, 1, m.w - 2), U.clamp(y, 1, m.h - 2)); m.walls[i] = 0; m.blocked[i] = 0; };
      while ((x !== tx || y !== ty) && guard++ < 2000) {
        open(x, y);
        const dx = Math.sign(tx - x), dy = Math.sign(ty - y);
        if (guard < 300 && r() < 0.22 && guard > 2) { if (r() < 0.5) x += r() < 0.5 ? 1 : -1; else y += r() < 0.5 ? 1 : -1; }
        else if (dx !== 0 && (dy === 0 || r() < 0.5)) x += dx;
        else if (dy !== 0) y += dy;
        x = U.clamp(x, 2, m.w - 3); y = U.clamp(y, 2, m.h - 3);
      }
      open(tx, ty);
    };
    if (arch === "cavern") {
      /* organic cave: cellular automata, keep the single largest cavity */
      const cells = new Uint8Array(m.w * m.h).fill(1);
      for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) cells[idx(m, x, y)] = r() < 0.46 ? 1 : 0;
      for (let it = 0; it < 4; it++) {
        const nx2 = cells.slice();
        for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) {
          let n9 = 0;
          for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) n9 += cells[idx(m, x + ox, y + oy)];
          nx2[idx(m, x, y)] = n9 >= 5 ? 1 : 0;
        }
        cells.set(nx2);
      }
      const comp = new Int32Array(m.w * m.h).fill(-1); let big = -1, bigN = 0, nc = 0;
      for (let i = 0; i < cells.length; i++) {
        if (cells[i] || comp[i] >= 0) continue;
        let cnt = 0; const st = [i]; comp[i] = nc;
        while (st.length) {
          const j = st.pop(); cnt++;
          const jx = j % m.w, jy = (j / m.w) | 0;
          for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const kx = jx + d[0], ky = jy + d[1];
            if (kx < 0 || ky < 0 || kx >= m.w || ky >= m.h) continue;
            const k = idx(m, kx, ky);
            if (!cells[k] && comp[k] < 0) { comp[k] = nc; st.push(k); }
          }
        }
        if (cnt > bigN) { bigN = cnt; big = nc; }
        nc++;
      }
      for (let i = 0; i < cells.length; i++) { const w2 = (cells[i] || comp[i] !== big) ? 1 : 0; m.walls[i] = w2; m.blocked[i] = w2; }
      /* pocket anchors act as the "rooms"; each gets a small guaranteed clearing */
      const openIdx = []; for (let i = 0; i < cells.length; i++) if (!m.walls[i]) openIdx.push(i);
      if (openIdx.length > 40) {
        const anchors = [openIdx[(r() * openIdx.length) | 0]];
        while (anchors.length < 10) {
          let best = -1, bd = -1;
          for (let t = 0; t < 60; t++) {   // sampled farthest-point spread
            const cand = openIdx[(r() * openIdx.length) | 0];
            const cx2 = cand % m.w, cy2 = (cand / m.w) | 0;
            let mind = 1e9;
            for (const a of anchors) mind = Math.min(mind, U.dist2(cx2, cy2, a % m.w, (a / m.w) | 0));
            if (mind > bd) { bd = mind; best = cand; }
          }
          if (best < 0 || bd < 100) break;
          anchors.push(best);
        }
        for (const a of anchors) {
          const ax = a % m.w, ay = (a / m.w) | 0;
          for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++)
            if (Math.hypot(ox, oy) <= 2.5) { const i = idx(m, U.clamp(ax + ox, 1, m.w - 2), U.clamp(ay + oy, 1, m.h - 2)); m.walls[i] = 0; m.blocked[i] = 0; }
          rooms.push({ x: ax - 3, y: ay - 3, w: 6, h: 6, cx: ax, cy: ay });
        }
        rooms.sort((a, b) => a.cx + a.cy - b.cx - b.cy);
      }
    } else if (arch === "halls") {
      /* few, GRAND pillared chambers joined by wide galleries */
      placeRooms(6 + (r() * 2 | 0), 11, 17, 3);
      rooms.sort((a, b) => a.cx + a.cy - b.cx - b.cy);
      for (let i = 1; i < rooms.length; i++) carveCorr(rooms[i - 1], rooms[i], 2);
      if (rooms.length > 3) carveCorr(rooms[0], rooms[rooms.length - 1], 2);
    } else if (arch === "catacombs") {
      /* many small burial cells threaded by narrow winding passages */
      placeRooms(dn(13, Math.min(MOB_MUL, 2.2)), 4, 8, 2);
      rooms.sort((a, b) => a.cx + a.cy - b.cx - b.cy);
      for (let i = 1; i < rooms.length; i++) carveWinding(rooms[i - 1], rooms[i]);
      for (let i = 0; i < 4 && rooms.length > 4; i++) carveWinding(U.pickR(r, rooms), U.pickR(r, rooms));
    } else if (arch === "flooded") {
      /* halls half-swallowed by water: wide galleries with a drowned centre line */
      placeRooms(dn(10, Math.min(MOB_MUL, 2.2)), 6, 12, 2);
      rooms.sort((a, b) => a.cx + a.cy - b.cx - b.cy);
      for (let i = 1; i < rooms.length; i++) carveCorr(rooms[i - 1], rooms[i], 2, wet);
      for (let i = 0; i < dn(2, 2) && rooms.length > 4; i++) carveCorr(U.pickR(r, rooms), U.pickR(r, rooms), 2, wet);
      const wcode = DATA.HAZARD_BY_ID.bog;
      if (wcode) for (const wi of wet) if (!m.walls[wi]) m.hazard[wi] = wcode;
    } else {
      /* classic rooms + corridors */
      placeRooms(dn(11, Math.min(MOB_MUL, 2.2)), 6, 13, 2);
      rooms.sort((a, b) => a.cx + a.cy - b.cx - b.cy);
      for (let i = 1; i < rooms.length; i++) carveCorr(rooms[i - 1], rooms[i], 1);
      for (let i = 0; i < dn(2, 2) && rooms.length > 4; i++) carveCorr(U.pickR(r, rooms), U.pickR(r, rooms), 1);
    }
    if (!rooms.length) {   // absolute fallback: never generate an empty dungeon
      placeRooms(dn(11, Math.min(MOB_MUL, 2.2)), 6, 13, 2);
      rooms.sort((a, b) => a.cx + a.cy - b.cx - b.cy);
      for (let i = 1; i < rooms.length; i++) carveCorr(rooms[i - 1], rooms[i], 1);
    }

    /* connectivity REPAIR: any room the corridors failed to link gets a direct
       deterministic gallery back to the first room (no dungeon can ever seal off) */
    {
      const seen = new Uint8Array(m.w * m.h), st = [[rooms[0].cx | 0, rooms[0].cy | 0]];
      if (walkable(m, rooms[0].cx, rooms[0].cy)) seen[idx(m, rooms[0].cx | 0, rooms[0].cy | 0)] = 1;
      while (st.length) {
        const c = st.pop();
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = c[0] + d[0], ny = c[1] + d[1];
          if (nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1 || seen[idx(m, nx, ny)] || m.blocked[idx(m, nx, ny)]) continue;
          seen[idx(m, nx, ny)] = 1; st.push([nx, ny]);
        }
      }
      for (const ro of rooms) if (!seen[idx(m, ro.cx | 0, ro.cy | 0)]) carveCorr(ro, rooms[0], arch === "halls" || arch === "flooded" ? 2 : 1);
    }
    /* entrance room = first; boss room = farthest from it */
    const start = rooms[0];
    let far = rooms[1], fd = 0;
    for (const ro of rooms.slice(1)) { const d = U.dist2(start.cx, start.cy, ro.cx, ro.cy); if (d > fd) { fd = d; far = ro; } }
    /* the entry chamber is always roomy: a tiny catacomb cell once let the stairs +
       shrine props plug its only 1-wide mouths and seal off the whole dungeon */
    carveRect((start.cx - 3) | 0, (start.cy - 3) | 0, 7, 7);

    /* entrance: stairs up */
    addProp(m, "stairs", start.cx, start.cy - 1.2, { blocks: false });
    m.exits.push({ x0: start.cx - 1.4, y0: start.cy - 1.6, x1: start.cx + 1.4, y1: start.cy + 0.4, target: opts.upTarget, spawnKey: opts.upSpawnKey, label: opts.upLabel });
    m.spawns[opts.entryKey] = { x: start.cx, y: start.cy + 1.6 };
    m.spawns.default = m.spawns[opts.entryKey];
    m.spawns.portal = { x: start.cx + 1.5, y: start.cy + 1.5 };
    addLight(m, start.cx, start.cy, 4, "#8fb0d8", false);

    /* boss/down room contents */
    if (opts.downTarget) {
      // Space on the rear sides for the stair and a landing away from the
      // Gravecaller and the reward chest on the far side of this chamber.
      carveRect((far.cx - 5) | 0, (far.cy - 5) | 0, 9, 9);
      addProp(m, "stairs", far.cx, far.cy - 1.2, { blocks: false });
      m.exits.push({ x0: far.cx - 1.4, y0: far.cy - 1.6, x1: far.cx + 1.4, y1: far.cy + 0.4, target: opts.downTarget, spawnKey: opts.downSpawnKey, label: opts.downLabel });
      m.spawns['from_'+opts.downTarget]={x:far.cx,y:far.cy+1.6};
    }
    if (opts.bossId) {
      m.monsterSpawns.push({ id: opts.bossId, x: far.cx + (opts.downTarget ? 2 : 0), y: far.cy + 2, boss: true });
      addProp(m, "chest", far.cx - 2, far.cy + 2.5, { lootable: true, rich: true });
    }
    /* a giant frozen spring fills the boss room floor — the boss hunches over it */
    if (opts.springRoom) {
      const sc = DATA.HAZARD_BY_ID.spring, sr = 3.6;
      for (let yy = (far.cy | 0) - 4; yy <= (far.cy | 0) + 4; yy++)
        for (let xx = (far.cx | 0) - 4; xx <= (far.cx | 0) + 4; xx++) {
          if (xx < 1 || yy < 1 || xx >= m.w - 1 || yy >= m.h - 1) continue;
          if (m.blocked[idx(m, xx, yy)]) continue;                 // only open floor
          if (U.dist(xx + 0.5, yy + 0.5, far.cx, far.cy) <= sr) setHaz(m, xx, yy, sc);
        }
      addLight(m, far.cx, far.cy, 5, "#9fe8ff", false);            // the spring's cold glow
    }
    if (opts.shrineInBossRoom) {
      addProp(m, "shrine", far.cx + 3, far.cy - 1, { interact: "shrine", label: "Waystone" });
      addLight(m, far.cx + 3, far.cy - 1, 3.5, "#8fd8ff");
      m.shrine = { x: far.cx + 3, y: far.cy + 0.4 };
      m.spawns.shrine = { x: far.cx + 3, y: far.cy + 0.6 };
    }
    if (opts.entryShrine) {
      addProp(m, "shrine", start.cx + 2.5, start.cy + 1.8, { interact: "shrine", label: "Waystone" });
      addLight(m, start.cx + 2.5, start.cy + 1.8, 3.5, "#8fd8ff");
      m.shrine = { x: start.cx + 2.5, y: start.cy + 3 };
      /* arrive at the guaranteed-clear entry tile, not past the room wall */
      m.spawns.shrine = { x: m.spawns[opts.entryKey].x, y: m.spawns[opts.entryKey].y };
    }

    /* trapped survivors to rescue — scattered through the non-entrance rooms */
    if (opts.survivors) {
      const pool = rooms.filter(ro => ro !== start);
      for (let i = 0; i < opts.survivors; i++) {
        const ro = pool[i % pool.length] || start;
        const sx2 = ro.x + 1 + r() * (ro.w - 2), sy2 = ro.y + 1 + r() * (ro.h - 2);
        const did = DATA.SURVIVOR_IDS[i % DATA.SURVIVOR_IDS.length];
        m.npcs.push({ id: did, x: sx2, y: sy2, survivor: true, sid: m.id + "_surv_" + i });
        addLight(m, sx2, sy2, 2.6, "#ffe0a0", true);   // a faint lantern marks each one
      }
    }
    /* injected named spawns (seal wardens and the like) */
    if (opts.extraSpawns) {
      for (const es of opts.extraSpawns) {
        for (let i = 0; i < es.count; i++) {
          const ro = rooms[1 + ((r() * (rooms.length - 1)) | 0)] || rooms[0];
          m.monsterSpawns.push({ id: es.id, x: ro.x + 1 + r() * (ro.w - 2), y: ro.y + 1 + r() * (ro.h - 2) });
        }
      }
    }
    /* room dressing + monsters — flavoured by the dungeon archetype */
    const zone = m.zone;
    for (const ro of rooms) {
      const isStart = ro === start, isBossR = ro === far;
      if (arch === "halls" && ro.w >= 11 && ro.h >= 9) {
        /* twin colonnades + a woven carpet running the hall's length */
        for (let px2 = ro.x + 2; px2 <= ro.x + ro.w - 3; px2 += 3) {
          addProp(m, "pillar", px2 + 0.5, ro.y + 1.5); addProp(m, "pillar", px2 + 0.5, ro.y + ro.h - 1.5);
        }
        for (let yy = (ro.cy - 1) | 0; yy <= (ro.cy + 1) | 0; yy++)
          for (let xx = ro.x + 1; xx < ro.x + ro.w - 1; xx++) if (!m.walls[idx(m, xx, yy)]) m.floor[idx(m, xx, yy)] = 2;
      } else if (arch !== "cavern" && ro.w >= 9 && ro.h >= 9) {
        addProp(m, "pillar", ro.x + 2.5, ro.y + 2.5); addProp(m, "pillar", ro.x + ro.w - 2.5, ro.y + 2.5);
        addProp(m, "pillar", ro.x + 2.5, ro.y + ro.h - 2.5); addProp(m, "pillar", ro.x + ro.w - 2.5, ro.y + ro.h - 2.5);
      }
      if (arch === "cavern") {
        /* stalagmites + the occasional glowing shard instead of masonry */
        for (let i2 = 0, n2 = U.riR(r, 2, 5); i2 < n2; i2++) {
          const x = ro.cx + U.riR(r, -4, 4), y = ro.cy + U.riR(r, -4, 4);
          if (walkable(m, x, y) && U.dist(x, y, ro.cx, ro.cy) > 1.8) addProp(m, "rock", x, y, { seed: (r() * 9999) | 0 });
        }
        if (r() < 0.3) {
          const sx3 = ro.cx + U.riR(r, -3, 3), sy3 = ro.cy + U.riR(r, -3, 3);
          if (walkable(m, sx3, sy3) && U.dist(sx3, sy3, ro.cx, ro.cy) > 1.8) { addProp(m, "embershard", sx3, sy3, { blocks: true }); addLight(m, sx3, sy3, 4, "#7fd8c0", false); }
        }
      }
      /* count open neighbours — dressing must never plug a narrow corridor mouth */
      const openNb = (x, y) => { let n2 = 0; for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; if (walkable(m, (x | 0) + ox, (y | 0) + oy)) n2++; } return n2; };
      if (arch === "catacombs" && !isStart && r() < 0.5) {
        /* burial niches: a grave row along one wall (kept clear of doorways) */
        const gy = r() < 0.5 ? ro.y + 1 : ro.y + ro.h - 1.5;
        for (let gx2 = ro.x + 1.5; gx2 < ro.x + ro.w - 1; gx2 += 1.7) if (walkable(m, gx2, gy) && openNb(gx2, gy) >= 5) addProp(m, "grave", gx2, gy, { seed: (r() * 9999) | 0 });
      }
      if (arch === "flooded" && !isStart) {
        /* standing water pools the room's heart (walkable but slow — wade or skirt it) */
        const pr2 = Math.min(ro.w, ro.h) / 2 - 1.8, wcode = DATA.HAZARD_BY_ID.bog;
        if (pr2 >= 1 && wcode) for (let yy = ro.y; yy < ro.y + ro.h; yy++) for (let xx = ro.x; xx < ro.x + ro.w; xx++)
          if (!m.walls[idx(m, xx, yy)] && U.dist(xx + 0.5, yy + 0.5, ro.cx, ro.cy) < pr2) setHaz(m, xx, yy, wcode);
      }
      /* braziers — sparse light */
      if (r() < (arch === "cavern" ? 0.45 : 0.75)) { const bx = ro.x + 1.5 + r() * (ro.w - 3), by = ro.y + 1.5 + r() * (ro.h - 3); addLooseProp(m, "brazier", bx, by, { light: true }); addLight(m, bx, by, 4.5, "#ff9c50"); }
      /* urns and graves (never where they could plug a passage) */
      for (let i = 0, n = U.riR(r, 1, 4); i < n; i++) {
        const x = ro.x + 1 + r() * (ro.w - 2), y = ro.y + 1 + r() * (ro.h - 2);
        if (!walkable(m, x, y) || openNb(x, y) < 5) continue;
        addLooseProp(m, r() < 0.6 ? "urn" : "grave", x, y, { breakable: r() < 0.6, seed: (r() * 9999) | 0 });
      }
      if (isStart) continue;
      /* monsters — big halls & sparse caverns pack more per room to keep density even */
      const packs = isBossR ? 1 : (arch === "halls" || arch === "cavern" ? U.riR(r, 2, 3) : U.riR(r, 1, 2));
      for (let p = 0; p < packs; p++) {
        const members=DATA.familyMembers(zone.id,{id:'room_'+ro.cx+'_'+ro.cy},r),eid=members[0];
        const def = DATA.ENEMIES[eid]; if (!def) continue;
        const count = def.pack ? U.riR(r, def.pack[0], def.pack[1]) : U.riR(r, 2, 4);
        const elite = !isBossR && r() < 0.2;
        for (let i = 0; i < count; i++) {
          const x = ro.x + 1 + r() * (ro.w - 2), y = ro.y + 1 + r() * (ro.h - 2);
          m.monsterSpawns.push({ id: members[i%members.length], x, y, elite: elite && i === 0, minion: elite && i > 0, packId:zone.id+':room:'+ro.cx+':'+ro.cy+':'+p });
        }
      }
    }
    /* prop-seal safety: if any dressing still walled off part of the dungeon, delete the
       offending blockers on the reachable frontier until everything opens up again */
    for (let sweep = 0; sweep < 4; sweep++) {
      const sp2 = m.spawns.default; if (!sp2) break;
      const seen2 = new Uint8Array(m.w * m.h), st2 = [[sp2.x | 0, sp2.y | 0]];
      if (!walkable(m, sp2.x, sp2.y)) break;
      seen2[idx(m, sp2.x | 0, sp2.y | 0)] = 1;
      while (st2.length) {
        const c = st2.pop();
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = c[0] + d[0], ny = c[1] + d[1];
          if (nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1 || seen2[idx(m, nx, ny)] || m.blocked[idx(m, nx, ny)]) continue;
          seen2[idx(m, nx, ny)] = 1; st2.push([nx, ny]);
        }
      }
      let removed = false;
      for (let i = m.props.length - 1; i >= 0; i--) {
        const pr = m.props[i];
        if (!pr.blocks || pr.interact || pr.type === "stairs") continue;
        const px2 = pr.x | 0, py2 = pr.y | 0;
        let touchIn = false, touchOut = false;
        for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const j = idx(m, px2 + d[0], py2 + d[1]);
          if (px2 + d[0] < 1 || py2 + d[1] < 1 || px2 + d[0] >= m.w - 1 || py2 + d[1] >= m.h - 1 || m.blocked[j]) continue;
          if (seen2[j]) touchIn = true; else touchOut = true;
        }
        if (touchIn && touchOut) { m.props.splice(i, 1); m.blocked[idx(m, px2, py2)] = m.walls[idx(m, px2, py2)]; removed = true; }
      }
      if (!removed) break;
    }
    biomeApply(m, r);
    bakeMinimap(m);
    return m;
  }

  /* =====================================================================
     public API
     ===================================================================== */
  /* Act I: authored places joined by seeded routes. World geometry, quest
     anchors and art all come from this composition, before incidental dressing.
     Other acts continue to use the original generators above. */
  const FRONTIER = {
    north_wild: {size:160, outdoor:true, dark:.38, packs:29,
      nodes:[
        ['entry','The broken watch road',12,80,9,8],
        ['watch','Last Watch crossroads',42,76,13,11,'watchtower'],
        ['mine','Abandoned minehead',43,113,11,10,'minehead'],
        ['watch_beacon',DATA.OATH_SITES.watch_beacon,73,49,12,11,'tollhouse'],
        ['burial_beacon',DATA.OATH_SITES.burial_beacon,94,86,13,12,'memorial'],
        ['quarry_beacon',DATA.OATH_SITES.quarry_beacon,124,48,13,12,'supports'],
        ['forecourt','The temple forecourt',138,85,12,12,'temple'],
        ['caravan','The lost caravan',71,117,10,8],
        ['overlook','The northern overlook',108,18,9,8,'pilgrim_stones'],
        ['shardpeak','The pilgrim trail',73,18,9,8,'shelter'],
        ['deepfreeze','The spring road',121,119,10,9,'ice_ribs']],
      edges:[['entry','watch'],['watch','mine'],['watch','watch_beacon'],['watch_beacon','quarry_beacon'],
        ['quarry_beacon','forecourt'],['forecourt','burial_beacon'],['burial_beacon','watch'],
        ['watch_beacon','shardpeak'],['quarry_beacon','overlook'],['burial_beacon','deepfreeze']],
      branches:[['caravan',['mine','burial_beacon']]],rewards:['caravan','overlook'],
      gates:[['mine','mines','from_mines','The Abandoned Mines'],['forecourt','shattered_temple','from_temple','The Shattered Temple'],
        ['shardpeak','shardpeak_shrine','from_shardpeak','The Shardpeak Shrine'],['deepfreeze','deepfreeze_cavern','from_deepfreeze','The Deepfreeze Caverns']]},
    mines: {size:128,dark:.66,packs:22,
      nodes:[['entry','The old haul entrance',18,24,9,8,'supports'],['haul','The winding works',43,38,12,10,'minehead'],
        ['refuge_0','The lamp refuge',36,75,10,9,'shelter'],['ore','The ore staging floor',72,68,13,11,'supports'],
        ['refuge_1','The barricaded works',78,103,11,9,'tollhouse'],['deep','The deep cut',103,58,12,11,'ice_ribs'],
        ['refuge_2','The last refuge',103,94,10,10,'shelter'],['cache','The sealed pay store',65,24,8,8]],
      edges:[['entry','haul'],['haul','refuge_0'],['refuge_0','ore'],['ore','refuge_1'],['refuge_1','refuge_2'],
        ['refuge_2','deep'],['deep','ore'],['ore','haul']],branches:[['cache',['haul','ore']]],rewards:['cache'],returnKey:'from_mines'},
    shattered_temple: {size:128,dark:.58,packs:20,
      nodes:[['entry','The shattered entrance',18,25,10,9,'temple'],['procession','The processional hall',47,35,13,10,'memorial'],
        ['court','The broken memorial court',71,69,14,13,'memorial'],['vigil','The final vigil',99,62,10,9,'pilgrim_stones'],
        ['sanctuary','Korvath’s sanctuary',104,101,14,14],['reliquary','The forgotten reliquary',42,92,10,9,'temple']],
      edges:[['entry','procession'],['procession','court'],['court','vigil'],['vigil','sanctuary'],['court','sanctuary'],
        ['court','reliquary',true],['reliquary','procession',true]],branches:[],rewards:['reliquary'],returnKey:'from_temple',boss:'korvath',bossNode:'sanctuary'},
    shardpeak_shrine: {size:128,outdoor:true,dark:.34,packs:20,
      nodes:[['entry','The pilgrim steps',17,30,9,10,'pilgrim_stones'],['shelter','The last pilgrim shelter',32,60,11,10,'shelter'],
        ['windward','The windward ascent',66,59,11,10,'pilgrim_stones'],['lee','The sheltered ascent',66,105,11,10,'tollhouse'],
        ['summit','The Shardpeak Vigil',105,61,14,13,'summit'],['cache','The votive overlook',106,100,8,9,'memorial']],
      edges:[['entry','shelter'],['shelter','windward'],['shelter','lee'],['windward','summit'],['lee','summit']],
      branches:[['cache',['summit','lee']]],rewards:['cache'],returnKey:'from_shardpeak'},
    deepfreeze_cavern: {size:128,dark:.44,packs:21,
      nodes:[['entry','The frozen descent',19,24,9,9,'ice_ribs'],['gallery','The blue gallery',47,38,12,10,'ice_arch'],
        ['narrows','The ice narrows',39,77,9,10,'ice_ribs'],['basin','The lower ice basin',75,75,13,12,'ice_arch'],
        ['spring','Hoarfang’s frozen spring',103,100,14,14,'spring'],['shelf','The frost shelf',101,50,11,10,'ice_ribs'],
        ['cache','The abandoned spring stores',72,21,8,8,'shelter']],
      edges:[['entry','gallery'],['gallery','narrows'],['narrows','basin'],['basin','spring'],['spring','shelf'],['shelf','gallery']],
      branches:[['cache',['gallery','shelf']]],rewards:['cache'],returnKey:'from_deepfreeze',boss:'hoarfang',bossNode:'spring'}
  };
  function genFrontier(zoneId,seed) {
    const c=planComposition(zoneId,seed,FRONTIER[zoneId]),m=blank(zoneId,c.size,c.size),r=U.rng(seed^U.hash(zoneId)^0x61a17);
    m.zone={...m.zone,dark:c.dark};m.outdoor=!!c.outdoor;m.surfaceVersion=1;m.ramps=[];m.buildings=[];
    m.walls.fill(1);m.blocked.fill(1);scatterFloor(m,U.rng(seed^13));
    const f=m.frontier={revision:2,seed,identity:zoneId,terrainWalls:false,landmarks:[],routes:[],reserved:[],
      anchors:{beacons:[],events:[],survivors:[]},decals:[],scenery:[],encounters:[],arenaReserved:false};
    const nodes={};
    for(const [id,label,x,y,rx,ry,art] of c.nodes){
      const n={id,label,x:x+(c.planned||id==='entry'?0:U.riR(r,-2,2))+.5,y:y+(c.planned||id==='entry'?0:U.riR(r,-2,2))+.5,rx,ry,art,entrances:[]};
      n.combatSpace={x0:n.x-3,y0:n.y-3,x1:n.x+3,y1:n.y+3};
      nodes[id]=n;f.landmarks.push(n);
    }
    const inside=(x,y)=>x>=1&&y>=1&&x<m.w-1&&y<m.h-1;
    const open=(x,y,path=false)=>{if(!inside(x,y))return;const i=idx(m,x,y);setWall(m,x,y,0);if(path)m.floor[i]=4;};
    const ellipse=(n,rx=n.rx,ry=n.ry)=>{
      for(let y=Math.floor(n.y-ry-1);y<=n.y+ry+1;y++)for(let x=Math.floor(n.x-rx-1);x<=n.x+rx+1;x++){
        const a=Math.atan2((y+.5-n.y)/ry,(x+.5-n.x)/rx),edge=1+.045*Math.sin(a*5+n.x)+.035*Math.cos(a*3+n.y);
        if(((x+.5-n.x)/rx)**2+((y+.5-n.y)/ry)**2<=edge)open(x,y);
      }
    };
    for(const n of f.landmarks){
      if(zoneId==='shattered_temple'){
        for(let y=Math.floor(n.y-n.ry);y<=n.y+n.ry;y++)for(let x=Math.floor(n.x-n.rx);x<=n.x+n.rx;x++)open(x,y);
      }else ellipse(n,n.rx+(c.outdoor?3:0),n.ry+(c.outdoor?3:0));
    }
    function connect(aId,bId,optional=false){
      const a=nodes[aId],b=nodes[bId],horizontalFirst=r()<.5;
      // Midpoint doglegs vary by seed but always enter the authored room centers.
      let bend=Math.round((horizontalFirst?a.x+b.x:a.y+b.y)/2)+U.riR(r,-4,4)+.5;
      if(c.planned)for(const band of c.layoutBands)if(band.axis===(horizontalFirst?'x':'y')&&Math.abs(bend-band.at)<7)bend=band.at+(bend<band.at?-7:7)+.5;
      let points=horizontalFirst?[{x:a.x,y:a.y},{x:bend,y:a.y},{x:bend,y:b.y},{x:b.x,y:b.y}]:
        [{x:a.x,y:a.y},{x:a.x,y:bend},{x:b.x,y:bend},{x:b.x,y:b.y}];
      if(c.outdoor&&!c.planned)points=settlementCurve(points.map(p=>[p.x,p.y]));
      const width=c.outdoor?13:7,route={from:aId,to:bId,optional,width,points};f.routes.push(route);
      for(const [n,ordered,to] of [[a,points,bId],[b,points.slice().reverse(),aId]]){
        const p=ordered.find(p=>p.x!==n.x||p.y!==n.y),dx=p.x-n.x,dy=p.y-n.y;
        const t=Math.min(1,1/Math.sqrt((dx/(n.rx-2))**2+(dy/(n.ry-2))**2));
        n.entrances.push({to,x:n.x+dx*t,y:n.y+dy*t,width});
      }
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k],steps=Math.max(1,Math.ceil(Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y))));
        for(let t=0;t<=steps;t++){
          const x=Math.round(U.lerp(a.x,b.x,t/(steps||1))-.5),y=Math.round(U.lerp(a.y,b.y,t/(steps||1))-.5);
          const shoulder=width/2+(c.outdoor?1.5:1)*(1+Math.sin((x+y)*.23+a.x*.1));
          for(let oy=-Math.ceil(shoulder);oy<=shoulder;oy++)for(let ox=-Math.ceil(shoulder);ox<=shoulder;ox++)
            if(ox*ox+oy*oy<=shoulder**2)open(x+ox,y+oy,ox*ox+oy*oy<=6.25);
        }
      }
    }
    for(const [a,b,optional] of c.edges)connect(a,b,!!optional);
    for(const [a,choices] of c.branches)connect(U.pickR(r,choices),a,true);
    const distanceToRoutes=(x,y)=>Math.min(...f.routes.flatMap(ro=>ro.points.slice(1).map((b,i)=>{
      const a=ro.points[i],dx=b.x-a.x,dy=b.y-a.y,t=U.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
    })));
    const entry=nodes.entry;
    if(zoneId==='north_wild'){
      for(let x=0;x<entry.x;x++)for(let y=entry.y-3|0;y<=entry.y+3;y++){
        setWall(m,x,y,0);m.floor[idx(m,x,y)]=4;
      }
      m.exits.push({x0:0,y0:entry.y-2.5,x1:1.4,y1:entry.y+2.5,target:'frosthaven',spawnKey:'from_wild',label:'Frosthaven'});
      m.spawns.from_camp={x:3.5,y:entry.y};
    }else{
      addProp(m,'stairs',entry.x-3,entry.y-1,{blocks:false});
      m.exits.push({x0:entry.x-4.4,y0:entry.y-2.6,x1:entry.x-1.6,y1:entry.y+.4,target:'north_wild',spawnKey:c.returnKey,label:'The Fallen North'});
      m.spawns.from_wild={x:entry.x,y:entry.y+1.5};
    }
    m.spawns.default={...(m.spawns.from_camp||m.spawns.from_wild)};m.spawns.portal={x:entry.x+1,y:entry.y+2};
    const shrine=zoneId==='north_wild'?nodes.watch:entry;
    addProp(m,'shrine',shrine.x+3,shrine.y+3,{blocks:false,interact:'shrine',label:'Waystone'});
    addLight(m,shrine.x+3,shrine.y+3,4,'#abd5df',false);
    m.shrine={x:shrine.x+3,y:shrine.y+4.5};m.spawns.shrine={...m.shrine};
    for(const [id,target,key,label] of c.gates||[]){
      const n=nodes[id],x=n.x+3,y=n.y+2;
      m.exits.push({x0:x-1.4,y0:y-.8,x1:x+1.4,y1:y+1.2,target,spawnKey:'from_wild',label});
      m.spawns[key]={x,y:y+2.5};n.exit={x,y,target};
      addProp(m,target==='shattered_temple'?'monasterygate':'cryptdoor',x,y-1,{blocks:false});
      addLight(m,x,y,4.5,target==='shattered_temple'?'#a6cee5':'#b4becc',false);
    }
    if(c.boss){
      const n=nodes[c.bossNode];m.monsterSpawns.push({id:c.boss,x:n.x,y:n.y,boss:true});
      const a={bossId:c.boss,x0:Math.floor(n.x)-10,y0:Math.floor(n.y)-10,x1:Math.floor(n.x)+11,y1:Math.floor(n.y)+11,cx:n.x,cy:n.y};
      for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)open(x,y);
      if(c.boss==='korvath'){m.bossArena=a;a.approach={x:n.x,y:a.y0-1.5};}
      f.reserved.push({...a,kind:'boss'});f.arenaReserved=true;
      addProp(m,'chest',n.x+6,n.y+6,{blocks:false,lootable:true,rich:true});
    }
    // Broad geological shelves replace a mountain billboard on every wall tile.
    // The two outdoor ascents have explicit five-wide continuous ramps.
    const bands=(c.layoutBands||layoutBands(zoneId,c)).map(b=>({...b,highSide:b.side}));
    const baseAt=(x,y)=>{
      let h=0;for(const b of bands)if(((b.axis==='x'?x:y)-b.at)*b.highSide>=0)h=b.high;return h;
    };
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      m.elev[idx(m,x,y)]=baseAt(x,y);
    }
    for(const b of bands)for(const ro of f.routes)for(let k=1;k<ro.points.length;k++){
      const a=ro.points[k-1],z=ro.points[k],axis=b.axis,other=axis==='x'?'y':'x';
      if(a[axis]===z[axis]||Math.min(a[axis],z[axis])>b.at||Math.max(a[axis],z[axis])<b.at)continue;
      const cross=Math.floor(a[other]),start=b.highSide>0?b.at-2:b.at+1;
      const ramp={x:axis==='x'?start:cross,y:axis==='y'?start:cross,dx:axis==='x'?b.highSide:0,dy:axis==='y'?b.highSide:0,width:5,length:4,low:b.low,high:b.high};
      if(m.ramps.some(r=>Math.hypot(r.x-ramp.x,r.y-ramp.y)<6))continue;
      for(let t=-1;t<=4;t++)for(let w=-2;w<=2;w++){
        const x=ramp.x+ramp.dx*t+(ramp.dy?w:0),y=ramp.y+ramp.dy*t+(ramp.dx?w:0);
        open(x,y,true);m.elev[idx(m,x,y)]=t===-1?ramp.low:t===4?ramp.high:baseAt(x,y);
      }
      m.ramps.push(ramp);
    }
    for(const a of f.reserved)for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)m.elev[idx(m,x,y)]=0;
    if(zoneId==='deepfreeze_cavern'){
      const n=nodes.spring,code=DATA.HAZARD_BY_ID.spring;
      for(let y=n.y-4|0;y<=n.y+4;y++)for(let x=n.x-4|0;x<=n.x+4;x++)
        if(Math.hypot(x+.5-n.x,y+.5-n.y)<=3.6)setHaz(m,x,y,code);
      addLight(m,n.x,n.y,7,'#9fe8ff',false);
    }
    TerrainSurface.rebuild(m);
    const protectedPoint=(x,y,pad=0)=>Object.values(m.spawns).some(p=>Math.hypot(p.x-x,p.y-y)<3+pad)||
      f.reserved.some(a=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad)||
      m.ramps.some(a=>Math.hypot(x-a.x-a.dx*2,y-a.y-a.dy*2)<6+pad);
    function architecture(n){
      if(!n.art)return;
      // Large art is behind the playable court, with a real multi-tile footprint.
      const span=['temple','minehead','spring','summit'].includes(n.art)?5:4;
      if(n.art==='spring'){
        // The spring's low rim belongs to the ground plane, not a solid object.
        f.decals.push({type:'frontier_spring',x:n.x,y:n.y,scale:1,alpha:.9});return;
      }
      let placement=null;
      for(const radius of [6,9,12])for(const [dx,dy] of [[-1,-1],[0,-1],[-1,0],[1,-1],[-1,1],[1,0],[0,1],[1,1]]){
        if(placement)break;
        const x=n.x+dx*radius,y=n.y+dy*radius,footprint={x0:Math.floor(x-span/2),y0:Math.floor(y-span/2),x1:Math.floor(x-span/2)+span,y1:Math.floor(y-span/2)+span};
        const cells=[];for(let yy=footprint.y0;yy<footprint.y1;yy++)for(let xx=footprint.x0;xx<footprint.x1;xx++)cells.push([xx,yy]);
        if(cells.every(([xx,yy])=>inside(xx,yy)&&!protectedPoint(xx+.5,yy+.5)&&distanceToRoutes(xx+.5,yy+.5)>=3&&baseAt(xx,yy)===baseAt(n.x,n.y)))placement={x,y,footprint,cells};
      }
      if(!placement)throw Error('No safe landmark footprint: '+zoneId+'/'+n.id);
      const {x,y,footprint,cells}=placement;
      for(const [xx,yy] of cells){setWall(m,xx,yy,0);block(m,xx,yy);m.elev[idx(m,xx,yy)]=baseAt(xx,yy);}
      const peakArt=zoneId==='shardpeak_shrine'&&({memorial:['memorial','Ice-carved Memorial'],pilgrim_stones:['prayer_flags','Prayer-flag Posts'],tollhouse:['gatehouse','Ruined Mountain Gatehouse'],shelter:['windbreak','Stone Windbreak Shelter']})[n.art];
      const pr=addProp(m,peakArt?peakArt[0]:n.art,x,y,{artZone:peakArt?'shardpeak':'frontier',blocks:true,footprint,building:true,landmarkId:n.id,...(peakArt?{label:peakArt[1]}:{})});
      m.buildings.push(pr);f.reserved.push({...footprint,kind:'architecture',landmarkId:n.id});
      n.footprint=footprint;addLight(m,x+1,y+2,c.outdoor?5:6,'#ffb775');
    }
    for(const n of f.landmarks)architecture(n);
    // A few composed rear silhouettes occupy solid scenery, away from the road.
    // Their entire bases are blocked; the courts retain clear sight lines.
    if(c.outdoor)for(const n of f.landmarks)for(const [dx,dy] of [[-14,-12],[12,-16]]){
      const x=Math.floor(n.x+dx)+.5,y=Math.floor(n.y+dy)+.5;
      const footprint={x0:Math.floor(x)-3,y0:Math.floor(y)-3,x1:Math.floor(x)+4,y1:Math.floor(y)+4};
      let solid=true;
      for(let yy=footprint.y0;yy<footprint.y1;yy++)for(let xx=footprint.x0;xx<footprint.x1;xx++)if(!inside(xx,yy)||!m.walls[idx(m,xx,yy)])solid=false;
      if(solid){f.scenery.push({x,y,variant:U.riR(r,0,5),scale:1.7,footprint});f.reserved.push({...footprint,kind:'scenery',landmarkId:n.id});}
    }
    const safe=(x,y)=>TerrainSurface.supported(m,x,y,.4)&&!protectedPoint(x,y)&&!m.props.some(p=>Math.hypot(x-p.x,y-p.y)<1.4);
    if(zoneId==='north_wild')for(const id of ['watch_beacon','burial_beacon','quarry_beacon']){
      const n=nodes[id];f.anchors.beacons.push({id,x:n.x,y:n.y});
    }
    if(zoneId==='mines')for(let i=0;i<3;i++){
      const n=nodes['refuge_'+i],p={x:n.x+3,y:n.y+2};
      m.npcs.push({id:DATA.SURVIVOR_IDS[i],...p,survivor:true,sid:'mines_surv_'+i});
      f.anchors.survivors.push({id:'mines_surv_'+i,...p});addLight(m,p.x,p.y,6,'#ffcb8a');
      addProp(m,'brazier',p.x-1,p.y+1,{blocks:false});
    }
    for(const id of c.rewards){
      const n=nodes[id];addProp(m,'chest',n.x+2,n.y+2,{blocks:false,lootable:true,rich:true,landmarkId:id});
      addLight(m,n.x+2,n.y+2,3,'#d6bc8b',false);
    }
    if(nodes.caravan){const n=nodes.caravan;addProp(m,'cart',n.x-5,n.y-4,{blocks:true});addLooseProp(m,'crate',n.x+5,n.y-3,{breakable:true,landmarkId:'caravan'});}
    // Floor marks use authored pixels and are composed once into terrain chunks.
    for(const n of f.landmarks){
      n.elevation=baseAt(n.x,n.y);
      if(n.id!==c.bossNode&&zoneId!=='mines')f.decals.push({type:zoneId==='shattered_temple'?'frontier_paving':'frontier_rubble',x:n.x,y:n.y,scale:1.5,alpha:.72});
      if(n.id!=='entry'&&n.id!==c.bossNode&&!n.id.includes('beacon')&&safe(n.x+3,n.y-2))f.anchors.events.push({id:n.id,x:n.x+3,y:n.y-2});
      for(let j=0;j<7;j++){
        const a=r()*Math.PI*2,x=Math.floor(n.x+Math.cos(a)*(n.rx-2))+.5,y=Math.floor(n.y+Math.sin(a)*(n.ry-2))+.5;
        if(!safe(x,y)||distanceToRoutes(x,y)<3.2)continue;
        const type=zoneId==='mines'?U.pickR(r,['crate','barrel','rock']):zoneId==='shattered_temple'?U.pickR(r,['pillar','urn','grave']):U.pickR(r,['rock','deadtree','grave']);
        addLooseProp(m,type,x,y,{blocks:false,breakable:['crate','barrel','urn'].includes(type),seed:U.riR(r,1,9999)});
      }
    }
    if(zoneId==='mines')for(const ro of f.routes)for(let k=1;k<ro.points.length;k++){
      const a=ro.points[k-1],b=ro.points[k],len=Math.hypot(b.x-a.x,b.y-a.y);
      if(len<1)continue;
      const spans=Math.max(1,Math.round(len/4.4)),turn=a.x===b.x;
      for(let i=0;i<spans;i++){
        const t=(i+.5)/spans;
        f.decals.push({type:'frontier_tracks',x:U.lerp(a.x,b.x,t),y:U.lerp(a.y,b.y,t),turn,runLength:len/spans,alpha:.82});
      }
    }
    const combat=f.landmarks.filter(n=>n.id!=='entry'&&n.id!==c.bossNode);
    for(let k=0;k<c.packs;k++){
      const court=combat[k%combat.length];
      const n=zoneId==='shardpeak_shrine'&&court.id==='lee'&&k>=combat.length?nodes.windward:court,elite=c.rewards.includes(n.id)&&k<combat.length;
      if(zoneId==='mines'&&DATA.FAMILY_TERRITORIES.mines[n.id]==='shardbound'){
        const random=U.rng(seed^U.hash('mine-crystal:'+k));let point=null;
        for(let attempt=0;attempt<200&&!point;attempt++){
          const x=Math.floor(n.x+(random()-.5)*(n.rx*2-4))+.5,y=Math.floor(n.y+(random()-.5)*(n.ry*2-4))+.5;
          if(safe(x,y)&&!m.props.some(p=>Math.hypot(x-p.x,y-p.y)<2)&&!f.anchors.survivors.some(p=>Math.hypot(x-p.x,y-p.y)<3))point={x,y};
        }
        if(!point)throw Error('No safe mine crystal position: '+k);
        addProp(m,'mine_crystal',point.x,point.y,{blocks:false,breakable:true,behavior:'crystal',visualDone:'mine_crystal_broken',label:'Jewel-bearing Crystal',landmarkId:n.id,propId:'mines:crystal:'+k});
        f.encounters.push({landmarkId:n.id,role:'crystal',spawns:[]});continue;
      }
      const members=DATA.familyMembers(zoneId,n,r),type=members[0];
      const def=DATA.ENEMIES[type],count=def.pack?U.riR(r,def.pack[0],def.pack[1]):U.riR(r,2,4),anchor={x:n.x+(k%2?4:-1),y:n.y+(k%3?2:5)};
      const group={landmarkId:n.id,role:'family',elite,spawns:[]};
      for(let i=0;i<count;i++){
        const id=members[i%members.length],body=.34*(DATA.ENEMIES[id].big||1)*(elite&&i===0?1.18:1);
        let pos=null;for(let attempt=0;attempt<50&&!pos;attempt++){
          const x=Math.floor(anchor.x+U.riR(r,-3,3))+.5,y=Math.floor(anchor.y+U.riR(r,-3,3))+.5;
          if(safe(x,y)&&TerrainSurface.supported(m,x,y,body)&&
            !m.monsterSpawns.some(o=>Math.hypot(x-o.x,y-o.y)<body+.34*(DATA.ENEMIES[o.id].big||1)*(o.elite?1.18:1)+.15)&&
            !f.anchors.beacons.some(b=>Math.hypot(x-b.x,y-b.y)<2)&&!f.anchors.survivors.some(b=>Math.hypot(x-b.x,y-b.y)<3))pos={x,y};
        }
        if(pos){const sp={id,...pos,elite:elite&&i===0,minion:elite&&i>0,landmarkId:n.id};m.monsterSpawns.push(sp);group.spawns.push(sp);}
      }
      f.encounters.push(group);
    }
    // Finalize surface after every footprint is known. Placement never relies on
    // a later nearest-walkable teleport to rescue a disconnected objective.
    bakeMinimap(m);TerrainSurface.rebuild(m);m.hasElev=m.elev.some(v=>v>0);
    m.terrainDiagnostics={ramps:m.ramps.length,raisedTiles:m.elev.reduce((n,h)=>n+(h>0),0)};
    return m;
  }
  /* Act II: stable places, seeded connective routes, and flooded negative space.
     Navigation remains in the ordinary grids; scenic water is never a hazard. */
  const ACT2 = {
    weeping_marsh:{size:164,dark:.40,outdoor:true,population:136,entryKey:'from_camp',shrine:'bell',
      nodes:[['entry','The broken landing causeway',12,86,9,9],['hamlet','The abandoned stilt hamlet',39,85,14,12,'stilt_hut'],
        ['bell','The leaning bell crossroads',67,72,14,13,'bell_tower'],['graveyard','The flooded graveyard',80,113,15,12,'ossuary'],
        ['monastery','The monastery forecourt',128,81,15,14,'cloister'],['procession','The last procession',136,128,13,13,'root_crown'],
        ['reeds','The northern reed passage',70,22,13,12,'submerged_shrine'],['pools','The drowned sluice',119,34,13,12,'nesting_roots'],
        ['wreck','The lost ferry',31,124,11,9,'boat_wreck']],
      edges:[['entry','hamlet'],['hamlet','bell'],['bell','graveyard'],['graveyard','monastery'],['monastery','bell'],
        ['monastery','procession'],['bell','reeds'],['monastery','pools'],['hamlet','wreck',true],['wreck','graveyard',true]],
      gates:[['monastery','drowned_crypt','from_drowned','monastery_out'],['reeds','hollow_reeds','from_reeds','reeds_out'],
        ['pools','spawn_pools','from_pools','sluice_out'],['procession','ritual_site','from_ritual','ritual_out']],rewards:['wreck','graveyard']},
    drowned_crypt:{size:128,dark:.52,population:96,entryKey:'from_wild',returnKey:'from_drowned',threshold:'monastery_in',shrine:'entry',stone:true,
      nodes:[['entry','The monastery descent',18,20,12,10],['cloister','The flooded cloister',52,26,15,12,'cloister'],
        ['ossuary','The drowned ossuary',39,70,14,12,'ossuary'],['aisle','The dry processional aisle',78,73,12,11,'cloister'],
        ['nave','The Choir nave',104,105,15,15,'cloister'],['reliquary','The lost reliquary',99,31,12,11,'submerged_shrine'],
        ['stores','The votive chamber',27,105,11,10,'ossuary']],
      edges:[['entry','cloister'],['cloister','ossuary'],['ossuary','aisle'],['aisle','nave'],['aisle','reliquary',true],['reliquary','cloister',true],['ossuary','stores',true]],rewards:['reliquary','stores'],ritual:'nave'},
    hollow_reeds:{size:128,dark:.43,outdoor:true,population:96,entryKey:'from_wild',returnKey:'from_reeds',threshold:'reeds_in',shrine:'entry',boards:true,
      nodes:[['entry','Beneath the reed arch',17,23,12,10],['fork','The split boardwalk',46,31,12,11,'reed_clump'],
        ['boats','The boat graveyard',30,76,15,12,'boat_wreck'],['grove','The silent grove',82,52,15,14,'nesting_roots'],
        ['island','The drowned willow island',72,99,12,12,'stilt_hut'],['shrine','The submerged shrine',106,99,14,13,'submerged_shrine'],
        ['skiff','The sunken ferryman cache',27,107,10,9,'boat_wreck']],
      edges:[['entry','fork'],['fork','boats'],['fork','grove'],['boats','island'],['island','shrine'],['grove','shrine'],['boats','skiff',true]],rewards:['skiff'],herald:'shrine'},
    spawn_pools:{size:128,dark:.49,population:99,entryKey:'from_wild',returnKey:'from_pools',threshold:'sluice_in',shrine:'entry',
      nodes:[['entry','Inside the drowned sluice',18,20,12,10],['nursery','The pale nursery',49,28,14,11,'nesting_roots'],
        ['cistern','The collapsed cistern',57,66,16,15,'cloister'],['west','The western egg banks',27,92,12,13,'nesting_roots'],
        ['east','The root sluice',100,62,13,14,'ossuary'],['brood','The Brood Mother basin',95,106,15,15,'nesting_roots'],
        ['nest','The abandoned nest',101,24,11,10,'boat_wreck']],
      edges:[['entry','nursery'],['nursery','cistern'],['cistern','west'],['west','brood'],['cistern','east'],['east','brood'],['nursery','nest',true]],rewards:['nest'],boss:'brood_mother',bossNode:'brood'},
    ritual_site:{size:128,dark:.48,population:96,entryKey:'from_wild',returnKey:'from_ritual',threshold:'ritual_in',shrine:'entry',stone:true,
      nodes:[['entry','The broken processional gate',17,20,12,10],['stalls','The drowned choir stalls',47,29,15,12,'ossuary'],
        ['gallery','The root galleries',42,74,14,13,'cloister'],['side','The silent side gallery',89,57,12,12,'nesting_roots'],
        ['threshold','The last dry threshold',78,90,12,11,'submerged_shrine'],['basin','The Mire Mother basin',107,109,15,15,'root_crown'],
        ['offering','The forgotten offerings',22,108,10,10,'submerged_shrine']],
      edges:[['entry','stalls'],['stalls','gallery'],['gallery','threshold'],['gallery','side'],['side','threshold'],['threshold','basin'],['gallery','offering',true]],rewards:['offering'],boss:'mire_mother',bossNode:'basin'}
  };
  function genAct2(zoneId,seed){
    const c=planComposition(zoneId,seed,ACT2[zoneId]),m=blank(zoneId,c.size,c.size),r=U.rng(seed^U.hash(zoneId)^0x2ac720);
    m.zone={...m.zone,dark:c.dark};m.outdoor=!!c.outdoor;m.rain=!!c.outdoor&&r()<.6;
    m.surfaceVersion=1;m.ramps=[];m.buildings=[];m.blocked.fill(1);
    scatterFloor(m,U.rng(seed^27));
    const f=m.act2={revision:1,seed,identity:zoneId,landmarks:[],routes:[],reserved:[],
      anchors:{events:[],story:{},ritual:null},decals:[],encounters:[],water:new Uint8Array(m.w*m.h).fill(1),arenaReserved:false};
    const nodes={},inside=(x,y)=>x>=1&&y>=1&&x<m.w-1&&y<m.h-1;
    const open=(x,y,path=false)=>{if(!inside(x,y))return;const i=idx(m,x,y);m.walls[i]=m.blocked[i]=f.water[i]=0;if(path)m.floor[i]=4;};
    for(const [id,label,x,y,rx,ry,art] of c.nodes){
      const n={id,label,x:x+(c.planned||id==='entry'?0:U.riR(r,-2,2))+.5,y:y+(c.planned||id==='entry'?0:U.riR(r,-2,2))+.5,rx,ry,art,entrances:[]};
      n.combatSpace={x0:n.x-4,y0:n.y-4,x1:n.x+4,y1:n.y+4};nodes[id]=n;f.landmarks.push(n);
      for(let yy=Math.floor(n.y-ry);yy<=n.y+ry;yy++)for(let xx=Math.floor(n.x-rx);xx<=n.x+rx;xx++){
        const dx=(xx+.5-n.x)/rx,dy=(yy+.5-n.y)/ry,angle=Math.atan2(dy,dx);
        const stone=c.stone||(zoneId==='spawn_pools'&&(id==='cistern'||id==='entry'));
        // Broken quays, cross-vaults, reed fingers and scalloped spawning beds.
        let shape=stone?Math.max(Math.abs(dx),Math.abs(dy)):dx*dx+dy*dy;
        if(id==='landing')shape=Math.max(Math.abs(dx),Math.abs(dy))+(dy>.32&&Math.abs(dx)>.28?.38:0);
        else if(zoneId==='drowned_crypt')shape=Math.max(shape,Math.min(Math.abs(dx),Math.abs(dy))*1.58);
        else if(zoneId==='spawn_pools'&&!stone)shape-=.16*Math.cos(5*angle);
        else if(zoneId==='hollow_reeds')shape-=.18*Math.cos(4*angle+.4);
        else if(zoneId==='ritual_site')shape=Math.max(shape,(Math.abs(dx)+Math.abs(dy))*.67);
        if(shape< (stone?.94:1+.08*Math.sin(angle*3+x)+.045*Math.sin(angle*7+y)))open(xx,yy);
      }
    }
    const distSeg=(x,y,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=U.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);};
    for(const [from,to,optional=false] of c.edges){
      const a=nodes[from],b=nodes[to],mid={x:Math.round((a.x+b.x)/2)+.5+U.riR(r,-3,3),y:Math.round((a.y+b.y)/2)+.5+U.riR(r,-3,3)};
      // Two short diagonals avoid the repeated right-angle hallway silhouette.
      // Architectural aisles still approach each court along its axis.
      const horizontal=Math.abs(a.x-b.x)>Math.abs(a.y-b.y);
      const quay=from==='landing'||to==='landing';
      const points=c.stone||c.boards||quay?(horizontal?
        [{x:a.x,y:a.y},{x:mid.x,y:a.y},{x:mid.x,y:b.y},{x:b.x,y:b.y}]:
        [{x:a.x,y:a.y},{x:a.x,y:mid.y},{x:b.x,y:mid.y},{x:b.x,y:b.y}]):
        [{x:a.x,y:a.y},mid,{x:b.x,y:b.y}];
      const width=quay||optional?5:zoneId==='ritual_site'?9:7,ro={from,to,optional,width,points,quay};f.routes.push(ro);
      for(const [n,p,other] of [[a,points[1],to],[b,points.at(-2),from]]){
        const dx=p.x-n.x,dy=p.y-n.y,t=Math.min(1,1/Math.sqrt((dx/(n.rx-3))**2+(dy/(n.ry-3))**2||1));
        n.entrances.push({to:other,x:n.x+dx*t,y:n.y+dy*t,width});
      }
      for(let k=1;k<points.length;k++){
        const p=points[k-1],q=points[k],length=Math.hypot(q.x-p.x,q.y-p.y);
        for(let step=0;step<=Math.ceil(length*2);step++){
          const t=step/Math.max(1,Math.ceil(length*2)),x=U.lerp(p.x,q.x,t),y=U.lerp(p.y,q.y,t);
          for(let oy=-5;oy<=5;oy++)for(let ox=-5;ox<=5;ox++){
            const xx=Math.floor(x)+ox,yy=Math.floor(y)+oy,d=Math.hypot(xx+.5-x,yy+.5-y);
            // Wide, slowly varying shoulders read as wetland rather than tubes.
            // Route centers and the original guaranteed clear width stay intact.
            const shoulder=c.outdoor&&!quay?1.2+.8*Math.sin(xx*.17+yy*.11+seed%19):0;
            if(d<=width/2+.6+shoulder)open(xx,yy,d<=2.6);
          }
        }
        if(c.boards||quay)for(let d=1;d<length;d+=3.8)f.decals.push({type:Math.abs(q.x-p.x)>Math.abs(q.y-p.y)?'act2_boardwalk_y':'act2_boardwalk_x',x:U.lerp(p.x,q.x,d/length),y:U.lerp(p.y,q.y,d/length),scale:1,alpha:1});
      }
    }
    const routeDistance=(x,y)=>Math.min(...f.routes.flatMap(ro=>ro.points.slice(1).map((b,k)=>distSeg(x,y,ro.points[k],b))));
    const reserve=(kind,p,radius=3)=>f.reserved.push({kind,x0:p.x-radius,y0:p.y-radius,x1:p.x+radius,y1:p.y+radius});
    const entry=nodes.entry;
    m.spawns[c.entryKey]={x:entry.x,y:entry.y+2};m.spawns.default={...m.spawns[c.entryKey]};m.spawns.portal={x:entry.x+2,y:entry.y+3};
    if(zoneId==='weeping_marsh'){
      for(let x=0;x<=entry.x;x++)for(let y=entry.y-3|0;y<=entry.y+3;y++){const i=idx(m,x,y);m.blocked[i]=f.water[i]=0;m.floor[i]=4;}
      m.exits.push({x0:0,y0:entry.y-2.5,x1:1.4,y1:entry.y+2.5,target:'marshcamp',spawnKey:'from_wild',label:'Greywater Landing'});
      m.spawns.from_camp={x:3.5,y:entry.y};m.spawns.default={...m.spawns.from_camp};
    }
    const shrine=nodes[c.shrine];
    addProp(m,'shrine',shrine.x+4,shrine.y+2,{blocks:false,interact:'shrine',label:'Waystone'});
    m.shrine={x:shrine.x+4,y:shrine.y+3.5};m.spawns.shrine={...m.shrine};addLight(m,shrine.x+4,shrine.y+2,5,'#a7d0d5',false);
    for(const p of Object.values(m.spawns))reserve('arrival',p);
    for(const n of f.landmarks)f.reserved.push({...n.combatSpace,kind:'combat',landmarkId:n.id});
    // Boss and quest spaces are laid out before architecture. Never clear them afterwards.
    const arenaNode=nodes[c.bossNode||c.ritual];
    if(arenaNode){
      const n=arenaNode,a={bossId:c.boss||'choirmaster',x0:Math.floor(n.x)-10,y0:Math.floor(n.y)-10,x1:Math.floor(n.x)+11,y1:Math.floor(n.y)+11,cx:n.x,cy:n.y};
      for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)open(x,y);
      f.reserved.push({...a,kind:'arena',landmarkId:n.id});f.arenaReserved=true;f.arena=a;
      if(c.boss){m.monsterSpawns.push({id:c.boss,x:n.x,y:n.y,boss:true});addProp(m,'chest',n.x+7,n.y+7,{blocks:false,lootable:true,rich:true});}
      if(c.boss==='mire_mother'){m.bossArena={...a,approach:{x:n.x-10.5,y:n.y}};f.anchors.story.mire_shard={x:n.x+2,y:n.y+2};}
      if(c.ritual)f.anchors.ritual={id:'drowned_ritual',x:n.x,y:n.y};
    }
    const protectedPoint=(x,y,pad=0)=>f.reserved.some(a=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad);
    function solidArt(type,x,y,landmarkId,span=4){
      const footprint={x0:Math.floor(x-span/2),y0:Math.floor(y-span/2),x1:Math.floor(x-span/2)+span,y1:Math.floor(y-span/2)+span};
      for(let yy=footprint.y0;yy<footprint.y1;yy++)for(let xx=footprint.x0;xx<footprint.x1;xx++){
        if(!inside(xx,yy))throw Error('Act 2 architecture outside map: '+type);
        const i=idx(m,xx,yy);m.blocked[i]=1;m.walls[i]=f.water[i]=0;
      }
      const p=addProp(m,type,x,y,{artZone:'act2',blocks:true,building:true,footprint,landmarkId});m.buildings.push(p);
      f.reserved.push({...footprint,kind:'architecture',landmarkId});return p;
    }
    function threshold(n,type,target,key,returnKey){
      // Seat the doorway on an outer bank, clear of every existing route and
      // protected court. Its passage is open; only the flanking banks are solid.
      const organic=type.startsWith('reeds'),ritual=type.startsWith('ritual'),half=organic||ritual?1.5:1;
      let point;
      for(const back of [0,3,6,9])for(const dx of [0,-4,4,-7,7,-11,11,-15,15]){
        if(point)break;
        const x=Math.floor(n.x+dx)+.5,y=Math.floor(n.y-n.ry)-back+.5;
        const cells=[];for(let yy=Math.floor(y-1);yy<=Math.floor(y+1);yy++)for(let xx=Math.floor(x-6.5);xx<=Math.floor(x+6.5);xx++)if(Math.abs(xx+.5-x)>=half)cells.push([xx,yy]);
        if(cells.every(([xx,yy])=>inside(xx,yy)&&!protectedPoint(xx+.5,yy+.5,.5)&&routeDistance(xx+.5,yy+.5)>4.2))point={x,y};
      }
      if(!point)throw Error('No clear Act 2 threshold seat: '+zoneId+'/'+n.id);
      const {x,y}=point,id=n.id+'_'+type;
      // The broad approach tapers only at the authored doorway; the landmark
      // routes retain their original clearance and endpoints.
      const approach={x,y:y+1.6},arrival={x,y:y+4.5};
      for(let yy=Math.floor(y-(organic?5:2));yy<=n.y;yy++){
        const t=U.clamp((yy-y-4)/Math.max(1,n.y-y-4),0,1),cx=U.lerp(x,n.x,t),radius=yy<y-1?3.7:U.lerp(half,3.7,U.clamp((yy-y)/6,0,1));
        for(let xx=Math.floor(cx-radius);xx<=cx+radius;xx++)open(xx,yy,true);
      }
      const footprints=[];
      for(const side of [-1,1]){
        const a={x0:side<0?x-6.5:x+half,y0:Math.floor(y-1),x1:side<0?x-half:x+6.5,y1:Math.floor(y+1)+1};
        footprints.push(a);
        for(let yy=a.y0;yy<a.y1;yy++)for(let xx=Math.ceil(a.x0-.5);xx+.5<a.x1;xx++){
          const i=idx(m,xx,yy);m.blocked[i]=1;m.walls[i]=f.water[i]=0;
        }
        f.reserved.push({...a,kind:'architecture',landmarkId:n.id});
      }
      const th={id,act:2,revision:1,type,landmarkId:n.id,opening:{x,y,halfWidth:half,height:organic?64:100},approach,arrival,
        footprints,connections:[{x:x-5,y},{x:x+5,y}],parts:[]};
      const part=(asset,px,py)=>{
        const p=addProp(m,asset,px,py,{building:true,blocks:false,thresholdId:id});
        th.parts.push({asset,x:px,y:py});return p;
      };
      if(organic){
        part('passage_cypresses',x,y).displayScale=.84;
      }else if(ritual){
        if(target==='ritual_site')part('passage_ritual',x,y).displayScale=.91;
        else part('a2threshold_monastery_in',x,y);
        for(const side of [-1,1])addLight(m,x+side*2.25,y+1.3,4,'#ec8a47',true);
      }else if(target==='drowned_crypt')part('passage_ruined_nave',x,y).displayScale=1.12;
      else if(target==='spawn_pools')part('passage_culvert',x,y).displayScale=1.08;
      else part('a2threshold_'+type,x,y);
      if(!organic&&zoneId==='weeping_marsh'){
        // The indoor returns are fitted to the room perimeter by Act2Boundaries.
        for(const side of [-1,1]){
          const px=x+side*5.05;
          part('a2boundary_root_east',px,y+.32);
          part('a2threshold_reeds_in_'+(side<0?'left':'right'),px+side*.36,y+.9).displayScale=.77;
        }
      }
      m.thresholds??=[];m.thresholds.push(th);
      reserve('threshold',approach,4);reserve('arrival',arrival,3);
      // Overlap the planks through the bend and land exactly on the route node.
      // A fixed stride left an isolated last board short of the existing deck.
      const first=organic?y+1.5:y,steps=Math.max(1,Math.ceil((n.y-first)/(organic?1.2:2.7)));
      for(let i=0;i<=steps;i++){const yy=U.lerp(first,n.y,i/steps),t=U.clamp((yy-y-4)/Math.max(1,n.y-y-4),0,1);f.decals.push({type:organic?'act2_boardwalk_x':'act2_paving',x:U.lerp(x,n.x,t),y:yy,scale:organic?.7:.65,alpha:1});}
      const ex={x0:x-half+.2,y0:y-.5,x1:x+half-.2,y1:y+1.8,target,spawnKey:key,label:DATA.ZONES[target].name,thresholdId:id};
      m.exits.push(ex);
      if(returnKey)m.spawns[returnKey]={...arrival};
      else {m.spawns[c.entryKey]={...arrival};m.spawns.default={...arrival};}
      n.exit={...approach,target};addLight(m,x,y+1,4,organic?'#9fbda0':'#9db9cd',false);
    }
    if(c.threshold)threshold(entry,c.threshold,'weeping_marsh',c.returnKey);
    for(const [id,target,key,type] of c.gates||[])threshold(nodes[id],type,target,'from_wild',key);
    for(const n of f.landmarks){
      if(!n.art||n.art==='reed_clump')continue;
      let spot=null;
      const span=n.art==='root_crown'?6:4;
      const offsets=[...(n===arenaNode||n.art==='root_crown'?[[-14,4],[4,-14]]:[]),...[9,12,15].flatMap(radius=>[[-1,-1],[0,-1],[-1,0],[1,-1],[-1,1],[1,0],[0,1]].map(([x,y])=>[x*radius,y*radius]))];
      for(const [dx,dy] of offsets){
        if(spot)break;const x=n.x+dx,y=n.y+dy;
        const cells=[];for(let yy=Math.floor(y-span/2);yy<Math.floor(y-span/2)+span;yy++)for(let xx=Math.floor(x-span/2);xx<Math.floor(x-span/2)+span;xx++)cells.push([xx,yy]);
        if(cells.every(([x,y])=>inside(x,y)&&!protectedPoint(x+.5,y+.5,1)&&routeDistance(x+.5,y+.5)>4))spot={x,y};
      }
      if(!spot)throw Error('No Act 2 landmark seat: '+zoneId+'/'+n.id);
      const p=solidArt(n.art,spot.x,spot.y,n.id,span);n.footprint=p.footprint;n.artPosition=spot;
      addLight(m,spot.x+2,spot.y+3,7,n.id==='hamlet'||n.id==='bell'?'#d6b185':c.stone?'#a0bac8':'#9fb79e',false);
    }
    // Paving/root mats are irregular authored decals. Basin centers remain clear.
    for(const n of f.landmarks){
      if(n!==arenaNode)f.decals.push({type:c.stone?'act2_paving':'act2_root_mat',x:n.x,y:n.y,scale:1.3,alpha:.7});
      if(c.rewards.includes(n.id))addProp(m,'chest',n.x+2,n.y+3,{blocks:false,lootable:true,rich:true,landmarkId:n.id});
      if(n.id!=='entry'&&n!==arenaNode&&!n.exit){const p={id:n.id,x:n.x+3,y:n.y-2};f.anchors.events.push(p);}
      for(let j=0;j<10;j++){
        const a=j*Math.PI/5+r()*.25,x=Math.floor(n.x+Math.cos(a)*(n.rx-1))+.5,y=Math.floor(n.y+Math.sin(a)*(n.ry-1))+.5;
        if(!inside(x|0,y|0)||protectedPoint(x,y,1)||routeDistance(x,y)<4)continue;
        const type=j%4===0?'votives':j%3===0?'water_edge':'reed_clump';
        if(type==='water_edge')f.decals.push({type:'act2_water_edge',x,y,alpha:.9,scale:1});
        else addLooseProp(m,type,x,y,{artZone:'act2',blocks:false,landmarkId:n.id});
      }
      for(let j=0;j<3;j++){
        const x=n.x+U.riR(r,-7,7),y=n.y+U.riR(r,-7,7);
        if(!walkable(m,x,y)||protectedPoint(x,y)||routeDistance(x,y)<3.5)continue;
        addLooseProp(m,c.stone?'urn':'barrel',x,y,{blocks:false,breakable:true});
      }
    }
    // Small existing bog hazards occupy optional bank pockets, never bridges or arenas.
    for(const n of f.landmarks)for(let j=0;j<2;j++){
      const x=Math.floor(n.x+(j?-1:1)*(n.rx-4)),y=Math.floor(n.y+n.ry-4);
      for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++)if(walkable(m,x+ox,y+oy)&&!protectedPoint(x+ox+.5,y+oy+.5,1)&&routeDistance(x+ox+.5,y+oy+.5)>4)setHaz(m,x+ox,y+oy,DATA.HAZARD_BY_ID.bog);
    }
    // Preserve individual quotas and specialist pressure, but keep each brood
    // together in its own court instead of distributing a sampler everywhere.
    const combat=f.landmarks.filter(n=>n.id!=='entry'&&n!==arenaNode),target=c.population+U.riR(r,-5,5),occupied=[];
    const quotas=DATA.ACT2_COMBAT.quotas(zoneId,target-m.monsterSpawns.length),groups=[];
    f.combatRevision=DATA.ACT2_COMBAT.revision;f.quotas=Object.fromEntries(quotas.map(q=>[q.id,q.count]));
    const take=(role,family)=>{const pool=quotas.filter(q=>q.count>0&&DATA.monsterFamily(q.id)===family&&DATA.ACT2_COMBAT.role(q.id)===role);if(!pool.length)return null;const q=U.pickR(r,pool);q.count--;return q.id;};
    while(quotas.some(q=>q.count)){
      const family=DATA.monsterFamily(quotas.find(q=>q.count).id),ids=[];let id=take('specialist',family);if(id)ids.push(id);
      for(let i=0;i<2;i++){id=take('ranged',family);if(id)ids.push(id);}
      while(ids.length<5){id=take('melee',family);if(!id)break;ids.push(id);}groups.push(ids);
    }
    const families=[...new Set(groups.map(ids=>DATA.monsterFamily(ids[0])))],territories={},available=combat.slice();
    // Reserve one fitting landmark per family before assigning spare courts.
    for(const family of families.slice().sort((a,b)=>groups.filter(g=>DATA.monsterFamily(g[0])===b).length-groups.filter(g=>DATA.monsterFamily(g[0])===a).length)){
      const preferred=available.find(n=>DATA.familyAt(zoneId,n)===family)||available.find(n=>new RegExp(DATA.MONSTER_FAMILIES[family].habitat,'i').test(n.id+' '+n.label))||available[0];
      territories[family]=[preferred];available.splice(available.indexOf(preferred),1);
    }
    for(const n of available){const family=DATA.familyAt(zoneId,n);(territories[family] ||= []).push(n);}
    const choirCourt=zoneId==='weeping_marsh'?nodes.bell:zoneId==='ritual_site'?nodes.threshold:null;
    if(choirCourt){
      const choir=territories.silent_choir;
      const owner=Object.values(territories).find(list=>list.includes(choirCourt));
      const i=owner.indexOf(choirCourt);[owner[i],choir[0]]=[choir[0],owner[i]];
    }
    const familyVisits={};
    const fits=(x,y,radius)=>{
      for(let yy=Math.floor(y-radius);yy<=Math.floor(y+radius);yy++)for(let xx=Math.floor(x-radius);xx<=Math.floor(x+radius);xx++)if(!walkable(m,xx,yy)||m.hazard[idx(m,xx,yy)])return false;
      return !Object.values(m.spawns).some(s=>Math.hypot(s.x-x,s.y-y)<8+radius)&&
        !f.reserved.some(a=>['arena','threshold'].includes(a.kind)&&x>=a.x0-2-radius&&x<a.x1+2+radius&&y>=a.y0-2-radius&&y<a.y1+2+radius)&&
        !m.props.some(p=>Math.hypot(p.x-x,p.y-y)<radius+.8)&&!occupied.some(p=>Math.hypot(p.x-x,p.y-y)<p.radius+radius+.25);
    };
    for(let group=0;group<groups.length;group++){
      const family=DATA.monsterFamily(groups[group][0]),visit=familyVisits[family]||0;familyVisits[family]=visit+1;
      const courts=territories[family],n=courts[visit%courts.length],entry=n.entrances[0]||nodes.entry,angle=Math.atan2(n.y-entry.y,n.x-entry.x),forward={x:Math.cos(angle),y:Math.sin(angle)};
      const ring=Math.floor(visit/courts.length),a=ring*2.4+n.x,anchor={x:n.x+Math.cos(a)*5,y:n.y+Math.sin(a)*5};
      const encounter={id:'act2_'+group,landmarkId:n.id,role:'mixed',forward,spawns:[]};
      const ids=groups[group].sort((a,b)=>({specialist:0,ranged:1,melee:2}[DATA.ACT2_COMBAT.role(a)]-({specialist:0,ranged:1,melee:2}[DATA.ACT2_COMBAT.role(b)])));
      for(let j=0;j<ids.length;j++){
        const id=ids[j],role=DATA.ACT2_COMBAT.role(id),elite=j===0&&group===combat.findIndex(n=>c.rewards.includes(n.id)),radius=.34*(DATA.ENEMIES[id].big||1)*(elite?1.18:1),side=role==='ranged'?2:role==='melee'?-2:0;
        const ideal={x:anchor.x+forward.x*side,y:anchor.y+forward.y*side};let point=null;
        // Search the court, with support and full body clearance even for elites.
        const candidates=[];
        for(let y=Math.floor(n.y-n.ry+2);y<n.y+n.ry-2;y++)for(let x=Math.floor(n.x-n.rx+2);x<n.x+n.rx-2;x++){
          const px=x+.5,py=y+.5,depth=(px-anchor.x)*forward.x+(py-anchor.y)*forward.y;
          if(role==='ranged'&&depth<.5||role==='melee'&&depth>-.5)continue;
          if(fits(px,py,radius))candidates.push({x:px,y:py,score:Math.hypot(px-ideal.x,py-ideal.y)+r()*.35});
        }
        candidates.sort((a,b)=>a.score-b.score);point=candidates[0];
        if(!point)throw Error('Act 2 encounter has no supported seat: '+zoneId+'/'+n.id+'/'+id);
        const sp={id,x:point.x,y:point.y,landmarkId:n.id,encounterId:encounter.id,role,elite};
        m.monsterSpawns.push(sp);encounter.spawns.push(sp);occupied.push({...sp,radius});
      }
      f.encounters.push(encounter);
    }
    if(c.herald){const n=nodes[c.herald];m.monsterSpawns.push({id:'choir_herald',x:n.x,y:n.y,landmarkId:n.id,journeyActor:'shrine_herald'});}
    bakeMinimap(m);TerrainSurface.rebuild(m);m.hasElev=false;
    return m;
  }
  /* Act III: composed imperial ruins. All coordinates use the existing map
     bounds; authored rooms reserve their circulation before any solid art. */
  const ACT3 = {
    desert_wastes:{size:164,outdoor:true,dark:.28,packs:40,ground:'sand',decal:'paving',
      nodes:[['entry','The excavation checkpoint',24,83,10,9,'checkpoint','court'],['caravan','The caravan court',43,72,12,10,'colossus','court'],
        ['crossroads','The unearthed crossroads',68,70,12,12,'crane','court'],['market','The buried arcade',62,42,11,10,'market_gate','court'],
        ['tombs','The split pylons',89,43,11,10,'tomb_gate','court'],['palace','The imperial forecourt',119,69,14,12,'palace_gate','court'],
        ['flats','The fractured aqueduct',98,99,12,10,'aqueduct_gate','basin'],['sanctum','The chained mausoleum',63,105,12,10,'mausoleum_gate','court'],
        ['overlook','The colossus overlook',36,108,10,9,'colossus','basin']],
      edges:[['entry','caravan'],['caravan','crossroads'],['crossroads','market'],['market','tombs'],['tombs','palace'],['palace','flats'],['flats','sanctum'],['sanctum','crossroads']],
      branches:[['overlook',['caravan','sanctum']]],rewards:['overlook'],
      gates:[['market','underground_market','from_market'],['tombs','sand_tombs','from_tombs'],['palace','khal_palace','from_palace'],['flats','shard_flats','from_flats'],['sanctum','tomb_sanctum','from_sanctum']]},
    underground_market:{size:128,dark:.42,packs:14,ground:'market',decal:'paving',gate:'market_gate',returnKey:'from_market',
      nodes:[['entry','The merchant descent',25,71,10,9,'market_gate','court'],['bazaar','The buried bazaar',48,67,11,11,'awning','court'],
        ['relay_0','The scales court',45,40,10,9,'stall','court'],['relay_1','The bronze exchange',78,38,11,9,'columns','court'],
        ['relay_2','The caravan arcade',84,73,11,10,'stall','court'],['stores','The sealed storeroom',58,97,10,9,'awning','court']],
      edges:[['entry','bazaar'],['bazaar','relay_0'],['relay_0','relay_1'],['relay_1','relay_2'],['relay_2','bazaar']],branches:[['stores',['bazaar','relay_2']]],rewards:['stores'],
      story:{market_relay_0:'relay_0',market_relay_1:'relay_1',market_relay_2:'relay_2'}},
    sand_tombs:{size:128,dark:.52,packs:39,ground:'tomb',decal:'rubble',gate:'tomb_gate',returnKey:'from_tombs',
      nodes:[['entry','The split pylon descent',25,70,10,9,'tomb_gate','court'],['burial','The burial galleries',47,47,10,11,'sarcophagus','gallery'],
        ['engine','The turning chamber',72,67,13,13,'mechanism','round'],['prison','Ilyan’s prison',91,38,11,10,'sarcophagus','court'],
        ['vault','The sand-filled vault',98,91,10,10,'mechanism','round'],['reliquary','The forgotten reliquary',43,95,10,9,'sarcophagus','gallery']],
      edges:[['entry','burial'],['burial','engine'],['engine','prison'],['prison','vault'],['vault','engine'],['engine','entry']],
      branches:[['reliquary',['entry','vault','burial']]],rewards:['reliquary'],story:{imprisoned_scholar:'prison'}},
    khal_palace:{size:128,dark:.40,packs:13,ground:'palace',decal:'mosaic',gate:'palace_gate',returnKey:'from_palace',boss:'azram',bossNode:'throne',
      nodes:[['entry','The imperial gate',24,73,10,10,'palace_gate','court'],['avenue','The processional avenue',46,72,12,9,'columns','gallery'],
        ['audience','The audience court',66,59,12,12,'colossus','court'],['west','The western gallery',45,36,11,9,'columns','gallery'],
        ['east','The treasury gallery',79,89,11,9,'columns','gallery'],['approach','The gilded threshold',88,58,9,10,'columns','court'],
        ['throne','Azram’s throne',100,28,14,14,'throne','court']],
      edges:[['entry','avenue'],['avenue','audience'],['audience','approach'],['approach','throne'],['avenue','west'],['west','approach'],['audience','east'],['east','approach']],
      branches:[],rewards:['east'],story:{fortress_map:'throne'}},
    shard_flats:{size:128,outdoor:true,dark:.26,packs:22,ground:'sand',decal:'sand_drift',gate:'aqueduct_gate',returnKey:'from_flats',
      nodes:[['entry','The broken aqueduct',24,68,11,10,'aqueduct_gate','basin'],['basin','The exposed shard basin',49,71,13,13,'shards','basin'],
        ['causeway','The imperial causeway',75,47,12,11,'aqueduct','basin'],['quarry','The crystal quarry',97,76,12,13,'shards','basin'],
        ['lowroad','The low sand road',68,98,12,10,'crane','basin'],['overlook','The shard overlook',92,23,10,9,'colossus','basin']],
      edges:[['entry','basin'],['basin','causeway'],['causeway','quarry'],['quarry','lowroad'],['lowroad','basin']],branches:[['overlook',['causeway','quarry']]],rewards:['overlook']},
    tomb_sanctum:{size:128,dark:.50,packs:38,ground:'tomb',decal:'mosaic',gate:'mausoleum_gate',returnKey:'from_sanctum',boss:'chained_sovereign',bossNode:'sovereign',
      nodes:[['entry','The chained descent',25,73,10,9,'mausoleum_gate','court'],['procession','The funerary procession',48,65,12,9,'sarcophagus','gallery'],
        ['ossuary','The circular ossuary',73,68,13,13,'sarcophagus','round'],['vigil','The last vigil',77,40,11,10,'columns','court'],
        ['sovereign','The sovereign’s chamber',101,26,14,14,'mausoleum_gate','round'],['reliquary','The chain reliquary',100,95,10,9,'sarcophagus','gallery']],
      edges:[['entry','procession'],['procession','ossuary'],['ossuary','vigil'],['vigil','sovereign']],branches:[['reliquary',['ossuary','vigil']]],rewards:['reliquary']}
  };
  function genAct3(zoneId,seed) {
    const c=planComposition(zoneId,seed,ACT3[zoneId]),m=blank(zoneId,c.size,c.size),r=U.rng(seed^U.hash(zoneId)^0x3ab17);
    m.zone={...m.zone,dark:c.dark};m.outdoor=!!c.outdoor;m.surfaceVersion=1;m.ramps=[];m.buildings=[];
    m.walls.fill(1);m.blocked.fill(1);scatterFloor(m,U.rng(seed^13));
    const f=m.composition=m.act3={revision:2,seed,identity:zoneId,terrainWalls:true,landmarks:[],routes:[],reserved:[],
      anchors:{story:{},guards:{},events:[]},decals:[],scenery:[],encounters:[],arenaReserved:true,ground:c.ground};
    const nodes={},inside=(x,y)=>x>1&&y>1&&x<m.w-2&&y<m.h-2;
    const open=(x,y,path=false)=>{if(!inside(x,y))return;setWall(m,x,y,0);if(path)m.floor[idx(m,x,y)]=4;};
    for(const [id,label,x,y,rx,ry,art,shape] of c.nodes){
      const n={id,label,x:x+(c.planned||id==='entry'?0:U.riR(r,-2,2))+.5,y:y+(c.planned||id==='entry'?0:U.riR(r,-2,2))+.5,rx,ry,art,shape};nodes[id]=n;f.landmarks.push(n);
      n.combatSpace={x0:n.x-3,y0:n.y-3,x1:n.x+3,y1:n.y+3};
      for(let yy=Math.floor(n.y-ry);yy<=n.y+ry;yy++)for(let xx=Math.floor(n.x-rx);xx<=n.x+rx;xx++){
        const dx=Math.abs(xx+.5-n.x)/rx,dy=Math.abs(yy+.5-n.y)/ry;
        const valid=shape==='dial'?Math.min(dx,dy)<.25||dx+dy<1.38:
          shape==='round'?dx*dx+dy*dy<1:shape==='basin'?dx*dx+dy*dy<1+.12*Math.sin(xx*.7+yy*.3):
          shape==='gallery'?Math.min(dx,dy)<.54:Math.max(dx,dy)<1&&dx+dy<(id===c.bossNode?1.9:zoneId==='khal_palace'?1.38:1.72);
        if(valid)open(xx,yy,shape==='gallery');
      }
    }
    function connect(from,to,optional=false){
      const a=nodes[from],b=nodes[to],horizontal=Math.abs(a.x-b.x)>Math.abs(a.y-b.y);
      let bend=Math.round((horizontal?a.x+b.x:a.y+b.y)/2)+U.riR(r,-3,3)+.5;
      const crossingBand=zoneId==='shard_flats'&&!horizontal?(c.layoutBands?.[0].at??58):zoneId==='tomb_sanctum'&&horizontal?(c.layoutBands?.[0].at??60):null;
      // A route must finish its ramp before turning across the upper landing.
      if(crossingBand!==null&&Math.abs(bend-crossingBand)<6)bend=crossingBand+(bend<crossingBand?-6:6)+.5;
      const points=horizontal?[a,{x:bend,y:a.y},{x:bend,y:b.y},b]:[a,{x:a.x,y:bend},{x:b.x,y:bend},b];
      const boulevard=!optional&&!crossingBand&&(zoneId==='khal_palace'||zoneId==='desert_wastes')&&(to!=='survey'&&from!=='survey');
      f.routes.push({from,to,optional,width:boulevard?7:5,points:points.map(p=>({x:p.x,y:p.y}))});
      for(let k=1;k<points.length;k++){
        const a=points[k-1],b=points[k],steps=Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y));
        for(let t=0;t<=steps;t++){const x=Math.floor(U.lerp(a.x,b.x,t/(steps||1))),y=Math.floor(U.lerp(a.y,b.y,t/(steps||1)));
          const rad=boulevard?4:3;
          for(let oy=-rad;oy<=rad;oy++)for(let ox=-rad;ox<=rad;ox++)if(ox*ox+oy*oy<=rad*rad+3)open(x+ox,y+oy,Math.abs(ox)<=2&&Math.abs(oy)<=2);
        }
      }
    }
    for(const [a,b,optional] of c.edges)connect(a,b,!!optional);
    for(const [id,choices] of c.branches){const shuffled=choices.slice();const first=U.riR(r,0,shuffled.length-1),second=(first+1)%shuffled.length;connect(shuffled[first],id,true);connect(id,shuffled[second],true);}
    const entry=nodes.entry;
    if(zoneId==='desert_wastes'){
      for(let x=0;x<entry.x;x++)for(let y=Math.floor(entry.y)-2;y<=entry.y+2;y++){setWall(m,x,y,0);m.floor[idx(m,x,y)]=4;}
      m.exits.push({x0:0,y0:entry.y-2.5,x1:1.5,y1:entry.y+2.5,target:'khalcamp',spawnKey:'from_wild',label:'The Dig Camp'});
      m.spawns.from_camp={x:entry.x,y:entry.y+3};
    }else m.spawns.from_wild={x:entry.x,y:entry.y+3};
    m.spawns.default={...(m.spawns.from_camp||m.spawns.from_wild)};m.spawns.portal={x:entry.x+2,y:entry.y+3};
    const shrine=zoneId==='desert_wastes'?nodes.crossroads:entry;
    addProp(m,'shrine',shrine.x+5,shrine.y+4,{blocks:false,interact:'shrine',label:'Waystone'});
    m.shrine={x:shrine.x+5,y:shrine.y+5.5};m.spawns.shrine={...m.shrine};addLight(m,shrine.x+5,shrine.y+4,4,'#a9d4ca',false);
    // Elevation uses the same connected surface as walking, picking and shadows.
    const band=(c.layoutBands||layoutBands(zoneId,c))[0]||null;
    const height=(x,y)=>band&&((band.axis==='x'?x:y)-band.at)*band.side>=0?2:0;
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)m.elev[idx(m,x,y)]=height(x,y)+(m.walls[idx(m,x,y)]?(c.outdoor?2:4):0);
    if(band)for(const ro of f.routes)for(let k=1;k<ro.points.length;k++){
      const a=ro.points[k-1],b=ro.points[k],axis=band.axis,other=axis==='x'?'y':'x';
      if(a[axis]===b[axis]||Math.min(a[axis],b[axis])>band.at||Math.max(a[axis],b[axis])<band.at)continue;
      const cross=Math.floor(a[other]),start=band.side>0?band.at-2:band.at+1;
      const ramp={x:axis==='x'?start:cross,y:axis==='y'?start:cross,dx:axis==='x'?band.side:0,dy:axis==='y'?band.side:0,width:5,length:4,low:0,high:2};
      if(m.ramps.some(a=>a.x===ramp.x&&a.y===ramp.y))continue;
      for(let t=-1;t<=4;t++)for(let w=-2;w<=2;w++){const x=ramp.x+ramp.dx*t+(ramp.dy?w:0),y=ramp.y+ramp.dy*t+(ramp.dx?w:0);open(x,y,true);m.elev[idx(m,x,y)]=t===-1?0:t===4?2:height(x,y);}
      m.ramps.push(ramp);
    }
    if(band){
      // Join neighboring crossings into one wider landing instead of dropping
      // a route's outer lanes or giving a surface tile two ramp owners.
      const perpendicular=band.axis==='x'?'y':'x',merged=[];
      for(const ramp of m.ramps.sort((a,b)=>a[perpendicular]-b[perpendicular])){
        const last=merged.at(-1),lo=ramp[perpendicular]-2,hi=ramp[perpendicular]+2;
        if(last&&lo<=last[perpendicular]+(last.width-1)/2+1){
          const start=last[perpendicular]-(last.width-1)/2,end=Math.max(hi,last[perpendicular]+(last.width-1)/2),center=Math.floor((start+end)/2);
          last[perpendicular]=center;last.width=2*Math.max(center-start,end-center)+1;
        }else merged.push({...ramp});
      }
      m.ramps=merged;
      for(const ramp of merged)for(let t=-1;t<=4;t++)for(let w=-(ramp.width-1)/2;w<=(ramp.width-1)/2;w++){
        const x=ramp.x+ramp.dx*t+(ramp.dy?w:0),y=ramp.y+ramp.dy*t+(ramp.dx?w:0);open(x,y,true);m.elev[idx(m,x,y)]=t===-1?0:t===4?2:height(x,y);
      }
    }
    if(c.boss){const n=nodes[c.bossNode],a={bossId:c.boss,x0:Math.floor(n.x)-10,y0:Math.floor(n.y)-10,x1:Math.floor(n.x)+11,y1:Math.floor(n.y)+11,cx:n.x,cy:n.y,approach:{x:n.x,y:n.y+12}};
      for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++){open(x,y);m.elev[idx(m,x,y)]=m.hazard[idx(m,x,y)]=0;}
      m.bossArena=a;f.reserved.push({...a,kind:'boss'});m.monsterSpawns.push({id:c.boss,x:n.x,y:n.y,boss:true});
    }
    const story=f.anchors.story;
    for(const [id,node] of Object.entries(c.story||{})){const n=nodes[node];story[id]={x:n.x,y:n.y+(id==='fortress_map'?-7:0),landmarkId:node};}
    for(const obj of DATA.STORY_OBJECTS[zoneId]||[])if(obj.guards?.length){const a=story[obj.id];f.anchors.guards[obj.id]=obj.guards.map((id,j)=>({id,x:a.x+(j%2?2:-2),y:a.y+1,storyId:obj.id}));}
    const distanceToRoutes=(x,y)=>Math.min(...f.routes.flatMap(ro=>ro.points.slice(1).map((b,i)=>{const a=ro.points[i],dx=b.x-a.x,dy=b.y-a.y,t=U.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);} )));
    const protectedPoint=(x,y,pad=0)=>Object.values(m.spawns).some(p=>U.dist(x,y,p.x,p.y)<3+pad)||Object.values(story).some(p=>U.dist(x,y,p.x,p.y)<4+pad)||
      f.reserved.some(a=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad)||m.ramps.some(a=>U.dist(x,y,a.x+a.dx*2,a.y+a.dy*2)<6+pad);
    function building(type,x,y,footprints,landmarkId){
      for(const a of footprints)for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++){setWall(m,xx,yy,0);block(m,xx,yy);m.elev[idx(m,xx,yy)]=height(x,y);}
      const p=addProp(m,type,x,y,{blocks:false,artZone:'act3',building:true,footprints,landmarkId});m.buildings.push(p);
      for(const footprint of footprints)f.reserved.push({...footprint,kind:'architecture',landmarkId});return p;
    }
    function gate(n,type,target,key){
      const candidates=[{x:n.x,y:n.y-5},...Array.from({length:169},(_,i)=>({x:n.x+(i%13-6)*2,y:n.y+(Math.floor(i/13)-6)*2})).sort((a,b)=>U.dist2(a.x,a.y,n.x,n.y-5)-U.dist2(b.x,b.y,n.x,n.y-5))];
      let placement;
      for(const p of candidates){
        if(!inside(p.x,p.y)||m.walls[idx(m,p.x|0,p.y|0)]||distanceToRoutes(p.x,p.y)<2.5||protectedPoint(p.x,p.y)||height(p.x,p.y)!==height(n.x,n.y))continue;
        const x=Math.floor(p.x),y=Math.floor(p.y),footprints=[{x0:x-4,y0:y+2,x1:x-2,y1:y+4},{x0:x+2,y0:y-4,x1:x+4,y1:y-2}];
        if(footprints.some(a=>{for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)if(!inside(xx,yy)||distanceToRoutes(xx+.5,yy+.5)<3.3||protectedPoint(xx+.5,yy+.5)||height(xx,yy)!==height(p.x,p.y))return true;return false;}))continue;
        placement={...p,footprints};break;
      }
      if(!placement)throw Error('Act III entrance conflicts with reserved routes: '+zoneId+'/'+n.id);
      const {x,y,footprints}=placement;
      for(let yy=(y|0)-2;yy<=(y|0)+2;yy++)for(let xx=(x|0)-2;xx<=(x|0)+2;xx++){open(xx,yy,true);m.elev[idx(m,xx,yy)]=height(x,y);}
      f.reserved.push({x0:x-1.5,y0:y-1.5,x1:x+1.5,y1:y+1.5,kind:'threshold',landmarkId:n.id});
      // Separate piers keep the open throat traversable, never a solid billboard.
      building(type,x,y,footprints,n.id);n.entrance={x,y,target};
      if(target){m.exits.push({x0:x-1.3,y0:y-1,x1:x+1.3,y1:y+1.3,target,spawnKey:key,label:DATA.ZONES[target].name});}
      addLight(m,x,y,5,'#d6b576',false);
    }
    if(zoneId==='desert_wastes')gate(entry,'checkpoint',null,null);else gate(entry,c.gate,'desert_wastes',c.returnKey);
    for(const [id,target,key] of c.gates||[]){const n=nodes[id];gate(n,n.art,target,'from_wild');m.spawns[key]={x:n.x,y:n.y-.5};}
    for(const n of f.landmarks){
      if(n.id==='entry'||n.entrance)continue;
      let pos=null;const span=n.art==='throne'?6:n.art==='colossus'?5:4;
      for(const [dx,dy] of [[-3,-9],[5,-9],[-9,0],[9,0],[0,10],[-10,-8],[10,-10],[0,-15],...Array.from({length:48},(_,i)=>{const radius=12+Math.floor(i/16)*4,angle=-Math.PI/2+(i%16)*Math.PI/8;return [Math.round(Math.cos(angle)*radius),Math.round(Math.sin(angle)*radius)];})]){
        const x=Math.floor(n.x+dx)+.5,y=Math.floor(n.y+dy)+.5,a={x0:Math.floor(x)-span/2|0,y0:Math.floor(y)-span/2|0,x1:(Math.floor(x)-span/2|0)+span,y1:(Math.floor(y)-span/2|0)+span};
        let safe=true;for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)if(!inside(xx,yy)||protectedPoint(xx+.5,yy+.5)||distanceToRoutes(xx+.5,yy+.5)<3.3||height(xx,yy)!==height(x,y))safe=false;
        if(safe){pos={x,y,a};break;}
      }
      if(!pos)throw Error('Act III architecture has no footprint: '+zoneId+'/'+n.id);
      building(n.art,pos.x,pos.y,[pos.a],n.id);n.artPosition={x:pos.x,y:pos.y};addLight(m,pos.x,pos.y,5,'#d0aa74',false);
    }
    if(c.outdoor)for(const n of f.landmarks)for(const [dx,dy] of [[-14,-13],[14,-12]]){
      const x=Math.floor(n.x+dx)+.5,y=Math.floor(n.y+dy)+.5,a={x0:(x|0)-3,y0:(y|0)-3,x1:(x|0)+4,y1:(y|0)+4};
      let solid=true;for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)if(!inside(xx,yy)||!m.walls[idx(m,xx,yy)]||protectedPoint(xx+.5,yy+.5))solid=false;
      if(solid){f.scenery.push({x,y,variant:U.riR(r,0,5),scale:1.5,footprint:a});f.reserved.push({...a,kind:'scenery'});}
    }
    // Market courts have actual shop clusters along their edges, leaving
    // five-wide streets and the central relay combat spaces unobstructed.
    if(zoneId==='underground_market')for(const n of f.landmarks.filter(n=>n.id!=='entry'))for(const [dx,dy] of [[-8,-7],[8,6],[-7,8]]){
      const x=n.x+dx,y=n.y+dy,a={x0:(x|0)-1,y0:(y|0)-1,x1:(x|0)+2,y1:(y|0)+2};
      let valid=true;for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)if(!inside(xx,yy)||protectedPoint(xx+.5,yy+.5)||distanceToRoutes(xx+.5,yy+.5)<3.3)valid=false;
      if(valid)building(dx>0?'awning':'stall',x,y,[a],n.id);
    }
    TerrainSurface.rebuild(m);
    const safe=(x,y)=>TerrainSurface.supported(m,x,y,.4)&&!protectedPoint(x,y)&&!m.props.some(p=>U.dist(x,y,p.x,p.y)<1.5);
    if(zoneId==='shard_flats')for(const n of [nodes.basin,nodes.lowroad])for(let y=Math.floor(n.y)-6;y<n.y+7;y++)for(let x=Math.floor(n.x)-9;x<n.x+10;x++){
      if(safe(x+.5,y+.5)&&distanceToRoutes(x+.5,y+.5)>4&&U.dist(x+.5,y+.5,n.x+6,n.y+3)<4)setHaz(m,x,y,DATA.HAZARD_BY_ID.quicksand);
    }
    for(const id of c.rewards){const n=nodes[id];addProp(m,'chest',n.x+1,n.y+1,{blocks:false,lootable:true,rich:true,landmarkId:id});}
    for(const n of f.landmarks){
      n.elevation=height(n.x,n.y);f.decals.push({type:'act3_'+c.decal,x:n.x,y:n.y,scale:1.6,alpha:.9});
      if(n.id!=='entry'&&n.id!==c.bossNode&&!Object.values(story).some(p=>p.landmarkId===n.id)){
        const p={id:n.id,x:n.x-2,y:n.y+3};if(safe(p.x,p.y))f.anchors.events.push(p);
      }
      for(let k=0;k<6;k++){const angle=r()*Math.PI*2,x=Math.floor(n.x+Math.cos(angle)*(n.rx-2))+.5,y=Math.floor(n.y+Math.sin(angle)*(n.ry-2))+.5;
        if(!safe(x,y)||distanceToRoutes(x,y)<3.3)continue;
        addLooseProp(m,k%2?'urn':'crate',x,y,{blocks:false,breakable:true,seed:U.riR(r,1,9999)});
        f.decals.push({type:'act3_'+(k%2?'sand_drift':'rubble'),x,y,scale:.8,alpha:.85});
      }
    }
    for(const ro of f.routes)for(let k=1;k<ro.points.length;k++){
      const a=ro.points[k-1],b=ro.points[k],len=U.dist(a.x,a.y,b.x,b.y);
      for(let d=5;d<len;d+=9)f.decals.push({type:'act3_'+(zoneId==='desert_wastes'&&ro.from==='entry'?'tracks':c.decal==='mosaic'?'paving':c.decal),x:U.lerp(a.x,b.x,d/len),y:U.lerp(a.y,b.y,d/len),scale:1,alpha:.7,turn:a.x===b.x});
    }
    const combat=f.landmarks.filter(n=>n.id!=='entry'&&n.id!==c.bossNode),defs=Object.fromEntries(m.zone.spawns.map(id=>[id,DATA.resolveEnemy(id,zoneId)]));
    for(let k=0;k<c.packs;k++){
      const n=combat[k%combat.length],elite=c.rewards.includes(n.id)&&k<combat.length;
      const guards=k<combat.length&&(n.id==='prison'?['tomb_guard','tomb_guard']:n.id==='audience'?['gilded_thrall','tomb_guard','gilded_thrall']:null);
      const members=guards||DATA.familyMembers(zoneId,n,r);
      // Introduce one local pack, then add a complementary unit on a different
      // flank. Keep packs homogeneous for alerts and family-site ownership.
      if(!guards&&k>=combat.length){
        const first=f.encounters[k%combat.length].role;
        const options=m.zone.spawns.filter(id=>defs[id].act3Combat.role!==first);
        if(options.length&&(k<combat.length*2||k%2===0)){
          const lead=U.pickR(r,options),kin=m.zone.spawns.filter(id=>id!==lead&&DATA.monsterFamily(id)===DATA.monsterFamily(lead));
          members.splice(0,members.length,lead,...kin);
        }
      }
      const type=members[0],def=defs[type],role=def.act3Combat?.role||'melee';
      const count=guards?guards.length:def.pack?U.riR(r,def.pack[0],def.pack[1]):U.riR(r,2,4),group={landmarkId:n.id,role,elite,spawns:[]};
      const incoming=f.routes.find(ro=>ro.to===n.id),previous=f.landmarks.find(p=>p.id===incoming?.from)||f.landmarks[0];
      const angle=Math.atan2(n.y-previous.y,n.x-previous.x),forward=role==='ranged'?3.5:role==='defender'?-2:0,side=role==='flanker'?(k%2?3.5:-3.5):0;
      const flank=Math.floor(k/combat.length)*2.4+angle;
      const spread=guards?0:Math.min(5.5,.58*Math.min(n.rx,n.ry));
      const center={x:n.x+Math.cos(angle)*forward-Math.sin(angle)*side+Math.cos(flank)*spread,
        y:n.y+Math.sin(angle)*forward+Math.cos(angle)*side+Math.sin(flank)*spread};
      for(let i=0;i<count;i++){
        const id=members[i%members.length],radius=.34*(defs[id].big||1)*(elite&&i===0?1.18:1);
        let p=null;for(let attempt=0;attempt<120&&!p;attempt++){const base=attempt<40?center:n,spread=attempt<40?3:6,x=Math.floor(base.x+U.riR(r,-spread,spread))+.5,y=Math.floor(base.y+U.riR(r,-spread,spread))+.5;
          if(safe(x,y)&&TerrainSurface.supported(m,x,y,radius)&&!m.hazard[idx(m,x|0,y|0)]&&U.los((xx,yy)=>walkable(m,xx,yy),x,y,n.x,n.y)&&
            m.monsterSpawns.every(o=>U.dist(x,y,o.x,o.y)>=radius+.34*(DATA.ENEMIES[o.id].big||1)*(o.elite?1.18:1)+.15))p={x,y};
        }
        if(!p)throw Error('Act III encounter placement failed: '+zoneId+'/'+n.id);
        const spawn={id,...p,elite:elite&&i===0,minion:elite&&i>0,landmarkId:n.id};m.monsterSpawns.push(spawn);group.spawns.push(spawn);
      }f.encounters.push(group);
    }
    bakeMinimap(m);TerrainSurface.rebuild(m);m.hasElev=m.elev.some(v=>v>0);return m;
  }
  function dressAct3Camp(m){
    const e=m.exits.find(e=>e.target==='desert_wastes'),x=(e.x0+e.x1)/2-3,y=(e.y0+e.y1)/2;
    m.composition=m.act3={revision:1,identity:m.id,landmarks:[{id:'checkpoint',label:'The excavation departure',x,y,art:'checkpoint'}],routes:[],reserved:[],anchors:{story:{},events:[]},decals:[]};
    // Town services and its existing street/collision geometry stay authoritative.
    const footprints=[{x0:m.w-6,y0:y+2,x1:m.w-4,y1:y+4},{x0:m.w-2,y0:y-4,x1:m.w,y1:y-2}];
    const checkpoint=addProp(m,'checkpoint',m.w-3,y,{blocks:false,artZone:'act3',building:true,footprints,landmarkId:'checkpoint'});
    m.spawns.from_wild={x:checkpoint.x-5.5,y};
    Object.assign(e,{x0:checkpoint.x-.75,x1:checkpoint.x+.75,y0:y-1.5,y1:y+1.5});
    for(const footprint of footprints)m.buildings.push({...checkpoint,footprints:undefined,footprint});
    for(const a of footprints)for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)block(m,xx,yy);
    const tower=m.buildings.find(p=>p.type==='tower'&&p.y<20);
    if(tower){tower.type='crane';tower.artZone='act3';tower.displayScale=.55;}
    m.act3.decals.push({type:'act3_paving',x:m.w-5,y,scale:1.2,alpha:.9},{type:'act3_tracks',x:m.w-2,y,scale:.7,alpha:.8});
    bakeMinimap(m);
    return m;
  }
  // Act V. Each court has a purpose and an authored set of small packs. A
  // capital is an elite, spaces separate packs and | separates possible rolls.
  const hellHost={r:'ironhorn',s:'brand_scribe',j:'ash_jackal',w:'gorewing',e:'marrow_eel',p:'pallbearer',b:'kiln_beetle',d:'gilt_dancer',c:'crown_warden'};
  const CINDERS = {
    ash_wastes:{outdoor:true,band:50,shape:'field',reward:'monument',exit:'bastion',
      rooms:[
        ['entry','The breachhead',0,0],
        ['crossing','The broken siege line',1,0,'siege_tower','jjj rrs|rr jjwj'],
        ['kennels','Scoria kennels',2,0,'pyre','wjwj Jjj|Jwjj jww'],
        ['siege','The captured engine',1,1,'siege_engine','Rrs srrs'],
        ['crossroads','No man’s land',2,1,'pyre','rrss wjjw'],
        ['monument','Court of the Impaled',0,1,'impaled_monument','Srrs rrss'],
        ['forecourt','The burning approach',1,2,'siege_tower','wwjj Rrrs'],
        ['bastion','The fallen gate',2,2,null,'rss rrr']],
      roads:['entry crossing siege forecourt bastion','crossing kennels crossroads forecourt','monument siege crossroads'],
      cuts:['kennels siege','crossing monument','monument forecourt']},
    cinder_bastion:{band:98,shape:'fort',reward:'treasury',exit:'slag',rulerRoom:'command',
      rooms:[
        ['entry','The broken gatehouse',0,0],
        ['muster','The mustering court',1,0,'siege_tower','rrss rsr|rsrr srr'],
        ['furnace','The furnace gallery',2,0,'stacks','Bjjw wjj'],
        ['drain','The bone sluice',0,1,'ribs','eee ee'],
        ['treasury','The guarded treasury',1,1,'fallen_statue','bwjw Wjjw'],
        ['battlement','The high flue',2,1,'stacks','Srrs rrsr'],
        ['command','The casting hall',1,2,'stacks','rsr'],
        ['slag','The slag spillway',2,2,null,'bjj wwj']],
      roads:['entry muster furnace battlement','muster treasury command slag','treasury drain','treasury battlement'],
      cuts:['muster drain','furnace treasury','drain command','battlement command']},
    teeth_river:{outdoor:true,band:50,shape:'isle',reward:'pyre',exit:'landing',rulerRoom:'toll',
      rooms:[
        ['entry','The slag delta',0,0],
        ['shore','The screaming bank',1,0,'ribs','eep wjjw|wjjj eppe'],
        ['pyre','The funeral pyres',2,0,'pyre','Wjbw wjwj'],
        ['counting','The counting house',0,1,'skull','Epe pee'],
        ['teeth','The jawbone ford',1,1,'ribs','eep wjjw'],
        ['toll','The toll island',2,1,'skull','eee'],
        ['wharf','The drowned wharf',1,2,'ribs','jjbw Epep'],
        ['landing','The far landing',2,2,null,'eep epe']],
      roads:['entry shore teeth wharf landing','shore pyre toll','counting teeth toll','counting wharf'],
      cuts:['shore counting','toll wharf','pyre teeth']},
    mask_court:{shape:'gallery',reward:'vault',exit:'stage',rulerRoom:'robing',
      rooms:[
        ['entry','The empty audience',0,0],
        ['dance','The dancers’ hall',1,0,'idol','dsrs rsdr|rrds sdsr'],
        ['fear','Gallery of Fear',2,0,'idol','Www www'],
        ['mercy','Gallery of Mercy',0,1,'idol','Pee epep'],
        ['audience','The unseeing court',1,1,'spire','ppee Drss'],
        ['vault','The stolen faces',2,1,'idol','Epep eppe'],
        ['robing','The robing room',1,2,'idol','epe'],
        ['stage','The black stage',2,2,null,'drss drs']],
      roads:['entry dance fear vault','dance audience robing stage','mercy audience vault'],
      cuts:['dance mercy','mercy robing','fear audience','vault robing']},
    throne:{shape:'nave',reward:'kings',
      rooms:[
        ['entry','The Crown vestibule',0,0],
        ['kings','The gallery of fallen kings',1,0,'fallen_statue','eppe Eeee'],
        ['maw','The devouring choir',2,0,'impaled_monument','Wjbw jwjj'],
        ['pyre','The red cloister',0,1,'pyre','Scrr drs'],
        ['guard','The divided guard',1,1,'spire','wjwj Scrs'],
        ['penitents','The last procession',0,2,'spire','Peee eppe'],
        ['causeway','The ceremonial causeway',2,1,'spire','Cdsr epep'],
        ['boss','The last throne',2,2]],
      roads:['entry kings guard causeway boss','kings maw causeway','guard pyre penitents'],
      cuts:['kings pyre','guard penitents','maw guard']}
  };
  function cinderPlan(zoneId,seed){
    const spec=CINDERS[zoneId],r=U.rng(seed^U.hash('cinder courts:'+zoneId));
    const reflect=r()<.5,edges=[],nodes=[];
    for(const [id,label,col,row,art,packs] of spec.rooms){
      const end=id==='boss'||id===spec.exit;
      const x=26+(reflect?2-col:col)*48+U.riR(r,-5,5),y=26+row*48+U.riR(r,-3,3);
      const rx=end?16:U.riR(r,13,16),ry=end?15:U.riR(r,11,14);
      // Long aisles in the palace, paired octagons in the mask galleries.
      nodes.push([id,label,x,y,spec.shape==='nave'&&!end?12:rx,
        spec.shape==='nave'&&!end?17:spec.shape==='gallery'?rx:ry,art,packs]);
    }
    const road=(str,optional)=>{
      const ids=str.split(' ');
      for(let i=1;i<ids.length;i++)edges.push([ids[i-1],ids[i],optional]);
    };
    for(const line of spec.roads)road(line,false);
    const cuts=spec.cuts.slice();
    for(let n=U.riR(r,1,cuts.length-1);n;n--)road(cuts.splice(U.riR(r,0,cuts.length-1),1)[0],true);
    const route=DATA.CINDERS.route,i=route.indexOf(zoneId),prev=route[i-1],next=route[i+1];
    const gates=[['entry','return',prev,i===1?'from_wild':'from_next',i===1?'from_camp':'from_wild',DATA.ZONES[prev].name]];
    if(spec.exit)gates.push([spec.exit,'descent',next,'from_wild','from_next',DATA.ZONES[next].name]);
    return {...spec,planned:true,size:148,nodes,edges,gates};
  }
  function genCinders(zoneId,seed) {
    const c=cinderPlan(zoneId,seed),m=blank(zoneId,c.size,c.size),r=U.rng(seed^U.hash(zoneId)^0xc1ade5);
    m.outdoor=!!c.outdoor;m.surfaceVersion=1;m.ramps=[];m.buildings=[];
    m.walls.fill(1);m.blocked.fill(1);scatterFloor(m,U.rng(seed^13));
    const f=m.composition={revision:1,identity:'fallen-demon-kingdoms',seed,terrainWalls:true,
      landmarks:[],routes:[],reserved:[],decals:[],encounters:[],anchors:{events:[]},scenery:[],arenaReserved:false,band:c.band||0};
    const nodes={},inside=(x,y)=>x>=1&&y>=1&&x<m.w-1&&y<m.h-1;
    const open=(x,y,path=false)=>{if(!inside(x,y))return;setWall(m,x,y,0);if(path)m.floor[idx(m,x,y)]=4;};
    const baseAt=(x,y)=>c.band&&y>=c.band?2:0;
    for(const [id,label,x,y,rx,ry,art,packs] of c.nodes){
      const n={id,label,x:x+.5,y:y+.5,rx,ry,art,packs,entrances:[]};
      n.combatSpace={x0:n.x-4,y0:n.y-4,x1:n.x+4,y1:n.y+4};nodes[id]=n;f.landmarks.push(n);
      for(let yy=n.y-ry-1|0;yy<=n.y+ry+1;yy++)for(let xx=n.x-rx-1|0;xx<=n.x+rx+1;xx++){
        const dx=(xx+.5-n.x)/rx,dy=(yy+.5-n.y)/ry;
        const ax=Math.abs(dx),ay=Math.abs(dy);
        const insideCourt=c.shape==='field'?dx*dx+dy*dy<=1+.07*Math.sin(xx*.5+yy*.3):
          c.shape==='isle'?dx*dx+dy*dy<=.94+.12*Math.sin(xx*.45-yy*.24)+.07*Math.cos(yy*.55+xx*.19):
          c.shape==='gallery'?Math.max(ax,ay)<=1&&ax+ay<1.48:
          c.shape==='nave'&&id!=='boss'?Math.max(ax,ay)<=1&&(ax<=.76||ay<.37):
          Math.max(ax,ay)<=1;
        if(insideCourt)open(xx,yy);
      }
    }
    for(const [from,to,optional] of c.edges){
      const a=nodes[from],b=nodes[to],horizontal=Math.abs(b.x-a.x)>Math.abs(b.y-a.y);
      let bend=Math.round((horizontal?a.x+b.x:a.y+b.y)/2)+U.riR(r,-3,3)+.5;
      // A corner needs a full five-lane landing beyond the ramp's side faces.
      if(!horizontal&&c.band&&Math.abs(bend-c.band)<8)bend=c.band+(bend<c.band?-8:8)+.5;
      const points=horizontal?[a,{x:bend,y:a.y},{x:bend,y:b.y},b]:[a,{x:a.x,y:bend},{x:b.x,y:bend},b];
      f.routes.push({from,to,width:7,optional:!!optional,points:points.map(p=>({x:p.x,y:p.y}))});
      for(let k=1;k<points.length;k++){
        const p=points[k-1],q=points[k],steps=Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y));
        for(let t=0;t<=steps;t++){
          const x=Math.round(U.lerp(p.x,q.x,t/(steps||1))-.5),y=Math.round(U.lerp(p.y,q.y,t/(steps||1))-.5);
          const radius=c.shape==='isle'?12:c.shape==='field'?22:20;
          for(let oy=-4;oy<=4;oy++)for(let ox=-4;ox<=4;ox++)if(ox*ox+oy*oy<=radius)open(x+ox,y+oy,ox*ox+oy*oy<=6.25);
        }
      }
      for(const [n,ps,target] of [[a,points,to],[b,points.slice().reverse(),from]]){
        const p=ps.find(p=>p.x!==n.x||p.y!==n.y),dx=p.x-n.x,dy=p.y-n.y;
        const t=Math.min(1,1/Math.sqrt((dx/(n.rx-2))**2+(dy/(n.ry-2))**2));
        n.entrances.push({to:target,x:n.x+dx*t,y:n.y+dy*t,width:7});
      }
    }
    const routeDistance=(x,y)=>Math.min(...f.routes.flatMap(ro=>ro.points.slice(1).map((b,i)=>{
      const a=ro.points[i],dx=b.x-a.x,dy=b.y-a.y,t=U.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
    })));
    if(nodes.boss){
      const n=nodes.boss,a=m.bossArena={bossId:'vethriss',x0:n.x-10.5,y0:n.y-10.5,x1:n.x+10.5,y1:n.y+10.5,cx:n.x,cy:n.y,
        approach:{x:n.x,y:n.y-12}};
      for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)open(x,y);
      f.reserved.push({...a,kind:'boss'});f.arenaReserved=true;
      m.monsterSpawns.push({id:'vethriss',x:n.x,y:n.y,boss:true});
    }
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)m.elev[idx(m,x,y)]=baseAt(x,y)+(m.walls[idx(m,x,y)]?(c.outdoor?2:4):0);
    if(c.band)for(const ro of f.routes)for(let k=1;k<ro.points.length;k++){
      const a=ro.points[k-1],b=ro.points[k];if(a.y===b.y||Math.min(a.y,b.y)>c.band||Math.max(a.y,b.y)<c.band)continue;
      const ramp={x:a.x|0,y:c.band-2,dx:0,dy:1,width:7,length:4,low:0,high:2};
      if(m.ramps.some(p=>Math.abs(p.x-ramp.x)<8))continue;
      for(let t=-1;t<=4;t++)for(let w=-3;w<=3;w++){
        const x=ramp.x+w,y=ramp.y+t;open(x,y,true);m.elev[idx(m,x,y)]=t===-1?0:t===4?2:baseAt(x,y);
      }m.ramps.push(ramp);
    }
    const reserve=(x,y,radius,kind)=>f.reserved.push({x0:x-radius,y0:y-radius,x1:x+radius,y1:y+radius,kind});
    const protectedPoint=(x,y,pad=0)=>f.reserved.some(a=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad)||
      m.ramps.some(a=>Math.abs(x-a.x)<5+pad&&y>a.y-2-pad&&y<a.y+6+pad);
    // Reserve the northern apron now. The painted arch is seated once,
    // against the completed perimeter by cinderPassages.
    for(const [id] of c.gates){
      const n=nodes[id];reserve(n.x,n.y-n.ry,7,'apron');
    }
    const entry=nodes.entry;m.spawns.default={x:entry.x,y:entry.y};
    m.spawns.portal={x:entry.x+1,y:entry.y+2};reserve(m.spawns.portal.x,m.spawns.portal.y,3,'arrival');
    const shrine={x:entry.x+4,y:entry.y+3};
    addProp(m,'shrine',shrine.x,shrine.y,{blocks:false,interact:'shrine',label:'Waystone'});
    m.shrine={x:shrine.x,y:shrine.y+1.5};m.spawns.shrine={...m.shrine};reserve(shrine.x,shrine.y,3,'shrine');
    addLight(m,shrine.x,shrine.y,5,'#adc3cf',false);
    function architecture(n,art=n.art,forced=null,optional=false){
      if(!art)return;let pos=forced;const span=art==='throne_backdrop'?6:4;
      for(const [dx,dy] of [[-8,-8],[9,-8],[-9,7],[8,8],[-11,-6],[6,-11]]){
        if(pos)break;const x=n.x+dx,y=n.y+dy,rad=span/2;
        if(!inside(x-rad,y-rad)||!inside(x+rad,y+rad))continue;
        let safe=true;for(let yy=y-rad|0;yy<y+rad;yy++)for(let xx=x-rad|0;xx<x+rad;xx++)
          if(protectedPoint(xx+.5,yy+.5,1)||routeDistance(xx+.5,yy+.5)<3.8||baseAt(xx,yy)!==baseAt(x,y)||
            Math.abs(xx+.5-n.x)<5&&Math.abs(yy+.5-n.y)<5)safe=false;
        if(safe)pos={x,y};
      }
      if(!pos){if(optional)return;throw Error('No safe cinder landmark: '+zoneId+'/'+n.id);}
      const {x,y}=pos,fp={x0:Math.floor(x-span/2),y0:Math.floor(y-span/2),x1:Math.floor(x-span/2)+span,y1:Math.floor(y-span/2)+span};
      for(let yy=fp.y0;yy<fp.y1;yy++)for(let xx=fp.x0;xx<fp.x1;xx++){open(xx,yy);block(m,xx,yy);m.elev[idx(m,xx,yy)]=baseAt(x,y);}
      const pr=addProp(m,art,x,y,{artZone:'cinders',blocks:true,building:true,footprint:fp,landmarkId:n.id});
      m.buildings.push(pr);f.reserved.push({...fp,kind:'architecture'});n.art=art;n.artPosition={x,y};
      addLight(m,x+1,y+2,7,art==='idol'?'#b578ff':art==='spire'?'#f35936':'#ff9c50');
    }
    for(const n of f.landmarks)architecture(n);
    for(const n of f.landmarks){
      const secondary={siege:'siege_tower',crossing:'siege_engine',muster:'siege_tower',furnace:'furnace_forge',command:'furnace_forge',kings:'spire',guard:'fallen_statue',toll:'ribs',robing:'idol',causeway:'spire'}[n.id];
      if(secondary)architecture({...n},secondary,null,true);
    }
    if(nodes.boss)architecture(nodes.boss,'throne_backdrop',{x:nodes.boss.x+7,y:nodes.boss.y-14});
    if(c.outdoor)for(const n of f.landmarks)for(const [dx,dy] of [[-16,-14],[16,-18]]){
      const x=n.x+dx,y=n.y+dy,footprint={x0:Math.floor(x)-3,y0:Math.floor(y)-3,x1:Math.floor(x)+4,y1:Math.floor(y)+4};
      let solid=true;for(let yy=footprint.y0;yy<footprint.y1;yy++)for(let xx=footprint.x0;xx<footprint.x1;xx++)
        if(!inside(xx,yy)||!m.walls[idx(m,xx,yy)])solid=false;
      if(solid)f.scenery.push({x,y,variant:U.riR(r,0,5),scale:1.5,footprint});
    }
    for(const n of f.landmarks){
      n.elevation=baseAt(n.x,n.y);
      if(n.id!=='boss')f.decals.push({type:'cinders_'+(c.outdoor?'ash_drifts':'ceremonial_paving'),x:n.x,y:n.y,scale:c.outdoor?1.25:1.35,alpha:c.outdoor?.44:.55});
      if(n.id!=='boss')for(let k=0;k<3;k++)f.decals.push({type:'cinders_chain_rubble',x:n.x+U.riR(r,-9,9),y:n.y+U.riR(r,-8,8),scale:.8,alpha:.72});
      // Lava is beside the fighting floor, never across the mandatory lanes.
      if(n.id!=='entry'&&n.id!=='boss'&&(c.outdoor||n.id==='furnace'||n.id==='pyre'||n.id==='slag'||n.id==='command')){
        for(const side of [-1,1])for(let yy=n.y-9|0;yy<=n.y+9;yy++)for(let xx=n.x-12|0;xx<=n.x+12;xx++){
          const d=Math.hypot((xx+.5-n.x-side*9)/2,(yy+.5-n.y)/6);
          if(d<1&&!m.blocked[idx(m,xx,yy)]&&!protectedPoint(xx+.5,yy+.5,1)&&routeDistance(xx+.5,yy+.5)>5)setHaz(m,xx,yy,DATA.HAZARD_BY_ID.lava);
        }
      }
      addLight(m,n.x,n.y,9,zoneId==='mask_court'?'#ca95ed':zoneId==='teeth_river'?'#92dcca':c.outdoor?'#b6a994':'#ba9b83',false);
    }
    for(const n of f.landmarks)if(n.id!=='entry'&&n.id!=='boss')for(let k=0;k<5;k++){
      const x=n.x+U.riR(r,-10,10),y=n.y+U.riR(r,-8,8),i=idx(m,x|0,y|0);
      if(m.blocked[i]||m.hazard[i]||protectedPoint(x,y,1)||routeDistance(x,y)<4||Math.hypot(x-n.x,y-n.y)<6)continue;
      addLooseProp(m,U.pickR(r,['urn','crate','barrel']),x,y,{blocks:false,breakable:true});
    }
    TerrainSurface.rebuild(m);
    const safe=(x,y)=>inside(x,y)&&TerrainSurface.supported(m,x,y,.5)&&!m.hazard[idx(m,x|0,y|0)]&&!protectedPoint(x,y,1);
    const combat=f.landmarks.filter(n=>n.id!=='entry'&&n.id!=='boss');
    for(const n of combat){
      if(n.id===c.rulerRoom||DATA.STORY_OBJECTS[zoneId]?.some(o=>o.room===n.id))continue;
      const candidate=[{x:n.x+4,y:n.y+2},{x:n.x-4,y:n.y+3},{x:n.x+2,y:n.y-4}].find(p=>safe(p.x,p.y));
      if(candidate)f.anchors.events.push({id:n.id,...candidate});
    }
    const reward=nodes[c.reward];
    const rewardPos=[{x:reward.x+3,y:reward.y+3},{x:reward.x-3,y:reward.y+3}].find(p=>safe(p.x,p.y));
    if(!rewardPos)throw Error('No cinder reward floor');
    addProp(m,'chest',rewardPos.x,rewardPos.y,{blocks:false,lootable:true,rich:true,landmarkId:reward.id});
    // Ground the quest artifacts at their actual battle sites. All roads,
    // walls and large silhouettes have already claimed their footprints.
    f.anchors.story={};
    for(const obj of DATA.STORY_OBJECTS[zoneId]||[]){
      const n=nodes[obj.room],p={x:n.x,y:n.y};
      if(!safe(p.x,p.y))throw Error('Invalid Cinders objective '+obj.id);
      f.anchors.story[obj.id]=p;reserve(p.x,p.y,1.6,'story');
    }
    for(const n of combat){
      const candidates=[];
      for(let y=n.y-8;y<=n.y+8;y++)for(let x=n.x-9;x<=n.x+9;x++){
        if(!safe(x,y)||m.props.some(p=>(p.interact||p.lootable)&&Math.hypot(x-p.x,y-p.y)<2))continue;
        candidates.push({x,y});
      }
      function post(id,x,y,opts={}){
        const d=DATA.ENEMIES[id],radius=.34*(d.big||1)*(opts.elite?1.18:1);
        const score=p=>U.dist2(x,y,p.x,p.y);
        candidates.sort((a,b)=>score(a)-score(b));
        const p=candidates.find(p=>TerrainSurface.supported(m,p.x,p.y,radius)&&
          !m.monsterSpawns.some(o=>U.dist2(p.x,p.y,o.x,o.y)<(radius+.34*(DATA.ENEMIES[o.id].big||1)*(o.elite?1.18:1)+.45)**2));
        if(!p)throw Error('No Cinders post: '+zoneId+'/'+n.id);
        const sp={id,...p,landmarkId:n.id,...opts};
        m.monsterSpawns.push(sp);return sp;
      }
      const boss=c.rulerRoom===n.id;
      if(boss)post(m.zone.ruler,n.x,n.y,{boss:true});
      const packs=U.pickR(r,n.packs.split('|')).split(' ');
      // Form shallow files facing the road. Keep opposing packs close at
      // contested crossings, with archers on the outside of each file.
      const flank=r()<.5?1:-1;
      for(const [i,pack] of packs.entries()){
        const sign=flank*(i?-1:1),elite=pack[0]!==pack[0].toLowerCase();
        const group={landmarkId:n.id,elite,spawns:[]};
        for(const [j,code] of [...pack].entries()){
          const id=hellHost[code.toLowerCase()],ranged=!!DATA.ENEMIES[id].projectile;
          // Keep sentries near the crank and the relief file back by the walls.
          // Rival groups meet in the center. They may fight each other first.
          const rival=m.zone.infight&&DATA.ENEMIES[hellHost[packs[0][0].toLowerCase()]].faction!==DATA.ENEMIES[id].faction;
          const reserve=!!(boss||i&&!rival);
          const x=n.x+sign*((reserve?7:3.5)+(ranged?1.5:0));
          const y=n.y+(j-(pack.length-1)/2)*2.15+(reserve?3.8:sign*1.5);
          group.spawns.push(post(id,x,y,{elite:elite&&j===0,minion:elite&&j>0,reserve}));
        }
        group.family=DATA.monsterFamily(group.spawns[0].id);
        f.encounters.push(group);
      }
    }
    bakeMinimap(m);TerrainSurface.rebuild(m);m.hasElev=m.elev.some(v=>v>0);
    return m;
  }
  function cinderPassages(m,seed){
    const zoneId=m.id,c=cinderPlan(zoneId,seed),f=m.composition,nodes=Object.fromEntries(f.landmarks.map(n=>[n.id,n]));
    const inside=(x,y)=>x>=1&&y>=1&&x<m.w-1&&y<m.h-1;
    const baseAt=(x,y)=>f.band&&y>=f.band?2:0;
    const open=(x,y,path=false)=>{if(!inside(x,y))return;setWall(m,x,y,0);m.hazard[idx(m,x,y)]=0;if(path)m.floor[idx(m,x,y)]=4;};
    const routeDistance=(x,y)=>Math.min(...f.routes.flatMap(ro=>ro.points.slice(1).map((b,i)=>{
      const a=ro.points[i],dx=b.x-a.x,dy=b.y-a.y,t=U.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
      return Math.hypot(x-a.x-dx*t,y-a.y-dy*t);
    })));
    const reserve=(x,y,radius,kind)=>f.reserved.push({x0:x-radius,y0:y-radius,x1:x+radius,y1:y+radius,kind});
    f.reserved=f.reserved.filter(a=>a.kind!=='apron');
    m.thresholds=[];
    const protectedPoint=(x,y,pad=0)=>f.reserved.some(a=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad)||
      m.ramps.some(a=>Math.abs(x-a.x)<5+pad&&y>a.y-2-pad&&y<a.y+6+pad);
    // Seat complete painted gateways in the actual perimeter. Keep a clear
    // approach and passage; only the side piers own solid collision.
    for(const [id,art,target,spawnKey,returnKey,label] of c.gates){
      const n=nodes[id];
      let seat;
      for(const back of [0,3,6,9,12])for(const dx of [0,-4,4,-8,8,-12,12]){
        if(seat)break;
        const x=Math.floor(n.x+dx)+.5,y=Math.floor(n.y-n.ry-back)+.5;
        if(x<7||x>m.w-7||y<9||baseAt(x,y)!==baseAt(n.x,n.y))continue;
        let safe=true;
        for(const side of [-1,1])for(let yy=Math.floor(y)-1;yy<=y;yy++)for(let xx=Math.floor(x)+side*2;side<0?xx>=x-5:xx<=x+5;xx+=side)
          if(routeDistance(xx+.5,yy+.5)<4.7||protectedPoint(xx+.5,yy+.5,1))safe=false;
        if(m.props.some(p=>Math.abs(p.x-x)<7&&p.y>y-3&&p.y<y+6)||m.monsterSpawns.some(p=>Math.hypot(p.x-x,p.y-y)<8))safe=false;
        if(safe)seat={x,y};
      }
      if(!seat)throw Error('No safe cinder doorway: '+zoneId+'/'+id+'/'+seed);
      const {x,y}=seat,z=baseAt(n.x,n.y),kit=target==='hellgate'?'defense':DATA.ZONES[target].theme==='throne'||m.zone.theme==='throne'?'throne':'bastion';
      const thresholdId='act5_'+zoneId+'_'+id,approach={x,y:y+2.2},arrival={x,y:y+4.5};
      // The route into the court tapers to the three-tile doorway. Ground
      // continues behind it, so the opening never looks like a pasted scene.
      for(let yy=Math.floor(y)-7;yy<=n.y;yy++){
        const t=U.clamp((yy-y-4)/Math.max(1,n.y-y-4),0,1),cx=U.lerp(x,n.x,t),radius=yy<y+2?1.5:3;
        for(let xx=Math.floor(cx-radius);xx<=cx+radius;xx++){open(xx,yy,true);m.elev[idx(m,xx,yy)]=z;}
      }
      // Offset doors need a level apron before the route bends toward the court.
      for(let yy=Math.floor(arrival.y)-2;yy<=Math.floor(arrival.y)+2;yy++)for(let xx=Math.floor(x)-2;xx<=Math.floor(x)+2;xx++){
        open(xx,yy,true);m.elev[idx(m,xx,yy)]=z;
      }
      const pr=addProp(m,'a5env_'+kit+'_door_east',x,y,{blocks:false,building:true,landmarkId:id,label,gate:true,thresholdId,footprints:[]});
      for(const side of [-1,1]){
        const fp={x0:Math.floor(x)+(side<0?-5:2),y0:Math.floor(y)-1,x1:Math.floor(x)+(side<0?-1:6),y1:Math.floor(y)+1};
        for(let yy=fp.y0;yy<fp.y1;yy++)for(let xx=fp.x0;xx<fp.x1;xx++){setWall(m,xx,yy,1);m.elev[idx(m,xx,yy)]=z;}
        pr.footprints.push(fp);m.buildings.push({type:art,footprint:fp,gate:true});
      }
      m.thresholds??=[];m.thresholds.push({id:thresholdId,act:5,kit,axis:0,x,y,height:z,landmarkId:id,
        opening:{x,y,halfWidth:1.5,height:140,axis:0},approach,arrival,footprints:pr.footprints,
        connections:[{x:x-4,y},{x:x+4,y}],parts:[{asset:pr.type,x,y}]});
      m.exits.push({x0:x-1.2,y0:y-.5,x1:x+1.2,y1:y+1.1,target,spawnKey,label,thresholdId});
      m.spawns[returnKey]={...arrival};n.exit={x,y,target};
      reserve(x,y,7,'gate');reserve(arrival.x,arrival.y,3,'arrival');addLight(m,x,y+2,5,'#ff9c50');
    }

    m.spawns.default={...(m.spawns.from_camp||m.spawns.from_wild)};
    f.scenery=f.scenery.filter(s=>!m.thresholds.some(t=>Math.abs(s.x-t.x)<7&&Math.abs(s.y-t.y)<10));
  }
  /* Act IV: authored memory islands with seeded room assignments and links. */
  function genCathedral(zoneId,seed) {
    const side=!!DATA.ZONES[zoneId].memoryParent,heart=zoneId==='cathedral2',bastion=zoneId==='cathedral_bastion';
    const m=blank(zoneId,side?72:112,side?72:112),r=U.rng(seed^U.hash(zoneId));
    const variant=U.riR(r,0,side?1:2),baseMaterial=side?(bastion?3:2):(heart?1:0);
    m.zone={...m.zone,dark:side?(bastion?.48:.44):(heart?.54:.46)};
    m.walls.fill(1);m.blocked.fill(1);m.void=new Uint8Array(m.w*m.h).fill(1);
    m.cathedralMaterials=new Uint8Array(m.w*m.h).fill(baseMaterial);
    const c=m.cathedral={version:5,seed,variant,rooms:[],connections:[],anchors:{},reserved:[],decals:[],
      void:m.void,baseMaterial,materials:['a4v2_floor_pale','a4v2_floor_dark','a4v2_floor_ash','a4v2_floor_bastion'],arenaReserved:true};
    const nodes={},routeClearance=new Uint8Array(m.w*m.h);
    function open(x,y,mat=baseMaterial){if(x<2||y<2||x>=m.w-2||y>=m.h-2)return;const i=idx(m,x,y);m.walls[i]=m.blocked[i]=m.void[i]=0;m.floor[i]=2;m.cathedralMaterials[i]=mat;}
    function room(id,label,x,y,w,h,mat=baseMaterial){
      if(side&&variant)x=m.w-x;
      if(id!=='entry'&&id!=='sanctuary'){w+=U.riR(r,-1,1)*2;h+=U.riR(r,-1,1)*2;}
      const n={id,label,x:x+.5,y:y+.5,w,h,material:mat};nodes[id]=n;c.rooms.push(n);
      const x0=x-Math.floor(w/2),y0=y-Math.floor(h/2);
      for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++){
        const rim=Math.min(xx,w-1-xx)+Math.min(yy,h-1-yy);
        if(rim<(id==='witness'?6:id==='nave'||id.startsWith('ritual_')?7:3))continue;
        open(x0+xx,y0+yy,id==='witness'&&rim<8?1:mat);
      }
      return n;
    }
    function carveConnection(a,b,width=5,via=[]){
      a=typeof a==='string'?nodes[a]:a;b=typeof b==='string'?nodes[b]:b;
      const points=[a,...via,b].map(p=>({x:Math.floor(p.x),y:Math.floor(p.y)}));
      c.connections.push({from:a.id,to:b.id,width,points});const rad=Math.floor(width/2);
      for(let j=1;j<points.length;j++){
        const {x,y}=points[j-1],t=points[j],dx=t.x-x,dy=t.y-y,steps=Math.max(Math.abs(dx),Math.abs(dy));
        for(let k=0;k<=steps;k++){const xx=Math.round(x+dx*k/Math.max(1,steps)),yy=Math.round(y+dy*k/Math.max(1,steps));
          for(let oy=-rad;oy<=rad;oy++)for(let ox=-rad;ox<=rad;ox++){
            if(m.void[idx(m,xx+ox,yy+oy)])open(xx+ox,yy+oy);if(Math.abs(ox)<=1&&Math.abs(oy)<=1)routeClearance[idx(m,xx+ox,yy+oy)]=1;
          }
        }
      }
    }
    // The first approach into each court defines its front. Rotate the
    // defenders and their objective together when the plan is mirrored.
    function station(id,lane,depth){
      const n=nodes[id],path=c.connections.find(l=>l.to===id).points,p=path.at(-2);
      const dx=p.x-Math.floor(n.x),dy=p.y-Math.floor(n.y);
      const fx=Math.abs(dx)>Math.abs(dy)?Math.sign(dx):0,fy=fx?0:Math.sign(dy);
      return {x:n.x+fy*lane+fx*depth,y:n.y-fx*lane+fy*depth};
    }
    c.planned=true;
    const jitter=()=>U.riR(r,-2,2),route=carveConnection;
    if(heart){
      // Two adjoining cloisters. The outer walk visits all three seals in
      // order. The crossing leads straight back to the Bastion gate.
      const flip=r()<.5?1:-1,wing=32+variant*2;
      room('entry','The reliquary threshold',55-flip*12+jitter(),94,17,17);
      room('bastion','The breached procession',55+flip*11+jitter(),59+jitter(),29,25);
      room('sanctuary','The Hollow King’s throne',55+flip*wing+jitter(),21,31,31);
      room('ritual_0','The choir of silence',55-flip*wing+jitter(),59+jitter(),21,27);
      room('ritual_1','The sundered armory',55-flip*wing+jitter(),23+jitter(),25,21);
      room('ritual_2','The chamber of names',55+jitter(),23+jitter(),21,23);
      route('entry','ritual_0',7,[{x:nodes.ritual_0.x,y:94}]);
      route('ritual_0','ritual_1',7);
      route('ritual_1','ritual_2',7);
      // A copyist's cell forms a second processional loop.
      const witness=room('witness','The writing room',55+flip*wing,86,19,19,0);
      route('entry','bastion',5,[{x:nodes.bastion.x,y:94}]);
      route('entry',witness,5,[{x:witness.x,y:99}]);
      route(witness,'bastion',7,[{x:witness.x,y:nodes.bastion.y}]);
      if(variant)route('ritual_'+(variant-1),'bastion');
      route('ritual_2','bastion',7);
      route('bastion','sanctuary',9,[{x:nodes.sanctuary.x,y:nodes.bastion.y}]);
      for(let i=0;i<3;i++){
        const id='ritual_'+i;
        c.anchors['quieting_seal_'+i]=station(id,-4,-5);
        c.anchors['sword_piece_'+i]=station(id,4,-5);
        c.anchors['guard_'+i]=station(id,0,-3);
      }
      c.anchors.hell_portal={x:nodes.sanctuary.x,y:nodes.sanctuary.y-12};
    }else if(!side){
      // Enter through the nave. A gallery joins two chapels while the
      // third sits across the nave. Keep the ember gate off the gallery.
      const flip=r()<.5?1:-1,wing=35*flip;
      room('entry','The broken arrival bridge',55+flip*U.riR(r,0,9),94,17,17);
      room('nave','The nave of borrowed memories',55+jitter(),56+jitter(),29,31);
      room('sanctuary','Sanctuary of the Empty Archangel',55+jitter(),21,31,31);
      const chapels=[['cinderwatch','Cinderwatch chapel',25,23,2],['bastion','Last Bastion chapel',23,21,3],['karrhal','Mount Karrhal chapel',21,25,0]];
      const [solo,south,north]=[[0,1,2],[1,2,0],[2,1,0]][variant];
      function chapel(index,dx,y){
        const [id,label,w,h,mat]=chapels[index];
        return room(id,label,55+dx+jitter(),y+jitter(),w,h,mat);
      }
      const single=chapel(solo,-wing,55),near=chapel(south,wing,76),far=chapel(north,wing,36);
      const turn=nodes.entry.x-flip*12;
      route('entry','nave',9,[{x:turn,y:94},{x:turn,y:74},{x:nodes.nave.x,y:74}]);
      route('nave',near,7);route(near,far);
      route('nave',far,7);route('nave',single,7);
      const witness=room('witness','The singing school',55-wing,85,21,19,1);
      route('nave',witness,5,[{x:single.x+flip*13,y:76}]);
      route(single,witness,5);
      route('nave','sanctuary',9);
      for(const [i,[id]] of chapels.entries())c.anchors['trapped_soul_'+i]=station(id,0,-5);
    }else{
      // The street turns north around the market. The ramparts double
      // back above the portcullis. Both have an inner path to the flank.
      const entry=room('entry',bastion?'The shattered portcullis':'The ember gate',13,bastion?61:59,15,15);
      const approach=room('approach',bastion?'The broken defense walk':'Ashen street',13+jitter(),(bastion?41:36)+jitter(),17,17);
      const market=room('memory',bastion?'The abandoned muster':'The ruined market',(bastion?54:32)+jitter(),(bastion?43:14)+jitter(),21,19);
      const flank=room('flank',bastion?'The barracks flank':'Houses without names',56+jitter(),(bastion?14:28)+jitter(),17,17);
      room('sanctuary',bastion?'The last defense':'The watch captain’s square',bastion?15:54,bastion?15:56,23,23);
      const court=room('shortcut',bastion?'The fallen banner court':'The courtyard passage',34+jitter(),(bastion?29:36)+jitter(),13,13);
      const turn=entry.x+(variant?-10:10);
      route('entry','approach',7,[{x:turn,y:entry.y},{x:turn,y:approach.y+6},{x:approach.x,y:approach.y+6}]);
      const branch=U.riR(r,0,2);
      if(bastion||branch)route('approach','memory',7,bastion?[]:[{x:approach.x,y:market.y}]);
      route('memory','flank',7,bastion?[]:[{x:flank.x,y:market.y}]);
      if(!bastion||branch)route('approach','shortcut');
      route('shortcut','memory');
      if(branch!==1)route('shortcut','flank');
      route('flank','sanctuary',7);
      const witness=room('witness',bastion?'The field kitchen':'The lamplighter’s door',bastion?35:13,bastion?56:14,15,15,bastion?0:3);
      if(bastion){
        route('approach',witness,5);
        route(witness,'memory',5,[{x:market.x,y:witness.y}]);
      }else{
        route('approach',witness,5);
        route(witness,'memory',5);
      }
      c.encounter={id:'memory_guard',members:5};
      if(bastion)c.anchors.bastion_bell=station('memory',-5,-4);
      else c.anchors.cinder_memorial={x:market.x,y:market.y+7};
      c.anchors[bastion?'bastion_beacon':'cinder_roll']={x:court.x,y:court.y-1};
      c.anchors[bastion?'bastion_oath':'cinder_oath']=station('sanctuary',0,-5);
      addLight(m,court.x,court.y,6,bastion?'#a6d5ff':'#e8ab6b',false);
    }
    if(!side){
      const n=nodes.sanctuary,x0=Math.floor(n.x)-10,y0=Math.floor(n.y)-10;
      const a=m.bossArena={bossId:m.zone.boss,x0,y0,x1:x0+21,y1:y0+21,cx:x0+10.5,cy:y0+10.5,approach:{x:n.x+12,y:n.y}};
      for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)open(x,y);
      c.reserved.push({...a,kind:'boss'});m.monsterSpawns.push({id:m.zone.boss,x:a.cx,y:a.cy,boss:true});
    }
    const inArena=(x,y,pad=1)=>m.bossArena&&x>=m.bossArena.x0-pad&&x<m.bossArena.x1+pad&&y>=m.bossArena.y0-pad&&y<m.bossArena.y1+pad;
    for(const n of c.rooms)if(n.id!=='entry'){
      const radius=n.id==='nave'?8:4;
      c.reserved.push({kind:'combat',x0:n.x-radius,y0:n.y-radius,x1:n.x+radius,y1:n.y+radius});
    }
    function prop(type,x,y,options={}){return addProp(m,type,x,y,{blocks:false,...options});}
    function architecture(type,n,dx,dy,width=3,height=2){
      const x=n.x+dx,y=n.y+dy,footprint={x0:Math.floor(x-width/2),y0:Math.floor(y-height/2),x1:Math.floor(x-width/2)+width,y1:Math.floor(y-height/2)+height};
      if(Object.values(c.anchors).some(p=>U.dist(x,y,p.x,p.y)<4)||m.props.some(p=>U.dist(x,y,p.x,p.y)<4))return;
      if(c.reserved.some(a=>a.kind==='gate'&&x>=a.x0-2&&x<a.x1+2&&y>=a.y0-2&&y<a.y1+2))return;
      for(let yy=footprint.y0;yy<footprint.y1;yy++)for(let xx=footprint.x0;xx<footprint.x1;xx++)if(!walkable(m,xx+.5,yy+.5)||inArena(xx+.5,yy+.5,0)||routeClearance[idx(m,xx,yy)]||
        c.reserved.some(a=>a.kind==='combat'&&xx+.5>=a.x0&&xx+.5<a.x1&&yy+.5>=a.y0&&yy+.5<a.y1))return;
      for(let yy=footprint.y0;yy<footprint.y1;yy++)for(let xx=footprint.x0;xx<footprint.x1;xx++)if(xx>=0&&yy>=0&&xx<m.w&&yy<m.h)m.blocked[idx(m,xx,yy)]=1;
      const pr=prop('cathedral_'+type,x,y,{blocks:true,building:true,footprint});(m.buildings||(m.buildings=[])).push(pr);c.reserved.push({...footprint,kind:'architecture'});return pr;
    }
    function gate(n,type,target,spawnKey,returnKey,label,dx=0,dy=-4,preserve=false){
      let x,y,found=false;
      const back=Math.min(dy,-Math.floor(n.h/2)+2);
      // Gate flanks cannot consume an existing bridge or an arena. Try the
      // perimeter before opening a short extension into the surrounding void.
      for(const offset of [0,-3,3,-6,6,-9,9])for(const extra of [0,-3,-6,-9,...(n.id==='entry'?[3-back,6-back]:[])]){
        if(found)break;
        const gx=n.x+dx+offset,gy=n.y+back+extra;
        let clear=gx>7&&gx<m.w-8&&gy>5&&gy<m.h-6;
        for(let yy=-3;yy<=0;yy++)for(let xx=-6;xx<=6;xx++)if(Math.abs(xx)>=2){
          const px=Math.floor(gx)+xx,py=Math.floor(gy)+yy;
          if(inArena(px+.5,py+.5,0)||routeClearance[idx(m,px,py)]||c.reserved.some(a=>a.kind==='combat'&&px+.5>=a.x0&&px+.5<a.x1&&py+.5>=a.y0&&py+.5<a.y1))clear=false;
        }
        if(clear){x=gx;y=gy;found=true;}
      }
      if(!found)throw Error('No cathedral passage socket: '+zoneId+'/'+n.id);
      for(let yy=Math.min(Math.floor(y)-3,Math.floor(n.y)-2);yy<=Math.max(n.y+2,y+5);yy++){
        const t=U.clamp((yy-y-3)/Math.max(1,n.y-y-3),0,1),cx=U.lerp(x,n.x,t);
        for(let xx=Math.floor(cx)-3;xx<=cx+3;xx++)open(xx,yy,n.material);
      }
      const id='cathedral_'+n.id+'_'+type,footprints=[];
      for(let yy=Math.floor(y)-3;yy<=Math.floor(y)+4;yy++)for(let xx=Math.floor(x)-1;xx<=Math.floor(x)+1;xx++)open(xx,yy,n.material);
      for(const side of [-1,1]){
        const a={x0:Math.floor(x)+(side<0?-6:2),x1:Math.floor(x)+(side<0?-1:7),y0:Math.floor(y)-3,y1:Math.floor(y)+1};
        for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++){open(xx,yy,n.material);m.blocked[idx(m,xx,yy)]=1;}
        footprints.push(a);
      }
      const th={id,revision:1,type:'cathedral_'+type,opening:{x,y,axis:0,halfWidth:1.5,height:200},
        approach:{x,y:y+2},arrival:{x,y:y+4},footprints,connections:[{x:x-5,y},{x:x+5,y}],parts:[]};
      const gateProp=prop('cathedral_'+type,x,y,{building:true,gate:true,thresholdId:id});
      (m.buildings??=[]).push(...footprints.map(footprint=>({type:gateProp.type,footprint,gate:true})));
      if(DATA.ZONES[target].memoryParent)gateProp.memoryGate=target;
      th.kit=type==='arrival'?'pale':type==='cinder_gate'?'ash':type==='bastion_gate'?'bastion':'dark';
      th.environmentDoor=true;gateProp.hidden=true;
      th.parts.push({asset:gateProp.type,x,y});
      m.thresholds??=[];m.thresholds.push(th);
      m.exits.push({x0:x-1.3,y0:y-.5,x1:x+1.3,y1:y+1.5,target,spawnKey,label,reuseCachedMap:preserve,thresholdId:id});
      if(returnKey)m.spawns[returnKey]={...th.arrival};
      c.reserved.push({x0:x-6,y0:y-4,x1:x+6,y1:y+6,kind:'gate'});
      for(let yy=y+2;yy<n.y;yy+=3)c.decals.push({type:'a4env_transition_'+['pale','dark','ash','bastion'][n.material],x,y:yy,scale:1,alpha:.75});
      addLight(m,x,y,7,type==='cinder_gate'?'#dea461':'#b8b5e0',false);
    }
    const entry=nodes.entry;
    if(side){gate(entry,bastion?'bastion_gate':'cinder_gate',m.zone.memoryParent,'from_'+zoneId,'default',DATA.ZONES[m.zone.memoryParent].name,0,-4,true);m.spawns.from_parent=m.spawns.default;}
    else if(heart)gate(entry,'heart_gate','cathedral1','from_cathedral2','from_cathedral1','The Shattered Cathedral');
    else gate(entry,'arrival','khalcamp','shrine','default','The Dig Camp');
    m.spawns.default=m.spawns.default||m.spawns.from_cathedral1;m.spawns.portal={x:m.spawns.default.x+1,y:m.spawns.default.y};
    if(!side){
      const n=heart?nodes.bastion:nodes.cinderwatch,child=heart?'cathedral_bastion':'cathedral_cinderwatch';
      gate(n,heart?'bastion_gate':'cinder_gate',child,'from_parent','from_'+child,DATA.ZONES[child].name,6,-5);
      if(!heart)gate(nodes.sanctuary,'heart_gate','cathedral2','from_cathedral1','from_cathedral2','The Cathedral Heart',0,-12);
      const x=entry.x-4,y=entry.y+2;prop('shrine',x,y,{interact:'shrine',label:'Waystone'});m.shrine={x,y:y+1.5};m.spawns.shrine=m.shrine;addLight(m,x,y,6,'#cad7df',false);
    }
    const landmarks=side?{approach:bastion?'defenses':'houses',memory:bastion?'defenses':'houses',flank:bastion?'buttress':'memorial',sanctuary:bastion?'defenses':'memorial'}:
      heart?{ritual_0:'rose_window',ritual_1:'buttress',ritual_2:'mountain_shrine',bastion:'defenses',sanctuary:'throne'}:
      {nave:'rose_window',cinderwatch:'houses',bastion:'defenses',karrhal:'mountain_shrine',sanctuary:'rose_window'};
    for(const [id,type] of Object.entries(landmarks)){
      const n=nodes[id],left=-Math.floor(n.w/2)+3,right=Math.floor(n.w/2)-3,back=-Math.floor(n.h/2)+1;
      // Landmarks are required. Try authored perimeter sockets when a seeded
      // bridge or gateway occupies the preferred position.
      for(const [dx,dy] of [[-6,back],[left,back+1],[right,back+1],[left,-3],[right,3],[left,Math.floor(n.h/2)-2]]){
        const piece=architecture(type,n,dx,dy,4,2);if(piece){n.landmark={type:piece.type,x:piece.x,y:piece.y};break;}
      }
      if(!n.landmark)throw new Error('No cathedral landmark socket: '+zoneId+'/'+seed+'/'+id);
      if(id==='nave')n.processional=true;
      addLight(m,n.x,n.y,side?7:8,n.material===2?'#c7955d':heart?'#929cc8':'#8faec9',false);
    }
    // No loose dressing in combat space. Light is baked into each
    // landmark, with a single paired fire at the arrival.
    for(const sign of [-1,1]){
      const x=entry.x+sign*5,y=entry.y+4;
      if(walkable(m,x,y)&&!routeClearance[idx(m,x|0,y|0)]){
        prop('brazier',x,y,{cathedralLamp:true});addLight(m,x,y,5,'#ff9c50',true);
      }
    }
    const K='hollow_knight',P='choir_priest',S='soul_eater',W='memory_wraith',L='phantom_lancer',B='fallen_standard';
    const C='bell_colossus',V='glass_widow';
    function formation(id,ids,offset=0,profile=null){
      const final=side&&id==='sanctuary';
      // Sentinels screen the officers two tiles behind them. Skirmishers
      // close from both sides. Keep the commander first for saved guard IDs.
      const slots=ids[0]===P?[[0,0],[0,2],[2,2],[-2,2],[2,0]]:
        ids[0]===L&&ids[1]===L?[[-3,1],[3,1],[0,2],[2,3],[0,0]]:
        ids[0]===W||ids[0]===S?[[-3,1],[3,1],[0,-1],[0,3],[3,-2],[-3,-2]]:
        [[0,2],[-2,2],[2,2],[0,0],[2,0],[-2,-1]];
      for(const [i,enemy] of ids.entries()){
        const [lane,depth]=slots[i],pos=station(id,lane+offset,depth-Math.sign(offset)*3);
        const sp={id:enemy,...pos,landmarkId:id,
          elite:final&&!i,minion:final&&i>0,skillProfile:!i?profile:null,
          packId:zoneId+':'+id+':'+offset};
        if(side){
          sp.guardGroup=(bastion?'bastion_':'cinder_')+id;
          sp.storyGuardId=sp.guardGroup+'_'+i;
          if(final)sp.cathedralEncounter='memory_guard';
        }
        m.monsterSpawns.push(sp);
      }
    }
    if(side){
      formation('approach',bastion?[K,K,L,B]:[S,S,W,S]);
      formation('memory',bastion?[K,L,K,P,B,C]:[W,S,S,W,V,S]);
      formation('flank',bastion?[L,L,K,K,B]:[W,S,W,S,S]);
      formation('sanctuary',bastion?[P,K,K,L,B]:[K,K,L,K,B],0,bastion?'cathedral_priest_guardian':'cathedral_knight_guardian');
      prop('chest',nodes.sanctuary.x+4,nodes.sanctuary.y+4,{lootable:true,rich:true,encounterLock:'memory_guard',label:'The remembered cache',visual:'cathedral_reliquary',visualDone:'cathedral_reliquary_open'});
    }else{
      if(heart){
        formation('ritual_0',[C,K,K,B]);formation('ritual_1',[W,S,V,S,S]);
        formation('ritual_2',[L,K,K,L,B]);formation('bastion',[K,L,K,B,P,L]);
      }else{
        formation('nave',[K,K,K,P],-5);formation('nave',[K,L,K,L,P],5);
        formation('cinderwatch',[S,S,W,S]);formation('bastion',[K,L,K,B,P,C]);formation('karrhal',[W,S,V,W,S]);
      }
      prop('chest',nodes.sanctuary.x+12,nodes.sanctuary.y+7,{lootable:true,rich:true,visual:'cathedral_reliquary',visualDone:'cathedral_reliquary_open'});
    }
    // Side-aisle furniture is seated after encounters, so neither the seeded
    // packs nor the reserved routes/objectives can be occupied by a pew.
    if(!side)for(const n of c.rooms){
      if(n.id!=='nave')continue;
      let placed=0;
      const offset=Math.floor(n.w/2)-5;
      const end=Math.floor(n.h/2)-3;
      // A turning bridge can reserve all four corners of the nave.
      // Try both long walls before conceding the pews to the processional aisle.
      const wall=Math.floor(n.w/2)-3;
      const xs=[-offset,offset,-wall,wall,-offset+2,offset-2,-6,6,-5,5,-4,4,-3,3];
      for(const dx of xs)for(const dy of [-end,end,-end+1,end-1,-end+2,end-2,-6,6,-2,2]){

        const x=n.x+dx,y=n.y+dy;
        if(placed>=4)break;
        if([...m.monsterSpawns,...Object.values(m.spawns),...Object.values(c.anchors)].some(p=>U.dist(x,y,p.x,p.y)<4.2)||m.props.some(p=>U.dist(x,y,p.x,p.y)<2.6))continue;
        const box={x0:Math.floor(x)-2,y0:Math.floor(y)-1,x1:Math.floor(x)+2,y1:Math.floor(y)+2};
        if(c.reserved.some(a=>box.x0<a.x1+1&&box.x1>a.x0-1&&box.y0<a.y1+1&&box.y1>a.y0-1))continue;
        let clear=true;
        for(let yy=box.y0-1;yy<=box.y1;yy++)for(let xx=box.x0-1;xx<=box.x1;xx++)if(!walkable(m,xx+.5,yy+.5)||routeClearance[idx(m,xx,yy)])clear=false;
        if(clear&&architecture('pews',n,dx,dy,4,3))placed++;
      }
    }
    cathedralEnvironment(m,seed);bakeMinimap(m);return m;
  }

  function cathedralEnvironment(m,seed){
    const c=m.cathedral,kits=['pale','dark','ash','bastion'];
    const b=c.environment={revision:2,segments:[],corners:[],wings:[],supports:[],contours:[]};
    const inside=(x,y)=>x>=0&&y>=0&&x<m.w&&y<m.h;
    const land=(x,y)=>inside(x,y)&&!m.void[idx(m,x,y)];
    // Trace the union once. A bounded simplification removes tile stairs on
    // diagonal bridges without moving the navigation grid or its reservations.
    const edges=new Map(),key=(x,y)=>x+':'+y;
    function edge(x,y,xx,yy){const k=key(x,y);if(!edges.has(k))edges.set(k,[]);edges.get(k).push({x:xx,y:yy});}
    for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++)if(land(x,y)){
      if(!land(x,y-1))edge(x,y,x+1,y);
      if(!land(x+1,y))edge(x+1,y,x+1,y+1);
      if(!land(x,y+1))edge(x+1,y+1,x,y+1);
      if(!land(x-1,y))edge(x,y+1,x,y);
    }
    function simplify(points){
      if(points.length<3)return points;
      const a=points[0],z=points.at(-1),dx=z.x-a.x,dy=z.y-a.y,l=dx*dx+dy*dy;
      let far=0,at=0;
      for(let i=1;i<points.length-1;i++){
        const p=points[i],t=l?U.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/l,0,1):0;
        const d=(p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;if(d>far){far=d;at=i;}
      }
      return far>.82*.82?[...simplify(points.slice(0,at+1)).slice(0,-1),...simplify(points.slice(at))]:[a,z];
    }
    while(edges.size){
      const first=edges.keys().next().value,[x,y]=first.split(':').map(Number),points=[{x,y}];let at=first;
      do{const list=edges.get(at);if(!list)break;const p=list.pop();if(!list.length)edges.delete(at);points.push(p);at=key(p.x,p.y);}while(at!==first);
      if(points.length>3){const half=Math.floor(points.length/2);b.contours.push([...simplify(points.slice(0,half+1)).slice(0,-1),...simplify(points.slice(half)).slice(0,-1)]);}
    }
    // Texture the narrow clipped margin too; this closes tiny visual holes at
    // simplified corners while the actual blocked void remains unchanged.
    b.surface=new Uint8Array(m.w*m.h);
    for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++)if(land(x,y))
      for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++)b.surface[x+xx+(y+yy)*m.w]=1;
    function classify(x,y){
      const room=c.rooms.find(n=>Math.abs(x-n.x)<n.w/2+.5&&Math.abs(y-n.y)<n.h/2+.5);
      const mat=m.cathedralMaterials[idx(m,Math.floor(x),Math.floor(y))]??c.baseMaterial;
      return {kit:kits[mat],role:room?.id||'bridge',room};
    }
    for(let axis=0;axis<2;axis++)for(let line=1;line<(axis?m.w:m.h);line++){
      let start=-1,kind='',saved;
      const flush=end=>{
        if(start<0)return;
        for(let at=start;at<end;at+=6){
          const length=Math.min(6,end-at),x=axis?line:at,y=axis?at:line;
          const variant=((Math.imul(x,73856093)^Math.imul(y,19349663)^seed)>>>0)%4;
          const gate=m.thresholds?.some(t=>Math.abs(x-t.opening.x)<7&&Math.abs(y-t.opening.y)<4);
          const wall=!gate&&saved.role!=='bridge'&&(saved.kit==='pale'||saved.kit==='dark'||saved.kit==='bastion');
          b.segments.push({x,y,axis,length,side:saved.side,kit:saved.kit,role:saved.role,variant,
            connection:length<6?'end':'straight',wall:wall&&length>=2,low:saved.side>0});
        }
        start=-1;
      };
      for(let t=0;t<(axis?m.h:m.w);t++){
        const x=axis?line:t,y=axis?t:line,a=land(x,y),d=land(x-(axis?1:0),y-(axis?0:1));
        let next='',spec;
        if(a!==d){
          const side=a?-1:1,lx=x-(a?0:axis?1:0),ly=y-(a?0:axis?0:1);
          spec={...classify(lx+.5,ly+.5),side};next=spec.kit+':'+spec.role+':'+side;
        }
        if(next!==kind){flush(t);kind=next;saved=spec;}
        if(next&&start<0)start=t;
      }
      flush(axis?m.h:m.w);
    }
    // One cap at a real contour turn, rather than a pillar on every tile.
    const sockets=new Map();
    for(const s of b.segments)for(const [x,y]of [[s.x,s.y],[s.x+(s.axis?0:s.length),s.y+(s.axis?s.length:0)]]){
      const key=x+':'+y;if(!sockets.has(key))sockets.set(key,[]);sockets.get(key).push(s);
    }
    for(const [key,segments]of sockets){
      if(!segments.some(s=>s.axis===0)||!segments.some(s=>s.axis===1))continue;
      const [x,y]=key.split(':').map(Number),s=segments[0];
      const occupied=[land(x-1,y-1),land(x,y-1),land(x-1,y),land(x,y)].filter(Boolean).length;
      b.corners.push({x,y,kit:s.kit,role:s.role,inner:occupied===3,front:segments.every(s=>s.side>0),
        wall:segments.every(s=>s.wall&&!s.low),connection:occupied===3?'inner':'outer'});
    }
    for(const th of m.thresholds||[]){
      const {x,y}=th.opening,kit=classify(x,y).kit;
      for(const side of [-1,1])b.wings.push({x:x+side*5-2,y:y-1,axis:0,length:4,side:-1,kit,role:'threshold',low:false,variant:0,connection:'door'});
    }
    for(const link of c.connections){
      const a=c.rooms.find(n=>n.id===link.from),d=c.rooms.find(n=>n.id===link.to);if(!a||!d)continue;
      for(const [room,other]of [[a,d],[d,a]]){
        const dx=other.x-room.x,dy=other.y-room.y,l=Math.hypot(dx,dy),t=Math.min((room.w/2-1)/Math.max(.01,Math.abs(dx)),(room.h/2-1)/Math.max(.01,Math.abs(dy)));
        const x=room.x+dx*t,y=room.y+dy*t;
        const px=-dy/l*(link.width/2+.2),py=dx/l*(link.width/2+.2);
        for(const sign of [-1,1])b.supports.push({x:x+sign*px,y:y+sign*py,kit:kits[room.material],role:'bridge',connection:'abutment'});
      }
    }
  }

  function genBossArena(zoneId, seed) {
    const c=DATA.BOSS_ARENAS[DATA.ZONES[zoneId].arena],m=blank(zoneId,64,56),cx=c.center.x,cy=c.center.y;
    const a=m.bossArena={...c.boundary,bossId:c.bossId,dedicated:true,sealed:false,
      entrance:{...c.entrance},approach:{...c.entrance},devices:[],gateCells:[]};
    m.outdoor=false;m.void=new Uint8Array(m.w*m.h).fill(1);m.blocked.fill(1);m.walls.fill(1);
    for(let y=1;y<m.h-1;y++)for(let x=1;x<m.w-1;x++){
      const lobby=Math.abs(x+.5-cx)<=3.5&&y+.5>=a.y1-1&&y+.5<=a.y1+8;
      if(DATA.arenaContains(a,x+.5,y+.5,-.3)||lobby){const i=idx(m,x,y);m.blocked[i]=m.walls[i]=m.void[i]=0;m.floor[i]=2;
        if(lobby&&y>=a.y1&&y<a.y1+2)a.gateCells.push(i);
      }
    }
    m.spawns.default={...a.entrance};m.spawns.retry={...a.entrance};
    // Leave a clear strip from the return arch through the middle to the
    // encounter. Two small groups of pilgrims rest along the parapet.
    const plots=[[2.1,1.6],[3.1,2.6],[1.7,3],[2.8,4.1],[2.5,5.7],[3,7],[1.4,6.9],[-.2,7.25]];
    for(const [i,[dx,dy]] of plots.entries()){
      // Keep durable remains identities and loot selection when moving the art.
      const oldX=cx-2.4+(i%4)*1.6,oldY=a.y1+4+Math.floor(i/4)*1.5;
      addProp(m,'grave',cx+dx,a.y1+dy,{blocks:false,arenaRemains:true,
        propId:propIdentity(m,{type:'grave',x:oldX,y:oldY}),seed:(oldX*31+oldY*17)|0,label:'Fallen pilgrim — ordinary remains',displayScale:.49+(i%3)*.07});
    }
    // The return arch sits against the vestibule's west wall, clear of the
    // combat seal and arrival. Click the arch to walk to its return apron.
    const returnDoor={x:cx-3.1,y:a.y1+4.5};
    m.exits.push({x0:returnDoor.x-.4,y0:returnDoor.y-1.2,x1:returnDoor.x+1.2,y1:returnDoor.y+1.2,target:c.parentZone,spawnKey:'from_arena',label:'Return to '+DATA.ZONES[c.parentZone].name,reuseCachedMap:true,doorId:'boss_return_'+c.bossId});
    m.monsterSpawns.push({id:c.bossId,x:cx,y:cy,boss:true});
    const visual=index=>'arena_'+c.bossId+'_'+index;
    for(const d of c.devices){const p=addProp(m,'boss_device',cx+d.x,cy+d.y,{blocks:false,interact:d.role==='mirror'?'boss_device':null,interactionRange:2.1,
      deviceId:d.id,arenaRole:d.role,label:d.label,visual:visual(c.bossId==='malthoron'?3:2),visualDone:visual(c.bossId==='malthoron'?2:3),completed:false,required:false,cooldown:0,orientation:0});a.devices.push(p);addLight(m,p.x,p.y,3,c.color,false);}
    addProp(m,'arena_backdrop',cx-6,cy-10,{blocks:false,building:true,visual:visual(0)});
    for(const [dx,dy]of [[-11,-4],[4,-11],[11,4],[-4,11]])if(DATA.arenaContains(a,cx+dx,cy+dy,-1))
      addProp(m,'arena_monument',cx+dx,cy+dy,{blocks:false,building:true,visual:visual(1)});
    // The opposite side uses the matching painted passage, including the
    // interior beyond the arch. A transparent arch here exposes the skybox.
    addProp(m,'arena_gate',returnDoor.x,returnDoor.y,{blocks:false,building:true,visual:c.entranceVisual,flipX:true,doorId:'boss_return_'+c.bossId});
    if(c.act===4){
      m.arenaVestibule={kit:c.bossId==='empty_archangel'?'pale':'dark',walls:[
        {x:cx-3.5,y0:a.y1,y1:a.y1+3},{x:cx-3.5,y0:a.y1+6,y1:a.y1+8}]};
    }else{
      const wall={korvath:'a1env_temple_end_south',mire_mother:'a2boundary_root_south',azram:'a3env_palace_south',vethriss:'a5env_throne_end_south'}[c.bossId];
      for(const offset of [1.5,7])addProp(m,'arena_door_wall',cx-3.5,a.y1+offset,{blocks:false,building:true,visual:wall});
    }
    addLight(m,cx,cy,11,c.color,false);addLight(m,cx,a.entrance.y,4,'#d6b989',false);
    m.arenaStory={};for(const [i,obj]of (DATA.STORY_OBJECTS[zoneId]||[]).entries())m.arenaStory[obj.id]={x:cx+3+i*2,y:cy-3};
    m.campaignVisual={revision:1,act:c.act,outdoor:false,ambient:'#171d29',scenery:[],atmosphere:[],
      ground:[{x:cx,y:cy,type:visual(4),scale:2.2,alpha:.72,flip:false},
        ...c.devices.map(d=>({x:cx+d.x,y:cy+d.y,type:visual(4),scale:.4,alpha:.5,flip:false}))]};
    if(c.bossId==='vethriss'){
      const v=m.campaignVisual;
      v.ground=[{type:'cinders_seal',x:cx,y:cy,scale:1,alpha:1,flatRadius:13.85}];
      for(const [x,y,type] of [[-15,-9,'stacks'],[-9,-15,'spire'],[9,-15,'idol'],[-15,9,'skull']]){
        v.scenery.push({x:cx+x,y:cy+y,type:'cinders_'+type,scale:1.1,flip:x>0});
        v.atmosphere.push({x:cx+x*.85,y:cy+y*.85,phase:x*.74+y});
      }
    }
    if(c.bossId==='mire_mother'){
      a.platforms=[{x:cx-6,y:cy+3},{x:cx+6,y:cy+3},{x:cx,y:cy-6}];
      m.campaignVisual.ground=a.platforms.map(p=>({...p,type:visual(4),scale:1,alpha:.85,flip:false}));
    }
    if(c.bossId==='vethriss')m.campaignVisual.atmosphere=c.devices.map((d,i)=>({x:cx+d.x,y:cy+d.y,phase:i*2.1}));
    bakeMinimap(m);return m;
  }
  function bossEntranceSeat(m,a) {
    const env=m.act1Environment||m.boundaries||m.act3?.environment||m.cathedral?.environment||m.act5Environment;
    const candidates=[],seen=new Set();
    // Use a real rear wall of the old boss chamber. Keep the original terrain,
    // scenery and onward passages; no isolated wall or room-center arch.
    for(const s of env?.segments||[]){
      if(s.axis!==0||s.side!==-1||Math.abs(s.y-a.cy)>20)continue;
      for(let x=s.x+.5;x<s.x+s.length;x++){
        const y=s.y+1.1,key=x+':'+y;if(seen.has(key)||Math.abs(x-a.cx)>17)continue;seen.add(key);
        let backed=true;
        for(let dx=-2;dx<=2;dx++){
          if(walkable(m,x+dx,s.y-.5)||!TerrainSurface.supported(m,x+dx,y,.45)){backed=false;break;}
        }
        if(!backed||!TerrainSurface.supported(m,x,y+3.5,.7)||m.hazard[idx(m,x|0,y|0)])continue;
        if(m.thresholds?.some(t=>{const p=t.opening||t;return Math.hypot(p.x-x,p.y-y)<8;}))continue;
        if(m.props.some(p=>!p.hidden&&Math.hypot(p.x-x,p.y-y)<(p.building?6:2.8)))continue;
        if(m.monsterSpawns.some(p=>p.id!==a.bossId&&Math.hypot(p.x-x,p.y-y)<3))continue;
        candidates.push({x,y,wall:{x,y:s.y,axis:0},approach:{x,y:y+2},arrival:{x,y:y+3.5},score:Math.hypot(x-a.cx,y-a.cy)+Math.abs(x-a.cx)*.12});
      }
    }
    candidates.sort((p,q)=>p.score-q.score||p.y-q.y||p.x-q.x);
    const seat=candidates.find(p=>TerrainNavigation.findPath(m,{x:a.cx,y:a.cy},p.arrival,{radius:.45,hop:false})?.length);
    if(!seat)throw Error('Boss entrance has no clear wall seat: '+m.id);
    return seat;
  }
  function attachBossEntrance(m) {
    const id=m.zone.arenaEntrance,c=DATA.BOSS_ARENAS?.[id];if(!c)return m;
    const boss=m.monsterSpawns.find(s=>s.id===id),a=m.bossArena;if(!boss||!a)return m;
    m.monsterSpawns=m.monsterSpawns.filter(s=>s.id!==id);
    const seat=bossEntranceSeat(m,a),{x,y}=seat,doorId='boss_entry_'+id;
    m.spawns.from_arena={...seat.arrival};
    m.arenaEntrance={bossId:id,x,y,target:c.zone,wall:seat.wall,approach:seat.approach,arrival:seat.arrival,room:{x:a.cx,y:a.cy}};
    m.exits.push({x0:x-1.2,y0:y-.45,x1:x+1.2,y1:y+1.2,target:c.zone,spawnKey:'default',label:c.name,bossEntrance:id,doorId});
    addProp(m,'arena_gate',x,y,{blocks:false,building:true,visual:c.entranceVisual,doorId});
    addLight(m,x,y,4,c.color,false);delete m.bossArena;bakeMinimap(m);return m;
  }
  function generateLayout(zoneId, worldSeed) {
    if(DATA.ZONES[zoneId]?.arena)return genBossArena(zoneId,worldSeed);
    if(['cathedral1','cathedral2','cathedral_cinderwatch','cathedral_bastion'].includes(zoneId))return genCathedral(zoneId,worldSeed);
    if (CINDERS[zoneId]) return genCinders(zoneId, worldSeed);
    if (ACT3[zoneId]) return genAct3(zoneId, worldSeed);
    if (ACT2[zoneId]) return genAct2(zoneId, worldSeed);
    if (FRONTIER[zoneId]) return genFrontier(zoneId, worldSeed);
    switch (zoneId) {
      case "frosthaven_approach": return genOpening(worldSeed);
      case "town": return genTown(worldSeed);
      case "fields": return genFields(worldSeed);
      case "crypt1": return genCrypt("crypt1", worldSeed, {
        arch: "catacombs",
        upTarget: "fields", upSpawnKey: "from_crypt1", upLabel: "The Ashen Fields", entryKey: "from_fields",
        downTarget: "crypt2", downSpawnKey: "from_crypt1", downLabel: "The Vigil",
        bossId: "gravecaller",
      });
      case "crypt2": return genCrypt("crypt2", worldSeed, {
        arch: "catacombs",
        upTarget: "crypt1", upSpawnKey: "from_crypt2", upLabel: "The Hollows", entryKey: "from_crypt1",
        bossId: "morthul", shrineInBossRoom: false,
      });
      case "chapel": return genCrypt("chapel", worldSeed, {
        arch: "halls",
        upTarget: "fields", upSpawnKey: "from_chapel", upLabel: "The Ashen Fields", entryKey: "from_fields",
        bossId: "vicar",
      });
      case "forest": return genForest(worldSeed);
      case "monastery1": return genCrypt("monastery1", worldSeed, {
        arch: "halls",
        upTarget: "forest", upSpawnKey: "from_monastery", upLabel: "The Blackbough", entryKey: "from_forest",
        downTarget: "monastery2", downSpawnKey: "from_monastery1", downLabel: "The Sanctum",
      });
      case "monastery2": return genCrypt("monastery2", worldSeed, {
        arch: "halls",
        upTarget: "monastery1", upSpawnKey: "from_monastery2", upLabel: "The Cloister", entryKey: "from_monastery1",
        bossId: "vellath", entryShrine: true,
      });

      /* ===== ACT II — The Fallen North ===== */
      case "frosthaven": return genCamp("frosthaven", worldSeed, {
        npcs: [{ id: "sera", x: 11, y: 13 }, { id: "bryn", x: 16, y: 13 }], shard: true, forge: true,
        vendors: [{ id: "hewn", x: 18, y: 11 }, { id: "wenna", x: 7, y: 11 }],
        exit: { target: "north_wild", spawnKey: "from_camp", returnKey: "from_wild", label: "The Fallen North" } });
      case "north_wild": return genWilds("north_wild", worldSeed, { size: 80, rainCh: 0, arch: "tundra_shelves",
        decor: ["deadtree", "rock", "grave"], shards: 4, camps: 16,
        entryKey: "from_camp", back: { target: "frosthaven", spawnKey: "from_wild", label: "Frosthaven" },
        gate: { prop: "monasterygate", target: "shattered_temple", spawnKey: "from_wild", returnKey: "from_temple", label: "The Shattered Temple", glow: "#9fd0ff" },
        side: { prop: "cryptdoor", target: "mines", spawnKey: "from_wild", returnKey: "from_mines", label: "The Abandoned Mines" },
        sides: [
          { prop: "cryptdoor", target: "shardpeak_shrine", spawnKey: "from_wild", returnKey: "from_shardpeak", label: "The Shardpeak Shrine", glow: "#bfe0ff" },
          { prop: "cryptdoor", target: "deepfreeze_cavern", spawnKey: "from_wild", returnKey: "from_deepfreeze", label: "The Deepfreeze Caverns", glow: "#9fe8ff" } ] });
      case "mines": return genCrypt("mines", worldSeed, {
        arch: "cavern",
        upTarget: "north_wild", upSpawnKey: "from_mines", upLabel: "The Fallen North", entryKey: "from_wild", entryShrine: true,
        survivors: 3 });
      case "shattered_temple": return genCrypt("shattered_temple", worldSeed, {
        arch: "halls",
        upTarget: "north_wild", upSpawnKey: "from_temple", upLabel: "The Fallen North", entryKey: "from_wild",
        bossId: "korvath", entryShrine: true });

      /* ===== ACT II — The Weeping Marsh ===== */
      case "marshcamp": return genCamp("marshcamp", worldSeed, {
        npcs: [{ id: "oris", x: 10, y: 9 }], shard: true, forge: true,
        vendors: [{ id: "sutler_smith", x: 18, y: 11 }, { id: "sutler_quarter", x: 7, y: 11 }],
        exit: { target: "weeping_marsh", spawnKey: "from_camp", returnKey: "from_wild", label: "The Weeping Marsh" } });
      case "weeping_marsh": return genWilds("weeping_marsh", worldSeed, { size: 82, rainCh: 0.6, arch: "fen_channels",
        decor: ["deadtree", "rock", "grave"], shards: 4, camps: 17,
        entryKey: "from_camp", back: { target: "marshcamp", spawnKey: "from_wild", label: "Greywater Landing" },
        gate: { prop: "chapelruin", target: "ritual_site", spawnKey: "from_wild", returnKey: "from_ritual", label: "The Choir's Ritual", glow: "#a0d8ff" },
        side: { prop: "chapelruin", target: "drowned_crypt", spawnKey: "from_wild", returnKey: "from_drowned", label: "Abandoned Monastery — Flooded Crypts" },
        sides: [
          { prop: "cryptdoor", target: "hollow_reeds", spawnKey: "from_wild", returnKey: "from_reeds", label: "The Hollow Reeds", glow: "#8ac8ff" },
          { prop: "cryptdoor", target: "spawn_pools", spawnKey: "from_wild", returnKey: "from_pools", label: "The Spawn Pools", glow: "#90c060" } ] });
      case "drowned_crypt": return genCrypt("drowned_crypt", worldSeed, {
        arch: "flooded",
        upTarget: "weeping_marsh", upSpawnKey: "from_drowned", upLabel: "The Weeping Marsh", entryKey: "from_wild", entryShrine: true });
      case "ritual_site": return genCrypt("ritual_site", worldSeed, {
        arch: "flooded",
        upTarget: "weeping_marsh", upSpawnKey: "from_ritual", upLabel: "The Weeping Marsh", entryKey: "from_wild",
        bossId: "mire_mother", entryShrine: true });

      /* ===== ACT III — The City Beneath the Sand ===== */
      case "khalcamp": return genCamp("khalcamp", worldSeed, {
        npcs: [{ id: "edran", x: 10, y: 9 }], shard: true, forge: true,
        vendors: [{ id: "sutler_smith", x: 18, y: 11 }, { id: "sutler_quarter", x: 7, y: 11 }],
        exit: { target: "desert_wastes", spawnKey: "from_camp", returnKey: "from_wild", label: "The Shifting Wastes" } });
      case "desert_wastes": return genWilds("desert_wastes", worldSeed, { size: 82, rainCh: 0, arch: "dune_mesas",
        decor: ["rock", "grave"], shards: 4, camps: 17,
        entryKey: "from_camp", back: { target: "khalcamp", spawnKey: "from_wild", label: "The Dig Camp" },
        gate: { prop: "monasterygate", target: "khal_palace", spawnKey: "from_wild", returnKey: "from_palace", label: "Palace of Khal-Zahir", glow: "#ffce70" },
        side: { prop: "cryptdoor", target: "sand_tombs", spawnKey: "from_wild", returnKey: "from_tombs", label: "The Shifting Tombs" },
        sides: [
          { prop: "cryptdoor", target: "underground_market", spawnKey: "from_wild", returnKey: "from_market", label: "Underground Market", glow: "#ffd040" },
          { prop: "cryptdoor", target: "shard_flats", spawnKey: "from_wild", returnKey: "from_flats", label: "The Shard Flats", glow: "#ffd040" },
          { prop: "cryptdoor", target: "tomb_sanctum", spawnKey: "from_wild", returnKey: "from_sanctum", label: "Tomb of the Chained", glow: "#ffb040" } ] });
      case "sand_tombs": return genCrypt("sand_tombs", worldSeed, {
        arch: "catacombs",
        upTarget: "desert_wastes", upSpawnKey: "from_tombs", upLabel: "The Shifting Wastes", entryKey: "from_wild", entryShrine: true });
      case "underground_market": return genCrypt("underground_market", worldSeed, {
        arch: "halls",
        upTarget: "desert_wastes", upSpawnKey: "from_market", upLabel: "The Shifting Wastes", entryKey: "from_wild", entryShrine: true });
      case "khal_palace": return genCrypt("khal_palace", worldSeed, {
        arch: "halls",
        upTarget: "desert_wastes", upSpawnKey: "from_palace", upLabel: "The Shifting Wastes", entryKey: "from_wild",
        bossId: "azram", entryShrine: true });

      /* ===== ACT V — The Throne of Cinders ===== */
      case "hellgate": return genCamp("hellgate", worldSeed, {
        npcs: [{ id: "vael", x: 10, y: 9 }], shard: true, forge: true,
        vendors: [{ id: "sutler_smith", x: 18, y: 11 }, { id: "sutler_quarter", x: 7, y: 11 }],
        exit: { target: "ash_wastes", spawnKey: "from_camp", returnKey: "from_wild", label: "The Cinderfields" } });

      /* ===== OPTIONAL SIDE-QUEST SUB-ZONES (Acts I–III) ===== */
      case "shardpeak_shrine": return genCrypt("shardpeak_shrine", worldSeed, {
        arch: "cavern",
        upTarget: "north_wild", upSpawnKey: "from_shardpeak", upLabel: "The Fallen North", entryKey: "from_wild", entryShrine: true });
      case "deepfreeze_cavern": return genCrypt("deepfreeze_cavern", worldSeed, {
        arch: "cavern",
        upTarget: "north_wild", upSpawnKey: "from_deepfreeze", upLabel: "The Fallen North", entryKey: "from_wild", entryShrine: true,
        bossId: "hoarfang", springRoom: true });
      case "hollow_reeds": return genCrypt("hollow_reeds", worldSeed, {
        arch: "flooded",
        upTarget: "weeping_marsh", upSpawnKey: "from_reeds", upLabel: "The Weeping Marsh", entryKey: "from_wild", entryShrine: true });
      case "spawn_pools": return genCrypt("spawn_pools", worldSeed, {
        arch: "flooded",
        upTarget: "weeping_marsh", upSpawnKey: "from_pools", upLabel: "The Weeping Marsh", entryKey: "from_wild", bossId: "brood_mother", entryShrine: true });
      case "shard_flats": return genCrypt("shard_flats", worldSeed, {
        arch: "cavern",
        upTarget: "desert_wastes", upSpawnKey: "from_flats", upLabel: "The Shifting Wastes", entryKey: "from_wild", entryShrine: true });
      case "tomb_sanctum": return genCrypt("tomb_sanctum", worldSeed, {
        arch: "catacombs",
        upTarget: "desert_wastes", upSpawnKey: "from_sanctum", upLabel: "The Shifting Wastes", entryKey: "from_wild", bossId: "chained_sovereign", entryShrine: true });
    }
    throw new Error("unknown zone " + zoneId);
  }

  function reserveBossArena(m) {
    if(m.bossArena?.dedicated)return;
    if (m.frontier?.arenaReserved || m.act2?.arenaReserved || m.composition?.arenaReserved || m.cathedral?.arenaReserved) return;
    const id=m.zone.boss;
    if(typeof BossEncounters==="undefined"||!BossEncounters.definitions[id])return;
    const boss=m.monsterSpawns.find(s=>s.id===id);if(!boss)return;
    const x0=U.clamp(Math.floor(boss.x)-10,3,m.w-24),y0=U.clamp(Math.floor(boss.y)-10,3,m.h-24);
    const a=m.bossArena={bossId:id,x0,y0,x1:x0+21,y1:y0+21,cx:x0+10.5,cy:y0+10.5};
    const inside=(x,y,pad=0)=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad;
    // Connect the room by a three-wide gallery to existing traversable floor.
    let approach=null,dist=Infinity;
    for(let y=2;y<m.h-2;y++)for(let x=2;x<m.w-2;x++)if(!inside(x+.5,y+.5,2)&&walkable(m,x+.5,y+.5)){
      const d=U.dist2(x+.5,y+.5,a.cx,a.cy);if(d<dist){dist=d;approach={x:x+.5,y:y+.5};}
    }
    const carved=new Set();
    const clear=(x,y)=>{if(x<1||y<1||x>=m.w-1||y>=m.h-1)return;const i=idx(m,x,y);carved.add(i);m.walls[i]=m.blocked[i]=m.hazard[i]=m.elev[i]=0;m.floor[i]=2;};
    for(let y=y0;y<a.y1;y++)for(let x=x0;x<a.x1;x++)clear(x,y);
    if(approach){
      let x=approach.x|0,y=approach.y|0;
      const carve=()=>{for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++)clear(x+ox,y+oy);};
      while(x!==(a.cx|0)){carve();x+=Math.sign((a.cx|0)-x);}while(y!==(a.cy|0)){carve();y+=Math.sign((a.cy|0)-y);}carve();
      a.approach=approach;
    }
    // Persistent interactables stay available; ordinary dressing cannot fill the room.
    m.props=m.props.filter(p=>!carved.has(idx(m,p.x|0,p.y|0))||p.interact||p.lootable||p.type==="stairs");
    for(const p of m.props)if(carved.has(idx(m,p.x|0,p.y|0))){p.blocks=false;m.blocked[idx(m,p.x|0,p.y|0)]=0;}
    const decor={korvath:"rock",mire_mother:"deadtree",azram:"pillar",empty_archangel:"pillar",malthoron:"grave",vethriss:"rock"}[id];
    for(const [x,y] of [[a.x0+.5,a.y0+.5],[a.x1-.5,a.y0+.5],[a.x0+.5,a.y1-.5],[a.x1-.5,a.y1-.5]])addProp(m,decor,x,y,{blocks:false});
    m.monsterSpawns=m.monsterSpawns.filter(s=>s===boss||!inside(s.x,s.y,2));boss.x=a.cx;boss.y=a.cy;
    // Preserve the shared terrain collision contract after flattening the room.
    if(m.surfaceVersion){m.ramps=m.ramps.filter(r=>!inside(r.x,r.y,3));TerrainSurface.rebuild(m);}
    m.hasElev=m.elev.some(v=>v>0);bakeMinimap(m);
  }
  function imperialArchitecture(m) {
    if(!m.act3)return;
    const f=m.act3;f.revision=3;f.architecture={kit:m.id==='sand_tombs'||m.id==='tomb_sanctum'?'tomb':m.id==='khal_palace'?'palace':'sandstone',walls:[],bridges:[]};
    // Separate constructed walls from the actual walking elevation. Interior
    // masonry no longer creates acres of raised, flat terrain caps.
    if(!m.outdoor&&!m.settlement)for(let i=0;i<m.w*m.h;i++)if(m.walls[i])m.elev[i]=0;
    if(m.settlement){
      // The departure road climbs onto an excavated loading terrace. Existing
      // services and the checkpoint keep their world positions and footprints.
      m.surfaceVersion=1;m.ramps=[{x:27,y:18,dx:1,dy:0,width:5,length:4,low:0,high:2}];
      for(let y=16;y<=20;y++)for(let x=27;x<m.w;x++)m.elev[x+y*m.w]=x>=31?2:0;
      f.architecture.terraces=[{id:'departure_terrace',x:33,y:18,lo:27,hi:m.w,y0:16,y1:21,height:2,surfaceId:0,terrace:true}];
      f.layerLandmarks=[{id:'departure_terrace',label:'The raised departure terrace',x:34.5,y:18.5,surfaceId:0}];
    }
    // Merge straight boundary edges into coherent three-tile masonry runs.
    const walls=f.architecture.walls;
    for(let axis=0;axis<2;axis++)for(let line=1;line<(axis?m.w:m.h)-(m.settlement?0:1);line++){
      let start=-1;
      const flush=end=>{if(start<0)return;for(let at=start;at<end;at+=3){const length=Math.min(3,end-at);walls.push({x:axis?line:at,y:axis?at:line,axis,length});}start=-1;};
      for(let t=1;t<(axis?m.h:m.w)-1;t++){
        const x=axis?line:t,y=axis?t:line,i=x+y*m.w,j=axis?i-1:i-m.w;
        const boundary=!!m.walls[i]!==!!m.walls[j];
        if(boundary){if(start<0)start=t;}else flush(t);
      }flush((axis?m.h:m.w)-1);
    }
    for(const wall of walls){
      const x=wall.x+(wall.axis?0:wall.length/2),y=wall.y+(wall.axis?wall.length/2:0);
      wall.kit=m.outdoor?'rock':f.architecture.kit;
      if(m.id==='desert_wastes'&&f.landmarks.some(n=>Math.hypot(x-n.x,y-n.y)<10))wall.kit='sandstone';
      wall.broken=wall.kit==='sandstone'&&!m.settlement&&!wall.axis&&wall.length===3&&(wall.x*7+wall.y*11)%13===0;
    }
    TerrainSurface.rebuild(m);
  }
  function generate(zoneId, worldSeed) {
    const m = generateLayout(zoneId, worldSeed);
    if(zoneId==='khalcamp')dressAct3Camp(m);
    reserveBossArena(m);
    const objects = DATA.STORY_OBJECTS[zoneId] || [];
    if (!objects.length) { imperialArchitecture(m); bakeMinimap(m); return m; }
    // All objectives go on ground reachable from the entrance after dressing.
    const start = m.spawns.default, seen = new Set(), queue = [[start.x|0,start.y|0]];
    for (let i=0;i<queue.length;i++) {
      const [x,y] = queue[i], k=x+y*m.w;
      if (seen.has(k) || !walkable(m,x+.5,y+.5)) continue;
      seen.add(k);
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx=x+dx,ny=y+dy;
        if (nx>0&&ny>0&&nx<m.w-1&&ny<m.h-1&&!seen.has(nx+ny*m.w)&&canStep(m,x+.5,y+.5,nx+.5,ny+.5)) queue.push([nx,ny]);
      }
    }
    const candidates = [...seen].map(k=>({x:k%m.w+.5,y:Math.floor(k/m.w)+.5})).filter(p=>
      U.dist(p.x,p.y,start.x,start.y)>7 &&
      !m.props.some(pr=>U.dist(pr.x,pr.y,p.x,p.y)<1.8) &&
      [[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dy])=>walkable(m,p.x+dx,p.y+dy)));
    const chosen = [];
    for (const [i,obj] of objects.entries()) {
      const boss = obj.requireKill && m.monsterSpawns.find(sp=>sp.id===obj.requireKill);
      const frac=(i+1)/(objects.length+1), target={x:start.x+(m.w-2-start.x)*frac,y:start.y+(m.h-2-start.y)*frac};
      const authored=m.arenaStory?.[obj.id] || m.cathedral?.anchors[obj.id] || (m.act3||m.act2||m.composition)?.anchors.story?.[obj.id];
      const point = authored || candidates.filter(p=>chosen.every(c=>U.dist(c.x,c.y,p.x,p.y)>3)&&
        (obj.requireKill||!m.bossArena||!BossEncounters.insideArena(m.bossArena,p.x,p.y)))
        .sort((a,b)=>U.dist2(a.x,a.y,(boss||target).x,(boss||target).y)-U.dist2(b.x,b.y,(boss||target).x,(boss||target).y))[0];
      if (!point) throw new Error('No reachable story placement: '+zoneId+'/'+obj.id);
      chosen.push(point);
      if (obj.npc) m.npcs.push({id:obj.npc,...point,npcArt:obj.art,displayName:obj.label,storyId:obj.id});
      else {
        const prop=addProp(m,obj.type,point.x,point.y,{blocks:false,interact:"story",storyId:obj.id,label:obj.label});
        if(m.act3&&zoneId==='underground_market')Object.assign(prop,{artZone:'act3',visualType:'relay_active'});
        if(obj.questArt!=null)prop.questArt=obj.questArt;
        else if(obj.visual)Object.assign(prop,{visual:obj.visual,visualDone:obj.visualDone,displayScale:obj.displayScale});
        else if(obj.room&&CINDERS[zoneId]){
          prop.landmarkId=obj.room;
          prop.visualDone=obj.type+'_spent';
          addLight(m,prop.x,prop.y,4,zoneId==='mask_court'?'#e375ff':zoneId==='teeth_river'?'#75fdda':'#ffc170');
          m.lights.at(-1).relic=obj.id;
        }
        else if(obj.id==='hell_portal')Object.assign(prop,{visual:'cathedral_hell_portal',building:true});
        else if(m.cathedral)Object.assign(prop,obj.type==='shrine'
          ? {visual:'cathedral_seal',visualDone:'cathedral_seal_broken'}
          : {visual:'cathedral_reliquary',visualDone:'cathedral_reliquary_open'});
      }
      addLight(m,point.x,point.y,3,obj.npc?'#c0dcff':'#d8b880',false);
      for (const [j,id] of (obj.guards||[]).entries()) {
        const guard = m.act3?.anchors.guards?.[obj.id]?.[j] || m.cathedral?.anchors['guard_'+obj.id.slice(-1)] || candidates.filter(p=>U.dist(p.x,p.y,point.x,point.y)>1.5&&(!m.bossArena||!BossEncounters.insideArena(m.bossArena,p.x,p.y))).sort((a,b)=>U.dist2(a.x,a.y,point.x,point.y)-U.dist2(b.x,b.y,point.x,point.y))[j];
        if (guard) m.monsterSpawns.push({id,x:guard.x,y:guard.y,...(m.act3?{storyGuardId:obj.id+'_'+j}:m.cathedral?{storyGuardId:obj.id+'_'+j,guardGroup:obj.id,landmarkId:'ritual_'+obj.id.at(-1),packId:zoneId+':ritual_'+obj.id.at(-1)+':0'}:{})});
      }
      if (zoneId==='underground_market' && !m.act3) {
        addProp(m,'cart',point.x+1,point.y,{blocks:false});
        addProp(m,'crate',point.x,point.y+1,{blocks:false});
      }
      if (m.cathedral && obj.npc) {
        addProp(m,'cathedral_soul_bound',point.x,point.y,{blocks:false,building:true,soulBinding:obj.id,visualDone:'cathedral_soul_free'});
      }
    }
    return m;
  }
  const generateBase=generate;
  function act2Causeway(m){
    if(m.id!=='marshcamp'&&m.id!=='weeping_marsh')return;
    const camp=m.id==='marshcamp',ex=m.exits.find(e=>e.target===(camp?'weeping_marsh':'marshcamp'));
    const x=camp?m.w-1.5:1.5,y=(ex.y0+ex.y1)/2,id='landing_causeway';
    const approach={x:camp?m.w-3:3,y},arrival={...(camp?m.spawns.from_wild:m.spawns.from_camp)};
    // The gangway is inside the edge of the land, not out in the water.
    ex.x0=x-.65;ex.x1=x+.65;
    const th={id,act:2,revision:1,type:camp?'causeway_out':'causeway_in',opening:{x,y,axis:1,halfWidth:2.5,height:40},approach,arrival,footprints:[],connections:[],parts:[]};
    ex.thresholdId=id;m.thresholds??=[];m.thresholds.push(th);
    m.thresholdDecals=[];
    const lo=camp?m.w-8:0,hi=camp?m.w:12;
    for(let px=lo+.8;px<hi;px+=2.8)m.thresholdDecals.push({type:'act2_boardwalk_y',x:px,y,scale:.78,alpha:1});
    for(const side of [-1,1]){
      const py=y+side*2.45;
      for(const [i,px] of [camp?m.w-1:1.2,camp?m.w-3:4].entries()){
        const asset=i?'a2threshold_reeds_in_'+(side<0?'left':'right'):'a2boundary_root_east';
        const p=addProp(m,asset,px,py,{blocks:false,building:true,thresholdId:id,displayScale:i?.58:.7,
          propId:propIdentity(m,{type:'a2boundary_root_south',x:px,y:y+side*3.7})});
        th.parts.push({asset,x:p.x,y:p.y});
      }
      th.connections.push({x,y:py});
    }
    // The opposite bank has the same ferryman. Keep the interaction and
    // navigation point on dry decking, independently of the hull's bob.
    const ferry=camp?m.props.find(p=>p.type==='saga_ferry'&&p.mooring):
      addProp(m,'saga_ferry',x,y,{blocks:false,building:true,displayScale:.51,mooring:-3.4});
    ferry.thresholdId=id;
    th.ferry={x:ferry.x+ferry.mooring,y:ferry.y,scale:ferry.displayScale};
    th.parts.push({asset:ferry.type,x:th.ferry.x,y:th.ferry.y});
    if(!camp)m.boardwalkTail=[{x:-1.5,y,scale:.78}];
    if(m.act2)m.act2.decals.push(...m.thresholdDecals);
  }
  // Visual dressing has its own seeded stream and never edits collision,
  // encounters, quest anchors or the reserved travel/boss spaces.
  function marshGateLamps(m){
    const lamps=[];
    for(const t of m.thresholds||[]){
      const a=t.approach||t.arrival;
      if(!a)continue;
      const axis=t.opening.axis||0,inside=Math.sign(axis?a.x-t.opening.x:a.y-t.opening.y)||1;
      for(const side of [-1,1]){
        const x=a.x+(axis?inside:side*3.4),y=a.y+(axis?side*3.4:inside);
        if(walkable(m,x,y))lamps.push({x,y});
      }
    }
    return lamps;
  }
  function act2Visuals(m,seed){
    if(!m.boundaries)return;
    const outdoor=m.outdoor||m.id==='marshcamp',r=U.rng(seed^U.hash(m.id)^0xa2175);
    const env=m.act2Visual={revision:1,outdoor,dressing:[],lamps:[]};
    const occupied=[];
    const blocked=(x,y)=>x>=0&&y>=0&&x<m.w&&y<m.h&&!!m.blocked[Math.floor(x)+Math.floor(y)*m.w];
    const nearGate=(x,y)=>m.thresholds?.some(t=>Math.hypot(x-t.opening.x,y-t.opening.y)<7);
    const seat=(type,x,y,scale,flip=false)=>env.dressing.push({type,x,y,scale,flip});
    if(m.act2){
      m.zone={...m.zone,dark:outdoor?.27:m.id==='spawn_pools'?.36:.38};
      // The original root and shoreline stamps made giant repeated knots in
      // the floor. Continuous moss and the contour edge carry those materials.
      m.act2.decals=m.act2.decals.filter(d=>!['act2_root_mat','act2_water_edge'].includes(d.type));
      for(const n of m.act2.landmarks){
        if(n.id==='basin'||n.id==='nave'||n.id==='cistern')m.act2.decals.push({type:'a2visual_seal',x:n.x,y:n.y,scale:n.id==='basin'?1.08:n.id==='nave'?.7:.64,alpha:.92});
      }
    }
    for(const s of m.boundaries.segments){
      if(s.length<2)continue;
      const q=r(),depth=1.1+r()*1.3,x=s.x+(s.axis?s.side*depth:s.length/2),y=s.y+(s.axis?s.length/2:s.side*depth);
      if(nearGate(x,y)||m.buildings?.some(p=>Math.hypot(x-p.x,y-p.y)<6))continue;
      if(outdoor&&q<.36&&!occupied.some(p=>Math.hypot(x-p.x,y-p.y)<5.4)){
        const ix=Math.floor(x),iy=Math.floor(y);
        if(ix<0||iy<0||ix>=m.w||iy>=m.h||!m.blocked[ix+iy*m.w])continue;
        occupied.push({x,y});seat('a2visual_cypress',x,y,.7+r()*.38,r()<.5);
        // A smaller companion creates clusters instead of evenly spaced trees.
        const xx=x+s.side*1.8,yy=y+1.6;
        if(q<.09&&blocked(xx,yy)&&!nearGate(xx,yy))seat('a2visual_cypress',xx,yy,.42+r()*.12,r()<.5);
      }else if(s.kit!=='masonry'&&q<.64&&(!m.act2||m.act2.water[(x|0)+(y|0)*m.w])){
        seat('act2_reed_clump',x,y,.18+r()*.15,r()<.5);
      }
      if(s.kit==='masonry'&&s.length===3&&q<.38&&!occupied.some(p=>Math.hypot(x-p.x,y-p.y)<5)){
        const px=s.x+(s.axis?s.side*.55:s.length/2),py=s.y+(s.axis?s.length/2:s.side*.55);
        if(!blocked(px,py)||nearGate(px,py))continue;
        seat('a2visual_pier',px,py,.85+r()*.14);
        addLight(m,px,py,4.5,'#edc28c',true);
        occupied.push({x:px,y:py});
      }
    }
    // Seat a paired warm light at the causeway's inner approach.
    for(const {x,y} of marshGateLamps(m)){
      seat('lantern',x,y,.85);env.lamps.push({x,y,color:'#efbd82'});addLight(m,x,y,5,'#efbd82',true);
    }
  }
  function act2Boundaries(m,seed){
    if(!m.act2&&m.id!=='marshcamp')return;
    const camp=m.id==='marshcamp',water=m.act2?.water,original=water?.slice();
    const b=m.boundaries={revision:1,materials:new Uint8Array(m.w*m.h),segments:[]};
    const inside=(x,y)=>x>=0&&y>=0&&x<m.w&&y<m.h;
    const land=(x,y)=>inside(x,y)&&!m.blocked[x+y*m.w];
    const near=(x,y,id,r)=>m.act2?.landmarks.some(n=>n.id===id&&Math.hypot(n.x-x,n.y-y)<r);
    function material(x,y){
      if(m.thresholds?.some(t=>Math.abs(x-t.opening.x)<t.opening.halfWidth+1&&y<t.opening.y-1&&y>t.opening.y-7))return 'shore';
      if(camp||m.outdoor)return 'shore';
      if(m.id==='drowned_crypt')return 'masonry';
      if(m.id==='spawn_pools')return near(x,y,'cistern',21)||near(x,y,'entry',17)?'masonry':'root';
      return near(x,y,'gallery',20)||near(x,y,'side',19)||near(x,y,'basin',24)?'root':'masonry';
    }
    // Only scenic terrain participates; building footprints retain their own art.
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
      const i=x+y*m.w;
      if(camp?!m.walls[i]:!original[i])continue;
      b.materials[i]=1;
      if(![[0,-1],[1,0],[0,1],[-1,0]].some(([dx,dy])=>land(x+dx,y+dy)))continue;
      const kit=material(x+.5,y+.5);b.materials[i]=kit==='masonry'?3:kit==='root'?2:1;
      if(kit==='masonry'){m.walls[i]=1;water[i]=0;}
    }
    // Extract both sides of every boundary and merge only equal material/side.
    // A run ends at each change in direction; no sprite is stretched to fit it.
    for(let axis=0;axis<2;axis++)for(let line=1;line<(axis?m.w:m.h);line++){
      let start=-1,kit='',side=0;
      const flush=end=>{
        if(start<0)return;
        for(let at=start;at<end;at+=3){
          const length=Math.min(3,end-at),x=axis?line:at,y=axis?at:line;
          const variant=((Math.imul(x,73856093)^Math.imul(y,19349663)^seed)>>>0)%5;
          b.segments.push({x,y,axis,length,side,kit,variant});
        }
        start=-1;
      };
      for(let t=0;t<(axis?m.h:m.w);t++){
        const x=axis?line:t,y=axis?t:line,i=x+y*m.w,j=axis?i-1:i-m.w;
        const a=b.materials[i],c=b.materials[j],eligible=(a&&!m.blocked[j])||(c&&!m.blocked[i]);
        const code=a||c,next=eligible?(code===3?'masonry':code===2?'root':'shore'):'',s=a?1:-1;
        if(!eligible||next!==kit||s!==side){flush(t);kit=next;side=s;}
        if(eligible&&start<0)start=t;
      }
      flush(axis?m.h:m.w);
    }
    // Trace outdoor contours, then round each grid corner by a quarter tile.
    // This only affects the painted waterline, within the bank's visible width.
    const edges=[],starts=new Map();
    for(const s of b.segments)if(s.kit==='shore')for(let t=0;t<s.length;t++){
      const x=s.x+(s.axis?0:t),y=s.y+(s.axis?t:0);
      let a={x,y},c={x:x+(s.axis?0:1),y:y+(s.axis?1:0)};
      if(s.axis?s.side<0:s.side>0)[a,c]=[c,a];
      const e={a,c,used:false};edges.push(e);const key=a.x+':'+a.y;
      if(!starts.has(key))starts.set(key,[]);starts.get(key).push(e);
    }
    b.shorelines=[];
    for(const first of edges){
      if(first.used)continue;const points=[first.a];let e=first;
      while(e&&!e.used){e.used=true;points.push(e.c);e=starts.get(e.c.x+':'+e.c.y)?.find(n=>!n.used);}
      const closed=points[0].x===points.at(-1).x&&points[0].y===points.at(-1).y;
      const smooth=[];
      if(!closed)smooth.push(points[0]);
      for(let i=1;i<points.length;i++){
        const a=points[i-1],c=points[i];smooth.push({x:a.x*.75+c.x*.25,y:a.y*.75+c.y*.25},{x:a.x*.25+c.x*.75,y:a.y*.25+c.y*.75});
      }
      smooth.push(closed?smooth[0]:points.at(-1));b.shorelines.push(smooth);
    }
    // Flat terrain stays authoritative; masonry has its own upright rendering.
    if(!camp)TerrainSurface.rebuild(m);
    act2Visuals(m,seed);
    bakeMinimap(m);
  }
  // The environment pass runs after encounter generation: scenery never draws
  // from the encounter RNG or changes the campaign's authored budgets.
  function imperialEnvironment(m,seed){
    if(!m.act3||m.act3.environment)return;
    const f=m.act3,outdoor=m.outdoor||!!m.settlement;
    const env=f.environment={revision:1,outdoor,segments:[],corners:[],contours:[],foundations:[],passages:[]};
    const inside=(x,y)=>x>=1&&y>=1&&x<m.w-1&&y<m.h-1;
    const index=(x,y)=>Math.floor(x)+Math.floor(y)*m.w;
    const baseHeight=(x,y)=>m.id==='shard_flats'&&y<58||m.id==='tomb_sanctum'&&x<60?2:0;
    const random=(x,y)=>((Math.imul(x,73856093)^Math.imul(y,19349663)^seed)>>>0);
    const distance=(x,y,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=U.clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);};
    const routeDistance=(x,y)=>Math.min(Infinity,...f.routes.flatMap(r=>r.points.slice(1).map((b,i)=>distance(x,y,r.points[i],b))));
    const contains=(a,x,y,pad=0)=>x>=a.x0-pad&&x<a.x1+pad&&y>=a.y0-pad&&y<a.y1+pad;
    const reserved=(x,y)=>f.reserved.some(a=>contains(a,x,y,.8))||
      Object.values(m.spawns).some(p=>Math.hypot(x-p.x,y-p.y)<3)||
      m.monsterSpawns.some(p=>Math.hypot(x-p.x,y-p.y)<2)||
      m.props.some(p=>Math.hypot(x-p.x,y-p.y)<2)||
      f.landmarks.some(n=>n.combatSpace&&contains(n.combatSpace,x,y,.8));

    if(m.outdoor&&!m.settlement){
      // The old outdoor wall height also covered the outermost map cells;
      // remove that frame so the horizon cannot become a straight cliff rail.
      for(let i=0;i<m.walls.length;i++)if(m.walls[i])m.elev[i]=0;
      // Broad connected basins replace the room-and-corridor outdoor silhouette.
      // Retain the existing ramp band; expanding across it would create cliffs
      // across otherwise inviting paths without an authored walking connection.
      for(let y=2;y<m.h-2;y++)for(let x=2;x<m.w-2;x++){
        const i=x+y*m.w;if(!m.walls[i])continue;
        m.elev[i]=0;
        if(m.id==='shard_flats'&&Math.abs(y-58)<6)continue;
        if(f.reserved.some(a=>contains(a,x+.5,y+.5)))continue;
        const wave=Math.sin(x*.17+(seed%101))*.8+Math.sin(y*.13+x*.06)*1.2;
        const basin=f.landmarks.some(n=>((x+.5-n.x)/(n.rx+5+wave))**2+((y+.5-n.y)/(n.ry+4+wave))**2<1);
        const corridor=routeDistance(x+.5,y+.5)<6.5+wave;
        if(basin||corridor){setWall(m,x,y,0);m.elev[i]=baseHeight(x,y);}
      }
      // Existing scenic massifs came from unrelated generic desert assets.
      f.scenery=[];
    }

    const family=target=>target==='underground_market'?'market':target==='sand_tombs'?'tomb':target==='khal_palace'?'palace':target==='tomb_sanctum'?'sovereign':target==='shard_flats'?'aqueduct':'road';
    const landingDepth=5;
    for(const ex of m.exits){
      const edge=ex.target==='khalcamp'||m.id==='khalcamp';
      const n=f.landmarks.find(n=>n.entrance?.target===ex.target)||f.landmarks.find(n=>n.id==='entry');
      const old=n&&m.props.find(p=>p.artZone==='act3'&&p.landmarkId===n.id&&p.building);
      const key=family(ex.target==='desert_wastes'&&!edge?m.id:ex.target);
      let opening,approach,connections=[],footprints=[],side=1;
      if(edge){
        const x=m.settlement?m.w-3:1.5,y=(ex.y0+ex.y1)/2;
        opening={x,y,axis:1,halfWidth:1.65,height:m.settlement?130:72};
        approach={x:m.settlement?x-1.75:3,y};
        if(m.settlement)side=-1;
        if(old&&m.id==='desert_wastes'){
          for(const a of old.footprints||[])for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)m.blocked[xx+yy*m.w]=m.walls[xx+yy*m.w];
          m.props=m.props.filter(p=>p!==old);m.buildings=m.buildings.filter(p=>p!==old);
        }
      }else{
        // Remove only this gate's old supports before attaching the new opening
        // to a real boundary. Other landmarks and their footprints stay intact.
        const oldAreas=old?.footprints||[];
        if(old){
          for(const a of oldAreas)for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)m.blocked[x+y*m.w]=m.walls[x+y*m.w];
          m.props=m.props.filter(p=>p!==old);m.buildings=m.buildings.filter(p=>p!==old);
          f.reserved=f.reserved.filter(a=>!(a.landmarkId===n.id&&['architecture','threshold'].includes(a.kind)));
        }
        let chosen;
        // The two facades have a front facing +y or +x. A negative approach
        // put the arrival behind the painted back of the cliff.
        for(const axis of [0,1]){
          for(const extra of [0,2,4,6,8])for(const shift of [0,-3,3,-6,6,-9,9,-12,12]){
            if(chosen)break;
            const radius=(axis?n.rx:n.ry)+extra;
            const cx=axis?Math.floor(n.x-radius):Math.floor(n.x+shift)+.5;
            const cy=axis?Math.floor(n.y+shift)+.5:Math.floor(n.y-radius);
            if(baseHeight(cx,cy)!==baseHeight(n.x,n.y)||m.id==='shard_flats'&&Math.abs(cy-58)<7||m.id==='tomb_sanctum'&&Math.abs(cx-60)<7)continue;
            const pt=(t,d)=>({x:cx+(axis?d:t),y:cy+(axis?t:d)});
            const cells=[];let valid=true;
            // Continue the central aisle all the way to the return point,
            // with room for a companion on either side of the player.
            for(let t=-4;t<=4;t++)for(let d=-2;d<=(Math.abs(t)<3?landingDepth:4);d++){
              const p=pt(t,d),x=Math.floor(p.x),y=Math.floor(p.y);
              if(!inside(x,y)||m.elev[index(p.x,p.y)]!==baseHeight(cx,cy)&&!m.walls[index(p.x,p.y)]){valid=false;break;}
              if(Math.abs(t)>=3&&d<=0&&(reserved(x+.5,y+.5)||routeDistance(x+.5,y+.5)<3.4)){valid=false;break;}
              if(Math.abs(t)<3&&d>=0&&m.blocked[index(p.x,p.y)]&&!m.walls[index(p.x,p.y)]){valid=false;break;}
              cells.push({x,y,t,d});
            }
            const front=pt(0,4);
            if(!valid||routeDistance(front.x,front.y)>16||Math.hypot(front.x-n.x,front.y-n.y)>radius+6)continue;
            const landing=pt(0,landingDepth);
            if(!inside(landing.x,landing.y)||m.hazard[index(landing.x,landing.y)]||
               m.props.some(p=>(p.interact||p.building)&&Math.hypot(p.x-landing.x,p.y-landing.y)<2.5))continue;
            chosen={cx,cy,axis,pt,cells};
          }
          if(chosen)break;
        }
        if(!chosen)throw Error('No safe attached Act III passage: '+m.id+'/'+n.id);
        const {cx,cy,axis,pt,cells}=chosen;
        for(const p of cells){
          if(Math.abs(p.t)<3||p.d>0){
            if(!m.blocked[index(p.x,p.y)]||m.walls[index(p.x,p.y)])setWall(m,p.x,p.y,0);
          }else setWall(m,p.x,p.y,1);
          m.elev[index(p.x,p.y)]=baseHeight(cx,cy);m.hazard[index(p.x,p.y)]=0;
        }
        // Join the approach to its existing court without altering that court.
        const front=pt(0,3);
        for(let step=0;step<=24;step++){
          const x=U.lerp(front.x,n.x,step/24),y=U.lerp(front.y,n.y,step/24);
          for(let dx=-2;dx<=2;dx++)for(let dy=-2;dy<=2;dy++){
            const xx=Math.floor(x)+dx,yy=Math.floor(y)+dy,i=xx+yy*m.w;
            if(inside(xx,yy)&&m.walls[i]&&!reserved(xx+.5,yy+.5)){setWall(m,xx,yy,0);m.elev[i]=baseHeight(xx,yy);}
          }
        }
        opening={x:cx,y:cy,axis,halfWidth:2.5,height:100};approach=pt(0,1.5);
        connections=[pt(-3.5,1),pt(3.5,1)];
        for(const t of [-3.5,3.5]){const p=pt(t,-.5);footprints.push({x0:Math.floor(p.x),y0:Math.floor(p.y),x1:Math.floor(p.x)+1,y1:Math.floor(p.y)+1});}
        Object.assign(ex,axis?{x0:cx-.8,x1:cx+.8,y0:cy-2.4,y1:cy+2.4}:{x0:cx-2.4,x1:cx+2.4,y0:cy-.8,y1:cy+.8});
        n.entrance={x:cx,y:cy,target:ex.target};
      }
      const id='imperial_'+m.id+'_'+ex.target;
      if(m.settlement)m.props.find(p=>p.type==='checkpoint').thresholdId=id;
      const returnKey=m.id==='khalcamp'?'from_wild':m.id!=='desert_wastes'?'from_wild':({khalcamp:'from_camp',underground_market:'from_market',sand_tombs:'from_tombs',khal_palace:'from_palace',shard_flats:'from_flats',tomb_sanctum:'from_sanctum'})[ex.target];
      if(!m.settlement){
        // The earlier placeholder gate was near the court centre. Align the
        // actual spawn and the return view with the finished opening instead.
        const d=edge?4:landingDepth,at={x:opening.x+(opening.axis?side*d:0),y:opening.y+(opening.axis?0:side*d)};
        m.spawns[returnKey]=at;
        if(n.id==='entry')m.spawns.default={...at};
      }
      const th={id,act:3,revision:2,type:key,opening,approach,arrival:{...(m.spawns[returnKey]||m.spawns.default)},footprints,connections,side,
        family:key,interior:!outdoor,parts:[],surfaceId:0};
      if(!edge)th.wallCoverage=opening.axis?{x0:opening.x-3,x1:opening.x+2,y0:opening.y-4.5,y1:opening.y+4.5}:{x0:opening.x-4.5,x1:opening.x+4.5,y0:opening.y-3,y1:opening.y+2};
      if(!edge){
        const material=key==='market'||key==='aqueduct'?'sandstone':key==='palace'?'palace':key==='sovereign'?'sovereign':'tomb';
        th.material=material;
      }
      ex.thresholdId=id;m.thresholds??=[];m.thresholds.push(th);env.passages.push(th);
      const ground={x:opening.x,y:opening.y,asset:'a3env_sandstone_foundation',scale:1.5};
      env.foundations.push(ground);
    }

    // Boundary extraction preserves which side is solid. No sprite is clipped
    // into a short segment, and door apertures remove their own wall sections.
    const kit=outdoor?'dune':m.id==='underground_market'?'sandstone':m.id==='khal_palace'?'palace':m.id==='tomb_sanctum'?'sovereign':'tomb';
    for(let axis=0;axis<2;axis++)for(let line=1;line<(axis?m.w:m.h);line++){
      let start=-1,side=0;
      const flush=end=>{
        if(start<0)return;
        let at=start;
        while(at<end){
          const length=Math.min(outdoor?5:3,end-at),x=axis?line:at,y=axis?at:line;
          const variant=random(x,y)%3,material=outdoor?(m.id==='shard_flats'?(variant===0?'shard':'rock'):(variant===0?'rock':'dune')):kit;
          const direction=axis?'south':'east';
          const part=outdoor?direction+(variant===1?'_alt':''):length===3?(variant===2&&random(x,y)%7===0?'broken_'+direction:direction+(variant===1?'_alt':'')):direction+'_'+length;
          env.segments.push({x,y,axis,length,side,material,part,variant,
            connections:[{x,y},{x:x+(axis?0:length),y:y+(axis?length:0)}]});at+=length;
        }
        start=-1;
      };
      for(let t=0;t<(axis?m.h:m.w);t++){
        const x=axis?line:t,y=axis?t:line,i=x+y*m.w,j=axis?i-1:i-m.w;
        const s=m.walls[i]&&!m.blocked[j]?1:m.walls[j]&&!m.blocked[i]?-1:0;
        const px=x+(axis?0:.5),py=y+(axis?.5:0);
        const passage=env.passages.find(th=>th.wallCoverage?contains(th.wallCoverage,px,py):th.opening.axis===axis&&Math.abs((axis?th.opening.x:th.opening.y)-line)<.1&&Math.abs(t+.5-(axis?th.opening.y:th.opening.x))<th.opening.halfWidth+1);
        const aperture=!!passage;
        // Follow the actual edge into each painted wing, including a turn in
        // that edge. A guessed horizontal cap leaves a gap at a vertical join.
        if(s&&passage?.wallCoverage&&Math.abs(passage.opening.axis?py-passage.opening.y:px-passage.opening.x)>=passage.opening.halfWidth+1){
          passage.parts.push({asset:'a3env_'+passage.material+'_end_'+(axis?'south':'east'),x:px,y:py,span:1,axis,side:s,connections:[{x,y},{x:x+(axis?0:1),y:y+(axis?1:0)}]});
        }
        if(!s||s!==side||aperture){flush(t);side=s;}
        if(s&&!aperture&&start<0)start=t;
      }
      flush(axis?m.h:m.w);
    }
    const vertices=new Map();
    for(const s of env.segments)for(const p of s.connections){const key=p.x+':'+p.y;let v=vertices.get(key);if(!v)vertices.set(key,v={...p,segments:[]});v.segments.push(s);}
    if(!outdoor)for(const v of vertices.values())if(new Set(v.segments.map(s=>s.axis)).size>1){
      const filled=[[-1,-1],[0,-1],[-1,0],[0,0]].filter(([dx,dy])=>m.walls[index(v.x+dx,v.y+dy)]).length;
      env.corners.push({x:v.x,y:v.y,material:kit,part:filled>=3?'inner':'outer',quadrant:random(v.x,v.y)%4});
    }
    env.contours=env.segments.map(s=>({a:s.connections[0],b:s.connections[1],side:s.side,material:s.material}));
    if(outdoor){
      // Follow each complete contour at a regular distance, rather than
      // restarting a large landform at every one-tile staircase corner.
      const edges=[],starts=new Map();
      for(const s of env.segments)for(let k=0;k<s.length;k++){
        let a={x:s.x+(s.axis?0:k),y:s.y+(s.axis?k:0)},b={x:a.x+(s.axis?0:1),y:a.y+(s.axis?1:0)};
        if(s.axis?s.side<0:s.side>0)[a,b]=[b,a];
        const edge={a,b,used:false,axis:s.axis,side:s.side};edges.push(edge);
        const key=a.x+':'+a.y;if(!starts.has(key))starts.set(key,[]);starts.get(key).push(edge);
      }
      env.natural=[];
      for(const first of edges){
        if(first.used)continue;
        let edge=first,travel=0;
        while(edge&&!edge.used){
          edge.used=true;
          if(travel%5===0){
            const x=(edge.a.x+edge.b.x)/2+(edge.axis?edge.side*.9:0),y=(edge.a.y+edge.b.y)/2+(edge.axis?0:edge.side*.9);
            const cluster=random(Math.floor(x/12),Math.floor(y/12)),variant=random(Math.floor(x),Math.floor(y));
            const material=m.id==='shard_flats'?(cluster%4===0?'shard':'rock'):(cluster%5===0?'rock':'dune');
            const part=(edge.axis?'south':'east')+(variant%2?'_alt':'');
            if(!env.passages.some(t=>Math.hypot(t.arrival.x-x,t.arrival.y-y)<6||Math.hypot(t.approach.x-x,t.approach.y-y)<5)&&
              !env.natural.some(p=>Math.hypot(p.x-x,p.y-y)<3))env.natural.push({x,y,material,part,scale:.94+(variant%4)*.04});
          }
          travel++;edge=starts.get(edge.b.x+':'+edge.b.y)?.find(e=>!e.used);
        }
      }
    }
    f.architecture.walls=outdoor?[]:env.segments;
    f.revision=4;
    // Visual dressing has no random draws and does not change navigation or
    // encounter footprints. Each light is attached to a real lamp or landmark.
    env.visualRevision=1;
    m.zone={...m.zone,dark:outdoor?.18:m.id==='underground_market'?.44:m.id==='khal_palace'?.38:m.id==='tomb_sanctum'?.68:.60};
    for(const light of m.lights){
      if(light.color==='#d0aa74'||light.color==='#d6b576'){
        light.color=m.id==='tomb_sanctum'?'#739fae':m.id==='sand_tombs'?'#86aaa7':'#eac18a';
        light.r=6;
      }
    }
    const lampSafe=(x,y)=>inside(x,y)&&TerrainSurface.supported(m,x,y,.3)&&!m.hazard[index(x,y)]&&
      !f.reserved.some(a=>contains(a,x,y,.5))&&!m.props.some(p=>Math.hypot(x-p.x,y-p.y)<2.1)&&
      !Object.values(m.spawns).some(p=>Math.hypot(x-p.x,y-p.y)<3)&&
      !env.passages.some(t=>Math.hypot(x-t.approach.x,y-t.approach.y)<4);
    if(!m.settlement)for(const n of f.landmarks){
      const count=outdoor?1:2;let placed=0;
      const owner=n.artPosition||n.entrance;if(!owner)continue;
      const offsets=[[-3,2],[3,2],[2,-3],[2,3],[-3,-2],[3,-2]].map(([x,y])=>[owner.x-n.x+x,owner.y-n.y+y]);
      for(const [dx,dy] of offsets){
        const x=Math.floor(n.x+dx)+.5,y=Math.floor(n.y+dy)+.5;
        if(!lampSafe(x,y)||routeDistance(x,y)<2.6)continue;
        addProp(m,'brazier',x,y,{blocks:false,artZone:'imperial',imperialLamp:true});
        addLight(m,x,y,outdoor?5:6.5,'#ffb968',true);
        if(++placed>=count)break;
      }
    }
    TerrainSurface.rebuild(m);bakeMinimap(m);
  }

  function generateImperial(zoneId,seed){const m=generateBase(zoneId,seed);if(m.act3&&!m.act3.architecture){imperialArchitecture(m);bakeMinimap(m);}if(m.act3)imperialEnvironment(m,seed);act2Causeway(m);act2Boundaries(m,seed);return m;}
  /* Painted Act I contours. Runs and passage reservations are compiled once,
     independently of Act II's boundary and threshold work. */
  function act1Environment(m,seed){
    const kits={frosthaven:'town',frosthaven_approach:'north',north_wild:'north',mines:'mine',shattered_temple:'temple',shardpeak_shrine:'north',deepfreeze_cavern:'ice'};
    if(!kits[m.id])return m;
    const env=m.act1Environment={revision:2,kit:kits[m.id],segments:[],facades:[],corners:[],dressing:[],natural:[]};
    // Moonlit snow, amber mine lamps and blue ice each keep a readable floor.
    const darkness={frosthaven:.20,frosthaven_approach:.25,north_wild:.28,mines:.48,shattered_temple:.40,shardpeak_shrine:.30,deepfreeze_cavern:.32};
    m.zone={...m.zone,dark:darkness[m.id]};
    const inside=(x,y)=>x>=0&&y>=0&&x<m.w&&y<m.h;
    const open=(x,y)=>{if(inside(x,y)){setWall(m,x,y,0);m.floor[idx(m,x,y)]=m.settlement?5:4;}};
    function removeProp(p){
      if(p.footprint)for(let y=p.footprint.y0;y<p.footprint.y1;y++)for(let x=p.footprint.x0;x<p.footprint.x1;x++)m.blocked[idx(m,x,y)]=m.walls[idx(m,x,y)];
      m.props=m.props.filter(q=>q!==p);m.buildings=m.buildings?.filter(q=>q!==p);
      if(m.frontier)m.frontier.reserved=m.frontier.reserved.filter(a=>!(a.kind==='architecture'&&a.landmarkId===p.landmarkId));
    }
    // Trace the ridge behind a prospective opening with the walk already
    // subtracted. A narrow strip of rock between two roads can fit the
    // jambs yet leave a cave standing on a tiny isolated outcrop.
    function hasRidge(point,corridor){
      const tile=p=>idx(m,p.x|0,p.y|0);
      const cut=new Set(corridor.map(tile));
      for(let t=-1;t<=1;t++)for(let d=-2;d<=4;d++)cut.add(tile(point(t,d)));
      const queue=[tile(point(0,-3))],seen=new Set();
      for(let n=0;n<queue.length;n++){
        const i=queue[n];
        if(!m.walls[i]||cut.has(i)||seen.has(i))continue;
        seen.add(i);
        if(seen.size>=128||i%m.w===0||i%m.w===m.w-1||i<m.w||i>=m.w*(m.h-1))return true;
        queue.push(i-1,i+1,i-m.w,i+m.w);
      }
      return false;
    }
    if(m.frontier)for(const p of [...m.props])if(['cryptdoor','monasterygate','stairs'].includes(p.type))removeProp(p);
    m.thresholds??=[];
    for(const [index,ex] of m.exits.entries()){
      const id='act1_'+m.id+'_'+index;
      let x=(ex.x0+ex.x1)/2,y=(ex.y0+ex.y1)/2,axis=0,arrival,approach,backing;
      const node=m.frontier?.landmarks.find(n=>n.exit?.target===ex.target)||m.frontier?.landmarks.find(n=>n.id==='entry');
      const kit=ex.target==='mines'?'mine':ex.target==='shattered_temple'?'temple':ex.target==='deepfreeze_cavern'?'ice':ex.target==='shardpeak_shrine'?'north':
        (m.id==='frosthaven'||ex.target==='frosthaven')?'town':env.kit;
      const edge=m.id==='frosthaven'||m.id==='frosthaven_approach'||(m.id==='north_wild'&&ex.target==='frosthaven'),footprints=[];
      if(edge){
        axis=1;
        if(m.id==='frosthaven'){x=m.w-2;approach={x:x-1.5,y};arrival={x:x-4,y};}
        else if(m.id==='north_wild'){x=2;y=node.y;approach={x:x+1.5,y};arrival={x:x+4,y};}
        else {
          // Face the opening gate toward the courtyard on its south side.
          x=94.5;y=6.5;axis=0;approach={x,y:y+2};arrival={x,y:y+4};
        }
        if(m.id!=='frosthaven_approach'){
          for(let yy=Math.floor(y)-3;yy<=y+3;yy++)for(let xx=Math.max(0,Math.floor(x)-4);xx<=Math.min(m.w-1,x+4);xx++)open(xx,yy);
          Object.assign(ex,{x0:x-.7,x1:x+.7,y0:y-1.8,y1:y+1.8});
        }
      }else{
        for(const p of [...m.props])if(p.landmarkId===node.id&&p.building)removeProp(p);
        const z=m.elev[idx(m,node.x|0,node.y|0)];
        let seat;
        // Recess the doorway into an existing solid bank. Both shoulders and
        // the rear must already be rock; an isolated pair of piers is not a cave.
        // Keep established doorways stable; if sparse candidates miss a narrow
        // solid bank, search its intervening tiles with the same safety checks.
        for(const dense of [false,true]){
        if(dense&&seat)break;
        const backs=dense?Array.from({length:25},(_,i)=>i):[0,1,2,3,4,6,8,10,12,16,20];
        const offsets=dense?Array.from({length:41},(_,i)=>i-20):[0,-2,2,-4,4,-6,6,-8,8,-12,12];
        for(const a of [1,0])for(const back of backs)for(const offset of offsets){
          const px=Math.floor(a?node.x-node.rx-back:node.x+offset)+.5,py=Math.floor(a?node.y+offset:node.y-node.ry-back)+.5;
          if(px<(a?4.5:6.5)||py<(a?6.5:4.5)||px>=m.w-6||py>=m.h-6)continue;
          const point=(t,d)=>({x:px+(a?d:t),y:py+(a?t:d)});
          const score=Math.hypot(px-node.x,py-node.y)+(a?0:3);
          if(seat&&score>=seat.score)continue;
          let safe=true;
          for(let t=-6;t<=6&&safe;t++)for(let d=-4;d<=0;d++){
            if(Math.abs(t)<2&&d>-3)continue;
            const p=point(t,d),xx=p.x|0,yy=p.y|0;
            if(!inside(xx,yy)||!m.walls[idx(m,xx,yy)]){safe=false;break;}
          }
          // The rails and the front steps spread past the walkable aisle.
          // A higher terrace beside it would draw over the painted sill.
          for(let t=-3;t<=3&&safe;t++)for(let d=1;d<=4;d++){
            const p=point(t,d);
            if(m.elev[idx(m,p.x|0,p.y|0)]>z){safe=false;break;}
          }
          const front=point(0,4),corridor=[];
          const steps=Math.ceil(Math.hypot(front.x-node.x,front.y-node.y));
          for(let step=0;step<=steps&&safe;step++){
            const cx=U.lerp(front.x,node.x,step/steps),cy=U.lerp(front.y,node.y,step/steps);
            if(m.ramps.some(r=>Math.hypot(r.x-cx,r.y-cy)<7)){safe=false;break;}
            for(let dy=-2;dy<=2&&safe;dy++)for(let dx=-2;dx<=2;dx++){
              const xx=Math.floor(cx)+dx,yy=Math.floor(cy)+dy;
              if(!inside(xx,yy)){safe=false;break;}
              const i=idx(m,xx,yy);
              if((m.blocked[i]&&!m.walls[i])||(!m.walls[i]&&m.elev[i]!==z)||
                m.frontier.reserved.some(r=>r.kind==='boss'&&xx>=r.x0&&xx<r.x1&&yy>=r.y0&&yy<r.y1)){safe=false;break;}
              corridor.push({x:xx,y:yy});
            }
          }
          for(let t=-1;t<=1&&safe;t++)for(let d=-2;d<=4;d++){
            const p=point(t,d),xx=p.x|0,yy=p.y|0;
            if(!inside(xx,yy)||(m.blocked[idx(m,xx,yy)]&&!m.walls[idx(m,xx,yy)])){safe=false;break;}
          }
          if(safe&&hasRidge(point,corridor))seat={x:px,y:py,axis:a,point,corridor,score};
        }
        }
        if(!seat)throw Error('Act I threshold has no solid backing: '+m.id+'/'+node.id+'/'+seed);
        ({x,y,axis}=seat);approach=seat.point(0,1.5);arrival=seat.point(0,4);
        for(const p of seat.corridor){open(p.x,p.y);m.elev[idx(m,p.x,p.y)]=z;}
        for(let t=-1;t<=1;t++)for(let d=-2;d<=4;d++){
          const p=seat.point(t,d),xx=p.x|0,yy=p.y|0;open(xx,yy);m.elev[idx(m,xx,yy)]=z;
        }
        for(const [lo,hi,near,far] of [[-6,6,-4,-3],[-6,-2,-2,0],[2,6,-2,0]]){
          const p=seat.point(lo,near),q=seat.point(hi,far),a={x0:p.x|0,y0:p.y|0,x1:(q.x|0)+1,y1:(q.y|0)+1};
          for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++)m.elev[idx(m,xx,yy)]=z;
          footprints.push(a);
        }
        backing={halfWidth:6,depth:4,height:z};
        Object.assign(ex,axis?{x0:x-.5,x1:x+1.1,y0:y-1.2,y1:y+1.2}:{x0:x-1.2,x1:x+1.2,y0:y-.5,y1:y+1.1});
        if(node.exit)Object.assign(node.exit,{x,y});
      }
      const th={id,act:1,kit,axis,x,y,approach,arrival,footprints,backing,opening:{x,y,axis,halfWidth:1.4,height:kit==='north'?65:100}};
      m.thresholds.push(th);ex.thresholdId=id;
      const from=m.id==='north_wild'&&ex.target!=='frosthaven'?FRONTIER.north_wild.gates.find(g=>g[1]===ex.target)?.[2]:
        m.id==='north_wild'?'from_camp':m.id==='frosthaven'?'from_wild':m.frontier?'from_wild':null;
      if(from)m.spawns[from]={...arrival};
      if(m.frontier&&node?.id==='entry')m.spawns.default={...arrival};
      const pass=kit==='north'&&backing;
      const art=pass?'passage_summit':'a1env_'+kit+'_door_'+(m.id==='north_wild'||m.id==='frosthaven_approach'?'out':'in');
      // The return-side town gate and mountain pass were painted on the
      // other isometric diagonal. Match the painting to the actual jamb axis;
      // "in"/"out" selects the destination view, not a rotation of the wall.
      const artAxis=art==='a1env_town_door_in'||pass?0:1;
      th.artAxis=artAxis;th.flipX=artAxis!==axis;
      addProp(m,art,x,y,{blocks:false,building:true,thresholdId:id,act1Threshold:true,flipX:th.flipX,displayScale:pass?.9:1});
      addLight(m,approach.x,approach.y,kit==='north'?3:5,kit==='mine'?'#dfad70':'#beced8',false);
      if(m.frontier)m.frontier.reserved.push({x0:x-5,y0:y-3,x1:x+5,y1:y+6,kind:'threshold',landmarkId:node.id});
    }
    const material=(x,y)=>m.id==='frosthaven_approach'&&x>87&&y<13?'town':env.kit;
    // The city gates belong to a defensive wall, not a free-standing arch.
    // These distant returns stand on border rock or beyond the playable grid.
    if(m.id==='frosthaven_approach'){
      for(let x=72;x<90;x+=6)env.facades.push({x,y:6.5,axis:0,kit:'town',height:0,length:6,variant:0,outer:true});
      for(let y=1.5;y<37.5;y+=6)env.facades.push({x:100.5,y,axis:1,kit:'town',height:0,length:6,variant:0});
    }
    if(m.id==='north_wild'){
      const gate=m.thresholds.find(t=>t.kit==='town');
      for(const [lo,hi] of [[gate.y-28,gate.y-4],[gate.y+4,gate.y+28]])for(let y=lo;y<hi;y+=6)
        env.facades.push({x:-1.5,y,axis:1,kit:'town',height:0,length:6,variant:0});
    }
    const townDoor=m.thresholds.find(t=>t.kit==='town'&&!t.backing);
    if(townDoor){
      const {x,y,id}=townDoor;
      const join=(x,y,axis,length)=>env.facades.push({x,y,axis,length,kit:'town',height:0,variant:0,thresholdId:id});
      if(m.id==='frosthaven'){
        for(const t of [-5,1.6])join(m.w-1,y+t,1,3.5);
      }else if(m.id==='north_wild'){
        for(const side of [-1,1]){
          join(-1.5,y+side*2.1,0,x+1.5);
          join(-1.5,y+(side<0?-4:2.1),1,2);
        }
      }else if(m.opening){
        join(x-5.5,y,0,3.8);join(x+1.7,y,0,4.3);
      }
    }
    for(const th of m.thresholds.filter(t=>t.backing)){
      const point=(t,d)=>({x:th.x+(th.axis?d:t),y:th.y+(th.axis?t:d)});
      // Matching shoulders join the existing doorway painting to the bank.
      for(const lo of [-6,2])env.facades.push({...point(lo,0),axis:th.axis,kit:th.kit,
        height:th.backing.height,length:4,variant:0,thresholdId:th.id});
    }
    for(let axis=0;axis<2;axis++)for(let line=1;line<(axis?m.w:m.h);line++){
      let start=-1,side=0,kit='',height=0;
      const flush=end=>{
        if(start<0)return;const max=kit==='north'?4:6;
        for(let at=start;at<end;at+=max){
          const length=Math.min(max,end-at),x=axis?line:at,y=axis?at:line;
          const h=(Math.imul(x,73856093)^Math.imul(y,19349663)^seed)>>>0;
          env.segments.push({x,y,axis,side,kit,height,length,variant:h%5});
        }
        start=-1;
      };
      for(let t=0;t<(axis?m.h:m.w);t++){
        const x=axis?line:t,y=axis?t:line,i=idx(m,x,y),j=axis?i-1:i-m.w;
        // The forest bank follows permanent terrain even behind a movable or
        // breakable prop. Moving the prop must not leave a hole in the bank.
        const next=material(x,y),solid=next==='north'?m.walls:m.blocked;
        const a=m.walls[i]&&!solid[j],b=m.walls[j]&&!solid[i];
        const threshold=m.thresholds.some(th=>{
          const depth=th.backing?3.5:2.5,width=th.backing?6.5:4.5;
          return th.act===1&&Math.abs(x-th.x)<(th.axis?depth:width)&&Math.abs(y-th.y)<(th.axis?width:depth);
        });
        const eligible=(a||b)&&!threshold,s=a?1:-1,z=Math.min(m.elev[i],m.elev[j]);
        if(!eligible||next!==kit||s!==side||z!==height){flush(t);kit=next;side=s;height=z;}
        if(eligible&&start<0)start=t;
      }
      flush(axis?m.h:m.w);
    }
    const sockets=new Map();
    for(const s of env.segments){
      for(const [x,y] of [[s.x,s.y],[s.x+(s.axis?0:s.length),s.y+(s.axis?s.length:0)]]){
        const key=x+':'+y;let c=sockets.get(key);if(!c)sockets.set(key,c={x,y,kit:s.kit,height:s.height,axes:new Set()});c.axes.add(s.axis);
      }
      if(s.kit==='north'&&s.length>=3&&s.variant===1){
        const x=s.x+(s.axis?s.side*2:s.length/2),y=s.y+(s.axis?s.length/2:s.side*2);
        if(inside(x|0,y|0)&&m.walls[idx(m,x|0,y|0)])env.dressing.push({x,y,height:s.height,part:'inner',scale:1.2});
      }
    }
    for(const c of sockets.values())if(c.axes.size===2)env.corners.push({x:c.x,y:c.y,kit:c.kit,height:c.height});
    // Layer real trees and rock silhouettes into the solid side of each edge.
    // A second, more spacious row gives the woods depth beyond the first ridge.
    const bins=new Map(),near=(x,y)=>{
      for(let by=Math.floor(y/4)-1;by<=Math.floor(y/4)+1;by++)for(let bx=Math.floor(x/4)-1;bx<=Math.floor(x/4)+1;bx++)
        if((bins.get(bx+':'+by)||[]).some(p=>Math.hypot(p.x-x,p.y-y)<2.8))return true;
      return false;
    };
    const addNature=(x,y,s,rear=false)=>{
      if(near(x,y)||!inside(x|0,y|0)||!m.walls[idx(m,x|0,y|0)]||m.thresholds.some(th=>Math.hypot(x-th.x,y-th.y)<5))return;
      const variant=(Math.imul(x*10|0,73)^Math.imul(y*10|0,193)^seed)>>>0;
      const alpine=m.id==='shardpeak_shrine',part=rear?(alpine?'crag':['fir','firs','pine'][variant%3]):
        (alpine?['crag','boulders','standing_stone','boulders','pine','boulders']:['boulders','fir','crag','firs','pine','boulders'])[variant%6];
      const p={x,y,axis:s.axis,height:m.elev[idx(m,x|0,y|0)],variant,part,scale:(rear?1.1:.78)+(variant%7)*.055};
      env.natural.push(p);const k=Math.floor(x/4)+':'+Math.floor(y/4);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p);
    };
    for(const s of env.segments)if(s.kit==='north')for(let t=.8;t<s.length;t+=1.6){
      addNature(s.x+(s.axis?s.side*1.7:t),s.y+(s.axis?t:s.side*1.7),s);
      if(s.variant%2===0)addNature(s.x+(s.axis?s.side*5:t+.9),s.y+(s.axis?t+.9:s.side*5),s,true);
    }
    if(m.outdoor)for(const th of m.thresholds.filter(t=>t.backing)){
      const point=(t,d)=>({x:th.x+(th.axis?d:t),y:th.y+(th.axis?t:d)});
      // A continuous rocky ridge gives caves depth behind the mouth. Its bases
      // stay on solid ground, with the approach and surrounding roads untouched.
      env.natural=env.natural.filter(p=>Math.hypot(p.x-th.x,p.y-th.y)>8);
      for(const [t,d,part,scale] of [[-6,-1,'crag',1.1],[-4,-4,'crag',1.25],[-1,-4,'crag',1.4],
        [2,-4,'crag',1.25],[5,-3,'crag',1.15],[6,0,'boulders',1],[-4,-7,'crag',1.3],[1,-7,'crag',1.4],[5,-6,'crag',1.2]]){
        const p=point(t,d);
        if(inside(p.x|0,p.y|0)&&m.walls[idx(m,p.x|0,p.y|0)])env.natural.push({...p,axis:th.axis,
          height:th.backing.height,part,scale,thresholdId:th.id,variant:0});
      }
    }
    if(m.id==='frosthaven')for(const offset of [4,10])for(let t=-5;t<Math.max(m.w,m.h)+8;t+=5.5){
      for(const [x,y] of [[t,-offset],[-offset,t],[t,m.h+offset],[m.w+offset,t]]){
        if(m.exits.some(e=>Math.abs(y-(e.y0+e.y1)/2)<6&&x>m.w-5))continue;
        const variant=(Math.imul(t*10|0,73)^Math.imul(offset,193)^seed)>>>0;
        env.natural.push({x:x+(variant%3)*.5,y,height:0,axis:0,variant,part:['fir','firs','pine','crag'][variant%4],scale:.9+(variant%5)*.1});
      }
    }
    // Recessed sconces establish a cadence and lead through the dungeon halls.
    // All bases stay on existing solid cells; no encounter or route is moved.
    if(!m.outdoor&&!m.settlement){
      const placed=[];
      for(const s of env.segments)if(s.length>=4&&s.variant%3===0){
        const x=s.x+(s.axis?s.side*.55:s.length/2),y=s.y+(s.axis?s.length/2:s.side*.55);
        if(placed.some(p=>Math.hypot(p.x-x,p.y-y)<12)||m.thresholds.some(t=>Math.hypot(t.x-x,t.y-y)<7))continue;
        if(!inside(x|0,y|0)||!m.walls[idx(m,x|0,y|0)])continue;
        const cold=env.kit==='ice';
        env.dressing.push({x,y,height:s.height,part:cold?'standing_stone':'lamp',scale:cold?.65:.75});
        addLight(m,x,y,cold?5.5:6.5,cold?'#75cce9':'#efa85c',!cold);placed.push({x,y});
      }
      // Remove the old tan trail overlay from sacred stone and frozen floors.
      if(m.id==='shattered_temple')for(const d of m.frontier.decals)if(d.type==='frontier_paving')d.alpha=.45;
    }
    if(m.frontier&&m.outdoor)m.frontier.scenery=[];
    if(m.surfaceVersion)TerrainSurface.rebuild(m);
    bakeMinimap(m);return m;
  }
  /* Act V painted boundaries are independent of the collision grid's old
     artificial height. Actual terraces and the campaign route graph remain. */
  function act5Environment(m,seed){
    if(m.id!=='hellgate'&&!CINDERS[m.id])return m;
    if(m.id!=='hellgate')cinderPassages(m,seed);
    const camp=m.id==='hellgate',outdoor=camp||m.outdoor,kit=outdoor?'biome':m.zone.theme==='throne'?'throne':'bastion';
    const env=m.act5Environment={revision:1,kit,outdoor,segments:[],corners:[],dressing:[],ground:[]};
    const inside=(x,y)=>x>=0&&y>=0&&x<m.w&&y<m.h;
    const base=y=>!camp&&m.composition.band&&y>=m.composition.band?2:0;
    // These cells are still impassable. Their height represented a generic
    // boundary slab, not traversable terrain, and is replaced by painted art.
    for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++)if(m.walls[idx(m,x,y)])m.elev[idx(m,x,y)]=base(y);
    if(camp){
      const ex=m.exits[0],old=m.props.find(p=>p.type==='cinders_breach_gate');
      if(old){
        for(const a of old.footprints)for(let y=a.y0;y<a.y1;y++)for(let x=a.x0;x<a.x1;x++)m.blocked[idx(m,x,y)]=m.walls[idx(m,x,y)];
        m.props=m.props.filter(p=>p!==old);m.buildings=m.buildings.filter(p=>p.type!=='breach_gate');
      }
      const x=m.w-2,y=15.5,id='act5_hellgate_gate',approach={x:x-2.2,y},arrival={x:x-4.5,y};
      for(let yy=13;yy<=17;yy++)for(let xx=m.w-7;xx<m.w;xx++){setWall(m,xx,yy,0);m.floor[idx(m,xx,yy)]=5;}
      const footprints=[];
      for(const side of [-1,1]){
        const a={x0:x,y0:Math.floor(y)+(side<0?-5:2),x1:x+1,y1:Math.floor(y)+(side<0?-1:6)};
        for(let yy=a.y0;yy<a.y1;yy++)for(let xx=a.x0;xx<a.x1;xx++){setWall(m,xx,yy,1);m.floor[idx(m,xx,yy)]=1;}
        footprints.push(a);m.buildings.push({type:'act5_gate',footprint:a,gate:true});
      }
      const art='a5env_defense_door_south';
      const pr=addProp(m,art,x,y,{blocks:false,building:true,gate:true,thresholdId:id,footprints});
      m.thresholds=[{id,act:5,kit:'defense',axis:1,x,y,height:0,approach,arrival,footprints,
        opening:{x,y,halfWidth:1.5,height:130,axis:1},connections:[{x,y:y-4},{x,y:y+4}],parts:[{asset:art,x,y}]}];
      Object.assign(ex,{x0:x-.5,x1:x+1.1,y0:y-1.2,y1:y+1.2,thresholdId:id});
      m.spawns.from_wild={...arrival};
      Object.assign(m.composition.landmarks.find(n=>n.id==='gate'),{x:x-3,y,exit:{x,y,target:ex.target}});
      m.thresholdDecals=[];
    }
    const thresholdAt=(x,y)=>m.thresholds?.find(t=>t.act===5&&(
      Math.abs(x-t.x)<(t.axis?2:4.2)&&Math.abs(y-t.y)<(t.axis?4.2:2)||
      !t.axis&&Math.abs(x-t.x)<2&&y<t.y&&y>t.y-9));
    const material=(x,y)=>camp&&x>m.w-4&&Math.abs(y-15.5)<9?'defense':kit;
    // Each maximal run owns endpoints and a material. Full modules tile at a
    // fixed world scale; a short final section terminates with authored end art.
    for(let axis=0;axis<2;axis++)for(let line=1;line<(axis?m.w:m.h);line++){
      let start=-1,side=0,mat='',height=0;
      const flush=end=>{
        if(start<0)return;
        const span=mat==='biome'?4:6;
        for(let at=start;at<end;at+=span){
          const length=Math.min(span,end-at),x=axis?line:at,y=axis?at:line,h=(Math.imul(x,73856093)^Math.imul(y,19349663)^seed)>>>0;
          env.segments.push({x,y,axis,length,side,kit:mat,height,variant:h%7,start:at===start,end:at+span>=end});
        }start=-1;
      };
      for(let t=0;t<(axis?m.h:m.w);t++){
        const x=axis?line:t,y=axis?t:line,i=idx(m,x,y),j=axis?i-1:i-m.w;
        const a=m.walls[i]&&!m.blocked[j],b=m.walls[j]&&!m.blocked[i],eligible=(a||b)&&!thresholdAt(x,y);
        const next=material(x,y),s=a?1:-1,z=Math.min(m.elev[i],m.elev[j]);
        if(!eligible||mat!==next||s!==side||height!==z){flush(t);mat=next;side=s;height=z;}
        if(eligible&&start<0)start=t;
      }flush(axis?m.h:m.w);
    }
    const joints=new Map();
    for(const s of env.segments){
      for(const [x,y,start] of [[s.x,s.y,true],[s.x+(s.axis?0:s.length),s.y+(s.axis?s.length:0),false]]){
        const k=x+':'+y+':'+s.kit+':'+s.height;let j=joints.get(k);
        if(!j)joints.set(k,j={x,y,kit:s.kit,height:s.height,ends:[]});j.ends.push({axis:s.axis,side:s.side,start});
      }
      const x=s.x+(s.axis?0:s.length/2),y=s.y+(s.axis?s.length/2:0);
      env.ground.push({x,y,height:s.height,kit:s.kit,scale:s.kit==='biome'?1.4:.85});
      if(s.kit==='biome'&&s.length>=2){
        // Larger outcrops are offset into the blocked biome, leaving the path
        // edge readable and breaking the collision grid's stair-step silhouette.
        const px=x+(s.axis?s.side*1.2:0),py=y+(s.axis?0:s.side*1.2);
        if(s.variant%3===0)env.dressing.push({x:px,y:py,height:s.height,kit:'biome',part:'pillar',scale:1.15+(s.variant%2)*.3});
        if(camp)for(const depth of [1.5,3])env.ground.push({x:x+(s.axis?s.side*depth:0),y:y+(s.axis?0:s.side*depth),height:0,kit:'biome',scale:1.7});
      }
    }
    for(const j of joints.values())if(j.ends.some(e=>e.axis===0)&&j.ends.some(e=>e.axis===1)){
      // Classify exact turns for authoring/QA. Compact matching posts close
      // runtime joins without overlapping the complete L pieces' long wings.
      const e=j.ends.find(e=>e.axis===0),s=j.ends.find(e=>e.axis===1);
      env.corners.push({...j,part:e.start===s.start?(e.start?'inner':'outer'):'pillar'});
    }
    for(const t of m.thresholds||[]){
      if(t.act!==5)continue;
      if(outdoor&&!camp)for(const offset of [-5.5,3])env.segments.push({x:t.x+offset,y:t.y,axis:0,length:2.5,side:-1,kit:t.kit,height:t.height,variant:0,start:true,end:true,role:'threshold'});
    }
    m.composition.revision=2;
    if(m.surfaceVersion)TerrainSurface.rebuild(m);
    m.hasElev=m.elev.some(v=>v>0);bakeMinimap(m);return m;
  }
  const denEdges=new WeakMap();
  function denBoundary(map){
    if(denEdges.has(map))return denEdges.get(map);
    // Only walls connected to the outside qualify; pillars and enclosed islands do not.
    const outside=new Uint8Array(map.w*map.h),queue=[];
    const visit=(x,y)=>{const i=x+y*map.w;if(x>=0&&y>=0&&x<map.w&&y<map.h&&map.walls[i]&&!outside[i]){outside[i]=1;queue.push(i);}};
    for(let x=0;x<map.w;x++){visit(x,0);visit(x,map.h-1);}for(let y=0;y<map.h;y++){visit(0,y);visit(map.w-1,y);}
    for(let at=0;at<queue.length;at++){const i=queue[at],x=i%map.w,y=Math.floor(i/map.w);visit(x-1,y);visit(x+1,y);visit(x,y-1);visit(x,y+1);}
    const candidates=[];
    for(let y=2;y<map.h-2;y++)for(let x=2;x<map.w-2;x++){
      if(map.blocked[x+y*map.w]||map.hazard[x+y*map.w])continue;
      let edge=false;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(dx*dx+dy*dy<=4&&outside[x+dx+(y+dy)*map.w])edge=true;
      if(edge&&TerrainNavigation.clear(map,x+.5,y+.5,.5))candidates.push({x:x+.5,y:y+.5});
    }
    denEdges.set(map,candidates);return candidates;
  }
  function denPosition(map,anchor){
    const composition=map.frontier;
    const segmentDistance=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);};
    for(const p of denBoundary(map).slice().sort((a,b)=>U.dist2(a.x,a.y,anchor.x,anchor.y)-U.dist2(b.x,b.y,anchor.x,anchor.y))){
      if(U.dist(p.x,p.y,anchor.x,anchor.y)>24)break;
      if(map.props.some(o=>U.dist(p.x,p.y,o.x,o.y)<3.5)||map.monsterSpawns.some(o=>U.dist(p.x,p.y,o.x,o.y)<2)||
        Object.values(map.spawns).some(o=>U.dist(p.x,p.y,o.x,o.y)<8)||map.npcs.some(o=>U.dist(p.x,p.y,o.x,o.y)<5)||
        map.exits.some(e=>p.x>=e.x0-4&&p.x<=e.x1+4&&p.y>=e.y0-4&&p.y<=e.y1+4)||
        composition?.reserved.some(b=>p.x>b.x0-2&&p.x<b.x1+2&&p.y>b.y0-2&&p.y<b.y1+2)||
        composition?.routes.some(r=>r.points.some((a,i)=>i&&segmentDistance(p,r.points[i-1],a)<3.2))||
        typeof PropInteractions!=='undefined'&&PropInteractions.nearRamp(map,p.x,p.y)||
        map.bossArena&&BossEncounters.insideArena(map.bossArena,p.x,p.y,-3))continue;
      if(!TerrainNavigation.findPath(map,map.spawns.default,p,{radius:.36,hop:false}))continue;
      return p;
    }
    return null;
  }
  function propIdentity(map,p){
    return map.id+':'+(p.storyId?'story:'+p.storyId:p.remainsSite?'remains:'+p.remainsSite:p.territoryId?'habitat:'+p.territoryId:
      p.landmarkId&&p.building?'building:'+p.landmarkId:[p.ev?.id||p.type,p.surfaceId||0,p.x,p.y].join(':'));
  }
  function identifyProps(map){for(const p of map.props)p.propId ||= propIdentity(map,p);return map;}
  function eventProp(map,ev,x,y){
    const p={type:ev.visual||'shrine',x,y,seed:(x*31+y*17)|0,blocks:false,interact:'event',event:true,ev,label:ev.name};
    if(DATA.ACT1_ZONES.includes(map.id)&&['ev_amb1','ev_amb4'].includes(ev.id)){
      Object.assign(p,{interact:null,breakable:true,behavior:ev.id==='ev_amb1'?'wolf_den':'spider_nest',propFamily:ev.id==='ev_amb1'?'den':'nest'});
      if(p.behavior==='wolf_den')Object.assign(p,{displayScale:DATA.ACT1_PROP_RULES.denScale,spawnCooldown:DATA.ACT1_PROP_RULES.wolfInterval});
    }
    return p;
  }
  function settleFamilies(map,seed){
    if(map.zone.arena)return;
    if(!map.zone.spawns?.length||map.zone.opening||['town','camp'].includes(map.zone.kind))return map;
    const composition=map.frontier||map.act2||map.composition||map.cathedral;
    const encounters=composition?.encounters||[];
    for(const [i,group] of encounters.entries())for(const sp of group.spawns||[])sp.packId=map.id+':pack:'+i;
    const packs=new Map(),territories=new Map();
    for(const [i,sp] of map.monsterSpawns.entries()){
      if(sp.boss||DATA.ENEMIES[sp.id]?.boss)continue;
      const family=DATA.monsterFamily(sp.id);if(!family)continue;
      sp.monsterFamily=family;
      sp.packId=(sp.packId||map.id+':guard:'+(sp.storyGuardId||sp.landmarkId||i))+':'+family;
      if(!packs.has(sp.packId))packs.set(sp.packId,{id:sp.packId,family,spawns:[]});
      packs.get(sp.packId).spawns.push(sp);
    }
    for(const pack of packs.values()){
      pack.x=pack.spawns.reduce((n,s)=>n+s.x,0)/pack.spawns.length;pack.y=pack.spawns.reduce((n,s)=>n+s.y,0)/pack.spawns.length;
      for(const sp of pack.spawns){
        sp.familyHome={x:sp.x,y:sp.y,anchorX:pack.x,anchorY:pack.y};
        if(map.id==='cathedral_cinderwatch'&&pack.family==='lost_memory')sp.familyHome.routine='prowl';
        if(map.id==='cathedral_bastion')sp.familyHome.routine='guard';
      }
      const first=pack.spawns[0],key=(first.landmarkId||Math.floor(pack.x/32)+':'+Math.floor(pack.y/32))+':'+pack.family;
      if(!territories.has(key))territories.set(key,{id:key,family:pack.family,x:pack.x,y:pack.y,packs:[]});
      territories.get(key).packs.push(pack.id);
    }
    map.ecology={revision:1,packs:[...packs.values()],territories:[...territories.values()]};
    // The chapel landmarks themselves identify these garrisons.
    if(map.cathedral)return map;
    // Small nonblocking signs of habitation reuse installed world art. They
    // sit outside combat bodies, passages, story objects, and arrival ground.
    for(const territory of territories.values()){
      const family=DATA.MONSTER_FAMILIES[territory.family],random=U.rng(seed^U.hash(territory.id));
      const propFamily=family.site;
      if(DATA.ACT1_ZONES.includes(map.id)&&territory.family==='icefang'){
        const point=denPosition(map,territory);
        if(point)addProp(map,'family_site',point.x,point.y,{blocks:false,breakable:true,behavior:'wolf_den',propFamily:'den',displayScale:DATA.ACT1_PROP_RULES.denScale,spawnCooldown:DATA.ACT1_PROP_RULES.wolfInterval,seed:U.hash(territory.id),territoryId:territory.id,familySite:territory.family,label:'Wolf Den'});
        continue;
      }
      for(let attempt=0;attempt<20;attempt++){
        const a=random()*Math.PI*2,x=territory.x+Math.cos(a)*4.5,y=territory.y+Math.sin(a)*4.5;
        if(!TerrainNavigation.clear(map,x,y,.5)||map.hazard[(x|0)+(y|0)*map.w]||
          map.props.some(p=>U.dist(x,y,p.x,p.y)<3)||map.monsterSpawns.some(s=>U.dist(x,y,s.x,s.y)<2)||
          Object.values(map.spawns).some(s=>U.dist(x,y,s.x,s.y)<8)||
          typeof PropInteractions!=='undefined'&&PropInteractions.nearRamp(map,x,y)||
          map.exits.some(e=>x>=e.x0-4&&x<=e.x1+4&&y>=e.y0-4&&y<=e.y1+4)||
          map.bossArena&&BossEncounters.insideArena(map.bossArena,x,y,-3))continue;
        addProp(map,'family_site',x,y,{blocks:false,propFamily,seed:U.hash(territory.id),territoryId:territory.id,familySite:territory.family,label:family.name});break;
      }
    }
    return map;
  }
  // Shared with the read-only world reference. Callbacks keep actor creation
  // and its random calls at the same point in the gameplay event sequence.
  function placeEvents(map, {seed=0, difficulty=0, random: suppliedRandom, onTreasure}={}) {
    if(map.zone.arena)return;
    if (map.cathedral) return; // encounters and rewards have reserved places in these compositions
    if (map.eventsPlaced) return;                   // events are one-time per map instance — don't re-roll (or re-spawn used shrines) on re-entry
    map.eventsPlaced = true;
    map.props = map.props.filter(p => !p.event);
    const z = map.zone;
    if (z.kind === "town" || z.kind === "camp" || z.opening) return;
    const lvl = DATA.effectiveLevel(z.lvl, difficulty);
    const pool = DATA.EVENTS.filter(e => (e.minLvl || 1) <= lvl + 2);
    if (!pool.length) return;
    const composition=map.composition||map.act2||map.frontier;
    const random=suppliedRandom || (composition?U.rng(seed^U.hash(map.id)^0x77e17):Math.random);
    const anchors=(composition?.anchors.events||[]).slice();
    for(let i=anchors.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[anchors[i],anchors[j]]=[anchors[j],anchors[i]];}
    const count = 1 + (random() < 0.6 ? 1 : 0) + (random() < 0.3 ? 1 : 0);
    const sp = map.spawns.default || { x: 0, y: 0 };
    for (let n = 0; n < count && pool.length; n++) {
      const ev = U.wpick(pool.map(e => [e, e.weight || 1]),random);
      // Only one optional shrine per area, including XP/curse altars.
      if(ev.visual==='shrine')for(let i=pool.length-1;i>=0;i--)if(pool[i].visual==='shrine')pool.splice(i,1);
      let x = 0, y = 0, ok = false;
      if(composition){const a=anchors[n];if(!a)continue;x=a.x;y=a.y;ok=TerrainNavigation.clear(map,x,y,.4);}
      for (let tries = 0; !composition && tries < 70 && !ok; tries++) {
        x = 3 + random() * (map.w - 6); y = 3 + random() * (map.h - 6);
        if (MapGen.walkable(map, x, y) && U.dist(x, y, sp.x, sp.y) > 9 &&
            (!map.bossArena || !BossEncounters.insideArena(map.bossArena,x,y,-3))) ok = true;
      }
      if (!ok) continue;
      if(DATA.ACT1_ZONES.includes(map.id)&&ev.id==='ev_amb1'){
        const point=denPosition(map,{x,y});if(!point)continue;({x,y}=point);
      }
      if (ev.kind === "goblin") {
        onTreasure?.({event:ev, x, y, level:lvl, random});
      } else {
        const p=eventProp(map,ev,x,y);p.eventAnchorId=composition?anchors[n]?.id:null;p.propId=propIdentity(map,p);map.props.push(p);
      }
    }
  }
  // Presentation is attached last: neither family placement nor interactive
  // prop preparation sees this random stream or these nonblocking records.
  function campaignVisuals(m,seed,clearances){
    if(m.zone.arena)return m;
    const act=m.act1Environment?1:m.act2Visual?2:m.act3?.environment?3:m.cathedral?.environment?4:m.act5Environment?5:0;
    if(!act)return m;
    const owner=m.act1Environment||m.act2Visual||m.act3?.environment||m.cathedral?.environment||m.act5Environment;
    const r=U.rng(seed^U.hash(m.id)^0x53af071),outdoor=!!m.outdoor||!!m.settlement;
    const colors=[null,['#253f59','#e8ae69'],['#102d30','#dfbd85'],['#483b2a','#d7b57a'],['#202b49','#96b5ee'],['#302026','#ed9555']][act];
    if(act===1&&m.id==='mines')colors[0]='#362d25';
    if(act===3&&!outdoor){colors[0]=m.id==='underground_market'?'#352d27':'#182a35';colors[1]=m.id==='underground_market'?'#e6b673':m.id==='khal_palace'?'#d6c8a0':'#8eb6ca';}
    if(m.id==='cathedral_cinderwatch'){colors[0]='#342a30';colors[1]='#e4ae79';}
    if(m.id==='teeth_river'){colors[0]='#35232a';colors[1]='#65eddb';}
    if(m.id==='mask_court'){colors[0]='#311c37';colors[1]='#f497e2';}
    if(m.id==='cinder_bastion'){colors[0]='#421918';colors[1]='#ffa442';}
    if(m.id==='cathedral_bastion'){colors[0]='#202a36';colors[1]='#b1c2da';}
    const v=m.campaignVisual={revision:1,act,outdoor,ground:[],scenery:[],atmosphere:[],ambient:colors[0]};
    owner.refresh=v;
    const infernal={
      hellgate:['pyre'],ash_wastes:['pyre','pyre','ribs'],cinder_bastion:['stacks','pyre'],
      teeth_river:['ribs','skull','ribs'],mask_court:['idol','spire'],throne:['spire','pyre']
    }[m.id];
    if(infernal)v.moteColor=colors[1];
    const cap=act===1?(outdoor?.26:.43):act===2?(outdoor?.27:.35):act===3?(outdoor?.20:.32):act===4?.36:outdoor?.32:.39;
    m.zone={...m.zone,dark:Math.min(m.zone.dark,cap)};
    const inside=(x,y)=>x>=0&&y>=0&&x<m.w&&y<m.h;
    const at=(x,y)=>Math.floor(x)+Math.floor(y)*m.w;
    const solid=(x,y)=>inside(x,y)&&!!(m.walls[at(x,y)]||m.act2?.water[at(x,y)])&&!m.void?.[at(x,y)];
    const floor=(x,y)=>inside(x,y)&&!m.blocked[at(x,y)]&&!m.void?.[at(x,y)]&&!m.hazard[at(x,y)];
    const protectedPoints=[...Object.values(m.spawns),...m.props.filter(p=>p.interact||p.storyId||p.journeySite||p.lootable||p.familySite||p.building||p.dressingSite),...(m.npcs||[])];
    const entrances=(m.thresholds||[]).map(t=>t.opening||t);
    const reserved=(x,y,radius=5)=>clearances[at(x,y)]||entrances.some(p=>(x-p.x)**2+(y-p.y)**2<(radius+2)**2)||
      protectedPoints.some(p=>(x-p.x)**2+(y-p.y)**2<radius*radius)||
      (m.bossArena&&BossEncounters.insideArena(m.bossArena,x,y,-4));
    const asset=n=>'a'+act+'refresh_'+n;
    // Retain existing positions and silhouettes in the mix; substitute complete
    // paintings, not recolored copies or different collision footprints.
    if(act===1)for(const [i,p] of owner.natural.entries())if(i%3!==0){
      p.refreshAsset=asset(['fir','firs','pine'].includes(p.part)?i%2:2);
    }
    if(act===2)for(const [i,p] of owner.dressing.entries())if(p.type==='a2visual_cypress'&&i%3!==0)p.refreshAsset=asset(i%2);
    if(act===3)for(const [i,p] of (owner.natural||[]).entries())if(p.material==='dune'&&i%3!==0)p.refreshAsset=asset(i%2);
    const occupied=[];
    // Sample the solid side of actual boundaries. Foreground art never acquires
    // collision, and broad bases remain completely outside the walking surface.
    const cells=[];
    const step=act===4?1:3;
    for(let y=1;y<m.h-1;y+=step)for(let x=1;x<m.w-1;x+=step)if(solid(x+.5,y+.5))cells.push({x,y,priority:r()});
    cells.sort((a,b)=>a.priority-b.priority);
    for(const {x,y} of cells){
      if(v.scenery.length>=38||r()>.20||reserved(x+.5,y+.5))continue;
      if(![[2,0],[-2,0],[0,2],[0,-2]].some(([dx,dy])=>floor(x+dx+.5,y+dy+.5)))continue;
      const support=[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>solid(x+dx+.5,y+dy+.5)).length;
      if(support<(outdoor?3:2))continue;
      if(occupied.some(p=>Math.hypot(p.x-x,p.y-y)<7))continue;
      if(m.props.some(p=>Math.hypot(p.x-x,p.y-y)<4))continue;
      const n=act===1?(m.id==='deepfreeze_cavern'?3:2):act===2?(outdoor?(r()<.3?2:1):2+Math.floor(r()*2)):act===3?2+(r()<.5?0:1):act===4?Math.floor(r()*4):outdoor?Math.floor(r()*2):2+Math.floor(r()*2);
      const p={x:x+.5,y:y+.5,type:asset(n),scale:.65+r()*.30,flip:r()<.5};
      if(m.id==='mines')p.type='a1env_mine_inner';
      if(act===4)p.scale*=.8;
      if(infernal&&v.scenery.length%4!==3){
        const type=U.pickR(r,infernal);
        if(!v.scenery.some(o=>o.type==='cinders_'+type&&Math.hypot(o.x-p.x,o.y-p.y)<22)&&
           !m.props.some(o=>o.artZone==='cinders'&&o.type===type&&Math.hypot(o.x-p.x,o.y-p.y)<22))
          p.type='cinders_'+type;
      }
      v.scenery.push(p);occupied.push(p);
    }
    const places=m.frontier?.landmarks||m.act2?.landmarks||m.act3?.landmarks||m.cathedral?.rooms||m.composition?.landmarks||m.settlement?.courts?.map(c=>({x:c.reduce((s,p)=>s+p.x,0)/c.length,y:c.reduce((s,p)=>s+p.y,0)/c.length}))||[];
    const ground=(x,y,n,scale,alpha)=>{
      if(!floor(x,y)||reserved(x,y,2)||v.ground.some(p=>Math.hypot(p.x-x,p.y-y)<3))return;
      const type=m.id==='deepfreeze_cavern'?'a1env_ice_ground':m.id==='mines'?'a1env_mine_ground':m.id==='shattered_temple'?'a1env_temple_ground':m.id==='cathedral_cinderwatch'?asset(5):m.id==='cathedral_bastion'?asset(4):asset(n);
      v.ground.push({x,y,type,scale,alpha,flip:r()<.5});
    };
    for(const p of places){
      if(!Number.isFinite(p.x+p.y))continue;
      if(v.atmosphere.length<9)v.atmosphere.push({x:p.x,y:p.y,phase:r()*Math.PI*2});
    }
    if(m.settlement)for(const p of m.buildings||m.props.filter(p=>p.building)){
      for(const side of [-1,1])ground(p.x+side*3.8,p.y+3.2,4,.9,.36);
    }
    // Dust, snow, moss and ash collect against structures; quiet floor centers
    // keep combat telegraphs and loot silhouettes legible.
    for(let y=3;y<m.h-3;y+=5)for(let x=3;x<m.w-3;x+=5){
      if(v.ground.length>=90||r()>.42||!floor(x+.5,y+.5))continue;
      if([[2,0],[-2,0],[0,2],[0,-2]].some(([dx,dy])=>solid(x+dx+.5,y+dy+.5)))ground(x+.5,y+.5,4+(r()<.55?0:1),.75+r()*.6,.25+r()*.14);
    }
    // These acts already have dense boundary assemblies. Keep the extra upright
    // layer sparse at 4K; existing tree variants and all floor accents remain.
    v.scenery.length=Math.min(v.scenery.length,act===2?8:act===5?24:38);
    for(const p of v.scenery.slice(0,8)){
      if(act===1&&outdoor||act===3&&outdoor)continue;
      addLight(m,p.x,p.y,act===4?5.5:4,colors[1],act!==4);
    }
    return m;
  }
  function construct(zoneId,seed){
    const map=act5Environment(act1Environment(generateImperial(zoneId,seed),seed),seed);
    for(const [id,[zone,room]] of Object.entries(DATA.ROADS.groups)){
      if(zone!==zoneId||map.cathedral)continue;
      const local=map.monsterSpawns.filter(p=>id.startsWith('market_relay_')?p.storyGuardId?.startsWith(id+'_'):
        p.landmarkId===room&&(!map.act2||DATA.monsterFamily(p.id)==='silent_choir'));
      for(const [j,key] of DATA.ROADS.ids(id).entries()){
        if(!local[j])throw Error('Missing '+key);
        Object.assign(local[j],{storyGuardId:key,guardGroup:id});
      }
    }
    settleFamilies(map,seed);
    // Preserve the parent map's authored scenery and reserved boss footprint;
    // replace its encounter only after the existing presentation pass finishes.
    if(map._arch){
      // Legacy burial niches and hall columns must not occupy stair landings.
      const landings=map.exits.map(e=>({x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2}));
      const near=p=>landings.some(a=>Math.abs(p.x-a.x)<2.5&&Math.abs(p.y-a.y)<2.5);
      map.props=map.props.filter(p=>!near(p)||!p.blocks||p.interact||p.lootable);
      for(const p of landings)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
        const x=(p.x|0)+dx,y=(p.y|0)+dy;if(x<1||y<1||x>=map.w-1||y>=map.h-1)continue;
        setWall(map,x,y,0);map.hazard[idx(map,x,y)]=map.elev[idx(map,x,y)]=0;
      }
      for(const p of map.props)if(p.blocks&&near(p))block(map,p.x|0,p.y|0);
      bakeMinimap(map);
    }
    // Select visible doors before validating paths and dressing the walkways.
    if(map._arch||['town','fields','forest'].includes(map.id)){
      for(const ex of map.exits)dressMarchesPassage(map,ex);
      bakeMinimap(map);
    }
    return identifyProps(attachBossEntrance(identifyProps(typeof PropInteractions==='undefined'?map:PropInteractions.prepare(map,seed))));
  }
  function repairEncounterFooting(m){
    const sp=m.spawns.default;if(!sp)return;
    const seen=footReach(m,sp.x,sp.y);
    // Large legacy maps contain hundreds of defenders. Index their occupied
    // cells so each candidate checks nearby bodies instead of the whole roster.
    const cellSize=4,bins=new Map(),bodyRadius=new Map();let maxRadius=0;
    const binKey=(x,y)=>Math.floor(x/cellSize)+':'+Math.floor(y/cellSize);
    for(const enemy of m.monsterSpawns){
      const key=binKey(enemy.x,enemy.y),bucket=bins.get(key)||new Set(),radius=.34*(DATA.ENEMIES[enemy.id]?.big||1);
      bucket.add(enemy);bins.set(key,bucket);bodyRadius.set(enemy,radius);maxRadius=Math.max(maxRadius,radius);
    }
    const occupied=(x,y,radius,enemy)=>{
      const reach=radius+maxRadius;
      for(let by=Math.floor((y-reach)/cellSize);by<=Math.floor((y+reach)/cellSize);by++)
        for(let bx=Math.floor((x-reach)/cellSize);bx<=Math.floor((x+reach)/cellSize);bx++)
          for(const other of bins.get(bx+':'+by)||[])
            if(other!==enemy&&Math.hypot(x-other.x,y-other.y)<radius+bodyRadius.get(other)-.15)return true;
      return false;
    };
    // These doorways are fitted after the inhabitants have been placed.
    // Keep every defender and leave enough room for the arriving player.
    const landings=(m.thresholds||[]).filter(t=>t.act===0||t.act===3);
    if(m.arenaEntrance)landings.push(m.arenaEntrance);
    for(const enemy of m.monsterSpawns){
      const radius=Math.max(.36,.34*(DATA.ENEMIES[enemy.id]?.big||1)*(enemy.elite?1.18:1));
      const clear=(x,y)=>seen[(x|0)+(y|0)*m.w]&&TerrainNavigation.clear(m,x,y,radius)&&(!m.surfaceVersion||TerrainSurface.supported(m,x,y,radius))&&
        (!landings.some(t=>(x-t.arrival.x)**2+(y-t.arrival.y)**2<(4+radius)**2||
          (x-t.approach.x)**2+(y-t.approach.y)**2<(3+radius)**2));
      if(clear(enemy.x,enemy.y))continue;
      let best=null,distance=Infinity;
      for(let i=0;i<seen.length;i++)if(seen[i]){
        const x=i%m.w+.5,y=Math.floor(i/m.w)+.5,d=(x-enemy.x)**2+(y-enemy.y)**2;
        if(d<distance&&!m.hazard[i]&&clear(x,y)&&!occupied(x,y,radius,enemy)){distance=d;best={x,y};}
      }
      if(!best)throw Error('No supported encounter footing: '+enemy.id);
      const previous=binKey(enemy.x,enemy.y),next=binKey(best.x,best.y);
      if(previous!==next){bins.get(previous).delete(enemy);const bucket=bins.get(next)||new Set();bucket.add(enemy);bins.set(next,bucket);}
      Object.assign(enemy,best);
      if(enemy.familyHome)Object.assign(enemy.familyHome,best);
    }
    return seen;
  }
  function recoveryPoint(m,point,radius=.4,occupied=[]){
    const start=m.spawns.default,seen=footReach(m,start.x,start.y);
    let best=null,distance=Infinity;
    for(let i=0;i<seen.length;i++)if(seen[i]&&!m.hazard[i]){
      const x=i%m.w+.5,y=Math.floor(i/m.w)+.5,d=(x-point.x)**2+(y-point.y)**2;
      if(d>=distance||!TerrainNavigation.clear(m,x,y,radius)||m.surfaceVersion&&!TerrainSurface.supported(m,x,y,radius)||m.bossArena&&BossEncounters.insideArena(m.bossArena,x,y))continue;
      if(occupied.some(p=>Math.hypot(x-p.x,y-p.y)<radius+(p.radius||.4)+.15))continue;
      best={x,y,surfaceId:0};distance=d;
    }
    if(!best)throw Error('No safe recovery point in '+m.id);
    return best;
  }
  function validateLayout(m,seen){
    const sp=m.spawns.default;if(!sp)throw Error('Layout has no arrival');
    seen||=footReach(m,sp.x,sp.y);
    const supported=p=>seen[(p.x|0)+(p.y|0)*m.w]&&TerrainNavigation.clear(m,p.x,p.y,.36)&&(!m.surfaceVersion||TerrainSurface.supported(m,p.x,p.y,.36));
    const f=m.frontier||m.act2||m.act3||m.composition||m.cathedral;
    const targets=[...Object.values(m.spawns),...(f?.landmarks||f?.rooms||[]),...m.npcs,...m.monsterSpawns,
      ...m.props.filter(p=>(p.interact||p.lootable||p.storyId)&&!p.blocks),
      ...m.exits.map(e=>({x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2}))];
    for(const p of targets)if(!supported(p))throw Error('Unreachable layout target '+(p.id||p.storyId||p.type||'arrival')+' at '+p.x+','+p.y);
    for(const p of Object.values(m.spawns))if(m.hazard[(p.x|0)+(p.y|0)*m.w])throw Error('Hazardous layout arrival');
    // An exit's rectangle can be reachable even when the actual sill is
    // blocked. Test the walk a returning player takes through the doorway.
    function checkPassage({opening,approach,arrival}){
      const path=[arrival,approach,opening];
      for(const [i,p] of path.entries()){
        const prev=path[i-1];
        if(!supported(p)||m.hazard[idx(m,p.x|0,p.y|0)]||
           (prev&&!TerrainNavigation.segment(m,prev.x,prev.y,p.x,p.y,.36)))throw Error('Obstructed passage at '+p.x+','+p.y);
      }
    }
    for(const t of m.thresholds||[])checkPassage(t);
    if(m.arenaEntrance)checkPassage({...m.arenaEntrance,opening:m.arenaEntrance});
    for(const route of f?.routes||f?.connections||[])for(let k=1;k<route.points.length;k++){
      const a=route.points[k-1],b=route.points[k];
      if(!TerrainNavigation.segment(m,a.x,a.y,b.x,b.y,.36))throw Error('Obstructed layout route '+route.from+'/'+route.to);
      if(m.composition?.identity==='fallen-demon-kingdoms')for(const lane of [-2,-1,1,2]){
        const dx=a.x===b.x?lane:0,dy=a.x===b.x?0:lane;
        if(!TerrainNavigation.segment(m,a.x+dx,a.y+dy,b.x+dx,b.y+dy,.36))throw Error('Obstructed cinder route lane');
      }
    }
    for(const ramp of m.ramps||[])for(let lane=-Math.floor(ramp.width/2);lane<=Math.floor(ramp.width/2);lane++){
      const ax=ramp.x-ramp.dx+.5+(ramp.dy?lane:0),ay=ramp.y-ramp.dy+.5+(ramp.dx?lane:0),
        bx=ramp.x+ramp.dx*ramp.length+.5+(ramp.dy?lane:0),by=ramp.y+ramp.dy*ramp.length+.5+(ramp.dx?lane:0);
      if(!TerrainNavigation.segment(m,ax,ay,bx,by,.36))throw Error('Obstructed layout ramp lane');
    }
  }
  function placeQuestLandmarks(m,seen) {
    const sites={
      fields:[['watch_bell',m.watchBellSite,'Ring the watch bell',0]],
      forest:[['heart_roots',m.heartwoodSite,'Cut the heartwood roots',1]],
      shardpeak_shrine:[['shelter','shelter','Take a pilgrim ember'],['summit','summit','Light the summit waystone',2]],
      hollow_reeds:[['reed_shrine','shrine','The singing shrine',3]],
      shard_flats:[['quarry','quarry','The quarry command standard',4]],
      spawn_pools:[['brood_nest','brood','The living spawn bed']],
      tomb_sanctum:[['prison_ledger','sovereign','A coffer bound in chains']]
    }[m.id];
    if(!sites)return;
    const landmarks=m.frontier?.landmarks||m.act2?.landmarks||m.act3?.landmarks||[];
    function seat(anchor) {
      // Keep paths and old map identities intact. A hero can stand on the contact tile.
      let best, distance=Infinity;
      for(let i=0;i<seen.length;i++)if(seen[i]&&!m.hazard[i]){
        const x=i%m.w+.5,y=Math.floor(i/m.w)+.5,d=(x-anchor.x)**2+(y-anchor.y)**2;
        if(d>=distance||!TerrainNavigation.clear(m,x,y,.5)||m.props.some(p=>Math.hypot(p.x-x,p.y-y)<1.25))continue;
        if(Object.values(m.spawns).some(p=>Math.hypot(p.x-x,p.y-y)<3))continue;
        best={x,y};distance=d;
      }
      if(!best)throw Error('Missing reachable quest site in '+m.id);
      return best;
    }
    function trail(from,to){
      const path=TerrainNavigation.findPath(m,from,to,{radius:.36});
      if(!path?.length)throw Error('Missing quest trail in '+m.id);
      const points=[from,...path.map(n=>({x:n.cx,y:n.cy}))];
      const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
      return {length:lengths.reduce((a,b)=>a+b,0),at(distance){
        for(let i=0;i<lengths.length;i++){
          const segment=lengths[i];
          if(segment&&distance<=segment)return {x:U.lerp(points[i].x,points[i+1].x,distance/segment),y:U.lerp(points[i].y,points[i+1].y,distance/segment)};
          distance-=segment;
        }
        return points[points.length-1];
      }};
    }
    for(const [id,where,label,art] of sites){
      const anchor=typeof where==='string'?landmarks.find(n=>n.id===where):where;
      if(!anchor)throw Error('Missing quest landmark '+id);
      const p=seat(anchor);
      if(id==='brood_nest'||id==='prison_ledger'){
        const nest=id==='brood_nest';
        addProp(m,nest?'nest':'strongbox',p.x,p.y,{blocks:false,label,propId:id,aftermath:nest?'brood_mother':'chained_sovereign'});
        continue;
      }
      addProp(m,art!=null?'quest_landmark':'brazier',p.x,p.y,{blocks:false,label,journeySite:id,questArt:art,propId:'quest_'+id,
        interact:['watch_bell','heart_roots','shelter','summit'].includes(id)?'journey':null});
      if(id==='watch_bell'||id==='summit')m.lights.push({...p,r:6,color:'#ffc46f',flicker:false,questLamp:id==='summit'?'summit_lit':'bell_quiet'});
      if(id==='shelter'){
        const paths=['windward','lee'].map(branch=>trail(p,landmarks.find(n=>n.id===branch)));
        let distance=5;
        while(distance<Math.min(paths[0].length,paths[1].length)){
          const a=paths[0].at(distance),b=paths[1].at(distance);
          if(Math.hypot(a.x-b.x,a.y-b.y)>=7)break;
          distance++;
        }
        for(const [i,path] of paths.entries()){
          const at=seat(path.at(distance));
          addProp(m,'signpost',at.x,at.y,{blocks:false,journeyClue:'ascent',label:i?'Lee path · sheltered ascent':'Windward path · guarded shortcut',propId:i?'lee_sign':'windward_sign'});
        }
      }
      if(id==='heart_roots'){
        const route=trail(m.spawns.default,p);
        for(const [i,fraction] of [.12,.45,.76].entries()){
          const at=seat(route.at(route.length*fraction));
          addProp(m,'banner',at.x,at.y,{blocks:false,journeyClue:'cloth',label:'A scrap of red cloak',displayScale:.75,propId:'cloak_'+i});
        }
      }
      if(id==='reed_shrine'){
        for(const where of ['fork','boats','grove','island']){
          const node=landmarks.find(n=>n.id===where),at=seat(node);
          const strength=1-Math.min(1,Math.hypot(at.x-p.x,at.y-p.y)/90);
          addProp(m,'reed_clump',at.x,at.y,{blocks:false,artZone:'act2',journeyClue:'water',reedStrength:strength,label:'Singing reeds',propId:'singing_'+where});
        }
      }
    }
  }
  // Rooms name actual places in the composition. Supplies belong to a workplace
  // or a store, offerings to a place of worship, and remains to a burial site.
  const PROP_SITES = {
    north_wild: {stores:'caravan watch mine quarry_beacon', graves:'burial_beacon forecourt'},
    mines: {stores:'haul ore refuge_0 refuge_1 refuge_2 cache'},
    shattered_temple: {offerings:'procession court vigil reliquary', graves:'court vigil reliquary'},
    shardpeak_shrine: {graves:'shelter lee cache'},
    deepfreeze_cavern: {graves:'gallery shelf cache'},
    weeping_marsh: {stores:'hamlet wreck', offerings:'bell graveyard monastery reeds'},
    drowned_crypt: {offerings:'cloister ossuary reliquary stores'},
    ritual_site: {offerings:'stalls gallery threshold offering'},
    hollow_reeds: {stores:'boats island skiff', offerings:'shrine'},
    spawn_pools: {stores:'nest cistern', offerings:'east cistern'},
    desert_wastes: {stores:'caravan crossroads market', offerings:'tombs sanctum overlook'},
    underground_market: {stores:'bazaar relay_0 relay_2 stores', offerings:'bazaar stores'},
    sand_tombs: {stores:'engine prison vault', offerings:'burial reliquary'},
    shard_flats: {stores:'lowroad quarry', offerings:'overlook causeway'},
    tomb_sanctum: {stores:'reliquary vigil', offerings:'procession ossuary reliquary'},
    khal_palace: {stores:'east west', offerings:'avenue audience east'},
    ash_wastes: {stores:'siege crossing crossroads', offerings:'monument crossroads'},
    cinder_bastion: {stores:'muster furnace battlement treasury', offerings:'command treasury'},
    teeth_river: {stores:'wharf counting shore',offerings:'pyre teeth'},
    mask_court: {stores:'vault audience',offerings:'mercy fear robing'},
    throne: {stores:'guard causeway', offerings:'kings guard'}
  };

  function markDisc(m, grid, x, y, radius, increment=1) {
    for(let yy=Math.max(0,Math.floor(y-radius));yy<=Math.min(m.h-1,Math.floor(y+radius));yy++)
      for(let xx=Math.max(0,Math.floor(x-radius));xx<=Math.min(m.w-1,Math.floor(x+radius));xx++)
        if((xx+.5-x)**2+(yy+.5-y)**2<=radius*radius)grid[xx+yy*m.w]+=increment;
  }
  function protectRect(m, grid, area, pad=0) {
    if(!area)return;
    const left=Math.max(0,Math.floor(area.x0-pad)),right=Math.min(m.w,Math.ceil(area.x1+pad));
    if(right<=left)return;
    for(let y=Math.max(0,Math.floor(area.y0-pad));y<Math.min(m.h,Math.ceil(area.y1+pad));y++)
      grid.fill(1,y*m.w+left,y*m.w+right);
  }
  function propClearances(m, composition) {
    const mask=new Uint16Array(m.w*m.h);
    for(const a of composition?.reserved||[])protectRect(m,mask,a);
    for(const n of composition?.landmarks||composition?.rooms||[])protectRect(m,mask,n.combatSpace);
    for(const e of m.exits)protectRect(m,mask,e,2);
    protectRect(m,mask,m.bossArena,1);
    for(const p of [...Object.values(m.spawns),...m.npcs])markDisc(m,mask,p.x,p.y,3);
    for(const t of m.thresholds||[])for(const p of [t.opening,t.arrival,t.approach])if(p)markDisc(m,mask,p.x,p.y,3);
    if(m.act2||m.id==='marshcamp')for(const p of marshGateLamps(m))markDisc(m,mask,p.x,p.y,1.75);
    for(const p of composition?.anchors?.events||[])markDisc(m,mask,p.x,p.y,2);
    for(const p of m.monsterSpawns)markDisc(m,mask,p.x,p.y,.95+.4*(DATA.ENEMIES[p.id]?.big||1));
    for(const ramp of m.ramps||[]){
      if(Number.isFinite(ramp.x0)){protectRect(m,mask,ramp,1);continue;}
      const half=(ramp.width||3)/2+1;
      for(let k=-1;k<=ramp.length+1;k++)markDisc(m,mask,ramp.x+.5+k*ramp.dx,ramp.y+.5+k*ramp.dy,half);
    }
    const routes=composition?.routes||composition?.connections||m.settlement?.routes||[];
    for(const route of routes){
      const points=route.points,radius=Math.max(1.5,Math.min(5,(route.width||5)/2));
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],steps=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y));
        for(let k=0;k<=steps;k++)markDisc(m,mask,U.lerp(a.x,b.x,k/(steps||1)),U.lerp(a.y,b.y,k/(steps||1)),radius);
      }
    }
    if(!composition||m.settlement)for(let i=0;i<mask.length;i++)if(m.floor[i]>=4)mask[i]=1;
    if(m.opening){
      protectRect(m,mask,m.opening.bossTrigger);
      for(const p of [m.opening.guard,m.opening.grave,m.opening.cover,m.opening.secondCover,m.opening.rescueCover,
        ...m.opening.travelers,...m.opening.rescueEnemies,...m.opening.shelter])markDisc(m,mask,p.x,p.y,1.7);
    }
    return mask;
  }

  function dressingSites(m,seed,composition,seen,mask) {
    const sites=[];
    const add=(id,x,y,kinds,range=9,marker=null)=>sites.push({id,x,y,kinds,range,marker,used:0});
    const nodes=composition?.landmarks||composition?.rooms||[];
    for(const [kind,names] of Object.entries(PROP_SITES[m.id]||{}))for(const id of names.split(' ')){
      const n=nodes.find(p=>p.id===id);if(!n)continue;
      const owner=(id==='caravan'&&m.props.find(p=>p.type==='cart'))||
        m.props.find(p=>!p.hidden&&(p.building||p.lootable)&&p.landmarkId===id)||n.artPosition;
      // The front corners of a wall or stall are visible from the isometric camera.
      const x=owner?owner.x+1:n.x-(n.rx||9)*.6,y=owner?owner.y+1:n.y+(n.ry||9)*.55;
      add(id+'-'+kind,x,y,[kind],expeditions[m.id]?9:12);
      if(expeditions[m.id])for(const p of m.props){
        if(p!==owner&&p.building&&!p.hidden&&p.landmarkId===id)add(id+'-'+kind+'-'+p.x,p.x+1,p.y+1,[kind],7);
      }
    }
    if(m.opening){
      add('watch-wagon',17,69,['stores']);add('caravan-wreck',26,46,['stores']);
      add('watch-burials',80,64,['graves']);add('roadside-burials',48,45,['graves']);
    }
    for(const p of m.props){
      if(p.hidden||looseProps.has(p))continue;
      if(m.act2&&(p.type==='submerged_shrine'||p.interact==='shrine'))
        add('votives-'+p.propId,p.x+1,p.y+1,['votives'],6);
      if(p.type==='cathedral_broken_arch'||p.type==='cathedral_defenses'||p.type==='cathedral_column'||
          p.type==='memorial'&&m.id==='shattered_temple')
        add('masonry-'+p.propId,p.x,p.y,['masonry'],6);
      if(m.id==='fields'||m.id==='forest'){
        if(['chapelruin','cryptdoor','monasterygate'].includes(p.type))add(p.type,p.x,p.y,['graves','offerings'],13);
        else if(p.type==='cart'||p.type==='brazier'||p.propFamily==='camp'||p.propFamily==='ritual')
          add('camp-'+p.propId,p.x,p.y,['stores'],7);
        else if(p.propFamily==='barrow')add('barrow-'+p.propId,p.x,p.y,['graves','offerings'],8);
      }
    }
    for(const [i,room] of (cryptRooms.get(m)||[]).entries()){
      add('chamber-'+i,room.x+1.5,room.cy,['graves','offerings','lamp'],Math.max(4,Math.min(8,room.w)));
    }
    const legacy=m.id==='fields'||m.id==='forest',nature=legacy||m.frontier||m.act2;
    if(nature){
      // Follow hedges, rock faces, and the true water mask. A bank may cross two
      // rooms, so use terrain coordinates rather than a ring around each center.
      const step=legacy?3:2,edges=[],random=U.rng(seed^U.hash(m.id+':banks'));
      for(let y=3;y<m.h-3;y+=step)for(let x=3;x<m.w-3;x+=step){
        const i=x+y*m.w;if(!seen[i]||mask[i]||m.hazard[i])continue;
        const edge=m.act2?m.act2.water:m.walls;
        if(![i-2,i+2,i-2*m.w,i+2*m.w].some(j=>edge[j]))continue;
        edges.push({x:x+.5,y:y+.5,order:random()});
      }
      edges.sort((a,b)=>a.order-b.order);
      const spaced=new Uint16Array(mask.length);
      for(const p of edges){
        if(spaced[(p.x|0)+(p.y|0)*m.w])continue;
        const id=(p.x|0)+'-'+(p.y|0);
        add('bank-'+id,p.x,p.y,[m.act2?'reeds':'nature'],4);
        markDisc(m,spaced,p.x,p.y,legacy?11:10);
      }
      if(legacy){
        // Trail stops use the carved road. Old battle plots follow the actual
        // encounter territories, with the gate and chapel serving as cemeteries.
        const stops=new Uint16Array(mask.length);
        if(m.id==='fields'){
          // The abandoned farm plots are enclosed by gapped hedgerows. Stack
          // hay and supplies on the open side of an actual hedge corner.
          for(let y=8;y<m.h-8;y++)for(let x=8;x<m.w-8;x++){
            const i=x+y*m.w;
            if(stops[i]||!m.walls[i]||!m.walls[i+2]||!m.walls[i-2]||!m.walls[i+2*m.w]||!m.walls[i-2*m.w])continue;
            const q=i+2+2*m.w;if(!seen[q]||mask[q]||m.hazard[q])continue;
            add('farmstead-'+x+'-'+y,x+2.5,y+2.5,['stores'],7,'hay');
            markDisc(m,stops,x+.5,y+.5,27);
          }
        }
        for(let y=3;y<m.h-3;y++)for(let x=3;x<m.w-3;x++){
          const i=x+y*m.w;if(m.floor[i]!==4||m.walls[i]||stops[i])continue;
          for(const [dx,dy] of [[4,2],[-2,4],[-4,-2],[2,-4]]){
            const xx=x+dx,yy=y+dy,q=xx+yy*m.w;
            if(xx<2||yy<2||xx>=m.w-2||yy>=m.h-2||!seen[q]||mask[q]||m.hazard[q])continue;
            add('trail-stop-'+x+'-'+y,xx+.5,yy+.5,['stores'],7,m.id==='fields'?'cart':'woodpile');
            markDisc(m,stops,x+.5,y+.5,30);break;
          }
        }
        const plots=new Uint16Array(mask.length);
        for(const p of m.ecology?.territories||[]){
          const i=(p.x|0)+(p.y|0)*m.w;if(plots[i])continue;
          add('battlefield-'+p.id,p.x,p.y,['graves','offerings'],9);
          markDisc(m,plots,p.x,p.y,30);
        }
      }
    }
    return sites;
  }

  const neighborRing=[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]];
  // Removing the center of a 3x3 square is safe when every open neighbor
  // can still reach the others around its rim, including across terrace edges.
  function canSeatBlocker(m,x,y){
    let gaps=0,approaches=0;
    for(let i=0;i<8;i++){
      const [dx,dy]=neighborRing[i],nx=x+dx,ny=y+dy;
      if(!walkable(m,nx,ny))continue;
      if(i%2&&canStep(m,x,y,nx,ny))approaches++;
      const [tx,ty]=neighborRing[(i+1)%8];
      if(!canStep(m,nx,ny,x+tx,y+ty)&&++gaps>1)return false;
    }
    return approaches>0;
  }

  // The nearest pack in walking distance can differ from the nearest pack
  // across a wall. Stop as soon as the arrival route reaches an encounter.
  function firstEncounter(m){
    if(!m.monsterSpawns.length)return null;
    const targets=new Map(m.monsterSpawns.map(p=>[(p.x|0)+(p.y|0)*m.w,p]));
    const visited=new Uint8Array(m.w*m.h),start=m.spawns.default,queue=[(start.x|0)+(start.y|0)*m.w];
    visited[queue[0]]=1;
    for(let next=0;next<queue.length;next++){
      const i=queue[next],x=i%m.w,y=Math.floor(i/m.w);
      if(targets.has(i))return targets.get(i);
      for(const [dx,dy] of TerrainSurface.directions){
        const nx=x+dx,ny=y+dy,j=nx+ny*m.w;
        if(!visited[j]&&canStep(m,x,y,nx,ny)){visited[j]=1;queue.push(j);}
      }
    }
    return null;
  }

  function arrangeMapProps(m,seed,composition,mask,seen) {
    if(m.opening)for(const p of m.props){
      if(p.type==='crate'&&!p.interact||p.type==='grave'&&p.x<85)looseProps.add(p);
    }
    const loose=m.props.filter(p=>looseProps.has(p));
    if(!loose.length)return;
    seen ||= footReach(m,m.spawns.default.x,m.spawns.default.y);
    const sites=dressingSites(m,seed,composition,seen,mask);
    const occupied=new Uint16Array(mask.length),blockers=new Uint16Array(mask.length),fixed=new Uint8Array(mask.length);
    const spacing=p=>p.behavior==='wolf_den'?3.5:p.building?3:p.familySite||p.interact||p.lootable?2.1:1.75;
    for(const p of m.props){
      markDisc(m,occupied,p.x,p.y,spacing(p));
      if(p.blocks)blockers[(p.x|0)+(p.y|0)*m.w]++;
      for(const a of p.footprints||(p.footprint?[p.footprint]:[]))protectRect(m,fixed,a);
    }
    const random=U.rng(seed^U.hash(m.id+':dressing')),discard=new Set(),discardLights=new Set();
    const lamps=new Map(loose.filter(p=>p.light).map(p=>[p,m.lights.find(l=>l.x===p.x&&l.y===p.y)]));
    const byKind=new Map();
    for(const site of sites)for(const kind of site.kinds){
      if(!byKind.has(kind))byKind.set(kind,[]);
      byKind.get(kind).push(site);
    }
    const role=p=>{
      if(p.type==='grave')return 'graves';
      if(p.type==='urn'&&byKind.has('offerings'))return 'offerings';
      if(p.type==='votives')return 'votives';
      if(p.type==='reed_clump')return 'reeds';
      if(p.type==='brazier')return 'lamp';
      if(p.type==='pillar'||p.type==='cathedral_rubble')return 'masonry';
      if(['tree','deadtree','rock'].includes(p.type))return 'nature';
      return 'stores';
    };
    // Select stands first. Fill a few nearby seats in each stand and leave
    // whole stretches of bank open between them.
    for(const kind of ['nature','reeds']){
      const count=loose.filter(p=>role(p)===kind&&!(m.id==='deepfreeze_cavern'&&p.type==='deadtree')).length;
      byKind.set(kind,(byKind.get(kind)||[]).slice(0,Math.ceil(count*.62/3)));
    }
    function seats(site){
      if(site.seats)return site.seats;
      const list=[],cx=Math.floor(site.x),cy=Math.floor(site.y),r=site.range;
      for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){
        const x=cx+dx,y=cy+dy,d=dx*dx+dy*dy;
        if(d>r*r||x<2||y<2||x>=m.w-2||y>=m.h-2)continue;
        const i=x+y*m.w;if(!seen[i]||mask[i]||m.hazard[i]||fixed[i])continue;
        // The tall ice wall in front of a tile can hide a prone miner and
        // the supplies beside them. Prefer seats that face into the cave.
        const hiddenByIce=m.id==='deepfreeze_cavern'&&site.kinds.includes('graves')&&
          [1,m.w,1+m.w,2+m.w,1+2*m.w,2+2*m.w].some(offset=>m.walls[i+offset]);
        list.push({x:x+.5,y:y+.5,i,rank:d+Math.max(0,-dx-dy)*2+random()*5+(hiddenByIce?r*r+10:0)});
      }
      return site.seats=list.sort((a,b)=>a.rank-b.rank);
    }
    function nearEdge(q,grid){
      return [q.i-1,q.i+1,q.i-m.w,q.i+m.w,q.i-2,q.i+2,q.i-2*m.w,q.i+2*m.w].some(i=>grid[i]);
    }
    function available(q,p,kind){
      if(occupied[q.i]||m.blocked[q.i])return false;
      if(kind==='reeds'&&!nearEdge(q,m.act2.water)||kind==='nature'&&!nearEdge(q,m.walls))return false;
      return !p.blocks||canSeatBlocker(m,q.x|0,q.y|0);
    }
    let collisionChanged=false;
    function release(p){
      if(!p.blocks)return;
      const i=(p.x|0)+(p.y|0)*m.w;
      if(!--blockers[i])m.blocked[i]=m.walls[i]||m.void?.[i]||m.act2?.water[i]||fixed[i]||0;
      collisionChanged=true;
    }
    // Preserve every resource, including ordinary graves used by Gravebinders.
    // Place them first so a cosmetic stone cannot take the last accessible seat.
    const required=p=>p.type==='grave'||!!(p.breakable||p.lootable||p.searchable);
    const preferred=new Map(),first=!m.opening&&loose.some(required)&&firstEncounter(m);
    if(first&&!expeditions[m.id]){
      const distance=p=>Math.hypot(p.x-first.x,p.y-first.y);
      for(const kind of ['graves','stores','offerings']){
        const resources=loose.filter(p=>required(p)&&!p.landmarkId&&role(p)===kind).sort((a,b)=>distance(a)-distance(b));
        if(!resources.length||distance(resources[0])>18)continue;
        let site=(byKind.get(kind)||[]).slice().sort((a,b)=>distance(a)-distance(b))[0];
        if(!site||distance(site)>13){
          // A separated first encounter gets a marked patrol burial or a small
          // forward supply stop. Keep the rest of the stock at the main sites.
          const burial=kind==='graves'&&m.id!=='deepfreeze_cavern';
          const id=burial?'battlefield-patrol':'forward-stores';
          site=sites.find(s=>s.id===id);
          if(!site){
            const marker=burial?'banner':m.frontier||m.id==='fields'?'cart':'marketgoods';
            site={id,x:first.x,y:first.y,kinds:[kind],range:m.id==='deepfreeze_cavern'?15:11,marker,used:0};
            sites.push(site);
          }
        }
        for(const p of resources.slice(0,resources.length>=5?2:1))preferred.set(p,site);
      }
    }
    const priority=p=>preferred.has(p)?2:Number(required(p));
    loose.sort((a,b)=>priority(b)-priority(a));
    for(const p of loose){
      const kind=role(p),keep=required(p);
      markDisc(m,occupied,p.x,p.y,spacing(p),-1);
      let site,point;
      if(!(m.id==='deepfreeze_cavern'&&p.type==='deadtree')){
        const limit=kind==='masonry'?1:kind==='nature'||kind==='reeds'?3:2;
        const options=(byKind.get(kind)||[]).filter(s=>(keep||s.used<limit)&&
          (kind!=='stores'||!p.landmarkId||s.id===p.landmarkId+'-stores'));
        const score=s=>expeditions[m.id]?Math.hypot(p.x-s.x,p.y-s.y)*.08+Math.floor(s.used/4)*8-(s.used%4)*2:
          Math.hypot(p.x-s.x,p.y-s.y)+(keep?s.used*6:(s.used?-8:0));
        options.sort((a,b)=>score(a)-score(b));
        if(preferred.has(p))options.unshift(preferred.get(p));
        for(const s of options){
          if(expeditions[m.id]&&s.last&&s.used%4)point=seats(s).find(q=>Math.hypot(q.x-s.last.x,q.y-s.last.y)<3.2&&available(q,p,kind));
          point||=seats(s).find(q=>available(q,p,kind));
          if(point)s.last=point;
          if(point){site=s;break;}
        }
      }
      if(m.id==='deepfreeze_cavern'&&kind==='graves'){
        const traveler=site?.id==='shelf-graves'||(site?.id==='forward-stores'&&site.used%2===0);
        p.propFamily=traveler?'frozen_traveler':'frozen_miner';
        p.flipX=!!((p.seed^seed)&1);
        p.label=p.propFamily==='frozen_miner'?'Fallen expedition miner':'Fallen expedition traveler';
      }
      if(!point){
        if(keep){markDisc(m,occupied,p.x,p.y,spacing(p));continue;}
        discard.add(p);if(lamps.has(p))discardLights.add(lamps.get(p));release(p);continue;
      }
      release(p);
      const light=lamps.get(p);
      if(light){light.x=point.x;light.y=point.y;}
      p.x=point.x;p.y=point.y;p.dressingSite=site.id;site.used++;
      if(p.type==='cathedral_rubble')p.displayScale=.7;
      if(p.blocks){blockers[point.i]++;m.blocked[point.i]=1;}
      markDisc(m,occupied,p.x,p.y,spacing(p));
      if(m.id==='deepfreeze_cavern'&&p.type==='rock'){p.visual='a1env_ice_broken';p.displayScale=.62;}
    }
    m.props=m.props.filter(p=>!discard.has(p));
    if(discardLights.size)m.lights=m.lights.filter(l=>!discardLights.has(l));
    for(const site of sites.filter(s=>s.used&&s.marker)){
      const q=seats(site).find(q=>!occupied[q.i]&&!m.blocked[q.i]);
      if(q){addProp(m,site.marker,q.x,q.y,{blocks:false,dressingSite:site.id,propId:m.id+':dressing:'+site.id});markDisc(m,occupied,q.x,q.y,1.75);}
    }
    if(collisionChanged){denEdges.delete(m);bakeMinimap(m);}
  }

  function arrangeGround(m,composition,mask,seed){
    // Place the smaller working lamps once the supplies and the approach to
    // each marsh building have their final positions. Gate lamps are authored.
    if(m.act2&&m.act2Visual)for(const n of m.act2.landmarks){
      if(!n.artPosition||!['stilt_hut','boat_wreck','cloister','ossuary','bell_tower','submerged_shrine'].includes(n.art))continue;
      const color=m.outdoor?'#f3bc78':m.id==='spawn_pools'?'#a3c985':'#e3b57b';
      const mirrored=m.props.find(p=>p.building&&p.landmarkId===n.id)?.flipX;
      for(const side of [-1,1]){
        const x=n.artPosition.x+(mirrored?2.5:side*3),y=n.artPosition.y+(mirrored?side*3:2.5);
        if(!walkable(m,x,y)||mask[(x|0)+(y|0)*m.w]||m.props.some(p=>Math.hypot(p.x-x,p.y-y)<1.75))continue;
        m.act2Visual.dressing.push({type:'lantern',x,y,scale:.8,flip:false});
        m.act2Visual.lamps.push({x,y,color});
        addLight(m,x,y,5.2,color,true);
      }
      addLight(m,n.artPosition.x,n.artPosition.y,8,m.outdoor?'#9dc6b5':'#82bbca',false);
    }
    if(m.settlement){
      // The verge paintings are tall tufts. Leave service doors, the market
      // counter and the paved square open on the small authored town maps.
      m.props=m.props.filter(p=>p.type!=='verge'||!mask[(p.x|0)+(p.y|0)*m.w]&&
        !m.props.some(other=>other.interact&&Math.hypot(other.x-p.x,other.y-p.y)<3));
    }
    if(!composition?.decals)return;
    const replace=new Set(['frontier_rubble','cathedral_glass','cinders_chain_rubble']);
    const existing=composition.decals.filter(d=>replace.has(d.type));
    if(!existing.length)return;
    composition.decals=composition.decals.filter(d=>!replace.has(d.type));
    const random=U.rng(seed^U.hash(m.id+':wall-debris'));
    const owners=m.props.filter(p=>m.frontier?p.type==='rock'&&p.dressingSite:
      m.cathedral?p.type==='cathedral_rose_window':p.building&&['siege_engine','siege_tower','fallen_statue','furnace_forge'].includes(p.type));
    for(const p of owners){
      const type=m.id==='deepfreeze_cavern'?'a1env_ice_ground':m.frontier?'frontier_rubble':m.cathedral?'cathedral_glass':'cinders_chain_rubble';
      const distance=m.frontier?1:3.5;
      for(const [dx,dy] of [[1,.6],[-.6,1],[.4,-1],[-1,-.3]]){
        const x=p.x+dx*distance,y=p.y+dy*distance,i=(x|0)+(y|0)*m.w;
        if(!walkable(m,x,y)||mask[i]||m.hazard[i]||m.props.some(o=>o!==p&&(o.interact||o.lootable)&&Math.hypot(x-o.x,y-o.y)<2))continue;
        composition.decals.push({type,x,y,scale:.55+random()*.2,alpha:.46});break;
      }
    }
  }

  // Face the two visible rear walls of a burial chamber. Choose a continuous
  // wall behind the jambs and a straight, level walk back into the room. The
  // stair down is a floor opening, so it can also occupy a clear side aisle.
  function stairSeat(m,stair,down){
    const cx=Math.floor(stair.x)+.5,cy=Math.floor(stair.y+1.2)+.5;
    let best;
    for(const axis of [0,1])for(let depth=2;depth<=12;depth++)for(let offset=-5;offset<=5;offset++){
      const x=cx+(axis?-depth:offset),y=cy+(axis?offset:-depth);
      const at=(along,across=0)=>({x:x+(axis?along:across),y:y+(axis?across:along)});
      const rear=down?-2:-1;
      let score=Math.abs(depth-4)+Math.abs(offset)*1.25+axis*.25;
      if(best&&score>=best.score)continue;
      let valid=true;
      for(let t=-1;t<=1&&valid;t++){
        const back=at(rear,t);
        if(!m.walls[idx(m,back.x|0,back.y|0)])score+=down?1:8;
        for(let d=down?-1:0;d<=4;d++){
          const p=at(d,t),k=idx(m,p.x|0,p.y|0);
          if(!walkable(m,p.x,p.y)||m.elev[k]||m.hazard[k]){valid=false;break;}
        }
      }
      if(!valid||best&&score>=best.score)continue;
      const arrival=at(3.5),approach=at(1.5);
      if(!TerrainNavigation.segment(m,arrival.x,arrival.y,cx,cy,.36))continue;
      for(const p of m.monsterSpawns)if(Math.hypot(p.x-arrival.x,p.y-arrival.y)<4.6)score+=p.boss?40:2;
      if(m.props.some(p=>p!==stair&&(p.interact||p.lootable)&&Math.hypot(p.x-x,p.y-y)<3))score+=12;
      if(!best||score<best.score)best={x,y,axis,arrival,approach,score};
    }
    if(!best)throw Error('No clear stair landing in '+m.id);
    return best;
  }

  function dressMarchesPassage(m,ex){
    const cx=(ex.x0+ex.x1)/2,cy=(ex.y0+ex.y1)/2;
    const id='marches_'+m.id+'_'+ex.target;
    const door=m.props.find(p=>['stairs','cryptdoor','chapelruin','monasterygate'].includes(p.type)&&Math.hypot(p.x-cx,p.y-cy)<2.3);
    const key=ex.target==='monastery1'&&m.id==='forest'?'from_monastery':'from_'+ex.target;
    const arrival=m.spawns[key];
    let x=cx,y=cy,axis=Number(ex.y1-ex.y0>ex.x1-ex.x0),approach,art,scale=1,height=115;
    if(door?.type==='stairs'){
      const down=ex.target==='crypt2'||ex.target==='monastery2';
      const seat=stairSeat(m,door,down);
      ({x,y,axis,approach}=seat);
      Object.assign(arrival,seat.arrival);
      Object.assign(ex,{x0:x-1,y0:y-1,x1:x+1,y1:y+1});
      art=down?'passage_descent':ex.target==='forest'||m.id==='chapel'?'passage_cloister':'passage_ascent';
      scale=down?.68:.72;
      height=down?76:112;
    }else if(door){
      // Only the old solid marker occupied the mouth. Keep the burial plots
      // and the reciprocal spawn, and seat the new sill on open ground.
      if(door.blocks)m.blocked[idx(m,door.x|0,door.y|0)]=0;
      x=door.x;y=door.y+.6;axis=0;
      approach={x,y:y+1.25};
      art=door.type==='cryptdoor'?'passage_crypt':door.type==='chapelruin'?'passage_chapel':'a2threshold_monastery_in';
      scale=door.type==='monasterygate'?1:door.type==='chapelruin'?.85:.95;
    }else{
      const sign=axis?Math.sign(arrival.x-x):Math.sign(arrival.y-y);
      approach={x:x+(axis?sign*1.55:0),y:y+(axis?0:sign*1.55)};
      if(m.id==='town'){art='passage_gatehouse';scale=.85;}
      else if(ex.target==='town'){art='passage_watch';scale=.84;}
      else if(ex.target==='forest'){art='passage_oaks';scale=.98;}
      else{art='passage_causeway';scale=.94;height=65;}
    }
    if(art){
      const p=door||addProp(m,art,x,y,{blocks:false});
      Object.assign(p,{x,y,visual:art,blocks:false,building:true,thresholdId:id,displayScale:scale,flipX:!!axis});
    }
    const opening={x,y,axis,halfWidth:art==='passage_descent'?1:1.4,height};
    const th={id,act:0,opening,approach,arrival:{...arrival},footprints:[],parts:[]};
    if(art==='passage_causeway')th.bridge=true;
    (m.thresholds??=[]).push(th);ex.thresholdId=id;
    addLight(m,approach.x,approach.y,6,art==='passage_ascent'||art==='passage_cloister'?'#add9ff':'#f8b667',false);
    return th;
  }

  function finishPassages(m){
    m.landings=[];
    for(const ex of m.exits){
      const bossDoor=ex.doorId&&m.props.find(p=>p.doorId===ex.doorId);
      if(bossDoor)bossDoor.passageTarget=ex.target;
      const th=bossDoor?null:m.thresholds?.find(t=>t.id===ex.thresholdId);
      const o=th?.opening||bossDoor;
      const a=th?.approach||m.arenaEntrance?.approach||{x:o.x+1.8,y:o.y};
      const axis=th?(o.axis??th.axis??0):m.arenaEntrance?.wall.axis??1;
      if(th){
        o.axis=axis;
        // Lift the nameplate above the art, keeping its walking/hit volume
        // tied to the opening rather than the top of a tall roof or tower.
        for(const p of m.props)if(p.thresholdId===th.id&&!p.hidden&&Math.hypot(p.x-o.x,p.y-o.y)<.6){
          p.passageTarget=ex.target;
          const defs=DATA.SPRITE_MANIFEST;
          const type=p.visual||p.type,key=defs?.maps.props[(p.artZone||m.id)+'_'+type]||defs?.maps.props[type];
          if(key)th.labelHeight=defs.entries[key].anchor[1]*(p.displayScale||1);
        }
        if(th.environmentDoor)th.labelHeight=300;
        if(th.act===0||th.act===2)th.labelHeight=Math.min(th.labelHeight||o.height,286);
        if(th.act===3&&!m.settlement){
          const asset='a3passage_'+th.family+'_'+(th.interior?'in':'out')+'_'+(axis?'south':'east');
          const defs=DATA.SPRITE_MANIFEST;
          th.labelHeight=defs?.entries[defs.maps.props[asset]]?.anchor[1]||225;
        }
      }
      if(th&&(th.type?.includes('reeds')||ex.target==='forest'&&m.id==='fields')){
        const sign=addProp(m,'passage_guidepost',o.x-1.85,o.y+.1,{blocks:false,building:true,displayScale:.59,thresholdId:th.id});
        th.parts.push({asset:sign.type,x:sign.x,y:sign.y});
        addLight(m,sign.x,sign.y,4,'#eeaa5a',true);
      }
      if(m.id==='mines'&&th?.kit==='mine'){
        // The painted rails end 125px right and 105px below the anchor.
        // Mirroring the mouth exchanges these two world axes.
        const along=5.23,across=1.32;
        const start={x:o.x+(axis?along:across),y:o.y+(axis?across:along)};
        m.frontier.decals=m.frontier.decals.filter(d=>d.type!=='frontier_tracks'||Math.hypot(d.x-start.x,d.y-start.y)>4.6);
        // Keep both rails and the sleeper ends on the apron. A curved
        // corridor can turn away before even one full length of track.
        const point=(d,t)=>[start.x+(axis?d:t),start.y+(axis?t:d)];
        let run=0;
        for(let d=.15;d<=3.8;d+=.15){
          if(![-.78,0,.78].every(t=>walkable(m,...point(d,t))))break;
          run=d;
        }
        if(run>1.3){
          const [x,y]=point(run/2,0);
          m.frontier.decals.push({type:'frontier_tracks',x,y,turn:!axis,runLength:run,alpha:.9});
        }else run=0;
        th.railEnd=point(run,0);
      }
      // Timber decks already have a continuous plank approach.
      if(th?.act===2&&/reeds|causeway/.test(th.type))continue;
      const middle=th?.act===2||th?.act===3||['mire_mother','azram'].includes(m.zone.arena||m.zone.arenaEntrance);
      if(middle){
        const light=th?.act===2||m.id.includes('mire_mother')||m.id==='ritual_site'?'#78ddc6':'#ffce80';
        for(const s of [-1,1]){
          const d=(o.halfWidth||1.4)+.8;
          addLight(m,o.x+(axis?0:s*d),o.y+(axis?s*d:0),5,light,true);
        }
      }
      const sign=Math.sign(axis?a.x-o.x:a.y-o.y)||1;
      const edge=!bossDoor&&Math.min(o.x,o.y,m.w-o.x,m.h-o.y)<=3;
      m.landings.push({x:o.x,y:o.y,dx:axis?sign:0,dy:axis?0:sign,
        width:Math.min(middle?2.8:2.45,(o.halfWidth||1.45)+(middle?.85:.45)),length:middle?10:th?.act===0&&m._arch?3.5:5.5,
        tail:th?.kit==='town'?14:edge&&(m.settlement||th?.act===0||th?.act===3)?(m.settlement?16:8):0});
    }
  }

  // A horizontal sprite mirror exchanges the two ground axes. Upright
  // paintings keep their verticals and their registered point of contact.
  function orientSiteProps(m){
    const area=m.frontier||m.act2||m.act3||m.cathedral||m.composition;
    let routes=m.settlement?.routes.slice(0,SETTLEMENTS[m.id].roads.length)||area?.routes||area?.connections||[];
    if(m.opening)routes=[{points:m.opening.road.map(([x,y])=>({x,y}))}];
    if(m.trail)routes=[{points:m.trail}];
    function street(p){
      let nearest,dist=Infinity;
      for(const route of routes){
        const points=route.points||[];
        for(let i=1;i<points.length;i++){
          const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy;
          if(!len)continue;
          const t=U.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/len,0,1);
          const x=a.x+t*dx,y=a.y+t*dy,d=(p.x-x)**2+(p.y-y)**2;
          if(d<dist){dist=d;nearest={x,y,dx,dy};}
        }
      }
      return nearest;
    }
    const fronts={supports:-1,tollhouse:-1,shelter:-1,minehead:-1,windbreak:-1,temple:-1,
      stilt_hut:1,cloister:-1,ossuary:1,stall:-1,awning:-1,gatehouse:-1,
      hall:-1,dwelling:-1,workshop:1,market:-1,furnace_forge:-1};
    const longAxisX={cart:false,woodpile:false,boat_wreck:true,siege_engine:false,
      cathedral_pews:false,cathedral_rose_window:false,cathedral_parapet:true,cathedral_buttress:true};
    const plots=new Map();
    for(const p of m.props)if(p.type==='grave'&&(p.dressingSite||p.arenaRemains)){
      const id=p.dressingSite||'vestibule',plot=plots.get(id)||{x:0,y:0,count:0};
      plot.x+=p.x;plot.y+=p.y;plot.count++;plots.set(id,plot);
    }
    for(const plot of plots.values()){
      plot.x/=plot.count;plot.y/=plot.count;
      const path=street(plot)||m.spawns.default;
      plot.flip=(path.x-plot.x)>(path.y-plot.y);
    }
    for(const p of m.props){
      if(p.flipX!=null||p.thresholdId||p.doorId)continue;
      if(p.type==='grave'&&(p.dressingSite||p.arenaRemains)&&!p.propFamily?.startsWith('frozen_')){
        p.flipX=plots.get(p.dressingSite||'vestibule').flip;
        continue;
      }
      if(p.type==='chest'||p.type==='strongbox'){
        const openX=walkable(m,p.x+1.5,p.y),openY=walkable(m,p.x,p.y+1.5);
        const path=street(p)||m.spawns.default;
        const faceX=openX!==openY?openX:path.x-p.x>path.y-p.y;
        const act=typeof PropInteractions==='undefined'?0:PropInteractions.act(m);
        p.flipX=faceX!==(act===2||act===3);
        continue;
      }
      const lengthwise=Object.hasOwn(longAxisX,p.type);
      if(!lengthwise&&!Object.hasOwn(fronts,p.type))continue;
      const road=street(p);
      const room=(area?.landmarks||area?.rooms||[]).find(n=>n.id===p.landmarkId||n.id===p.roomId);
      if(lengthwise){
        let alongX=road&&Math.abs(road.dx)>Math.abs(road.dy);
        const f=p.footprint;
        if(p.type.startsWith('cathedral_')&&f&&f.x1-f.x0!==f.y1-f.y0)alongX=f.x1-f.x0>f.y1-f.y0;
        if(p.type==='boat_wreck'&&m.act2?.water){
          // The hull lies along the bank. Nearby water samples give its
          // normal even on a curved shore or where there is no boardwalk.
          let nx=0,ny=0;
          for(let dy=-8;dy<=8;dy++)for(let dx=-8;dx<=8;dx++){
            const x=(p.x|0)+dx,y=(p.y|0)+dy,d=dx*dx+dy*dy;
            if(!d||d>64||x<0||x>=m.w||y<0||y>=m.h||!m.act2.water[x+y*m.w])continue;
            nx+=dx/d;ny+=dy/d;
          }
          if(Math.hypot(nx,ny)>.5)alongX=Math.abs(ny)>Math.abs(nx);
        }
        if(alongX!=null)p.flipX=longAxisX[p.type]!==alongX;
      }else{
        const service=m.settlement&&(p.type==='workshop'?m.props.find(o=>o.interact==='forge'):
          p.type==='market'?m.props.find(o=>o.type==='marketgoods'&&Math.hypot(o.x-p.x,o.y-p.y)<6):null);
        const front=service||room||road;if(!front)continue;
        const side=(front.x-p.x)-(front.y-p.y);
        const native=p.type==='market'&&['marshcamp','hellgate'].includes(m.id)?1:fronts[p.type];
        if(Math.abs(side)>.3)p.flipX=Math.sign(side)!==native;
      }
      if(p.flipX&&p.building&&(m.settlement||p.artZone==='frontier'||p.artZone==='cinders')){
        const dx=m.settlement?-.4:1,dy=m.settlement?1.1:2;
        const light=m.lights.find(l=>l.x===p.x+dx&&l.y===p.y+dy);
        if(light){light.x=p.x+dy;light.y=p.y+dx;}
      }
    }
  }

  function placeRegion(m,seen){
    const act=m.act2?2:m.act3?3:m.cathedral?4:0;
    const region=DATA.REGIONS?.[act],site=region?.sites[m.id];
    if(!site)return;
    const rooms=m.act2?.landmarks||m.act3?.landmarks||m.cathedral.rooms;
    const keep=[...m.props.filter(p=>p.interact||p.building||p.lootable||p.storyId),
      ...m.npcs,...Object.values(m.spawns),...m.exits.map(e=>({x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2}))];
    m.region={act,posts:[]};
    for(const [index,id] of site.rooms.entries()){
      const n=rooms.find(room=>room.id===id);
      const radius=act===2?1.1:.8;
      let best=null,value=Infinity;
      for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
        const x=n.x+dx,y=n.y+dy,k=idx(m,x|0,y|0);
        if(!seen[k]||m.hazard[k]||!TerrainNavigation.clear(m,x,y,radius)||
           m.surfaceVersion&&!TerrainSurface.supported(m,x,y,radius)||m.layers?.some?.(l=>l.id&&l.mask?.[k]))continue;
        if(keep.some(p=>Math.hypot(p.x-x,p.y-y)<2.35))continue;
        const score=Math.hypot(dx+3,dy+1)+m.monsterSpawns.filter(p=>Math.hypot(p.x-x,p.y-y)<2).length*3;
        if(score<value){value=score;best={x,y};}
      }
      if(!best)throw Error('No safe regional landmark in '+m.id+'/'+id);
      const {x,y}=best;
      const label=act===2?'Call the ferry':act===3?'Align the sun road':'Listen at the glass';
      const post=addProp(m,'saga_'+region.art,x,y,{blocks:false,building:true,displayScale:act===2?.121:act===3?.102:.092,
        surfaceId:0,propId:m.id+':region:'+index,interact:'region',room:id,roomName:n.label,index,label,interactionRange:2.6});
      addLight(m,x,y,6,region.tint,false);
      m.region.posts.push(post);
      if(id==='landing'){
        // Moor beside the nearest clear bank, never across the walkable deck.
        let berth=null,score=Infinity;
        for(let dy=-17;dy<=17;dy++)for(let dx=-17;dx<=17;dx++){
          const bx=(n.x|0)+dx,by=(n.y|0)+dy;
          if(bx<2||by<2||bx>m.w-3||by>m.h-3)continue;
          const d=Math.hypot(dx,dy)+Math.abs(dx+dy)*.13;
          if(d>=score||![[0,0],[1,0],[-1,0],[0,1],[0,-1]].every(([ox,oy])=>m.act2.water[idx(m,bx+ox,by+oy)]))continue;
          if(m.props.some(p=>p.building&&Math.hypot(p.x-bx,p.y-by)<4))continue;
          berth={x:bx+.5,y:by+.5};score=d;
        }
        if(berth){
          addProp(m,'saga_ferry',berth.x,berth.y,{blocks:false,building:true,displayScale:.42,flipX:berth.x<x});
          addLight(m,berth.x,berth.y,4,'#ffb157');
        }
      }else if(id==='caravan'||id==='bazaar'||id==='witness'){
        const [type,scale]=id!=='witness'?['saga_wagon',.415]:
          m.id==='cathedral1'?['saga_organ',.44]:m.id==='cathedral2'?['saga_chart',.31]:
          m.id==='cathedral_cinderwatch'?['saga_wagon',.35]:['saga_chart',.29];
        const chairs=[[-1,-6],[-5,-5],[-6,0],[5,-4],[4,1],[-4,3],[0,5]];
        const where=chairs.map(([dx,dy])=>({x:n.x+dx,y:n.y+dy})).find(pt=>{
          const k=idx(m,pt.x|0,pt.y|0);
          return seen[k]&&!m.hazard[k]&&TerrainNavigation.clear(m,pt.x,pt.y,.75)&&
            Math.abs((pt.x-pt.y)-(x-y))>3&&keep.every(p=>Math.hypot(p.x-pt.x,p.y-pt.y)>3.5);
        });
        if(where){
          addProp(m,type,where.x,where.y,{blocks:false,building:true,displayScale:scale});
          addLight(m,where.x,where.y,5,act===4?'#ffb56a':'#ffd994',false);
        }
      }
    }
  }
  function generateWorld(zoneId,seed=0){
    seed=seed>>>0;
    const zone=DATA.ZONES[zoneId],adventure=zone&&!zone.arena&&!zone.opening&&!['town','camp'].includes(zone.kind);
    const failures=[];
    try{
      for(let attempt=0;attempt<(adventure?9:1);attempt++){
        planningLayout=attempt<8;
        // Known-good layouts still go through the full terrain validation.
        const attemptSeed=attempt===8&&expeditions[zoneId]?({ritual_site:0,underground_market:3800761649,khal_palace:0}[zoneId]??1):
          attempt===0||attempt===8?seed:(seed^U.hash(zoneId+':layout-attempt:'+attempt))>>>0;
        try{
          const m=construct(zoneId,attemptSeed);
          let reachable;
          if(adventure){
            reachable=repairEncounterFooting(m);
            validateLayout(m,reachable);
            placeQuestLandmarks(m,reachable);
            placeRegion(m,reachable);
          }
          const composition=m.frontier||m.act2||m.act3||m.cathedral||m.composition;
          const mask=!m.zone.arena&&propClearances(m,composition);
          if(mask)arrangeMapProps(m,attemptSeed,composition,mask,reachable);
          finishPassages(m);
          orientSiteProps(m);
          if(mask){
            arrangeGround(m,composition,mask,attemptSeed);
            campaignVisuals(m,attemptSeed,mask);
          }
          checkExpedition(m);
          identifyProps(m);
          Object.assign(m,{layoutSeed:seed,layoutVersion:LAYOUT_VERSION,layoutAttemptSeed:attemptSeed,layoutAttempts:attempt+1,layoutFallback:attempt===8});
          if(failures.length)m.layoutDiagnostics={failures};
          return m;
        }catch(error){if(!adventure||attempt===8)throw error;failures.push(error.message);}
      }
    }finally{planningLayout=true;}
  }
  return { generate:generateWorld, layoutVersion:LAYOUT_VERSION, recoveryPoint, placeEvents, eventProp, propIdentity, denBoundary, denPosition, walkable, canStep, elevAt };
})();
