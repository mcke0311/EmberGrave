import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';

const f=fixture({dataSeed:7331}),{BossEncounters:B,tick}=f;
function fight(id,phase=0,difficulty=0){
  const battle=f.fresh(id,933,'vanguard',difficulty),{s,m,e}=battle;
  tick(s,.1);
  if(phase){m.hp=m.maxHp*m.def.phases[phase-1].at;e.phaseChange(phase);}
  return battle;
}

for(const dt of [1/120,1/30,.05]){
  for(const response of ['stand still','step out','step out and back']){
    const {s,p,e}=fight('empty_archangel'),hp=p.hp;
    assert.ok(e.config.rotations.every(r=>r.includes('toll')));
    e.start('toll',p);
    const mark=e.attack.shapes[0],first=e.attack;
    assert.ok(first.windup>=1.4&&e.statusText().includes('step out'));
    // A normal walk can leave the initial disk and return for the second note.
    function walk(y){
      for(let t=0;t<.95;t+=dt){
        p.moveToward(dt,4,mark.x,y,s.map,s.monsters);
        tick(s,dt,dt);
      }
    }
    if(response!=='stand still')walk(mark.y+3);
    tick(s,e.timer-.1,dt);
    assert.equal(p.hp,hp,'damage before the first toll');
    tick(s,.8,dt);
    const ring=e.attack.shapes[0],afterFirst=p.hp;
    assert.equal(first.hit.has(p),response==='stand still');
    assert.equal(e.stage,'windup');
    assert.deepEqual([ring.kind,ring.x,ring.y,ring.inner],['ring',mark.x,mark.y,mark.radius]);
    assert.ok(e.statusText().includes('step back'));
    if(response==='step out and back')walk(mark.y);
    tick(s,e.timer-.1,dt);
    assert.equal(p.hp,afterFirst,'damage before the second toll');
    tick(s,.5,dt);
    assert.equal(e.attack.hit.has(p),response==='step out');
    assert.equal(hp===p.hp,response==='step out and back');
    assert.equal(e.stage,'recovery');
  }

  {
    const {s,p,m,e}=fight('malthoron'),peer=new f.Player('Second hero','emberwitch');
    Object.assign(peer,{x:m.x-2,y:m.y,hp:1e6});s.players=[p,peer];
    e.start('phalanx',p);
    const rank=e.attack;
    assert.deepEqual(Array.from(rank.shapes,l=>Math.sign(Math.cos(l.angle))),[1,-1,1]);
    assert.ok(!rank.shapes.some(l=>B.contains(l,m.x,m.y+2.3)),'open lane');
    tick(s,rank.windup+.35,dt);
    assert.equal(rank.hit.size,0,'stationary line hit ahead of the soldiers');
    tick(s,.42,dt);
    assert.ok(rank.hit.has(p)&&!rank.hit.has(peer),'central rank travels from right to left');
    tick(s,.95,dt);
    assert.equal(rank.hit.size,2);
    assert.equal(e.attack.id,'cleave');
    assert.equal(e.stage,'windup');
  }

  for(const difficulty of [0,1,2]){
    const {s,p,m,e}=fight('malthoron',1,difficulty);
    assert.equal(e.config.rotations[1][0],'pincer');
    e.start('pincer',p);
    const lanes=e.attack.shapes,hp=m.hp,[left,right]=e.owned;
    assert.ok(lanes.length===3&&lanes.every(l=>B.contains(l,p.x,p.y)));
    const warning=JSON.stringify(lanes);
    p.y+=2;tick(s,.3,dt);
    assert.equal(JSON.stringify(lanes),warning,'pincer tracks a moving target');
    p.y-=2;
    left.takeDamage(1e9,p);
    assert.equal(m.hp,hp-left.maxHp);
    assert.deepEqual(e.attack.shapes,lanes.filter(l=>l.soulId!==left.soulId));
    let hits=0;p.takeDamage=()=>hits++;
    tick(s,e.timer-.1,dt);
    assert.equal(hits,0);
    tick(s,1.6,dt);
    assert.equal(hits,1,'overlapping ranks should share one hit');
    e.start('pincer',p);
    assert.equal(e.attack.shapes.length,2);
    tick(s,e.timer+.1,dt);
    right.takeDamage(1e9,p);
    assert.ok(!e.attack&&!e.sequence&&e.stage==='recovery','last tether cancels a moving pincer');
    e.start('pincer',p);
    assert.equal(e.attack.shapes.length,1);
    e.reset();
    assert.equal(m.hp,m.maxHp);
    assert.ok(!e.attack&&!e.owned.length&&!e.visual.events.length);
  }
}

{
  const {s,p,m,e}=fight('malthoron',1);
  const threshold=m.maxHp*m.def.phases[1].at;
  m.hp=threshold+1;e.owned[0].takeDamage(1e9,p);
  assert.equal(m.hp,threshold,'backlash skips the final form');
  tick(s,.05);
  assert.equal(e.phase,2);
  m.hp=2;e.owned[0].takeDamage(1e9,p);
  assert.equal(m.hp,1,'the last hit belongs to the party');
}
for(const id of ['empty_archangel','malthoron']){
  const {s,m}=fight(id);
  s.map.zone={...s.map.zone,echo:true};
  const echo=new f.Monster(id,m.x,m.y);
  assert.equal(echo.encounter.config,f.DATA.BOSS_ENCOUNTERS[id],'campaign attacks reached an Echo');
}
console.log('PASS Act IV bell, shield wall, soul pincer, counters and Echo isolation');
