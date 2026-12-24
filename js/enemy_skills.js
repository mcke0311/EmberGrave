/* Act IV combat. Per-monster simulation state survives cached-map detours;
   no delayed callbacks, wall-clock timers, or mutations of the shared enemy catalog. */
'use strict';
const EnemySkills=(()=>{
  const zones=new Set(['cathedral1','cathedral2','cathedral_cinderwatch','cathedral_bastion']);
  const windups={slam:'watchBell',rush:'chargeUp',cleave:'equipBlade',prism:'propIce',rally:'roar',chorus:'reedChorus',heal:'shrine',blink:'curse'};
  const profiles=DATA.CATHEDRAL_ENEMY_SKILLS={
    bell_colossus:{enemy:'bell_colossus',basic:1,skills:{
      slam:{cd:8.5,windup:1.2,secondWindup:1.15,recovery:1.5,radius:3.2,inner:2.6,outer:6.4,
        heavy:true,mult:1.15,secondMult:1.35,element:'phys',color:'#ffc05c'}}},
    glass_widow:{enemy:'glass_widow',basic:.95,skills:{
      prism:{cd:7.5,windup:1.55,recovery:1.15,range:10,radius:4.5,width:2.15,
        heavy:true,mult:1.75,element:'light',color:'#6bfbee',accent:'#ff94d7'}}},
    phantom_lancer:{enemy:'phantom_lancer',basic:1,skills:{rush:{cd:6,windup:1.05,recovery:1.15,mult:1.45,range:10,speed:13,width:1.7}}},
    fallen_standard:{enemy:'fallen_standard',basic:.9,skills:{rally:{cd:9,windup:2.4,recovery:1.1,range:8}}},
    hollow_knight:{enemy:'hollow_knight',basic:1,skills:{cleave:{cd:6,windup:.8,recovery:.9,mult:1.25,radius:2.4,arc:100*Math.PI/180,guard:.3}}},
    choir_priest:{enemy:'choir_priest',basic:.8,element:'shadow',skills:{chorus:{cd:8,windup:1.45,recovery:.9,mult:1,radius:2.3,range:10},heal:{cd:8,windup:.9,recovery:.35,amount:30,range:6}}},
    soul_eater:{enemy:'soul_eater',basic:1,drain:.15,drainCap:.05,skills:{rush:{cd:7,windup:.65,recovery:.8,mult:1,range:5,speed:10,width:1.3}}},
    memory_wraith:{enemy:'memory_wraith',basic:.8,element:'shadow',skills:{blink:{cd:7,windup:.8,strikeWindup:.4,recovery:.8,mult:.9,radius:1.8,arc:Math.PI/2,range:8,slow:20,slowTime:1.25}}},
    cathedral_knight_guardian:{enemy:'hollow_knight',basic:1,elite:{id:'oathbound',name:'Oathbound',tint:'#b9aed8'},skills:{cleave:{cd:8,windup:.8,secondWindup:.7,recovery:1.3,mult:.8,radius:2.4,arc:100*Math.PI/180,guard:.3}}},
    cathedral_priest_guardian:{enemy:'choir_priest',basic:.8,element:'shadow',elite:{id:'echoing',name:'Echoing',tint:'#b9aed8'},skills:{heal:{cd:8,windup:.9,recovery:.35,amount:30,range:6},chorus:{cd:10,windup:1,recovery:1.1,mult:.65,radius:2.2,range:9,slow:20,slowTime:1.25}}},
  };
  // Story posts are assigned after monster creation. Only their named
  // Hierophants open with these variants of the ordinary choir cast.
  const chorus=profiles.choir_priest.skills.chorus;
  const sealChoruses={
    quieting_seal_0:{...chorus,inner:1.35,radius:3.8,color:'#a4e9ff'},
    quieting_seal_1:{...chorus,width:2.4,color:'#ffbf85'},
    quieting_seal_2:{...chorus,mult:.65,secondWindup:1.05,color:'#efafff'},
  };
  function profile(id,opts={},map=Game.state.map){
    if(!zones.has(map?.id))return null;
    const requested=profiles[opts.skillProfile];
    return requested?.enemy===id?requested:profiles[id]||null;
  }
  function eliteModifier(id,opts){const p=profile(id,opts);return p?.elite?{...p.elite,apply(){}}:null;}
  // Both rays share one hit per target. Use these same locked lines for
  // simulation, guest warnings and the two beams at the instant of impact.
  function crystalCross(m,target,s){
    const angle=Math.atan2(target.y-m.y,target.x-m.x);
    const arms=[angle,angle+Math.PI/2].map(a=>({
      kind:'line',x:target.x-Math.cos(a)*s.radius,y:target.y-Math.sin(a)*s.radius,
      angle:a,width:s.width,length:2*s.radius
    }));
    return {kind:'cross',x:target.x,y:target.y,arms};
  }
  const contains=(s,x,y)=>s.kind==='cross'?s.arms.some(arm=>BossEncounters.contains(arm,x,y)):BossEncounters.contains(s,x,y);
  const los=(map,a,b)=>U.los((x,y)=>MapGen.walkable(map,x,y),a.x,a.y,b.x,b.y);
  const disabled=(m,t)=>m.stunT>0||m.frozen>t||m.feared>t||m.pulled||m.beckon?.until>t||m.fleeUntil>t;
  const interrupted=(m,p,t)=>p.dead||disabled(m,t);
  const circle=(p,radius)=>({kind:'circle',x:p.x,y:p.y,radius});
  const cone=(p,angle,s)=>({kind:'cone',x:p.x,y:p.y,angle,radius:s.radius,arc:s.arc});
  const windupTime=a=>a.id==='blink'&&a.step?(a.step===2?.85:a.s.strikeWindup):a.step&&a.s.secondWindup||a.s.windup;
  function create(m,opts){const p=profile(m.defId,opts);return p?new Controller(m,p,opts?.skillProfile||m.defId):null;}
  class Controller {
    constructor(mon,p,id){
      this.mon=mon;this.profile=p;this.id=id;this.world=Game.state;this.map=this.world.map;
      this.cooldowns={};this.basicCd=0;this.healLock=0;this.active=null;
      const rng=U.rng(U.hash(mon.defId+':'+mon.x+':'+mon.y)^(this.map.cathedral?.seed??this.world.seed??0));
      for(const [key,s]of Object.entries(p.skills))this.cooldowns[key]=s.heavy ? .25+rng()*.65 : s.cd*(.35+rng()*.55);
      if(p.enemy==='choir_priest')mon.def.projectile={speed:8,kind:'soulbolt',elem:'shadow'};
      if(p.enemy==='memory_wraith')mon.spriteOpts.weapon='none';
      this.stats={started:0,hits:0,healed:0,drained:0,canceled:0};
    }
    allies(radius=7){
      const m=this.mon;
      return this.world.monsters.filter(o=>o!==m&&!o.dead&&m.packId&&m.packId===o.packId&&m.allied(o)&&U.dist(m.x,m.y,o.x,o.y)<radius&&los(this.map,m,o));
    }
    remembered(zone,id){return this.map.id===zone&&this.world.flags&&DATA.CAMPAIGN.found(this.world,zone,id);}
    // Only presentation data crosses the worker boundary.
    visual(){
      const a=this.active;if(!a)return null;
      return {id:a.id,s:a.s,shape:this.warning(),step:a.step,stage:a.stage,remaining:a.remaining};
    }
    valid(){return Game.state===this.world&&Game.state.map===this.map&&!this.mon.dead&&(this.world.players||[this.world.player]).some(p=>!p.dead&&p.connected!==false)&&this.world.monsters.includes(this.mon)&&(!this.mon.bossOwner||this.mon.bossOwner.encounter?.active);}
    cancel(){if(this.active){this.stats.canceled++;this.active=null;this.mon.action=null;this.mon.path=null;this.mon.moving=false;}}
    warning(){const a=this.active;return a?.signature&&a.stage!=='recovery'?a.shape:null;}
    slot(shape,heavy){
      let count=0;
      for(const other of this.world.monsters){
        if(other.dead||other===this.mon)continue;
        const s=other.enemySkills?.warning();
        if(s){
          const distance=U.dist(s.x,s.y,shape.x,shape.y);
          // Leave room for both potential aftershocks, even on the first toll.
          if(distance<=13&&heavy&&other.enemySkills.active.s.heavy)return false;
          if(distance<=10)count++;
        }
        const e=other.encounter;if(e?.active&&e.stage==='windup'&&e.attack?.shapes.some(s=>U.dist(s.x,s.y,shape.x,shape.y)<=10))count++;
      }
      return count<2;
    }
    patientValid(target,s){return target&&!target.dead&&target!==this.mon&&!target.isBoss&&target.defId!=='choir_priest'&&!target.noHeal&&target.hp<target.maxHp&&
      (!this.mon.packId||target.packId===this.mon.packId)&&this.world.monsters.includes(target)&&U.dist(this.mon.x,this.mon.y,target.x,target.y)<=s.range&&los(this.map,this.mon,target);}
    patient(s){
      return this.world.monsters.filter(m=>this.patientValid(m,s)&&!(m.enemySkills?.healLock>0)&&
        !this.world.monsters.some(o=>o.enemySkills?.active?.id==='heal'&&o.enemySkills.active.target===m))
        .sort((a,b)=>(b.maxHp-b.hp)-(a.maxHp-a.hp))[0];
    }
    allowed(x,y){const m=this.mon,a=this.map.bossArena;return !a||(m.bossOwner?BossEncounters.insideArena(a,x,y,m.radius):!BossEncounters.insideArena(a,x,y,-m.radius));}
    clearPoint(x,y){
      const m=this.mon,map=this.map;
      if(!this.allowed(x,y)||!TerrainNavigation.clear(map,x,y,m.radius)||map.void?.[Math.floor(x)+Math.floor(y)*map.w])return false;
      // A second Revenant has to flank from another direction. Never mark a
      // landing already occupied by a guest or claimed by a winding-up blink.
      return ![...(this.world.players||[this.world.player]),...this.world.minions,...this.world.monsters].some(o=>{
        if(o===m||o.dead)return false;
        const gap=m.radius+(o.radius||.3)+.15,a=o.enemySkills?.active;
        return U.dist(x,y,o.x,o.y)<gap||a?.id==='blink'&&!a.step&&a.stage==='windup'&&U.dist(x,y,a.point.x,a.point.y)<gap;
      });
    }
    blinkPoint(target){
      const angle=Math.atan2(target.y-this.mon.y,target.x-this.mon.x);
      for(const offset of [Math.PI/2,-Math.PI/2,Math.PI,0,Math.PI*.75,-Math.PI*.75]){
        const x=target.x+Math.cos(angle+offset)*1.6,y=target.y+Math.sin(angle+offset)*1.6;
        if(this.clearPoint(x,y))return {x,y};
      }
      return null;
    }
    rushShape(target,s){
      const m=this.mon,d=U.dist(m.x,m.y,target.x,target.y),angle=Math.atan2(target.y-m.y,target.x-m.x);
      let length=0,previous={x:m.x,y:m.y};
      // Carry the lancer through the target. Include the exact endpoint
      // even for diagonal lanes whose length is not a multiple of 0.1.
      const limit=Math.min(s.range,d+(m.defId==='phantom_lancer'?.5:0));
      for(let i=1;i<=Math.ceil(limit*10);i++){
        const t=Math.min(limit,i/10);
        const x=m.x+Math.cos(angle)*t,y=m.y+Math.sin(angle)*t;
        if(!this.allowed(x,y)||!TerrainNavigation.segment(this.map,previous.x,previous.y,x,y,m.radius))break;length=t;previous={x,y};
      }
      return length>=1.5?{kind:'line',x:m.x,y:m.y,angle,width:s.width,length}:null;
    }
    start(id,target){
      const m=this.mon,seal=id==='chorus'&&m.defId==='choir_priest'&&this.map.id==='cathedral2'&&sealChoruses[m.guardGroup];
      const s=seal||this.profile.skills[id];
      if(!s||!this.valid()||this.active||this.cooldowns[id]>0&&!(seal&&!this.stats.started))return false;
      if(['rush','blink'].includes(id)&&m.movementLocked())return false;
      let shape,point;
      const d=target?U.dist(m.x,m.y,target.x,target.y):Infinity;
      if(id==='rally'){
        if(this.remembered('cathedral_bastion','bastion_beacon')&&this.remembered('cathedral_bastion','bastion_bell'))return false;
        if(!this.allies(s.range).length||d>13)return false;
        shape=circle(m,1);
      }else if(id==='heal'){target=this.patient(s);if(!target)return false;shape=circle(target,.75);}
      else if(!target||target.dead||target.untargetable||!los(this.map,m,target))return false;
      else if(id==='slam'){if(d>s.radius)return false;shape=circle(m,s.radius);}
      else if(id==='prism'){if(d>s.range)return false;shape=crystalCross(m,target,s);}
      else if(id==='cleave'){if(d>s.radius+.3)return false;shape=cone(m,Math.atan2(target.y-m.y,target.x-m.x),s);}
      else if(id==='rush'){if(d<=3||d>s.range)return false;shape=this.rushShape(target,s);}
      else if(id==='blink'){if(d<=4||d>s.range)return false;point=this.blinkPoint(target);if(point)shape=circle(point,m.radius+.3);}
      else if(id==='chorus'){
        if(d>s.range)return false;
        if(s.inner)shape={kind:'ring',x:target.x,y:target.y,radius:s.radius,inner:s.inner};
        else if(s.width)shape={kind:'line',x:m.x,y:m.y,angle:Math.atan2(target.y-m.y,target.x-m.x),length:s.range,width:s.width};
        else shape=circle(target,s.radius);
      }
      if(!shape||!this.slot(shape,s.heavy))return false;
      this.cooldowns[id]=s.cd;
      this.active={id,s,target,point,shape,stage:'windup',remaining:s.windup,signature:true,hit:new Set(),step:0,
        aim:target?{x:target.x,y:target.y}:null};
      this.stats.started++;this.pose(s.windup);Sfx.play(windups[id]||'chargeUp',m);return true;
    }
    pose(duration){const m=this.mon;m.path=null;m.moving=false;const a=this.active;if(a?.aim)m.face(a.aim.x,a.aim.y);m.startAction(['heal','chorus','bolt','blink'].includes(a?.id)?'cast':'attack',duration);}
    renderPose(o){
      const a=this.active;if(!a||this.mon.dead)return;
      o.state=['heal','chorus','bolt','blink'].includes(a.id)?'cast':'attack';
      const windup=windupTime(a)||.35;
      o.t=a.stage==='recovery'?.5+.5*(1-a.remaining/a.s.recovery):a.stage==='rush'?.5:
        a.id==='cleave'&&!a.step?.12:.1+.35*(1-a.remaining/windup);
      o.ex.castColor=a.s.color||(a.id==='heal'?'#a4d8da':'#c6b3ed');o.ex.walkPh=undefined;
    }
    recover(){
      const a=this.active,m=this.mon;if(!a)return;
      if(m.defId==='soul_eater')this.withdraw=.72;
      if(m.defId==='phantom_lancer'&&a.id==='rush'&&!a.struck){
        a.exposed=true;Game.addFloat(m.x,m.y,'Exposed','#ffd173');
      }
      a.stage='recovery';a.remaining=a.s.recovery;m.action=null;m.moving=false;
    }
    physicalMult(source,elem,detail){
      const a=this.active;
      if((!elem||elem==='phys')&&source&&!detail?.uniqueDot){
        if(a?.exposed)return 1.35;
        if(a?.id==='cleave'&&a.stage!=='windup'&&Math.cos(Math.atan2(source.y-this.mon.y,source.x-this.mon.x)-a.shape.angle)<0)return 1.35;
        if(this.allies().some(o=>{
          if(disabled(o,this.world.time))return false;
          const skill=o.enemySkills?.active;
          if(skill?.stage==='windup'&&['rally','chorus','heal'].includes(skill.id))return true;
          if(o.defId!=='hollow_knight'||skill||!o.aggro)return false;
          // A sentinel can screen only an attack that crosses its shield.
          const dx=o.x-this.mon.x,dy=o.y-this.mon.y,sx=source.x-this.mon.x,sy=source.y-this.mon.y;
          const dist2=dx*dx+dy*dy,cross=dx*sy-dy*sx;
          return dist2<9&&dx*sx+dy*sy>dist2&&cross*cross<=sx*sx+sy*sy;
        }))return .75;
      }
      if(!a||a.id!=='cleave'||a.stage!=='windup'||a.step!==0||!source||detail?.uniqueDot||(elem&&elem!=='phys'))return 1;
      const direction=Math.atan2(source.y-this.mon.y,source.x-this.mon.x)-a.shape.angle;
      return Math.abs(Math.atan2(Math.sin(direction),Math.cos(direction)))<=a.s.arc/2?1-a.s.guard:1;
    }
    formationBonus(){
      // Break a file or draw a soldier away to remove the coordinated attack.
      if(!this.mon.packId||this.map.id==='cathedral_cinderwatch')return 1;
      return this.allies(7).some(o=>o.aggro&&!disabled(o,this.world.time))?1.32:1;
    }
    hit(target,mult,elem='phys',{accuracy=false,drain=false,slow=0,slowTime=0,extras=false,heavy=false}={}){
      const m=this.mon;if(m.dead||target.dead||target.untargetable||target.groundImmune)return 0;
      if(accuracy&&Math.random()>U.clamp(.62+(m.lvl-(target.lvl||this.world.player.lvl))*.03,.35,.92)){Game.addFloat(target.x,target.y,'miss','#9a9a9a');return 0;}
      if(m.blindUntil>this.world.time&&Math.random()<.7)return 0;
      if(target.stats?.dodge>0&&Math.random()*100<target.stats.dodge){Game.addFloat(target.x,target.y,'evade','#b0a0d0');return 0;}
      if(target.tryBlock?.(m)){Sfx.play('block',target);return 0;}
      // Heavy attacks are balanced on their own, even with a full escort.
      const before=Math.max(0,target.hp),damage=U.rf(...m.def.dmg)*(m.def.dmgMult||1)*2.2*m.witherMult()*mult*(heavy?1:this.formationBonus());
      target.takeDamage(damage,m,elem);
      if(extras){
        for(const [kind,value]of Object.entries(m.def.elemDmg||{}))if(!target.dead)target.takeDamage(value*2,m,kind);
        if(m.def.poison&&!target.dead)target.takeDamage(m.def.poison,m,'poison');
        if(m.def.chillOnHit&&m.def.elemDmg){slow=Math.max(slow,30);slowTime=Math.max(slowTime,m.def.chillOnHit);}
      }
      const actual=Math.max(0,before-Math.max(0,target.hp));
      if(target.stats?.thorns>0&&!m.dead&&elem==='phys')m.takeDamage(target.stats.thorns,target);
      if(actual>0){
        this.stats.hits++;
        if(slow&&!target.dead){const previous=target.slowT>0?target.slowPct||0:0;target.slowT=Math.max(target.slowT||0,slowTime*(1-(target.stats?.ccReduce||0)/100));target.slowPct=Math.max(previous,slow);}
        if(drain&&!m.dead&&!m.noHeal){const amount=Math.max(0,Math.min(actual*this.profile.drain,m.maxHp*this.profile.drainCap,m.maxHp-m.hp));m.hp+=amount;this.stats.drained+=amount;if(amount>0)Game.addNova(m.x,m.y,.45,'#b6a2d1');}
      }
      return actual;
    }
    area(a,shape=a.shape){
      for(const t of [...(this.world.players||[this.world.player]),...this.world.minions]){
        if(this.mon.dead||!this.valid())break;
        if(t.dead||t.untargetable||a.hit.has(t)||!contains(shape,t.x,t.y)||!los(this.map,this.mon,t))continue;
        a.hit.add(t);
        const mult=a.step&&a.s.secondMult||a.s.mult;
        this.hit(t,mult,a.s.element||(a.id==='cleave'?'phys':'shadow'),a.s);
      }
    }
    finishWindup(){
      const a=this.active,m=this.mon;if(!a)return;
      if(a.id==='rally'){
        for(const ally of this.allies(a.s.range)){
          if(!ally.enemySkills)continue;
          ally.enemySkills.basicCd=0;
          for(const key of Object.keys(ally.enemySkills.cooldowns))ally.enemySkills.cooldowns[key]*=.5;
          Game.addNova(ally.x,ally.y,.6,'#ffd173');
        }
      }else if(a.id==='heal'){
        if(this.patientValid(a.target,a.s)&&!(a.target.enemySkills?.healLock>0)){
          const healed=Math.min(a.s.amount,a.target.maxHp-a.target.hp);a.target.hp+=healed;if(a.target.enemySkills)a.target.enemySkills.healLock=8;
          this.stats.healed+=healed;Game.addNova(a.target.x,a.target.y,.8,'#a4d8da');Game.addFloat(a.target.x,a.target.y,'+'+Math.round(healed),'#a4d8da');Sfx.play('heal',a.target);
        }
      }else if(a.id==='blink'&&a.step===0){
        if(!this.clearPoint(a.point.x,a.point.y)){this.recover();return;}
        Game.addNova(m.x,m.y,.6,'#b6a2d1');m.x=a.point.x;m.y=a.point.y;m.path=null;Sfx.play('portal',m);
        a.step=1;a.shape=cone(m,Math.atan2(a.aim.y-m.y,a.aim.x-m.x),a.s);a.remaining=a.s.strikeWindup;this.pose(a.remaining);return;
      }else if(a.id==='rush'){Sfx.play('swing',m);a.stage='rush';a.remaining=a.shape.length/a.s.speed;a.progress=0;this.pose(a.remaining);return;}
      else if(a.id==='bolt'){
        if(m.blindUntil>this.world.time&&Math.random()<.7)Game.addFloat(m.x,m.y,'blind','#9aa0a8');
        else if(!a.target.dead&&los(this.map,m,a.aim)){Game.spawnProjectile({x:m.x,y:m.y,tx:a.aim.x,ty:a.aim.y,speed:8,kind:'soulbolt',elem:'shadow',fromPlayer:false,mon:m,bossMult:this.profile.basic*this.formationBonus()});Sfx.play('curse',m);}
      }else if(a.id==='basic'){
        if(!a.target.dead&&U.dist(m.x,m.y,a.target.x,a.target.y)<=m.def.range+a.target.radius+m.radius+.4&&los(this.map,m,a.target))
          this.hit(a.target,this.profile.basic,this.profile.element||'phys',{accuracy:true,drain:!!this.profile.drain,extras:true});
        Sfx.play(this.profile.element==='shadow'?'curse':'swing',m);
      }else{
        this.area(a);
        if(a.id==='slam'){
          Sfx.play('slam',m);
          Game.addNova(a.shape.x,a.shape.y,a.shape.radius,a.s.color,{breakProps:false});
        }else if(a.id==='prism'){
          Sfx.play('stormHit',m);
          for(const [i,arm] of a.shape.arms.entries()){
            Game.beamFx(arm.x,arm.y,arm.x+Math.cos(arm.angle)*arm.length,arm.y+Math.sin(arm.angle)*arm.length,i?a.s.accent:a.s.color);
          }
        }else{
          Sfx.play(a.id==='cleave'?'swing':'shadowHit',a.shape);Game.addNova(a.shape.x,a.shape.y,.55,a.id==='cleave'?'#d8c9a6':'#b6a2d1');
        }
        if(this.active!==a||m.dead)return;
        if(a.id==='blink'&&a.step===1&&!this.remembered('cathedral_cinderwatch','cinder_memorial')){
          // The second strike repeats the committed cone at the first location.
          a.step=2;a.hit.clear();a.remaining=.85;this.pose(a.remaining);return;
        }
        if(a.s.secondWindup&&a.step===0){
          if(a.id==='slam')a.shape={kind:'ring',x:a.shape.x,y:a.shape.y,inner:a.s.inner,radius:a.s.outer};
          a.step=1;a.hit.clear();a.remaining=a.s.secondWindup;this.pose(a.remaining);return;
        }
      }
      this.recover();
    }
    advanceRush(dt){
      const a=this.active,m=this.mon,old=a.progress,next=Math.min(a.shape.length,old+a.s.speed*dt);
      const x=a.shape.x+Math.cos(a.shape.angle)*next,y=a.shape.y+Math.sin(a.shape.angle)*next;
      if(!this.allowed(x,y)||!TerrainNavigation.segment(this.map,m.x,m.y,x,y,m.radius)){this.recover();return;}
      const segment={...a.shape,x:m.x-Math.cos(a.shape.angle)*.2,y:m.y-Math.sin(a.shape.angle)*.2,length:next-old+.4};
      m.x=x;m.y=y;m.moving=true;a.progress=next;
      if(!a.struck)for(const t of [...(this.world.players||[this.world.player]),...this.world.minions].filter(t=>!t.dead&&!t.untargetable).sort((x,y)=>U.dist(m.x,m.y,x.x,x.y)-U.dist(m.x,m.y,y.x,y.y))){
        if(contains(a.shape,t.x,t.y)&&contains(segment,t.x,t.y)){a.struck=true;this.hit(t,a.s.mult,'phys');break;}
      }
      if(next>=a.shape.length-1e-8)this.recover();
    }
    tick(dt,player,map){
      this.frameDt=dt;
      if(!this.valid()||map!==this.map){this.cancel();return false;}
      for(const key of Object.keys(this.cooldowns))this.cooldowns[key]=Math.max(0,this.cooldowns[key]-dt);
      this.basicCd=Math.max(0,this.basicCd-dt);this.healLock=Math.max(0,this.healLock-dt);
      if(interrupted(this.mon,player,this.world.time)){this.cancel();return false;}
      if(!this.active)return false;
      let left=dt;
      for(let steps=0;this.active&&left>1e-9&&steps<8;steps++){
        const a=this.active,part=Math.min(left,a.remaining);left-=part;a.remaining-=part;
        if(a.stage==='rush'){this.advanceRush(part);if(this.active!==a)break;if(a.stage==='recovery')continue;}
        if(a.remaining<=1e-8){if(a.stage==='recovery'){this.active=null;this.mon.action=null;}else this.finishWindup();}
      }
      return true;
    }
    fight(player,map){
      if(!this.valid()||interrupted(this.mon,player,this.world.time)||this.active)return;
      const m=this.mon,target=m.pickTarget(player);if(!target)return;
      const dt=this.frameDt||1/60;
      if(m.defId==='soul_eater'&&this.withdraw>0){
        this.withdraw-=dt;
        if(m.stepToward(dt,2*m.x-target.x,2*m.y-target.y,1.2))return;
      }
      for(const key of ['rally','heal','chorus','cleave','rush','blink','slam','prism'])if(this.start(key,target))return;
      const d=U.dist(m.x,m.y,target.x,target.y),ranged=this.profile.enemy==='choir_priest',hasLos=los(map,m,target);
      const reach=ranged?m.def.range:m.def.range+target.radius+m.radius-.2;
      if(d<=reach&&hasLos&&this.basicCd<=0){
        const duration=ranged?.55:Math.min(.6,.9/m.def.atkRate),windup=ranged?.35:duration*.55;
        // Legacy ordinary attacks start their cooldown after the animation.
        // Include that occupied time so the new controller does not speed up basics.
        this.basicCd=1/m.def.atkRate+duration;
        this.active={id:ranged?'bolt':'basic',target,aim:{x:target.x,y:target.y},signature:false,stage:'windup',remaining:windup,s:{windup,recovery:duration-windup}};
        this.pose(duration);return;
      }
      if(!m.movementLocked()&&hasLos&&d>reach){
        if(m.defId==='soul_eater'&&d>2&&d<7){
          const side=(m.familyHome?.x??m.x)<(m.familyHome?.anchorX??target.x)?-1:1;
          if(m.wheel(dt,target,d*.65,side*.58,1.15))return;
        }
        if(m.packId&&m.familyHome){
          const rally=this.allies(9).find(o=>o.enemySkills?.active?.id==='rally'&&o.enemySkills.active.stage==='windup');
          if(rally||m.defId==='hollow_knight'&&d>4&&d<12){
            const anchor=rally||target,angle=Math.atan2(target.y-m.y,target.x-m.x);
            const home=m.familyHome;
            const lane=U.clamp((home.y-home.anchorY)*Math.cos(angle)-(home.x-home.anchorX)*Math.sin(angle),-2,2),depth=rally?2:-1;
            if(m.stepToward(dt,anchor.x+Math.cos(angle)*depth-Math.sin(angle)*lane,
              anchor.y+Math.sin(angle)*depth+Math.cos(angle)*lane,rally?1.35:1))return;
          }
        }
      }
      if(ranged&&hasLos&&d<5&&d>.001){const x=m.x+(m.x-target.x)/d*1.5,y=m.y+(m.y-target.y)/d*1.5;
        if(TerrainNavigation.segment(map,m.x,m.y,x,y,m.radius)){m.path=[{cx:x,cy:y}];m.moveAlong(this.frameDt||1/60,m.def.speed,map,this.world.monsters);return;}}
      if(d>reach||!hasLos)m.chase(this.frameDt||1/60,target,map,(x,y)=>MapGen.walkable(map,x,y));else{m.moving=false;m.path=null;}
    }
  }
  function cancelAll(){for(const m of Game.state.monsters||[])m.enemySkills?.cancel();}
  function reserveBossWarning(encounter){
    if(!zones.has(Game.state.map?.id))return;
    // Boss timing takes priority. Cancel excess ordinary warnings immediately,
    // including when a boss starts after two enemies have already committed.
    let kept=0;
    for(const m of Game.state.monsters){const c=m.enemySkills,s=c?.warning();if(!s||m.dead)continue;
      if(encounter.attack.shapes.some(b=>U.dist(b.x,b.y,s.x,s.y)<=10)&&++kept>1)c.cancel();
    }
  }
  function draw(ctx,cam){
    if(typeof CombatReadability==='undefined')return;
    for(const m of Game.state.monsters){
      if(m.enemySkills?.draw){m.enemySkills.draw(ctx,cam);continue;}
      const a=m.enemySkills?.active||m.cathedralCast,s=m.enemySkills?.warning()||m.cathedralCast?.shape;
      if(m.dead||!s)continue;
      if(['heal','chorus','rally'].includes(a.id)){
        ctx.save();ctx.strokeStyle=a.id==='rally'?'#ffd173':'#90ebee';ctx.lineWidth=2;ctx.globalAlpha=.7;
        for(const ally of Game.state.monsters)if(!ally.dead&&ally!==m&&m.packId&&ally.packId===m.packId&&U.dist(m.x,m.y,ally.x,ally.y)<7&&los(Game.state.map,m,ally)){
          ctx.beginPath();ctx.moveTo(U.isoX(m.x,m.y)-cam.x,U.isoY(m.x,m.y)-cam.y-40);
          ctx.lineTo(U.isoX(ally.x,ally.y)-cam.x,U.isoY(ally.x,ally.y)-cam.y-34);ctx.stroke();
        }
        ctx.restore();if(a.id!=='chorus')continue;
      }
      const warn=(part,color)=>CombatReadability.warning(ctx,()=>CombatReadability.trace(ctx,part,cam,Game.state.map,m.surfaceId),part,cam,1-a.remaining/windupTime(a),Game.state.map.zone,color);
      if(s.kind==='cross'){
        warn(s.arms[0],a.s.color);warn(s.arms[1],a.s.accent);
      }else warn(s,a.s.color||'#ddbadf');
    }
  }
  return {profiles,profile,eliteModifier,create,cancelAll,reserveBossWarning,draw,contains};
})();
