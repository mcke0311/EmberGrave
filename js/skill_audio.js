/* Recorded combat presentation. No gameplay timers, save data, or Math.random.
   Sfx owns the AudioContext and supplies the existing SFX bus on init. */
'use strict';
const SkillAudio = (() => {
  const {recipes, families} = SkillAudioCatalog;
  const LIMITS = Object.freeze({voices:24, sameCue:4, sustains:6});
  const phases = {activate:0, release:1, impact:2, end:3, sustain:4};
  const legacyNames = new Set('swing bow hit crit arrowHit fireHit slam roar firebolt frost zap blast curse portal potion shrine click vox_bone vox_beast'.split(' '));
  const impactNames = new Set(['hit','crit','arrowHit','fireHit']);
  const textures = [...new Set([...Object.values(families).flat(), ...Object.values(recipes).flatMap(r=>[r.release,r.impact,r.accent,r.contact])].filter(Boolean))];
  let ac=null, bus=null, volume=null, ready=null, current=null, transaction=null, serial=0, seed=0x683dab;
  let world=null, ownerIds=new WeakMap(), nextOwner=0, enabled=true, paused=false;
  const buffers=new Map(), voices=new Set(), retiring=new Set(), sustained=new Map(), recent=new Map(), previousTakes=new Map();
  const stats={played:0,dropped:0,coalesced:0,peak:0,failed:[],legacy:0};
  const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function identity(owner){
    if(!owner||typeof owner!=='object')return 0;
    if(!ownerIds.has(owner))ownerIds.set(owner,++nextOwner);
    return ownerIds.get(owner);
  }
  function scope(id, context, callback){
    const previous=current;
    current=id&&recipes[id]?{...context,id}:null;
    try{return callback();}finally{current=previous;}
  }
  function init(context, destination, volumes){
    if(ready)return ready;
    ac=context;volume=volumes;
    // Tame overlapping skill tails before they reach the world mix.
    bus=ac.createDynamicsCompressor();
    bus.threshold.value=-15;bus.knee.value=12;bus.ratio.value=5;
    bus.attack.value=.004;bus.release.value=.12;
    const headroom=ac.createGain();headroom.gain.value=.7;bus.connect(headroom);headroom.connect(destination);
    // Prioritize one take per material. Starting every fetch together can
    // exhaust the browser's request buffers during the first scene.
    const queue=[1,2,3].flatMap(take=>textures.map(texture=>texture+'_'+take));
    const retried=new Set();
    async function loadNext(){
      while(queue.length){
        const key=queue.shift();
        try{
          const response=await fetch(new URL('assets/sound-effects/skills/'+key+'.wav',document.baseURI),{cache:'no-cache'});
          if(!response.ok)throw Error('HTTP '+response.status);
          buffers.set(key,await ac.decodeAudioData(await response.arrayBuffer()));
        }catch(error){
          if(error.name==='TypeError'&&!retried.has(key)){
            retried.add(key);queue.push(key);continue;
          }
          stats.failed.push(key);console.warn('Could not load skill sound '+key+':',error);
        }
      }
    }
    ready=Promise.all(Array.from({length:6},loadNext));
    return ready;
  }
  function stopVoice(voice, fade=.045){
    if(!voices.has(voice)&&!retiring.has(voice))return;
    voices.delete(voice);retiring.delete(voice);if(fade)retiring.add(voice);
    if(voice.emitter&&sustained.get(voice.emitter)===voice)sustained.delete(voice.emitter);
    const t=ac.currentTime;
    for(const {source,gain} of voice.nodes){
      if(fade){gain.gain.cancelAndHoldAtTime(t);gain.gain.linearRampToValueAtTime(0,t+fade);source.stop(t+fade+.005);}
      else {source.stop();source.disconnect();gain.disconnect();}
    }
  }
  function stopAll(owner){
    for(const v of [...voices])if(!owner||v.owner===owner)stopVoice(v);
    if(!owner){recent.clear();previousTakes.clear();}
  }
  // Keep one-shot attacks out of looping fields. Overlap the last 60 ms of
  // the bed with its start, then loop from the sample just after that overlap.
  const loops=new Map();
  function sustainBuffer(key, clip){
    if(loops.has(key))return loops.get(key);
    if(!ac.createBuffer||!clip.getChannelData)return clip;
    const raw=clip.getChannelData(0),start=Math.round(raw.length*.29),end=Math.round(raw.length*.82);
    const overlap=Math.min(Math.round(clip.sampleRate*.06),Math.floor((end-start)/3));
    const length=end-start-overlap;
    if(length<2||overlap<2)return clip;
    const buf=ac.createBuffer(1,length,clip.sampleRate),data=buf.getChannelData(0);
    data.set(raw.subarray(start+overlap,end));
    for(let i=0;i<overlap;i++){
      const k=i/(overlap-1),at=length-overlap+i;
      data[at]=data[at]*(1-k)+raw[start+i]*k;
    }
    loops.set(key,buf);
    return buf;
  }
  // Preparation, release, contact, secondary detail, relative speed.
  // The projectile can outlive the loadout that launched it.
  const weapons = {
    fist:     ['cloth','cloth','blood',null,1.18],
    sword:    ['cloth','blade','steel',null,1],
    axe:      ['cloth','blade','steel','roots',.86],
    mace:     ['chain','cloth','shield','blood',.83],
    dagger:   ['cloth','blade','blood','blade',1.3],
    spear:    ['cloth','blade','arrow','steel',1.09],
    wand:     ['cloth','cloth','arrow','latch',1.24],
    staff:    ['cloth','wind','arrow','roots',.91],
    bow:      ['draw','bow','arrow',null,1],
    crossbow: ['latch','bow','arrow','latch',1.15],
    fang:     ['cloth','growl','blood','blade',1.26],
    brute:    ['breath','growl','blood','stone',.84],
    stone:    ['roots','cloth','stone','blood',.76],
    apex:     ['growl','blade','blood','growl',.89]
  };
  const elements = {fire:'fire',cold:'frost',light:'storm',poison:'poison',shadow:'hex',earth:'earth'};
  const contacts = {wraith:'shadow',treant:'roots',ooze:'rot'};
  const trapSet = new Set(['barbed','frosttrap','powder','caltrop','dragnet']);
  function selectRecipe(id,context){
    const base=recipes[id];
    if(!base?.family)return null;
    const {phase,owner,emitter,target,elem}=context;
    const main=owner?.equip?.main, shot=emitter?.kind==='arrow';
    const weapon=shot?'bow':owner?.form || main?.cat || (owner?.stats?.ranged?'bow':'fist');
    const row={...base};
    let prep=families[base.family][0];
    if(id==='basic'){
      const [draw,release,impact,detail,rate]=weapons[weapon]||weapons.sword;
      row.family=shot||weapon==='bow'||weapon==='crossbow'?'bow':owner?.form?'nature':'steel';
      prep=draw;row.release=release;row.impact=impact;row.contact=detail;
      row.rate=rate*(main?.twoHand && !main.ranged && !owner?.form && !shot ? .87 : 1);
      if(weapon==='mace'||weapon==='axe')row.weight*=1.13;
      if(weapon==='mace'&&main?.baseId==='cudgel'){prep='cloth';row.impact='roots';}
    }
    if(trapSet.has(row.motif))prep='cloth';
    // Recruiting a bowman or a mage and firing one of their missiles are
    // separate actions. Don't use the summoning sound for subsequent shots.
    if(emitter?.kindId==='bowman'){row.release='bow';row.accent=null;}
    if(emitter?.kindId==='skel_mage'){row.release='rot';row.accent='wind';}
    if(row.family==='bow'&&main?.cat==='crossbow'&&!emitter?.kindId){
      prep='latch';row.accent='latch';
      if(id!=='basic')row.rate*=1.1;
    }
    let texture=phase==='activate'?prep:phase==='release'?row.release:
      phase==='impact'?row.impact:families[row.family][phases[phase]];
    let accent=phase==='release'?row.accent:phase==='impact'?row.contact:null;
    if(phase==='impact'){
      // Preserve each authored impact unless the actual damage was converted.
      const converted=elements[elem];
      const natural=converted===row.family || (elem==='shadow' && (row.family==='shadow'||row.motif==='mark'));
      if(converted && !natural){
        accent=texture;
        texture=families[converted][2];
      }else if(!converted && (shot || row.family==='bow')){
        texture='arrow';
        if(shot && id==='coordinated_assault')accent='steel';
      }
      if(!converted && ['steel','blood','arrow','shield'].includes(texture)){
        const material=target?.def?.sounds, sprite=target?.def?.sprite;
        const hit=contacts[sprite] || (sprite==='gargoyle'&&material==='brute' ? 'stone' : {metal:'steel',bone:'bone'}[material]);
        if(hit){
          if(texture==='arrow')accent=hit;
          else if(texture!==hit){accent=texture==='blood'?'blade':texture;texture=hit;}
        }else if(target?.def && texture==='steel'){
          texture='blood';accent='steel';
        }
      }
    }
    if(phase==='end'&&emitter?.kindId){
      texture=emitter.companyRole?'chain':emitter.kindId==='ent'?'roots':emitter.beast?'blood':'bone';
    }
    return {texture,accent,rate:row.rate,weight:row.weight};
  }
  // The host sends the contact, not a copy of the monster, weapon or actor.
  // Reconstruct with the local mix and the owner's replicated equipment.
  function relay(id,phase,context){
    const {owner,emitter,target,crit,elem,charge,periodic,trigger,level}=context;
    if(!owner?._coopId || context.remote || phase==='sustain')return;
    const point=target||emitter;
    Coop.visual?.('skill',{skill:id,phase,ownerId:owner._coopId,elem,crit,charge,periodic,trigger,level,
      x:point?.x,y:point?.y,material:target?.def?.sounds,sprite:target?.def?.sprite,kind:emitter?.kind,kindId:emitter?.kindId,
      beast:emitter?.beast||undefined,companyRole:emitter?.companyRole||undefined});
  }
  function play(id, phase, context={}){
    context={...context,phase};
    if(!Object.hasOwn(recipes,id)||!Object.hasOwn(phases,phase)||context.owner?.dead)return null;
    if(recipes[id].passive&&(!context.trigger||context.trigger!==recipes[id].trigger))return null;
    if(typeof Coop!=='undefined' && Coop.active && Coop.authority)relay(id,phase,context);
    if(!enabled||paused||!ac||ac.state!=='running'||!volume.master||!volume.sfx)return null;
    const recipe=selectRecipe(id,context);
    if(!recipe)return null;
    const emitter=context.emitter||context.owner;
    if(phase==='sustain'&&(!emitter||typeof emitter!=='object'))return null;
    if(phase==='sustain'&&sustained.has(emitter))return sustained.get(emitter).handle;
    const cue=id+':'+phase, key=identity(emitter)+':'+cue, t=ac.currentTime;
    // Simultaneous area contacts form one impact instead of one voice per foe.
    const last=recent.get(key);
    if(phase!=='sustain'&&last!==undefined&&t-last<(phase==='impact' ? .07 : .025)){stats.coalesced++;return null;}
    const {texture,accent}=recipe;if(!texture)return null;
    const lastTake=previousTakes.get(texture)||0;
    let take=1+Math.floor(random()*3);if(take===lastTake)take=take%3+1;
    // Use another decoded take of this material if a file is still loading.
    if(!buffers.has(texture+'_'+take)){
      const other=[1,2,3].find(n=>n!==lastTake&&buffers.has(texture+'_'+n));
      take=other||lastTake;
    }
    const keyName=texture+'_'+take;
    let buffer=buffers.get(keyName);
    if(!buffer){stats.dropped++;return null;}
    if(phase==='sustain')buffer=sustainBuffer(keyName,buffer);
    previousTakes.set(texture,take);recent.set(key,t);
    if(recent.size>512)for(const [k,at] of recent)if(t-at>2)recent.delete(k);
    let siblings=[...voices].filter(v=>v.cue===cue);
    while(siblings.length>=LIMITS.sameCue)stopVoice(siblings.shift(),0);
    if(phase==='sustain'&&sustained.size>=LIMITS.sustains){stats.dropped++;return null;}
    while(voices.size+retiring.size>=LIMITS.voices){
      const oldest=retiring.values().next().value||[...voices].find(v=>v.phase==='sustain')||voices.values().next().value;
      stopVoice(oldest,0);
    }
    // Emphasize contact over the wind-up. Lower the level of repeated tails
    // without changing the timing or number of gameplay events.
    const point=context.target||emitter;
    const listener=(typeof Game!=='undefined' && Game.state?.player)||context.owner;
    const dx=(point?.x-listener?.x)||0, dy=(point?.y-listener?.y)||0;
    const distance=1/(1+.095*Math.max(0,Math.hypot(dx,dy)-3));
    const crowd=distance/Math.sqrt(1+.08*voices.size+.14*siblings.length);
    const level=({activate:.14,release:.5,impact:.56,end:.21,sustain:.092})[phase]*crowd
      *recipe.weight*(context.crit?1.15:1)*(context.trigger ? .35 : 1)*(context.level??1)*(context.periodic ? .58 : 1)
      *(Number.isFinite(context.charge) ? .65+.35*clamp(context.charge,0,1) : 1);
    const voice={id:++serial,skill:id,cue,phase,owner:context.owner,emitter:phase==='sustain'?emitter:null,nodes:[],at:t};
    const pan=ac.createStereoPanner();
    pan.pan.value=clamp((dx-dy)*.07,-.65,.65);
    pan.connect(bus);voice.pan=pan;
    let remaining=0;
    const add=(buf,gainLevel,rate,delay=0)=>{
      const source=ac.createBufferSource(), gain=ac.createGain();
      source.buffer=buf;source.playbackRate.value=rate;
      source.loop=phase==='sustain';
      source.connect(gain);gain.connect(pan);
      const start=t+delay, duration=buf.duration/rate;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(gainLevel,start+(phase==='sustain' ? .16 : .002));
      if(phase!=='sustain'){
        const end=start+Math.max(.04,duration);
        gain.gain.setValueAtTime(gainLevel,Math.max(start+.008,end-.065));
        gain.gain.linearRampToValueAtTime(0,end);
      }
      remaining++;voice.nodes.push({source,gain});
      source.onended=()=>{
        source.disconnect();gain.disconnect();remaining--;
        if(!remaining){voices.delete(voice);retiring.delete(voice);pan.disconnect();if(voice.emitter&&sustained.get(voice.emitter)===voice)sustained.delete(voice.emitter);}
      };
      source.start(start);if(phase!=='sustain')source.stop(start+duration+.01);
    };
    const rate=recipe.rate*(.97+random()*.06)*(phase==='impact' ? .94 : 1);
    add(buffer,level,rate);
    if(accent && accent!==texture){
      const detail=buffers.get(accent+'_'+take);
      if(detail)add(detail,level*(phase==='release' ? .39 : .47),rate*.97,.009);
    }
    if(phase==='impact' && context.crit){
      // A critical keeps the material of the hit and adds weight underneath.
      const extra=texture==='blood'||accent==='blood'?'shield':'blood';
      const body=buffers.get(extra+'_'+take);
      if(body && extra!==texture && extra!==accent)add(body,level*.54,rate*.83,.014);
    }
    voice.handle=Object.freeze({stop:()=>stopVoice(voice),get active(){return voices.has(voice);}});
    voices.add(voice);if(voice.emitter)sustained.set(voice.emitter,voice);
    stats.played++;stats.peak=Math.max(stats.peak,voices.size+retiring.size);
    events.push({id,phase,texture,accent,rate,t,emitter:identity(emitter)});if(events.length>128)events.shift();
    return voice.handle;
  }
  function legacy(name){
    if(!current||!legacyNames.has(name))return false;
    stats.legacy++;
    if(transaction && transaction.owner===current.owner)return true;
    // Dedicated hit hooks carry the effective element and actual contact point.
    const phase=impactNames.has(name)?'impact':'release';
    if(phase==='release'&&current.released)return true;
    play(current.id,phase,{...current,crit:name==='crit'});return true;
  }
  function markRelease(owner){if(transaction && transaction.owner===owner)transaction.delayed=true;}
  function cast(owner,id,callback){
    const previous=transaction;
    const oldForm=owner.form,oldStance=owner.stance,held=owner.drawing;
    const tx={owner,id,delayed:false};transaction=tx;
    let result;
    try{result=scope(id,{owner,emitter:owner},callback);}finally{transaction=previous;}
    if(!result || (held && held===owner.drawing && held.sourceSkill===id))return result;
    if((oldForm&&!owner.form)||(oldStance&&!owner.stance)){
      play(id,'end',{owner});forms.set(owner,owner.form||null);return result;
    }
    // Source ownership must also work when the visual effects module is absent.
    for(const key of ['siphon','drawing','charging','leaping','spinning','dashing'])if(owner[key])owner[key].sourceSkill??=id;
    play(id,'activate',{owner});
    if(!tx.delayed&&!owner.drawing)play(id,'release',{owner});
    return result;
  }
  function release(owner,id){
    if(current && current.id===id && current.owner===owner)current.released=true;
    if(!owner.dead)play(id,'release',{owner});
  }
  function passive(owner,trigger,context={}){
    if(!owner?.skills)return;
    const key='passive:'+identity(owner)+':'+trigger,t=ac?.currentTime ?? (typeof Game!=='undefined' ? Game.state?.time : 0) ?? 0;
    if(recent.has(key)&&t-recent.get(key)<.3)return;recent.set(key,t);
    const rows=Object.entries(recipes).filter(([id,r])=>r.passive&&r.trigger===trigger&&owner.skills[id]>0);
    for(const [id] of rows.slice(0,1))play(id,'impact',{owner,...context,trigger});
  }
  function update(state){
    if(!state?.player||state.player.dead){stopAll();world=state?.map||null;return;}
    if(world&&world!==state.map)stopAll();world=state.map;
    const p=state.player, live=new Map();
    for(const key of ['siphon','drawing','spinning'])if(p[key]?.sourceSkill)live.set(p[key],{id:p[key].sourceSkill,owner:p});
    for(const f of state.fx||[])if(f.sourceSkill&&f.ttl>0&&['firewall','groundfield','cyclone'].includes(f.type))live.set(f,{id:f.sourceSkill,owner:f.owner||p});
    for(const [emitter,voice] of [...sustained])if(!live.has(emitter)||voice.owner?.dead){stopVoice(voice);if(!voice.owner?.dead)play(voice.skill,'end',{owner:voice.owner,emitter});}
    for(const [emitter,ctx] of live)if(!sustained.has(emitter))play(ctx.id,'sustain',{...ctx,emitter});
    const lastForm=forms.get(p);
    if(lastForm!==undefined&&lastForm!==p.form){
      const id=Object.keys(recipes).find(id=>typeof DATA!=='undefined'&&DATA.SKILLS[id]?.form===lastForm);
      if(id)play(id,'end',{owner:p});
    }
    forms.set(p,p.form||null);
  }
  let forms=new WeakMap();
  const events=[];
  function reset(){stopAll();forms=new WeakMap();ownerIds=new WeakMap();nextOwner=0;world=null;events.length=0;}
  function setPaused(value){if(paused===value)return;paused=value;if(value)stopAll();}
  function snapshot(){return {...stats,failed:[...stats.failed],voices:voices.size,totalVoices:voices.size+retiring.size,sustains:sustained.size,decoded:buffers.size,expected:textures.length*3,events:[...events]};}
  return {init,play,scope,cast,legacy,markRelease,release,passive,update,reset,stopAll,setPaused,recipes,LIMITS,
    get current(){return current;},get ready(){return ready;},get enabled(){return enabled;},
    setEnabled(value){enabled=!!value;if(!enabled)stopAll();},snapshot};
})();
