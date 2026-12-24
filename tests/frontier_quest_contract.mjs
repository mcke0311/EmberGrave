import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fixture} from './boss_fixture.mjs';
const f=fixture({gameExports:['setupBeaconQuest','beaconQuestKill','pinTargets','placeEvents','rescuedSurvivors','spawnTrio','syncOptionalQuests','interactOnSurface']}),
 {Game:G,MapGen:M,Player,Monster,TerrainNavigation:N,DATA:D}=f,T=G.__bossTest,Npc=vm.runInContext('Npc',f.ctx);
let checks=0;const ok=(v,m)=>{checks++;assert.ok(v,m);};
function fresh(zone='north_wild',seed=12345){
 const p=new Player('Frontier quest QA','vanguard'),s=T.freshState(p,seed);s.map=M.generate(zone,seed);s.quests={};s.npcs=[];s.monsters=[];
 Object.assign(p,s.map.spawns.default);p.stats.maxHp=p.hp=1e6;T.setState(s);return s;
}
function returnTo(s,id){s.map=M.generate(id,s.seed);s.monsters=[];T.setState(s);Object.assign(s.player,s.map.spawns.default);T.setupBeaconQuest(s.map);}
const homes={barb_axe:'watch_beacon',barb_pole:'burial_beacon',barb_sword:'quarry_beacon'};
function verifyGuards(s){
 const alive=Object.keys(homes).filter(id=>!s.quests.q8b.trioKilled?.includes(id));
 const guards=s.monsters.filter(m=>m.defId in homes);
 const guide=D.questGuide(s,D.QUESTS.find(q=>q.id==='q8b'));
 ok(guide.details.filter(site=>!site.done).length===alive.length,'journal counts remaining guards');
 s.flags.pinnedQuest='q8b';s.map.explored.fill(1);
 const visible=s.monsters;s.monsters=[];const pins=T.pinTargets();s.monsters=visible;
 ok(pins.length===alive.length,'streaming a distant guard out preserves its pin');
 s.map.explored.fill(0);ok(!T.pinTargets().length,'undiscovered stones remain hidden');
 ok(guards.length===alive.length,'one guard for each uncleared stone');
 for(const id of alive){
  const m=guards.find(g=>g.defId===id),a=s.map.frontier.anchors.beacons.find(p=>p.id===homes[id]);
  ok(m?.def.family==='undead'&&m.def.oathBeacon===a.id,id+' is a zombie bound to its beacon');
  ok(m.x===a.x&&m.y===a.y&&!m.aggro,id+' starts at its stone without pursuing a distant hero');
  ok(pins.some(p=>p.x===a.x&&p.y===a.y)&&guide.details.some(site=>!site.done&&site.guard===id&&site.beacon===a.id&&
    site.label.includes(m.name.split(',')[0])),id+' journal and map agree on its beacon');
  ok(N.findPath(s.map,s.player,m,{radius:.36}),'unreachable Oathsworn '+id);
 }
}
for(const order of [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]){
 const s=fresh(),q=s.quests.q8b={state:'active'};T.setupBeaconQuest(s.map);
 const ids=s.map.frontier.anchors.beacons.map(a=>a.id);
 for(const index of order){
  const mon=s.monsters.find(m=>m.beaconId===ids[index]);ok(mon,'missing beacon in requested order');
  T.beaconQuestKill(mon);const count=q.beacons;T.beaconQuestKill(mon);ok(q.beacons===count,'duplicate death counted twice');
  // A reload and map regeneration must keep the actual cleared landmark empty.
  s.quests=JSON.parse(JSON.stringify(s.quests));returnTo(s,'north_wild');
  const restored=s.quests.q8b;ok(restored.beacons===count,'reload lost progress');
  ok(!s.monsters.some(m=>restored.destroyedBeaconIds.includes(m.beaconId)),'destroyed landmark respawned');
  // Continue with the serialized record, as a real re-entry does.
  Object.assign(q,restored);s.quests.q8b=q;
 }
 ok(q.beacons===3&&q.trioSpawned,'three distinct beacons failed');
 verifyGuards(s);
 for(const index of order){
  const mon=s.monsters.find(m=>m.defId===Object.keys(homes)[index]);
  T.beaconQuestKill(mon);const n=q.trioKilled.length;T.beaconQuestKill(mon);
  ok(q.trioKilled.length===n,'duplicate guard death counted twice');
  if(n<3){
   ok(!s.flags.fn_temple_open,'temple opened before all three guards fell');
   returnTo(s,'north_wild');verifyGuards(s);
  }
 }
 ok(q.state==='reward'&&s.flags.fn_temple_open,'temple did not unlock');
 returnTo(s,'north_wild');ok(!s.monsters.length,'completed beacon encounter respawned');
}
// The live encounter must agree with a reload even for a shuffled landmark list.
for(const seed of [0,1,2,12345,320040388,4294967295]){
 const s=fresh('north_wild',seed);s.quests.q8b={state:'active'};T.setupBeaconQuest(s.map);
 const stones=s.monsters.splice(0);
 stones.forEach(m=>T.beaconQuestKill(m));
 s.map.frontier.anchors.beacons.reverse();
 T.flush(.55);ok(!s.monsters.length,'the last stone can finish shattering');
 T.flush(.1);T.spawnTrio();verifyGuards(s);
 for(const m of s.monsters){
  const frames=[];
  for(let i=0;i<6;i++){frames.push(m.pose().ex.act1Animation?.frame);m.update(.151,s.player,s.map);}
  ok(frames.join()==='5,4,3,2,1,0'&&m.pose().ex.act1Animation?.rest,m.defId+' rises once before standing guard');
  m.wanderT=0;m.update(.1,s.player,s.map);
 }
 verifyGuards(s);
}
for(const count of [0,1,2,3]){
 const s=fresh();s.quests.q8b={state:'active',beacons:count,trioAnchor:{x:-1000,y:1e6},trioLandmarkId:'quarry_beacon'};
 T.setupBeaconQuest(s.map);const q=s.quests.q8b;
 ok(q.destroyedBeaconIds.length===count&&q.beacons===count,'legacy count migration lost credit');
 if(count===3)verifyGuards(s);
 else ok(s.monsters.length===3-count,'legacy beacon remainder wrong');
}
let s=fresh();s.quests.q7={state:'active',count:0};
for(let i=0;i<8;i++)T.questKillEvent({defId:'frost_risen'});
ok(s.quests.q7.state==='reward','opening wilderness quest blocked');G.completeQuest('q7');
T.syncOptionalQuests();ok(!!s.quests.opt_north_1,'Shardpeak quest not offered');
returnTo(s,'mines');s.quests.q8={state:'active',count:0};
for(const n of s.map.npcs){
 const npc=new Npc(n.id,n.x,n.y,n);s.npcs.push(npc);G.interact(npc);
 const snapshot=JSON.parse(JSON.stringify(s.quests));s.quests=snapshot;
}
ok(s.quests.q8.state==='reward'&&T.rescuedSurvivors().length===3,'survivors failed rescue');
const rescued=T.rescuedSurvivors();returnTo(s,'mines');
ok(s.map.npcs.every(n=>rescued.includes(n.sid)),'survivor IDs changed on regeneration');
G.completeQuest('q8');T.syncOptionalQuests();ok(!!s.quests.opt_north_2,'Deepfreeze quest not offered');
returnTo(s,'shardpeak_shrine');G.acceptQuest('opt_north_1');
for(const role of ['shelter','summit'])T.interactOnSurface(s.map.props.find(p=>p.journeySite===role),true);
ok(s.quests.opt_north_1.state==='reward','carrying the ember to the summit failed');
returnTo(s,'deepfreeze_cavern');G.acceptQuest('opt_north_2');T.questKillEvent({defId:'hoarfang'});
ok(s.quests.opt_north_2.state==='reward','Hoarfang quest failed');
returnTo(s,'shattered_temple');s.flags.fn_temple_open=true;s.quests.q9={state:'active'};T.questKillEvent({defId:'korvath'});
ok(s.quests.q9.state==='reward','Korvath quest failed');G.completeQuest('q9');ok(s.shrines.includes('marshcamp'),'next act travel not unlocked');
// Discoveries before accepting the rescue quest must be saved and kept by the quest chain.
for(const offered of [false,true])for(const count of [1,2,3]){
 const s=fresh('mines');s.flags.opening={v:2,stage:'done'};s.quests.q7={state:'reward',count:8};
 if(offered)s.quests.q8={state:'offered'};
 s.npcs=s.map.npcs.map(n=>new Npc(n.id,n.x,n.y,n));
 for(const [i,npc]of s.npcs.slice(0,count).entries()){
  G.interact(npc);G.interact(npc);
  ok(s.quests.q8.count===i+1,'early rescue was lost or credited twice');
  const saved=JSON.parse(f.store.get(null));
  ok(saved.campaignsByDifficulty[0].quests.q8.rescued.length===i+1,'rescue was not saved immediately');
 }
 ok(s.quests.q8.state==='offered','early rescue bypassed acceptance');
 G.completeQuest('q7');ok(s.quests.q8.count===count,'previous quest turn-in discarded early rescues');
 s.quests=JSON.parse(JSON.stringify(s.quests));
 G.acceptQuest('q8');ok(s.quests.q8.count===count,'accepting reset rescue credit');
 ok(s.quests.q8.state===(count===3?'reward':'active'),'acceptance failed to recognize a completed rescue');
 ok(s.npcs.filter(n=>n.survivor).length===3-count,'acceptance duplicated or restored credited survivors');
 for(const npc of [...s.npcs].filter(n=>n.survivor))G.interact(npc);
 ok(s.quests.q8.count===3&&s.quests.q8.state==='reward','early rescues could not finish');
 G.completeQuest('q8');const reward=JSON.stringify({gold:s.player.gold,xp:s.player.xp,lvl:s.player.lvl,items:s.player.inv.items});
 G.acceptQuest('q8');G.completeQuest('q8');
 ok(s.quests.q8.state==='done'&&JSON.stringify({gold:s.player.gold,xp:s.player.xp,lvl:s.player.lvl,items:s.player.inv.items})===reward,'rescue reward was granted twice');
 await G.enterMap('north_wild','from_mines');await G.enterMap('mines','from_wild');
 ok(!s.npcs.some(n=>n.survivor),'completed early rescues reappeared');
}
// Old sessions could remove survivors without keeping any credit. Restore only the uncredited ones.
for(const rescued of [[],['mines_surv_0']]){
 const s=fresh('mines');s.quests.q8={state:'offered',count:rescued.length,rescued};s.npcs=[];
 G.acceptQuest('q8');ok(s.npcs.filter(n=>n.survivor).length===3-rescued.length,'acceptance did not repair missing uncredited survivors');
 G.coop.syncWorld();ok(s.npcs.filter(n=>n.survivor).length===3-rescued.length,'world synchronization duplicated survivors');
}
{
 const s=fresh('mines');s.quests.q8={state:'done',count:3};s.npcs=s.map.npcs.map(n=>new Npc(n.id,n.x,n.y,n));
 G.coop.syncWorld();ok(!s.npcs.some(n=>n.survivor),'completed legacy rescue restored survivors');
}
// Exercise the actual entry/death/revive flow with partially completed old saves.
for(const rescued of [[],['mines_surv_0'],['mines_surv_0','mines_surv_2']]){
 const s=fresh();s.flags.opening={v:2,stage:'done'};s.quests.q8={state:'active',count:rescued.length,rescued:[...rescued]};
 s.quests.q8b={state:'active',beacons:2};s.shrines.push('shardpeak_shrine','deepfreeze_cavern');s.flags.dead_korvath=true;
 ok(await G.enterMap('mines','from_wild'),'legacy mines entry failed');
 ok(s.npcs.filter(n=>n.survivor).length===3-rescued.length,'rescued survivors reappeared');
 for(const npc of [...s.npcs].filter(n=>n.survivor))G.interact(npc);
 ok(s.quests.q8.count===3&&s.quests.q8.state==='reward','partial rescue could not finish');
 await G.enterMap('north_wild','from_mines');ok(s.monsters.filter(m=>m.beacon).length===1,'legacy beacon count lost on entry');
 G.onPlayerDeath();ok(s.player.dead,'death flow failed');ok(await G.returnToTown(),'revive failed');
 ok(!s.player.dead&&s.map.id==='frosthaven','revive did not reach home');
 await G.enterMap('north_wild','from_camp');ok(s.monsters.filter(m=>m.beacon).length===1,'beacon progress lost on death');
 await G.enterMap('shattered_temple','from_wild');ok(!s.monsters.some(m=>m.defId==='korvath'),'completed boss respawned');
 ok(s.shrines.includes('shardpeak_shrine')&&s.shrines.includes('deepfreeze_cavern'),'shrine unlocks lost');
}
for(const zone of ['north_wild','mines','shattered_temple','shardpeak_shrine','deepfreeze_cavern']){
 const a=fresh(zone);T.placeEvents(a.map);const first=a.map.props.filter(p=>p.event).map(p=>({type:p.type,x:p.x,y:p.y}));
 T.placeEvents(a.map);ok(JSON.stringify(first)===JSON.stringify(a.map.props.filter(p=>p.event).map(p=>({type:p.type,x:p.x,y:p.y}))),'events duplicated on revisit');
 for(const p of a.map.props.filter(p=>p.event)){
  ok(p.behavior==='wolf_den'?M.denBoundary(a.map).some(t=>t.x===p.x&&t.y===p.y):a.map.frontier.anchors.events.some(t=>t.x===p.x&&t.y===p.y),'event ignored authored anchor or den boundary');
  ok(N.findPath(a.map,a.player,p,{radius:.36}),'event unreachable');
 }
 const b=fresh(zone);T.placeEvents(b.map);ok(JSON.stringify(first)===JSON.stringify(b.map.props.filter(p=>p.event).map(p=>({type:p.type,x:p.x,y:p.y}))),'event placement not seeded');
}
const report={status:'PASS',checks,scenarios:['beacon orders and duplicate deaths','reload/re-entry','legacy counts and invalid trio coordinates','main quest chain','three survivor IDs','early rescue persistence and acceptance','missing survivor recovery and single rewards','both optional quests','seeded reserved events']};
if(process.argv.includes('--record')){fs.mkdirSync('tests/qa/frontier',{recursive:true});fs.writeFileSync('tests/qa/frontier/quests.json',JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
