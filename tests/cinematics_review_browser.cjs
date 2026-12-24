/* The isolated player uses the real renderer and voices with no saved hero. */
const {run,base,out,ids}=require('./cinematics_harness.cjs');
run('review',async({create,check,equal})=>{
  const page=await create(),button=name=>page.getByRole('button',{name,exact:true});
  const review=base+'/tests/cinematics_review.html';
  const waitFor=id=>page.waitForFunction(id=>typeof scene!=='undefined'&&scene.id===id&&pictures?.size===scene.shots.length,id);
  const scrub=async t=>{
    await page.locator('#timeline').evaluate((range,t)=>{
      range.value=t;range.dispatchEvent(new Event('input',{bubbles:true}));
    },t);
  };
  const selected=()=>page.locator('#list [aria-current=true]').getAttribute('data-scene');
  const frame=()=>page.locator('#art').evaluate(canvas=>{
    const cv=document.createElement('canvas');cv.width=80;cv.height=45;
    cv.getContext('2d').drawImage(canvas,0,0,80,45);return cv.toDataURL();
  });
  await page.goto(review+'?scene=act3');
  await waitFor('act3');
  equal(await selected(),'act3','direct links select the requested introduction');
  equal(await page.locator('#list button').evaluateAll(buttons=>buttons.map(b=>b.dataset.scene)),ids,'seven scenes in order');
  check(await page.evaluate(()=>!playing&&!Sfx.speaking&&!Sfx.ctx),'no audio or autoplay before user interaction');
  await page.screenshot({path:out+'/review-controls.png'});
  await button('Previous introduction').click();await waitFor('act2');
  check(page.url().endsWith('scene=act2'),'selection updates the link');
  await button('Next introduction').click();await waitFor('act3');
  await button('Play').click();
  await page.waitForFunction(()=>playing&&position>.5);
  await button('Pause').click();
  const stopped=await page.evaluate(()=>position);
  await page.waitForTimeout(120);equal(await page.evaluate(()=>position),stopped,'pause stops the clock');
  await page.getByLabel('Reduced motion').check();
  await scrub(1);const a=await frame();
  await scrub(4);equal(await frame(),a,'reduced motion holds the camera');
  await scrub(6);check(await frame()!==a,'next shot appears in reduced motion');
  await button('Captions').click();check(await page.locator('#caption').isHidden(),'captions can be hidden');
  await button('Captions').click();check(await page.locator('#caption').isVisible(),'captions return during a cue');
  await button('Mute').click();equal(await page.evaluate(()=>Sfx.vol.master),0);
  await button('Unmute').click();check(await page.evaluate(()=>Sfx.vol.master>0),'audio restored');
  await page.locator('summary').click();
  await page.locator('#lines button').last().click();
  check(await page.evaluate(()=>position===scene.captions.at(-1).at&&
    scene.transcript.every(line=>document.getElementById('lines').textContent.includes(line.text))),
    'descriptive transcript doubles as shot navigation');
  await page.locator('summary').click();
  await page.getByLabel('Reduced motion').uncheck();
  for(const id of ids){
    await page.locator('#list [data-scene="'+id+'"]').click();
    await waitFor(id);
    await page.waitForFunction(()=>playing&&Sfx.speaking?.playing&&Sfx.speaking.scope==='cinema',null,{timeout:10000});
    check(await page.evaluate(()=>{
      const first=scene.captions[0],voice=Sfx.speaking;
      return voice.speaker===first.speaker&&voice.text===first.text&&document.getElementById('caption').textContent.includes(first.text);
    }),id+' opens on its recorded narrator and matching captions');
    await button('Pause').click();
    equal(await page.evaluate(()=>Sfx.speaking),null,id+' stops voice on pause');
  }
  await button('Play all').click();await waitFor('game_intro');
  await page.waitForFunction(()=>playing);
  await scrub(29.92);await button('Play').click();
  await waitFor('act1');
  check(await page.evaluate(()=>continuous),'playlist continues automatically to Act I');
  await page.locator('#list [data-scene=act5]').click();await waitFor('act5');
  await page.waitForFunction(()=>playing);await scrub(19.9);await button('Play').click();
  await button('Replay').waitFor();
  check(await page.evaluate(()=>!playing&&!Sfx.speaking&&!continuous&&position===scene.duration),'the last painting holds after playback');
  for(const [width,height] of [[390,844],[844,390],[320,568]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>window.scrollTo(0,0));
    check(await page.evaluate(()=>{
      const screen=document.getElementById('player').getBoundingClientRect();
      return document.documentElement.scrollWidth<=innerWidth&&screen.x>=0&&screen.right<=innerWidth&&screen.bottom<=innerHeight&&
        [...document.querySelectorAll('.bar button')].filter(b=>b.offsetWidth).every(b=>b.offsetWidth>=44&&b.offsetHeight>=44);
    }),'player and controls fit '+width+' × '+height);
    await page.screenshot({path:out+'/review-'+width+'.png'});
  }
  equal(await page.evaluate(()=>localStorage.length),0,'review has no writes to saved characters or options');

  // Missing art keeps its written equivalent and can be retried after recovery.
  const path='**/assets/cinematics/introductions/act1_2.webp*';
  await page.route(path,route=>route.fulfill({status:404,body:''}));
  await page.goto(review+'?scene=act1');
  await page.waitForFunction(()=>document.querySelector('details').open);
  check((await page.locator('#notice').innerText()).includes('unavailable'),'failed decode shows an actionable error and transcript');
  await page.unroute(path);await button('Play').click();await waitFor('act1');
  await page.waitForFunction(()=>playing);await button('Pause').click();
  equal(await page.locator('#notice').innerText(),'','retry after restoration succeeds');

  await page.goto(base+'/tests/story_campaign.html');
  await page.waitForFunction(()=>document.body.dataset.testStatus,null,{timeout:120000});
  const story=await page.locator('#result').innerText();
  equal(await page.evaluate(()=>document.body.dataset.testStatus),'passed',story);
  return {story};
}).catch(e=>{console.error(e);process.exitCode=1;});
