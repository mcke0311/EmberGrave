'use strict';
const {assert,setup,touchDriver,out}=require('./mobile_fix_helpers.cjs');
(async()=>{
 const {browser,context,page,errors}=await setup({manual:true});
 const size=process.env.SAGA_NARROW?{width:640,height:360}:{width:844,height:390};
 try{
   page.setDefaultTimeout(8000);await page.setViewportSize(size);
   const d=await touchDriver(page,context);
   const snap=async name=>{if(process.env.SAGA_SHOTS)await page.screenshot({path:out+'/saga-'+size.width+'-'+name+'.jpg',quality:92});};
   const tap=async name=>page.getByRole('button',{name,exact:true}).tap();
   await tap('SINGLE PLAYER');
   await page.locator('#nameInput').fill('Pilgrim');
   await tap('ENTER THE MARCHES');
   await page.waitForFunction(()=>Cinematics.state?.id==='game_intro',null,{timeout:90000});
   await tap('Skip scene');
   await page.waitForFunction(()=>!Cinematics.active&&Game.state?.map?.id==='frosthaven_approach');
   await page.evaluate(async()=>{
     await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
     Game.options.cinematics=false;Game.debugFlags.god=true;Sfx.setVol('master',.01);UI.closeAll();
     const s=Game.state;
     s.flags.sagaComplete=true;s.characterFlags.echoesUnlocked=true;
     for(const id of ['q9','q10','q11','q12','q13','q14','q15','q16','q17'])s.quests[id]={state:'done'};
   });
   // The phone hides the message log. The current speaker must remain
   // readable between the controls, including before a mask is revealed.
   const disguise=await page.evaluate(()=>{
     const e=DATA.ENEMIES.vethriss;
     Sfx.voice(e.aggroSpeakers[0],e.aggroLines[0],'combat');
     return {name:e.aggroSpeakers[0],line:e.aggroLines[0]};
   });
   const speech=page.locator('.world-caption');
   await speech.waitFor();
   assert.equal(await speech.locator('.opening-speaker').textContent(),disguise.name);
   assert.equal(await speech.locator('.opening-line').textContent(),disguise.line);
   assert.ok(await speech.evaluate(el=>{
     const r=el.getBoundingClientRect();
     return el.scrollWidth<=el.clientWidth+1&&r.top>=0&&r.bottom<=innerHeight&&
       [...document.querySelectorAll('#mobileControls button')].every(b=>{
         const t=b.getBoundingClientRect();
         return !t.width||t.right<=r.left||t.left>=r.right||t.bottom<=r.top||t.top>=r.bottom;
       });
   }),'combat caption overlaps a touch button');
   await snap('combat');
   const question=await page.evaluate(()=>{
     const npc=Game.state.npcs.find(n=>n.id==='sera');
     UI.openDialog(npc);return npc.def.talk[0].q;
   });
   assert.equal(await speech.count(),0);
   await tap(question);await page.locator('.dlg-question.speaking').waitFor();
   await snap('question');
   await page.locator('.dlgtext.speaking').waitFor();
   await snap('answer');
   await tap('Ask about something else');
   assert.equal(await page.evaluate(()=>Sfx.speaking),null);
   await page.evaluate(()=>UI.closeAll());
   const visit=async(zone,kind,index=0)=>{
     const target=await page.evaluate(async({zone,kind,index})=>{
       const s=Game.state;UI.closeAll();UpgradeUI.close();UI.closeEsc();
       if(zone&&s.map.id!==zone&&!await Game.enterMap(zone,'default'))throw Error('Could not visit '+zone);
       s.monsters=[];
       const p=s.map.props.filter(p=>p.interact===kind)[index];
       if(!p)throw Error('Missing '+kind+' in '+s.map.id);
       const pos=MapGen.recoveryPoint(s.map,{x:p.x+1,y:p.y+1},.4);
       Game.relocate(pos);
       return {x:p.x,y:p.y,surfaceId:p.surfaceId||0,name:p.label};
     },{zone,kind,index});
     await d.step(1.4);await snap((zone||'survey')+'-'+kind);await d.tapWorld(target,kind==='district'?-47:-23);await d.step(1.5);
     console.log('Tapped',target.name||kind,'in',zone||'Atlas');
   };
   const panel=async name=>{
     const box=page.locator('dialog.road-panel[open]');await box.waitFor();
     assert.ok(await box.evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().right<=innerWidth+1),'horizontal overflow in '+name);
     await snap(name);
   };
   for(const [zone,kind,name] of [['marshcamp','district','register'],['weeping_marsh','region','ferry'],['khalcamp','district','survey'],['desert_wastes','region','puzzle'],['cathedral1','region','memory']]){
     await visit(zone,kind);await panel(name);
     if(name==='puzzle'){
       for(let i=0;i<3;i++){
         const dial=page.locator('.road-wheels button').nth(i);
         for(let j=0;j<3&&!(await dial.getAttribute('class'))?.includes('aligned');j++)await dial.tap();
       }
       await tap('Open the sun road');await panel('crossing');
     }
     await page.waitForFunction(()=>Sfx.speaking?.playing&&Sfx.speaking.scope==='road');
     await tap('Listen again');
     if(name==='ferry'){
       await page.getByRole('button',{name:/Ring the bell/}).tap();await d.step(.1);
       assert.ok(await page.evaluate(()=>!!Game.state.map.region.defense));await snap('defense');
     }
   }
   await page.evaluate(()=>{
     const inv=Game.state.player.inv;inv.items=[];Items.autoPlace(inv,Items.makeJewel(24));
   });
   await visit('frosthaven','storage');
   const tabs=page.locator('.storage-tab');
   await tabs.last().waitFor();assert.equal(await tabs.count(),4);await tabs.last().tap();
   assert.equal(await tabs.last().getAttribute('aria-pressed'),'true');await snap('boxes');
   await tap('Open pack');
   await page.locator('.phone-bag-scroll .invitem').first().tap();
   await page.locator('details.item-secondary summary').tap();
   await tap('Store in box 4');
   await page.waitForFunction(()=>Game.state.player.stash.items.some(it=>it.gy>=18));
   await page.locator('#workspaceHeader [data-side=left]').tap();
   await snap('stored');
   await page.locator('#panelLeft .invitem').first().tap();
   await page.locator('details.item-secondary summary').tap();
   await tap('Move to pack');
   await page.waitForFunction(()=>Game.state.player.stash.items.length===0&&Game.state.player.inv.items.length===1);
   // Both phone layouts must reach a survey at the reduced Act V camera
   // scale. A random route used to miss this projection on most runs.
   await page.evaluate(w=>{Game.state.seed=w===640?3:16;},size.width);
   await visit('frosthaven','shrine');
   await tap('The Lost Atlas');await panel('routes');
   assert.equal(await page.locator('.atlas-card').count(),3);
   assert.ok(await page.locator('.atlas-panel').evaluate(d=>d.querySelector('.atlas-card:last-child').getBoundingClientRect().bottom<d.getBoundingClientRect().bottom),'last card hidden');
   await page.locator('.atlas-card').first().tap();
   await page.waitForFunction(()=>Game.state.map?.zone?.atlas,null,{timeout:60000});
   assert.equal(await page.evaluate(()=>Game.state.map.id),size.width===640?'ash_wastes':'mask_court');
   await visit(null,'atlas');
   assert.equal(await page.evaluate(()=>Atlas.status(Game.state).count),1);
   await snap('atlas');
   await page.locator('[data-action="phone-menu"]').tap();
   await snap('menu');
   await tap('Expedition log');await panel('expedition');
   await page.getByLabel('Route guide').selectOption('off');
   assert.equal(await page.evaluate(()=>Atlas.run(Game.state).current.guide),'off');
   assert.deepEqual(errors,[]);
   console.log('PASS touch targets, voices, menus and Atlas guide at',size.width);
 }catch(e){
   await page.screenshot({path:out+'/saga-'+size.width+'-failure.jpg'});
   console.log(await page.locator('body').innerText().then(t=>t.slice(-600)),errors.slice(0,2));
   throw e;
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
