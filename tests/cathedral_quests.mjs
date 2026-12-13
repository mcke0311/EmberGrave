import assert from 'node:assert/strict';
import {fixture} from './boss_fixture.mjs';

const {Game:G,DATA:D,Player,MapGen:M}=fixture({gameExports:[
  'syncOptionalQuests','syncStoryObjects','interactOnSurface','campaignSnapshot','restoreCampaign','pinTargets'
]});
const T=G.__bossTest,C=D.CAMPAIGN;
const roll='opt_cathedral_1',relief='opt_cathedral_2';
const quest=id=>D.QUESTS.find(q=>q.id===id);
const guide=id=>D.questGuide(s,quest(id));
const prop=id=>s.map.props.find(p=>p.storyId===id);
const use=id=>T.interactOnSurface(prop(id),true);
let s;
function reset(seed,save){
  s=T.freshState(new Player('Archivist','vanguard'),seed);
  T.setState(s);
  if(save)T.restoreCampaign(s,save);
}
function visit(zone){
  s.map=M.generate(zone,s.seed);
  Object.assign(s.player,s.map.spawns.default);
  s.map.explored.fill(1);
  s.npcs=s.map.npcs.slice();
  T.syncOptionalQuests();
  T.syncStoryObjects();
}
function pointsTo(zone){
  const exit=s.map.exits.find(e=>e.target===zone);
  assert.ok(exit,zone);
  assert.ok(T.pinTargets().some(p=>p.x>=exit.x0&&p.x<=exit.x1&&p.y>=exit.y0&&p.y<=exit.y1),
    'Missing pin for '+s.map.id+' → '+zone);
}
function turnInOnce(id){
  const before=s.player.gold;
  assert.equal(guide(id).zone,'khalcamp');
  assert.equal(guide(id).target,'giver:edran');
  G.completeQuest(id);G.completeQuest(id);
  assert.equal(s.player.gold,before+quest(id).reward.gold);
  assert.equal(s.quests[id].state,'done');
}

reset(73);
s.quests={q15:{state:'reward'}};
visit('khalcamp');
assert.equal(s.quests[roll],undefined);
s.quests.q15.state='done';
T.syncOptionalQuests();
assert.equal(s.quests[roll].state,'offered');
assert.equal(s.quests[relief],undefined);
s.quests.q16={state:'active'};
G.acceptQuest(roll);G.pinQuest(roll);
visit('cathedral1');
assert.equal(guide(roll).target,'landmark:nave');
assert.equal(guide('q16').details.length,4);
for(const id of Object.keys(D.ROADS.chapels))C.markSite(s,'road_'+id);
pointsTo('cathedral_cinderwatch');
visit('cathedral_cinderwatch');
assert.equal(guide('q16').details.filter(row=>row.target.startsWith('guards:')).length,4);
assert.equal(use('cinder_memorial'),false,'missing roll');
assert.equal(T.pinTargets()[0],prop('cinder_roll'));
use('cinder_roll');
reset(94,T.campaignSnapshot());
visit('cathedral_cinderwatch');
assert.ok(prop('cinder_roll').opened);
assert.equal(use('cinder_roll'),false);
assert.equal(T.pinTargets()[0],prop('cinder_memorial'));
use('cinder_memorial');
assert.equal(s.quests[roll].state,'reward');
assert.ok(G.bossWard({defId:'empty_archangel'}),'a side quest must not remove the ward');
assert.equal(use('cinder_oath'),false);
pointsTo('cathedral1');
visit('cathedral1');pointsTo('khalcamp');
visit('khalcamp');turnInOnce(roll);

// The boss turn-in is at the Dig Camp, even though the Act IV camp is a dungeon.
s.quests.q16.state='reward';G.pinQuest('q16');
visit('arena_empty_archangel');pointsTo('cathedral1');
visit('cathedral1');pointsTo('khalcamp');
visit('khalcamp');turnInOnce('q16');
assert.equal(s.quests[relief].state,'offered');
G.acceptQuest('q17');G.pinQuest('q17');
visit('cathedral1');pointsTo('cathedral2');
visit('cathedral2');
for(const i of [2,0,1]){
  const guard='quieting_seal_'+i;
  const room=s.map.cathedral.rooms.find(n=>n.id==='ritual_'+i);
  Object.assign(s.player,{x:room.x,y:room.y});
  assert.equal(guide('q17').target,'guards:'+guard);
  const sp=s.map.monsterSpawns.find(m=>m.guardGroup===guard);
  T.questKillEvent({...sp,defId:sp.id});
  assert.equal(guide('q17').target,'interact:'+guard);
  use(guard);
  assert.equal(T.pinTargets()[0],prop('sword_piece_'+i));
  use('sword_piece_'+i);
}
pointsTo('cathedral_bastion');

// Both signals can be discovered before accepting, across two different layouts.
visit('cathedral_bastion');use('bastion_bell');
reset(1234,T.campaignSnapshot());visit('cathedral_bastion');
assert.ok(prop('bastion_bell').completed);
assert.equal(guide(relief).target,'interact:bastion_beacon');
use('bastion_beacon');
assert.equal(s.quests[relief].state,'offered');
assert.ok(G.bossWard({defId:'malthoron'}));
visit('khalcamp');G.acceptQuest(relief);
assert.equal(s.quests[relief].state,'reward');
G.pinQuest(relief);visit('cathedral2');pointsTo('cathedral1');
visit('khalcamp');turnInOnce(relief);
assert.equal(s.quests.q17.state,'active');
assert.equal(s.quests.q18,undefined);
console.log('PASS Act IV discoveries, journal, pins, optional rewards, wards and regenerated memory maps');
