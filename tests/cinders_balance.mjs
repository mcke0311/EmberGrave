/* Pitched battles in real generated rooms. Ordinary gear, six red and blue
   draughts, no immunity, no direct damage or teleporting after contact. */
import fs from 'node:fs';
import {fixture} from './boss_fixture.mjs';
import {adventure,attack,belt,dodge,drink,loadDriver,warnings} from './cinders_pilot.mjs';
const f=fixture({dataSeed:518,gameExports:['assignStoryPost']}),{Game:G,MapGen:M,DATA:D,U}=f;
const gear=loadDriver(f,'loadouts');
const elites=adventure(f);
const opt=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1];
const seeds=(opt('seeds')||'7,518,2301').split(',').map(Number);
const classes=opt('classes')?.split(',')||Object.keys(D.PLAYER_STARTER_LOADOUTS);
const rooms={
 ash_wastes:['crossing','siege'],
 cinder_bastion:['furnace','command'],
 teeth_river:['counting','toll'],
 mask_court:['dance','robing'],
 throne:['guard','pyre','causeway']
};
const results=[];
for(const seed of seeds)for(const [zone,names]of Object.entries(rooms)){
 const map=M.generate(zone,seed);
 for(const name of names)for(const classId of classes){
  const p=new f.Player('Combat trial',classId),s=G.__bossTest.freshState(p,seed);
  G.__bossTest.setState(s);s.map=map;s.home='hellgate';s.map.packAttacks=new Map();s.map.freedSouls=new Set();
  s.flags.opening={v:2,stage:'done'};
  f.ctx.Math.random=U.rng(seed+7331);
  const n=map.composition.landmarks.find(o=>o.id===name);
  p.x=n.x;p.y=n.y-8;
  const spec=gear.apply(p,map.zone.lvl);p.belt=belt(6);
  gear.prepareSummons(p,spec.summon,G.__bossTest.flush);p.mana=p.stats.maxMana;
  if(process.argv.includes('--sabotage'))for(const obj of D.STORY_OBJECTS[zone]||[])
    D.CAMPAIGN.record(s,{kind:'interact',zone,target:obj.id});
  const posts=map.monsterSpawns.filter(o=>o.landmarkId===name);
  const pack=posts.map(o=>{
   const m=new f.Monster(o.id,o.x,o.y,o);
   G.__bossTest.assignStoryPost(m,o);
   if(!o.guardGroup&&!o.boss&&posts.some(g=>g.guardGroup&&U.dist2(g.x,g.y,o.x,o.y)<144))m.reservePost=true;
   return m;
  });
  s.monsters=pack.slice();
  map.props=map.props.filter(o=>!o.tacticalBanner);
  elites.setup(s);
  let incoming=0,hits=0,nextDecision=0,seconds=0,maxWarnings=0;
  const take=p.takeDamage.bind(p);
  p.takeDamage=(...args)=>{
   const hp=p.hp,result=take(...args),actual=Math.max(0,hp-Math.max(0,p.hp));
   incoming+=actual;if(actual)hits++;return result;
  };
  for(;seconds<135&&!p.dead&&pack.some(m=>!m.dead);seconds+=.05){
   const alive=pack.filter(m=>!m.dead);
   const current=warnings(alive);
   maxWarnings=Math.max(maxWarnings,current.length);
   if(seconds>=nextDecision){
    nextDecision=seconds+.15;
    const range=o=>U.dist(p.x,p.y,o.x,o.y);
    const score=o=>range(o)+(o.isBoss?8:o.defId==='pallbearer'?-2:0);
    const target=alive.sort((a,b)=>score(a)-score(b))[0];
    const shapes=current.flatMap(a=>a.shapes);
    const point=shapes.length&&dodge(f,s,p,shapes,target);
    if(point){p.command={type:'move'};G.repath(p,point.x,point.y);}
    else attack(p,target,spec);
    if(p.hp<p.stats.maxHp*.65&&p.healPool<p.stats.maxHp*.15)drink(p,'hp');
    if(p.mana<p.stats.maxMana*.25&&p.manaPool<p.stats.maxMana*.1)drink(p,'mp');
   }
   s.time+=.05;p.update(.05);
   for(const m of [...s.monsters])m.update(.05,p,s.map);
   for(const mi of [...s.minions])mi.update(.05,p,s.map);
   for(const pr of [...s.projectiles])pr.update(.05,s.map,p,s.monsters);
   s.projectiles=s.projectiles.filter(o=>!o.dead);s.monsters=s.monsters.filter(o=>!o.dead||o.corpseT>0);
   s.minions=s.minions.filter(o=>!o.dead||o.deathT>0);
   G.__bossTest.updateFx(.05);G.__bossTest.flush(0);
  }
  results.push({zone,name,classId,seed,seconds:+seconds.toFixed(1),won:pack.every(m=>m.dead),hp:p.stats.maxHp,
   living:pack.filter(o=>!o.dead).map(o=>o.defId),hits,incoming:Math.round(incoming),warnings:maxWarnings,casts:pack.reduce((t,m)=>t+m.enemySkills.casts,0)});
 }
}
const stats=key=>Object.fromEntries([...new Set(results.map(r=>r[key]))].map(k=>{
 const rows=results.filter(r=>r[key]===k),mean=get=>+(rows.reduce((a,r)=>a+get(r),0)/rows.length).toFixed(1);
 return [k,{wins:rows.filter(r=>r.won).length+'/'+rows.length,seconds:mean(r=>r.seconds),hits:mean(r=>r.hits),damage:mean(r=>r.incoming),casts:mean(r=>r.casts),maxWarnings:Math.max(...rows.map(r=>r.warnings))}];
}));
console.table(stats('name'));console.table(stats('classId'));
if(opt('output'))fs.writeFileSync(opt('output'),JSON.stringify(results,null,2)+'\n');
