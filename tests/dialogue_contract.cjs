'use strict';
// Production speaker + displayed line -> one local performance. Verify the
// script from game data, rather than allowing stale catalogue text to pass.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {DATA:D,CinematicScenes:Scenes,VoiceCatalog:takes}=vm.runInNewContext(
  ['js/data.js','js/cinematic_scenes.js','js/voice_catalog.js'].map(read).join('\n')+'\n;({DATA,CinematicScenes,VoiceCatalog})'
);
const script=require('../tools/voice_lines.cjs')(),recorded=new Set(),portraits=new Set();
function take(s,t){
  assert.ok(s?.trim()&&t?.trim(),'empty line for '+s);
  const key=s+'\n'+t;
  assert.ok(Object.hasOwn(takes,key),'missing '+key);
  const [file,duration]=takes[key];
  assert.match(file,/^[a-f0-9]{16}$/);
  assert.ok(Number.isFinite(duration)&&duration>.25,'invalid duration for '+key);
  if(!recorded.has(file)){
    const audio=fs.readFileSync(path.join(root,'assets/voices/'+file+'.mp3'));
    assert.equal(createHash('sha256').update(audio).digest('hex').slice(0,16),file,'wrong recording for '+key);
    const size=audio.length;
    // Mono 64-kbit/s. A truncated or blank file must not silently pass.
    assert.ok(Math.abs(size/8000-duration)<.11,'file length for '+key);
    recorded.add(file);
  }
  return duration;
}
for(const {speaker,text,window,cue} of script){
  const duration=take(speaker,text);
  const words=text.match(/\w+(?:['’]\w+)*/g).length;
  if(words>=5)assert.ok(words*60/duration<=180,'rushed '+speaker+' '+text);
  if(window)assert.ok(duration<=window-.1+.001,'no room before next cue '+cue);
}
assert.equal(recorded.size,script.length,'every performance is a separate take');
assert.deepEqual(fs.readdirSync(path.join(root,'assets/voices')).filter(f=>f.endsWith('.mp3')).sort(),
  [...recorded].map(id=>id+'.mp3').sort(),'stale recordings');
assert.deepEqual(Object.keys(takes).sort(),script.map(r=>r.speaker+'\n'+r.text).sort());
const heroes=Object.values(D.CLASSES).filter(c=>c.playable);
assert.ok(heroes.length>=5);
for(const npc of Object.values(D.NPCS)){
  for(const line of npc.greet||[])take(npc.id,line);
  for(const {q,a} of npc.talk||[]){
    assert.equal(new Set(heroes.map(h=>takes['hero_'+h.id+'\n'+q][0])).size,heroes.length);
    take(npc.id,a);
  }
}
// The two timed transitions in the playable opening must leave room for
// each complete performance before the next speaker takes over.
for(const [stage,deadline] of [['awakening',2.8],['bossIntro',3]]){
  const [speaker,line]=D.DIALOGUE.opening[stage];
  assert.ok(take(speaker,line)<=deadline-.1,stage+' voice runs into next cue');
}
// Use the same selectors as the live conversation panel. Check the change
// at every landing and excavation, including an unrelated site's progress.
const state={flags:{regions:{}},quests:{},npcs:[]};
function checkLine(npc){
  const view=D.conversation(npc,state);
  for(const text of view.greet)take(view.speaker||npc.id,text);
  for(const t of view.talk){
    for(const hero of heroes)take('hero_'+hero.id,t.q);
    take(t.silent?'narrator':t.speaker||t.id||view.speaker||npc.id,t.a);
  }
  return view;
}
const localPeople=new Set();
const residents=Object.values(D.TOWN_RESIDENTS).flat();
const residentSpeakers=new Set();
for(const r of residents){
  const npc={id:r.id,def:D.NPCS[r.id],spriteOpts:{npcArt:r.art}};
  const view=checkLine(npc),speaker=view.speaker||npc.id;
  assert.ok(!residentSpeakers.has(speaker),r.art+' borrowed another resident’s voice');
  residentSpeakers.add(speaker);
  if(D.RESIDENT_DIALOGUE[r.art])assert.ok(!speaker.startsWith('villager_'),r.art+' used generic occupation');
}
assert.equal(residentSpeakers.size,residents.length);
assert.equal(D.ENEMIES.vethriss.aggroSpeakers[0],'Seraneth, Wounded');
for(const [id,e] of Object.entries(D.ENEMIES)){
  for(const [i,line] of (e.aggroLines||[]).entries())take(e.aggroSpeakers?.[i]||id,line);
}
for(const [key,tale] of Object.entries(D.RESIDENT_TALES)){
  const resident=residents.find(r=>r.art===key);
  const npc={id:resident.id,def:D.NPCS[resident.id],spriteOpts:{npcArt:key}};
  state.flags.regions={other:{done:true}};
  const old=checkLine(npc);
  assert.equal(old.greet[0],tale.before[0]);assert.equal(old.talk.at(-1).a,tale.before[1]);
  state.flags.regions[tale.site]={done:true};
  const revised=checkLine(npc);
  assert.equal(revised.greet[0],tale.after[0]);assert.equal(revised.talk.at(-1).a,tale.after[1]);
  assert.notEqual(old.talk.at(-1).a,revised.talk.at(-1).a);
  for(const topic of D.STORY_TOPICS[key]||[])assert.ok(revised.talk.includes(topic),key+' lost testimony');
  assert.ok(!localPeople.has(revised.speaker),key+' repeated the voice of another resident');
  localPeople.add(revised.speaker);
}
assert.equal(localPeople.size,10);
for(const status of ['active','reward','done']){
  state.quests={q8:{state:status}};
  const view=checkLine({id:'bryn',def:D.NPCS.bryn});
  assert.equal(view.talk.some(t=>t.q==="What's in the mines?"),status==='active',
    'Bryn should stop sending the hero to rescue people who are already safe');
}
const rescue=D.QUESTS.find(q=>q.id==='q8');
for(let count=0;count<=rescue.target;count++){
  const record={state:'offered',rescued:Array.from({length:count},(_,i)=>'mines_surv_'+i)};
  state.quests={q8:record};
  const answer=D.questText(rescue,record);
  take(rescue.giver,answer);
  assert.equal(answer,count?rescue.rescueBrief[count]:rescue.brief);
  assert.equal(D.questText(rescue,record,true),rescue.done);
  const early=checkLine({id:'bryn',def:D.NPCS.bryn});
  assert.equal(early.talk.some(t=>t.until==='q8'),count<rescue.target);
  if(count===rescue.target)assert.equal(D.questGuide(state,rescue).target,'giver:bryn');
}
for(const id of ['maesa','opening_iven']){
  const def=D.NPCS[id],topic=def.talk.find(t=>t.after);
  state.npcs=[];state.quests={};
  const current=()=>checkLine({id,def}).talk.find(t=>t.q===topic.q).a;
  assert.equal(current(),topic.a);
  if(id==='maesa')state.quests.q4={state:'reward'};
  else state.npcs.push({id:'halla'});
  assert.equal(current(),topic.after.a);
}
{
  const def=D.NPCS.freed,topic=def.talk.find(t=>t.after?.when==='beacons');
  const recall=()=>checkLine({id:'freed',def});
  state.quests={q8b:{state:'active',beacons:2}};
  assert.equal(recall().talk.find(t=>t.q===topic.q).a,topic.a);
  Object.assign(state.quests.q8b,{beacons:3,trioSpawned:true});
  assert.equal(recall().talk.find(t=>t.q===topic.q).a,topic.after.a);
  for(const status of ['reward','done']){
    state.quests.q8b.state=status;
    const after=recall();
    assert.equal(after.talk.some(t=>t.until==='q8b'),false);
    assert.deepEqual([...after.greet],[def.greet[0]]);
  }
}
for(const [id,lines] of Object.entries(D.QUEST_REMINDERS)){
  const q=D.QUESTS.find(q=>q.id===id);
  for(const phrase of Object.values(lines))take(q.giver,phrase);
}
function reminder(id,progress={},campaign={}){
  const q=D.QUESTS.find(q=>q.id===id);
  const s={flags:{campaign},difficulty:0,quests:{q16:{state:'done'},[id]:{state:'active',journey:1,...progress}}};
  const line=D.questReminder(q,s);
  take(q.giver,line);
  return line;
}
assert.equal(reminder('q8b',{trioSpawned:true}),D.QUEST_REMINDERS.q8b.trio);
assert.equal(reminder('q1'),D.QUEST_REMINDERS.q1['site:watch_bell']);
assert.notEqual(reminder('q1',{}, {'site:bell_rung':1}),reminder('q1'));
assert.equal(reminder('q10',{}, {'talk:marshcamp:voice':1}),D.QUEST_REMINDERS.q10['talk:dreams']);
assert.equal(reminder('q10',{}, {'talk:marshcamp:voice':1,'talk:marshcamp:dreams':1}),D.QUEST_REMINDERS.q10['talk:fear']);
assert.equal(reminder('q11'),D.QUEST_REMINDERS.q11['landmark:hamlet']);
assert.equal(reminder('q11',{siteDestroyed:true},{
  'site:road_hamlet':1,'site:guard_bell_0':1,'site:guard_bell_1':1,'site:guard_bell_2':1
}),D.QUEST_REMINDERS.q11['boss:choirmaster']);
assert.equal(reminder('q18',{}, {'interact:ash_wastes:siege_crank':1}),D.QUEST_REMINDERS.q18['kill:kiln_tyrant']);
// No instruction to visit a gallery while the first gate is still locked.
assert.equal(reminder('opt_cinders_3'),reminder('q18'));
assert.equal(reminder('opt_cinders_2',{}, {'interact:ash_wastes:siege_crank':1}),D.QUEST_REMINDERS.q18['kill:kiln_tyrant']);
assert.equal(reminder('q17',{}, {'site:guard_quieting_seal_0_0':1}),D.QUEST_REMINDERS.q17['interact:quieting_seal']);
assert.equal(reminder('opt_desert_1',{journey:0}),D.QUEST_JOURNEYS.opt_desert_1.legacy);
assert.notEqual(reminder('opt_desert_1'),reminder('opt_desert_1',{}, {'site:quarry_right':1}));
for(const [id,news] of Object.entries(D.CAMP_NEWS))for(const item of news){
  state.flags={};state.quests={};state.npcs=[];
  if(item.when==='homecoming')state.npcs.push({id:'halla'});
  else if(item.when==='ending')state.flags.ending='seal';
  else if(item.when.startsWith('q'))state.quests[item.when]={state:'done'};
  else state.flags.regions={[item.when]:{done:true}};
  const after=checkLine({id,def:D.NPCS[id]});
  assert.equal(after.greet[0],item.greet);assert.equal(after.talk[0].a,item.a);
}
let cues=0;
for(const scene of Scenes.all){
  let last=0;
  assert.ok(scene.captions.length>=2,scene.id);
  for(const c of scene.captions){
    assert.ok(c.at>=last&&c.to>c.at&&c.to<=scene.duration,'bad cut '+scene.id);
    const length=take(c.speaker,c.text);
    assert.ok(c.at+length<=c.to+.001,'clipped '+scene.id+' '+c.text);
    last=c.to;cues++;
  }
  assert.ok(scene.vision,scene.id+' missing plate');
  if(scene.vision){
    const [key,at,to]=scene.vision;
    assert.ok(at>=0&&at<to&&at<scene.duration,scene.id+' memory timing');
    assert.ok(!portraits.has(key),'repeated painting '+key);
    portraits.add(key);
    const img=fs.readFileSync(path.join(root,'assets/cinematics/visions/'+key+'.png'));
    assert.equal(img.toString('ascii',1,4),'PNG');
    assert.ok(img.readUInt32BE(16)>=1200&&img.readUInt32BE(20)>=650,key+' too small');
    assert.ok(JSON.parse(read('assets/cinematics/visions/prompts.json')).prompts[key]);
  }
}
for(const id of ['ending_give','ending_destroy','ending_seal'])assert.ok(Scenes.get(id).vision,id);
assert.equal(Scenes.all.length,20);
const ledger=fs.readFileSync(path.join(root,'assets/cinematics/visions/ledger.png'));
assert.equal(ledger.toString('ascii',1,4),'PNG');
assert.equal(ledger.readUInt32BE(16),1672,'ink anchors use the ledger spread width');
assert.equal(ledger.readUInt32BE(20),941,'ink anchors use the ledger spread height');
assert.ok(JSON.parse(read('assets/cinematics/visions/prompts.json')).prompts.ledger);
const letter=fs.readFileSync(path.join(root,'assets/cinematics/visions/homecoming.png'));
assert.equal(letter.toString('ascii',1,4),'PNG');
assert.ok(letter.readUInt32BE(16)>=1200&&letter.readUInt32BE(20)>=650);
assert.ok(JSON.parse(read('assets/cinematics/visions/prompts.json')).prompts.homecoming);
for(const id of ['sea','edran']){
  const insert=fs.readFileSync(path.join(root,'assets/cinematics/visions/'+id+'.png'));
  assert.equal(insert.toString('ascii',1,4),'PNG');
  assert.equal(insert.readUInt32BE(16),1024);
  assert.equal(insert.readUInt32BE(20),1536);
  if(id==='edran')assert.equal(insert[25],6,'The mirror needs Edran on transparency');
  assert.ok(JSON.parse(read('assets/cinematics/visions/prompts.json')).prompts[id]);
}
console.log('PASS '+script.length+' dialogue lines · '+recorded.size+' recordings · '+cues+' cues in '+Scenes.all.length+' scenes · '+portraits.size+' unique memories, the ledger, sea, scholar and homecoming');
