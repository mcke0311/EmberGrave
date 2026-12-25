'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {fixture}=require('./coop_runtime_fixture.cjs');
async function party(configure){
  const f=fixture(),{runtime:r}=f,hero=f.hero('Host');
  const campaign={ownerHeroId:hero.id,seed:321,flags:{roadVersion:1,cathedralVersion:1},quests:{q10:{state:'done'},q11:{state:'active'},
    q14:{state:'done'},q15:{state:'done'},q16:{state:'done'}},
    shrines:['frosthaven','marshcamp','weeping_marsh','desert_wastes','cathedral_cinderwatch']};
  configure?.(campaign);
  await r.start({hostId:'host',hero,seed:1234,campaign});
  await r.receive('guest',{kind:'hero',hero:f.hero('Guest','veilranger')});
  const heroOf=id=>r.players.get(id),world=id=>r.worlds.get(heroOf(id).worldId);
  const last=(id,kind)=>f.messages.filter(m=>(m.to===id||id==='host'&&m.type==='local')&&m.payload?.kind===kind).at(-1)?.payload;
  const send=async(id,command,ok=true)=>{
    const p=heroOf(id),seq=p.testSeq=(p.testSeq||0)+1;
    await r.receive(id,{kind:'command',seq,worldId:p.worldId,generation:p.travelGeneration,command});
    const ack=last(id,'ack');
    assert.equal(ack?.seq,seq);assert.equal(ack?.ok,ok,JSON.stringify({command,ack}));return ack;
  };
  const move=(id,o)=>Object.assign(heroOf(id),{x:o.x,y:o.y,surfaceId:o.surfaceId??0,path:null,command:null});
  const arrive=async(id,zone)=>{
    const m=last(id,'prepareWorld');assert.equal(m?.zone,zone);
    await r.receive(id,{kind:'worldReady',id:m.id,ok:true});assert.equal(heroOf(id).worldId,zone);
  };
  const travel=async(id,zone)=>{
    const w=world(id),stone=w.map.props.find(o=>o.interact==='shrine');
    move(id,stone);await send(id,{type:'travel',zone,via:'shrine'});await arrive(id,zone);return world(id);
  };
  const act=(id,post,action,extra={},ok=true)=>send(id,{type:'regionAction',targetId:post._coopId,action,...extra},ok);
  return {...f,r,world,heroOf,last,send,move,arrive,travel,act,R:vm.runInContext('Regions',f.context)};
}
test('a guest defends the landing and the host meets Nell in another area',async()=>{
  const f=await party(),{r,travel,move,act,send,heroOf,arrive}=f;
  const town=await travel('host','marshcamp'),w=await travel('guest','weeping_marsh'),post=w.map.region.posts[0];
  const p=heroOf('guest');
  await act('guest',post,'ferry',{},false);
  move('guest',post);await send('guest',{type:'interact',targetId:post._coopId});
  assert.ok(f.messages.some(m=>m.to==='guest'&&m.payload?.type==='panel'&&m.payload.id===post._coopId));
  await act('guest',post,'ferry');await act('guest',post,'ferry',{},false);
  const snap=()=>f.Game.coop.withWorld(w,()=>f.CoopCodec.snapshot(w,1,1,true));
  assert.equal(snap().campaign.ferryProgress.stage,1);
  w.monsters=w.map.region.defense.remaining.slice();
  for(let stage of [1,2]){
    const d=w.map.region.defense;assert.equal(d.stage,stage);
    for(const m of d.remaining){m.dead=true;m.hp=0;m.corpseT=0;}
    for(let i=0;i<121;i++){p.invulnT=10;r.tick(1/30);}
  }
  assert.equal(w.flags.regions.weeping_marsh.done,true);
  assert.equal(snap().campaign.ferryProgress,null);
  assert.equal(town.npcs.filter(n=>n.ferryId==='weeping_marsh').length,1);
  assert.equal(town.map.regionBonus.incoming,3);
  assert.ok(w.ground.some(g=>g.cacheDrop&&g.item));
  await act('guest',post,'travel',{},false);
  f.DATA.CAMPAIGN.markSite(w,'road_hamlet');
  await act('guest',post,'travel');await arrive('guest','drowned_crypt');
  assert.equal(heroOf('host').worldId,'marshcamp');
  assert.ok(!f.DATA.ROADS.cleared(w,'bell'));
  await r.checkpoint();const saved=f.saves.at(-1).campaign;
  assert.ok(saved.areas.weeping_marsh.ground.some(g=>g.item&&g.cacheDrop));
  assert.ok(saved.flags.regions.weeping_marsh.done);
});
test('shared alignment teleports just the visitor and pays once',async()=>{
  const f=await party(),{travel,move,act,heroOf}=f;
  const w=await travel('host','desert_wastes');await travel('guest','desert_wastes');
  const [a,b]=w.map.region.posts;
  move('host',a);move('guest',a);const goal=f.R.puzzle(w).goal;
  await act('guest',a,'align',{dials:[9]},false);
  await act('guest',a,'align',{dials:goal});
  assert.equal(w.map.regionBonus.outgoing,3);
  await act('guest',a,'cross');
  assert.ok(Math.hypot(heroOf('guest').x-b.x,heroOf('guest').y-b.y)<6);
  assert.equal(heroOf('host').x,a.x);
  const n=w.ground.length;assert.ok(n>0);
  await act('host',a,'cross');assert.equal(w.ground.length,n);
});
test('a guest recovers the memories, only the host can commit the shared vow',async()=>{
  const f=await party(),{travel,send,move,act}=f;
  const w=await travel('host','cathedral_cinderwatch');await travel('guest','cathedral_cinderwatch');
  for(const o of w.map.region.posts){
    move('guest',o);await send('guest',{type:'interact',targetId:o._coopId});
  }
  const post=w.map.region.posts[1];move('host',post);
  assert.equal(f.R.entry(w).heard,3);
  await act('guest',post,'vow',{choice:'defiance'},false);
  await act('host',post,'vow',{choice:'shelter'});
  await act('host',post,'vow',{choice:'defiance'},false);
  assert.equal(w.map.regionBonus.incoming,4);
  assert.ok(!w.monsters.some(m=>m.guardGroup==='cinder_flank'&&!m.dead));
  assert.equal(f.DATA.ROADS.cleared(w,'cinder_flank'),false);
  assert.equal(f.DATA.ROADS.alternate(w,'cinder_flank'),true);
});


test('area introductions are acknowledged individually, another area stays live',async()=>{
  const f=await party(c=>{
    c.quests={q9:{state:'done'},q10:{state:'offered'}};
    c.shrines=['frosthaven','marshcamp'];
  });
  const {r,travel,world}=f,w=await travel('guest','marshcamp'),town=world('host');
  r.tick(.04);
  const id=w._cinematic.id;
  assert.equal(w._cinematic.scene,'act2');
  assert.deepEqual([...w._cinematic.pending],['guest']);
  const t=town.time,t2=w.time;
  r.tick(.04);assert.ok(town.time>t);assert.equal(w.time,t2);
  await travel('host','marshcamp');
  assert.deepEqual([...w._cinematic.pending],['guest','host']);
  await r.receive('guest',{kind:'cinematicDone',id});r.tick(.04);
  assert.equal(w.time,t2);
  await r.receive('host',{kind:'cinematicDone',id});r.tick(.04);
  assert.ok(!w._cinematic);assert.ok(w.time>t2);
  await r.checkpoint();
  assert.equal(f.saves.at(-1).campaign.flags.partyScenes.act2,true);
});
test('old films migrate without suppressing the first cathedral visit when q16 is active',async()=>{
  const f=await party(c=>{
    c.flags.partyScenes={dig:true,ilyan:true};
    c.quests={q15:{state:'done'},q16:{state:'active'}};
    c.shrines=['frosthaven','marshcamp','khalcamp','cathedral1'];
  });
  const {r,travel}=f;
  assert.deepEqual(f.saves.at(-1).campaign.flags.partyScenes,{act1:true,oathsworn:true,theft:true,act2:true,act3:true});
  const w=await travel('guest','cathedral1');
  r.tick(.04);
  assert.equal(w._cinematic?.scene,'act4');
  await r.receive('guest',{kind:'cinematicDone',id:w._cinematic.id});
  assert.ok(!w._cinematic);
});
test('a rescue is retried after a failed save without interrupting gameplay',async()=>{
  const f=await party(c=>{c.quests={q12:{state:'done'},q13:{state:'done'},q14:{state:'active'}};c.shrines.push('sand_tombs');});
  const {r,travel,send,move}=f,w=await travel('guest','sand_tombs');
  f.Game.coop.withWorld(w,()=>{
    for(const guard of w.monsters.filter(m=>m.guardGroup==='prison'))guard.die(w.players[0]);
  });
  assert.ok(f.DATA.ROADS.cleared(w,'prison'));
  const scholar=w.npcs.find(n=>n.storyId==='imprisoned_scholar');
  assert.ok(scholar?._coopId);
  move('guest',scholar);
  const cmd={type:'interact',targetId:scholar._coopId};
  const save=f.context.saveRecords;
  f.context.saveRecords=()=>{throw Error('Storage full');};
  await send('guest',cmd,false);
  assert.ok(!w._cinematic);
  assert.ok(w.npcs.some(n=>n.storyId==='imprisoned_scholar'));
  assert.ok(!f.DATA.CAMPAIGN.found(w,'sand_tombs','imprisoned_scholar'));
  f.context.saveRecords=save;await r.retrySave();
  await send('guest',cmd);
  assert.ok(!w._cinematic&&f.DATA.CAMPAIGN.found(w,'sand_tombs','imprisoned_scholar'));
  assert.ok(!f.messages.some(m=>m.payload?.type==='cinematic'));
});
