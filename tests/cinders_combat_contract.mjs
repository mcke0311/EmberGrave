import assert from 'node:assert/strict';
import vm from 'node:vm';
import {fixture} from './boss_fixture.mjs';

const f=fixture({dataSeed:518}),{Game:G,DATA:D,Monster,MapGen:M,BossEncounters:B}=f;
const base=M.generate('ash_wastes',518);
const ids=['ironhorn','brand_scribe','ash_jackal','gorewing','marrow_eel','pallbearer','kiln_beetle','gilt_dancer','crown_warden','kiln_tyrant','tithe_keeper','mask_weaver'];
const checks={n:0};
function ok(condition,label){assert.ok(condition,label);checks.n++;}
const profile=vm.runInContext('CindersCombat.profiles',f.ctx);
assert.deepEqual(Object.keys(profile).sort(),ids.slice().sort());
function scene(id,options={}){
 const {difficulty=0,range=5}=options;
 const p=new f.Player('Descent test','vanguard'),s=G.__bossTest.freshState(p,518);
 const z=({kiln_beetle:'cinder_bastion',gilt_dancer:'mask_court',crown_warden:'throne',kiln_tyrant:'cinder_bastion',tithe_keeper:'teeth_river',mask_weaver:'mask_court'})[id]||'ash_wastes';
 const map=s.map={...base,id:z,zone:D.ZONES[z],surfaceVersion:0,packAttacks:new Map()};
 for(const key of ['blocked','walls','elev','hazard'])map[key]=new Uint8Array(map.w*map.h);
 s.difficulty=difficulty;s.flags.opening={v:2,stage:'done'};G.__bossTest.setState(s);
 f.ctx.Math.random=f.U.rng(7331);
 p.x=65.5+range;p.y=65.5;p.hp=p.stats.maxHp=1e7;
 p.stats.dodge=p.stats.block=p.stats.thorns=0;p.tryBlock=()=>false;
 const m=new Monster(id,65.5,65.5,{packId:'host'});m.aggro=true;s.monsters=[m];
 const c=m.enemySkills;c.cooldown=0;
 const start=()=>{c.fight(p,map);return c.active;};
 const tick=dt=>{s.time+=dt;c.tick(dt,p,map);};
 const found=(id,zone=z)=>D.CAMPAIGN.record(s,{kind:'interact',zone,target:id});
 return {s,p,m,c,map,start,tick,found};
}
function companion(s,x,y,extra={}){
 const pet={x,y,radius:.35,hp:1e5,dead:false,hits:0,takeDamage(n){this.hits++;this.hp-=n;},...extra};
 s.minions.push(pet);return pet;
}
for(const id of ids){
 const {s,p,m,c,map,start,tick}=scene(id),spec=profile[id];
 const entry=D.SPRITE_MANIFEST.entries['actor.act5.'+id];
 ok(entry?.sequences.includes(spec.move)&&entry.sequences.length===5,id+' lacks a painted signature');
 const pose=()=>m.pose().ex.act5Animation;
 ok(pose()?.id==='idle',id+' idle');
 m.moving=true;ok(pose().id==='walk',id+' pursuit');m.moving=false;
 const a=start(),hp=p.hp;
 ok(a?.id===spec.move&&c.warning()===a.shapes[0],id+' first attack');
 const shapes=JSON.stringify(a.shapes),t=a.duration;
 for(let i=0;i<3;i++){
  ok(pose().id===spec.move&&pose().frame===i,id+' pose '+i);
  ok(pose().asset===entryName(id),id+' missing atlas');
  tick(t*.3334-(i===2?.001:0));
 }
 ok(p.hp===hp&&c.active.stage==='windup',id+' early damage');
 ok(JSON.stringify(a.shapes)===shapes,id+' moving telegraph');
 tick(9);
 ok(!c.active&&!c.warning()&&!m.jumpZ,id+' stuck cast');
 c.begin(p,null);
 ok(pose().id==='basic',id+' missing basic');
 c.cancel();
 for(const mode of ['stun','fear','freeze','death','travel','remove','hero death']){
  const e=scene(id);e.start();const before=e.p.hp;
  if(mode==='stun')e.m.stunT=1;
  if(mode==='fear')e.m.feared=e.s.time+1;
  if(mode==='freeze')e.m.frozen=e.s.time+1;
  if(mode==='death')e.m.dead=true;
  if(mode==='travel')e.s.map={...e.map};
  if(mode==='remove')e.s.monsters=[];
  if(mode==='hero death')e.p.dead=true;
  e.c.tick(4,e.p,e.s.map);
  ok(!e.c.active&&e.p.hp===before,id+' failed cancellation on '+mode);
 }
 G.__bossTest.setState(s);
 m.die(p);ok(pose()?.id==='death'&&pose().frame===0,id+' missing death pose');
 m.corpseT=9;ok(pose().frame===5,id+' unstable remains');
 m.corpseT=0;ok(!pose(),id+' consumed corpse');
 const blocked=scene(id);
 blocked.map.blocked[68+65*blocked.map.w]=1;
 blocked.start();ok(!blocked.c.active,id+' attacked through a wall');
 const harder=scene(id,{difficulty:2});
 ok(harder.m.hp>m.maxHp&&harder.m.def.dmgMult>1,id+' difficulty scaling');
}
function entryName(id){return 'actor.act5.'+id;}

// Whiff punishment, path truncation, travel immunity and narrow lane boundaries.
for(const dt of [1/120,1/30,.05,.2]){
 for(const id of ['ironhorn','ash_jackal']){
  const {p,s,m,c,start,tick}=scene(id),a=start();
  const pet=companion(s,p.x,p.y),air=companion(s,p.x,p.y,{groundImmune:true});
  p.y+=3;const before=p.hp;
  for(let elapsed=0;elapsed<a.beats[0].duration+1;elapsed+=dt)tick(dt);
  ok(pet.hits===1&&!air.hits&&p.hp===before,id+' swept overlap '+dt);
  ok(Math.abs(m.x-(65.5+a.lane.length))<.001&&!m.jumpZ,id+' travel endpoint '+dt);
 }
}
{
 const {p,c,start,tick}=scene('ironhorn');start();p.y+=3;tick(1.8);
 ok(c.active.exposed&&c.physicalMult()===1.35,'missed charge should expose the ram');
 p.hp=p.stats.maxHp*.4;p.mana=0;
 c.mon.takeDamage(1,p);
 ok(Math.abs(p.hp/p.stats.maxHp-.52)<1e-6&&Math.abs(p.mana/p.stats.maxMana-.24)<1e-6,'riposte did not restore resources');
 const health=p.hp;c.mon.takeDamage(1,p);
 ok(p.hp===health,'multiple hits farmed a single opening');
 tick(2);ok(c.physicalMult()===1,'permanent exposure');
 ok(scene('ironhorn',{range:1.5}).start().shapes[0].kind==='cone','ram has no melee counter');
}
{
 const {p,map,m,c,start,tick}=scene('ash_jackal');
 start();tick(.8);map.blocked[68+65*map.w]=1;tick(.35);
 ok(m.x<68&&p.hp===p.stats.maxHp&&c.active.stage==='recovery'&&!m.jumpZ,'leap crossed a new obstacle');
}
{
 const {s,p,m,c,start,tick}=scene('brand_scribe'),a=start();
 const outer=companion(s,p.x,p.y+2.25);
 tick(1.06);ok(outer.hits===1&&p.hp===p.stats.maxHp&&a.step===1,'closing brands left no center');
 tick(.88);ok(outer.hits===1&&p.hp<p.stats.maxHp,'second beat missed center');
 const stripe=c.active.shapes[0];ok(B.contains(stripe,p.x,p.y)&&!B.contains(stripe,outer.x,outer.y),'brand geometry');
}
{
 const {p,start,tick}=scene('gorewing'),a=start(),side=a.shapes[0];
 p.y+=Math.sign(side.angle)*3;
 tick(1.05);const hp=p.hp;
 ok(hp<p.stats.maxHp&&a.shapes[0].angle*side.angle<0,'missing second sweep');
 tick(.82);ok(p.hp===hp,'wrong wing repeated');
}
{
 const {p,start,tick}=scene('marrow_eel'),a=start(),hp=p.hp;
 ok(a.beats.length===3,'missing tooth');tick(.9);
 ok(p.hp===hp,'tooth arrived too early');tick(.55);
 ok(p.hp<hp,'middle tooth did not land');p.y+=4;
 ok(!B.contains(a.shapes[0],p.x,p.y),'last tooth followed target');
}
for(const breakChannel of [true,false]){
 const {p,s,m,c,start,tick}=scene('pallbearer');
 const hurt=(id,packId)=>{const o=new Monster(id,m.x+1,m.y+1,{packId});s.monsters.push(o);o.hp=10;return o;};
 const ally=hurt('marrow_eel','host'),other=hurt('marrow_eel','other'),rival=hurt('ironhorn','host');
 const a=start();ok(a.healing?.length===1&&a.healing[0]===ally,'procession crossed pack boundaries');
 if(breakChannel)m.takeDamage(7,p);tick(1.85);
 ok((ally.hp===10)===breakChannel&&other.hp===10&&rival.hp===10,'procession payment');
}
{
 const {s,m,p,start,tick}=scene('kiln_beetle');
 const pack=(packId,dy)=>new Monster('ash_jackal',p.x,p.y+dy,{packId});
 const caught=pack('host',1),far=pack('host',3),neighbor=pack('bystander',1);
 s.monsters.push(caught,far,neighbor);
 const a=start();p.y-=3;tick(a.duration-.01);
 ok(caught.hp===caught.maxHp,'early slag');
 tick(.02);
 ok(caught.hp<caught.maxHp&&p.hp===p.stats.maxHp,'baited slag missed or tracked hero');
 ok([far,neighbor,m].every(o=>o.hp===o.maxHp),'blast crossed a pack or radius');
}
for(const obstacle of [null,'wall','hero']){
 const {map,m,p,start,tick}=scene('gilt_dancer');
 const a=start(),x=m.x,turn=a.beats[1].pivot;
 p.y+=4;
 if(obstacle==='wall')map.blocked[(turn.x|0)+(turn.y|0)*map.w]=1;
 if(obstacle==='hero')Object.assign(p,turn);
 tick(a.duration+.05);
 if(obstacle)ok(a.stage==='recovery'&&m.x===x,'dancer crossed a blocked landing');
 else{
  ok(m.x===turn.x&&a.step===1&&a.shapes[0].kind==='cone','missed return strike');
  ok(p.hp===p.stats.maxHp,'second strike arrived without a tell');
  p.y-=4;tick(1);
  ok(p.hp<p.stats.maxHp,'original lane was not covered by the return strike');
 }
}
for(const mode of ['break','release','remove','distance']){
 const {s,m,p,start,tick}=scene('crown_warden');
 const ally=new Monster('gilt_dancer',m.x+1,m.y+1,{packId:'host'});
 const stranger=new Monster('brand_scribe',m.x+2,m.y+1,{packId:'guest'});s.monsters.push(ally,stranger);
 const dmg=o=>o.takeDamage(20,p,null,'fire'),full=dmg(ally),other=dmg(stranger),a=start();
 ok(dmg(ally)===full*.5&&dmg(stranger)===other,'edict leaked to a different pack');
 dmg(m);ok(!a.broken,'ranged hit broke the guard');
 if(mode==='break'){
  p.x=m.x+1;dmg(m);
  ok(a.broken&&a.exposed&&a.stage==='recovery','close hit did not break the guard');
  p.x+=4;tick(3);ok(p.hp===p.stats.maxHp,'broken edict still landed');
 }else if(mode==='remove')s.monsters=s.monsters.filter(o=>o!==m);
 else if(mode==='distance')ally.y+=9;
 else {tick(2.4);ok(p.hp<p.stats.maxHp,'unbroken edict did not land');}
 ok(dmg(ally)===full,'protection outlived its source');
}
{
 const {m,p,c,found}=scene('kiln_tyrant');
 ok(c.plan(p).length===3,'kiln at full pressure');
 found('forge_exhaust');ok(c.plan(p).length===2,'flue jammed');
 found('forge_intake');ok(c.plan(p).length===1,'furnace flooded');
 m.hp=m.maxHp*.4;c.casts=1;ok(c.plan(p).every(b=>b.shapes[0].kind==='cone'),'second kiln pattern');
}
for(const stolen of [false,true]){
 const {p,m,c,start,tick,found}=scene('tithe_keeper');
 if(stolen)found('tithe_book');
 m.hp-=800;const hp=m.hp,before=p.hp;
 start();tick(1.5);ok(p.hp===before,'eye was unsafe');
 tick(1);ok(p.hp<before&&(m.hp===hp)===stolen,'ledger drain');
 ok(c.plan(p)[0].shapes[0].kind==='line','no crossed chains');
}
for(const mirrors of [0,1,2]){
 const {s,m,p,c,start,tick,found}=scene('mask_weaver');
 if(mirrors>0)found('fear_glass');
 if(mirrors>1)found('mercy_glass');
 const a=start(),pet=companion(s,p.x,p.y);
 ok(a.shapes.length===3-mirrors,'reflections ignore sabotage');
 ok(a.shapes.every(b=>B.contains(b,p.x,p.y)),'beams fail to converge');
 tick(1.31);ok(pet.hits===1&&a.exposed,'overlapping beams hit repeatedly');
}
{
 const {s,map,p,m,c}=scene('marrow_eel');
 const rival=new Monster('ironhorn',m.x+3,m.y),ally=new Monster('pallbearer',m.x+2,m.y);
 s.monsters.push(rival,ally);
 ok(m.pickTarget(p)===rival&&m.hostileTargets().includes(rival)&&!m.hostileTargets().includes(ally),'rival selection');
 map.zone={...map.zone,infight:false};
 ok(m.pickTarget(p)===p&&!m.hostileTargets().includes(rival),'rival combat leaked into the court');
}
{
 const {s,m,p,start}=scene('gorewing');start();
 for(let i=1;i<=6;i++){
  const o=new Monster('gorewing',m.x,m.y+i*.3,{packId:'pack'+i});
  s.monsters.push(o);o.enemySkills.cooldown=0;o.enemySkills.fight(p,s.map);
 }
 ok(s.monsters.filter(o=>o.enemySkills.warning()).length===2,'too many simultaneous attacks');
}
{
 const {s,p,m,c}=scene('ash_jackal');
 const other=new Monster('gorewing',m.x-1,m.y);
 m.packId=other.packId='ash_wastes:pack:7:cinder_brood';s.monsters.push(other);
 p.lvl=D.MAX_LEVEL;p.hp=p.stats.maxHp*.1;p.mana=0;
 other.die(p);
 ok(p.hp===p.stats.maxHp*.1&&p.mana===0,'partial pack released a soul');
 m.die(p);
 ok(Math.abs(p.hp/p.stats.maxHp-.45)<1e-6&&Math.abs(p.mana/p.stats.maxMana-.70)<1e-6,'soul did not reach its hero');
 const hp=p.hp;c.releaseSoul(p);other.enemySkills.releaseSoul(p);
 ok(p.hp===hp,'duplicate soul in a chained death');
}
{
 const {s,p,m}=scene('ironhorn');
 m.packId='ash_wastes:pack:8:ash_legion';p.lvl=D.MAX_LEVEL;p.hp=1;p.mana=0;
 p.x=m.x+30;m.die(p);ok(p.hp===1&&!s.map.freedSouls?.size,'distant war replenished the hero');
}
// All three of the court memories are avoidable with ordinary footwork.
// The third attack uses one hit set, even at the common beam origin.
for(const sabotage of [false,true])for(const clean of [false,true]){
 const {s,p,m,e}=f.fresh('vethriss',518);e.active=true;e.phaseChange(2);e.completeMechanic();
 if(sabotage)for(const zone of ['cinder_bastion','teeth_river','mask_court'])
  for(const obj of D.STORY_OBJECTS[zone])D.CAMPAIGN.record(s,{kind:'interact',zone,target:obj.id});
 const x=p.x,y=p.y,hp=p.hp;
 e.start('dominion',p);
 ok(e.attack.shapes[0].radius===(sabotage?2:2.7),'cold iron did not carry to throne');
 p.y+=3;f.tick(s,1.7);
 ok(e.attack.id==='tribute'&&e.attack.shapes[0].inner===(sabotage?3:2),'ferry price lost');
 p.y=y;f.tick(s,1.6);
 ok(e.attack.id==='masque'&&e.attack.shapes.length===(sabotage?1:3),'masks lost');
 if(clean){p.x=x;p.y=y+2;}
 const pet=companion(s,x,y);f.tick(s,1.8);
 ok(pet.hits===1,'mask overlap');
 ok((p.hp===hp)===clean&&e.stage==='recovery'&&(e.damageMultiplier()>1)===clean,'incorrect final counter');
}
console.log('PASS',checks.n,'Cinders combat, warning, animation, counterplay and finale checks');
