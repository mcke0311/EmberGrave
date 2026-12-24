/* Real solo launch, saved discoveries, replay isolation and failure recovery. */
const {run,boot,ready,ids,out}=require('./cinematics_harness.cjs');
run('browser',async({create,check,equal})=>{
  const page=await create(),httpErrors=[];
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))httpErrors.push(r.url()+' '+r.status());});
  await boot(page,{hero:false});
  const button=name=>page.getByRole('button',{name,exact:true});
  await button('SINGLE PLAYER').click();
  await page.locator('#nameInput').fill('First Light');
  await button('ENTER THE MARCHES').click();
  const first=await ready(page,'game_intro');
  check(!first.replay&&first.duration===30,'solo creation starts the prologue');
  check(await page.evaluate(()=>Game.state.map.id==='frosthaven_approach'&&!document.querySelector('.opening-caption.visible')),
    'the approach waits for the introduction');
  await page.keyboard.press('Tab');
  check(await button('Skip scene').evaluate(b=>b===document.activeElement),'skip keeps keyboard focus');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.opening-caption.visible');
  check(await page.evaluate(()=>!Cinematics.active&&Game.state.characterFlags.cinematics.seen.game_intro),
    'skip goes straight to the playable approach');
  await page.evaluate(async()=>{
    const slot=Game.listSaves().find(h=>h.name==='First Light').slot;
    Game.saveAndQuit();await Game.loadGame(slot);
  });
  check(await page.evaluate(()=>!Cinematics.active&&Game.state.map.id==='frosthaven_approach'),
    'loading a character never restarts the prologue');
  await page.evaluate(async()=>{
    await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game,{freshIntroductions:true});
    Cinematics.openLibrary();
  });
  equal(await page.locator('.cine-library [data-scene]').evaluateAll(rows=>rows.map(r=>r.dataset.scene)),['game_intro'],
    'the first arrival in town unlocks no act film');
  // Advance discovery through the disabled-autoplay path. The progression
  // suite separately exercises each of the actual arrival triggers.
  const scenes=await page.evaluate(async ids=>{
    Cinematics.closeLibrary(false);Game.options.cinematics=false;
    for(const id of ids.slice(1))await Cinematics.request(id);
    Game.options.cinematics=true;Cinematics.openLibrary();
    return CinematicScenes.all.map(({id,title,duration,transcript})=>({id,title,duration,transcript}));
  },ids);
  equal(scenes.map(d=>d.id),ids);
  equal(await page.locator('.cine-library [data-scene]').evaluateAll(rows=>rows.map(r=>r.dataset.scene)),ids);
  const campaign=()=>page.evaluate(()=>{
    const s=Game.state,p=s.player;
    return JSON.stringify({saves:{...localStorage},flags:s.flags,characters:s.characterFlags,quests:s.quests,
      time:s.time,map:s.map.id,inventory:p.inv,equip:p.equip,gold:p.gold,xp:p.xp,hp:p.hp,mana:p.mana,x:p.x,y:p.y});
  });
  const before=await campaign();
  equal(httpErrors,[],'all game requests succeeded before simulating a missing image');

  // A real failed image decode must present the full transcript, release
  // playback and allow an immediate retry once the painting becomes available.
  const missing='**/assets/cinematics/introductions/act2_2.webp*';
  await page.route(missing,route=>route.fulfill({status:404,body:''}));
  const failed=scenes.find(d=>d.id==='act2');
  await button('Replay '+failed.title).click();
  await page.waitForFunction(()=>Cinematics.state?.fallback);
  const fallback=await page.locator('.cine-caption').innerText();
  check(failed.transcript.every(c=>fallback.includes(c.text)),'fallback includes all four paintings and lines');
  await button('Continue').click();
  equal(await campaign(),before,'failed replay releases the campaign cleanly');
  await page.unroute(missing);
  equal(httpErrors.length,1,'the simulated missing image produced a single failed request');
  httpErrors.length=0;
  for(const d of scenes){
    const row=page.locator('.cine-library-row').filter({has:button('Replay '+d.title)});
    await row.locator('summary').click();
    const transcript=await row.locator('details').innerText();
    check(d.transcript.every(c=>transcript.includes(c.text)),d.id+' includes the descriptive transcript');
    await button('Replay '+d.title).click();
    const state=await ready(page,d.id);
    check(state.replay&&state.presentation==='illustrated',d.id+' in-game replay');
    await page.evaluate(()=>{Cinematics.setPaused(true);Cinematics.seek(2);});
    await page.screenshot({path:out+'/'+d.id+'.png'});
    equal(await campaign(),before,d.id+' freezes campaign time and state');
    await button('Skip scene').click();
    await page.locator('.cine-library').waitFor();
    check(await page.evaluate(()=>!Cinematics.playing&&!document.body.classList.contains('cine-playing')),
      d.id+' returns to replay list');
    equal(await campaign(),before,d.id+' leaves saves untouched');
  }
  await page.evaluate(()=>{window.finished=[];Cinematics.request('act1',{replay:true}).then(r=>finished.push(r));});
  await ready(page,'act1');
  equal(await page.evaluate(()=>Cinematics.request('act2',{replay:true})),'cancelled');
  await page.evaluate(()=>{Cinematics.tick(100);Cinematics.tick(100);});
  equal(await page.evaluate(()=>finished),['completed'],'one completion even if another request races it');
  equal(await campaign(),before,'natural replay does not save');
  equal(httpErrors,[],'all other game and painting requests succeeded');
  await button('Back').click();
  check(await page.evaluate(()=>!Cinematics.active),'exits the replay library cleanly');
  return ids;
}).catch(e=>{console.error(e);process.exitCode=1;});
