// Run the actual two-wave defense with normal-level heroes. No story flags,
// debug damage or auto kills. Count a death as a loss and a timeout as a stall.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';
const f=fixture({dataSeed:7331}),{Game:G,Player,MapGen:M,TerrainNavigation:N,DATA:D,U}=f;
for(const src of ['js/regions.js','tests/boss_loadouts.js'])vm.runInContext(fs.readFileSync(src,'utf8'),f.ctx);
const [R,gear]=vm.runInContext('[Regions,BossLoadouts]',f.ctx);
const heroes=Object.keys(D.CLASSES).filter(k=>D.CLASSES[k].playable),results=[];
for(const zone of Object.keys(D.REGIONS[2].sites)){
  for(const seed of [12345,818019]){
    for(const hero of heroes){
      f.ctx.Math.random=U.rng(seed);
      const p=new Player('Landing',hero),s=G.__bossTest.freshState(p,seed);
      G.__bossTest.setState(s);G.debugFlags.god=false;
      const map=s.map=M.generate(zone,seed),post=map.region.posts[0];
      const spec=gear.apply(p,D.ZONES[zone].lvl);
      p.x=post.x;p.y=post.y;p.surfaceId=post.surfaceId||0;
      gear.prepareSummons(p,spec.summon,G.__bossTest.flush);
      assert.ok(R.startFerry(s,post));
      let t=0,stage=0,foes=0;
      for(;t<1800&&!p.dead&&map.region.defense;t++){
        const wave=map.region.defense;
        if(stage!==wave.stage){
          stage=wave.stage;foes+=wave.remaining.length;
          assert.equal(wave.remaining.length,D.REGIONS[2].sites[zone].waves[stage-1].length,'Short wave at '+zone);
          const shooters=wave.remaining.filter(m=>m.def.projectile);
          assert.ok(shooters.length<=1&&shooters.every(m=>m.def.range<5),'Shooter outside the circle at '+zone);
        }
        if(t%3===0){
          if(p.hp<p.stats.maxHp*.55&&!p.healPool&&p.belt[0])p.quaff(0);
          if(p.mana<p.stats.maxMana*.25&&!p.manaPool&&p.belt[1])p.quaff(1);
          const target=wave.remaining.filter(m=>!m.dead).sort((a,b)=>U.dist2(p.x,p.y,a.x,a.y)-U.dist2(p.x,p.y,b.x,b.y))[0];
          const skill=p.resolveSkill(spec.main);
          const warnings=s.fx.filter(x=>x.ttl>0&&!x.hidden&&['act2warning','enemywarning','slamwarning','meteorfall'].includes(x.type));
          const unsafe=(x,y)=>warnings.some(w=>f.BossEncounters.contains(w.shape||w,x,y));
          let move;
          if(unsafe(p.x,p.y))for(let i=0;i<96;i++){
            const r=1+Math.floor(i/24),a=i*Math.PI/12,x=p.x+Math.cos(a)*r,y=p.y+Math.sin(a)*r;
            if(!unsafe(x,y)&&N.segment(map,p.x,p.y,x,y,p.radius)&&s.monsters.every(m=>m.dead||U.dist(x,y,m.x,m.y)>m.radius+p.radius)){
              move={x,y};break;
            }
          }
          if(!target&&U.dist(p.x,p.y,post.x,post.y)>2)move=post;
          if(move){p.command={type:'move'};G.repath(p,move.x,move.y);}
          else if(target)p.command={type:'attack',target,skill:!skill.mana||p.mana>=skill.mana(p.effRank(spec.main))?spec.main:'basic',hold:true};
          else p.command=null;
        }
        s.time+=.05;p.update(.05);R.update(s,.05);
        for(const m of [...s.monsters])m.update(.05,p,map);
        for(const m of [...s.minions])m.update(.05,p,map);
        for(const q of [...s.projectiles])q.update(.05,map,p,s.monsters);
        s.projectiles=s.projectiles.filter(q=>!q.dead);s.monsters=s.monsters.filter(m=>!m.dead||m.corpseT>0);
        s.minions=s.minions.filter(m=>!m.dead);G.__bossTest.updateFx(.05);G.__bossTest.flush(0);
      }
      const won=!!R.entry(s).done;
      if(won){
        assert.equal(stage,2);
        assert.equal(s.ground.filter(g=>g.cacheDrop&&g.item).length,1);
        assert.equal(R.progress(s).incoming,3);
        assert.equal(R.startFerry(s,post),false);
      }
      results.push({zone,hero,seed,won,stage,foes,dead:p.dead,seconds:t/20});
    }
  }
}
fs.mkdirSync('tmp/middle_acts',{recursive:true});
fs.writeFileSync('tmp/middle_acts/ferry.json',JSON.stringify(results,null,2));
console.log({fights:results.length,wins:results.filter(r=>r.won).length,deaths:results.filter(r=>r.dead).length});
assert.deepEqual(results.filter(r=>!r.won&&!r.dead),[],'Stalled ferry');
for(const zone of Object.keys(D.REGIONS[2].sites))assert.ok(results.some(r=>r.zone===zone&&r.won),'Unbeaten at '+zone);
for(const hero of heroes)assert.ok(results.some(r=>r.hero===hero&&r.won),'No wins for '+hero);
