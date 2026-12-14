/* Full Normal route with ordinary equipment. A pilot knows the layout,
   walks to each objective and fights in real simulation ticks. No revives,
   shop trips, mid-run equipment swaps, injected damage or quest credits. */
import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';
import {adventure,attack,belt,dodge,drink,loadDriver,warnings} from './cinders_pilot.mjs';

const opt=name=>process.argv.find(s=>s.startsWith('--'+name+'='))?.split('=')[1];
const seed=Number(opt('seed')||7),method=opt('route')||'both',dt=.05;
assert.ok(['both','ledger','ossian'].includes(method),'Use --route=both, ledger or ossian');
const objectives={
 ash_wastes:['ram_guard','siege_crank'],
 cinder_bastion:[...(method==='both'?['forge_intake','forge_exhaust']:[]),'kiln_tyrant'],
 teeth_river:[...(method!=='ossian'?['book_guard','tithe_book']:[]),...(method!=='ledger'?['tithe_keeper']:[]),'ferry_chain'],
 mask_court:[...(method==='both'?['fear_glass','mercy_glass']:[]),'mask_weaver'],
 throne:['veil_guard','last_veil']
};
// BossLoadouts leaves ten points open on the three non-summoners. Invest
// those in their primary trees before the longer, multi-room trial.
function train(p,D){
 const extra={vanguard:{vanguard_0_1:1,vanguard_0_3:9},emberwitch:{emberwitch_0_2:10},veilranger:{veilranger_0_1:1,veilranger_0_3:9}};
 for(const [id,rank] of Object.entries(extra[p.classId]||{})){
  p.skills[id]=rank;p.skillPts-=rank;
 }
 assert.equal(p.skillPts,0);
 assert.equal(Object.values(p.skills).reduce((n,r)=>n+r,0),p.lvl-1);
 for(const [id,rank] of Object.entries(p.skills)){
  const sk=D.SKILLS[id];
  assert.ok(sk.cls===p.classId&&p.lvl>=sk.reqLvl&&rank<=sk.maxRank&&(!sk.prereq||p.skills[sk.prereq]),id);
 }
 p.computeStats();
}

async function run(hero){
 const f=fixture({dataSeed:seed,headless:true,gameExports:['update']}),{Game:G,DATA:D,U}=f,T=G.__bossTest;
 f.ctx.Math.random=U.rng(seed+7331);
 adventure(f);
 const gear=loadDriver(f,'loadouts'),driver=loadDriver(f,'driver');
 const p=new f.Player('Descent pilot',hero),s=T.freshState(p,seed);
 s.flags.opening={v:2,stage:'done'};s.home='hellgate';s.quests={q17:{state:'done'},q18:{state:'offered'}};
 T.setState(s);
 assert.ok(await G.enterMap('hellgate','default'));
 G.acceptQuest('q18');
 const sides=[1,2,3].map(i=>'opt_cinders_'+i);
 for(const id of sides)G.acceptQuest(id);
 const spec=gear.apply(p,21);
 train(p,D);
 p.belt=belt(10);
 gear.prepareSummons(p,spec.summon,T.flush);
 const gap=o=>U.dist(p.x,p.y,o.x,o.y);
 const move=q=>{p.command={type:'move'};G.repath(p,q.x,q.y);};
 function supplies(){
  for(const gi of s.ground.slice())if(gi.item?.belt&&!gi.toss&&gap(gi)<1.45)G.pickupGround(gi);
  if(p.hp<p.stats.maxHp*.61&&p.healPool<p.stats.maxHp*.13)drink(p,'hp');
  if(p.mana<p.stats.maxMana*.25&&p.manaPool<p.stats.maxMana*.1)drink(p,'mp');
 }
 let total=0,kills=0;
 const result=outcome=>({hero,outcome,level:p.lvl,kills,seconds:Math.round(total),hp:Math.ceil(p.hp)});
 const route=D.CINDERS.route,limit=12000;
 for(const [index,zone] of route.slice(0,-1).entries()){
  const next=route[index+1],exit=s.map.exits.find(e=>e.target===next);
  const gate={x:(exit.x0+exit.x1)/2,y:(exit.y0+exit.y1)/2};
  const goals=[...(objectives[zone]||[]),'exit'],initial=s.monsters.slice();
  let n=0;
  for(;n<limit&&!p.dead;n++){
   if(n%3===0){
    supplies();
    const alive=s.monsters.filter(o=>!o.dead);
    const objective=goals[0];
    const post=alive.find(o=>o.guardGroup===objective||o.defId===objective);
    const goal=objective==='exit'?gate:post||s.map.props.find(o=>o.storyId===objective&&!o.completed);
    if(!goal){goals.shift();continue;}
    const threats=alive.filter(o=>(o.aggro&&gap(o)<14||gap(o)<4.5||o===post&&gap(o)<7));
    const score=o=>gap(o)+(o.isBoss?7:o.defId==='pallbearer'?-2:0);
    const target=threats.sort((a,b)=>score(a)-score(b))[0];
    const shapes=warnings(alive).flatMap(a=>a.shapes);
    const point=shapes.length&&dodge(f,s,p,shapes,target||goal);
    if(point)move(point);
    else if(target)attack(p,target,spec);
    else if(goal===gate&&gap(gate)<1.5)break;
    else if(goal.storyId){
     if(p.command?.obj!==goal&&!p.action?.propInteraction){p.command={type:'interact',obj:goal};G.repath(p,goal.x,goal.y);}
    }else if(p.command?.type!=='move'||!p.path?.length||n%24===0)move(goal);
   }
   T.update(dt);total+=dt;
   if(trace&&(n%300===0||p.dead))console.log(
     zone,goals[0],Math.round(total),Math.round(p.hp)+'/'+p.stats.maxHp,
     p.belt.map(q=>q?q.id+'×'+q.count:'-').join(' '),
     s.monsters.filter(o=>o.aggro&&!o.dead&&gap(o)<14).map(o=>[o.defId,Math.round(o.hp),o.tactical||''].join(' ')));
  }
  kills+=initial.filter(m=>m.dead).length;
  if(p.dead||n>=limit)return result((p.dead?'Died at ':'Timed out at ')+zone+' / '+goals[0]);
  assert.ok(await G.enterMap(next,exit.spawnKey),'Locked '+next+' '+f.messages.at(-1));
 }
 if(method==='both')for(const id of sides)assert.equal(s.quests[id].state,'reward',hero+' missed '+id);
 const m=s.monsters.find(o=>o.defId==='vethriss');
 const pilot=driver.create(f,s,p,m,spec);
 for(let n=0;n<limit&&!m.dead&&!p.dead;n++){
  if(n%3===0)supplies();
  pilot.step(n*dt);T.update(dt);total+=dt;
 }
 if(!m.dead||p.dead)return result(p.dead?'Died at Vethriss':'Timed out at Vethriss');
 kills++;
 assert.equal(s.quests.q18.state,'reward',hero+' did not earn an ending');
 return result('Victory');
}

const trace=process.argv.includes('--trace');
const heroes=opt('class')?[opt('class')]:['vanguard','emberwitch','veilranger','gravebinder','wildkeeper'];
console.log('The Descent · Normal · seed',seed,'· route',method);
for(const hero of heroes){
 const report=await run(hero);
 console.log(JSON.stringify(report));
 if(report.outcome!=='Victory')process.exitCode=1;
}
