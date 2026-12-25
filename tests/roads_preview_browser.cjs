'use strict';
// The preview also works when opened directly from the workspace.
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
const capture=!!process.env.SAGA_SHOTS;
if(capture)require('node:fs').mkdirSync('tmp',{recursive:true});
const path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const [width,height] of [[1366,768],[375,812],[844,390],[320,640]]){
  const p=await b.newPage({viewport:{width,height}});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  p.setDefaultTimeout(15000);
  await p.goto(width===844?base+'/docs/roads/':pathToFileURL(path.resolve('docs/roads/index.html')).href);
  const pic=p.locator('#art'),nav=p.locator('nav button');
  assert.equal(await nav.count(),6);
  assert.equal(await p.locator('#game').isVisible(),width===844);
  await p.evaluate(()=>document.querySelector('audio').volume=.01);
  for(let i=0;i<6;i++){
    await nav.nth(i).click();
    const pics=Number((await p.locator('#count').textContent()).slice(-2));
    for(let j=0;j<pics;j++){
      await pic.evaluate(img=>img.decode());
      assert.ok(await pic.evaluate(img=>img.naturalWidth>=1200));
      if(capture&&!j&&(width===1366||i===1))
       await p.screenshot({path:'tmp/review-'+width+'-'+i+'.jpg',quality:90,fullPage:true});
      await p.locator('#next').click();
    }
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    for(let j=0;j<2;j++){
      await p.locator('#tracks button').nth(j).click();
      await p.waitForFunction(()=>{const a=document.querySelector('audio');return !a.paused&&a.currentTime>.05&&a.duration>.25;});
      await p.locator('#play').click();
      assert.ok(await p.locator('#audio').evaluate(a=>a.paused));
    }
  }
  await p.locator('#tracks button').first().click();
  await p.locator('#watch').click();
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v.currentTime>0&&Math.abs(v.duration-CinematicScenes.all.reduce((n,d)=>n+d.duration,0))<.05&&!v.paused;});
  assert.ok(await p.evaluate(()=>document.querySelector('audio').paused));
  await p.evaluate(()=>{document.querySelector('video').currentTime=151.7});
  await p.waitForFunction(()=>{const v=document.querySelector('video');return v.currentTime>151.8&&v.readyState>=2;});
  const box=await p.locator('dialog').boundingBox();
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
  if(capture&&width>1000)await p.screenshot({path:'tmp/review-video.jpg',quality:90});
  if(width<1000)await p.locator('#close').click();
  else await p.keyboard.press('Escape');
  await p.waitForFunction(()=>document.querySelector('video').paused&&!document.querySelector('dialog').open);
  assert.deepEqual(errors,[]);
  await p.close();console.log('PASS',width,'chapter pictures, voice switching, video playback, seek and close');
 }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
