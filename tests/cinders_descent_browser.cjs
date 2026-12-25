// Actual browser rendering in a disposable Chrome profile. No server required.
'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const narrow=process.argv.includes('--narrow'),phone=narrow||process.argv.includes('--phone');
const root=path.resolve(__dirname,'..'),out=path.join(root,'tmp','descent',narrow?'narrow':phone?'phone':'');
const base='http://127.0.0.1:8759';
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[];
  try{
    const viewport=narrow?{width:568,height:320}:phone?{width:844,height:390}:{width:1440,height:900};
    const page=await browser.newPage({viewport,screen:viewport,deviceScaleFactor:1,isMobile:phone,hasTouch:phone});
    page.on('pageerror',e=>errors.push(e.stack));
    const paintings=[];
    page.on('request',req=>{if(req.url().includes('/act5_animations/packed/'))paintings.push(req.url());});
    const screenshot=name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
    await page.route(base+'/**',async route=>{
      const file=path.resolve(root,'.'+decodeURIComponent(new URL(route.request().url()).pathname));
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){
        errors.push(file);return route.fulfill({status:404,body:''});
      }
      if(file.endsWith('game.js')){
        const body=fs.readFileSync(file,'utf8').replace('Game.init().catch','Game.init().then(()=>window.ready=true).catch')
          .replace('    init, newGame, loadGame,',`
    review:{render,update,camera,updateCamera,monsterGeometry,screenToWorld,setMapOverlay,surfaceLift,thresholdGeometry,bossDoorGeometry,
    propBounds(o){
      const c=camera(),x=U.isoX(o.x,o.y)-c.x,y=U.isoY(o.x,o.y)-c.y-elevLift(o.x,o.y,o.surfaceId);
      return PropInteractions.bounds(propSpriteFrame(o),x,y,propFlip(o),propScale(o));
    },place(x,y){
      state.player.x=x;state.player.y=y;state.player.path=null;state.player.command=null;
      camPos={x:U.isoX(x,y)-canvas.width/playZoom()/2,y:U.isoY(x,y)-surfaceLift(x,y)-canvas.height/playZoom()/2-20};
      shakeOx=shakeOy=0;
    }},
    init, newGame, loadGame,`);
        return route.fulfill({body,contentType:'application/javascript'});
      }
      return route.fulfill({path:file});
    });
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    await page.goto(base+'/index.html');
    await page.waitForFunction(()=>window.ready||document.querySelector('#appFatal'),null,{timeout:90000,polling:100});
    await page.addScriptTag({path:path.join(__dirname,'boss_loadouts.js')});
    await page.evaluate(async seed=>{
      if(!window.ready)throw Error(document.querySelector('#appFatal').innerText);
      Sfx.setVol('master',0);Game.options.cinematics=false;
      await Game.newGame('Cinders check','vanguard',false);
      await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
      const p=Game.state.player;
      BossLoadouts.apply(p,21);
      p.belt=['hp2','mp2','hp2','mp2'].map(id=>({id,count:5}));
      if(!Game.commitPlayerEquipment(await Game.preparePlayerEquipment(p.equip)))throw Error('Missing armor');
      UI.closeAll();UI.hideTitle();Game.debugFlags.god=true;Game.options.screenShake=false;
      const s=Game.state;s.seed=s.sessionSeed=seed;Math.random=U.rng(seed);
      s.quests={q17:{state:'done'},q18:{state:'offered'}};
    },Number(process.argv.find(x=>x.startsWith('--seed='))?.split('=')[1]||12345));
    assert.deepEqual(paintings,[],'Act V images loaded in Frosthaven');
    await page.evaluate(async()=>{
      const r=Game.review,s=Game.state;
      if(!await Game.enterMap('hellgate','default'))throw Error('Camp');
      r.place(s.player.x,s.player.y);r.render();
      UI.dismissCenter();await document.fonts.ready;
    });
    await screenshot('breach');
    await page.evaluate(()=>{
      const npc=Game.state.npcs.find(n=>n.id==='vael');
      UI.openDialog(npc);
      const choose=label=>[...document.querySelectorAll('.dlgopt')].find(o=>o.textContent.includes(label)).click();
      choose('The Veiled Lord');choose('Take the task');
      if(Game.state.quests.q18.state!=='active')throw Error('Quest unavailable');
      Game.pinQuest('q18');Game.review.render();
      UI.openDialog(npc);
      for(const id of ['opt_cinders_1','opt_cinders_2','opt_cinders_3']){
        const q=DATA.QUESTS.find(q=>q.id===id);
        if(!document.querySelector('.dlgchoices').innerText.includes(q.name))throw Error('Missing offer '+q.name);
      }
    });
    await screenshot('watchman');
    await page.evaluate(()=>{UI.closeAll();Game.review.render();});
    await screenshot('breach-hud');
    await page.evaluate(()=>document.getElementById('questTracker').click());
    await screenshot('journal');
    await page.evaluate(()=>UI.closeAll());
    // Check the painted upper part of each sprite, including the tall
    // mirrors. A click near the floor alone misses errors in art anchors.
    async function useProp(id){
      const {x,y}=await page.evaluate(id=>{
        const r=Game.review,s=Game.state,p=s.player,cv=document.getElementById('view');
        const o=s.map.props.find(o=>(o.vigil||o.storyId)===id);
        if(!o?.interact)throw Error('Missing interaction '+id);
        UI.closeAll();UI.dismissCenter();p.action=null;r.place(o.x+1.3,o.y+.35);r.render();
        const g=r.propBounds(o),rect=cv.getBoundingClientRect(),z=r.camera().zoom;
        const x=rect.left+(g.x+g.w*.5)*z*rect.width/cv.width,y=rect.top+(g.y+g.h*.24)*z*rect.height/cv.height;
        if(document.elementFromPoint(x,y)!==cv||!Game.touchReady())throw Error('Covered object '+id);
        return {x,y};
      },id);
      const preview=id==='fear_glass'||id==='forge_intake';
      if(preview)await screenshot(id+'-ready');
      if(phone)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
      await page.evaluate(id=>{
        const s=Game.state,r=Game.review,object=s.map.props.find(o=>(o.vigil||o.storyId)===id);
        const cmd=s.player.command;
        if(cmd?.obj!==object)throw Error('Could not pick '+id+' (got '+[cmd?.type,cmd?.obj?.type,cmd?.target?.defId]+')');
        for(let i=0;i<40;i++)r.update(.035);
        if(object.vigil){
          if(!document.getElementById('centerMsg').textContent.includes(object.lore))throw Error('Missing inscription '+id);
          UI.dismissCenter();
        }else{
          if(!object.completed||!DATA.CAMPAIGN.found(s,s.map.id,id))throw Error('Unusable '+id);
          if(object.hidden||PropInteractions.visualType(object)!==object.type+'_spent')throw Error('Missing used state '+id);
          r.render();
        }
      },id);
      if(preview){await page.evaluate(()=>UI.dismissCenter());await screenshot(id+'-spent');}
    }
    const vigils=['kiln_tyrant','tithe_keeper','mask_weaver'];
    for(const id of vigils)await useProp(id);
    // Travel through the actual canvas controls, including elevation, hit
    // priority, the hero's path to the approach and the async bundle load.
    async function travel(to){
      const {x,y,from}=await page.evaluate(to=>{
        const s=Game.state,r=Game.review,m=s.map,p=s.player,cv=document.getElementById('view');
        const e=m.exits.find(o=>o.target===to);
        if(!e)throw Error('Missing exit '+m.id+' to '+to);
        const th=m.thresholds?.find(t=>t.id===e.thresholdId);
        const start=th?.arrival||{x:(e.x0+e.x1)/2+1,y:(e.y0+e.y1)/2+1};
        UI.closeAll();p.action=null;
        r.place(start.x,start.y);r.update(.025);r.render();
        const g=th?r.thresholdGeometry(th,e,r.camera()):r.bossDoorGeometry(e,r.camera());
        const rect=cv.getBoundingClientRect(),z=r.camera().zoom,x=rect.left+g.x*z*rect.width/cv.width,y=rect.top+(g.y-23)*z*rect.height/cv.height;
        if(document.elementFromPoint(x,y)!==cv)throw Error('Covered gate '+m.id+' to '+to+' by '+document.elementFromPoint(x,y)?.outerHTML.slice(0,90));
        if(!Game.touchReady())throw Error('Input blocked on '+m.id);
        return {x,y,from:m.id};
      },to);
      if(phone)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
      await page.evaluate(async({from,to})=>{
        const s=Game.state,p=s.player;
        for(let i=0;i<2000&&s.map.id!==to;i++){
          if(i>30&&Game.touchReady()&&!p.command)break;
          if(Game.touchReady())Game.review.update(.04);
          await new Promise(resolve=>setTimeout(resolve,10));
        }
        if(s.map.id!==to)throw Error('Exit failed '+from+' to '+to+' '+[s.sessionSeed,p.x,p.y,p.command?.type,Game.touchReady(),DATA.ROADS.lock(s,to),document.getElementById('spriteLoading')?.innerText]);
        if(!TerrainNavigation.clear(s.map,p.x,p.y,p.radius))throw Error('Unsafe arrival in '+to);
      },{from,to});
    }
    for(const [zone,room] of [['ash_wastes','siege'],['cinder_bastion','command'],['teeth_river','toll'],['mask_court','robing'],['throne','causeway']]){
      await travel(zone);
      const result=await page.evaluate(async([zone,room])=>{
        const G=Game,s=G.state,r=G.review;
        UI.closeAll();const map=s.map;
        const n=map.composition.landmarks.find(o=>o.id===room);
        const cv=document.getElementById('view');
        r.place(n.x+1,n.y+4);
        const actor=m=>m.pose().ex.act5Animation;
        for(const m of s.monsters){
          const pose=m.pose(),a=actor(m),g=SpriteAssets.actorGeometry(m.spriteOpts,pose,0,0,1);
          if(!a||g.frame.id!==a.asset||a.asset!=='actor.act5.'+m.defId)throw Error('Fallback for '+m.defId);
        }
        const boss=s.monsters.find(m=>m.isBoss);
        if(boss)boss.enemySkills.cooldown=0;
        const shots={};
        for(let i=0;i<90;i++){
          r.update(1/30);r.updateCamera(1/30);
          if(i===0||i===24||i===85){
            r.render();shots[i]=cv.toDataURL('image/webp',.93).split(',')[1];
          }
        }
        const poses=[...new Set(s.monsters.map(m=>actor(m)?.asset))];
        const specialist=({cinder_bastion:'kiln_beetle',mask_court:'gilt_dancer',throne:'crown_warden'})[zone];
        if(specialist){
          const a=s.monsters.find(o=>o.defId===specialist&&!o.dead),c=a.enemySkills;
          c.cancel();a.aggro=true;
          // Exercise the actual atlas, special tell and follow-up at the
          // monster's own post. Pick a supported, straight approach first.
          let plan;
          for(let i=0;i<16&&!plan;i++){
            const angle=Math.PI*(i+2)/8,x=a.x+4*Math.cos(angle),y=a.y+4*Math.sin(angle);
            if(!TerrainNavigation.segment(map,a.x,a.y,x,y,s.player.radius)||map.hazard[(x|0)+(y|0)*map.w])continue;
            r.place(x,y);plan=c.plan(s.player);
          }
          if(!plan)throw Error('No clear approach to '+specialist);
          c.begin(s.player,plan);
          r.update(.001);
          if(boss&&U.dist(boss.x,boss.y,s.player.x,s.player.y)>18&&s.bossBar)throw Error('Distant ruler kept the boss HUD');
          const capture=key=>{r.render();shots[key]=cv.toDataURL('image/webp',.94).split(',')[1];};
          c.tick(plan[0].duration*.74,s.player,map);
          if(actor(a)?.id!==c.profile.move||!c.warning())throw Error('Missing signature '+specialist);
          capture(specialist);
          if(specialist==='gilt_dancer'){
            // Advance the whole scene so the first impact fades normally.
            for(let j=0;j<18;j++)r.update(1/30);
            if(c.active?.step!==1)throw Error('Missing dancer return');
            capture('encore');
          }
          if(specialist==='kiln_beetle'){
            for(const o of s.monsters.filter(o=>o.packId===a.packId&&o!==a))o.die(s.player);
            a.die(s.player);
            if(a.freedAt==null)throw Error('No soul at the furnace');
            for(let i=0;i<7;i++)r.update(1/30);
            capture('soul');
          }
        }
        if(zone==='teeth_river'){
          const saved=map.explored.slice();
          map.explored.fill(1);r.setMapOverlay(true);r.render();
          shots.map=cv.toDataURL('image/webp',.94).split(',')[1];
          r.setMapOverlay(false);map.explored.set(saved);
        }
        for(const m of s.monsters)if(m.guardGroup||m.isBoss)m.die(s.player);
        // Isolate prop picking from monsters or a random drop under the pointer.
        s.ground.length=0;s.monsters.length=0;
        return {shots,poses,zone:map.id,stories:map.props.filter(p=>p.storyId).map(p=>p.storyId)};
      },[zone,room]);
      assert.equal(result.zone,zone);
      const size=await page.locator('#view').evaluate(c=>[c.width,c.height]);
      assert.deepEqual(size,[viewport.width,viewport.height]);
      for(const [n,data] of Object.entries(result.shots))fs.writeFileSync(path.join(out,zone+'-'+n+'.webp'),Buffer.from(data,'base64'));
      for(const id of result.stories)await useProp(id);
      const next=await page.evaluate(()=>{
        if(!DATA.CAMPAIGN.found(Game.state,'ash_wastes','siege_crank'))throw Error('Lost progress');
        return DATA.questGuide(Game.state,DATA.QUESTS.find(q=>q.id==='q18')).next;
      });
      console.log(zone,result.poses.length,next);
    }
    for(const to of ['arena_vethriss','throne','mask_court','teeth_river','cinder_bastion','ash_wastes','hellgate'])await travel(to);
    await page.evaluate(()=>{
      const r=Game.review,s=Game.state;
      const posts=s.map.props.filter(p=>p.vigil);
      if(posts.length!==3||!posts.every(p=>p.completed&&PropInteractions.visualType(p)===p.visualDone))throw Error('Camp lost progress');
      r.place(s.player.x,s.player.y);UI.dismissCenter();r.render();
    });
    await screenshot('breach-lit');
    for(const id of vigils)await useProp(id);
    const finale=await page.evaluate(async()=>{
      if(!await Game.enterMap('arena_vethriss','default'))throw Error('Locked finale');
      const r=Game.review,s=Game.state,m=s.monsters.find(o=>o.defId==='vethriss'),e=m.encounter;
      const shot=()=>{r.render();return document.getElementById('view').toDataURL('image/webp',.94).split(',')[1];};
      const shots={};r.place(m.x+3,m.y+3);
      for(const [phase,pattern] of ['vespers','coil','dominion'].entries()){
        if(phase){
          m.takeDamage(1e7,s.player);
          for(let i=0;i<220&&e.phase<phase;i++)r.update(.025);
          e.completeMechanic();
          if(e.phase!==phase)throw Error('Wrong phase '+e.phase);
        }else r.update(.025);
        e.start(pattern,s.player);
        for(let i=0;i<16;i++){r.update(1/30);r.updateCamera(1/30);}
        const cam=r.camera(),p=s.player;
        const px=U.isoX(p.x,p.y)-cam.x,py=U.isoY(p.x,p.y)-cam.y-r.surfaceLift(p.x,p.y,p.surfaceId);
        const point=r.screenToWorld(px,py);
        if(!point||U.dist(point.x,point.y,p.x,p.y)>.1)throw Error('Camera and touch disagree');
        if(py*cam.zoom>document.getElementById('view').height-68)throw Error('Hero behind the belt');
        const g=r.monsterGeometry(m,cam);
        if(g.top*cam.zoom<(MobileShell.enabled?58:130))throw Error('Boss hidden by the panel');
        if(!e.attack)throw Error('Empty boss attack');
        shots[pattern]=shot();
      }
      if(!document.getElementById('questTracker').hidden)throw Error('Quest tracker overlaps boss panel');
      if(!document.getElementById('centerMsg').classList.contains('hidden'))throw Error('Banner covers boss fight');
      return shots;
    });
    await screenshot('finale-hud');
    await page.evaluate(()=>{
      const s=Game.state,r=Game.review,m=s.monsters.find(o=>o.defId==='vethriss');
      m.takeDamage(1e7,s.player);r.update(.025);
      if(!m.dead||s.quests.q18.state!=='reward')throw Error('Missing victory');
      Game.recordEnding('seal');
      if(!s.flags.sagaComplete||!s.flags.ending||s.unlockedDiff!==1)throw Error('Missing ending');
    });
    for(const [name,data] of Object.entries(finale))fs.writeFileSync(path.join(out,'vethriss-'+name+'.webp'),Buffer.from(data,'base64'));
    if(!phone){
      // Use the real Web Audio clock, mixer and decoded bank. A chorus of
      // monsters must not swallow the hero's four reserved audio channels.
      await page.evaluate(async()=>{
        await Sfx.init();await Sfx.loadFoley();
        if(Sfx.ctx.state!=='running')throw Error('Audio was not unlocked');
      });
      const quiet=()=>page.waitForFunction(()=>!Sfx.foleyStats.voices,null,{polling:80,timeout:6000});
      await quiet();
      const calls=await page.evaluate(async()=>{
        const rulers=Object.keys(DATA.CINDERS.vigils);
        const ids=[...rulers,'kiln_beetle','gilt_dancer','crown_warden'].map(id=>CindersCombat.profiles[id].sound);
        if(rulers.some((id,i)=>DATA.CINDERS.vigils[id].cue!==ids[i]))throw Error('Ruler sound mismatch');
        ids.push('soulFreed');
        const clips=Object.entries(await fetch('assets/sound-effects/foley/world.json').then(r=>r.json()));
        const original=AudioBufferSourceNode.prototype.start;
        const fired=[],result={};
        AudioBufferSourceNode.prototype.start=function(...args){
          const [,offset,dur]=args;
          const id=clips.find(([,takes])=>takes.some(t=>t[0]===offset&&t[1]===dur))?.[0];
          if(id)fired.push({id,at:args[0]});
          const v=original.apply(this,args);this.stop();return v;
        };
        const {master,sfx:volume}=Sfx.vol;
        try{
          Sfx.play(ids[0]);if(fired.length)throw Error('Master mute ignored');
          Sfx.setVol('master',.1);Sfx.setVol('sfx',0);Sfx.play(ids[0]);if(fired.length)throw Error('Muted cue played');
          Sfx.setVol('sfx',volume);
          for(const id of ids){
            fired.length=0;Sfx.play(id);Sfx.play(id);
            if(!fired.length||fired.some((s,i)=>i&&s.at<=fired[i-1].at))throw Error('Missing or doubled cue '+id);
            result[id]=fired.map(s=>s.id);
            if(Sfx.foleyStats.voices>10)throw Error('Ran out of sound channels');
            await new Promise(resolve=>setTimeout(resolve,70));
          }
        }finally{AudioBufferSourceNode.prototype.start=original;Sfx.setVol('master',master);Sfx.setVol('sfx',volume);}
        return result;
      });
      assert.deepEqual(calls,{kilnCall:['forge','slam','forge'],tollCall:['cryptBell','curse'],mirrorCall:['propIce','propIce','shrine'],
        slagCall:['vox_insect','firebolt'],danceCall:['swing','swing'],guardCall:['block','vox_metal'],soulFreed:['shrine','reedChorus']});
      await quiet();
      console.log('PASS Seven calls, scheduling, coalescing, mute and voice cleanup');
    }
    assert.deepEqual(errors,[]);console.log('PASS Chrome, full descent and final arena',viewport);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
