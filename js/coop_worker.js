'use strict';
globalThis.COOP_WORKER=true;
// Presentation ports are explicit: the simulation never creates DOM or GPU resources.
globalThis.window={matchMedia:()=>({matches:true})};
globalThis.Player3D={assets:{},update(){}};
const nothing=()=>{};
globalThis.UI=new Proxy({msg:message=>CoopRuntime.event('message',{message}),centerMsg:(title,message)=>CoopRuntime.event('message',{message:title+' '+(message||'')}),escOpen:()=>false,cinematicActive:()=>false},{get:(target,key)=>target[key]||nothing});
// Coalesce packs by cue within a single outgoing visual frame. Only send
// presentation fields. Game objects can contain cycles and private inventory.
function worldSound(name,detail,to){
  if(typeof name!=='string' || (!detail && SkillAudio.legacy(name)))return;
  if(!CoopRuntime.active || ['click','error','step'].includes(name))return;
  const frame=Game.state?._visuals;
  if(!frame || frame.some(e=>e.effect==='sound' && e.name===name && e.detail?.elem===detail?.elem && e.to===to))return;
  const {x,y,elem,fallback}=detail||{}, cue={x,y,elem,fallback};
  if(name==='pickup' && detail){
    const {kind,cat,slot,playerVisualFamily,baseId,materialTier}=detail;
    Object.assign(cue,{kind,cat,slot,playerVisualFamily,baseId,materialTier,belt:!!detail.belt});
  }else if(name==='potion')cue.mana=!!(detail?.mana||detail?.manaPct);
  else if(name==='block')cue.woodShield=detail?.equip?.off?.baseId==='buckler';
  else if(name==='land')Object.assign(cue,{form:detail?.form,surfaceId:detail?.surfaceId});
  else if(name==='die_flesh'||name==='die_bone'||name.startsWith('vox_')){
    const {kindId,companyRole,beast,isBoss,def}=detail||{};
    Object.assign(cue,{kindId,companyRole:!!companyRole,beast:!!beast,isBoss,def:{sprite:def?.sprite,sounds:def?.sounds}});
  }
  CoopRuntime.visual('sound',{name,to,detail:cue});
}
globalThis.Sfx=new Proxy({vol:{},play:worldSound,voice:(speaker,line,scope)=>CoopRuntime.visual('voice',{speaker,line,scope}),
  stopCombatVoice:speaker=>CoopRuntime.visual('silenceCombatant',{speaker}),
  playSkill:(skill,phase,detail)=>SkillAudio.play(skill,phase,detail)},{get:(target,key)=>target[key]||nothing});
importScripts(...['utils.js','data.js','unique_powers.js','data_overrides.js','combat_refinements.js','adventure_upgrades.js','regions.js','boss_vfx.js','boss_encounters.js','skill_perks.js','sprite_manifest.js','act1_animation_catalog.js','prop_interactions.js','mapgen.js','navigation.js','items.js','lootfilter.js','skill_audio_catalog.js','skill_audio.js','enemy_skills.js','act2_enemy_combat.js','act2_enemy_animation.js','act3_enemy_animation.js','act1_enemy_animation.js','act4_enemy_animation.js','act5_enemy_animation.js','entities.js','management.js','coop_protocol.js','coop_store.js','coop_codec.js','coop_replication.js','coop_commands.js','game.js','coop_runtime.js'].map(path=>path+'?v=embergrave-coop-14'+(['game.js','coop_runtime.js'].includes(path)?'&patch=cinematics-4':path==='coop_commands.js'?'&patch=item-persistence-1':['items.js','entities.js'].includes(path)?'&patch=mobile-inventory-1':'')+(['data.js','sprite_manifest.js','prop_interactions.js','mapgen.js','entities.js','coop_codec.js','game.js','coop_runtime.js'].includes(path)?'&quests=1':'')+(['mapgen.js','sprite_manifest.js','coop_codec.js','entities.js','game.js','coop_runtime.js'].includes(path)?'&layout=7&art=passages-3':'')+
  (['data.js','skill_perks.js','entities.js','coop_commands.js','game.js'].includes(path)?'&tempo=1':'')+'&command=1'+
  (['data.js','boss_encounters.js','entities.js','game.js'].includes(path)?'&voices=2':'')+
  (['game.js','boss_encounters.js','sprite_manifest.js'].includes(path)?'&bindings=1':'')+
  (['game.js','coop_runtime.js','data.js','entities.js','boss_encounters.js'].includes(path)?'&introductions=1':'')+
  (['game.js','coop_runtime.js','data.js','mapgen.js','entities.js','act1_enemy_animation.js','sprite_manifest.js'].includes(path)?'&oathsworn=1':'')+
  (['data.js','unique_powers.js','boss_encounters.js','skill_perks.js','sprite_manifest.js','skill_audio_catalog.js','entities.js','coop_codec.js','game.js'].includes(path)?'&rites=1':'')+
  (['prop_interactions.js','mapgen.js','items.js','management.js','coop_commands.js','game.js','coop_runtime.js'].includes(path)?'&altars=1':'')+
  (['data.js','entities.js','skill_perks.js','coop_runtime.js','coop_codec.js'].includes(path)?'&bonecraft=1':'')+
  (path==='game.js'?'&mending=1':'')+
  (['data.js','game.js','boss_encounters.js','coop_runtime.js'].includes(path)?'&embershards=1':'')+
  (['sprite_manifest.js','entities.js','game.js'].includes(path)?'&summons=2':'')+
  (path==='mapgen.js'?'&snowbanks=1':['entities.js','game.js'].includes(path)?'&banner-aura=1':'')+'&sfx=2'));
if(CoopProtocol.BUILD!=='embergrave-coop-14')throw Error('Mixed co-op worker build. Reload the game.');
const Coop=CoopRuntime;
let last=performance.now(),accumulator=0,started=false;
setInterval(()=>{
  const now=performance.now();accumulator=Math.min(.15,accumulator+(now-last)/1000);last=now;
  if(!started){accumulator=0;return;}
  try{while(accumulator>=1/30){Coop.tick(1/30);accumulator-=1/30;}}
  catch(e){started=false;postMessage({type:'fatal',message:e.message,stack:e.stack});}
},8);
self.onmessage=async({data:m})=>{
  try{
    let value;
    if(m.type==='start'){value=await Coop.start(m.args);started=true;last=performance.now();}
    else if(m.type==='receive')value=await Coop.receive(m.from,m.payload);
    else if(m.type==='roster')Coop.roster(m.members);
    else if(m.type==='depart')value=await Coop.depart(m.playerId);
    else if(m.type==='status')Coop.setStatus(m);
    else if(m.type==='checkpoint')value=await Coop.checkpoint();
    else if(m.type==='retrySave')value=await Coop.retrySave();
    else if(m.type==='stop'){value=await Coop.stop();started=false;}
    else if(m.type==='metrics')value={...Coop.metrics,worlds:Coop.worlds.size,players:Coop.players.size};
    if(m.requestId)postMessage({type:'reply',requestId:m.requestId,value});
  }catch(e){if(m.requestId)postMessage({type:'reply',requestId:m.requestId,error:e.message});else postMessage({type:'fatal',message:e.message,stack:e.stack});}
};
