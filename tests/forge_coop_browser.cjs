// Two isolated clients, a local relay and the production authoritative worker.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {createRelay}=require('../server/relay.cjs');
const {installWorkerBridge,hostState}=require('./coop_browser_helpers.cjs');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
  const relay=createRelay({origins:[new URL(base).origin]});
  await new Promise(resolve=>relay.server.listen(0,'127.0.0.1',resolve));
  const url='ws://127.0.0.1:'+relay.server.address().port+'/ws';
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const errors=[],pages=[];
  try{
    for(const phone of [false,true]){
      const context=await browser.newContext({viewport:phone?{width:844,height:390}:{width:1366,height:768},
        hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
      await installWorkerBridge(context);
      await context.addInitScript(relayUrl=>{
        window.COOP_CONFIG={relayUrl};
        localStorage.setItem('embergrave_options',JSON.stringify({vol:{master:0,sfx:0,music:0}}));
      },url);
      const page=await context.newPage();
      page.setDefaultTimeout(20000);pages.push(page);
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base+'/index.html');
      await page.waitForSelector('#titleMenu button',{timeout:120000});
    }
    const [host,guest]=pages;
    const code=await host.evaluate(async()=>{
      const h=await Coop.newHero('Smith','vanguard');
      return Coop.connect('host',h.id,null,null,{name:'Forge QA',seed:123});
    });
    await host.waitForFunction(()=>Coop.workerHost&&Game.state?.players.length===1&&!Coop.loading,null,{timeout:90000});
    await guest.evaluate(async code=>{
      const hero=await Coop.newHero('Smith guest','veilranger');
      await Coop.connect('join',hero.id,code);
    },code);
    await guest.waitForFunction(()=>Game.state?.players.length===2&&!Coop.loading,null,{timeout:90000});
    for(const page of pages)await page.evaluate(()=>CoopUI.close());
    await hostState(host,()=>{
      const s=Game.state,p=s.players.find(p=>p.classId==='veilranger');
      s.flags.seen_act4=true;p.inv.items=[];p.gold=600;p.attr.dex+=5;p.attrPts=3;
      p.skills={veilranger_0_0:2};p.skillPts=1;p.computeStats();
      for(let n=0;n<3;n++)Items.autoPlace(p.inv,Items.makeGlyph('g_ember'));
      const gear=Items.fromBase('shortsword');gear.sockets=[null];Items.autoPlace(p.inv,gear);
    });
    await guest.waitForFunction(()=>Game.state.player.gold===600&&ForgeRecipes.tier(Game.state)===4);
    const open=async kind=>{
      assert.ok(await guest.evaluate(kind=>Game.submitCommand({type:'interact',targetId:Game.state.map.props.find(o=>o.interact===kind)._coopId}),kind));
      await guest.waitForSelector('#panelCenter[data-kind="'+kind+'"]');
    };
    await open('forge');await guest.tap('#recipe-shape');
    assert.ok(await guest.isEnabled('#forgeFill'));
    await guest.tap('#forgeFill');
    await guest.waitForFunction(()=>!InventoryActions.pending&&Game.state.player.management?.offer.filter(Boolean).length===2);
    await guest.selectOption('#forgeChoice','g_storm');
    await guest.tap('#forgeCraft');
    await guest.waitForSelector('.forge-result');
    assert.match(await guest.innerText('.forge-result'),/Glyph of Storm/);
    await guest.waitForFunction(()=>!InventoryActions.pending&&Game.state.player.gold===350);
    assert.equal(await guest.evaluate(()=>Game.state.player.inv.items.filter(it=>it.glyph==='g_storm').length),1);
    await guest.tap('#recipe-temper');
    await guest.selectOption('#forgePack',{index:1});
    await guest.waitForFunction(()=>!InventoryActions.pending&&document.getElementById('forgeFill')?.disabled===false);
    await guest.tap('#forgeFill');
    await guest.waitForFunction(()=>!InventoryActions.pending&&!document.getElementById('forgeCraft').disabled);
    await guest.tap('#forgeCraft');
    await guest.waitForFunction(()=>!InventoryActions.pending&&!!document.getElementById('forgeNext'));
    await guest.selectOption('#forgeNext','inlay');
    await guest.waitForFunction(()=>!InventoryActions.pending&&Game.state.player.management.offer.some(it=>it?.rarity==='enhanced'));
    await guest.selectOption('#forgePack',{index:1});
    await guest.waitForFunction(()=>!InventoryActions.pending&&!document.getElementById('forgeCraft').disabled);
    await guest.tap('#forgeCraft');
    await guest.waitForFunction(()=>!InventoryActions.pending&&Game.state.player.inv.items.some(it=>it.sockets?.[0]==='g_storm'));
    await guest.tap('#workspaceClose');await open('respec');
    for(const kind of ['attributes','skills']){
      await guest.tap('#reset-'+kind);await guest.tap('#renewalConfirm');
      await guest.waitForFunction(kind=>!InventoryActions.pending&&Game.respecPreview()[kind]===0,kind);
      await guest.waitForSelector('.renewal-confirm button');
      assert.equal(await guest.innerText('.renewal-confirm button'),'Assign '+kind);
    }
    assert.deepEqual(await hostState(host,()=>{
      const p=Game.state.players.find(p=>p.classId==='veilranger');
      return [p.gold,p.attrPts,p.skillPts,p.attr.dex===p.cls.baseStats.dex,p.inv.items.length,p.inv.items[0].sockets[0]];
    }),[350,8,3,true,1,'g_storm']);
    assert.equal(await host.evaluate(()=>UI.openPanels().center),null);
    assert.deepEqual(errors,[]);
    console.log('PASS guest used both altars, shaped a glyph, tempered gear, seated the glyph and refunded both point pools on the host');
  }finally{await browser.close();relay.server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
