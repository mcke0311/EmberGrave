// Both combat trials use the same dodges and skill commands. Re-evaluate
// visible shapes every .15 seconds and reject routes through walls or lava.
import fs from 'node:fs';
import vm from 'node:vm';

export function loadDriver(f,name){
 vm.runInContext(fs.readFileSync(new URL('./boss_'+name+'.js',import.meta.url),'utf8'),f.ctx);
 return vm.runInContext(name==='driver'?'BossDriver':'BossLoadouts',f.ctx);
}
export function adventure(f){
 for(const name of ['combat_refinements','adventure_upgrades'])
  vm.runInContext(fs.readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8'),f.ctx);
 return vm.runInContext('TacticalElites',f.ctx);
}
export function belt(count){
 return ['hp2','mp2','hp2','mp2'].map((id,i)=>({id,count:i<2?5:count-5}));
}
export function drink(p,id){
 const idx=p.belt.findIndex(b=>b?.id.startsWith(id));
 if(idx>=0)p.quaff(idx);
}
export function attack(p,target,spec){
 const skill=p.resolveSkill(spec.main),rank=p.effRank(spec.main);
 const ready=!skill.mana||p.mana>=skill.mana(rank);
 p.command={type:'attack',target,skill:ready?spec.main:'basic',hold:true};
}
export function warnings(alive){
 return alive.map(o=>o.enemySkills?.active).filter(a=>a?.beats&&a.stage!=='recovery'&&!a.healing);
}
export function dodge({U,BossEncounters:B,TerrainNavigation:N},s,p,shapes,target){
 const valid=(x,y)=>!shapes.some(sh=>B.contains(sh,x,y));
 if(valid(p.x,p.y))return null;
 let best=null;
 for(let i=0;i<24;i++){
  const a=i*Math.PI/12,c=Math.cos(a),d=Math.sin(a);
  for(let r=.5;r<=5;r+=.5){
   const x=p.x+c*r,y=p.y+d*r;
   if(!valid(x,y)||!valid(x-.22*c,y-.22*d)||!valid(x+.22*c,y+.22*d))continue;
   const score=r+U.dist(x,y,target.x,target.y)*.18;
   if(best&&score>=best.score)break;
   if(!N.segment(s.map,p.x,p.y,x,y,p.radius)||s.map.hazard[(x|0)+(y|0)*s.map.w])break;
   best={x,y,score};break;
  }
 }
 return best;
}
