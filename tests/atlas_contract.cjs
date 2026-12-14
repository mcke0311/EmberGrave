'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})})};
const ctx=vm.createContext({Math,console,document,btoa,atob,performance});
const award=[];
ctx.Game={saveGame(){},centerMsg(){},scatterDrops(rows,x,y,surface,cache){assert.ok(cache);award.push(...rows);}};
ctx.Sfx={play(){}};
for(const name of ['utils','data','data_overrides','items','boss_encounters','sprite_manifest','prop_interactions','mapgen','navigation','adventure_upgrades','atlas'])vm.runInContext(fs.readFileSync('js/'+name+'.js','utf8'),ctx);
const {Atlas:A,N}=vm.runInContext('({Atlas,N:TerrainNavigation})',ctx);
for(const [difficulty,lvl,expected] of [[0,17,25],[1,48,55],[2,70,85],[2,90,92]]){
 const s={difficulty,player:{lvl},flags:{atlasRun:{path:[{}]}},characterFlags:{}};
 assert.equal(A.prize(s).level,expected,'tier floor without double scaling');
}
const seeds=[0,1,12345,0xFFFFFFFF,924751,84715837,15129549,6283564];
let guided=0,grids=0;
for(const zone of A.charts){
 for(const seed of seeds){
   const leg={zone,seed,found:[],slain:[],depth:1,weather:'mist'};
   const s={player:{},characterFlags:{},flags:{sagaComplete:true,atlasRun:{current:leg}}};
   const m=s.map=A.construct(s,leg),a=m.atlas,tag=zone+'/'+seed;
   assert.equal(new Set(a.sites.map(o=>o.room)).size,4,tag);
   assert.ok(a.tiles.length>100,tag);
   assert.ok(!m.exits.length&&!m.npcs.length&&!m.bossArena&&!m.region&&!m.shrine,tag);
   s.player={...m.spawns.default};
   const seen=new Set(a.tiles),idx=o=>(o.x|0)+(o.y|0)*m.w;
   const reveal=({x,y})=>{
     for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)if(i*i+j*j<=25)m.explored[(x|0)+i+((y|0)+j)*m.w]=1;
   };
   reveal(s.player);
   for(let k=0;k<4;k++){
     const route=A.guide(s),post=route?.dest;
     assert.ok(post&&seen.has(idx(post))&&!post.completed&&!m.hazard[idx(post)],tag);
     assert.ok(route.visible.every(pt=>m.explored[idx(pt)]),tag);
     assert.ok(N.findPath(m,s.player,post,{radius:.36}),tag);
     const path=[];
     for(let i=idx(post);i!==idx(s.player);i=a.parents[i]){
       assert.ok(i>=0&&path.length<=a.tiles.length,tag);
       path.push({x:i%m.w+.5,y:Math.floor(i/m.w)+.5});
     }
     let prev=s.player;
     for(const q of path.reverse()){
       assert.ok(N.segment(m,prev.x,prev.y,q.x,q.y,.36),tag);
       reveal(q);guided++;prev=q;
     }
     s.player={x:post.x,y:post.y};post.completed=true;leg.found.push(post.room);
   }
   assert.equal(A.status(s).count,4);
   // A player following the guide must reach both thresholds without warping,
   // revealing the entire map or guessing through walls.
   let searches=0;
   while(A.status(s).coverage<65){
     const route=A.guide(s),from=idx(s.player);
     assert.ok(route?.fog&&++searches<500,tag);
     const path=[];
     for(let i=idx(route.dest);i!==from;i=a.parents[i]){
       assert.ok(i>=0&&path.length<a.tiles.length,tag);
       path.push({x:i%m.w+.5,y:Math.floor(i/m.w)+.5});
     }
     for(const pt of path.reverse()){
       assert.ok(N.segment(m,s.player.x,s.player.y,pt.x,pt.y,.36),tag);
       reveal(pt);guided++;s.player=pt;
     }
   }
   assert.equal(A.status(s).marks,8,tag);
   for(const i of a.tiles)m.explored[i]=1;
   assert.equal(A.status(s).coverage,100,tag);
   assert.equal(A.guide(s),null,tag);grids++;
 }
 console.log(zone,'verified',seeds.length,'walkable surveys');
}
const s={seed:13,difficulty:0,map:{id:'frosthaven',zone:{kind:'camp'}},player:{lvl:50},characterFlags:{},flags:{sagaComplete:true}};
assert.ok(A.unlocked(s));
for(let trial=0;trial<20;trial++){
 const r=s.flags.atlasRun={id:trial+1,path:[],marks:0};
 for(let k=0;k<5;k++){
   const options=A.choices(s);
   assert.equal(options.length,3);
   assert.equal(new Set(options.map(p=>p.group)).size,3);
   assert.equal(new Set(options.map(p=>p.weather)).size,3);
   assert.ok(options.every(o=>!r.path.some(p=>p.zone===o.zone)));
   const zone=options[0].zone;
   r.path.push({zone});r.marks+=4;
   const l=A.log(s);l.places[zone]={visits:(l.places[zone]?.visits||0)+1};s.characterFlags.atlas=l;
 }
 assert.equal(A.choices(s).length,0);
 const before=award.length,prize=A.prize(s);
 assert.ok(A.bank(s,'ring'));assert.equal(A.bank(s,'ring'),false);
 const drops=award.slice(before);
 assert.equal(drops[0].gold,prize.gold);
 assert.ok(drops.slice(1).every(g=>g.item.slot==='ring'||g.item.kind==='jewel'));
 assert.ok(drops.some(g=>g.item?.rarity==='unique'));
}
assert.equal(A.rank(s),15);
console.log('PASS',grids,'expeditions,',guided,'legal steps, 20 full five-road payouts, every chart collected');
