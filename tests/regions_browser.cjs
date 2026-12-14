'use strict';
// Live UI, normal map/sprite loads and an isolated disposable hero.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
   const page=await browser.newPage({viewport:{width:1366,height:768}});
   const art=new Set();
   page.on('request',req=>{
     const url=new URL(req.url());
     if(url.pathname.startsWith('/assets/world/landmarks/'))art.add(url.pathname.split('/').at(-1));
   });
   page.on('pageerror',e=>errors.push(e.stack));
   page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url());});
   await page.goto(base+'/index.html');await page.waitForSelector('#titleMenu button',{timeout:120000});
   await page.keyboard.press('Shift');
   await page.evaluate(async()=>{
     Sfx.init();Sfx.setVol('master',.01);
     await Game.newGame('Ferry QA','vanguard',false);
     await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
     Game.debugFlags.god=true;UI.closeAll();
     const s=Game.state;
     s.quests=Object.fromEntries(DATA.QUESTS.map(q=>[q.id,{state:'done'}]));
     s.flags.fn_temple_open=true;s.flags.seen_act2=s.flags.seen_act3=true;
     s.sessionSeed=s.seed=12345;
     Cinematics.initialize(s).seen.quieting=true;
   });
   const snap=async name=>{if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/test-'+name+'.jpg',quality:92});};
   const travel=async id=>{
     assert.ok(await page.evaluate(async id=>{UpgradeUI.close();return await Game.enterMap(id,'default');},id),id);
     console.log('Entered',id);
   };
   const visit=async index=>{
     await page.evaluate(i=>{
       const s=Game.state,p=i==='district'?s.map.props.find(p=>p.interact==='district'):s.map.region.posts[i];
       const pos=MapGen.recoveryPoint(s.map,{x:p.x+1,y:p.y+1},.4);
       Game.relocate(pos);Game.interact(p);
     },index);
     await page.locator('.road-panel').waitFor({timeout:5000});
   };
   const primary=()=>page.locator('dialog.road-panel .upgrade-action').first().click({timeout:5000});
   const close=()=>page.keyboard.press('Escape');
   const voice=async speaker=>{
     await page.waitForFunction(s=>Sfx.speaking?.speaker===s&&Sfx.speaking.playing,speaker,{timeout:6000});
     await page.getByRole('button',{name:'Listen again'}).click({timeout:5000});
   };
   assert.deepEqual([...art],['travelers.png'],'later art loaded in the opening');
   await travel('marshcamp');
   assert.deepEqual([...art].sort(),['bell.png','passengers.png','roads.png','travelers.png']);
   await visit('district');await voice('oris');await snap('register');await close();
   await travel('weeping_marsh');await visit(0);await voice('Nell');await snap('ferry');await primary();
   await page.waitForFunction(()=>Game.state.map.region?.defense);
   await snap('defend');
   const result=await page.evaluate(()=>{
     const s=Game.state,r=s.map.region,stages=[];
     for(let i=0;i<2;i++){
       stages.push(r.defense.remaining.length);
       for(const m of r.defense.remaining)m.takeDamage(1e8,s.player);
       Regions.update(s,5);
     }
     return [stages,Regions.entry(s).done,Regions.progress(s).incoming,s.ground.filter(g=>g.cacheDrop&&g.item).length,Regions.startFerry(s,r.posts[0])];
   });
   assert.deepEqual(result,[[3,4],true,3,1,false]);
   await travel('marshcamp');await page.evaluate(()=>{
     const n=Game.state.npcs.find(n=>n.ferryId);if(!n)throw Error('Passenger missing');Game.relocate(n);Game.interact(n);
   });await voice('Nell');await snap('return');await close();
   await travel('khalcamp');await visit('district');await voice('edran');await close();
   await travel('desert_wastes');
   assert.ok(art.has('orrery.png')&&!art.has('mirror.png'));
   await visit(1);await snap('dial');
   for(let i=0;i<3;i++){
     const w=page.locator('.road-wheels button').nth(i);
     for(let j=0;j<3&&!await w.evaluate(n=>n.classList.contains('aligned'));j++)await w.click({timeout:4000});
   }
   await primary();await voice('edran');await primary();
   assert.ok(await page.evaluate(()=>Regions.entry(Game.state).paid));
   const loot=await page.evaluate(()=>Game.state.ground.filter(g=>g.cacheDrop&&g.item).length);
   await visit(0);await primary();
   assert.equal(await page.evaluate(()=>Game.state.ground.filter(g=>g.cacheDrop&&g.item).length),loot);
   await travel('cathedral1');
   assert.ok(art.has('mirror.png')&&!art.has('halla.png'));
   await visit(1);await voice('Nessa');await snap('mirror');await close();
   await visit(0);await voice('Nessa');await snap('vow');await primary();
   assert.equal(await page.evaluate(()=>Regions.progress(Game.state).incoming),4);
   await travel('cathedral2');await visit(0);await close();await visit(1);
   await page.getByRole('button',{name:/Defiance/}).click({timeout:4000});
   assert.equal(await page.evaluate(()=>Regions.progress(Game.state).outgoing),5);
   const saved=await page.evaluate(async()=>{
     Game.saveGame();
     const old=Game.state;const slot=Game.listSaves().find(s=>s.name==='Ferry QA').slot;
     await Game.loadGame(slot);
     const s=Game.state;
     return [s!==old,s.flags.regions,s.flags.cacheLoot.weeping_marsh.some(x=>x.item)];
   });
   assert.ok(saved[0]&&saved[2]&&saved[1].desert_wastes.paid&&saved[1].cathedral1.done==='shelter');
   // Reopen each regional path in an active chapter. The alternate routes
   // cannot bypass earlier chapters or count enemies as slain.
   await page.evaluate(()=>{
     const s=Game.state;Game.options.cinematics=false;Game.debugFlags.god=true;
     s.quests.q11={state:'active'};s.flags.campaign={};
   });
   await travel('weeping_marsh');await visit(0);
   const boat=page.getByRole('button',{name:/Sail to the Flooded Crypts/});
   assert.equal(await boat.count(),0,'the boat waits for the hamlet');
   await close();await page.evaluate(()=>DATA.CAMPAIGN.markSite(Game.state,'road_hamlet'));
   await visit(0);await boat.click({timeout:8000});
   await page.waitForFunction(()=>Game.state.map.id==='drowned_crypt',null,{timeout:30000});
   assert.ok(await page.evaluate(()=>!DATA.ROADS.cleared(Game.state,'bell')));
   await page.evaluate(()=>{Game.state.quests.q11.state='done';});
   for(const [zone,prefix] of [['cathedral_cinderwatch','cinder'],['cathedral_bastion','bastion']]){
     await travel(zone);
     assert.ok(await page.evaluate(g=>Game.state.monsters.some(m=>!m.dead&&m.guardGroup===g),prefix+'_flank'));
     await visit(0);await close();await visit(1);await primary();
     assert.deepEqual(await page.evaluate(tag=>{
       const s=Game.state,id=tag+'_flank';
       return [DATA.ROADS.alternate(s,id),DATA.ROADS.cleared(s,id),
         DATA.ROADS.chapterSteps(s,tag).find(x=>x.id===id).done,
         s.monsters.some(m=>!m.dead&&m.guardGroup===id)];
     },prefix),[true,false,true,false]);
   }
   await page.evaluate(()=>{Game.state.quests.q15={state:'active'};});
   await travel('khal_palace');
   assert.ok(await page.evaluate(()=>DATA.ROADS.lock(Game.state,'arena_azram')));
   await visit(0);
   for(let i=0;i<3;i++){
     const w=page.locator('.road-wheels button').nth(i);
     for(let j=0;j<3&&!await w.evaluate(n=>n.classList.contains('aligned'));j++)await w.click({timeout:4000});
   }
   await primary();
   assert.ok(await page.evaluate(()=>DATA.ROADS.lock(Game.state,'arena_azram')),'must actually cross');
   await primary();await visit(1);
   await page.getByRole('button',{name:'Take the king’s stair'}).click({timeout:8000});
   await page.waitForFunction(()=>Game.state.map.id==='arena_azram',null,{timeout:30000});
   assert.ok(await page.evaluate(()=>!DATA.ROADS.cleared(Game.state,'audience')&&Game.state.map.regionBonus.outgoing>=3));
   assert.deepEqual(errors,[]);
   console.log('PASS · Live regional controls, voices, two waves, returned passenger, dials, two-way passage, rewards, vows, save reload and alternate campaign paths');
 }catch(e){console.log(errors.slice(0,3));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
