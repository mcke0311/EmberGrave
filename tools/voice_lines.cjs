// Enumerate the production script, including alternate paths for existing saves.
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function lines() {
  const read = name => fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
  const {DATA:D,CinematicScenes} = vm.runInNewContext(read('data')+'\n'+read('cinematic_scenes')+'\n;({DATA,CinematicScenes})');
  const script = new Map();
  function add(speaker,text,cue,window=null) {
    if (!speaker || !text) throw Error('Missing speaker or line for '+speaker);
    const key=speaker+'\n'+text;
    const previous=script.get(key);
    if (!previous || window && (!previous.window || previous.window>window))
      script.set(key,{speaker,text,window,cue});
  }
  for(const d of CinematicScenes.all) for(const [i,c] of d.captions.entries())
    add(c.speaker,c.text,'scene.'+d.id+'.'+i,+(c.to-c.at).toFixed(3));
  const a=D.DIALOGUE;
  const deadlines={awakening:2.8,bossIntro:3};
  for(const [stage,[s,t]] of Object.entries(a.opening))add(s,t,'opening.'+stage,deadlines[stage]);
  for(const [id,,,s,t] of a.ambient)add(s,t,'ambient.'+id);
  for(const [id,t] of Object.entries(a.bryn))add('Bryn',t,'hint.'+id);
  add('The Rimebound Captain',a.charge,'opening.charge');
  for(const s of ['Mara','Iven']){add(s,a.follow,'opening.follow');add(s,a.help,'opening.help');}
  add('sera',a.hearth,'hearth');add('vael',a.choice,'choice');
  for(const [id,[s,t]] of Object.entries(D.HUNT.lines))add(s,t,'hunt.'+id);
  for(const [id,e] of Object.entries(D.HUNT.endings))add('sera',e.line,'ending.'+id);
  for(const kind of ['board','aftermath','road'])for(const [id,t] of Object.entries(a[kind]))add('narrator',t,kind+'.'+id);
  for(const rows of Object.values(D.STORY_OBJECTS))for(const obj of rows){
    if(!a.story[obj.id])add('narrator',obj.text,'object.'+obj.id);
  }
  add('narrator',D.CINDERS.maskShadow,'object.maskShadow');
  add('narrator',a.sella,'written.sella');add('narrator',a.reed,'written.reed');
  add('anwen',a.firstWords,'story.firstWords');add('anwen',a.anwen,'story.anwen');
  for(const kind of ['story','crossings'])for(const [id,[s,t]] of Object.entries(a[kind]))add(s,t,kind+'.'+id);
  const questions=new Set(['Farewell.',D.HUNT.promise,'Not now.']);
  for(const n of [...Object.values(D.NPCS),...Object.values(D.RESIDENT_DIALOGUE)]){
    const s=n.speaker||n.id;
    for(const kind of ['greet','rescue'])for(const [i,t] of (n[kind]||[]).entries())add(s,t,kind+'.'+s+'.'+i);
    for(const [i,topic] of (n.talk||[]).entries()){questions.add(topic.q);add(s,topic.a,'talk.'+s+'.'+i);}
  }
  for(const topics of Object.values(D.STORY_TOPICS))for(const topic of topics)
    {questions.add(topic.q);add(topic.silent?'narrator':topic.id,topic.a,'testimony.'+topic.id);}
  for(const {speaker,q,before,after} of Object.values(D.RESIDENT_TALES)){
    questions.add(q);
    for(const [when,lines] of Object.entries({before,after}))
      for(const [i,t] of lines.entries())add(speaker,t,when+'.'+speaker+'.'+i);
  }
  for(const [speaker,news] of Object.entries(D.CAMP_NEWS))for(const {when,greet,q,a} of news){
    add(speaker,greet,'news.'+when+'.0');questions.add(q);add(speaker,a,'news.'+when+'.1');
  }
  for(const hero of Object.values(D.CLASSES).filter(c=>c.playable)){
    for(const q of questions)add('hero_'+hero.id,q,'hero');
  }
  for(const q of D.QUESTS){
    const s=q.giver==='board'?'narrator':q.giver;
    for(const kind of ['brief','done','reminder'])if(q[kind])add(s,q[kind],kind+'.'+q.id);
    const legacy=D.QUEST_JOURNEYS[q.id];
    if(legacy){add(s,legacy.legacy,'brief.'+q.id);add(s,legacy.legacyDone,'done.'+q.id);}
  }
  for(const [id,m] of Object.entries(D.ENEMIES))for(const [i,l] of (m.aggroLines||[]).entries())
    add(m.aggroSpeakers?.[i]||id,l,'combat.'+id+'.'+i);
  for (const region of Object.values(D.REGIONS)){
    add(...region.guide,'guide');
    for(const [id,site] of Object.entries(region.sites))for(const [i,line] of site.lines.entries())add(...line,'site.'+id+'.'+i);
  }
  add(...D.ATLAS_GUIDE,'guide');
  for(const [id,text] of Object.entries(D.ATLAS_LETTER))add('Bryn',text,'letter.'+id);
  for(const [,line] of Object.values(D.ATLAS_ENTRIES))add('narrator',line,'atlas');
  for(const line of Object.values(D.CATHEDRAL_WHISPERS))add('narrator',line,'whisper');
  for(const room of Object.values(D.CINDERS.whispers))for(const line of Object.values(room))add('narrator',line,'whisper');
  for(const v of Object.values(D.CINDERS.vigils)){add('narrator',v.warning,'warning');add('narrator',v.fallen,'fallen');}
  for(const npc of Object.values(D.NPCS))for(const t of npc.talk||[]){
    if(t.after)add(npc.id,t.after.a,'after.'+npc.id+'.'+t.after.when);
  }
  for(const q of D.QUESTS)for(const [count,line] of Object.entries(q.rescueBrief||{}))
    add(q.giver,line,'brief.'+q.id+'.'+count);
  for(const q of D.QUESTS)for(const [target,line] of Object.entries(D.QUEST_REMINDERS[q.id]||{}))
    add(q.giver,line,'reminder.'+q.id+'.'+target);
  return [...script.values()];
}
if(require.main===module) console.log(JSON.stringify(lines()));
module.exports=lines;
