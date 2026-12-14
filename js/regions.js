'use strict';
// The region book is saved with the campaign. Active waves live only on the
// current map instance. Their kills never advance the story or generate loot.
const Regions=(()=>{
  const book=s=>s.flags.regions||{};
  function actOf(m){
    if(!m||m.zone.echo||m.zone.atlas)return 0;
    const id=m.zone.parentZone||m.id;
    return m.region?.act||[2,3,4].find(a=>DATA.REGIONS[a].home===id||DATA.REGIONS[a].sites[id])||0;
  }
  function progress(s,act=actOf(s.map)){
    const region=DATA.REGIONS[act];
    if(!region)return null;
    const rows=Object.keys(region.sites).map(id=>book(s)[id]||{});
    const count=rows.filter(r=>r.done).length,guard=rows.filter(r=>r.done==='shelter').length;
    const incoming=act===2?3*count:act===4?4*guard:0;
    const outgoing=act===3?3*count:act===4?5*(count-guard):0;
    return {act,count,total:rows.length,incoming,outgoing};
  }
  function entry(s){return book(s)[s.map.id]||{};}
  function record(s,patch){
    const records=s.flags.regions||={};
    records[s.map.id]={...entry(s),...patch};
    sync(s);
  }
  function sync(s){
    const m=s.map,act=actOf(m);
    if(!act)return;
    const status=entry(s);
    m.regionBonus=progress(s,act);
    // The named witness leads the flank out. No kill events, XP or drops.
    if(act===4&&status.done&&['cathedral_cinderwatch','cathedral_bastion'].includes(m.id)){
      const group=m.id==='cathedral_cinderwatch'?'cinder_flank':'bastion_flank';
      for(const mon of s.monsters){
        if(mon.dead||mon.guardGroup!==group)continue;
        mon.cancelAttacks?.();mon.questDormant=true;
        mon.hp=0;mon.dead=true;mon.corpseT=0;
      }
    }
    for(const post of m.region?.posts||[]){
      const heard=status.heard&(1<<post.index);
      post.completed=!!status.done||!!heard;
      post.label=act===2?(status.done?(m.id==='weeping_marsh'?'Ferry · Monastery':'Ferry · safe passage'):m.region.defense?'Keep the bell ringing':'Call the ferry'):
        act===3?(status.done?'Cross the sun road':'Align the sun road'):
        status.done?'Remember '+DATA.REGIONS[4].sites[m.id].lines[0][0]:heard?'Listen again':'Listen at the glass';
    }
  }
  function prepare(s){
    sync(s);
    if(s.map.id!=='marshcamp')return;
    const residents=DATA.TOWN_RESIDENTS.marshcamp;
    for(const [id,site] of Object.entries(DATA.REGIONS[2].sites)){
      if(!book(s)[id]?.done||s.npcs.some(n=>n.ferryId===id))continue;
      const [x,y]=site.dock,r=residents[site.resident];
      const npc=new Npc(r.id,x,y,{npcArt:site.art,displayName:site.name});
      npc.ferryId=id;
      s.npcs.push(npc);
    }
  }
  function local(s,post,actor=s.player){
    return !actor.dead&&s.map.region?.posts.includes(post)&&TerrainLayers.same(actor,post)&&
      Math.hypot(actor.x-post.x,actor.y-post.y)<=3.6;
  }
  // These are alternate ways through the original gates. Recheck the
  // active campaign, post and player before every trip, including retries.
  function crossing(s){
    const id=s.map.id;
    if(!s.map.region||s.map.zone.atlas)return null;
    const ferry=id==='weeping_marsh',stairs=id==='khal_palace';
    if(!ferry&&!stairs||!DATA.ROADS.alternate(s,ferry?'bell':'audience'))return null;
    const zone=ferry?'drowned_crypt':'arena_azram';
    return {zone,spawn:ferry?'from_wild':'default',label:ferry?'Sail to the Flooded Crypts':'Take the king’s stair',
      blocked:DATA.ROADS.lock(s,zone),line:DATA.DIALOGUE.crossings[id]};
  }
  async function travel(s,post){
    const trip=crossing(s);
    if(!trip||trip.blocked||!local(s,post)||s!==Game.state)return false;
    return Game.enterMap(trip.zone,trip.spawn,{recoverable:true});
  }
  function reward(s,post){
    const level=DATA.effectiveLevel(s.map.zone.lvl,s.difficulty);
    const loot=[{item:Items.rollGear(level+2,'rare')},{gold:Math.max(55,level*11)}];
    Game.scatterDrops(loot,post.x,post.y,post.surfaceId,true);
    Game.addNova(post.x,post.y,4,DATA.REGIONS[s.map.region.act].tint);
    Sfx.play('questProgress');
    Game.saveGame();
  }
  // One short channel per wave. It pauses outside the ring and never drains.
  // Defenders enter on opposite banks. Even a ranged hero must return to toll.
  function wave(s,f){
    const post=s.map.region.posts[0],site=DATA.REGIONS[2].sites[s.map.id];
    f.stage++;f.held=0;f.remaining=[];
    const formation=site.waves[f.stage-1],count=formation.length;
    for(let i=0;i<count;i++){
      const angle=(f.stage===1?0:Math.PI)+(i-(count-1)*.5)*.65;
      let point=post;
      // A landing can border a narrow strand of deep water. Keep each
      // attacker on the same bank with a clear run into the circle.
      for(const d of [4.25,3.25,2.25]){
        const x=post.x+d*Math.cos(angle),y=post.y+d*Math.sin(angle);
        if(TerrainNavigation.segment(s.map,post.x,post.y,x,y,.46,1,post.surfaceId||0)){
          point={...post,x,y};break;
        }
      }
      const id=formation[i];
      const mon=Game.spawnPropMonster(point,id)||Game.spawnPropMonster(post,id);
      if(mon){
        mon.ferryGuard=true;
        // Let the player see the landing before the first attack. The bell
        // draws shooters in so melee heroes can reach them from the ring.
        mon.act2Grace=.7;
        if(mon.def.projectile){mon.def.range=3.5;mon.def.keepDist=1.4;}
        f.remaining.push(mon);
      }
    }
    Game.addNova(post.x,post.y,5,'#94efd4');Sfx.play('portal');
  }
  function startFerry(s,post,actor=s.player){
    if(!local(s,post,actor)||s.map.region.act!==2||entry(s).done||s.map.region.defense)return false;
    const f=s.map.region.defense={stage:0,held:0,remaining:[]};
    wave(s,f);sync(s);
    return true;
  }
  function update(s,dt){
    const region=s.map.region,f=region?.defense;
    if(!f)return;
    const post=region.posts[0];
    const inside=(s.players||[s.player]).filter(p=>!p.dead&&p.connected!==false&&TerrainLayers.same(p,post)&&Math.hypot(p.x-post.x,p.y-post.y)<5);
    if(inside.length&&f.held<4){
      f.held=Math.min(4,f.held+dt);
      if(f.held===4){
        Game.addNova(post.x,post.y,5,'#d9ffe3');
        for(const p of inside)p.healLife(p.stats.maxHp*.08);
        Sfx.play('questProgress');
        for(const m of f.remaining)if(!m.dead)m.stunT=Math.max(m.stunT||0,1.2);
      }
    }
    for(const m of f.remaining)if(!m.dead)m.aggro=true;
    if(f.held<4||f.remaining.some(m=>!m.dead))return;
    if(f.stage===1)return wave(s,f);
    delete region.defense;
    record(s,{done:true});reward(s,post);
    const site=DATA.REGIONS[2].sites[s.map.id];
    const trip=crossing(s);
    if(trip)Sfx.voice?.(...trip.line,'story');
    Game.centerMsg(site.name.split(',')[0]+' is safe',trip?'Ring the bell again for passage under the monastery.':'Meet the ferry at Greywater  ·  3% less damage taken in the marsh');
  }
  // Each mechanism has a reproducible initial position. Later rings drive a
  // neighbouring ring as well. Turning each wheel four times is the identity.
  function puzzle(s){
    const seed=U.hash(s.map.id+':'+s.difficulty+':'+s.seed);
    const goal=[seed&3,(seed>>>2)&3,(seed>>>4)&3];
    const dials=goal.map((x,i)=>(x+1+((seed>>>(7+i*4))%3))%4);
    const depth=Object.keys(DATA.REGIONS[3].sites).indexOf(s.map.id);
    return {goal,dials,linked:depth>=4?2:depth>=1?1:0};
  }
  function turn(p,i){
    if(!Number.isInteger(i)||i<0||i>2)return;
    p.dials[i]=(p.dials[i]+1)%4;
    if(i<p.linked)p.dials[i+1]=(p.dials[i+1]+1)%4;
  }
  function align(s,post,p,actor=s.player){
    if(!local(s,post,actor)||s.map.region.act!==3||entry(s).done||!Array.isArray(p?.dials)||p.dials.length!==3||!puzzle(s).goal.every((v,i)=>p.dials[i]===v))return false;
    record(s,{done:true});Game.saveGame();Sfx.play('portal');return true;
  }
  function cross(s,post,actor=s.player){
    if(!local(s,post,actor)||s.map.region.act!==3||!entry(s).done)return false;
    const dest=s.map.region.posts[1-post.index];
    const point=MapGen.recoveryPoint(s.map,{x:dest.x+1.5,y:dest.y+1.5},.5,s.monsters.filter(m=>!m.dead));
    if(!point||Math.hypot(point.x-dest.x,point.y-dest.y)>6)return false;
    Game.relocate(point,actor);
    const first=!entry(s).paid;
    if(first){record(s,{paid:true});reward(s,dest);}
    const trip=first&&crossing(s);
    if(trip)Sfx.voice?.(...trip.line,'story');
    Sfx.play('portal');Game.addNova(point.x,point.y,3,'#ffda88');
    Game.centerMsg(dest.roomName,trip?'Use either dial to enter the king’s private stair.':'Sun road  ·  '+DATA.REGIONS[3].sites[s.map.id].name);
    return true;
  }
  function listen(s,post,actor=s.player){
    if(!local(s,post,actor)||s.map.region.act!==4)return false;
    const heard=(entry(s).heard||0)|(1<<post.index);
    if(heard!==entry(s).heard){record(s,{heard,first:entry(s).first??post.index});Game.saveGame();}
    return true;
  }
  function vow(s,post,choice,actor=s.player){
    if(!local(s,post,actor)||s.map.region.act!==4||entry(s).done||entry(s).heard!==3||!['shelter','defiance'].includes(choice))return false;
    record(s,{done:choice});reward(s,post);
    const goodbye=DATA.DIALOGUE.crossings[s.map.id];
    if(goodbye){Sfx.voice?.(...goodbye,'story');Game.msg(goodbye.join('  ·  '),'#c2cee9');}
    Game.centerMsg(DATA.REGIONS[4].sites[s.map.id].name,choice==='shelter'?'Shelter  ·  4% less damage taken':'Defiance  ·  5% more damage dealt');
    return true;
  }
  function nearest(s){
    const posts=s.map.region?.posts;
    if(!posts)return null;
    const status=entry(s);
    if(status.done&&(s.map.region.act!==3||status.paid))return null;
    const prefer=posts.filter(p=>!(status.heard&(1<<p.index)));
    return (prefer.length?prefer:posts).reduce((a,b)=>!a||U.dist2(s.player.x,s.player.y,b.x,b.y)<U.dist2(s.player.x,s.player.y,a.x,a.y)?b:a,null);
  }
  return {actOf,progress,entry,prepare,sync,local,crossing,travel,startFerry,update,puzzle,turn,align,cross,listen,vow,nearest};
})();
