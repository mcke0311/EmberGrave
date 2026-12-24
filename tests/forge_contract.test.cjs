// Run with node --test tests/forge_contract.test.cjs
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('./coop_runtime_fixture.cjs');

function rules(){
  const f=fixture();
  Object.assign(f,vm.runInContext('({Items,ForgeRecipes})',f.context));
  f.glyphs=(n,key='g_ember')=>Array.from({length:n},()=>f.Items.makeGlyph(key));
  return f;
}
const campaign=act=>({map:{id:'frosthaven'},flags:{['seen_act'+act]:true}});
const json=x=>JSON.parse(JSON.stringify(x));
const roundtrip=(f,it)=>f.Game.reviveItem(json(f.Game.serializeItem(it)));

test('the highest act reached unlocks its recipes in every earlier town',()=>{
  const {DATA,ForgeRecipes:F}=rules();
  assert.equal(F.tier({shrines:DATA.ACTS.map(a=>a.camp)}),1,'pre-attunement is not arrival');
  assert.equal(F.tier({quests:{q16:{state:'active'}},home:'khalcamp'}),3);
  assert.equal(F.tier({flags:{partyScenes:{cathedral:true}}}),4);
  assert.equal(F.tier({areas:{ash_wastes:{}}}),5);
  assert.equal(F.tier({unlockedDiff:1}),5);
  for(const {id,camp} of DATA.ACTS){
    assert.equal(F.tier({map:{id:camp}}),id);
    assert.equal(F.tier(campaign(id)),id);
    assert.equal(F.recipes.filter(r=>r.act<=id).length,[0,6,9,10,11,12][id]);
  }
});

test('salvage, material selection, glyph shaping and leftovers never consume extras',()=>{
  const {Items:I,ForgeRecipes:F,glyphs}=rules(),p={gold:250},s=campaign(4);
  const rare=Object.assign(I.fromBase('shortsword'),{rarity:'rare'});
  const reclaimed=F.craft([rare],'salvage',p,campaign(1));
  assert.equal(reclaimed.result.rarity,'glyph');assert.equal(reclaimed.extras.length,1);
  assert.equal(reclaimed.extras[0].rarity,'glyph');
  assert.equal(F.craft([{...rare,rarity:'enhanced'}],'salvage',p,s).extras.length,0);
  for(const changed of [{rarity:'unique'},{rarity:'set'},{identified:false},{sockets:['g_ember']},
    {masterwork:0},{precision:{index:0,rolls:1}},{rarity:'common'}]){
    assert.equal(F.craft([{...rare,...changed}],'salvage',p,s),null);
  }
  const regular=glyphs(3),unique=glyphs(3,'g_doom'),mixed=[...unique,...regular,rare];
  assert.deepEqual(Array.from(F.suggest([],'glyph',mixed)),regular);
  assert.deepEqual(Array.from(F.suggest([],'shape',mixed)),regular.slice(0,2));
  assert.equal(F.suggest([],'glyph',unique).length,0);
  const offer=[regular[0],...glyphs(1,'g_blood')];
  for(const [items,state,choice] of [[offer,campaign(3),'g_storm'],[offer,s,'g_doom'],[offer,s,undefined],
    [offer,s,'unknown'],[[offer[0],offer[0]],s,'g_storm'],[unique.slice(0,2),s,'g_storm'],[regular,s,'g_storm']]){
    assert.equal(F.craft(items,'shape',p,state,choice),null);assert.equal(p.gold,250);
  }
  const shaped=F.craft(offer,'shape',p,s,'g_storm');
  assert.equal(shaped.result.glyph,'g_storm');assert.equal(p.gold,0);
  assert.equal(F.craft(offer,'shape',p,s,'g_storm'),null);
  const big=I.makeConsumable('hp1',10),small=I.makeConsumable('hp1',1);
  assert.deepEqual(Array.from(F.suggest([],'potion',[small,big])),[big]);
  const made=F.craft([big,I.makeConsumable('hp1',10)],'potion',p,s);
  assert.equal(made.result.baseId,'hp2');assert.deepEqual(Array.from(made.extras,it=>it.count),[10,7]);
  const full={inv:I.makeGrid(1,1)},drops=[];
  const receipt=F.deliver(full,reclaimed,it=>drops.push(it));
  assert.equal(receipt.overflow,true);assert.equal(drops.length,1);assert.equal(full.inv.items.length,1);
});

test('clearing or crafting preserves pack layout and falls back if the space was reused',()=>{
  const {Items:I,ForgeRecipes:F,glyphs}=rules(),gear=I.fromBase('shortsword'),p={gold:0,inv:I.makeGrid(10,4)};
  I.place(p.inv,gear,8,1);I.remove(p.inv,gear);
  const result=F.craft([gear,...glyphs(1)],'temper',p,campaign(1));
  F.deliver(p,result,()=>assert.fail('should fit'));
  assert.equal(I.itemAt(p.inv,8,1),gear);
  I.remove(p.inv,gear);const [stone]=glyphs(1);
  I.place(p.inv,stone,8,2);assert.ok(I.putBack(p.inv,gear));
  assert.equal(I.itemAt(p.inv,8,2),stone);assert.equal(I.itemAt(p.inv,0,0),gear);
});

test('recipe availability respects the staged items, pack, gold and act without moving materials',()=>{
  const {Items:I,ForgeRecipes:F,glyphs}=rules(),gear=I.fromBase('quiltvest');
  const p={inv:{items:[gear,...glyphs(2)]},gold:249};
  const ready=(id,slots=[],rank=5)=>F.canComplete(F.get(id),slots,p,rank);
  const before=json(p);
  assert.ok(ready('temper'));assert.ok(ready('socket'));assert.ok(!ready('socket',[],1));
  assert.ok(!ready('glyph'));assert.ok(!ready('shape'));assert.ok(!ready('inlay'));
  assert.deepEqual(json(p),before);
  p.gold++;assert.ok(ready('shape'));
  p.inv.items.shift();assert.ok(ready('temper',[gear]));assert.ok(!ready('shape',[gear]));
  gear.sockets=[null];assert.ok(ready('inlay',[gear]));
  p.inv.items=glyphs(3,'g_doom');assert.ok(ready('glyph'));assert.ok(!ready('temper',[gear]));
  assert.equal(F.suggest([],'glyph',p.inv.items).length,0);
});

test('socket limits, combinations and intact jewel recovery survive saving',()=>{
  const f=rules(),{Items:I,ForgeRecipes:F,DATA,glyphs}=f,p={gold:20000};
  const gear=I.fromBase('quiltvest'),cut=act=>F.craft([gear,...glyphs(1)],'socket',p,campaign(act));
  assert.equal(cut(1),null);assert.ok(cut(2));assert.ok(cut(2));assert.equal(cut(2),null);
  assert.ok(cut(3));assert.equal(cut(3),null);assert.ok(cut(4));assert.equal(cut(5),null);
  assert.equal(p.gold,20000-4*(100+gear.ilvl*15));assert.equal(gear.sockets.length,4);
  const blade=I.fromBase('shortsword');blade.sockets=[null,null];
  assert.equal(F.craft([blade,...glyphs(1)],'socket',p,campaign(5)),null);
  for(const id of ['g_ember','g_blood']){
    const materials=[blade,I.makeGlyph(id)];
    assert.equal(F.craft(materials,'inlay',p,campaign(1)),null);
    assert.equal(F.craft([...materials,I.makeJewel(5)],'inlay',p,campaign(2)),null);
    assert.ok(F.craft(materials,'inlay',p,campaign(2)));
  }
  assert.equal(F.craft([blade,...glyphs(1)],'inlay',p,campaign(2)),null);
  assert.equal(blade.combo,'cinderoath');
  F.craft([blade,...glyphs(1)],'temper',p,campaign(1));
  const restored=roundtrip(f,blade),name=restored.preComboName;
  assert.ok(name);assert.equal(restored.combo,'cinderoath');
  for(const index of [-1,'0',2,undefined])assert.equal(F.craft([restored],'extract',p,campaign(2),index),null);
  const recovered=F.craft([restored],'extract',p,campaign(2),0);
  assert.equal(recovered.extras[0].glyph,'g_ember');assert.equal(restored.name,name);
  assert.equal(restored.combo,undefined);assert.deepEqual(json(restored.sockets),[null,'g_blood']);
  assert.equal(F.craft([restored],'extract',p,campaign(2),0),null);
  assert.equal(I.socketGlyph(restored,recovered.extras[0]).combo.id,'cinderoath');
  for(const gem of [I.makeJewel(27),I.makeUniqueJewel(DATA.UNIQUE_JEWELS[0]),I.makeGlyph('g_doom')]){
    const item=I.fromBase('quiltvest');item.sockets=[null];
    assert.ok(F.craft([item,gem],'inlay',p,campaign(2)));
    const [returned]=F.craft([roundtrip(f,item)],'extract',p,campaign(2),0).extras;
    for(const key of ['rarity','ilvl','reqLvl','name','jcol','uniqueId','flavor','glyph'])
      assert.equal(returned[key],gem[key],key);
    assert.deepEqual(json(returned.affixes),json(gem.affixes));
    if(gem.kind==='jewel'){
      // Older saves only kept the seated jewel's rolls and name.
      delete item.sockets[0].ilvl;
      const legacy=F.craft([roundtrip(f,item)],'extract',p,campaign(2),0).extras[0];
      assert.equal(legacy.ilvl,gem.uniqueId?gem.ilvl:item.ilvl);
      assert.deepEqual(json(legacy.affixes),json(gem.affixes));
    }
  }
});

test('elevation preserves rolls and sockets, masterwork adds exactly the chosen permanent bonus',()=>{
  const f=rules(),{Items:I,ForgeRecipes:F,glyphs}=f,p={gold:50000},s=campaign(5);
  const gear=Object.assign(I.fromBase('quiltvest'),{ilvl:30,rarity:'enhanced',sockets:['g_ember',null],
    affixes:[{stat:'str',val:5}],procs:[{chance:5,label:'Test attack'}]});
  const before=json(gear),materials=[gear,...glyphs(2)];
  assert.equal(F.craft(materials,'elevate',p,campaign(2)),null);
  assert.deepEqual(json(gear),before);assert.equal(p.gold,50000);
  const elevated=F.craft(materials,'elevate',p,campaign(3));
  assert.equal(elevated.cost,800);assert.equal(gear.rarity,'rare');assert.equal(gear.affixes.length,3);
  assert.deepEqual(gear.affixes[0],before.affixes[0]);assert.deepEqual(gear.sockets,before.sockets);
  assert.deepEqual(gear.procs,before.procs);
  const offered=[gear,...glyphs(3)],preview=F.evaluate(offered,'masterwork',{tier:5,gold:p.gold});
  const choice=preview.options.find(o=>o.affix.stat==='vit')||preview.options.at(-1);
  assert.ok(preview.valid);assert.ok(choice);assert.equal(preview.cost,2000);
  assert.equal(F.craft(offered,'masterwork',p,campaign(4),choice.value),null);
  assert.equal(F.craft(offered,'masterwork',p,s,99999),null);
  assert.equal(F.craft(offered,'masterwork',{gold:1999},s,choice.value),null);
  assert.equal(gear.masterwork,undefined);assert.equal(gear.affixes.length,3);
  F.craft(offered,'masterwork',p,s,choice.value);
  assert.equal(p.gold,47200);
  const restored=roundtrip(f,gear);
  assert.equal(restored.masterwork,3);assert.deepEqual(json(restored.affixes[3]),json(choice.affix));
  assert.equal(I.statLines(restored).filter(line=>line.t.includes('Masterwork')).length,1);
  assert.equal(F.craft([restored,...glyphs(3)],'masterwork',p,s,0),null);
  assert.equal(F.craft([restored,...glyphs(3)],'reweave',p,s),null);
  assert.equal(F.craft([restored,...glyphs(1)],'precision',p,s,3),null);
  assert.ok(F.craft([restored,...glyphs(1)],'precision',p,s,0));
  assert.deepEqual(json(restored.affixes[3]),json(choice.affix));
  assert.equal(restored.precision.index,0);
});

test('every base produces finite, level-appropriate masterwork previews',()=>{
  const {Items:I,ForgeRecipes:F,DATA}=rules();
  for(const id of Object.keys(DATA.BASES)){
    const gear=I.fromBase(id);gear.rarity='rare';
    const options=F.evaluate([gear],'masterwork',{tier:5}).options;
    const pool=I.forgePool(gear);
    assert.equal(options.length,pool.length);
    for(const {affix,label,value} of options){
      const a=pool[value],tier=a.tiers.filter(t=>t.ilvl<=gear.ilvl&&!t.mods).at(-1);
      assert.ok(Number.isFinite(affix.val)&&tier.max===affix.val,id+' '+label);
      assert.ok(DATA.STAT_TEXT[affix.stat]&&!/undefined|NaN/.test(label),id+' '+label);
    }
  }
});

async function party(){
  const f=rules();
  await f.runtime.start({hostId:'host',hero:f.hero('Smith'),seed:123});
  await f.runtime.receive('guest',{kind:'hero',hero:f.hero('Apprentice','veilranger')});
  const w=f.runtime.worlds.get('frosthaven'),p=f.runtime.players.get('guest'),host=f.runtime.players.get('host');
  const approach=kind=>{
    const prop=w.map.props.find(o=>o.interact===kind);
    Object.assign(p,{x:prop.x+.5,y:prop.y+1.5});
  };
  let seq=0;
  const issue=async(command,expected=true)=>{
    await f.runtime.receive('guest',{kind:'command',seq:++seq,worldId:p.worldId,generation:p.travelGeneration,command});
    const ack=f.messages.find(m=>m.to==='guest'&&m.payload?.kind==='ack'&&m.payload.seq===seq)?.payload;
    assert.equal(ack?.ok,expected,JSON.stringify({command,ack}));
  };
  return {...f,w,p,host,approach,issue};
}

test('co-op checks ownership, act, choice and cost on the host and sends receipts only after saving',async()=>{
  const {p,w,host,Items:I,glyphs,messages,CoopCodec,context,runtime,issue,approach}=await party();
  p.inv.items=[];p.gold=249;
  for(const it of glyphs(2))I.autoPlace(p.inv,it);
  const [other]=glyphs(1);I.autoPlace(host.inv,other);
  CoopCodec.register(w);
  const ids=p.inv.items.map(it=>it._coopId);
  const offer={type:'offerPack',items:ids};
  await issue(offer,false);
  approach('forge');
  await issue({...offer,items:[ids[0],ids[0]]},false);
  await issue({...offer,items:[other._coopId]},false);
  await issue(offer);assert.equal(p.inv.items.length,0);
  const command={type:'craft',recipe:'shape',choice:'g_blood',items:ids,cost:0,tier:5};
  p.gold=1000;await issue(command,false);
  w.flags.seen_act4=true;
  await issue({...command,choice:'g_void'},false);
  await issue({...command,items:[ids[0],ids[0]]},false);
  p.gold=249;await issue(command,false);assert.equal(p.gold,249);
  const receipts=()=>messages.filter(m=>m.payload?.type==='forged');
  const save=context.saveRecords;p.gold=250;
  context.saveRecords=async()=>{throw Error('Simulated disk failure');};
  await issue(command,false);
  assert.equal(receipts().length,0);assert.equal(p.gold,250);
  assert.deepEqual(Array.from(p.management.offer.filter(Boolean),it=>it._coopId),Array.from(ids));
  context.saveRecords=save;await runtime.retrySave();
  await issue(command);
  assert.equal(p.gold,0);assert.equal(p.inv.items.length,1);assert.equal(p.inv.items[0].glyph,'g_blood');
  assert.ok(p.management.offer.every(it=>!it));assert.equal(receipts().length,1);
  assert.equal(receipts()[0].to,'guest');assert.equal(receipts()[0].payload.item.b,'g_blood');
  await issue(command,false);
});

test('town refunds are independent, free and limited to the hero at the altar',async()=>{
  const {p,w,host,Game,context,runtime,issue,approach,CoopCodec}=await party();
  const skill='veilranger_0_0';
  p.skills={[skill]:4};p.skillR=skill;p.quickSlots=[skill,null,null,null];p.skillPts=3;
  p.attr.str+=5;p.attr.vit+=2;p.attrPts=9;p.gold=37;
  host.attr.dex+=8;host.skills={vanguard_0_0:2};
  const equipment=JSON.stringify(CoopCodec.hero(p).equip);
  const refund=kind=>({type:'respec',kind,amount:1000,heroId:host.heroId});
  assert.deepEqual(json(Game.respecPreview(p)),{attributes:7,skills:4});
  approach('forge');
  await issue(refund('skills'),false);await issue(refund('attributes'),false);
  approach('respec');await issue(refund('all'),false);
  const save=context.saveRecords;
  context.saveRecords=async()=>{throw Error('Simulated disk failure');};
  await issue(refund('attributes'),false);
  assert.equal(p.attr.str,p.cls.baseStats.str+5);assert.equal(p.attrPts,9);
  context.saveRecords=save;await runtime.retrySave();
  await issue(refund('attributes'));await issue(refund('attributes'),false);
  assert.deepEqual(json(p.attr),json(p.cls.baseStats));assert.equal(p.attrPts,16);
  assert.equal(p.skills[skill],4);assert.equal(p.skillPts,3);assert.equal(p.skillR,skill);
  await issue({type:'attribute',attribute:'dex'});
  await issue(refund('skills'));await issue(refund('skills'),false);
  assert.equal(p.skillPts,7);assert.deepEqual(json(p.skills),{});
  assert.equal(p.skillR,'basic');assert.ok(p.quickSlots.every(s=>!s));
  assert.equal(p.attrPts,15);assert.equal(p.attr.dex,p.cls.baseStats.dex+1);
  assert.equal(p.gold,37);assert.equal(JSON.stringify(CoopCodec.hero(p).equip),equipment);
  assert.equal(host.skills.vanguard_0_0,2);assert.equal(host.attr.dex,host.cls.baseStats.dex+8);
  Game.coop.withWorld(w,()=>{
    p.dead=true;assert.equal(Game.respecAtAltar('attributes',p),false);p.dead=false;
    const kind=w.map.zone.kind;
    w.map.zone.kind='dungeon';
    try{assert.equal(Game.respecAtAltar('attributes',p),false);}finally{w.map.zone.kind=kind;}
    assert.equal(p.attrPts,15);
  });
});

test('all classes refund allocated base stats only and clear their own skill state',async()=>{
  const {Game,w,host,DATA}=await party();
  const altar=w.map.props.find(o=>o.interact==='respec');
  Game.coop.withWorld(w,()=>{
    for(const cls of Object.keys(DATA.CLASSES)){
      const p=Game.coop.makeHero('Test',cls),skill=cls+'_0_0';
      p.x=altar.x+.5;p.y=altar.y+1.5;p.skills={[skill]:3};p.skillPts=1;
      p.skillPerks={[skill]:{3:'perk'}};p.attrPts=6;
      for(const k of Object.keys(p.attr))p.attr[k]+=2;
      p.buffs=[{sourceSkill:skill,id:'skill',stats:{vit:5}},{id:'shrine',stats:{vit:2}}];
      w.minions=[{owner:p,sourceSkill:skill},{owner:host,sourceSkill:'vanguard_0_0'}];
      w.traps=[{owner:p},{owner:host}];
      assert.ok(Game.respecAtAltar('skills',p));
      assert.deepEqual(json(p.skillPerks),{});assert.equal(p.skillPts,4);
      assert.equal(p.attrPts,6);assert.equal(p.attr.str,p.cls.baseStats.str+2);
      assert.equal(w.minions.length,1);assert.equal(w.minions[0].owner,host);
      assert.equal(w.traps.length,1);assert.equal(w.traps[0].owner,host);
      assert.deepEqual(json(p.buffs),[{id:'shrine',stats:{vit:2}}]);
      assert.ok(Game.respecAtAltar('attributes',p));
      assert.deepEqual(json(p.attr),json(p.cls.baseStats));assert.equal(p.attrPts,14);
    }
  });
});
