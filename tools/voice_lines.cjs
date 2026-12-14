// Enumerate the production script, including alternate paths for existing saves.
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
function lines() {
  const read = name => fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
  const {DATA:D,CinematicScenes} = vm.runInNewContext(read('data')+'\n'+read('cinematic_scenes')+'\n;({DATA,CinematicScenes})');
  const script = new Map();
  function add(speaker,text,window=null,scene=null) {
    if (!speaker || !text) throw Error('Missing speaker or line for '+speaker);
    const key=speaker+'\n'+text;
    const previous=script.get(key);
    if (!previous || window && (!previous.window || previous.window>window))
      script.set(key,{speaker,text,window,scene});
  }
  for(const d of CinematicScenes.all) for(const c of d.captions) add(c.speaker,c.text,c.to-c.at,d.id);
  const a=D.DIALOGUE;
  for(const [s,t] of Object.values(a.opening))add(s,t);
  for(const [,,,s,t] of a.ambient)add(s,t);
  for(const t of Object.values(a.bryn))add('Bryn',t);
  add('The Rimebound Captain',a.charge);
  for(const s of ['Mara','Iven']){add(s,a.follow);add(s,a.help);}
  add('sera',a.hearth);add('vael',a.choice);
  for(const entries of [a.board,a.aftermath,a.road])for(const text of Object.values(entries))add('narrator',text);
  for(const rows of Object.values(D.STORY_OBJECTS))for(const obj of rows){
    if(!a.story[obj.id])add('narrator',obj.text);
  }
  add('narrator',D.CINDERS.maskShadow);
  add('narrator',a.sella); add('narrator',a.reed);
  add('anwen',a.firstWords);add('anwen',a.anwen);
  for(const [s,t] of [...Object.values(a.story),...Object.values(a.crossings)])add(s,t);
  const questions=new Set(['Farewell.','I’ll find what walks the North.','Not now.']);
  for(const n of Object.values(D.NPCS)){
    for(const t of [...n.greet||[],...n.rescue||[]])add(n.id,t);
    for(const topic of n.talk||[]){questions.add(topic.q);add(n.id,topic.a);}
  }
  for(const topics of Object.values(D.STORY_TOPICS))for(const topic of topics)
    {questions.add(topic.q);add(topic.silent?'narrator':topic.id,topic.a);}
  for(const {speaker,q,before,after} of Object.values(D.RESIDENT_TALES)){
    questions.add(q);
    for(const text of [...before,...after])add(speaker,text);
  }
  for(const [speaker,news] of Object.entries(D.CAMP_NEWS))for(const {greet,q,a} of news){
    add(speaker,greet);questions.add(q);add(speaker,a);
  }
  for(const hero of Object.values(D.CLASSES).filter(c=>c.playable)){
    for(const q of questions)add('hero_'+hero.id,q);
  }
  for(const q of D.QUESTS){
    const s=q.giver==='board'?'narrator':q.giver;
    add(s,q.brief); add(s,q.done);
    if(q.reminder)add(s,q.reminder);
    const legacy=D.QUEST_JOURNEYS[q.id];
    if(legacy){add(s,legacy.legacy);add(s,legacy.legacyDone);}
  }
  for(const [id,m] of Object.entries(D.ENEMIES))for(const l of m.aggroLines||[])add(id,l);
  for (const region of Object.values(D.REGIONS)){
    add(...region.guide);
    for(const site of Object.values(region.sites))for(const line of site.lines)add(...line);
  }
  add(...D.ATLAS_GUIDE);
  for(const text of Object.values(D.ATLAS_LETTER))add('Bryn',text);
  for(const [,line] of Object.values(D.ATLAS_ENTRIES))add('narrator',line);
  for(const line of Object.values(D.CATHEDRAL_WHISPERS))add('narrator',line);
  for(const room of Object.values(D.CINDERS.whispers))for(const line of Object.values(room))add('narrator',line);
  for(const v of Object.values(D.CINDERS.vigils)){add('narrator',v.warning);add('narrator',v.fallen);}
  return [...script.values()];
}
if(require.main===module) console.log(JSON.stringify(lines()));
module.exports=lines;
