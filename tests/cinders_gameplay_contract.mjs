import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture} from './boss_fixture.mjs';
const f=fixture({gameExports:['placeEvents','safeArrival','usePortal','portalPositions','pinTargets','interactStory','PropInteractions','campaignSnapshot','restoreCampaign']}),{Game:G,DATA:D,MapGen:M,Player,TerrainNavigation:N}=f,T=G.__bossTest;
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m);};
function fresh(zone='hellgate',seed=12345){
 const p=new Player('Cinders campaign QA','vanguard'),s=T.freshState(p,seed);
 s.map=M.generate(zone,seed);s.flags.opening={v:2,stage:'done'};s.home='hellgate';s.quests={q17:{state:'done'},q18:{state:'offered'}};s.npcs=[];s.monsters=[];
 Object.assign(p,s.map.spawns.default);p.hp=p.stats.maxHp=1e6;T.setState(s);return s;
}
const route=['hellgate','ash_wastes','cinder_bastion','teeth_river','mask_court','throne','arena_vethriss'];
const zones=route.slice(1,-1),sides=['opt_cinders_1','opt_cinders_2','opt_cinders_3'];
assert.deepEqual([...D.CINDERS.route],route);
function reach(s,p){
 const h=s.player;
 Object.assign(h,{x:p.x,y:p.y+.85,action:null});
 ok(G.interact(p),'failed to reach '+p.type);
 s.time+=.23;T.PropInteractions.update(s);
 ok(h.action?.propInteraction?.done,'failed contact '+p.type);
 T.PropInteractions.cancel(s);
}
const quest=id=>D.QUESTS.find(q=>q.id===id);
// The previous turn-in offers Act V, including for heroes who travel by shrine.
{
 const s=fresh(),p=s.player;
 s.quests={q17:{state:'reward'}};
 G.completeQuest('q17');
 ok(s.quests.q18.state==='offered'&&s.shrines.includes('hellgate'),'missing caravan connection');
 G.acceptQuest('q18');
 ok(await G.enterMap('ash_wastes','default'),'no descent after Malthoron');
 const ram=s.monsters.find(m=>m.defId==='ironhorn'),c=ram.enemySkills;
 Object.assign(p,{x:ram.x,y:ram.y+1});
 c.begin(p,c.plan(p));
 ok(c.active?.id==='ram','no pre-travel charge');
 ok(await G.enterMap('hellgate','default')&&!c.active&&!ram.action,'off-map attack survived');
 ok(await G.enterMap('ash_wastes','default')&&s.monsters.includes(ram)&&!c.active,'replayed a stale attack');
 const crank=s.map.props.find(o=>o.storyId==='siege_crank');
 p.belt=[null,{id:'hp2',count:3},{id:'rejuv',count:5},{id:'hp1',count:2}];
 const before=JSON.stringify(p.belt);
 reach(s,crank);
 ok(JSON.stringify(p.belt)===before,'locked engine dispensed potions');
 for(const guard of s.monsters.filter(m=>m.guardGroup==='ram_guard'))guard.die(p);
 reach(s,crank);
 ok(p.belt[0].id==='mp2'&&p.belt[0].count===2&&p.belt[1].count===5&&p.belt[2].count===5&&p.belt[3].count===2,'supplies displaced a potion');
 p.quaff(0);p.quaff(1);
 ok(!T.interactStory(crank)&&p.belt[0].count===1&&p.belt[1].count===4,'repeated supplies');
 ok(await G.enterMap('cinder_bastion','default'),'no passage from siege');
 reach(s,s.map.props.find(o=>o.storyId==='forge_intake'));
 ok(p.belt[0].count===3&&p.belt[1].count===5,'overflowed the belt');
 const tyrant=s.monsters.find(o=>o.defId==='kiln_tyrant');
 p.belt=[null,null,null,null];
 tyrant.die(p);
 ok(p.belt[0]?.count===2&&p.belt[1]?.count===2,'ruler did not restock the belt');
 const packed=JSON.stringify(p.belt);
 G.onMonsterDeath(tyrant,p);
 ok(JSON.stringify(p.belt)===packed,'duplicate ruler payout');
}
for(const progress of ['active','reward','done']){
 const s=fresh();s.quests.q18={state:progress};
 s.shrines.push('throne');
 const unfinished=progress==='active';
 ok(!!D.ROADS.lock(s,'arena_vethriss')===unfinished,'legacy finale state '+progress);
 ok(!!await G.travelToShrine('throne')!==unfinished,'legacy shrine bypass '+progress);
}
for(const [seed,method] of [[1,'ledger'],[12345,'boss'],[8675309,'both']]){
 const s=fresh('hellgate',seed),guide=()=>D.questGuide(s,quest('q18'));
 G.acceptQuest('q18');G.pinQuest('q18');
 for(const id of sides){
  ok(s.quests[id].state==='offered','no side quest '+id);
  G.acceptQuest(id);
 }
 const travel=async to=>{
  const from=s.map.id,e=s.map.exits.find(e=>e.target===to);
  ok(e,'missing exit '+from+'→'+to);
  ok(N.findPath(s.map,s.player,{x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2},{radius:.36}),'unreachable exit '+from);
  ok(await G.enterMap(to,e.spawnKey),'travel failed '+from+'→'+to);
  ok(N.clear(s.map,s.player.x,s.player.y,.36),'arrival blocked');
  ok(!s.map.exits.some(e=>s.player.x>=e.x0&&s.player.x<=e.x1&&s.player.y>=e.y0&&s.player.y<=e.y1),'arrival retriggers exit');
 };
 const use=(id,locked=false)=>{
  const p=s.map.props.find(o=>o.storyId===id);
  ok(p&&p.interact==='story'&&N.findPath(s.map,s.player,p,{radius:.36}),'unreachable object '+id);
  reach(s,p);
  ok(!!p.completed!==locked&&D.CAMPAIGN.found(s,s.map.id,id)!==locked,'wrong state '+id);
  const art=T.PropInteractions.resolveVisual(p,s);
  ok(!p.hidden&&art.type===p.type+(locked?'':'_spent')&&D.SPRITE_MANIFEST.entries[art.id],id+' wrong art after interaction');
  ok(s.map.lights.find(l=>l.relic===id)?.r===(locked?4:1.25),id+' wrong relic light');
  if(!locked)ok(!p.interact&&T.interactStory(p)===false,'second use '+id);
 };
 const kill=id=>{
  const m=s.monsters.find(o=>o.defId===id);
  ok(m&&!m.dead&&m.isBoss,'missing boss '+id);
  m.die(s.player);ok(D.CAMPAIGN.bossDead(s,id),'uncredited boss '+id);
 };
 const clear=(id,object)=>{
  const group=s.monsters.filter(m=>m.guardGroup===id);
  ok(group.length===D.ROADS.groups[id][2],'missing guards '+id);
  for(const m of group){use(object,true);m.die(s.player);}
  ok(D.ROADS.cleared(s,id),'guard not cleared '+id);
  use(object);
 };
 for(const [i,zone] of zones.entries()){
  await travel(zone);
  const next=route[i+2];
  ok(!await G.enterMap(next,'default')&&s.map.id===zone,'gate skipped '+zone);
  ok(!await G.enterMap('arena_vethriss','default'),'arena shortcut '+zone);
  s.map.explored.fill(1);
  ok(guide().zone===zone&&T.pinTargets().length,'pin points past '+zone);
  if(zone==='ash_wastes'){
   ok(!s.map.exits.some(e=>e.target==='throne'),'old shortcut remains');
   clear('ram_guard','siege_crank');
  }else if(zone==='cinder_bastion'){
   if(method==='both'){use('forge_exhaust');use('forge_intake');}
   kill('kiln_tyrant');
  }else if(zone==='teeth_river'){
   use('ferry_chain',true);
   ok(T.pinTargets().length===4,'either route must show on explored map');
   if(method!=='boss')clear('book_guard','tithe_book');
   if(method!=='ledger')kill('tithe_keeper');
   ok(s.quests.opt_cinders_2.state===(method==='both'?'reward':'active'),'incorrect ferry reward');
   ok(!await G.enterMap(next,'default'),'chain still raised');
   use('ferry_chain');
  }else if(zone==='mask_court'){
   if(method==='both'){use('mercy_glass');use('fear_glass');}
   kill('mask_weaver');
  }else clear('veil_guard','last_veil');
  ok(guide().zone===next,'journal lost next step '+zone);
  ok(s.quests.q18.state==='active','final quest finished before Vethriss');
  ok(!D.ROADS.lock(s,next),'next gate still locked '+zone);
 }
 await travel('arena_vethriss');
 ok(s.monsters.some(m=>m.defId==='vethriss'),'empty arena');
 await travel('throne');
 for(const zone of route.slice(0,-2).reverse())await travel(zone);
 const vigils=state=>{
  const posts=state.map.props.filter(p=>p.vigil);
  ok(posts.length===3,'lost Breach vigils');
  for(const post of posts){
   const lit=method!=='ledger'||post.vigil!=='tithe_keeper';
   ok(post.completed===lit,'incorrect vigil '+post.vigil);
   ok(post.lore===D.CINDERS.vigils[post.vigil][lit?'fallen':'warning'],'wrong inscription');
   ok(T.PropInteractions.visualType(post)===(lit?post.visualDone:post.type),'incorrect vigil art');
   ok(state.map.lights.find(l=>l.vigil===post.vigil)?.color===(lit?'#ffb44b':D.CINDERS.vigils[post.vigil].color),'incorrect vigil light');
   ok(N.findPath(state.map,state.player,{x:post.x,y:post.y+1},{radius:.36}),'unreachable vigil');
  }
 };
 vigils(s);
 if(method==='both')for(const id of sides){
  ok(s.quests[id].state==='reward','missing reward '+id);
  const gold=s.player.gold;
  G.completeQuest(id);G.completeQuest(id);
  ok(s.quests[id].state==='done'&&s.player.gold===gold+quest(id).reward.gold,'incorrect payout '+id);
 }
 const saved=T.campaignSnapshot(s);
 const reload=fresh('hellgate',seed+17);
 T.restoreCampaign(reload,saved);
 ok(await G.enterMap('hellgate','default'),'saved Breach was lost');vigils(reload);
 // A new session rerolls the landmarks. Each relic keeps the correct state,
 // including a ledger or mirror that was deliberately left untouched.
 for(const zone of zones){
  ok(await G.enterMap(zone,'default'),'restored '+zone);
  for(const prop of reload.map.props.filter(o=>o.storyId)){
   const used=D.CAMPAIGN.found(s,zone,prop.storyId);
   ok(prop.completed===used&&!prop.hidden&&!!prop.interact!==used,'changed state after reload '+prop.storyId);
   ok(T.PropInteractions.visualType(prop)===prop.type+(used?'_spent':''),'lost relic art on reload');
   ok(reload.map.lights.find(l=>l.relic===prop.storyId)?.flicker===!used,'wrong light on reload');
  }
 }
 ok(await G.enterMap('arena_vethriss','default'),'saved road was lost');
 ok(!D.ROADS.lock(reload,'throne')&&D.ROADS.cleared(reload,'ram_guard'),'lost guards');
 const lord=reload.monsters.find(m=>m.defId==='vethriss');
 Object.assign(reload.player,{x:lord.x+2,y:lord.y});
 for(let phase=0;phase<3;phase++){
  ok(lord.encounter.phase===phase,'skipped form '+phase);
  lord.takeDamage(1e8,reload.player);
  f.tick(reload,.025);
  if(!phase){
   ok(lord.encounter.stage==='appeal','the disguise must survive the first burst');
   for(let i=0;i<320&&lord.encounter.phase===0;i++)f.tick(reload,.025);
   ok(reload.flags.serpentRevealed,'the blade must reveal the wounded impostor');
  }
  if(phase===1){
   ok(lord.encounter.phase===1,'the sword must remain visible after a second burst');
   for(let i=0;i<70&&lord.encounter.phase===1;i++)f.tick(reload,.025);
  }
  if(!lord.dead)lord.encounter.completeMechanic();
 }
 ok(lord.dead,'Vethriss survived the three forms');
 ok(reload.quests.q18.state==='reward','no ending earned');
 G.completeQuest('q18');ok(reload.quests.q18.state==='reward','completed before choosing');
 G.recordEnding(({ledger:'destroy',boss:'seal',both:'give'})[method]);
 ok(reload.flags.sagaComplete&&reload.quests.q18.state==='done'&&reload.unlockedDiff===1,'ending did not unlock next tier');
 T.setState(s);
 for(const zone of zones){
  await G.enterMap(zone,'default');const shrine=s.map.props.find(p=>p.interact==='shrine');reach(s,shrine);
  ok(s.shrines.includes(zone),'shrine attunement failed');await G.enterMap('hellgate','default');
  ok(await G.travelToShrine(zone),'shrine travel failed');ok(N.clear(s.map,s.player.x,s.player.y,.36),'unsafe shrine arrival');
  const position={x:s.player.x,y:s.player.y};G.castPortal();ok(s.portal?.mapId===zone,'portal not created');
  const portals=T.portalPositions();const outbound=portals.find(p=>p.target==='hellgate'||p.home||p.kind==='field')||portals[0];
  ok(outbound,'portal not visible');
  ok(await G.usePortal(),'outbound portal travel failed');ok(s.map.id==='hellgate','portal missed home');
  ok(await G.usePortal(),'return portal travel failed');ok(s.map.id===zone,'portal missed source map');
  ok(Math.hypot(s.player.x-position.x,s.player.y-position.y)<.01,'portal return moved the hero');
  G.onPlayerDeath();ok(s.player.dead,'death failed');ok(await G.returnToTown(),'revival failed');
  ok(s.map.id==='hellgate'&&!s.player.dead,'wrong revival hub');
 }
 s.flags['dead_vethriss@0']=true;s.monstersByMap.throne=null;
 await G.enterMap('throne','from_wild');ok(!s.monsters.some(m=>m.defId==='vethriss'),'completed boss respawned');
 const record=JSON.parse(JSON.stringify({quests:s.quests,flags:s.flags,shrines:s.shrines,seed:s.seed,difficulty:s.difficulty}));
 const restored=fresh('hellgate',seed);Object.assign(restored,record);await G.enterMap('throne','from_wild');
 ok(!restored.monsters.some(m=>m.defId==='vethriss')&&restored.shrines.includes('cinder_bastion'),'serialized progression lost');
}
for(const ending of ['destroy','seal','give']){
 const s=fresh('throne');s.quests.q18={state:'reward'};s.flags['dead_vethriss@0']=true;G.recordEnding(ending);
 ok(s.flags.ending===ending&&s.flags.sagaComplete&&s.unlockedDiff===1,'finale failed '+ending);
}
for(const zone of zones){
 const s=fresh(zone);T.placeEvents(s.map);const signature=JSON.stringify(s.map.props.filter(p=>p.event));T.placeEvents(s.map);
 ok(JSON.stringify(s.map.props.filter(p=>p.event))===signature,'event placement changed on revisit');
 for(const p of s.map.props.filter(p=>p.event))ok(s.map.composition.anchors.events.some(a=>a.x===p.x&&a.y===p.y)&&N.findPath(s.map,s.player,p,{radius:.36}),'event escaped safe anchors');
}
const report={status:'PASS',checks,seeds:3,scenarios:['Act IV turn-in','travel during a cast','first-time belt supplies','legacy saves','locked roads','ferry alternatives','three optional quests','pin targets','all bidirectional exits','safe arrivals outside triggers','shrine attunement and travel','town portal return coordinates','death and revival','serialized boss and shrine progress','three endings','seeded event anchors']};
if(process.argv.includes('--record')){fs.mkdirSync('tests/qa/cinders',{recursive:true});fs.writeFileSync('tests/qa/cinders/gameplay.json',JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
