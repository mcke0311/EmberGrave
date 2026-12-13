// Reproducible close-range, spell and bow trials using level-appropriate equipment.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';
const f=fixture({dataSeed:7331}),{Game:G,Player,Monster,MapGen:M,TerrainNavigation:N,DATA:D,U}=f;
vm.runInContext(fs.readFileSync('tests/boss_loadouts.js','utf8'),f.ctx);
const gear=vm.runInContext('BossLoadouts',f.ctx);
const rows=[],seen=new Set();
for(const [zone,roster] of Object.entries({...D.ACT2_COMBAT.pools,...D.ACT3_ROSTERS})){
  const map=M.generate(zone,12345),center=(map.act2||map.act3).landmarks[1];
  const ids=Array.isArray(roster)?roster:Object.keys(roster);
  const packs=ids.filter(id=>!seen.has(id)).map(id=>[id,id]);
  ids.forEach(id=>seen.add(id));
  packs.push(ids);
  for(const pack of packs)for(const hero of ['vanguard','emberwitch','veilranger']){
    f.ctx.Math.random=U.rng(4711);
    const p=new Player('Trials',hero),s=G.__bossTest.freshState(p,12345);
    s.map=map;map.packAttacks=new Map();G.__bossTest.setState(s);G.debugFlags.god=false;
    const spec=gear.apply(p,D.ZONES[zone].lvl);
    function seat(actor,x,y){
      for(let n=0;n<192;n++){
        const r=.5*(n>>4),a=n*Math.PI/8,px=x+r*Math.cos(a),py=y+r*Math.sin(a);
        if(N.clear(map,px,py,actor.radius)&&!map.hazard[(px|0)+(py|0)*map.w]&&
           s.monsters.every(m=>U.dist(m.x,m.y,px,py)>actor.radius+m.radius+.15)){
          actor.x=px;actor.y=py;return;
        }
      }
      throw Error('No footing at '+zone);
    }
    seat(p,center.x-4,center.y);
    for(const [i,id] of pack.entries()){
      const m=new Monster(id,center.x,center.y,{packId:'trial',monsterFamily:D.monsterFamily(id)});
      seat(m,center.x+1+i%3*1.8,center.y-1.4+Math.floor(i/3)*2.8);
      m.familyHome={x:m.x,y:m.y,anchorX:center.x,anchorY:center.y};m.aggro=true;
      assert.ok(m.act2Combat||m.imperialCombat,id);s.monsters.push(m);
    }
    let t=0,damage=0;
    const receive=p.takeDamage.bind(p);
    p.takeDamage=(...args)=>{const hp=p.hp;receive(...args);damage+=Math.max(0,hp-p.hp);};
    for(;t<2400&&!p.dead&&s.monsters.some(m=>!m.dead);t++){
      if(t%3===0){
        if(p.hp<p.stats.maxHp*.55&&!p.healPool&&p.belt[0])p.quaff(0);
        if(p.mana<p.stats.maxMana*.25&&!p.manaPool&&p.belt[1])p.quaff(1);
        const target=s.monsters.filter(m=>!m.dead).sort((a,b)=>U.dist(p.x,p.y,a.x,a.y)-U.dist(p.x,p.y,b.x,b.y))[0];
        const skill=p.resolveSkill(spec.main);
        const warnings=s.fx.filter(x=>x.ttl>0&&!x.hidden&&['act2warning','enemywarning','slamwarning','meteorfall'].includes(x.type));
        const unsafe=(x,y)=>warnings.some(w=>f.BossEncounters.contains(w.shape||w,x,y));
        let dodge;
        if(unsafe(p.x,p.y))for(let i=0;i<96;i++){
          const r=1+Math.floor(i/24),a=i*Math.PI/12,x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;
          if(!unsafe(x,y)&&N.segment(map,p.x,p.y,x,y,p.radius)&&s.monsters.every(m=>m.dead||U.dist(x,y,m.x,m.y)>m.radius+p.radius)){
            dodge={x,y};break;
          }
        }
        if(dodge){p.command={type:'move'};G.repath(p,dodge.x,dodge.y);}
        else p.command={type:'attack',target,skill:!skill.mana||p.mana>=skill.mana(p.effRank(spec.main))?spec.main:'basic',hold:true};
      }
      s.time+=.05;p.update(.05);
      for(const m of [...s.monsters])m.update(.05,p,map);
      for(const q of [...s.projectiles])q.update(.05,map,p,s.monsters);
      s.projectiles=s.projectiles.filter(q=>!q.dead);s.monsters=s.monsters.filter(m=>!m.dead||m.corpseT>0);
      G.__bossTest.updateFx(.05);G.__bossTest.flush(0);
    }
    rows.push({zone,pack,hero,seconds:t/20,damage,dead:p.dead,won:!s.monsters.some(m=>!m.dead)});
  }
}
fs.mkdirSync('tmp/middle_acts',{recursive:true});
fs.writeFileSync('tmp/middle_acts/trials.json',JSON.stringify(rows,null,2));
console.log({types:seen.size,fights:rows.length,wins:rows.filter(r=>r.won).length,deaths:rows.filter(r=>r.dead).length});
assert.deepEqual(rows.filter(r=>!r.dead&&!r.won),[],'Stalled encounters');
