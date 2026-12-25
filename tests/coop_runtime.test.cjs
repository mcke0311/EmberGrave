const test=require('node:test');
const assert=require('node:assert/strict');
const {fixture}=require('./coop_runtime_fixture.cjs');
test('worker boot, persistent admission and independent world simulation without a DOM',async()=>{
  const f=fixture();await f.runtime.start({hostId:'host',hero:f.hero('Host'),seed:123});
  await f.runtime.receive('guest',{kind:'hero',hero:f.hero('Guest','veilranger')});
  assert.equal(f.runtime.players.size,2);assert.equal(f.runtime.worlds.size,7);
  f.runtime.tick(1/30);
  assert.ok(f.messages.some(m=>m.type==='local'&&m.payload.kind==='snapshot'));
  assert.ok(f.saves.at(-1).campaign.schemaVersion===2);
});

test('a returning party skips its current act and the mines never play a film',async()=>{
  const f=fixture(),hero=f.hero('Partial');
  const campaign={ownerHeroId:hero.id,seed:123,quests:{q7:{state:'active',count:1}},flags:{partyScenes:{}}};
  await f.runtime.start({hostId:'host',hero,campaign,seed:123});
  const wild=f.runtime.worlds.get('north_wild');
  assert.ok(wild.flags.partyScenes.act1);
  await travel(f,'host','north_wild');f.runtime.tick(1/30);
  assert.ok(!wild._cinematic);
  await travel(f,'host','mines');
  f.runtime.tick(1/30);assert.ok(!f.messages.some(m=>m.payload?.type==='cinematic'));
  assert.ok(!wild.quests.q8,'entering the mines does not start a quest');
});

async function session(){const f=fixture();await f.runtime.start({hostId:'host',hero:f.hero('Host'),seed:123});await f.runtime.receive('guest',{kind:'hero',hero:f.hero('Guest','veilranger')});return f;}
async function command(f,id,command){const p=f.runtime.players.get(id);p.testSeq=(p.testSeq||0)+1;return f.runtime.receive(id,{kind:'command',seq:p.testSeq,worldId:p.worldId,generation:p.travelGeneration,command});}
function prepared(f,id){return f.messages.filter(m=>(m.to===id||id==='host'&&m.type==='local')&&m.payload?.kind==='prepareWorld').at(-1)?.payload;}
async function travel(f,id,zone){
  const p=f.runtime.players.get(id),w=f.runtime.worlds.get(p.worldId),exit=w.map.exits.find(e=>e.target===zone);
  assert.ok(exit,'exit exists');p.x=(exit.x0+exit.x1)/2;p.y=(exit.y0+exit.y1)/2;p.surfaceId=exit.surfaceId||0;
  await command(f,id,{type:'travel',zone});const m=prepared(f,id);assert.ok(m,'destination offered');
  await f.runtime.receive(id,{kind:'worldReady',id:m.id,ok:true});assert.equal(p.worldId,zone);
  await f.skipArrival(zone);
}
test('a guest can interrupt a gate approach and the host verifies the final crossing',async()=>{
  const f=await session(),id='guest',p=f.runtime.players.get(id),town=f.runtime.worlds.get('frosthaven');
  const gate=town.map.thresholds.find(t=>t.id===town.map.exits[0].thresholdId);
  const click={type:'travel',via:'exit',zone:'north_wild',spawn:'shrine'};
  Object.assign(p,gate.arrival);
  await command(f,id,click);
  assert.equal(p.command?.type,'interact');
  assert.equal(p.command.obj.x,gate.approach.x);
  assert.equal(p.command.obj.y,gate.approach.y);
  assert.equal(prepared(f,id),undefined);
  await command(f,id,{type:'stop'});
  for(let i=0;i<30;i++)f.runtime.tick(1/30);
  assert.equal(prepared(f,id),undefined);
  await command(f,id,click);
  for(let i=0;i<90&&!prepared(f,id);i++)f.runtime.tick(1/30);
  const ticket=prepared(f,id);
  assert.ok(ticket,'host did not offer travel at the gate');
  assert.ok(Math.hypot(p.x-gate.approach.x,p.y-gate.approach.y)<.9);
  await f.runtime.receive(id,{kind:'worldReady',id:ticket.id,ok:true});
  const wild=f.runtime.worlds.get('north_wild').map;
  assert.equal(p.worldId,'north_wild');
  assert.ok(Math.hypot(p.x-wild.spawns.from_camp.x,p.y-wild.spawns.from_camp.y)<.01);
  assert.ok(Math.cos(p.visAng-Math.atan2(16,32))>.99);
  assert.equal(f.runtime.players.get('host').worldId,'frosthaven');
  await command(f,id,{type:'travel',via:'exit',zone:'shattered_temple'});
  assert.match(f.messages.at(-1).payload.message,/Abandoned Mines/);
  town.quests.q8b={state:'active',trioSpawned:true,trioKilled:['barb_axe']};
  await command(f,id,{type:'travel',via:'exit',zone:'shattered_temple'});
  assert.match(f.messages.at(-1).payload.message,/Oathsworn.*1\/3/);
  assert.equal(p.worldId,'north_wild');
});
test('a guest Vanguard learns one sweep and both clients receive the same arc',async()=>{
  const f=fixture(),skill='vanguard_0_0';
  await f.runtime.start({hostId:'host',hero:f.hero('Host'),seed:123});
  await f.runtime.receive('guest',{kind:'hero',hero:f.hero('Guest')});
  const p=f.runtime.players.get('guest'),w=f.runtime.worlds.get(p.worldId);
  assert.equal(p.skillPts,1);
  await command(f,'guest',{type:'learn',skill});
  assert.equal(p.skillPts,0);
  assert.equal(p.quickSlots[0],skill);
  const Monster=require('node:vm').runInContext('Monster',f.context);
  const targets=f.Game.coop.withWorld(w,()=>[.3,-.3].map(dy=>new Monster('frost_risen',p.x+1,p.y+dy)));
  for(const mon of targets){mon.hp=mon.maxHp=200;mon.update=()=>{};}
  w.monsters.push(...targets);
  f.runtime.tick(1/30);
  const mana=p.mana,attempts=[];
  p.tryHit=mon=>{attempts.push(mon);return true;};
  await command(f,'guest',{type:'quickCast',skill,point:{x:p.x+3,y:p.y,surfaceId:p.surfaceId}});
  assert.equal(p.mana,mana-2);
  for(let i=0;i<20;i++)f.runtime.tick(1/30);
  assert.equal(p.tempo,1);
  assert.deepEqual(attempts,targets);
  for(const peer of ['host','guest']){
    const sweeps=f.messages.filter(m=>(m.to===peer||peer==='host'&&m.type==='local')&&m.payload?.kind==='visuals')
      .flatMap(m=>m.payload.effects).filter(e=>e.effect==='sweep');
    assert.equal(sweeps.length,1);
    const [e]=sweeps;
    assert.equal(e.skill,skill);
    assert.deepEqual([e.x,e.y,e.surfaceId,e.angle,e.arc,e.radius],[p.x,p.y,p.surfaceId,0,2*Math.PI/3,2]);
  }
});
test('two Vanguard companies share auras, accept only their own orders, and travel with their owners',async()=>{
  const f=fixture(), guard='recruit_shieldguard', banner='recruit_standard_bearer';
  function commander(name){
    const h=f.hero(name);h.lvl=24;h.skillPts=8;h.attr.wil=50;return h;
  }
  await f.runtime.start({hostId:'host',hero:commander('Host'),seed:123});
  await f.runtime.receive('guest',{kind:'hero',hero:commander('Guest')});
  const host=f.runtime.players.get('host'),guest=f.runtime.players.get('guest'),w=f.runtime.worlds.get(host.worldId);
  for(const id of ['host','guest']){
    await command(f,id,{type:'learn',skill:guard});
    await command(f,id,{type:'learn',skill:banner});
    const p=f.runtime.players.get(id);p.mana=p.stats.maxMana;
    assert.deepEqual(Array.from(p.quickSlots).slice(0,2),[guard,'field_orders']);
    for(const skill of [guard,banner]){
      await command(f,id,{type:'quickCast',skill,point:{x:p.x,y:p.y,surfaceId:p.surfaceId}});
      for(let t=0;t<32;t++)f.runtime.tick(1/30);
    }
  }
  assert.equal(w.minions.filter(m=>m.companyRole&&!m.dead).length,4);
  const Monster=require('node:vm').runInContext('Monster',f.context);
  const target=f.Game.coop.withWorld(w,()=>new Monster('frost_risen',guest.x+1,guest.y));
  target.hp=target.maxHp=10000;target.update=()=>{};w.monsters.push(target);
  f.CoopCodec.snapshot(w,1,0,true,'guest');
  assert.ok(target._coopId);
  await command(f,'guest',{type:'quickCast',skill:'field_orders',targetId:target._coopId,point:{x:guest.x,y:guest.y}});
  assert.equal(guest.companyFocus,target);assert.ok(!host.companyFocus);
  for(const p of [host,guest]){
    const snap=f.CoopCodec.snapshot(w,1,1,true,p._coopId);
    assert.equal(snap.groups.players.find(r=>r._coopId==='guest').companyFocus.$ref,target._coopId);
    assert.equal(snap.groups.minions.filter(r=>r.companyRole==='standard_bearer'&&r.auraStats.dmgReducePct===5).length,2);
    assert.equal(p.stats.dmgReducePct,5);
  }
  await command(f,'host',{type:'quickCast',skill:'field_orders',point:{x:host.x,y:host.y}});
  assert.equal(guest.companyFocus,target);
  await travel(f,'guest','north_wild');
  assert.equal(guest.companyFocus,null);
  assert.ok(w.minions.every(m=>m.owner===host));
  assert.equal(f.runtime.worlds.get(guest.worldId).minions.filter(m=>m.owner===guest).length,2);
  f.Game.coop.withWorld(w,()=>host.spendAether(host.mana));
  assert.ok(w.minions.every(m=>m.dead));assert.equal(host.stats.dmgReducePct,0);
});
test('a party can relight Shardpeak after a reconnect and each hero receives one reward',async()=>{
  const first=await session(),qid='opt_north_1';
  const atBryn=f=>{
    const town=f.runtime.worlds.get('frosthaven'),bryn=town.npcs.find(n=>n.id==='bryn'),host=f.runtime.players.get('host');
    Object.assign(host,{x:bryn.x,y:bryn.y});return town;
  };
  async function visit(f){
    await travel(f,'guest','north_wild');await travel(f,'guest','shardpeak_shrine');
    const w=f.runtime.worlds.get('shardpeak_shrine');w.monsters=[];return w;
  }
  async function touch(f,w,site){
    const hero=f.runtime.players.get('guest'),prop=w.map.props.find(p=>p.journeySite===site);
    Object.assign(hero,{x:prop.x,y:prop.y,surfaceId:prop.surfaceId||0});
    await command(f,'guest',{type:'interact',targetId:prop._coopId});
    for(let i=0;i<16;i++){f.runtime.tick(.05);await w._queue;}
  }
  atBryn(first);await command(first,'host',{type:'acceptQuest',questId:qid});
  const ridge=await visit(first);
  assert.equal(ridge.quests[qid].journey,1);
  await touch(first,ridge,'summit');assert.equal(ridge.quests[qid].state,'active');
  await touch(first,ridge,'shelter');assert.ok(first.DATA.CAMPAIGN.site(ridge,'shelter_ember'));
  await first.runtime.depart('guest');await first.runtime.checkpoint();
  const f=fixture(),campaign=structuredClone(first.saves.at(-1).campaign);
  await f.runtime.start({hostId:'host',hero:f.hero('Host'),campaign});
  await f.runtime.receive('guest',{kind:'hero',hero:f.hero('Guest','veilranger')});
  const next=await visit(f);
  assert.equal(next.map.props.find(p=>p.journeySite==='shelter').completed,true);
  await touch(f,next,'summit');assert.equal(next.quests[qid].state,'reward');
  const town=atBryn(f);await command(f,'host',{type:'completeQuest',questId:qid});
  const balances=[...f.runtime.players.values()].map(p=>p.gold);
  await command(f,'host',{type:'completeQuest',questId:qid});
  assert.deepEqual([...f.runtime.players.values()].map(p=>p.gold),balances);
  assert.equal(town.quests[qid].state,'done');
  for(const hero of ['Host','Guest'])assert.ok(town.quests[qid].receipts[hero].some(line=>line.endsWith(' XP')));
  assert.equal(f.messages.filter(m=>m.payload?.type==='questReceipt').length,2);
  assert.equal(f.saves.at(-1).campaign.quests[qid].coopRewarded.length,2);
});
test('guests travel independently, new guests join in town, and remote worlds keep ticking',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const town=f.runtime.worlds.get('frosthaven'),wild=f.runtime.worlds.get('north_wild');
  assert.equal(town.players.length,1);assert.equal(wild.players.length,1);
  for(let i=0;i<10;i++)f.runtime.tick(1/30);
  assert.ok(town.time>0&&wild.time>0);assert.equal(f.runtime.players.get('host').worldId,'frosthaven');
  await f.runtime.receive('third',{kind:'hero',hero:f.hero('Third')});assert.equal(f.runtime.players.get('third').worldId,'frosthaven');
  const guestUpdates=f.messages.filter(m=>m.to==='guest'&&['snapshot','delta'].includes(m.payload?.kind));
  assert.equal(guestUpdates.at(-1).payload.zone,'north_wild');
  assert.equal(guestUpdates.findLast(m=>m.payload.kind==='snapshot').payload.groups.players.length,1);
});

test('a guest Gravebinder sees the stitched golem’s attack and life after a level-up',async()=>{
  const f=fixture(),hero=f.hero('Guest','gravebinder'),id='gravebinder_0_2';
  const vm=require('node:vm');
  vm.runInContext(require('node:fs').readFileSync('js/character_sheet.js','utf8'),f.context);
  const sheet=vm.runInContext('CharacterSheet',f.context);
  hero.lvl=11;hero.skills={raise_dead:1,[id]:1};
  await f.runtime.start({hostId:'host',hero:f.hero('Host'),seed:123});
  await f.runtime.receive('guest',{kind:'hero',hero});
  const p=f.runtime.players.get('guest'),w=f.runtime.worlds.get('frosthaven');
  f.Game.coop.withWorld(w,()=>{
    for(let i=0;i<3;i++)f.Game.spawnCorpse(p.x+.5,p.y,12);
    assert.ok(p.performSkill(id,null,p));
    const m=w.minions[0];assert.equal(m.stitches,3);m.hp=m.maxHp*.5;
    p.gainXp(f.DATA.xpForLevel(11));
    assert.equal(p.lvl,12);assert.equal(m.hp,378);
    const snap=f.CoopCodec.snapshot(w,1,1,true,'guest');
    const row=snap.groups.minions[0];
    assert.equal(row.owner.$ref,'guest');assert.equal(row.maxHp,756);
    assert.deepEqual([...row.dmg],[33,43]);assert.deepEqual(row.slamDmg,row.dmg);
    assert.equal(row.slamRadius,2);assert.ok(!('bonecraft' in row));
    const copy={map:{id:'frosthaven',props:[]},vendorStock:{}};
    for(const group of f.CoopCodec.groups)copy[group]=[];
    f.CoopCodec.apply(copy,snap,'guest');
    // The guest's recovery indicator needs only the replicated skill, owner and hit clock.
    const [golem]=copy.minions;
    assert.equal(golem.sourceSkill,id);
    assert.equal(golem.owner.lvl,12);
    assert.equal(golem.lastHitT,m.lastHitT);
    const parts=sheet.preview(copy.player,id,copy).parts;
    assert.match(parts[0].label,/3 stitches · 756 max life/);
    for(const part of parts)assert.deepEqual([...part.hit.phys],[33,43]);
    assert.equal(parts.length,2);
  });
});

test('a returning Gravebinder sees the same searched and consumed expedition remains after reconnecting',async()=>{
  const f=fixture(),hero=f.hero('Guest','gravebinder');
  await f.runtime.start({hostId:'host',hero:f.hero('Host'),seed:123});
  await f.runtime.receive('guest',{kind:'hero',hero});
  async function visit(id){await travel(f,id,'north_wild');await travel(f,id,'deepfreeze_cavern');}
  await visit('guest');
  const cave=f.runtime.worlds.get('deepfreeze_cavern'),guest=f.runtime.players.get('guest');
  cave.monsters=[];
  const remains=cave.map.props.filter(p=>p.type==='grave'&&p.dressingSite);
  const body=remains.find(p=>p.searchable&&remains.some(other=>other!==p&&other.dressingSite===p.dressingSite));
  assert.ok(body,'searchable remains have a neighbor');
  const neighbor=remains.find(p=>p!==body&&p.dressingSite===body.dressingSite);
  Object.assign(guest,{x:body.x,y:body.y,surfaceId:body.surfaceId||0});
  await command(f,'guest',{type:'interact',targetId:body._coopId});
  for(let i=0;i<16;i++){f.runtime.tick(.05);await cave._queue;}
  assert.equal(body.searched,true);assert.ok(!body.corpseConsumed);
  assert.ok(f.Game.coop.withWorld(cave,()=>f.Game.corpseFromGrave(guest,body,.75)));
  assert.equal(body.corpseConsumed,true);assert.ok(!neighbor.searched&&!neighbor.corpseConsumed);
  await travel(f,'guest','north_wild');await travel(f,'guest','deepfreeze_cavern');
  assert.equal(cave.map.props.find(p=>p.propId===body.propId),body);
  await f.runtime.depart('guest');await f.runtime.receive('reconnected',{kind:'hero',hero});
  await visit('reconnected');await f.runtime.receive('reconnected',{kind:'resync'});
  const snap=f.messages.findLast(m=>m.to==='reconnected'&&m.payload?.kind==='snapshot').payload;
  const used=snap.props.find(p=>p.propId===body.propId),fresh=snap.props.find(p=>p.propId===neighbor.propId);
  assert.equal(snap.zone,cave.map.id);assert.equal(snap.layoutVersion,cave.map.layoutVersion);
  assert.deepEqual([used._coopId,used.x,used.y],[body._coopId,body.x,body.y]);
  assert.ok(used.searched&&used.corpseConsumed);assert.ok(!fresh.searched&&!fresh.corpseConsumed);
  const back=f.runtime.players.get('reconnected');Object.assign(back,{x:used.x,y:used.y});
  assert.equal(f.Game.coop.withWorld(cave,()=>f.Game.corpseFromGrave(back,body,.75)),null);
});

test('early survivor rescues commit once, roll back failed saves, and survive host acceptance',async()=>{
  const f=await session();await travel(f,'guest','north_wild');await travel(f,'guest','mines');
  const mines=f.runtime.worlds.get('mines'),town=f.runtime.worlds.get('frosthaven'),guest=f.runtime.players.get('guest'),host=f.runtime.players.get('host');
  mines.monsters=[];const store=f.context.saveRecords;
  const first=mines.npcs.find(n=>n.survivor);Object.assign(guest,{x:first.x,y:first.y});
  f.context.saveRecords=async()=>{throw Error('Injected rescue save failure');};
  await command(f,'guest',{type:'interact',targetId:first._coopId});
  assert.equal(mines.quests.q8,undefined);assert.equal(mines.npcs.filter(n=>n.survivor).length,3);
  f.context.saveRecords=store;await f.runtime.retrySave();
  for(const npc of [...mines.npcs].filter(n=>n.survivor)){
    Object.assign(guest,{x:npc.x,y:npc.y});await command(f,'guest',{type:'interact',targetId:npc._coopId});
    const count=mines.quests.q8.count;await command(f,'guest',{type:'interact',targetId:npc._coopId});
    assert.equal(mines.quests.q8.count,count);assert.equal(f.saves.at(-1).campaign.quests.q8.count,count);
  }
  assert.equal(mines.quests.q8.state,'offered');assert.equal(mines.quests.q8.count,3);
  const bryn=town.npcs.find(n=>n.id==='bryn');Object.assign(host,{x:bryn.x,y:bryn.y});
  await command(f,'host',{type:'acceptQuest',questId:'q8'});
  assert.equal(town.quests.q8.state,'reward');assert.equal(mines.quests.q8.count,3);assert.equal(mines.npcs.filter(n=>n.survivor).length,0);
  f.runtime.trackParticipants();
  f.context.saveRecords=async()=>{throw Error('Injected turn-in save failure');};
  await command(f,'host',{type:'completeQuest',questId:'q8'});
  assert.equal(town.quests.q8.state,'reward');assert.ok(!town._cinematic);
  f.context.saveRecords=store;await f.runtime.retrySave();
  await command(f,'host',{type:'completeQuest',questId:'q8'});
  assert.ok(!town._cinematic);
  const gold=[host.gold,guest.gold];await command(f,'host',{type:'completeQuest',questId:'q8'});
  assert.equal(town.quests.q8.state,'done');assert.deepEqual([host.gold,guest.gold],gold);
  const restored=fixture();await restored.runtime.start({hostId:'restored',hero:f.hero('Host'),campaign:structuredClone(f.saves.at(-1).campaign)});
  assert.equal(restored.runtime.worlds.get('mines').npcs.filter(n=>n.survivor).length,0);
  const legacy=structuredClone(f.saves.at(-1).campaign);delete legacy.quests.q8.rescued;
  const legacyWorld=restored.Game.coop.createWorld(restored.runtime.players.get('restored'),legacy.seed,legacy,'mines',12345);
  assert.equal(legacyWorld.npcs.filter(n=>n.survivor).length,0,'completed legacy co-op rescue stays cleared without survivor IDs');
});
test('teleport channels, preserves resources, and rejects replay or combat',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const p=f.runtime.players.get('guest'),host=f.runtime.players.get('host'),w=f.runtime.worlds.get('north_wild');w.monsters=[];p.hp=61;p.mana=17;
  await command(f,'guest',{type:'teleportToPlayer',targetId:'host'});
  for(let i=0;i<91;i++)f.runtime.tick(1/30);
  const offer=prepared(f,'guest');assert.equal(offer.zone,'frosthaven');
  await f.runtime.receive('guest',{kind:'worldReady',id:offer.id,ok:true});assert.equal(p.worldId,'frosthaven');assert.ok(p.teleportUntil>0);assert.ok(p.hp>=61);
  const generation=p.travelGeneration;await f.runtime.receive('guest',{kind:'worldReady',id:offer.id,ok:true});assert.equal(p.travelGeneration,generation);
  host.combatUntil=999;await command(f,'guest',{type:'teleportToPlayer',targetId:'host'});
  assert.equal(f.messages.at(-1).payload.ok,false);
});
test('failed preload and stale world commands cannot move or duplicate a hero',async()=>{
  const f=await session(),p=f.runtime.players.get('guest'),w=f.runtime.worlds.get('frosthaven'),exit=w.map.exits.find(e=>e.target==='north_wild');Object.assign(p,{x:(exit.x0+exit.x1)/2,y:(exit.y0+exit.y1)/2});
  await command(f,'guest',{type:'travel',zone:'north_wild'});const offer=prepared(f,'guest');
  await f.runtime.receive('guest',{kind:'worldReady',id:offer.id,ok:false});assert.equal(p.worldId,'frosthaven');
  await travel(f,'guest','north_wild');const x=p.x;
  await f.runtime.receive('guest',{kind:'command',seq:500,worldId:'frosthaven',generation:1,command:{type:'steer',point:{x:100,y:100}}});
  assert.equal(p.x,x);assert.equal(p.command,null);
});

test('a delayed inventory commit leaves another occupied world running and failed changes roll back',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const p=f.runtime.players.get('host'),town=f.runtime.worlds.get('frosthaven'),wild=f.runtime.worlds.get('north_wild');
  p.attrPts=2;const before=p.attr.vit;let release;
  f.context.saveRecords=()=>new Promise(resolve=>release=resolve);
  const saving=command(f,'host',{type:'attribute',attribute:'vit'});
  await new Promise(r=>setImmediate(r));assert.ok(town._busy);
  for(let i=0;i<15;i++)f.runtime.tick(1/30);
  assert.ok(wild.time>.4);release();await saving;assert.equal(p.attr.vit,before+1);assert.equal(p.attrPts,1);
  f.context.saveRecords=async()=>{throw Error('Injected disk failure');};
  await command(f,'host',{type:'attribute',attribute:'vit'});
  assert.equal(p.attr.vit,before+1);assert.equal(p.attrPts,1);assert.equal(town._busy,false);
  f.context.saveRecords=async()=>{};await f.runtime.retrySave();f.runtime.tick(1/30);assert.ok(town.time>0);
});

test('rejected ownership and failed saves retain every item identity',async()=>{
  const f=await session(),host=f.runtime.players.get('host'),guest=f.runtime.players.get('guest');
  const before=[host,guest].map(p=>JSON.stringify(f.CoopCodec.hero(p).inv));
  await command(f,'guest',{type:'carry',itemId:host.inv.items[0]._coopId});
  assert.equal(f.messages.at(-1).payload.ok,false);
  assert.deepEqual([host,guest].map(p=>JSON.stringify(f.CoopCodec.hero(p).inv)),before);
  f.context.saveRecords=async()=>{throw Error('Disk failure');};
  await command(f,'guest',{type:'carry',itemId:guest.inv.items[0]._coopId});
  assert.equal(f.messages.at(-1).payload.ok,false);
  assert.deepEqual([host,guest].map(p=>JSON.stringify(f.CoopCodec.hero(p).inv)),before);
});

test('tonic use consumes one on a durable reset, preserves empty resets and rolls back failed saves',async()=>{
  const f=await session(),I=require('node:vm').runInContext('Items',f.context);
  const skillFor=p=>Object.values(f.DATA.SKILLS).find(sk=>sk.cls===p.classId&&sk.type!=='passive').id;
  const count=p=>p.inv.items.filter(it=>it.baseId==='respec').reduce((n,it)=>n+it.count,0);
  const ack=id=>f.messages.filter(m=>(m.to===id||id==='host'&&m.type==='local')&&m.payload?.kind==='ack').at(-1)?.payload;
  const addTonic=(p,n)=>{const it=I.makeConsumable('respec',n);assert.ok(I.autoPlace(p.inv,it));f.CoopCodec.register(f.runtime.worlds.get(p.worldId));return it;};
  for(const [id,n]of [['host',3],['guest',1]]){
    const p=f.runtime.players.get(id),skill=skillFor(p);
    p.inv=I.makeGrid(10,4);p.skills={[skill]:2};p.skillPts=3;
    const tonic=addTonic(p,n),saves=f.saves.length;
    await command(f,id,{type:'use',itemId:tonic._coopId});
    assert.equal(ack(id).ok,true);assert.equal(count(p),n-1);
    assert.equal(p.skillPts,5);assert.equal(Object.keys(p.skills).length,0);
    assert.equal(f.saves.length,saves+1,'reset and consumption share one save');
    const saved=f.saves.at(-1).campaign.heroes[p.heroId],restored=f.CoopCodec.restoreHero(saved);
    assert.equal(count(restored),n-1,'consumed tonic does not return on loading');
    assert.equal(restored.skillPts,5);assert.equal(Object.keys(restored.skills).length,0);
    const remaining=p.inv.items.find(it=>it.baseId==='respec')||addTonic(p,1),before=count(p),savedCount=f.saves.length;
    await command(f,id,{type:'use',itemId:remaining._coopId});
    assert.equal(ack(id).ok,false);assert.match(ack(id).message,/nothing to unlearn/);
    assert.equal(count(p),before);assert.equal(p.skillPts,5);
    assert.equal(f.saves.length,savedCount,'empty reset does not commit an item change');
  }
  const p=f.runtime.players.get('host'),skill=skillFor(p);p.skills={[skill]:2};p.skillPts=3;
  const tonic=p.inv.items.find(it=>it.baseId==='respec'),before=count(p),saveRecords=f.context.saveRecords;
  f.context.saveRecords=async()=>{throw Error('Injected tonic save failure');};
  await command(f,'host',{type:'use',itemId:tonic._coopId});
  assert.equal(ack('host').ok,false);assert.match(ack('host').message,/tonic save failure/);
  assert.equal(count(p),before,'failed save restores the consumed tonic');
  assert.equal(p.skills[skill],2);assert.equal(p.skillPts,3,'failed save restores invested talents');
  f.context.saveRecords=saveRecords;await f.runtime.retrySave();
  await command(f,'host',{type:'use',itemId:tonic._coopId});
  assert.equal(ack('host').ok,true);assert.equal(count(p),before-1);
  const restored=f.CoopCodec.restoreHero(f.saves.at(-1).campaign.heroes[p.heroId]);
  assert.equal(count(restored),before-1);assert.equal(restored.skillPts,5);
});

test('duplicate economic requests wait for the original durable acknowledgment',async()=>{
  const f=await session(),p=f.runtime.players.get('guest');p.attrPts=2;
  let release;f.context.saveRecords=()=>new Promise(resolve=>release=resolve);
  const message={kind:'command',worldId:p.worldId,generation:p.travelGeneration,seq:1,command:{type:'attribute',attribute:'vit'}};
  const operation=f.runtime.receive('guest',message);await new Promise(r=>setImmediate(r));f.messages.length=0;
  await f.runtime.receive('guest',message);assert.equal(f.messages.filter(m=>m.payload?.kind==='ack').length,0);
  release();await operation;assert.equal(p.attrPts,1);assert.equal(f.messages.at(-1).payload.ok,true);
  await f.runtime.receive('guest',message);assert.equal(f.messages.at(-1).payload.ok,true);assert.equal(p.attrPts,1);
});

test('guest quest control remains rejected after independent travel and dormant areas stop ticking',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  await command(f,'guest',{type:'acceptQuest',questId:f.DATA.QUESTS.find(q=>q.zone==='north_wild').id});
  assert.match(f.messages.at(-1).payload.message,/host manages/);
  const town=f.runtime.worlds.get('frosthaven');await travel(f,'host','north_wild');const at=town.time;
  f.runtime.tick(1/30);assert.equal(town.players.length,0);assert.equal(town.time,at);
});

test('snapshot windows isolate a slow recipient and resync targets only that recipient',async()=>{
  const f=await session();f.messages.length=0;
  for(let i=0;i<60;i++){
    f.runtime.tick(1/30);
    for(const m of f.messages.filter(m=>m.type==='local'&&['snapshot','delta'].includes(m.payload?.kind)))await f.runtime.receive('host',{kind:'snapshotAck',seq:m.payload.seq});
  }
  const hostCount=f.messages.filter(m=>m.type==='local'&&m.payload?.kind==='delta').length;
  const guestCount=f.messages.filter(m=>m.to==='guest'&&m.payload?.kind==='delta').length;
  assert.ok(hostCount>20);assert.ok(guestCount<=4);
  f.messages.length=0;await f.runtime.receive('guest',{kind:'resync'});
  assert.equal(f.messages.filter(m=>m.payload?.kind==='snapshot').length,1);assert.equal(f.messages[0].to,'guest');
  const w=f.runtime.worlds.get('frosthaven'),a=f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,999,false,'host',24,'cache-test')),b=f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,1000,false,'guest',24,'cache-test'));
  assert.equal(a.groups.players[0],b.groups.players[0],'a publication reuses immutable actor records');assert.equal(a.props,b.props);
  a.campaign.portal={mapId:'mines'};assert.notEqual(a.campaign.portal,b.campaign.portal,'personal portals do not share a mutable projection');
  w.players[0].hp-=1;const next=f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,1001,false,'guest',24,'next-publication'));
  assert.notEqual(next.groups.players[0],a.groups.players[0]);assert.notEqual(next.groups.players[0].hp,a.groups.players[0].hp);

});

test('a full resync snaps prediction and clears samples without recreating unchanged inventory on movement',async()=>{
  const f=await session(),w=f.runtime.worlds.get('frosthaven'),snap=f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,1,true,'guest'));
  const copy={map:{id:'frosthaven',props:[]},vendorStock:{}};
  for(const group of f.CoopCodec.groups)copy[group]=[];
  f.CoopCodec.apply(copy,snap,'guest');const x=copy.player.x;copy.player.x+=2;copy.player._netSamples=[{x:999,y:999,time:100}];
  f.CoopCodec.apply(copy,snap,'guest');assert.equal(copy.player.x,x);assert.equal(copy.player._netSamples.length,0);
  const inv=copy.player.inv,next=structuredClone(snap);next.seq=2;next.groups.players.find(p=>p._coopId==='guest').x+=1;
  const rep=require('node:vm').runInContext('CoopReplication',f.context),patch=rep.diff(snap,next);
  f.CoopCodec.apply(copy,rep.merge(snap,patch),'guest',patch);assert.equal(copy.player.inv,inv);assert.equal(copy.player.x,x+1);
});

test('teleport interruption, loading revalidation, disconnected targets and unsafe arrivals',async()=>{
  const f=await session(),p=f.runtime.players.get('guest'),host=f.runtime.players.get('host'),town=f.runtime.worlds.get('frosthaven');
  await command(f,'guest',{type:'teleportToPlayer',targetId:'host'});
  await command(f,'guest',{type:'steer',point:{x:p.x+2,y:p.y}});
  for(let i=0;i<100;i++)f.runtime.tick(1/30);
  assert.equal(prepared(f,'guest'),undefined,'movement cancels the channel');
  await command(f,'guest',{type:'stop'});
  await command(f,'guest',{type:'teleportToPlayer',targetId:'host'});
  for(let i=0;i<100;i++)f.runtime.tick(1/30);
  const ticket=prepared(f,'guest'),generation=p.travelGeneration;
  assert.ok(ticket);
  host.combatUntil=999;
  await f.runtime.receive('guest',{kind:'worldReady',id:ticket.id,ok:true});
  assert.equal(p.travelGeneration,generation,'combat while loading cancels arrival');
  host.combatUntil=0;host.connected=false;
  await command(f,'guest',{type:'teleportToPlayer',targetId:'host'});
  assert.equal(f.messages.at(-1).payload.ok,false);
  host.connected=true;
  await command(f,'guest',{type:'teleportToPlayer',targetId:'host'});
  for(let i=0;i<100;i++)f.runtime.tick(1/30);
  town.map.hazard.fill(1);
  await f.runtime.receive('guest',{kind:'worldReady',id:prepared(f,'guest').id,ok:true});
  assert.equal(p.travelGeneration,generation,'hazardous arrival is rejected');
  assert.equal(p.teleportUntil||0,0,'failed arrival never charges cooldown');
});

test('transfers preserve remaining buffs and companions and invalidate source callbacks',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const p=f.runtime.players.get('guest'),wild=f.runtime.worlds.get('north_wild'),town=f.runtime.worlds.get('frosthaven');
  wild.monsters=[];wild.time=80;town.time=5;
  p.buffs.push({id:'transfer_buff',stats:{},until:90});p.skillCd.test=88;p.tempoUntil=86;p.hp=61;p.mana=19;
  const hp=p.hp,mana=p.mana,inv=p.inv;
  let delayed=false;
  f.Game.coop.withWorld(wild,()=>p.afterSkillDelay(.1,()=>delayed=true));
  const mi=f.Game.coop.withWorld(wild,()=>new f.Minion('skeleton',{hp:100,dmg:[1,2],speed:4,atkRate:1,range:1},p));mi.buffUntil=87;mi._coopId='companion';wild.minions.push(mi);
  mi.lastHitT=wild.time-2;
  const Monster=require('node:vm').runInContext('Monster',f.context),target=f.Game.coop.withWorld(wild,()=>new Monster('frost_risen',mi.x+.2,mi.y));target.hp=target.maxHp=10000;target.def.dmg=[0,0];wild.monsters=[target];mi.isArcher=true;mi.range=8;mi.attackCd=0;
  f.Game.coop.withWorld(wild,()=>mi.update(1/30,p,wild.map));assert.ok(wild._delayed.length>=2,'a companion attack release is queued');

  await travel(f,'guest','frosthaven');
  assert.equal(p.buffs.find(b=>b.id==='transfer_buff').until,15);
  assert.equal(p.skillCd.test,13);assert.equal(p.tempoUntil,11);assert.equal(mi.buffUntil,12);
  assert.equal(town.time-mi.lastHitT,2,'companion recovery keeps its time since damage');
  assert.equal(p.hp,hp);assert.equal(p.mana,mana);assert.equal(p.inv,inv);
  assert.ok(town.minions.includes(mi));assert.equal(wild.minions.length,0);
  await travel(f,'host','north_wild');wild.monsters=[];
  for(let i=0;i<10;i++)f.runtime.tick(1/30);
  assert.equal(delayed,false,'old skill callbacks cannot fire in another area');assert.equal(wild.projectiles.length,0,'transferred companions cannot release attacks into their former world');
});

test('personal portals, individual death penalties, and revival stay area scoped',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const p=f.runtime.players.get('guest'),host=f.runtime.players.get('host'),wild=f.runtime.worlds.get('north_wild');wild.monsters=[];
  await command(f,'guest',{type:'portal'});
  await command(f,'host',{type:'usePortal'});assert.equal(f.messages.at(-1).payload.ok,false);
  await command(f,'guest',{type:'usePortal'});
  await f.runtime.receive('guest',{kind:'worldReady',id:prepared(f,'guest').id,ok:true});assert.equal(p.worldId,'frosthaven');
  await command(f,'guest',{type:'usePortal'});
  await f.runtime.receive('guest',{kind:'worldReady',id:prepared(f,'guest').id,ok:true});assert.equal(p.worldId,'north_wild');
  p.gold=100;f.runtime.died(p);f.runtime.died(p);assert.equal(p.gold,90);
  await command(f,'host',{type:'revive',targetId:'guest'});assert.equal(f.messages.at(-1).payload.ok,false);
  await command(f,'guest',{type:'respawn'});
  await f.runtime.receive('guest',{kind:'worldReady',id:prepared(f,'guest').id,ok:true});
  assert.equal(p.worldId,'frosthaven');assert.equal(p.dead,false);assert.equal(p.gold,90);assert.equal(host.worldId,'frosthaven');
});

test('occupied disconnected worlds keep ticking, background pauses and dormant clocks are retained',async()=>{
  const f=await session();await travel(f,'guest','north_wild');const wild=f.runtime.worlds.get('north_wild');wild.monsters=[];
  f.runtime.roster([{id:'host',connected:true},{id:'guest',connected:false}]);
  f.runtime.tick(1/30);assert.ok(wild.time>0);
  const time=wild.time;f.runtime.setStatus({hidden:true});f.runtime.tick(1/30);assert.equal(wild.time,time);
  f.runtime.setStatus({hidden:false});await f.runtime.depart('guest');
  for(let i=0;i<100;i++)f.runtime.tick(1/30);assert.equal(wild.time,time);
  await travel(f,'host','north_wild');f.runtime.tick(1/30);assert.ok(Math.abs(wild.time-time-1/30)<1e-8);
});

test('cinematic acknowledgements release only their own viewer, event and area',async()=>{
  const f=await session();
  await f.runtime.receive('third',{kind:'hero',hero:f.hero('Third','gravebinder')});
  await travel(f,'host','north_wild');await travel(f,'guest','north_wild');
  const wild=f.runtime.worlds.get('north_wild'),town=f.runtime.worlds.get('frosthaven');
  function begin(){
    delete wild.flags.partyScenes.act1;
    f.runtime.tick(1/30);
    return wild._cinematic.id;
  }
  const ack=(who,id)=>f.runtime.receive(who,{kind:'cinematicDone',id});
  const id=begin(),events=f.messages.filter(m=>m.payload?.type==='cinematic'&&m.payload.id===id);
  assert.deepEqual(events.map(m=>m.to||'host').sort(),['guest','host']);
  assert.ok(events.every(m=>m.payload.worldId==='north_wild'&&m.payload.scene==='act1'));
  await ack('guest',id);await ack('guest',id);await ack('third',id);await ack('host',id+'-stale');
  const held=wild.time,running=town.time;
  f.runtime.tick(1/30);assert.equal(wild.time,held);assert.ok(town.time>running);
  assert.deepEqual([...wild._cinematic.pending],['host']);
  await ack('host',id);await ack('host',id);f.runtime.tick(1/30);
  assert.equal(wild._cinematic,null);assert.ok(wild.time>held);

  const interrupted=begin();await ack('host',interrupted);
  f.runtime.roster([{id:'host',connected:true},{id:'guest',connected:false},{id:'third',connected:true}]);
  f.runtime.tick(1/30);await ack('guest',interrupted);assert.equal(wild._cinematic,null);
  f.runtime.roster([{id:'host',connected:true},{id:'guest',connected:true},{id:'third',connected:true}]);
  const timeout=begin();await ack('host',timeout);await ack('guest',interrupted);
  f.runtime.tick(44);assert.equal(wild._cinematic.id,timeout);f.runtime.tick(1.1);
  assert.equal(wild._cinematic,null);
  const ends=f.messages.filter(m=>m.payload?.type==='cinematicEnd'&&m.payload.id===timeout);
  assert.deepEqual(ends.map(m=>m.to||'host').sort(),['guest','host']);
  await ack('guest',timeout);assert.equal(f.messages.filter(m=>m.payload?.type==='cinematicEnd'&&m.payload.id===timeout).length,2);
});

test('four worlds share the full Act I campaign, area-specific films, reward ledger and migrated saves',async()=>{
  const f=await session();
  await f.runtime.receive('third',{kind:'hero',hero:f.hero('Third','gravebinder')});
  await f.runtime.receive('fourth',{kind:'hero',hero:f.hero('Fourth','wildkeeper')});
  const town=f.runtime.worlds.get('frosthaven'),host=f.runtime.players.get('host');
  for(const p of f.runtime.players.values()){p.attr.vit=1000;p.computeStats();p.hp=p.stats.maxHp;}
  await travel(f,'guest','north_wild');
  await travel(f,'third','north_wild');await travel(f,'third','mines');
  await travel(f,'fourth','north_wild');await travel(f,'fourth','shardpeak_shrine');
  assert.equal(new Set([...f.runtime.players.values()].map(p=>p.worldId)).size,4);
  const wild=f.runtime.worlds.get('north_wild'),mines=f.runtime.worlds.get('mines');
  f.Game.coop.withWorld(wild,()=>{for(const m of wild.monsters.filter(m=>!m.dead&&!m.isBoss).slice(0,8))m.die(wild.players[0]);});
  assert.equal(town.quests.q7.state,'reward');
  async function quest(id,complete=false){
    const q=f.DATA.QUESTS.find(q=>q.id===id),giver=town.npcs.find(n=>n.id===q.giver);
    assert.ok(giver,'giver '+q.giver+' exists');Object.assign(host,{x:giver.x,y:giver.y,surfaceId:giver.surfaceId||0});
    await command(f,'host',{type:complete?'completeQuest':'acceptQuest',questId:id});
    assert.equal(f.messages.at(-1).payload.ok,true,(complete?'complete ':'accept ')+id);
  }
  await quest('q7',true);await quest('q8');
  for(const n of mines.npcs.filter(n=>n.survivor)){
    Object.assign(mines.players[0],{x:n.x,y:n.y,surfaceId:n.surfaceId||0});
    await command(f,'third',{type:'interact',targetId:n._coopId});
  }
  assert.equal(town.quests.q8.state,'reward');await quest('q8',true);
  assert.ok(!town._cinematic);
  const hostReplies=()=>f.messages.filter(m=>m.type==='local'&&m.payload.type==='questReceipt'&&m.payload.title==='Those Who Hid');
  assert.equal(f.saves.at(-1).campaign.quests.q8.state,'done');
  assert.equal(hostReplies().length,1);
  await quest('q8b');
  assert.equal(wild.monsters.filter(m=>m.beacon&&!m.dead).length,3,'accepting in town updates the occupied wilds');
  f.Game.coop.withWorld(wild,()=>{for(const m of wild.monsters.filter(m=>m.beacon&&!m.dead))m.die(wild.players[0]);});
  for(let i=0;i<20;i++)f.runtime.tick(1/30);
  assert.equal(wild._cinematic?.scene,'oathsworn');
  assert.deepEqual([...wild._cinematic.pending],['guest']);
  const held=wild.time,running=town.time;
  for(let i=0;i<8;i++)f.runtime.tick(1/30);
  assert.equal(wild.time,held);assert.ok(town.time>running);
  assert.ok(!wild.monsters.some(m=>m.def.oathBeacon),'guards wait for the last viewer');
  await f.runtime.receive('guest',{kind:'cinematicDone',id:wild._cinematic.id});
  f.runtime.tick(1/30);assert.ok(!wild._cinematic);
  const trio=wild.monsters.filter(m=>['barb_axe','barb_pole','barb_sword'].includes(m.defId)&&!m.dead);
  assert.equal(trio.length,3);
  for(const a of wild.map.frontier.anchors.beacons)assert.ok(trio.some(m=>
    m.def.family==='undead'&&m.def.oathBeacon===a.id&&m.x===a.x&&m.y===a.y));
  f.Game.coop.withWorld(wild,()=>trio.forEach(m=>m.die(wild.players[0])));
  assert.ok(town.flags.fn_temple_open);await quest('q8b',true);await quest('q9');
  await travel(f,'guest','shattered_temple');const temple=f.runtime.worlds.get('shattered_temple');
  await travel(f,'guest','arena_korvath');const arena=f.runtime.worlds.get('arena_korvath');
  const boss=arena.monsters.find(m=>m.defId==='korvath'),fighter=arena.players[0];
  f.Game.coop.withWorld(arena,()=>{fighter.x=boss.x+1;fighter.y=boss.y;boss.encounter.update(.01,fighter,arena.map);boss.takeDamage(1e8,fighter,{},'phys');});
  f.runtime.tick(1/30);
  assert.equal(boss.encounter.stage,'theft');
  for(let i=0;i<64&&!arena._cinematic;i++)f.runtime.tick(1/30);
  assert.equal(arena._cinematic?.scene,'theft');
  assert.deepEqual([...arena._cinematic.pending],['guest']);
  const paused=arena.time,other=town.time;
  for(let i=0;i<6;i++)f.runtime.tick(1/30);
  assert.equal(arena.time,paused);assert.ok(town.time>other);
  assert.ok(town.flags.choirTheft&&town.quests.q9.state==='active');
  await f.runtime.receive('guest',{kind:'cinematicDone',id:arena._cinematic.id});
  f.runtime.tick(1/30);
  assert.equal(boss.encounter.phase,1);
  f.Game.coop.withWorld(arena,()=>{boss.encounter.completeMechanic('Counter tested separately');boss.takeDamage(1e8,fighter,{},'phys');});
  assert.equal(town.quests.q9.state,'reward');await quest('q9',true);
  assert.ok(!town._cinematic&&!arena._cinematic);
  assert.ok(f.messages.some(m=>m.type==='local'&&m.payload.type==='questReceipt'&&m.payload.title==='The Oathbreaker'));
  assert.equal(town.quests.q9.coopRewarded.length,4);
  assert.ok(town.flags.coopComplete);const gold=[...f.runtime.players.values()].map(p=>p.gold);
  await command(f,'host',{type:'completeQuest',questId:'q9'});assert.equal(f.messages.at(-1).payload.ok,false);
  assert.deepEqual([...f.runtime.players.values()].map(p=>p.gold),gold);
  await f.runtime.checkpoint();const saved=structuredClone(f.saves.at(-1).campaign);delete saved.schemaVersion;
  assert.deepEqual(f.messages.filter(m=>m.payload?.type==='cinematic').map(m=>m.payload.scene),['act1','oathsworn','theft']);
  saved.flags.partyScenes={ledger:true};
  const restored=fixture();await restored.runtime.start({hostId:'resumed',hero:f.hero('Host'),campaign:saved});
  const history=restored.saves.at(-1).campaign.flags.partyScenes;
  assert.ok(history.act1&&history.oathsworn&&history.theft&&!history.act2,'unlocking the next caravan does not play that act');
  assert.equal(restored.runtime.players.get('resumed').worldId,'frosthaven');
  assert.equal(restored.runtime.worlds.get('frosthaven').quests.q9.coopRewarded.length,4);
  assert.ok(restored.saves.at(-1).campaign.schemaVersion===2);
});

test('admission during host transfer or boss combat never pauses another occupied world',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const host=f.runtime.players.get('host'),town=f.runtime.worlds.get('frosthaven'),wild=f.runtime.worlds.get('north_wild'),exit=town.map.exits.find(e=>e.target==='north_wild');
  Object.assign(host,{x:(exit.x0+exit.x1)/2,y:(exit.y0+exit.y1)/2});
  await command(f,'host',{type:'travel',zone:'north_wild'});const transfer=prepared(f,'host');
  let release;f.context.saveRecords=()=>new Promise(resolve=>release=resolve);
  const admission=f.runtime.receive('third',{kind:'hero',hero:f.hero('Third')});
  await new Promise(r=>setImmediate(r));const at=wild.time;
  for(let i=0;i<10;i++)f.runtime.tick(1/30);assert.ok(wild.time>at);assert.equal(host.worldId,'frosthaven');
  release();await admission;f.context.saveRecords=async()=>{};
  await f.runtime.receive('host',{kind:'worldReady',id:transfer.id,ok:true});assert.equal(host.worldId,'north_wild');
  const Monster=require('node:vm').runInContext('Monster',f.context),boss=f.Game.coop.withWorld(wild,()=>new Monster('korvath',host.x+5,host.y));wild.monsters.push(boss);boss.encounter.active=true;
  await f.runtime.receive('fourth',{kind:'hero',hero:f.hero('Fourth')});
  assert.equal(f.runtime.players.get('fourth').worldId,'frosthaven');assert.equal(f.runtime.players.size,4);
  const guest=f.runtime.players.get('guest');f.runtime.died(guest);
  await command(f,'guest',{type:'respawn'});await f.runtime.receive('guest',{kind:'worldReady',id:prepared(f,'guest').id,ok:true});
  assert.equal(guest.worldId,'frosthaven');assert.equal(guest.dead,false);assert.equal(host.worldId,'north_wild');
});

test('departed participants receive a saved quest reward once on readmission',async()=>{
  const f=await session(),town=f.runtime.worlds.get('frosthaven'),host=f.runtime.players.get('host'),guest=f.runtime.players.get('guest'),hero=f.hero('Guest','veilranger');
  f.runtime.trackParticipants();const gold=guest.gold;await f.runtime.depart('guest');
  town.quests.q7.state='reward';const q=f.DATA.QUESTS.find(q=>q.id==='q7'),giver=town.npcs.find(n=>n.id===q.giver);
  Object.assign(host,{x:giver.x,y:giver.y});await command(f,'host',{type:'completeQuest',questId:'q7'});assert.equal(f.messages.at(-1).payload.ok,true);
  await f.runtime.receive('returned',{kind:'hero',hero});const rewarded=f.runtime.players.get('returned').gold;assert.ok(rewarded>gold);
  await f.runtime.depart('returned');await f.runtime.receive('again',{kind:'hero',hero});assert.equal(f.runtime.players.get('again').gold,rewarded);
});

test('shared quest commits stage rewards while other areas keep combat and progression on save failure',async()=>{
  const f=await session();await travel(f,'guest','north_wild');
  const town=f.runtime.worlds.get('frosthaven'),wild=f.runtime.worlds.get('north_wild'),host=f.runtime.players.get('host'),guest=f.runtime.players.get('guest');
  guest.lvl=100;guest.computeStats();guest.hp=guest.stats.maxHp;guest.command=guest.path=null;
  f.runtime.trackParticipants();town.quests.q7.state='reward';const giver=town.npcs.find(n=>n.id===f.DATA.QUESTS.find(q=>q.id==='q7').giver);Object.assign(host,{x:giver.x,y:giver.y});
  const gold=guest.gold,enemy=wild.monsters.find(m=>!m.dead&&!m.isBoss);wild.monsters=[enemy];
  let reject;f.context.saveRecords=()=>new Promise((resolve,no)=>reject=no);
  const failed=command(f,'host',{type:'completeQuest',questId:'q7'});await new Promise(r=>setImmediate(r));
  assert.equal(guest.gold,gold,'uncommitted rewards are not live');assert.equal(wild.quests.q7.state,'reward');
  const at=wild.time;f.Game.coop.withWorld(wild,()=>enemy.die(guest));wild.flags.concurrentDiscovery=true;
  for(let i=0;i<15;i++)f.runtime.tick(1/30);assert.ok(wild.time>at);const hp=guest.hp,xp=guest.xp;
  reject(Error('Disk failure'));await failed;
  assert.equal(enemy.dead,true);assert.equal(guest.hp,hp);assert.equal(guest.xp,xp);assert.equal(guest.gold,gold);assert.ok(wild.flags.concurrentDiscovery);assert.equal(town.quests.q7.state,'reward');
  f.context.saveRecords=async()=>{};await f.runtime.retrySave();
  let release;f.context.saveRecords=()=>new Promise(resolve=>release=resolve);
  const success=command(f,'host',{type:'completeQuest',questId:'q7'});await new Promise(r=>setImmediate(r));
  assert.equal(guest.gold,gold);guest.hp-=7;const hurt=guest.hp;wild.flags.secondDiscovery=true;
  release();await success;
  assert.ok(guest.gold>gold);assert.equal(guest.hp,hurt,'committing rewards does not restore old health');assert.ok(wild.flags.secondDiscovery);assert.equal(wild.quests.q7.state,'done');
});

test('broken prop collision replicates within the session and a new host uses fresh terrain',async()=>{
  const f=await session();await travel(f,'guest','north_wild');const w=f.runtime.worlds.get('north_wild'),p=w.players[0],vm=require('node:vm'),R=vm.runInContext('CoopReplication',f.context),props=vm.runInContext('PropInteractions',f.context);
  const prop=w.map.props.find(pr=>pr.blocks&&(pr.surfaceId||0)===0&&!pr.footprint);assert.ok(prop);const index=(prop.x|0)+(prop.y|0)*w.map.w;w.map.walls[index]=0;w.map.blocked[index]=1;
  const before=f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,1,true,p._coopId));
  const display={...w,...Object.fromEntries(f.CoopCodec.groups.map(k=>[k,[]])),map:{...w.map,props:[],blocked:w.map.blocked.slice(),walls:w.map.walls.slice(),hazard:w.map.hazard.slice()}};
  f.CoopCodec.apply(display,before,p._coopId);assert.equal(display.map.blocked[index],1);
  f.Game.coop.withWorld(w,()=>props.freeTile(w.map,prop));
  const after=f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,2,false,p._coopId)),delta=R.diff(before,after);
  assert.equal(Object.keys(delta.terrainEdits).length,1);assert.equal(delta.terrain,undefined);
  f.CoopCodec.apply(display,R.merge(before,delta),p._coopId,delta);assert.equal(display.map.blocked[index],0);
  await f.runtime.checkpoint();const restored=fixture();await restored.runtime.start({hostId:'resumed',hero:f.hero('Host'),campaign:structuredClone(f.saves.at(-1).campaign)});
  const next=restored.runtime.worlds.get('north_wild').map,api=vm.runInContext('MapGen',restored.context),generated=api.generate('north_wild',next.layoutSeed);
  assert.notEqual(next.layoutSeed,w.map.layoutSeed);
  assert.deepEqual([...next.blocked],[...generated.blocked]);
});
