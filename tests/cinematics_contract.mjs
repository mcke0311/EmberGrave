import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';
const f=fixture({gameExports:['update']}),{ctx,Game:G,DATA:D}=f;
const listeners=new Map();let mixing=0,saves=0;
function element(tag='div'){
 const e={tagName:tag.toUpperCase(),children:[],isConnected:true,style:{setProperty(){}},classList:{add(){},remove(){}},append(...children){this.children.push(...children);},appendChild(c){this.append(c);},replaceChildren(...c){this.children=c;},remove(){this.isConnected=false;},setAttribute(){},removeAttribute(){},focus(){ctx.document.activeElement=this;},querySelector(){return this.children.find(c=>c.tagName==='BUTTON')||null;},querySelectorAll(){return this.children.filter(c=>c.tagName==='BUTTON');}};
 e.getContext=()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}});
 Object.defineProperty(e,'lastChild',{get(){return this.children.at(-1);}});return e;
}
const root=element();ctx.document={createElement:element,getElementById:()=>root,body:element(),activeElement:null,hidden:false,addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key)};

ctx.LootFilter.setReveal=()=>{};
ctx.Sfx.cinematicMix=()=>{mixing++;return()=>mixing--;};
for(const file of ['voice_catalog','cinematic_scenes','cinematic_illustrations','cinematics'])vm.runInContext(fs.readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8'),ctx);
const {C,S,V}=vm.runInContext('({C:Cinematics,S:CinematicScenes,V:VoiceCatalog})',ctx);
const originalSave=G.saveGame;G.saveGame=()=>{saves++;};
let checks=0;const ok=(condition,message)=>{checks++;assert.ok(condition,message);};
async function ready(){for(let i=0;i<40&&!C.state?.ready;i++)await Promise.resolve();ok(C.state?.ready,'scene became ready');}
function skip(){listeners.get('keydown')({key:'Escape',preventDefault(){},stopImmediatePropagation(){}});}

const ids=['game_intro','act1','oathsworn','theft','act2','act3','act4','act5'];
const arrivals={north_wild:'act1',marshcamp:'act2',khalcamp:'act3',cathedral1:'act4',hellgate:'act5'};
assert.deepEqual(Array.from(S.all,d=>d.id),ids);
assert.deepEqual({...D.ACT_INTROS},arrivals);
const pictures=new Set(),spoken=new Set();
const lengths={game_intro:[0,30,6],act1:[1,20,5],oathsworn:[1,13,4],theft:[1,12.8,3],act2:[2,20,4],act3:[3,20,4],act4:[4,20,4],act5:[5,20,4]};
for(const d of S.all){
  const [act,duration,shots]=lengths[d.id];
  const where=d.id==='theft'?'arena_korvath':act?Object.keys(arrivals)[act-1]:'frosthaven_approach';
  ok(d.act===act&&d.zone===where&&D.ZONES[where]&&d.arrival===(arrivals[where]===d.id?where:null),d.id+' trigger');
  ok(d.chapter===['PROLOGUE','ACT I','ACT II','ACT III','ACT IV','ACT V'][act],d.id+' chapter');
  ok(d.duration===duration&&d.presentation==='illustrated'&&d.shots.length===shots,d.id+' paintings');
  ok(d.captions.length===shots&&d.transcript.length===2*shots,d.id+' spoken lines with visual descriptions');
  ok(d.music&&d.sounds.length&&d.sounds.every((sound,i)=>sound.id&&sound.at>=0&&sound.at<d.duration&&(!i||sound.at>=d.sounds[i-1].at)),d.id+' ordered sound cues');
  for(const [i,q] of d.shots.entries()){
    const c=d.captions[i],end=d.shots[i+1]?.at??d.duration;
    ok((i?q.at>d.shots[i-1].at:q.at===0)&&q.art===d.id+'_'+(i+1)&&q.id&&q.text&&['cut','dissolve'].includes(q.transition),d.id+' shot '+i);
    ok(q.frame.length===2&&q.frame.every(v=>v>0&&v<1)&&q.zoom>=1&&q.endZoom>=1,q.art+' framing');
    ok(c.text&&c.speaker&&c.speaker!=='You'&&!c.speaker.startsWith('hero_')&&c.at>=q.at&&c.to<=end&&c.to-c.at>=2,
      q.art+' named narration within the shot');
    const [take,duration]=V[c.speaker+'\n'+c.text]||[];
    ok(duration>0&&duration<=c.to-c.at&&fs.existsSync(new URL('../assets/voices/'+take+'.mp3',import.meta.url)),
      q.art+' recording fits the caption window');
    ok(d.transcript[2*i].text===q.text&&d.transcript[2*i+1].text===c.text,q.art+' follows transcript order');
    pictures.add(q.art);spoken.add(c.text);
  }
}
ok(pictures.size===34&&spoken.size===34,'distinct paintings and lines');
const prologue=S.get('game_intro'),north=S.get('act1'),guards=S.get('oathsworn');
ok(/Embershard falls into Korvath’s grave/.test(prologue.shots[4].text)&&
  prologue.captions[5].speaker==='Korvath','the shard wakes Korvath in his grave');
ok(north.captions[0].speaker==='Bryn'&&north.captions[2].speaker==='Korvath'&&
  /watchman.*claws out of the snow/.test(north.shots[2].text),'Korvath summons Bryn’s brother');
ok(guards.shots.slice(1).every((shot,i)=>shot.location===D.OATH_SITES[D.ENEMIES[D.OATHSWORN[i]].oathBeacon]),
  'Oathsworn location cards match the map and quest journal');
ok(guards.captions.every(c=>c.speaker==='Halvar')&&['Brokkar','Vandil','Sigrun'].every((name,i)=>
  guards.shots[i+1].text.includes(name)&&guards.captions[i+1].text.includes(name)),'Halvar identifies each risen guard');
const freshHero={characterFlags:{cinematics:{v:2,seen:{},unlocked:{}}}};
ok(!Object.keys(C.initialize(freshHero).seen).length,'new hero starts without history');
const hearth={flags:{seenIntro:true,seen_act1:true},quests:{q7:{state:'active',count:0}},
  characterFlags:{cinematics:{v:1,seen:{},unlocked:{}}}};
const early=C.initialize(hearth,true);
ok(early.v===2&&early.seen.game_intro&&!early.unlocked.act1,'the hearth alone never consumes the northern introduction');
const old={flags:{seenIntro:true},quests:{},characterFlags:{cinematics:{v:1,
  seen:{last_cart:true,quieting:true,korvath:true},unlocked:{last_cart:true,quieting:true,korvath:true}}},
  campaignsByDifficulty:{1:{flags:{seen_act3:true,seen_act4:true}}}};
const book=C.initialize(old,true);
for(const id of ids.slice(0,-1))ok(book.seen[id]&&book.unlocked[id],'migrate previously reached '+id);
ok(!book.seen.act5&&!book.unlocked.act5,'future acts stay locked');
ok(Object.keys(book.seen).every(id=>ids.includes(id))&&Object.keys(book.unlocked).every(id=>ids.includes(id)),
  'retired scenes cannot appear in the new library');
ok(C.initialize(old,true)===book,'migration is idempotent');
const partway={quests:{q8b:{state:'active',beacons:2}},characterFlags:{cinematics:{v:2,seen:{act1:true},unlocked:{act1:true}}}};
ok(!C.initialize(partway,true).unlocked.oathsworn,'two broken stones do not unlock the interlude');
partway.campaignsByDifficulty={0:{quests:{q8b:{trioSpawned:true}}}};
ok(C.initialize(partway,true).seen.oathsworn,'older saves past the stones can replay the interlude without an interruption');
ok(!partway.characterFlags.cinematics.unlocked.theft,'the temple fight has not happened at the beacons');
partway.campaignsByDifficulty[0].quests.q9={state:'reward'};
ok(C.initialize(partway,true).unlocked.theft,'prior Korvath victory unlocks the theft without interrupting play');
for(const v of [1,2]){
  const legacy={characterFlags:{cinematics:{v,seen:{act1:true},unlocked:{act1:true}}},
    campaignsByDifficulty:{1:{flags:{'dead_korvath@1':true}}}};
  const films=C.initialize(legacy,true);
  ok(films.unlocked.theft&&films.seen.oathsworn&&!films.unlocked.act2,
    'a prior difficulty can have the temple kill without a quest turn-in, film book v'+v);
  ok(!D.embershardHunt(legacy).first,'film history cannot grant a stone on the current difficulty');
}
const dig=C.initialize({flags:{seen_act3:true},quests:{q15:{state:'done'},q16:{state:'active'}},shrines:['cathedral1']},true);
ok(!dig.seen.act4&&!dig.unlocked.act4,'the shrine and quest from the dig do not prove cathedral entry');
const done=C.initialize({flags:{ending:'seal',seenIntro:true},quests:{q18:{state:'done'}},shrines:['hellgate']},true);
ok(done.seen.act5&&done.unlocked.act5&&!done.unlocked.ending_seal,'completed legacy save restores Act V without an ending film');

let primed,heard;
ctx.Sfx.primeVoices=lines=>{primed=lines;};
ctx.Sfx.syncVoice=line=>{heard=line;};
let {s,e}=f.fresh('korvath');
const current=C.request('act1');await ready();
ok(saves>0&&s.characterFlags.cinematics.unlocked.act1,'unlock is persisted before playback finishes');
const before=()=>[s.time,s.player.hp,s.player.mana,e.phase];
const frozen=before();G.__bossTest.update(3);assert.deepEqual(before(),frozen);
ok(await C.request('act2')==='cancelled','a second request cannot take over');
ctx.document.hidden=true;C.tick(20);ok(C.state.time===0,'hidden tab preserves the timeline');ctx.document.hidden=false;
C.setPaused(true);C.tick(20);ok(C.state.time===0,'paused timeline stays still');C.setPaused(false);
C.tick(.75);
ok(heard===primed[0]&&heard.speaker==='Bryn','primed narration matches the first speaker');
skip();ok(await current==='skipped'&&s.characterFlags.cinematics.seen.act1&&mixing===0,'skip persists once and restores mix');
ok(!listeners.size&&!C.active,'skip releases input handlers');
ok(await C.request('act1')==='skipped','automatic playback does not repeat');
s.difficulty=1;ok(!C.eligible('act1'),'history is independent of difficulty');

const complete=C.request('act2');await ready();C.tick(100);
ok(await complete==='completed'&&mixing===0&&!C.active,'natural completion cleans up');
const aborted=C.request('act3');await ready();C.cancel('travel');
ok(await aborted==='cancelled'&&!s.characterFlags.cinematics.seen.act3,'cancelled scene remains unseen');
ok(C.eligible('act3'),'cancelled scene can be encountered later');
const instant=C.request('act3');skip();C.cancel('repeat');for(let i=0;i<40;i++)await Promise.resolve();
ok(await instant==='skipped'&&!C.active&&mixing===0,'skip during loading cannot revive the scene or audio');
const replaced=C.request('act4');s.map=f.MapGen.generate('frosthaven',123);C.tick(.1);
ok(await replaced==='cancelled'&&!C.active,'changing map cancels obsolete presentation');
G.options.cinematics=false;
ok(await C.request('theft')==='skipped'&&!C.active&&s.characterFlags.cinematics.seen.theft&&s.characterFlags.cinematics.unlocked.theft,
  'disabled films never hold the fight or lose the theft replay');
ok(await C.request('act4')==='skipped'&&s.characterFlags.cinematics.seen.act4&&s.characterFlags.cinematics.unlocked.act4,
  'autoplay off still unlocks replay');
G.options.cinematics=true;
const failed=C.request('act5',{missingAsset:true});await ready();ok(C.state.fallback,'missing artwork produces transcript fallback');
C.tick(100);ok(await failed==='completed'&&s.characterFlags.cinematics.seen.act5,'fallback preserves history');
s.map.zone={...s.map.zone,echo:true};ok(!C.eligible('game_intro'),'endgame echoes exclude story playback');
ctx.COOP_WORKER=true;ok(await C.request('game_intro')==='skipped'&&!C.active,'co-op server never plays a solo introduction');ctx.COOP_WORKER=false;

// Every campaign encounter activates through the ordinary combat path.
for(const id of Object.keys(D.BOSS_ENCOUNTERS)){
  const {s,e,m}=f.fresh(id),hp=m.hp;
  e.update(.01,s.player,s.map);
  ok(!C.active&&e.active&&s.map.bossArena.sealed&&m.hp===hp,id+' starts immediately and seals the arena');
}
for(const id of ['last_cart','korvath','ledger','mire_shard','hell_portal','vethriss','core','ending_seal','ending_destroy','ending_give']){
  ok(!C.eligible(id)&&await C.request(id,{replay:true})==='skipped'&&!C.active,'retired '+id+' cannot start');
}
G.saveGame=originalSave;
console.log('PASS '+checks+' cinematic contract checks for eight films, save migration, cleanup and unblocked encounters');
