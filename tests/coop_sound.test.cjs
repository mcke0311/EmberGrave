const assert=require('node:assert/strict');
const test=require('node:test');
const {fixture}=require('./coop_runtime_fixture.cjs');

test('the game worker sends one release and the actual contact without opening an audio device',async()=>{
  const f=fixture(), {runtime,Game,context}=f;
  await runtime.start({hostId:'host',hero:f.hero('Host'),seed:123});
  const p=runtime.players.get('host'), world=runtime.worlds.get(p.worldId);
  Game.coop.withWorld(world,()=>{
    world._visuals=[];
    const target={x:p.x+.5,y:p.y,def:{sprite:'skeleton',sounds:'bone'},owner:p};
    const audio=require('node:vm').runInContext('SkillAudio',context);
    audio.cast(p,'basic',()=>{audio.markRelease(p);context.Sfx.play('swing');return true;});
    assert.equal(world._visuals.length,1);
    assert.equal(world._visuals[0].phase,'activate');
    audio.scope('basic',{owner:p},()=>{
      audio.release(p,'basic');context.Sfx.play('swing');
      context.Sfx.playSkill('basic','impact',{owner:p,target,emitter:{kind:'arrow'},elem:'phys',crit:true});
    });
    assert.deepEqual(Array.from(world._visuals,e=>e.phase),['activate','release','impact']);
    const hit=world._visuals.at(-1);
    assert.equal(hit.ownerId,'host');assert.equal(hit.kind,'arrow');
    assert.equal(hit.x,target.x);assert.equal(hit.material,'bone');assert.equal(hit.crit,true);
    p.belt[0]={id:'mp1',count:1};p.quaff(0);
    const potion=world._visuals.at(-1);
    assert.equal(potion.name,'potion');assert.equal(potion.to,'host');assert.equal(potion.detail.mana,true);
    for(let i=0;i<50;i++)context.Sfx.play('block',p);
    assert.equal(world._visuals.filter(e=>e.name==='block').length,1);
    assert.doesNotMatch(JSON.stringify(world._visuals),/"(inv|stash|belt|equip|affixes)"/);
    assert.equal(audio.snapshot().decoded,0);
  });
});
