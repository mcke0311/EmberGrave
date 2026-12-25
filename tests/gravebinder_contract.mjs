import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import {CS, D, G, Monster, ctx, equip, fresh} from './unique_fixture.mjs';

vm.runInContext(fs.readFileSync(new URL('../js/act2_enemy_combat.js',import.meta.url),'utf8'),ctx);
const golem='gravebinder_0_2', pact='gravebinder_0_3', spear='gravebinder_0_5';
const whispers='gravebinder_1_4', harvest='gravebinder_1_6', reap='gravebinder_1_7';
const layers=vm.runInContext('TerrainLayers',ctx);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} differs from ${b}`);
const mean=([lo,hi])=>(lo+hi)/2;
function arena(skills={},lvl=60) {
  const {p,state}=fresh('gravebinder');
  state.monsters=[];p.lvl=lvl;p.skills=skills;p.skillPerks={};p.equip={};
  p.computeStats();p.mana=p.stats.maxMana;p.hp=p.stats.maxHp/2;
  return {p,state};
}
function foe(x,y=10,surfaceId=0) {
  const m=new Monster('frost_risen',x,y);
  m.def={...m.def,armor:0,resAll:0};m.surfaceId=surfaceId;m.stunT=99;
  m.maxHp=m.hp=1000;G.state.monsters.push(m);
  return m;
}
function corpse(x=11,y=10) {
  G.spawnCorpse(x,y,12);
  return G.state.monsters.at(-1);
}
function grave(x=12,y=10) {
  const prop={type:'grave',x,y,surfaceId:0,searchable:true,interact:'search_remains'};
  G.state.map.props.push(prop);
  return prop;
}
function cast(p,id,aim) {
  const {state}=G;
  assert.ok(layers.scope(state.map,p,()=>p.performSkill(id,null,aim)),id);
  G.__uniqueTest.flush(state.time+1/p.stats.castRate*.61);
}
function raise(p,id,aim=corpse()) {
  cast(p,id,aim);
  return G.state.minions.findLast(m=>!m.dead && m.sourceSkill===id);
}
function pick(p,id,tier,index) {
  assert.ok(p.chooseSkillPerk(id,tier,D.SKILL_PERKS[id][tier][index].id));
}

test('the three trees have unique positions, connected prerequisites and stable Bone Spear gear',()=>{
  const skills=Object.values(D.SKILLS).filter(s=>s.cls==='gravebinder');
  assert.deepEqual([0,1,2].map(i=>skills.filter(s=>s.tree===i).length),[9,10,9]);
  assert.equal(new Set(skills.map(s=>[s.tree,...s.pos].join('/'))).size,skills.length);
  for(const sk of skills){
    if(sk.prereq)assert.equal(D.SKILLS[sk.prereq].tree,sk.tree);
    else assert.equal(sk.reqLvl,1);
  }
  for(const [id,tree,level,pre] of [
    [spear,2,14,'gravebinder_2_2'],['raise_reaper',0,24,pact],
    ['aether_reliquary',0,6,'raise_dead'],['soul_rend',1,1,undefined],['death_knell',1,14,'soul_rend']
  ]){
    const sk=D.SKILLS[id];
    assert.deepEqual([sk.tree,sk.reqLvl,sk.prereq],[tree,level,pre]);
  }
  const {p}=arena({[spear]:5,raise_reaper:1});
  assert.equal(p.canBindSkill(spear),true);
  p.equip.head={affixes:[{stat:'skillTree_gravebinder_0',val:1},{stat:'skillTree_gravebinder_2',val:2}]};
  p.computeStats();
  assert.equal(p.effRank(spear),7);assert.equal(p.effRank('raise_reaper'),2);
  pick(p,spear,5,0);
  const before=p.resolveSkill(spear).dmg(7);
  equip(p,'u_gen_18_12');
  const after=p.resolveSkill(spear).dmg(7);
  after.forEach((v,i)=>near(v,before[i]*1.45));
  cast(p,spear,{x:15,y:10});
  assert.equal(G.state.projectiles[0].sourceSkill,spear);
});

test('Aether Reliquary scales per rank and sustains actual companion upkeep',()=>{
  const {p,state}=arena({raise_dead:1,raise_plaguemage:1},6);
  const start=p.stats.maxMana;
  for(const rank of [1,2,5,10]){
    p.skills.aether_reliquary=rank;p.computeStats();
    assert.equal(p.stats.maxMana,start+12*rank);
    near(p.stats.manaRegen,1+(start+12*rank)*.01*(1+.2*rank));
  }
  assert.equal(p.canBindSkill('aether_reliquary'),false);
  assert.equal(p.performSkill('aether_reliquary',null,p),false);
  pick(p,'aether_reliquary',5,0);pick(p,'aether_reliquary',10,1);
  assert.equal(p.stats.maxMana,start+120+25);
  near(p.stats.manaRegen,1+p.stats.maxMana*.01*3.6);
  raise(p,'raise_dead');raise(p,'raise_plaguemage');
  near(p.companionUpkeep(),2);
  const mana=p.mana;
  p.update(.25);
  near(p.mana,mana+.25*(p.stats.manaRegen-2));
  assert.ok(G.coop.respec(p));
  assert.equal(p.stats.maxMana,start);assert.equal(state.minions.length,0);
});

test('the opening warrior keeps its starting stats through level five',()=>{
  const {p}=arena({raise_dead:1},1);
  const m=raise(p,'raise_dead');
  for(let level=1;level<=5;level++){
    assert.equal(m.maxHp,172);assert.deepEqual([...m.dmg],[12,24]);
    p.gainXp(D.xpForLevel(level));
  }
  assert.equal(m.maxHp,220);assert.deepEqual([...m.dmg],[14,26]);
});

test('a level-up during the raising animation applies once to the new warrior',()=>{
  const {p,state}=arena({raise_dead:1},11);
  const before=CS.preview(p,'raise_dead').parts[0];
  assert.match(before.label,/460 max life/);
  assert.ok(p.performSkill('raise_dead',null,corpse()));
  assert.equal(state.minions.length,0);
  p.gainXp(D.xpForLevel(11));
  G.__uniqueTest.flush(1);
  const [warrior]=state.minions;
  assert.equal(warrior.maxHp,508);assert.equal(warrior.hp,508);
  assert.deepEqual([...warrior.dmg],[23,35]);
  assert.match(CS.preview(p,'raise_dead').parts[0].label,/508 max life/);
});

test('graves and bodies yield the same level-scaled skeletons, with bonuses applied once',()=>{
  for(const level of [12,60])for(const id of ['raise_dead','raise_plaguemage'])for(const rank of [1,5,10]){
    const {p}=arena({[id]:rank,[pact]:2},level);
    const mage=id==='raise_plaguemage';
    const [life,attack]=(mage?{12:[210,7],60:[450,23]}:{12:[336,11],60:[720,35]})[level];
    const hp=life+(mage?56+20*rank:144+28*rank);
    const dmg=(mage?[4+2*rank,10+4*rank]:[8+4*rank,16+8*rank]).map(n=>n+attack);
    const preview=CS.preview(p,id).parts[0].hit.phys;
    const stone=grave(),body=corpse();
    const a=raise(p,id,body);
    assert.ok(body.exploded);assert.ok(!stone.corpseConsumed);
    p.mana=p.stats.maxMana;
    const b=raise(p,id,stone);
    assert.ok(stone.corpseConsumed);
    for(const m of [a,b]){
      assert.equal(m.maxHp,Math.floor(hp*1.2));assert.deepEqual([...m.dmg],dmg);
      near(m.dmgRoll(),mean(preview));near(m.dmgRoll(),mean(dmg)*1.12);
      assert.ok(!m.empowered && !m.tint && !m.name.includes('Empowered'));
    }
    assert.deepEqual(a.spriteOpts,b.spriteOpts);
    assert.equal(p.performSkill(id,null,stone),false,'each source is spent once');
  }
});

test('rank-one summons withstand a run of ordinary hits in the Weeping Marsh',()=>{
  for(const [id,life,hits] of [['raise_dead',508,8],['raise_plaguemage',286,5],[golem,676,11]]){
    const {p,state}=arena({[id]:1},12);
    Object.assign(state.map,{id:'weeping_marsh',zone:D.ZONES.weeping_marsh,act2:{}});
    const m=raise(p,id);
    const attacker=new Monster('drowned_dead',m.x+.5,m.y);state.monsters.push(attacker);
    assert.equal(m.maxHp,life);
    // The fixture rolls the midpoint of the actual Act II melee range.
    for(let i=1;i<=hits;i++){
      attacker.act2Combat.melee(m);attacker.act2Combat.pending.release();
      assert.equal(m.dead,i===hits,id+' on hit '+i);
    }
  }
});

test('the swing is part of the displayed undead attack interval, including Frenzied Bond',()=>{
  for(const rank of [1,10])for(const fps of [30,60]){
    const {p,state}=arena({raise_dead:rank},24);
    if(rank===10)pick(p,'raise_dead',10,1);
    const m=raise(p,'raise_dead'),target=foe(m.x+.75,m.y);
    target.hp=target.maxHp=10000;
    const start=state.time,attacks=[];
    target.takeDamage=(damage,source)=>{
      assert.equal(source,m);attacks.push(state.time-start);return damage;
    };
    for(let frame=1;frame<=4*fps;frame++){
      const now=start+frame/fps;
      G.__uniqueTest.flush(now);state.time=now;
      m.update(1/fps,p,state.map);
    }
    assert.equal(attacks.length,rank===10?5:4);
    for(let i=1;i<attacks.length;i++){
      const interval=attacks[i]-attacks[i-1];
      assert.ok(Math.abs(interval-1/m.atkRate)<=1/fps+1e-7);
    }
  }
});

test('level-ups grow living bonecraft without healing, copying new gear or changing upkeep',()=>{
  const {p}=arena({raise_dead:5,[golem]:1},11);
  pick(p,'raise_dead',5,2); // Stalwart Bond
  p.equip.head={affixes:[{stat:'minionHpPct',val:20}]};p.computeStats();
  const warrior=raise(p,'raise_dead');
  corpse(11);corpse(12);const tank=raise(p,golem,corpse(13));
  assert.equal(tank.stitches,3);
  const old=p.resolveSkill('raise_dead');
  for(const m of [warrior,tank])m.hp=m.maxHp*.4;
  p.equip={};p.computeStats();
  p.gainXp(D.xpForLevel(11));
  assert.equal(p.lvl,12);near(p.companionUpkeep(),6);
  assert.equal(warrior.maxHp,Math.floor((144+28*5+336)*1.25*1.2));
  assert.equal(tank.maxHp,Math.floor((676+80)*1.2));
  for(const m of [warrior,tank])near(m.hp,m.maxHp*.4);
  assert.deepEqual([...tank.dmg],[33,43]);assert.equal(tank.slamDmg,tank.dmg);
  assert.deepEqual([...warrior.dmg],[39,67]);
  assert.equal(old.minionStats(5).hp,(144+28*5+288)*1.25);
  assert.equal(p.resolveSkill('raise_dead').minionStats(5).hp,(144+28*5+336)*1.25);
  near(mean(CS.preview(p,golem).parts[1].hit.phys),tank.dmgRoll());
  assert.equal(raise(p,'raise_dead').maxHp,(144+28*5+336)*1.25);
});

test('wounded undead mend between packs, reset on damage and never revive',()=>{
  const {p,state}=arena({raise_reaper:1},24);
  const r=raise(p,'raise_reaper');
  assert.equal(r.maxHp,710);assert.deepEqual([...r.dmg],[41,53]);
  const tick=(elapsed,dt=.25)=>{state.time+=elapsed;r.update(dt,p,state.map);};
  r.takeDamage(200);const hurt=r.hp;
  tick(2.75);near(r.hp,hurt+.25);
  tick(.25);near(r.hp,hurt+.25+r.maxHp*.01);
  r.takeDamage(5);const again=r.hp;
  tick(.25);near(r.hp,again+.25);
  r.hp=r.maxHp-1;tick(3);near(r.hp,r.maxHp);
  r.takeDamage(r.maxHp);tick(5);assert.ok(r.dead);near(r.hp,0);
});

test('aim chooses the nearest usable remains and the golem still grows with stitches',()=>{
  const {p}=arena({raise_dead:1,[golem]:1});
  const stone=grave(),body=corpse(13),distant=corpse(20);
  const w=raise(p,'raise_dead',stone);
  assert.equal(w.x,stone.x);assert.ok(!body.exploded && stone.corpseConsumed);
  const g=raise(p,golem,body),hp=g.maxHp,damage=g.dmgRoll();
  assert.equal(g.stitches,1);assert.ok(body.exploded);
  grave(11);corpse(12);
  assert.equal(raise(p,golem,p),g);assert.equal(g.stitches,3);
  assert.ok(g.maxHp>hp && g.dmgRoll()>damage);
  assert.equal(p.performSkill('raise_dead',null,distant),false);assert.ok(!distant.exploded);
});

test('Marrow Pact and a saved Bone Spines choice grant life and damage without retaliation',()=>{
  const {p}=arena({raise_dead:1,[pact]:5},14);
  near(p.stats.minionHpPct,50);near(p.stats.minionDmgPct,30);
  p.skillPerks={[pact]:{5:'gravebinder_0_3_r5_2'}};p.computeStats();
  near(p.stats.minionHpPct,60);near(p.stats.minionDmgPct,36);
  near(p.stats.minionThorns,0);
  const m=raise(p,'raise_dead'),attacker=foe(11.5);
  assert.equal(m.maxHp,Math.floor(524*1.6));near(m.dmgRoll(),30*1.36);
  m.takeDamage(10,attacker);near(attacker.hp,1000);
  p.skills[pact]=6;p.computeStats();near(m.dmgRoll(),30*1.42);
  assert.doesNotMatch(p.resolveSkill(pact).desc(6),/attacker|thorn/i);
});

test('a Reaper consumes a body, cleaves the front arc and carries Poisoned Bones',()=>{
  const {p,state}=arena({raise_reaper:1,[pact]:10});
  pick(p,pact,10,0);
  const mana=p.mana;
  assert.equal(p.performSkill('raise_reaper',null,p),false);near(p.mana,mana);
  const r=raise(p,'raise_reaper');near(p.mana,mana-14);
  assert.equal(r.sweepRadius,2.1);near(p.companionUpkeep(),1);
  const front=foe(11.8),side=foe(12,11),rear=foe(9.8),outside=foe(14),upper=foe(12,10,1);
  r.update(.01,p,state.map);G.__uniqueTest.flush(state.time+1);
  for(const m of [front,side]){
    near(m.hp,1000-r.dmgRoll());near(m.poisonDot.dps,4);
    assert.equal(m.poisonDot.owner,r);
  }
  for(const m of [rear,outside,upper])near(m.hp,1000);
  const next=raise(p,'raise_reaper',grave(10,11));
  assert.ok(r.dead && !next.dead);near(p.companionUpkeep(),1);
  p.skills.raise_reaper=10;p.computeStats();
  raise(p,'raise_reaper');assert.equal(p.maintainedCompanions().length,2);near(p.companionUpkeep(),20);
});

test('three Reliquary ranks sustain a full mixed party at level 24 through Muster and Pyre',()=>{
  const {p,state}=arena({raise_dead:1,raise_plaguemage:1,[golem]:1,[pact]:1,raise_reaper:1,
    aether_reliquary:3,dread_muster:1,gravebinder_0_7:1},24);
  const party=['raise_dead','raise_plaguemage',golem,'raise_reaper'].map(id=>raise(p,id));
  assert.equal(p.stats.maxMana,190);near(p.stats.manaRegen,4.04);near(p.companionUpkeep(),4);
  const mana=p.mana;
  for(let i=0;i<60;i++){state.time+=1/60;p.update(1/60);}
  near(p.mana,mana+.04);
  const rolls=party.map(unit=>unit.dmgRoll());
  for(const m of party)m.hp=m.maxHp*.5;
  cast(p,'dread_muster',p);
  for(const [i,m] of party.entries()){
    near(m.hp,m.maxHp*.6);near(m.dmgRoll(),rolls[i]*1.3);
  }
  const target=foe(11);
  cast(p,'gravebinder_0_7',p);
  assert.ok(party.every(m=>m.dead));near(p.companionUpkeep(),0);
  assert.ok(target.hp<target.maxHp);
  const bodies=state.monsters.filter(m=>m.dead&&m.corpseT>0&&!m.exploded);
  assert.equal(bodies.length,4);
  assert.equal(raise(p,'raise_reaper',bodies[0]).kindId,'reaper');
});

test('Soul Rend matches its damage preview and always delivers four pulses, including at expiry',()=>{
  for(const [start,fps] of [[0,60],[13/60,60],[.7,24],[1.125,30],[12.99,7],[30.6,15],[1000,1]]){
    const {p,state}=arena({soul_rend:1},1);
    state.time=start;state.map.layers={};
    const a=foe(11),b=foe(13),outside=foe(14),upper=foe(11,10,1);
    const preview=CS.preview(p,'soul_rend'),impact=mean(preview.parts[0].hit.shadow);
    assert.equal(preview.kind,'spell');assert.equal(preview.parts[0].dots.length,1);
    near(mean(preview.parts[0].dots[0].range),impact*2);
    const mana=p.mana;cast(p,'soul_rend',a);
    near(mana-p.mana,3);
    const hitAt=state.time;
    for(const m of [a,b])near(m.hp,1000-impact);
    for(const m of [outside,upper]){near(m.hp,1000);assert.ok(!D.hasHex(m,state.time));}
    for(let frame=1;frame<=5*fps;frame++){
      state.time=hitAt+frame/fps;
      a.update(1/fps,p,state.map);
      if(frame%fps===0)near(a.hp,1000-impact*(1+Math.min(frame/fps,4)*.5));
    }
    assert.equal(a.curseRend,null);assert.equal(D.hasHex(a,state.time),false);
  }
});

test('Soul Harvest credits a kill on the last Rend pulse even when a frame crosses expiry',()=>{
  for(const extra of [0,.03]){
    const {p,state}=arena({soul_rend:1,[harvest]:1}),m=foe(11);
    cast(p,'soul_rend',m);
    const {until,damage}=m.curseRend;
    state.time=until-.01;m.update(.01,p,state.map);
    m.hp=damage/2;state.time=until+extra;m.update(.01+extra,p,state.map);
    assert.ok(m.dead && !D.hasHex(m,state.time));
    assert.equal(p.buffs.find(b=>b.id==='soul_charge')?.stacks,1);
  }
});

test('Frailty amplifies both new hexes and all four curses coexist until Reaping',()=>{
  const {p,state}=arena({mark_of_frailty:1,withering_hex:1,soul_rend:1,death_knell:1,[reap]:1}),m=foe(11);
  cast(p,'mark_of_frailty',m);cast(p,'withering_hex',m);
  for(const id of ['soul_rend','death_knell']){
    const hp=m.hp,impact=p.spellRoll(p.resolveSkill(id),1).dmg;
    cast(p,id,m);near(hp-m.hp,impact*1.25);
  }
  assert.ok(D.HEX_KEYS.every(key=>m[key]?.until>state.time));
  const hp=m.hp;
  state.time=m.curseRend.next;m.update(.01,p,state.map);
  near(hp-m.hp,m.curseRend.damage*1.25);
  cast(p,reap,m);
  assert.ok(D.HEX_KEYS.every(key=>!m[key]));
});

test('recasting Rend preserves its next pulse and never stacks additional ticking effects',()=>{
  const {p,state}=arena({soul_rend:1}),m=foe(11);
  cast(p,'soul_rend',m);
  const {next,until,damage}=m.curseRend;
  cast(p,'soul_rend',m);
  near(m.curseRend.next,next);assert.ok(m.curseRend.until>until);
  state.time=next+.01;m.update(.1,p,state.map);near(m.hp,1000-damage*5);
  state.time=m.curseRend.until+1;m.update(.1,p,state.map);
  near(m.hp,1000-damage*8);assert.ok(!m.curseRend);
});

test('Death Knell can start on a lethal initial hit and chain once per death on its own floor',()=>{
  const {p,state}=arena({death_knell:1});
  state.map.layers={};
  const first=foe(11),second=foe(13),witness=foe(15),upper=foe(12,10,1);
  const [hit,burst]=CS.preview(p,'death_knell').parts;
  const impact=mean(hit.hit.shadow),echo=mean(burst.hit.shadow);
  near(echo,impact*.6);
  first.hp=1;second.hp=impact+1;
  cast(p,'death_knell',first);
  assert.ok(first.dead);near(second.hp,1);
  assert.ok(!witness.curseKnell);near(witness.hp,1000);
  const start=state.time;
  G.__uniqueTest.flush(start+.16);
  assert.ok(second.dead);near(witness.hp,1000);
  G.__uniqueTest.flush(start+2);
  near(witness.hp,1000-echo);near(upper.hp,1000);
});

test('expired curses, respecced casts and previous maps cannot trigger delayed damage',()=>{
  for(const action of ['expire','respec','leave']){
    const {p,state}=arena({death_knell:1,soul_rend:1,[harvest]:1,[whispers]:1});
    const m=foe(11),nearby=foe(12),outside=foe(15);
    cast(p,'soul_rend',m);cast(p,'death_knell',m);
    const before=nearby.hp;
    if(action==='expire')state.time=m.curseKnell.until+.01;
    m.die(p);
    if(action==='expire'){
      assert.ok(!p.buffs.some(b=>b.id==='soul_charge'));
      assert.ok(!D.hasHex(outside,state.time));
    }else if(action==='respec'){
      assert.ok(G.coop.respec(p));
      assert.ok(!nearby.curseKnell && !nearby.curseRend);
    }else state.map={...state.map,id:'next'};
    G.__uniqueTest.flush(state.time+2);
    near(nearby.hp,before);
  }
});

test('Grave Whispers transfers the timers and caster, Soul Harvest counts one charge per death',()=>{
  const {p,state}=arena({soul_rend:2,death_knell:2,[whispers]:2,[harvest]:1});
  const first=foe(11),next=foe(15);
  cast(p,'soul_rend',first);cast(p,'death_knell',first);
  const {until,damage}=first.curseRend;
  near(first.curseKnell.until-state.time,6*1.16);
  near(first.curseKnell.radius,D.SKILLS.death_knell.radius(2)*1.1);
  first.die(p);
  const charge=p.buffs.find(b=>b.id==='soul_charge');
  assert.equal(charge.stacks,1);
  for(const key of ['curseRend','curseKnell']){
    assert.equal(next[key].owner,p);assert.notEqual(next[key],first[key]);
    near(next[key].until,first[key].until);
  }
  assert.equal(next.curseRend.until,until);
  G.__uniqueTest.flush(state.time+.2);
  state.time=next.curseRend.next+.01;next.update(.1,p,state.map);
  near(next.hp,1000-damage);
  next.die(p);assert.equal(charge.stacks,2);
});

test('Reaping consumes either damaging hex or both at once for a single bonus and heal',()=>{
  for(const curses of [['soul_rend'],['death_knell'],['soul_rend','death_knell']]){
    const {p,state}=arena({soul_rend:1,death_knell:1,[reap]:1}),m=foe(11);
    for(const id of curses)cast(p,id,m);
    const skill=p.resolveSkill(reap),hit=p.spellRoll(skill,1).dmg,hp=m.hp,life=p.hp;
    cast(p,reap,m);near(hp-m.hp,hit*(1+skill.bonusVsCursed(1)/100));
    near(p.hp-life,skill.reapHeal(1));assert.ok(!D.hasHex(m,state.time));
    const witness=foe(12);
    m.die(p);G.__uniqueTest.flush(state.time+.2);near(witness.hp,1000);
  }
});

test('offensive curse perks scale damage, radius, duration and display temporary cast speed',()=>{
  for(const id of ['soul_rend','death_knell']){
    const {p}=arena({[id]:10});
    pick(p,id,5,0);pick(p,id,10,2);
    const skill=p.resolveSkill(id);
    assert.ok(skill.dmg(10)[0]>D.SKILLS[id].dmg(10)[0]);
    assert.match(skill.desc(10),/25%.*[Cc]ast/);
    const m=foe(11),speed=p.stats.castRate;
    cast(p,id,m);assert.ok(p.stats.castRate>speed);
    const {p:other}=arena({[id]:10});
    pick(other,id,5,2);pick(other,id,10,1);
    const wide=other.resolveSkill(id);
    assert.ok(wide.dur(10)>skill.dur(10));assert.ok(wide.radius(10)>skill.radius(10));
  }
});
