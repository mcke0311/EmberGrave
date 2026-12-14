'use strict';
/* Unwritten roads use the campaign terrain builder and the same enemy art.
   An expedition owns its map, fog, encounter ledger and drops. Nothing is
   inserted into a campaign map cache or the player's quest ledger. */
const Atlas=(()=>{
  const limit=5,charts=Object.keys(DATA.ATLAS_ENTRIES);
  const conditions=[
    {id:'mist',name:'Heavy mist',rule:'Your sight on the map narrows to five paces.',radius:5,marks:2},
    {id:'wind',name:'Tailwind',rule:'Enemies move 25% faster.',speed:1.25,marks:1},
    {id:'stone',name:'Stone skin',rule:'Enemies have 35% more life.',life:1.35,marks:2},
    {id:'dusk',name:'Last light',rule:'Enemies hit 18% harder.',damage:1.18,marks:2},
    {id:'stars',name:'Clear skies',rule:'Starlight reveals a wider stretch of ground.',radius:12,marks:0}
  ];
  const mod=leg=>conditions.find(c=>c.id===leg.weather)||conditions[4];
  const solo=()=>typeof Coop==='undefined'||!Coop.active;
  const unlocked=s=>solo()&&Echoes.unlocked(s);
  const home=s=>s.map?.zone.kind==='camp'||s.map?.id==='town';
  const run=s=>s.flags.atlasRun;
  const log=s=>s.characterFlags.atlas||{attempts:0,journeys:0,best:0,marks:0,places:{}};
  const rank=s=>Object.keys(log(s).places).length;
  const notes=s=>Object.values(log(s).places).filter(p=>p.full).length;
  function letter(s){
    if(notes(s)!==charts.length)return null;
    const ending=log(s).ending||s.flags.ending||Object.values(s.campaignsByDifficulty||{}).find(t=>t?.flags?.ending)?.flags.ending;
    return ['seal','give','destroy'].includes(ending)?ending:'legacy';
  }
  function choices(s,withDriver=false){
    const r=run(s),depth=r?.path.length||0;
    if(!unlocked(s)||!home(s)||depth>=limit||r?.current)return [];
    const id=r?.id||log(s).attempts+1;
    const root=U.hash([s.seed,s.difficulty,id,depth,'cartography'].join('/'));
    const random=U.rng(root),visited=r?.path.map(p=>p.zone)||[];
    // Always offer a new region when one is available. Different weather and
    // terrain on each card make the three routes actual choices.
    const places=log(s).places;
    const pool=charts.filter(id=>!visited.includes(id)).map(zone=>({
      zone,group:Math.floor(charts.indexOf(zone)/3),
      // A missing chart takes precedence, then a missing fourth note.
      // Previously visited districts still rotate within each group.
      tier:!places[zone]?0:places[zone].full?2:1,
      priority:random()+(places[zone]?.visits||0)*.55+(visited.at(-1)&&Math.floor(charts.indexOf(visited.at(-1))/3)===Math.floor(charts.indexOf(zone)/3)?.25:0)
    })).sort((a,b)=>a.tier-b.tier||a.priority-b.priority);
    const options=[],weather=conditions.slice();
    for(const {zone,group} of pool){
      if(options.some(o=>o.group===group))continue;
      const condition=weather.splice(Math.floor(random()*weather.length),1)[0];
      options.push({zone,group,weather:condition.id,seed:U.hash(root+'_'+zone),depth:depth+1});
      if(options.length===3)break;
    }
    // Halla knows all fifteen starting points. Keep the offers on the
    // three cards identical when opening her full list, including weather.
    if(withDriver&&!r&&letter(s)){
      for(const {zone,group} of pool)if(!options.some(o=>o.zone===zone)){
        const weather=conditions[Math.floor(random()*conditions.length)].id;
        options.push({zone,group,weather,seed:U.hash(root+'_'+zone),depth:1});
      }
      options.sort((a,b)=>charts.indexOf(a.zone)-charts.indexOf(b.zone));
    }
    return options;
  }
  function canTravel(s,zone,leg){
    return !!(leg&&leg===run(s)?.current&&zone===leg.zone&&charts.includes(zone)&&home(s)&&!s.player.dead&&unlocked(s));
  }
  // A tier sets the minimum encounter and payout level. The hero level
  // already includes that tier, so never add the difficulty bonus twice.
  const roadLevel=s=>Math.max(DATA.effectiveLevel(23,s.difficulty),s.player.lvl);
  async function depart(s,zone){
    if(!unlocked(s)||!home(s)||s.player.dead||s.difficultyTransition)return false;
    const last=run(s),saved=log(s),choice=choices(s,true).find(o=>o.zone===zone);
    if(!last?.current&&!choice)return false;
    const r=last||{id:saved.attempts+1,path:[],marks:0};
    const leg=r.current||{...choice,level:roadLevel(s)+2*(choice.depth-1),
      found:[],slain:[],home:s.map.id};
    if(leg.zone!==zone)return false;
    const start=!!r.current;
    s.flags.atlasRun=r;r.current=leg;
    const ok=await Game.enterMap(zone,'default',{recoverable:true,atlas:leg});
    if(!ok){
      if(!start)delete r.current;
      if(!last)delete s.flags.atlasRun;
      return false;
    }
    if(!last)s.characterFlags.atlas={...saved,attempts:r.id};
    Game.saveGame();return true;
  }
  function encodeFog(arr){
    let bytes='';
    for(let i=0;i<arr.length;i+=8){
      let b=0;for(let j=0;j<8;j++)if(arr[i+j])b|=1<<j;
      bytes+=String.fromCharCode(b);
    }
    return btoa(bytes);
  }
  function capture(s){
    const leg=run(s)?.current;
    if(!leg||!s.map?.zone.atlas||leg.zone!==s.map.id)return;
    leg.fog=encodeFog(s.map.explored);
    // Preserve drops for the same expedition only. Do not persist presentation
    // data or share ground with the campaign instance of this district.
    leg.ground=s.ground.map(g=>({x:g.x,y:g.y,surfaceId:g.surfaceId??0,
      ...(g.gold?{gold:g.gold}:{item:Game.serializeItem(g.item)})}));
    const p=s.player;
    if(!p.dead)leg.point={x:p.x,y:p.y,surfaceId:p.surfaceId||0};
  }
  function restoreGround(leg){
    return (leg.ground||[]).map(g=>({...g,item:g.item?Game.reviveItem(g.item):undefined,toss:0}));
  }
  // The survey uses the hero's walking connections, including the actual
  // ramps. Decorative islands and inaccessible ledges never count against 100%.
  function walkingGrid(m){
    const size=m.w*m.h,edges=new Uint8Array(size),seen=new Uint8Array(size);
    const steps=[1,m.w,-1,-m.w],start=m.spawns.default,tiles=[(start.x|0)+(start.y|0)*m.w];
    seen[tiles[0]]=1;
    for(let k=0;k<tiles.length;k++){
      const i=tiles[k],x=i%m.w,y=Math.floor(i/m.w);
      for(let d=0;d<4;d++){
        const j=i+steps[d],nx=j%m.w,ny=Math.floor(j/m.w);
        if(Math.abs(nx-x)+Math.abs(ny-y)!==1||!MapGen.canStep(m,x,y,nx,ny))continue;
        edges[i]|=1<<d;
        if(!seen[j]){seen[j]=1;tiles.push(j);}
      }
    }
    return {tiles,edges,steps,parents:new Int32Array(size),queue:new Int32Array(size)};
  }
  function construct(s,leg){
    const map=MapGen.generate(leg.zone,leg.seed);
    map.zone={...map.zone,name:DATA.ATLAS_ENTRIES[leg.zone][0],atlas:true,boss:null,arena:null,arenaEntrance:null};
    map.exits=[];map.npcs=[];map.shrine=null;map.region=null;
    map.arenaEntrance=map.bossArena=null;
    map.props=map.props.filter(p=>!p.interact&&!p.lootable&&!p.ev&&!p.storyId&&!p.doorId&&!p.journeySite&&!p.journeyClue);
    for(const p of map.props){p.breakable=false;delete p.behavior;}
    // Keep the specialist rosters, remove quest ownership and previously
    // defeated groups. Index before filtering to survive arbitrary kill order.
    const killed=new Set(leg.slain);
    map.monsterSpawns=map.monsterSpawns.map((sp,i)=>({
      id:sp.id,x:sp.x,y:sp.y,elite:sp.elite,minion:sp.minion,atlasIndex:i,skillProfile:sp.skillProfile,
      packId:sp.packId,monsterFamily:sp.monsterFamily,familyHome:sp.familyHome
    })).filter(sp=>!DATA.ENEMIES[sp.id].boss&&!killed.has(sp.atlasIndex));
    const field=map.frontier||map.act2||map.act3||map.cathedral||map.composition;
    const random=U.rng(leg.seed^0x752451);
    const pool=(field.rooms||field.landmarks).filter(n=>!['entry','sanctuary'].includes(n.id))
      .map(n=>({...n,order:random()})).sort((a,b)=>a.order-b.order);
    if(pool.length<4)throw Error('Not enough survey districts in '+map.id);
    const sites=[];
    // Spread flags around the available routes. No survey marker can land in
    // a sealed gate, on damaging ground or on an inaccessible ledge.
    for(const n of pool.slice(0,4)){
      const pt=MapGen.recoveryPoint(map,{x:n.x-2,y:n.y+1},.65,sites);
      const post={...pt,room:n.id,title:n.label||n.id,seed:Math.floor(n.x*31+n.y*7),type:'saga_chart',building:true,
        displayScale:.24,blocks:false,interact:'atlas',interactionRange:2.65,propId:'survey:'+leg.zone+':'+n.id,
        completed:leg.found.includes(n.id)};
      post.label=post.completed?'Charted · '+post.title:'Survey · '+post.title;
      sites.push(post);map.props.push(post);
      map.lights.push({x:pt.x,y:pt.y,r:5,color:'#8edae8',flicker:false});
    }
    map.atlas={sites,...walkingGrid(map),weather:mod(leg),radius:(mod(leg).radius||9)+(rank(s)>=6?2:0)};
    if(leg.fog){
      const bytes=atob(leg.fog);
      for(let i=0;i<map.explored.length;i++)map.explored[i]=(bytes.charCodeAt(i>>3)>>(i&7))&1;
    }
    if(leg.point)map.spawns.resume=leg.point;
    return map;
  }
  function scale(s,m,index){
    const leg=run(s).current,w=mod(leg);
    const level=Math.max(m.lvl,leg.level);
    const factor=(level+8)/(m.lvl+8);
    m.atlasIndex=index;
    m.lvl=m.def.lvl=level;
    m.maxHp=m.hp=Math.round(m.maxHp*factor*factor*(w.life||1)*(1+.11*(leg.depth-1)));
    m.def.dmgMult=(m.def.dmgMult||1)*factor*(w.damage||1)*(1+.06*(leg.depth-1));
    m.def.xp=Math.round(m.def.xp*factor);
    m.def.speed*=w.speed||1;
  }
  function killed(s,m){
    const leg=run(s)?.current;
    if(leg&&Number.isInteger(m.atlasIndex)&&!leg.slain.includes(m.atlasIndex))leg.slain.push(m.atlasIndex);
  }
  function status(s){
    const {tiles,sites,weather}=s.map.atlas;
    let seen=0;
    for(const i of tiles)if(s.map.explored[i])seen++;
    const coverage=Math.floor(100*seen/Math.max(1,tiles.length));
    const count=sites.filter(p=>p.completed).length,full=count===4;
    const ready=count>=3&&coverage>=35;
    const marks=ready?2+weather.marks+(full?2:0)+(coverage>=65?2:0):0;
    return {coverage,count,full,ready,marks};
  }
  // Search once when the player enters a different cell. Prefer safe routes
  // and draw only the part the player has explored, never the undiscovered map.
  function guide(s){
    const m=s.map,a=m.atlas,p=s.player,mode=run(s)?.current?.guide||'auto';
    const idx=o=>(o.x|0)+(o.y|0)*m.w,point=i=>({x:i%m.w+.5,y:Math.floor(i/m.w)+.5});
    const origin=idx(p),pending=a.sites.filter(o=>!o.completed);
    const key=origin+'/'+pending.length+'/'+mode;
    if(a.guideKey===key&&(!a.route?.fog||!m.explored[idx(a.route.dest)]))return a.route;
    a.guideKey=key;a.route=null;
    if(mode==='off'||!a.edges[origin])return null;
    const targets=new Map(pending.map(o=>[idx(o),o]));
    const {edges,parents,queue,steps}=a;
    const search=(fog,safe)=>{
      parents.fill(-1);parents[origin]=origin;
      queue[0]=origin;let length=1;
      for(let k=0;k<length;k++){
        const i=queue[k];
        if(fog?!m.explored[i]&&i!==origin:targets.has(i))return i;
        for(let d=0;d<4;d++)if(edges[i]&(1<<d)){
          const j=i+steps[d];
          if(parents[j]>=0||safe&&m.hazard[j])continue;
          parents[j]=i;queue[length++]=j;
        }
      }
      return -1;
    };
    let fog=mode==='fog'||!pending.length;
    let end=search(fog,true);
    if(end<0)end=search(fog,false);
    if(end<0&&fog&&pending.length){fog=false;end=search(false,true);if(end<0)end=search(false,false);}
    if(end<0)return null;
    const trail=[];
    for(let i=end;i!==origin;i=parents[i])trail.push(point(i));
    trail.reverse();
    const dest=fog?point(end):targets.get(end);
    let ahead=dest;
    for(let i=0;i<Math.min(trail.length,8);i++){
      const q=trail[i];
      if(!TerrainNavigation.segment(m,p.x,p.y,q.x,q.y,.36))break;
      ahead=q;
    }
    const visible=[];
    for(const pt of trail){if(!m.explored[idx(pt)])break;visible.push(pt);}
    return a.route={fog,dest,ahead,visible,distance:trail.length};
  }
  function nearest(s){return guide(s)?.dest||null;}
  function survey(s,prop){
    const leg=run(s)?.current;
    if(!leg||s.player.dead||!s.map.atlas?.sites.includes(prop)||!TerrainLayers.same(s.player,prop)||
       U.dist2(s.player.x,s.player.y,prop.x,prop.y)>12)return false;
    if(prop.completed){AtlasUI.open();return true;}
    if(s.monsters.some(m=>!m.dead&&TerrainLayers.same(m,prop)&&U.dist2(m.x,m.y,prop.x,prop.y)<16)){
      Game.msg('Clear the ground around the survey table first.','#e8bd86');return false;
    }
    prop.completed=true;prop.label='Charted · '+prop.title;leg.found.push(prop.room);
    Game.addNova(prop.x,prop.y,3,'#98dced');Sfx.play('questProgress');
    const v=status(s);
    Game.centerMsg(prop.title,v.count+' of 4 sites  ·  '+v.coverage+'% mapped'+(v.ready?'  ·  Ready to return':''));
    Game.saveGame();
    if(v.full)AtlasUI.note(leg.zone);
    return true;
  }
  async function leave(s,forfeit=false){
    const r=run(s),leg=r?.current;
    if(!leg||!s.map.zone.atlas||s.player.dead)return false;
    const v=status(s);if(!forfeit&&!v.ready)return false;
    if(!await Game.enterMap(leg.home,'default',{atlasReturn:true,recoverable:true}))return false;
    if(forfeit)fail(s);
    else{
      const l=log(s),prev=l.places[leg.zone];
      l.places[leg.zone]={visits:(prev?.visits||0)+1,coverage:Math.max(prev?.coverage||0,v.coverage),full:!!prev?.full||v.full};
      l.marks+=v.marks;
      r.path.push({zone:leg.zone,coverage:v.coverage,marks:v.marks,full:v.full});
      r.marks+=v.marks;l.best=Math.max(l.best,r.path.length);
      delete r.current;
      s.characterFlags.atlas=l;
      if(!l.ending&&notes(s)===charts.length){
        l.ending=letter(s);
        Game.syncConditionalNpcs?.();
      }
    }
    Game.saveGame();return true;
  }
  function fail(s){
    if(!run(s))return;
    delete s.flags.atlasRun;
    Game.msg('Expedition lost. Your recorded charts remain in the Atlas.','#d8bb90');
    Game.saveGame();
  }
  function prize(s){
    const r=run(s),depth=r?.path.length||0,marks=r?.marks||0;
    return {gold:marks*95+150*depth*depth,level:roadLevel(s)+depth*2,
      rare:Math.min(3,1+Math.floor(marks/9)),unique:depth>=3||marks>=14,
      jewel:rank(s)>=10||marks>=7};
  }
  function bank(s,slot){
    const r=run(s);
    if(!unlocked(s)||s.player.dead||!home(s)||!r?.path.length||r.current)return false;
    if(slot&&(rank(s)<3||!Object.hasOwn(Echoes.slots,slot)))return false;
    const p=prize(s),drops=[{gold:p.gold}];
    for(let i=0;i<p.rare;i++)drops.push({item:Items.rollGear(p.level,'rare',{slot})});
    if(p.unique)drops.push({item:Items.rollGear(p.level+2,'unique',{slot})});
    if(p.jewel)drops.push({item:Items.makeJewel(p.level)});
    const l=log(s);l.journeys++;
    delete s.flags.atlasRun;
    Game.scatterDrops(drops,s.player.x,s.player.y,s.player.surfaceId,true);
    Game.centerMsg('Chart delivered',p.gold+' gold  ·  Your rewards are on the ground');
    Sfx.play('chest');Game.saveGame();return true;
  }
  return {limit,charts,mod,home,unlocked,log,rank,notes,letter,run,choices,canTravel,depart,construct,scale,capture,restoreGround,killed,guide,
    status,nearest,survey,leave,fail,prize,bank};
})();
