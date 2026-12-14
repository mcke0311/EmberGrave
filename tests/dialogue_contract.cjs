'use strict';
// Production speaker + displayed line -> one local performance. Verify the
// script from game data, rather than allowing stale catalogue text to pass.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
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
    const size=fs.statSync(path.join(root,'assets/voices/'+file+'.mp3')).size;
    // Mono 64-kbit/s. A truncated or blank file must not silently pass.
    assert.ok(Math.abs(size/8000-duration)<.11,'file length for '+key);
    recorded.add(file);
  }
  return duration;
}
for(const {speaker,text} of script)take(speaker,text);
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
for(const [key,tale] of Object.entries(D.RESIDENT_TALES)){
  const resident=Object.values(D.TOWN_RESIDENTS).flat().find(r=>r.art===key);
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
