// A player can skip every movie. The journal must still account for each
// stone, keep the evidence, and respect the order of the discoveries.
import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';
import voiceLines from '../tools/voice_lines.cjs';
const {DATA:D,Game:G,fresh,ctx,tick}=fixture();
const H=D.HUNT, C=D.CAMPAIGN, script=voiceLines();
const recordings=new Set(script.map(r=>r.speaker+'\n'+r.text));
let checks=0;
const ok=(test,why)=>{assert.ok(test,why);checks++};
const voice=([who,line])=>ok(recordings.has(who+'\n'+line),'missing recording for '+who+' '+line);
const base=()=>({difficulty:0,quests:{q7:{state:'active'}},flags:{},map:{id:'frosthaven'}});
const s=base(),q=s.quests,f=s.flags;
function at(count,id,world=s){
  const before=JSON.stringify(world),h=D.embershardHunt(world);
  ok(h.count===count,'expected '+count+' stones at '+id+', got '+h.count);
  ok(H.current(world)===id,'expected '+id+', got '+H.current(world));
  voice(H.lines[id]);
  for(const key of Object.keys(world.quests)){
    const memory=H.memory(world,key);
    if(memory)voice(memory[1]);
  }
  ok(JSON.stringify(world)===before,'opening the journal changed progress');
}
at(0,'north');
for(const id of ['vanguard','gravebinder','veilranger','wildkeeper','emberwitch'])voice(['hero_'+id,H.promise]);
for(const pos of ['act1','north_wild','mines','arena_korvath']){
  s.map.id=pos;q.q8={state:'offered',rescued:['mines_surv_1','mines_surv_2']};
  at(0,'north');ok(!H.memory(s,'q8'),'the other survivors cannot reveal Halvar’s information');
}
q.q8.rescued.push('mines_surv_0');at(0,'temple');
ok(H.memory(s,'q8')[1][0]==='freed','Halvar must be the eyewitness');
q.q8.state='done';q.q8b={state:'reward',beacons:3};f.fn_temple_open=true;at(0,'temple');
f.choirTheft=true;at(0,'theft');ok(!D.embershardHunt(s).first,'the film gave a stone');
f['dead_korvath@0']=true;at(1,'first');
q.q9={state:'done'};q.q10={state:'active'};at(1,'marsh');
q.q11={state:'reward'};at(1,'tom');q.q11.state='done';q.q12={state:'active'};
f['dead_mire_mother@0']=true;at(1,'tom');ok(!H.memory(s,'q12'),'the dead have not spoken yet');
const find=(zone,target)=>C.record(s,{kind:'interact',zone,target});
find('arena_mire_mother','mire_shard');at(2,'second');
find('ritual_site','mire_shard');at(2,'second');
q.q12.state='done';q.q13={state:'active'};at(2,'dig');
q.q14={state:'active'};find('sand_tombs','imprisoned_scholar');at(2,'bound');
q.q14.state='done';q.q15={state:'active'};f['dead_azram@0']=true;at(2,'bound');
ok(!H.memory(s,'q15'),'the map still lies in the palace');
find('arena_azram','fortress_map');at(3,'third');
find('khal_palace','fortress_map');q.q15.state='done';q.q16={state:'active'};
ok(!D.embershardHunt(s).sealed,'the Core is not formed in the palace');
find('cathedral_cinderwatch','cinder_oath');at(3,'home');
q.q16.state='done';q.q17={state:'active'};
for(const i of [2,0,1]){find('cathedral2','sword_piece_'+i);at(3,'home');}
find('cathedral_bastion','bastion_oath');at(3,'blade');
f['dead_malthoron@0']=true;at(3,'breach');
s.map.id='hellgate';q.q18={state:'offered'};at(3,'warning');
find('mask_court','mercy_glass');find('mask_court','fear_glass');at(3,'warning');
find('throne','last_veil');at(3,'throne');
f.serpentRevealed=true;at(3,'serpent');
f['dead_vethriss@0']=true;at(0,'restored');
ok(D.embershardHunt(s).sealed&&!f.ending,'the Core seals the gates before the decision');
for(const ending of ['destroy','seal','give']){
  const replay=JSON.parse(JSON.stringify(s));replay.flags.ending=ending;
  at(0,'restored',replay);
  ok(H.memory(replay,'q7')[1][1].includes('Even if I ask'),'missing promise');
  ok(H.memory(replay,'q12')[1][1].includes('I tried to swim'),'lost Tom’s voice');
  ok(H.memory(replay,'q14')[1][1].includes('heart'),'lost Ilyan’s testimony');
  const response=D.conversation({id:'sera',def:D.NPCS.sera},replay).greet[0];
  ok(response===H.endings[ending].line,'wrong response in Frosthaven');voice(['sera',response]);
}
for(const [quest,count,id] of [['q9',1,'first'],['q12',2,'second'],['q15',3,'third'],['q17',3,'breach'],['q18',0,'restored']]){
  for(const state of ['reward','done']){
    const legacy=base();legacy.quests={[quest]:{state}};
    at(count,id,legacy);
  }
}
const other=base();other.difficulty=1;other.flags={dead_korvath:true,'dead_azram@0':true,'dead_vethriss@0':true};
other.campaignsByDifficulty={0:s};at(0,'north',other);
other.flags.partyScenes={theft:true};at(0,'theft',other);
other.flags['dead_korvath@1']=true;at(1,'first',other);
// Old undecided saves can be missing the briefing entirely.
for(const st of [null,'offered','active','reward','done']){
  const {s,p}=fresh('vethriss');
  if(st)s.quests.q18={state:st};
  const award=()=>JSON.stringify([p.gold,p.xp,p.skillPts,p.inv,s.quests.q18?.receipt]);
  G.recordEnding('destroy');ok(!s.flags.ending,'a living Vethriss cannot award a victory');
  s.flags['dead_vethriss@0']=true;
  const before=award();
  G.recordEnding('seal');const after=award();
  ok(s.flags.sagaComplete&&s.quests.q18.state==='done','lost the final quest '+st);
  ok(st==='done'?before===after:before!==after&&s.unlockedDiff===1,'incorrect reward '+st);
  G.recordEnding('give');ok(s.flags.ending==='seal'&&after===award(),'double reward '+st);
}
// A delayed decode can outlast the normal staging time. A broken decoder
// can't hold the hero forever.
{
  const {s,m,p,e}=fresh('vethriss');
  ctx.Sfx.speaking={speaker:'Seraneth, Wounded',scope:'combat'};
  m.takeDamage(1e9,p);tick(s,5.6);ok(e.phase===0,'the plea was cut off');
  tick(s,2.6);ok(e.phase===1,'stalled audio blocked the reveal');
  delete ctx.Sfx.speaking;
}
console.log('PASS '+checks+' Embershard checks across five acts, three endings, retries and legacy saves');
