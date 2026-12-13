// Follow the story without optional content. Drive travel, movement, death and
// interactions through the game. Use the ordinary-equipment driver for the bosses.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';
const f=fixture({dataSeed:7331,gameExports:['interactOnSurface','updateRoadVisit','campaignSnapshot','restoreCampaign']});
const {Game:G,Player,MapGen:M,DATA:D}=f,T=G.__bossTest;
let p=new Player('Campaign','emberwitch'),s=T.freshState(p,12345);
T.setState(s);
for(const file of ['boss_loadouts','boss_driver'])vm.runInContext(fs.readFileSync('tests/'+file+'.js','utf8'),f.ctx);
const {BossDriver,BossLoadouts}=vm.runInContext('({BossDriver,BossLoadouts})',f.ctx);
G.debugFlags.god=false;
f.ctx.Math.random=f.U.rng(123+7331);
s.map=M.generate('marshcamp',12345);s.shrines=['marshcamp'];s.home='marshcamp';
s.flags.opening={v:2,stage:'done'};s.quests={q10:{state:'offered'}};
async function enter(zone,key='default'){
  assert.ok(await G.enterMap(zone,key),zone+' blocked');assert.equal(s.map.id,zone);
}
async function denied(zone){
  const map=s.map;
  for(const key of ['default','shrine','portal'])assert.equal(await G.enterMap(zone,key,{arrivalPosition:{x:50,y:50}}),false,zone+' bypass');
  s.shrines.push(zone);assert.equal(await G.travelToShrine(zone),false);s.shrines.pop();
  s.portal={home:map.id,mapId:zone,x:50,y:50};
  assert.equal(await G.usePortal(),false);s.portal=null;assert.equal(map,s.map);
}
function visit(id){
  const target=(s.map.act2||s.map.act3).landmarks.find(l=>l.id===id);
  G.repath(p,target.x,target.y);
  for(let i=0;i<1800&&p.path?.length;i++){
    p.moveAlong(.05,4.5,s.map,null);T.updateRoadVisit(p);
    if(D.CAMPAIGN.site(s,'road_'+id))return;
  }
  assert.fail('No walkable route to '+id);
}
function guards(id,n){
  const group=s.monsters.filter(m=>!m.dead&&m.guardGroup===id);
  assert.equal(group.length,n,id);return group;
}
// Isolate each objective in its generated room. The player navigates to the
// real spawn and uses skills. Ordinary packs are tested separately.
function fight(...group){
  const spec=BossLoadouts.apply(p,D.ZONES[s.map.id].lvl);
  const dist=m=>f.U.dist(m.x,m.y,p.x,p.y);
  for(let i=0;i<4800&&!p.dead&&group.some(m=>!m.dead);i++){
    const living=s.monsters.filter(m=>!m.dead&&(group.includes(m)||group.includes(m.summonOwner))).sort((a,b)=>dist(a)-dist(b));
    if(i%3===0){
      if(p.hp<p.stats.maxHp*.65&&p.healPool<p.stats.maxHp*.15&&p.belt[0])p.quaff(0);
      if(p.mana<p.stats.maxMana*.3&&p.manaPool<p.stats.maxMana*.1&&p.belt[1])p.quaff(1);
      const skill=p.resolveSkill(spec.main);
      p.command={type:'attack',target:living[0],skill:!skill.mana||p.mana>=skill.mana(p.effRank(spec.main))?spec.main:'basic',hold:true};
    }
    s.time+=.05;p.update(.05);
    for(const m of [...s.monsters])if(group.includes(m)||group.includes(m.summonOwner))m.update(.05,p,s.map);
    for(const q of [...s.projectiles])q.update(.05,s.map,p,s.monsters);
    s.projectiles=s.projectiles.filter(q=>!q.dead);
    T.updateFx(.05);T.flush(0);
  }
  assert.ok(group.every(m=>m.dead),group[0].name+' HP '+group.map(m=>m.hp)+' player '+p.hp+' distance '+dist(group[0]));
}
function clear(id,n){fight(...guards(id,n));assert.ok(D.ROADS.cleared(s,id));}
function use(id){
  const prop=[...s.map.props,...s.npcs].find(a=>a.storyId===id);
  assert.ok(prop,id);T.interactOnSurface(prop,true);
}
function reward(id){
  assert.equal(s.quests[id].state,'reward',id);
  G.completeQuest(id);assert.equal(s.quests[id].state,'done');
}
function boss(id){
  const b=s.monsters.find(m=>m.defId===id);
  const spec=BossLoadouts.apply(p,D.ENEMIES[id].lvl),pilot=BossDriver.create(f,s,p,b,spec);
  for(let step=0;step<9600&&!p.dead&&!b.dead;step++){
    pilot.step(step*.05);
    s.time+=.05;p.update(.05);
    for(const m of [...s.monsters])m.update(.05,p,s.map);
    for(const q of [...s.projectiles])q.update(.05,s.map,p,s.monsters);
    s.projectiles=s.projectiles.filter(q=>!q.dead);s.monsters=s.monsters.filter(m=>!m.dead||m.corpseT>0);
    T.updateFx(.05);T.flush(0);
  }
  assert.ok(b.dead,id+' HP '+b.hp+', player HP '+p.hp);
  console.log('Defeated',id,'with',pilot.counters.length,'mechanic counters');
}
await enter('marshcamp');
await denied('khalcamp');await denied('drowned_crypt');await denied('ritual_site');
G.acceptQuest('q10');
for(const n of s.npcs)for(const t of n.def.talk||[])if(['voice','dreams','fear'].includes(t.id))G.storyTopic(n,t);
reward('q10');G.acceptQuest('q11');
await enter('weeping_marsh','from_camp');visit('hamlet');
const cantors=guards('bell',3);
cantors[0].wakePack();
assert.ok(!s.monsters.some(m=>m.reservePost&&m.aggro),'a guard woke a reserve pack');
fight(cantors[0],cantors[1]);await denied('drowned_crypt');fight(cantors[2]);
await enter('drowned_crypt','from_wild');
fight(s.monsters.find(m=>m.defId==='drowned_ritual'));T.flush(1);
fight(s.monsters.find(m=>m.defId==='choirmaster'));
await denied('ritual_site');await enter('marshcamp');reward('q11');G.acceptQuest('q12');
await enter('ritual_site');await denied('arena_mire_mother');clear('procession',3);
await enter('arena_mire_mother');boss('mire_mother');use('mire_shard');
await enter('marshcamp');await denied('khalcamp');reward('q12');
assert.ok(await G.travelToShrine('khalcamp'));G.acceptQuest('q13');
await denied('sand_tombs');await denied('khal_palace');await denied('cathedral1');
await enter('desert_wastes','from_camp');await denied('underground_market');visit('caravan');
await enter('underground_market');const first=guards('market_relay_0',2);
fight(first[0]);Object.assign(first[1],s.map.spawns.default);
use('market_relay_0');assert.ok(!D.CAMPAIGN.found(s,s.map.id,'market_relay_0'));
G.onPlayerDeath();assert.ok(await G.returnToTown());await denied('sand_tombs');
// New session, new geography, same six actor identities.
const save=T.campaignSnapshot(s);p=new Player('Campaign','emberwitch');s=T.freshState(p,404);
T.setState(s);T.restoreCampaign(s,save);s.map=M.generate('khalcamp',404);
await enter('underground_market');
for(let i=0;i<3;i++){
  const key='market_relay_'+i;
  clear(key,i?2:1);use(key);
}
await denied('sand_tombs');await enter('khalcamp');reward('q13');G.acceptQuest('q14');
await enter('sand_tombs');use('imprisoned_scholar');assert.equal(s.quests.q14.state,'active');
clear('prison',2);use('imprisoned_scholar');await denied('khal_palace');
await enter('khalcamp');reward('q14');G.acceptQuest('q15');
await enter('khal_palace');await denied('arena_azram');clear('audience',3);
await enter('arena_azram');boss('azram');use('fortress_map');
await enter('khalcamp');await denied('cathedral1');reward('q15');
assert.ok(await G.travelToShrine('cathedral1'));assert.equal(s.map.id,'cathedral1');
// Probe every sealed field or arena threshold with a real movement skill.
let probed=0;
for(const zone of ['weeping_marsh','ritual_site','desert_wastes','khal_palace']){
  p=new Player('Teleport','emberwitch');s=T.freshState(p,12345);T.setState(s);
  s.map=M.generate(zone,12345);s.quests={};BossLoadouts.apply(p,17);
  Object.assign(p.skills,{emberwitch_2_0:1,emberwitch_2_2:1,emberwitch_2_4:1});
  for(const e of s.map.exits.filter(x=>D.ROADS.lock(s,x.target))){
    const point={x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2};
    const approach=s.map.thresholds?.find(t=>t.id===e.thresholdId)?.approach||s.map.arenaEntrance?.approach;
    assert.ok(approach,e.target);p.x=approach.x;p.y=approach.y;
    assert.ok(p.performSkill('emberwitch_2_4',null,point),'Teleport unavailable '+e.target);
    assert.ok(f.U.dist(p.x,p.y,point.x,point.y)<.25,'Teleport missed '+e.target);
    await denied(e.target);probed++;
  }
}
assert.equal(probed,7);
console.log('PASS Oris to Act IV, persistent guards, landmark paths, teleport, portals, waystones, death and regeneration');
