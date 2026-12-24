// Reuse the UI suite's isolated in-memory save. Check which *decoded cuts*
// actually reach the output rather than relying on the strings passed to Sfx.
module.exports = async function checkWorld(page) {
  const game = page.frames().find(frame=>frame.url()==='about:srcdoc');
  if(!game)throw Error('Isolated game frame missing');
  return game.evaluate(async (world)=>{
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    let checks=0;
    const ok=(value,msg)=>{checks++;if(!value)throw Error(msg);};
    const cuts=new Map();
    for(const [name,takes] of Object.entries(world))for(const [at,duration] of takes)
      cuts.set(at+':'+duration,name);
    const log=[], start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      const [time,at,duration]=args, cue=cuts.get(at+':'+duration);
      if(cue)log.push({cue,time,at});
      return start.apply(this,args);
    };
    const expect=(action,cues)=>{
      const i=log.length;
      action();
      const actual=log.slice(i).map(x=>x.cue).join(' ');
      ok(actual===cues,'Expected ['+cues+'], played ['+actual+']');
    };
    const p=Game.state.player;
    UI.openEsc();Sfx.stopMusic();Sfx.setVol('master',.001);Sfx.setVol('sfx',1);
    await Sfx.init();await Sfx.loadFoley();
    try{
      // Use a small patch of the isolated map, then put the real map back.
      const real=Game.state.map;
      const map={w:4,h:4,zone:{theme:'town'},floor:new Uint8Array(16),hazard:new Uint8Array(16)};
      const actor={x:1,y:1,surfaceId:0};
      await wait(800);
      try{
        Game.state.map=map;
        const step=()=>Sfx.play('step',actor);
        for(const [theme,cut] of Object.entries({town:'stoneStep',snowwild:'snowStep',fields:'grassStep',mine:'gravelStep',marsh:'mudStep',desert:'sandStep',hellwild:'ashStep'})){
          map.zone.theme=theme;expect(step,cut);await wait(85);
        }
        map.hazard[5]=DATA.HAZARD_BY_ID.ice;expect(step,'iceStep');
        map.hazard[5]=0;map.settlement={deck:{5:true}};expect(step,'woodStep');
        map.settlement=null;actor.form='fang';expect(step,'pawStep');actor.form=null;
        map.zone.theme='snowwild';
        await wait(160);
        expect(()=>{Sfx.play('land',actor);step();},'snowStep land');
        const footfalls=log.filter(e=>e.cue==='snowStep');
        ok(footfalls.length===2&&footfalls[0].at!==footfalls[1].at,'back-to-back footfalls repeated a take');
      }finally{Game.state.map=real;}
      await wait(350);
      for(const [baseId,equip,drop,pickup] of [
        ['shortsword','equipBlade','dropMetal','gearPickup'],['huntbow','equipWood','dropWood','woodPickup'],
        ['hauberk','equipArmor','dropMetal','gearPickup'],['quiltvest','equipLeather','drop','pickup'],
        ['buckler','equipWood','dropWood','woodPickup'],['ring','gem','dropGlass','gem']
      ]){
        const it=Items.fromBase(baseId);
        for(const [action,cue] of [['equip',equip],['drop',drop],['pickup',pickup]]){
          expect(()=>Sfx.play(action,it),cue);await wait(95);
        }
      }
      expect(()=>Sfx.play('block',{equip:{off:Items.fromBase('buckler')}}),'blockWood');
      expect(()=>Sfx.play('block',{equip:{off:Items.fromBase('kiteshield')}}),'block');
      expect(()=>Sfx.play('pickup',Items.makeConsumable('mp1',1)),'flask');
      expect(()=>Sfx.play('pickup',Items.makeConsumable('idscroll',1)),'paper');
      await wait(200);
      const original=p.belt;p.belt=[{id:'hp1',count:1},{id:'mp1',count:1}];
      try{
        expect(()=>p.quaff(0),'potion');expect(()=>p.quaff(1),'potionMana');expect(()=>p.quaff(1),'error');
      }finally{p.belt=original;}
      for(const [id,call,fall] of [['grave_wraith','vox_spirit','die_spirit'],['gnarl_treant','vox_wood','die_wood'],
        ['caustic_ooze','vox_ooze','die_ooze'],['stone_gargoyle','vox_brute','die_stone'],['shard_construct','vox_metal','die_metal']]){
        const m={def:DATA.ENEMIES[id]};
        expect(()=>Sfx.play('vox_'+m.def.sounds,m),call);
        expect(()=>Sfx.play('die_flesh',m),fall);
        await wait(355);
      }
      for(const [elem,cue] of Object.entries({fire:'fireHit',cold:'iceHit',light:'stormHit',poison:'poisonHit',shadow:'shadowHit'})){
        expect(()=>{
          Sfx.play('elementHit',{elem});
          Sfx.play('playerHurt',{elem});
        },cue+' playerHurt');
        await wait(185);
      }
      await wait(550);
      // Advance simulation by hand while the menu keeps the outer game paused.
      Game.state.ground=[];
      const drop=(rarity,rule,expected)=>{
        // Start with the empty preset so this is the first matching rule.
        LootFilter.setPreset('showall');
        if(rule)LootFilter.addRule({name:'Sound check',conditions:[],action:rule});
        const it=Items.fromBase('shortsword');it.rarity=rarity;
        expect(()=>Game.scatterDrops([{item:it}],p.x,p.y),'');
        const tick=()=>Game.coop.update(.05);
        expect(()=>{for(let i=0;i<6;i++)tick();},'');
        expect(()=>{tick();tick();},expected);
        expect(tick,'');
        Game.state.ground=[];
      };
      drop('rare',null,'dropRare');
      drop('unique',{sound:null},'');
      drop('common',{hide:true},'');
      drop('common',{sound:'forge'},'forge');
      drop('unique',null,'dropUnique');
      LootFilter.reset();
      await wait(150);
      expect(()=>Game.coop.visual({effect:'sound',name:'coin',to:'another-player'}),'');
      expect(()=>Game.coop.visual({effect:'sound',name:'coin',to:p._coopId}),'coin');
      const release=Sfx.cinematicAudioScope();
      expect(()=>Sfx.cinematicCue('water'),'water water');
      expect(()=>Sfx.cinematicCue('chainBreak'),'block chains');
      expect(()=>Sfx.cinematicCue('hush'),'');
      ok(Sfx.cinematicVoices===4,'film sources were not tracked');
      release();release();await wait(160);
      ok(Sfx.cinematicVoices===0,'skipping a film left scheduled layers running');
      expect(()=>Sfx.cinematicCue('water'),'');
      for(const scene of CinematicScenes.all){
        const stop=Sfx.cinematicAudioScope();
        for(const cue of scene.sounds){
          const n=log.length;
          Sfx.cinematicCue(cue.id);
          ok(cue.id==='hush' ? log.length===n : log.length>n,scene.id+' missing film cut '+cue.id);
        }
        stop();await wait(145);
        ok(!Sfx.cinematicVoices,scene.id+' leaked a film voice');
      }
      Sfx.setVol('sfx',0);
      expect(()=>Sfx.play('step',p),'');
      return checks;
    }finally{AudioBufferSourceNode.prototype.start=start;Sfx.setVol('master',0);}
  },require('../assets/sound-effects/foley/world.json'));
};
