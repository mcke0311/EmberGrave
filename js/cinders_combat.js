/* Act V. The controller advances on simulation time. Each beat snapshots its
   geometry once, then shares those shapes between warning and impact. */
'use strict';
const CindersCombat=(()=>{
  const reducedMotion=globalThis.window?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const profiles={
    ironhorn:    {move:'ram',      min:0,range:11,cd:6,  windup:1.05,recovery:1.3, mult:1.65,elem:'phys',  color:'#ffd079',sound:'vox_beast'},
    brand_scribe:{move:'brand',    min:0,range:10,cd:7,  windup:1.05,recovery:.95, mult:1.18,elem:'fire',  color:'#ff9748',sound:'firebolt'},
    ash_jackal:  {move:'pounce',   min:3,range:7, cd:5,  windup:.75, recovery:.7,  mult:1.2, elem:'fire',  color:'#ffad6d',sound:'vox_beast'},
    gorewing:    {move:'scald',    min:0,range:6, cd:6,  windup:1,   recovery:1.05,mult:1.2, elem:'fire',  color:'#ff7254',sound:'roar'},
    marrow_eel:  {move:'teeth',    min:0,range:9, cd:6,  windup:.87, recovery:.85, mult:1.18,elem:'phys',  color:'#b6fbe2',sound:'vox_bone'},
    pallbearer:  {move:'procession',min:0,range:12,cd:9, windup:1.8, recovery:.8,  mult:.95, elem:'shadow',color:'#75f8c6',sound:'curse'},
    kiln_beetle: {move:'boil',     min:0,range:8, cd:6.8,windup:1.45,recovery:1.1, mult:1.45,elem:'fire',  color:'#ff863f',sound:'slagCall'},
    gilt_dancer: {move:'encore',   min:0,range:7, cd:6.7,windup:1.15,recovery:1.25,mult:1.14,elem:'phys',  color:'#ffdb88',sound:'danceCall'},
    crown_warden:{move:'edict',    min:0,range:7, cd:8.5,windup:2.3, recovery:1.6, mult:1.5, elem:'shadow',color:'#8ce1ff',sound:'guardCall'},
    kiln_tyrant: {move:'eruption', min:0,range:8, cd:6.5,windup:1.25,recovery:1.55,mult:1.35,elem:'fire',  color:'#ffb148',sound:DATA.CINDERS.vigils.kiln_tyrant.cue},
    tithe_keeper:{move:'tithe',    min:0,range:12,cd:6.8,windup:1.45,recovery:1.35,mult:1.4, elem:'shadow',color:'#71fbe5',sound:DATA.CINDERS.vigils.tithe_keeper.cue},
    mask_weaver: {move:'mirrors',  min:0,range:10,cd:5.9,windup:1.3, recovery:1.3, mult:1.45,elem:'shadow',color:'#f994fc',sound:DATA.CINDERS.vigils.mask_weaver.cue}
  };
  const pos=p=>({x:p.x,y:p.y});
  const offset=(p,angle,d)=>({x:p.x+Math.cos(angle)*d,y:p.y+Math.sin(angle)*d});
  const bearing=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
  const circle=(p,radius)=>({kind:'circle',...pos(p),radius});
  const ring=(p,inner,radius)=>({...circle(p,radius),kind:'ring',inner});
  const line=(p,angle,length,width)=>({kind:'line',...pos(p),angle,length,width});
  const cone=(p,angle,radius,arc)=>({kind:'cone',...pos(p),angle,radius,arc});
  const found=(s,id)=>DATA.CAMPAIGN.found(s,s.map.id,id);
  const profile=m=>DATA.CINDERS.battlefields.includes(m.combatMap?.id)&&profiles[m.defId];
  function restore(p,fraction){
    const st=p.stats;
    p.healLife(Math.min(st.maxHp-p.hp,st.maxHp*fraction));
    p.mana=Math.min(st.maxMana,p.mana+st.maxMana*fraction*2);
  }
  class Controller {
    constructor(m){
      this.mon=m;this.world=m.combatWorld;this.map=m.combatMap;this.profile=profile(m);
      const r=U.rng(U.hash(m.defId+':'+m.x+':'+m.y)^this.world.seed);
      this.side=r()<.5?-1:1;
      this.cooldown=r()*(m.isBoss?.35:1.35);this.basicCd=r()*1.4;this.active=null;this.withdraw=0;this.casts=0;
    }
    valid(){
      const m=this.mon;
      return Game.state===this.world&&this.world.map===this.map&&!m.dead&&!m.castInterrupted()&&this.world.monsters.includes(m);
    }
    cancel(){
      if(!this.active)return;
      this.active=null;const m=this.mon;
      m.action=null;m.moving=false;m.path=null;m.jumpZ=0;
    }
    protects(ally){
      const m=this.mon,a=this.active;
      return a?.id==='edict'&&a.stage==='windup'&&this.valid()&&!ally.dead&&!ally.isBoss&&
        m.packId&&m.packId===ally.packId&&m.allied(ally)&&dist(m,ally)<=7&&m.combatLos(ally);
    }
    physicalMult(){
      const m=this.mon;
      if(this.active?.exposed)return 1.35;
      if(this.map.id==='throne'&&!m.isBoss&&m.packId&&this.world.monsters.some(o=>
        o.defId==='crown_warden'&&o.enemySkills?.protects(m)))return .5;
      return 1;
    }
    onStruck(source){
      const a=this.active,p=this.world.player;
      if(!a||a.countered||p.dead||source!==p&&source?.owner!==p||!this.valid())return;
      if(a.id==='edict'&&a.stage==='windup'&&dist(this.mon,source)<a.shapes[0].inner){
        a.broken=true;
        this.recover(a);
        Game.addFloat(this.mon.x,this.mon.y,'Guard broken','#c6efff');Sfx.play('propIce');
        return;
      }
      if(!a.exposed)return;
      a.countered=true;
      restore(p,.12);
      Game.addFloat(p.x,p.y,'Riposte','#ffda83');
    }
    releaseSoul(p){
      const m=this.mon,s=this.world,pack=m.packId;
      if(!pack||!pack.startsWith(this.map.id+':pack:')||s!==Game.state||s.map!==this.map||
        !m.dead||p.dead||dist(m,p)>16||!s.monsters.includes(m))return;
      // Chained deaths can unwind after every member is already dead.
      const freed=this.map.freedSouls??=new Set();
      if(freed.has(pack)||s.monsters.some(o=>!o.dead&&o.packId===pack))return;
      freed.add(pack);m.freedAt=s.time;
      restore(p,.35);
      Game.addFloat(p.x,p.y,'Soul freed','#91f6df');
      Sfx.play('soulFreed');
    }
    warning(){const a=this.active;return a?.stage!=='recovery'&&a?.shapes[0]||null;}
    visual(){
      const a=this.active;
      return a&&{id:a.id,stage:a.stage,remaining:a.remaining,duration:a.duration,shapes:a.shapes,color:a.color};
    }
    statusText(){
      const a=this.active;
      if(!a?.beats)return '';
      if(a.exposed)return a.countered?'Exposed · +35% damage':'Exposed · strike to recover';
      const kind=a.shapes[0].kind;
      if(a.id==='eruption')return kind==='ring'?'Aftershock · step in':kind==='cone'?'Pouring iron · move behind him':'Kiln rupture · step clear';
      if(a.id==='tithe')return kind==='ring'?'Soul tithe · stand in the eye':kind==='circle'?'Debt comes due · leave the eye':'Crossing chains · sidestep';
      return kind==='ring'?'Hollow crown · stand inside':'Stolen faces · slip between the beams';
    }
    renderPose(pose){
      const a=this.active;if(!a)return;
      pose.state=this.mon.def.projectile?'cast':'attack';
      pose.t=(a.stage==='recovery'?.5:0)+.5*(1-a.remaining/a.duration);
    }
    allies(){
      const m=this.mon;
      return this.world.monsters.filter(o=>o!==m&&!o.dead&&!o.isBoss&&!o.noHeal&&o.packId&&o.packId===m.packId&&
        o.hp<o.maxHp&&m.allied(o)&&dist(o,m)<=8&&m.combatLos(o));
    }
    // Do not let two packs bury a tell under other attacks. Keep guard and
    // ambient packs on separate clocks, but reserve warning space locally.
    room(){
      let count=0;
      for(const o of this.world.monsters){
        if(o===this.mon||o.dead||!o.enemySkills?.warning()||dist(o,this.mon)>18)continue;
        count++;
      }
      return count<2;
    }
    canCross(q){
      const m=this.mon,map=this.map;
      return !m.movementLocked()&&!this.world.players.some(p=>!p.dead&&dist(p,q)<m.radius+p.radius)&&
        m.supportedPoint(q.x,q.y)&&!map.hazard[(q.x|0)+(q.y|0)*map.w]&&
        TerrainNavigation.segment(map,m.x,m.y,q.x,q.y,m.radius);
    }
    plan(target){
      const m=this.mon,p=this.profile,d=dist(m,target),a=bearing(m,target);
      if(d<p.min||d>p.range)return;
      const beats=[];
      const beat=(shapes,duration=p.windup)=>beats.push({shapes,duration});
      const low=m.hp<=m.maxHp*.5;
      switch(p.move){
        case 'ram':case 'pounce':{
          const ram=p.move==='ram';
          // At point-blank range the Ironhorn can only sweep its horns.
          // The same punish window rewards getting behind the sweep.
          if(ram&&d<3){beat([cone(m,a,3.3,1.6)]);break;}
          if(m.movementLocked())return;
          const limit=ram?Math.min(12,d+2):d;
          let length=0,prev=m;
          for(let i=1;i<=Math.ceil(limit*8);i++){
            const t=Math.min(i/8,limit),q=offset(m,a,t);
            if(!TerrainNavigation.segment(this.map,prev.x,prev.y,q.x,q.y,m.radius)||this.map.hazard[(q.x|0)+(q.y|0)*this.map.w])break;
            prev=q;length=t;
          }
          if(length<d-.35)return;
          const lane=line(m,a,length,1.95);
          beat([ram?lane:circle(prev,1.75)]);
          beats[0].lane=lane;
          break;
        }
        case 'brand':{
          // Parallel brands close on the locked center lane.
          const stripe=x=>line(offset(m,a+Math.PI/2,x),a,11,1.85);
          beat([stripe(-2.25),stripe(2.25)]);beat([stripe(0)],.87);break;
        }
        case 'scald':
          for(const side of [this.side,-this.side])beat([cone(m,a+side*.49,6.2,1.24)],beats.length?.8:p.windup);
          break;
        case 'teeth':
          for(const x of [Math.max(1.2,d-2.5),Math.max(3.5,d),Math.max(5.8,d+2.5)]){
            const q=offset(m,a,x);if(!m.combatLos(q)||!MapGen.walkable(this.map,q.x,q.y))break;
            beat([circle(q,1.75)],beats.length?.55:p.windup);
          }break;
        case 'procession':{
          const allies=this.allies();
          if(allies.length){
            beat(allies.map(o=>circle(o,1)));beats[0].healing=allies;beats[0].channelHp=m.hp;
          }else beat([ring(target,1.25,3.8)],1.15);
          break;
        }
        case 'boil':
          beat([circle(target,2.7)]);break;
        case 'encore':{
          // She cuts through the marked position, then turns back. A locked
          // dancer may never step through a closed door or snap to the hero.
          const q=offset(m,a,d+2.2);
          if(!this.canCross(q))return;
          beat([line(m,a,d+2.2,1.95)]);
          beat([cone(q,a+Math.PI,4.6,1.43)],1);
          beats[1].pivot=q;
          break;
        }
        case 'edict':
          beat([ring(m,2.45,7.25)]);break;
        case 'eruption':
          if(low&&this.casts%2){
            beat([cone(m,a,8.4,1.35)]);beat([cone(m,a+Math.PI,8.4,1.35)],.8);
          }else{
            beat([circle(m,3.8)]);
            if(!found(this.world,'forge_intake'))beat([ring(m,3.5,8.5)],1.05);
            if(!found(this.world,'forge_exhaust'))beat([circle(target,2.45)],.92);
          }
          break;
        case 'tithe':
          // Stand in the eye, then leave it. A stolen ledger breaks the drain.
          if(this.casts%2){
            for(const side of [1,-1])beat([line(offset(target,a+side*2.35,6),a+side*2.35+Math.PI,12,2.6)],beats.length?.9:1.25);
          }else{
            beat([ring(target,1.7,5.7)]);beat([circle(target,2.35)],1);
            if(low)beat([ring(target,1.7,5.7)],1.05);
          }
          break;
        case 'mirrors':{
          const copies=[line(m,a,11,2.2)];
          for(const [side,id] of [[1,'fear_glass'],[-1,'mercy_glass']]){
            if(found(this.world,id))continue;
            const q=offset(target,a+side*2.08,4.7);
            if(MapGen.walkable(this.map,q.x,q.y)&&m.combatLos(q)&&!this.map.hazard[(q.x|0)+(q.y|0)*this.map.w])
              copies.push({...line(q,bearing(q,target),9.4,1.9),reflection:true});
          }
          beat(copies);
          if(low)beat([ring(target,2.2,5.6)],1.1);
          break;
        }
      }
      return beats.length?beats:null;
    }
    sound(id){
      // Rival packs also fight when the hero can't see them.
      if(dist(this.mon,this.world.player)<=16)Sfx.play(id,this.mon);
    }
    pose(){
      const m=this.mon,a=this.active;
      m.path=null;m.moving=false;m.face(a.aim.x,a.aim.y);
      m.startAction(m.def.projectile?'cast':'attack',a.duration);
    }
    begin(target,beats){
      const m=this.mon,p=this.profile,special=!!beats;
      const windup=m.def.projectile ? .45 : .36;
      this.active={id:special?p.move:'basic',color:p.color,target,aim:pos(target),stage:'windup',step:0,beats,
        ...(special?beats[0]:{shapes:[],duration:windup}),hit:new Set()};
      this.active.remaining=this.active.duration;
      if(special){
        this.cooldown=p.cd;this.casts++;this.side*=-1;this.sound(p.sound);
      }else this.basicCd=1/m.def.atkRate+windup;
      this.pose();
    }
    hit(t,mult,elem,basic=false){
      const m=this.mon;
      if(m.dead||!m.eligibleTarget(t)||!basic&&t.groundImmune||!m.combatLos(t))return;
      if(m.blindUntil>this.world.time&&Math.random()<.7||t.stats?.dodge>0&&Math.random()*100<t.stats.dodge||t.tryBlock?.(m))return;
      const damage=U.rf(...m.def.dmg)*(m.def.dmgMult||1)*2.2*m.witherMult()*mult;
      const dealt=m.dealAttack(t,damage,elem,basic);
      if(dealt>0&&t.stats?.thorns>0&&elem==='phys'&&!m.dead)m.takeDamage(t.stats.thorns,t);
      if(dealt>0&&!basic&&m.defId==='tithe_keeper'&&!m.dead&&!m.noHeal&&!found(this.world,'tithe_book')){
        const heal=Math.min(m.maxHp-m.hp,Math.ceil(dealt*.4));
        if(heal>0){m.hp+=heal;Game.addFloat(m.x,m.y,'+'+heal,'#70fada');}
      }
    }
    basic(a){
      const m=this.mon,t=a.target,p=m.def.projectile;
      if(!m.eligibleTarget(t)||!m.combatLos(t))return;
      if(p){
        if(!m.combatLos(a.aim)||m.blindUntil>this.world.time&&Math.random()<.7)return;
        Game.spawnProjectile({...p,x:m.x,y:m.y,tx:a.aim.x,ty:a.aim.y,fromPlayer:false,mon:m,bossMult:m.isBoss?.7:.65});
        this.sound(m.combatSound(p.elem,p.kind));
      }else if(dist(m,t)<=m.def.range+m.radius+t.radius+.25){
        this.hit(t,m.isBoss?.76:.68,m.def.meleeElem||'phys',true);this.sound('hit');
      }
    }
    impact(a){
      const m=this.mon,p=this.profile;
      if(a.healing){
        const nearby=this.allies();
        for(const ally of a.healing)if(nearby.includes(ally)){
          ally.hp=Math.min(ally.maxHp,ally.hp+Math.ceil(ally.maxHp*.25));
          Game.addNova(ally.x,ally.y,.85,p.color,{breakProps:false});
        }
        this.sound('heal');return;
      }
      // The beetle's own brood is vulnerable to the same marked explosion.
      // Never allow a stray shot to finish a ruler or a separate guard post.
      if(a.id==='boil'&&m.packId){
        const blast=a.shapes[0];
        for(const ally of this.world.monsters){
          if(ally.dead||ally.isBoss||!m.allied(ally)||ally.packId!==m.packId||
            !BossEncounters.contains(blast,ally.x,ally.y)||!m.combatLos(ally,blast))continue;
          m.dealAttack(ally,ally.maxHp*.42,'fire');
          if(m.dead)return;
        }
      }
      // Overlaps, including three reflected beams, pay at most one hit per beat.
      for(const t of m.hostileTargets()){
        if(a.hit.has(t)||!a.shapes.some(s=>BossEncounters.contains(s,t.x,t.y)&&m.combatLos(t,s)))continue;
        a.hit.add(t);this.hit(t,p.mult,p.elem);
        if(m.dead)return;
      }
      this.sound(a.id==='encore'?'swing':a.id==='mirrors'?'propIce':a.id==='boil'?'blast':m.attackSound(p.elem,'slam'));
      for(const s of a.shapes){
        if(s.kind==='line'||s.kind==='cone'){
          const q=offset(s,s.angle,s.length||s.radius);
          Game.beamFx(s.x,s.y,q.x,q.y,a.color);
        }else Game.addNova(s.x,s.y,s.radius,a.color,{breakProps:false});
      }
    }
    recover(a){
      const m=this.mon;
      if(a!==this.active)return;
      m.moving=false;m.jumpZ=0;m.action=null;
      a.stage='recovery';a.remaining=a.duration=a.beats?this.profile.recovery:.27;
      if(m.defId==='ash_jackal')this.withdraw=a.id==='pounce'?.85:.55;
      if(a.id==='ram'&&!a.hit.size||a.broken||m.isBoss&&a.beats){
        a.exposed=true;if(!m.isBoss&&!a.broken)Game.addFloat(m.x,m.y,'Exposed','#ffdb78');
      }
    }
    travel(a,dt){
      const m=this.mon,l=a.lane,d=l.length*(1-a.remaining/a.duration),q=offset(l,l.angle,d);
      if(m.movementLocked()||!TerrainNavigation.segment(this.map,m.x,m.y,q.x,q.y,m.radius)){
        this.recover(a);return;
      }
      const segment=line(m,l.angle,dt*l.length/a.duration+.01,l.width);
      m.x=q.x;m.y=q.y;m.moving=true;
      if(a.id==='pounce'){
        m.jumpZ=Math.sin(Math.PI*a.remaining/a.duration)*28;
        if(a.remaining<=1e-8)this.impact(a);
      }else{
        for(const t of m.hostileTargets()){
          if(a.hit.has(t)||!BossEncounters.contains(l,t.x,t.y)||!BossEncounters.contains(segment,t.x,t.y))continue;
          a.hit.add(t);this.hit(t,this.profile.mult,this.profile.elem);
          if(m.dead)return;
        }
      }
      if(a.remaining<=1e-8)this.recover(a);
    }
    resolve(a){
      if(a.lane){
        a.stage='travel';a.remaining=a.duration=a.id==='pounce'?.36:a.lane.length/13;
        this.sound('swing');return;
      }
      if(!a.beats)this.basic(a);else this.impact(a);
      if(a!==this.active)return;
      const next=a.beats?.[a.step+1];
      if(!next){this.recover(a);return;}
      if(next.pivot){
        if(!this.canCross(next.pivot)){this.recover(a);return;}
        const m=this.mon;
        // The line impact already drew the full crossing.
        m.x=next.pivot.x;m.y=next.pivot.y;this.sound('swing');
      }
      Object.assign(a,next);a.step++;a.remaining=a.duration;a.hit.clear();this.pose();
    }
    tick(dt,player,map){
      this.dt=dt;
      if(!this.valid()||map!==this.map||player.dead){this.cancel();return false;}
      this.cooldown-=dt;this.basicCd-=dt;
      if(!this.active)return false;
      const cast=this.active;
      if(cast.healing&&cast.stage==='windup'&&this.mon.hp<cast.channelHp){
        Game.addFloat(this.mon.x,this.mon.y,'Procession broken','#ffdb78');
        this.recover(cast);return true;
      }
      let left=dt;
      while(this.active&&left>1e-8){
        const a=this.active,part=Math.min(left,a.remaining);
        left-=part;a.remaining-=part;
        if(a.stage==='travel')this.travel(a,part);
        else if(a.remaining<=1e-8){
          if(a.stage==='recovery')this.cancel();
          else this.resolve(a);
        }
      }
      return true;
    }
    fight(player,map){
      if(!this.valid()||this.active||player.dead)return;
      const m=this.mon,t=m.pickTarget(player),dt=this.dt||1/60;
      if(!t||!m.eligibleTarget(t))return;
      const d=dist(m,t),los=m.combatLos(t),ranged=!!m.def.projectile;
      const reach=ranged?m.def.range:m.def.range+m.radius+t.radius-.2;
      if(this.withdraw>0){
        this.withdraw-=dt;
        if(d<5&&m.wheel(dt,t,6,this.side*.45,1.15))return;
      }
      if(los&&this.cooldown<=0&&m.packReady()&&this.room()){
        const beats=this.plan(t);
        if(beats){
          m.packReady(.92);this.begin(t,beats);return;
        }
      }
      // Attack in files. When the front line swings, the rest of the pack
      // shifts to the flanks instead of unloading seven hits into one tile.
      if(los&&d<=reach&&this.basicCd<=0&&m.packReady(.76)){this.begin(t,null);return;}
      if(!m.movementLocked()&&los){
        if(ranged&&d<m.def.keepDist-1&&m.wheel(dt,t,m.def.keepDist,this.side*.28,.9))return;
        if(!ranged&&!m.isBoss&&d<=reach&&!m.packReady()&&m.wheel(dt,t,reach+.25,this.side*.65,.76))return;
        if(m.defId==='ash_jackal'&&d>2&&d<9&&m.wheel(dt,t,d*.63,this.side*.55,1.15))return;
        if(m.defId==='mask_weaver'&&d>3&&d<10&&m.wheel(dt,t,d*.66,this.side*.4,1.25))return;
      }
      if(d>reach||!los)m.chase(dt,t,map,(x,y)=>MapGen.walkable(map,x,y));
      else{m.moving=false;m.path=null;}
    }
    draw(ctx,cam){
      const a=this.active,m=this.mon;
      if(!this.warning()||typeof CombatReadability==='undefined')return;
      const point=p=>[U.isoX(p.x,p.y)-cam.x,U.isoY(p.x,p.y)-cam.y-TerrainSurface.heightAt(this.map,p.x,p.y,m.surfaceId)*TerrainSurface.LIFT];
      if(a.healing){
        const [x,y]=point(m);ctx.save();
        for(const ally of a.healing)if(!ally.dead){
          const [tx,ty]=point(ally);ctx.strokeStyle=a.color;ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(x,y-42);ctx.quadraticCurveTo((x+tx)/2,Math.min(y,ty)-70,tx,ty-26);ctx.stroke();
        }
        ctx.restore();return;
      }
      if(a.id==='edict'){
        const [x,y]=point(m);ctx.save();
        ctx.strokeStyle=a.color;ctx.lineWidth=2.5;ctx.fillStyle='#defaff';
        for(const o of this.world.monsters)if(this.protects(o)){
          const [tx,ty]=point(o);
          ctx.beginPath();ctx.moveTo(x,y-42);ctx.lineTo(tx,ty-28);ctx.stroke();
          ctx.beginPath();ctx.moveTo(tx-6,ty-34);ctx.lineTo(tx+6,ty-34);
          ctx.lineTo(tx+5,ty-26);ctx.lineTo(tx,ty-22);ctx.lineTo(tx-5,ty-26);ctx.closePath();ctx.fill();
        }
        ctx.restore();
      }
      if(a.id==='boil'&&!reducedMotion?.matches){
        const [x,y]=point(m),[tx,ty]=point(a.shapes[0]),t=1-a.remaining/a.duration;
        const u=Math.max(0,(t-.35)/.65);
        ctx.save();ctx.translate(x+(tx-x)*u,y+(ty-y)*u-62*(1-u)-Math.sin(Math.PI*u)*96);
        ctx.shadowColor=a.color;ctx.shadowBlur=13;ctx.fillStyle='#ff7326';
        ctx.beginPath();ctx.arc(0,0,4+7*t,0,2*Math.PI);ctx.fill();ctx.fillStyle='#ffec82';
        ctx.beginPath();ctx.arc(0,0,2+4*t,0,2*Math.PI);ctx.fill();ctx.restore();
      }
      for(const s of a.shapes){
        const [x,y]=point(s);
        if(x< -650||y< -420||x>ctx.canvas.width/(cam.zoom||1)+650||y>ctx.canvas.height/(cam.zoom||1)+420)continue;
        const trace=()=>CombatReadability.trace(ctx,s,cam,this.map,m.surfaceId);
        CombatReadability.warning(ctx,trace,s,cam,a.stage==='travel'?1:1-a.remaining/a.duration,this.map.zone,a.color);
        if(s.reflection){
          ctx.save();ctx.translate(x,y);ctx.globalAlpha=.55;
          SpriteAssets.drawActor(ctx,m.spriteOpts,{...m.pose(),ang:s.angle});ctx.restore();
        }
      }
    }
  }
  return {profiles,create:m=>profile(m)?new Controller(m):null};
})();
