// Isolated single-player saves. Also runs against the static release without test assets.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';

async function checkSearch(browser,phone){
  const viewport=phone?{width:640,height:360}:{width:1366,height:768};
  const page=await browser.newPage({viewport,screen:viewport,hasTouch:phone,isMobile:phone});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>console.warn(r.failure().errorText,new URL(r.url()).pathname));
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&m.text().includes('sprites'))console.warn(m.text().slice(0,200));});
  page.setDefaultTimeout(12000);
  await page.goto(base+'/'+(phone?'?touch=1':''),{timeout:120000});
  await page.waitForSelector('#titleMenu button',{timeout:120000});
  await page.keyboard.press('Shift');
  await page.evaluate(async()=>{
    Sfx.setVol('master',0);
    await Game.newGame('Strongbox QA','vanguard',false);
    if(!Game.state?.map||!document.querySelector('#title.hidden'))throw Error('Test hero did not enter the opening road');
    Game.debugFlags.god=true;
    UI.closeAll();
    const {stash}=Game.state.player;
    const sword=(name,identified)=>Object.assign(Items.fromBase('shortsword'),{name,rarity:'rare',identified});
    Items.place(stash,Items.makeConsumable('tp',5),0,0);
    Items.place(stash,sword('Hidden Promise',false),2,0);
    Items.place(stash,Items.fromBase('shortsword'),2,6);
    Items.place(stash,sword('Winter Thorn',true),2,18);
    Items.place(stash,Items.makeJewel(10),9,23);
    UI.openStorage();
  });
  const box=page.locator('#panelLeft'), search=box.getByRole('searchbox');
  const tabs=box.locator('.storage-tab'), numbers=tabs.locator('small');
  const results=box.locator('.pack-results'), matches=box.locator('.search-match');
  const layout=()=>page.evaluate(()=>JSON.stringify(Game.state.player.stash));
  const initial=await layout(), capacity=await numbers.allTextContents();
  assert.equal(capacity.length,4);
  if(phone)await search.tap();else await search.click();
  await search.fill('  SwoRd   RARE ');
  assert.equal(await results.textContent(),'2 matches');
  assert.deepEqual(await numbers.allTextContents(),['1 match','0 matches','0 matches','1 match']);
  assert.equal(await tabs.first().getAttribute('aria-pressed'),'true');
  assert.equal(await matches.count(),1);
  await search.fill('hidden promise');
  assert.equal(await results.textContent(),'0 matches');
  await search.fill('unidentified');
  assert.equal(await matches.count(),1);
  await search.fill('scroll');
  assert.equal(await results.textContent(),'1 match','count stacks once');
  await search.fill('rare sword');
  if(phone)await tabs.last().tap();else await tabs.last().click();
  assert.equal(await search.inputValue(),'rare sword');
  assert.equal(await matches.getAttribute('aria-label'),'Winter Thorn');
  assert.equal(await box.locator('.search-dim').isVisible(),!phone);
  assert.equal(await layout(),initial,'search must leave the stash unchanged');
  assert.ok(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'no horizontal clipping');
  if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/strongbox-'+viewport.width+'.png'});
  await search.fill('thorn');
  if(phone){
    await matches.tap();
    await page.locator('details.item-secondary summary').tap();
    await page.getByRole('button',{name:'Move to pack'}).tap();
    await page.locator('#workspaceHeader [data-side=left]').tap();
  }else{
    const pack=page.locator('#inventorySearch');
    await pack.fill('rare sword');
    await matches.click({modifiers:['Shift']});
    assert.equal(await pack.inputValue(),'rare sword');
    assert.equal(await page.locator('#panelRight .search-match').count(),1);
  }
  assert.equal(await search.inputValue(),'thorn');
  assert.equal(await results.textContent(),'0 matches');
  assert.equal(await tabs.last().getAttribute('aria-pressed'),'true');
  await search.press('Escape');
  assert.equal(await search.inputValue(),'');
  assert.equal(await numbers.last().textContent(),'1 / 60');
  assert.equal(await box.locator('.invitem').isVisible(),true);
  await search.fill('jewel');
  await page.evaluate(()=>{UI.closeAll();UI.openStorage();});
  assert.equal(await search.inputValue(),'');
  assert.equal(await tabs.first().getAttribute('aria-pressed'),'true');
  assert.deepEqual(errors,[]);
  console.log('PASS strongbox search, hidden identities, grid layout and transfer at '+viewport.width+'px');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{for(const phone of [false,true])await checkSearch(browser,phone);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
