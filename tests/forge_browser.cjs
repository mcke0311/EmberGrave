// Use the game's local server. Each browser context has its own save storage.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';

async function review(browser,phone){
  const page=await browser.newPage({viewport:phone?{width:844,height:390}:{width:1366,height:768},
    reducedMotion:'reduce',hasTouch:phone,isMobile:phone});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url());});
  await page.goto(base+'/index.html');
  await page.waitForSelector('#titleMenu button',{timeout:120000});
  await page.evaluate(async()=>{
    Sfx.setVol('master',0);
    await Game.newGame('Altar test','vanguard',false);
    await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
    UI.closeAll();UI.dismissCenter();Game.debugFlags.god=true;
    const p=Game.state.player;
    p.inv.items=[];p.attrPts=3;p.attr.vit+=5;p.attr.str+=3;p.skillPts=2;
    p.skills={vanguard_0_0:3};p.skillR='vanguard_0_0';p.gold=8000;
    for(const it of [Items.fromBase('shortsword'),...Array.from({length:10},()=>Items.makeGlyph('g_ember'))])
      Items.autoPlace(p.inv,it);
    p.computeStats();
    // Measure the exact glyph delivered to the world canvas, including zoom.
    window.markers={};
    const draw=FieldChart.altar;
    FieldChart.altar=function(c,x,y,kind,r){
      const rect=c.canvas.getBoundingClientRect(),point=new DOMPoint(x,y).matrixTransform(c.getTransform());
      if(c.canvas.id==='view')markers[kind]={x:rect.left+point.x*rect.width/c.canvas.width,y:rect.top+point.y*rect.height/c.canvas.height};
      draw(...arguments);
    };
  });
  const click=selector=>phone?page.tap(selector):page.click(selector);
  const open=async(kind,walk=false)=>{
    await page.evaluate(({kind,walk})=>{
      UI.closeAll();UI.dismissCenter();
      const p=Game.state.player,f=Game.state.map.props.find(o=>o.interact===kind);
      if(!walk)Object.assign(p,{x:f.x+.5,y:f.y+1.5});
      window.markers={};
    },{kind,walk});
    await page.waitForFunction(kind=>!!markers[kind]&&markers[kind].y>22,kind);
    await page.waitForTimeout(500);
    const point=await page.evaluate(kind=>markers[kind],kind);
    assert.ok(point.x>0&&point.x<page.viewportSize().width&&point.y>0&&point.y<page.viewportSize().height,JSON.stringify(point));
    if(phone)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    await page.waitForSelector('#panelCenter[data-kind="'+kind+'"]');
    assert.equal(await page.evaluate(kind=>PropInteractions.reachable(Game.state,Game.state.map.props.find(o=>o.interact===kind)),kind),true);
  };
  const fit=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#panelCenter,.forge-book,.forge-bench,.renewal-body')]
    .filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className)),[]);
  const touchTargets=async()=>assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#panelCenter :is(button, select, summary)')]
    .filter(n=>n.getClientRects().length&&(n.offsetWidth<43||n.offsetHeight<43)).map(n=>n.id||n.textContent)),[]);
  const pack=async()=>{const idx=await page.locator('#forgePack').evaluate(n=>[...n.options].findIndex(o=>!o.disabled));
    assert.ok(idx>0);await page.selectOption('#forgePack',{index:idx});};
  const gear=()=>page.evaluate(()=>Game.state.player.inv.items.find(it=>it.kind==='gear'));
  const balances=()=>page.evaluate(()=>{const p=Game.state.player;return [p.attrPts,p.skillPts,p.attr.str,p.skills.vanguard_0_0||0,p.gold];});
  const reload=()=>page.evaluate(async()=>{UI.closeAll();await Game.loadGame(Game.listSaves()[0].slot);UI.dismissCenter();});
  await open('forge',!phone);await fit();
  if(phone)await touchTargets();
  else assert.ok(await page.locator('.forge-book').evaluate(book=>book.scrollHeight<=book.clientHeight));
  assert.equal(await page.locator('.forge-rank .lit').count(),1);
  assert.deepEqual(await page.locator('.recipe-choice.craftable').evaluateAll(b=>b.map(n=>n.id)),['recipe-glyph','recipe-temper']);
  await click('#recipe-masterwork');
  assert.match(await page.innerText('.forge-lock'),/Act V/);
  assert.ok(await page.isDisabled('#forgeCraft'));
  await click('#recipe-temper');await pack();await click('#forgeFill');
  assert.ok(await page.isEnabled('#forgeCraft'));
  await page.evaluate(()=>Game.saveGame());
  await reload();
  assert.equal(await page.evaluate(()=>Game.state.player.inv.items.length),11);
  await open('forge');await pack();await click('#forgeFill');await click('#forgeCraft');
  assert.equal((await gear()).rarity,'enhanced');
  assert.equal(await page.locator('.forge-result canvas').count(),1);
  await click('#recipe-salvage');await pack();await click('#forgeCraft');
  assert.match(await page.innerText('#forgeCraft'),/Confirm salvage/);
  await click('.forge-bench .forge-actions .manage-button');await click('#forgeClear');
  assert.equal((await gear()).rarity,'enhanced');
  await open('respec');await fit();
  await click('#reset-attributes');await click('#renewalCancel');
  assert.deepEqual(await balances(),[3,2,28,3,8000]);
  await click('#reset-attributes');await click('#renewalConfirm');
  assert.deepEqual(await balances(),[11,2,25,3,8000]);
  assert.ok(await page.isDisabled('#reset-attributes'));
  await click('.renewal-confirm button');
  await page.waitForSelector('#panelRight[data-kind="char"],#panelLeft[data-kind="char"]');
  await open('respec');await click('#reset-skills');await click('#renewalConfirm');
  assert.deepEqual(await balances(),[11,5,25,0,8000]);
  await click('.renewal-confirm button');
  await page.waitForSelector('#panelLeft[data-kind="skills"],#panelRight[data-kind="skills"]');
  await reload();
  assert.deepEqual(await balances(),[11,5,25,0,8000]);
  if(!phone){
    for(const [zone,quest,rank] of [['marshcamp',null,2],['khalcamp','q12',3],['cathedral1','q15',4],['hellgate',null,5]]){
      const current=await page.evaluate(async({zone,quest})=>{
        if(quest)Game.state.quests[quest]={state:'done'};
        await Game.enterMap(zone);
        return [Game.state.map.id,ForgeRecipes.tier(Game.state)];
      },{zone,quest});
      assert.deepEqual(current,[zone,rank]);
      if(rank===4)await reload();
      else {
        await open('forge');
        assert.equal(await page.locator('.forge-rank .lit').count(),rank);
        await open('respec');
        await page.evaluate(()=>UI.closeAll());
      }
      await page.evaluate(async()=>{await Game.enterMap('frosthaven');UI.closeAll();});
      assert.equal(await page.evaluate(()=>ForgeRecipes.tier(Game.state)),rank);
    }
    await reload();
    await open('forge');
    assert.equal(await page.locator('.recipe-choice.locked').count(),0);
    for(const recipe of ['socket','elevate','masterwork']){
      if(recipe==='socket'){await click('#recipe-'+recipe);await pack();}
      else await page.selectOption('#forgeNext',recipe);
      await click('#forgeFill');
      if(recipe==='masterwork')await page.selectOption('#forgeChoice',{index:1});
      await click('#forgeCraft');
      if(recipe==='masterwork')await click('#forgeCraft');
      await page.waitForSelector('.forge-result');
    }
    assert.match(await page.innerText('.forge-change'),/Masterwork/);
    await page.selectOption('#forgeNext','inlay');await pack();
    assert.match(await page.innerText('.forge-status'),/Socket 1 · Glyph of Embers/);
    await click('#forgeCraft');assert.deepEqual((await gear()).sockets,['g_ember']);
    await page.selectOption('#forgeNext','extract');
    assert.match(await page.innerText('.forge-status'),/Return Glyph of Embers/);
    await click('#forgeCraft');assert.deepEqual((await gear()).sockets,[null]);
    const upgraded=await gear();
    assert.equal(upgraded.rarity,'rare');assert.equal(upgraded.sockets.length,1);assert.ok(upgraded.masterwork>=3);
    await click('#recipe-shape');await click('#forgeFill');
    await page.selectOption('#forgeChoice','g_storm');
    assert.match(await page.innerText('.forge-bench'),/Weapon ·/);
    await click('#forgeCraft');
    assert.equal(await page.evaluate(()=>Game.state.player.inv.items.filter(it=>it.glyph==='g_storm').length),1);
    await reload();assert.deepEqual((await gear()).affixes,upgraded.affixes);
    assert.equal((await gear()).masterwork,upgraded.masterwork);

    // A rare ring takes one cell but salvages into two glyphs. Exactly one
    // should remain on the ground, even after the craft's autosave is loaded.
    await page.evaluate(async()=>{
      await Game.enterMap('town');UI.closeAll();
      const p=Game.state.player;p.inv.items=[];
      const base=Object.values(DATA.BASES).find(b=>b.w===1&&b.h===1);
      const ring=Items.fromBase(base.id);Items.rollAffixesOnto(ring,'rare');ring.identified=true;
      Items.place(p.inv,ring,9,3);
      for(let n=0;n<39;n++)Items.autoPlace(p.inv,Items.makeGlyph('g_blood'));
    });
    await open('respec');await open('forge');
    await click('#recipe-salvage');await pack();await click('#forgeCraft');await click('#forgeCraft');
    assert.match(await page.innerText('.forge-result'),/overflow/);
    const counts=()=>page.evaluate(()=>[Game.state.player.inv.items.filter(it=>it.kind==='glyph').length,
      Game.state.ground.filter(g=>g.item?.kind==='glyph'&&g.cacheDrop).length]);
    assert.deepEqual(await counts(),[40,1]);
    await reload();assert.deepEqual(await counts(),[40,1]);
  }else{
    await page.setViewportSize({width:568,height:320});
    await open('forge');await fit();await touchTargets();
    await click('#recipe-shape');await fit();await touchTargets();
    await page.setViewportSize({width:568,height:240});
    await click('#recipe-glyph');await fit();await touchTargets();
    await click('#forgeFill');await click('#forgeCraft');
    await page.waitForSelector('.forge-result');await touchTargets();
    await page.setViewportSize({width:568,height:320});
    await open('respec');await fit();await touchTargets();
    assert.match(await page.innerText('.renewal-empty'),/no spent points/);
  }
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS '+(phone?'phone':'desktop')+' altar markers, recipes, save recovery, refunds and reassignment');
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{for(const phone of [false,true])await review(browser,phone);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
