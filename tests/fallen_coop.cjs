// Host transactions, guest travel, split-party objective credit and retry.
const assert=require('node:assert/strict');
const {fixture}=require('./coop_runtime_fixture.cjs');
(async()=>{
 const f=fixture(),{runtime:r,Game:G}=f,hero=f.hero('Captain');
 await r.start({hostId:'host',hero,seed:123,campaign:{id:'fallen',ownerHeroId:hero.id,seed:123,flags:{},shrines:['frosthaven','khalcamp'],quests:{q12:{state:'done'},q14:{state:'done'},q15:{state:'reward'}}}});
 const scout=f.hero('Scout','veilranger');
 await r.receive('guest',{kind:'hero',hero:scout});
 const guest=r.players.get('guest');guest.attr.vit=1000;guest.computeStats();guest.hp=guest.stats.maxHp;
 const world=id=>r.worlds.get(r.players.get(id).worldId);
 async function cmd(id,c){
   const p=r.players.get(id);p.testSeq=(p.testSeq||0)+1;
   const at=f.messages.length;
   await r.receive(id,{kind:'command',seq:p.testSeq,worldId:p.worldId,generation:p.travelGeneration,command:c});
   const out=f.messages.slice(at).map(m=>m.payload).filter(Boolean);
   const fail=out.find(m=>m.ok===false);assert.ok(!fail,JSON.stringify([c,fail]));
   const ticket=out.find(m=>m.kind==='prepareWorld');
   if(ticket)await r.receive(id,{kind:'worldReady',id:ticket.id,ok:true});
 }
 function at(id,o){assert(o);Object.assign(r.players.get(id),{x:o.x,y:o.y,surfaceId:o.surfaceId||0});}
 async function travel(id,zone,shrine=false){
   const w=world(id),e=w.map.exits.find(o=>o.target===zone);
   at(id,shrine?w.map.props.find(o=>o.interact==='shrine'):{x:(e.x0+e.x1)/2,y:(e.y0+e.y1)/2});
   await cmd(id,{type:'travel',zone,via:shrine?'shrine':'exit'});
   assert.equal(world(id).map.id,zone);
   await f.skipArrival(zone);
 }
 async function quest(questId,type){
   at('host',world('host').npcs.find(n=>n.id==='edran'));
   await cmd('host',{type,questId});
   assert.equal(world('host').quests[questId].state,type==='acceptQuest'?'active':'done');
 }
 async function use(storyId){
   const w=world('guest'),o=[...w.map.props,...w.npcs].find(n=>n.storyId===storyId);
   at('guest',o);await cmd('guest',{type:'interact',targetId:o._coopId});
   for(let i=0;i<20;i++){r.tick(.04);await new Promise(res=>setImmediate(res));}
   await new Promise(res=>setTimeout(res,10));
   if(storyId==='hell_portal'){
     const ticket=f.messages.findLast(m=>m.to==='guest'&&m.payload?.kind==='prepareWorld'&&m.payload.zone==='hellgate');
     assert(ticket,JSON.stringify(f.messages.slice(-6).map(m=>[m.payload?.kind,m.payload?.message])));
     await r.receive('guest',{kind:'worldReady',id:ticket.payload.id,ok:true});
   }
   if(storyId!=='hell_portal')assert(f.DATA.CAMPAIGN.found(w,w.map.id,storyId),storyId);
 }
 function clear(){
   const w=world('guest');G.coop.withWorld(w,()=>{for(const m of [...w.monsters])if(m.guardGroup)m.die(w.players[0]);});
 }
 async function boss(id,parent){
   await travel('guest','arena_'+id);
   const w=world('guest'),p=r.players.get('guest'),m=w.monsters.find(m=>m.defId===id);
   r.died(p);await cmd('guest',{type:'retryArena'});assert(!p.dead);
   G.coop.withWorld(w,()=>{
     p.x=m.x+1;p.y=m.y;
     m.encounter.update(.01,p,w.map);
     assert(m.encounter.active);
     for(let j=0;j<=m.def.phases.length&&!m.dead;j++){
       m.takeDamage(1e8,p,{},'phys');if(!m.dead)m.encounter.update(.01,p,w.map);
     }
     assert(m.dead);
   });
   if(parent)await travel('guest',parent);
 }
 await travel('host','khalcamp',true);
 await quest('q15','completeQuest');await quest('q16','acceptQuest');await quest('opt_cathedral_1','acceptQuest');
 await travel('guest','cathedral1',true);
 const nave=world('guest'),caster=nave.monsters.find(m=>m.defId==='hollow_knight');
 G.coop.withWorld(nave,()=>{
   const p=nave.players[0];p.x=caster.x+1;p.y=caster.y;caster.enemySkills.cooldowns.cleave=0;
   assert(caster.enemySkills.start('cleave',p));
   const snap=f.CoopCodec.snapshot(nave,1,1,true);
   assert.equal(snap.groups.monsters.find(m=>m._coopId===caster._coopId).cathedralCast.shape.kind,'cone');
 });
 for(const id of ['nave','bastion','karrhal','cinderwatch']){
   at('guest',nave.map.cathedral.rooms.find(n=>n.id===id));r.tick(.05);
   assert(nave.flags.campaign['site:road_'+id]);
 }
 await travel('guest','cathedral_cinderwatch');clear();
 await use('cinder_roll');await use('cinder_memorial');await quest('opt_cathedral_1','completeQuest');
 await use('cinder_oath');await travel('guest','cathedral1');
 await r.depart('guest');await r.receive('guest',{kind:'hero',hero:scout});
 await travel('guest','cathedral1',true);
 assert(f.DATA.CAMPAIGN.found(world('guest'),'cathedral_cinderwatch','cinder_oath'));
 assert(f.DATA.CAMPAIGN.found(world('guest'),'cathedral1','trapped_soul_0'));
 for(let i=1;i<3;i++)await use('trapped_soul_'+i);
 await boss('empty_archangel','cathedral1');await quest('q16','completeQuest');await quest('q17','acceptQuest');
 await quest('opt_cathedral_2','acceptQuest');
 await travel('guest','cathedral2');clear();
 for(let i=0;i<3;i++){await use('quieting_seal_'+i);await use('sword_piece_'+i);}
 await travel('guest','cathedral_bastion');clear();
 await use('bastion_bell');await use('bastion_beacon');await quest('opt_cathedral_2','completeQuest');
 await use('bastion_oath');await travel('guest','cathedral2');
 await boss('malthoron');await use('hell_portal');
 assert.equal(world('guest').map.id,'hellgate');
 await f.skipArrival('hellgate');
 assert.deepEqual(f.messages.filter(m=>m.payload?.type==='cinematic').map(m=>m.payload.scene),['act4','act5']);
 await r.checkpoint();
 const saved=structuredClone(f.saves.at(-1).campaign);
 for(const id of ['q17','opt_cathedral_1','opt_cathedral_2'])assert.equal(saved.quests[id].coopRewarded.length,2);
 const resumed=fixture();await resumed.runtime.start({hostId:'host',hero,campaign:saved,seed:902});
 assert.equal(resumed.runtime.worlds.get('frosthaven').quests.q17.state,'done');
 assert.ok(['act1','act2','act3','act4','act5'].every(id=>resumed.saves.at(-1).campaign.flags.partyScenes[id]));
 console.log('PASS Act III handoff to Act V, replicated warning, both memories, boss retries, shared rewards and reload');
})().catch(e=>{console.error(e);process.exitCode=1;});
