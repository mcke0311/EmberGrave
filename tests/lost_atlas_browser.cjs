'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[];
 try{
   const page=await browser.newPage({viewport:{width:1366,height:768}});
   page.setDefaultTimeout(12000);
   page.on('pageerror',e=>errors.push(e.stack));page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url());});
   await page.goto(base+'/index.html');await page.waitForSelector('#titleMenu button',{timeout:120000});
   await page.keyboard.press('Shift');
   const snap=async name=>{if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/atlas-'+name+'.jpg',quality:94});};
   await page.evaluate(async()=>{
     Sfx.init();Sfx.setVol('master',.01);
     await Game.newGame('Atlas QA','vanguard',false);
     await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
     const s=Game.state;
     if(Atlas.unlocked(s))throw Error('Unlocked before ending');
     Game.debugFlags.god=true;UI.closeAll();s.seed=s.sessionSeed=955;
     s.flags.sagaComplete=true;s.characterFlags.echoesUnlocked=true;
     const first=Atlas.choices(s)[0].zone;
     // A pre-existing campaign instance of the same zone must survive.
     s.mapsCache[first]=MapGen.generate(first,7331);s.groundByMap[first]=[{gold:891}];
     window.questSnapshot=JSON.stringify(s.quests);
     UI.openShrine();
   });
   const click=async name=>page.getByRole('button',{name}).first().click();
   await click('The Lost Atlas');
   await snap('choose');
   const start=async(index=0)=>{
     assert.equal(await page.locator('.atlas-card').count(),3);
     await page.locator('.atlas-card').nth(index).click();
     await page.waitForFunction(()=>!!Game.state.map.zone.atlas,null,{timeout:120000});
     await page.locator('#roadGuide').waitFor();
     const data=await page.evaluate(()=>{
       const s=Game.state,m=s.map;
       return [m.id,m.atlas.sites.length,m.exits.length,!!s.ground.length,!!s.mapsCache[m.id]?.zone.atlas,JSON.stringify(s.quests)===questSnapshot,
         Game.castPortal(),s.monsters.every(o=>o.lvl>=23)];
     });
     console.log('Expedition',data);
     assert.deepEqual(data.slice(1),[4,0,false,false,true,false,true]);
   };
   const survey=async (start=0,end=4)=>{
     const result=await page.evaluate(({start,end})=>{
       const s=Game.state,sites=s.map.atlas.sites;
       for(let i=start;i<end;i++){
         const post=sites[i];Game.relocate({x:post.x+1,y:post.y+1});
         s.monsters=s.monsters.filter(m=>Math.hypot(m.x-post.x,m.y-post.y)>7);
         if(!Atlas.survey(s,post))throw Error('Unable to record '+post.title);
       }
       return [Atlas.status(s).count,Atlas.run(s).current.found.length];
     },{start,end});
     assert.deepEqual(result,[end,end]);
   };
   const returnWithChart=async()=>{
     await page.evaluate(()=>{const s=Game.state;for(const i of s.map.atlas.tiles)s.map.explored[i]=1;AtlasUI.open();});
     await snap('field');
     await click(/Return with this chart/);
     await page.waitForFunction(()=>Atlas.home(Game.state)&&!!document.querySelector('.atlas-panel'),null,{timeout:120000});
     assert.equal(await page.evaluate(()=>JSON.stringify(Game.state.quests)===questSnapshot),true);
   };
   await start();
   assert.ok(await page.evaluate(()=>{
     const s=Game.state;
     return s.groundByMap[s.map.id][0].gold===891&&s.mapsCache[s.map.id].layoutSeed===7331&&s.ground!==s.groundByMap[s.map.id];
   }));
   await survey(0,1);
   await snap('table');
   const saved=await page.evaluate(async()=>{
     const s=Game.state,m=s.monsters[0],zone=s.map.id;
     m.takeDamage(1e9,s.player);
     Game.scatterDrops([{item:Items.makeJewel(44)},{gold:7291}],s.player.x,s.player.y);
     const n=s.ground.length;
     Game.saveGame();
     const r=Atlas.run(s).current;
     const fog=r.fog,layout=s.map.layoutSeed,sites=s.map.atlas.sites.map(p=>[p.room,p.x,p.y]),dead=m.atlasIndex;
     const slot=Game.listSaves().find(x=>x.name==='Atlas QA').slot;
     await Game.loadGame(slot);
     const fresh=Game.state;
     if(!Atlas.home(fresh)||!await Atlas.depart(fresh,zone))throw Error('Resume failed');
     const restored=Atlas.run(fresh).current;
     if(!fresh.ground.some(g=>g.gold===7291)||!fresh.ground.some(g=>g.item?.kind==='jewel')||fresh.ground.length!==n)
       throw Error('Lost or duplicated expedition loot');
     return [fog===restored.fog,restored.found.length,JSON.stringify(sites)===JSON.stringify(fresh.map.atlas.sites.map(p=>[p.room,p.x,p.y])),
       layout===fresh.map.layoutSeed,!fresh.monsters.some(m=>m.atlasIndex===dead),JSON.stringify(fresh.quests)===questSnapshot];
   });
   console.log('Restored',saved);assert.deepEqual(saved,[true,1,true,true,true,true]);
   await survey(1,4);
   await page.waitForFunction(()=>Sfx.speaking?.scope==='road'&&Sfx.speaking.playing);
   await snap('note');
   await click('Keep exploring');
   await page.locator('#roadGuide').click();
   const guide=page.getByLabel('Route guide',{exact:true});
   await guide.selectOption('off');
   assert.ok(await page.evaluate(()=>!Atlas.guide(Game.state)));
   await guide.selectOption('fog');
   assert.ok(await page.evaluate(()=>Atlas.guide(Game.state)?.fog));
   await click('Keep exploring');await returnWithChart();await snap('extend');
   for(let i=1;i<3;i++){await start(i);await survey(0,3);await returnWithChart();}
   await click(/Deliver .* marks/);await snap('bank');await page.locator('.atlas-panel select').selectOption('ring');
   await click('Collect in camp');
   const result=await page.evaluate(()=>{
     const s=Game.state,log=Atlas.log(s);
     return [log.journeys,log.best,Atlas.rank(s),!Atlas.run(s),s.ground.some(g=>g.cacheDrop&&g.item?.slot==='ring'),Atlas.bank(s,'ring')];
   });
   console.log('Payout',result);assert.deepEqual(result,[1,3,3,true,true,false]);
   await page.evaluate(()=>AtlasUI.open());await start();
   await page.evaluate(async()=>{
     const s=Game.state;Game.debugFlags.god=false;
     Game.onPlayerDeath(s.monsters[0]);if(Atlas.run(s))throw Error('Combat death left a pending bonus');
     await Game.returnToTown();Game.debugFlags.god=true;
   });
   assert.ok(await page.evaluate(()=>Atlas.home(Game.state)&&Atlas.rank(Game.state)===3&&!Atlas.run(Game.state)));
   // A missing note is preferred even when the survey has many visits.
   const finalZone=await page.evaluate(()=>{
     const s=Game.state,l=Atlas.log(s),last=Atlas.charts.at(-1);
     s.flags.ending='give';
     l.places=Object.fromEntries(Atlas.charts.map(id=>[id,{visits:id===last?50:1,coverage:75,full:id!==last}]));
     if(Atlas.letter(s)||Atlas.notes(s)!==14)throw Error('Letter arrived early');
     AtlasUI.open();return Atlas.choices(s)[0].zone;
   });
   assert.equal(finalZone,await page.evaluate(()=>Atlas.charts.at(-1)));
   await start(0);await survey();await click('Keep exploring');
   await page.evaluate(()=>{const s=Game.state;for(const i of s.map.atlas.tiles)s.map.explored[i]=1;AtlasUI.open();});
   await click(/Return with this chart/);
   await page.locator('.atlas-letter').waitFor({timeout:60000});
   await page.waitForFunction(()=>Sfx.speaking?.playing&&Sfx.speaking.speaker==='Bryn'&&document.querySelector('.atlas-letter img')?.naturalWidth>1000);
   assert.equal(await page.locator('.atlas-paragraph.reading').innerText(),await page.evaluate(()=>DATA.ATLAS_LETTER.give));
   await snap('letter');
   const firstParagraph=await page.evaluate(()=>Sfx.voiceDuration('Bryn',DATA.ATLAS_LETTER.give));
   await page.waitForFunction(()=>document.querySelector('.atlas-paragraph.reading')?.textContent===DATA.ATLAS_LETTER.wagon,
     null,{timeout:Math.ceil(firstParagraph*1000)+5000});
   await page.evaluate(()=>Sfx.setVol('voice',0));
   assert.equal(await page.locator('.atlas-paragraph.reading').count(),0,'muting stops the letter where Bryn left off');
   await page.evaluate(()=>Sfx.setVol('voice',1));
   await click('Listen again');
   await page.waitForFunction(()=>document.querySelector('.atlas-paragraph.reading')?.textContent===DATA.ATLAS_LETTER.give);
   await click('Close the letter');
   assert.ok(await page.evaluate(()=>!Sfx.speaking&&Atlas.notes(Game.state)===15));
   await page.evaluate(async()=>{UpgradeUI.close();Game.saveGame();await Game.loadGame(Game.listSaves()[0].slot);UI.closeAll();AtlasUI.collection();});
   await click('A letter from Bryn');
   assert.ok(await page.evaluate(()=>Atlas.letter(Game.state)==='give'));
   await click('Close the letter');await click('Back to the Atlas');await click('Close');
   const halla=await page.evaluate(()=>{
     const s=Game.state;
     if(Atlas.run(s))Atlas.bank(s);
     const drivers=s.npcs.filter(n=>n.id==='halla'),h=drivers[0];
     return [drivers.length,h&&MapGen.walkable(s.map,h.x,h.y),Atlas.choices(s).length,Atlas.choices(s,true).length];
   });
   assert.deepEqual(halla,[1,true,3,15]);
   await snap('home');
   await page.evaluate(()=>UI.openDialog(Game.state.npcs.find(n=>n.id==='halla')));
   await page.waitForFunction(()=>Sfx.speaking?.playing&&Sfx.speaking.speaker==='halla');
   await snap('conversation');
   await page.getByRole('button',{name:'Choose a starting road'}).click();
   assert.equal(await page.getByRole('button',{name:/Depart for /}).count(),15);
   await snap('service');
   const other=await page.evaluate(()=>Atlas.choices(Game.state,true).findIndex(a=>!Atlas.choices(Game.state).some(b=>a.zone===b.zone)));
   await page.getByRole('button',{name:/Depart for /}).nth(other).click();
   await page.waitForFunction(()=>Game.state?.map?.zone.atlas,null,{timeout:60000});
   assert.ok(await page.evaluate(i=>Game.state.map.id===Atlas.charts[i],other));
   assert.deepEqual(errors,[]);
   console.log('PASS · Atlas gating, campaign isolation, resume, notes, discovery, three legs, payout, defeat, lasting charts and the complete letter');
 }catch(e){console.log(errors.slice(0,3));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
