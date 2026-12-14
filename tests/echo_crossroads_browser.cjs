'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[];
 try{
   const page=await browser.newPage({viewport:{width:1366,height:768}});
   page.setDefaultTimeout(20000);
   page.on('pageerror',e=>errors.push(e.stack));
   page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url());});
   await page.goto(base+'/index.html');await page.waitForSelector('#titleMenu button',{timeout:120000});
   await page.evaluate(async()=>{
     Sfx.setVol('master',0);await Game.newGame('Crossroads QA','vanguard',false);
     await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
     Game.debugFlags.god=true;UI.closeAll();
     const s=Game.state,p=s.player;
     s.flags.sagaComplete=true;s.characterFlags.echoesUnlocked=true;
     Game.options.cinematics=false;
     p.inv.items=[];p.lvl=46;
     for(let i=0;i<p.inv.w*p.inv.h;i++)Items.autoPlace(p.inv,Items.makeJewel(46));
     s.sessionSeed=s.seed=246;
     UpgradeUI.echoes();
   });
   const click=async name=>page.getByRole('button',{name}).first().click();
   await page.getByLabel('Expedition route').selectOption('crossroads');
   await page.getByLabel('Desired equipment category').selectOption('ring');
   await click('Begin an expedition');
   const offers=()=>page.evaluate(()=>Echoes.choices(Echoes.run(Game.state)));
   const run=[],curses=[];
   for(let i=0;i<3;i++){
     await page.getByText('Choose a fight and its curse').waitFor();
     if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/crossroads-'+i+'.jpg',quality:95});
     const choices=await offers();assert.equal(choices.length,2);
     const pick=choices.find(c=>['echo_palace','echo_choir'].includes(c.zone))||choices[0];
     await click(new RegExp(pick.name));
     await page.waitForFunction(zone=>Game.state?.map.id===zone,pick.zone,{timeout:90000});
     assert.ok(await page.evaluate(id=>{
       const s=Game.state,m=s.monsters.find(o=>o.isBoss);
       if(!m||m.defId!==id||!m.encounter||Game.bossWard(m)||m.lvl<46)return false;
       // The encounter contract exercises its phases. Exercise the production
       // victory handoff here without waiting for each entire fight.
       m.dead=true;m.hp=0;m.encounter.finish();Game.onMonsterDeath(m,s.player);return true;
     },pick.boss));
     run.push(pick.zone);curses.push(pick.id);
     await page.locator('.echo-spoils').waitFor();
     if(i===1){
       const next=await offers();
       await page.evaluate(async()=>{
         UpgradeUI.close();Game.saveGame();await Game.loadGame(Game.listSaves()[0].slot);
         UI.closeAll();UpgradeUI.echoes();
       });
       assert.deepEqual(await offers(),next);
     }
   }
   assert.equal(new Set(run).size,3);assert.equal(new Set(curses).size,3);
   assert.equal(await page.locator('.echo-spoils li').count(),4);
   await click(/Claim 4 items and return/);
   await page.waitForFunction(()=>Game.state.map.id==='frosthaven'&&Game.state.ground.some(g=>g.item),null,{timeout:90000});
   const rewards=()=>page.evaluate(()=>{
     const s=Game.state,items=s.ground.filter(g=>g.item&&g.cacheDrop);
     return [items.length,items.filter(g=>g.item.slot==='ring').length,items.filter(g=>g.item.kind==='jewel').length,
       s.player.inv.items.length,s.flags.echoBook.clears,!!s.flags.echoAwards[s.player.name],Echoes.claim(s,s.player)];
   });
   assert.deepEqual(await rewards(),[4,3,1,40,1,false,false]);
   await page.evaluate(async()=>{Game.saveGame();await Game.loadGame(Game.listSaves()[0].slot);});
   assert.deepEqual(await rewards(),[4,3,1,40,1,false,false]);assert.deepEqual(errors,[]);
   console.log('PASS Crossroads',run,curses,'full pack, 3 rings, 1 jewel, no duplicates');
 }catch(e){console.log(errors.slice(0,3));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
