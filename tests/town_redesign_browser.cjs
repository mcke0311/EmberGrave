'use strict';
// Run the same settlement walk-through that is available from the README.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    page.on('pageerror',e=>errors.push(e.stack));
    await page.goto(base+'/tests/town_redesign.html');
    await page.waitForFunction(()=>/^(PASS|FAIL)/.test(document.querySelector('#result').textContent),null,{timeout:120000});
    const result=await page.locator('#result').textContent();
    assert.match(result,/^PASS/,result);
    for(const [id,count] of [['marshcamp',13],['khalcamp',8]]){
      await page.selectOption('#town',id);
      await page.waitForFunction(()=>!document.querySelector('#town').disabled);
      if(process.env.SAGA_SHOTS){
        const image=await page.locator('#overview').evaluate(c=>c.toDataURL('image/jpeg',.94).split(',')[1]);
        fs.mkdirSync('tmp',{recursive:true});
        fs.writeFileSync('tmp/town-'+id+'.jpg',Buffer.from(image,'base64'));
      }
      // A route can be walkable yet visually cover the hero. Compare the
      // same frame with and without the actor, with no simulation ticks
      // between the two draws. Use the clear arrival court as a control.
      const frame=page.frames().find(f=>f.parentFrame()===page.mainFrame());
      const visibility=await frame.evaluate(capture=>{
        const s=Game.state,p=s.player,ex=s.map.exits[0],view=document.querySelector('#view');
        const start={x:p.x,y:p.y},old=p.cinematicAlpha;
        let photo;
        function measure(point,record=false){
          Game.relocate(point);
          const image=alpha=>{
            p.cinematicAlpha=alpha;
            const c=Game.cinematicSnapshot(s,{...point,lift:20,height:view.height,surfaceId:0});
            if(alpha&&record&&capture)photo=c.toDataURL('image/jpeg',.94).split(',')[1];
            const data=c.getContext('2d').getImageData(c.width/2-15,c.height/2-38,30,50).data;
            c.width=c.height=0;return data;
          };
          const off=image(0),on=image(1);let pixels=0;
          for(let i=0;i<on.length;i+=4)
            if(Math.abs(on[i]-off[i])+Math.abs(on[i+1]-off[i+1])+Math.abs(on[i+2]-off[i+2])>32)pixels++;
          return pixels;
        }
        try{
          const control=measure(start);
          const path=[5,3.4,2,1,.35].map(d=>measure({x:ex.x0-d,y:(ex.y0+ex.y1)/2},d===3.4));
          return {control,path,photo};
        }finally{p.cinematicAlpha=old;Game.relocate(start);}
      },!!process.env.SAGA_SHOTS);
      if(visibility.photo)fs.writeFileSync('tmp/gate-'+id+'.jpg',Buffer.from(visibility.photo,'base64'));
      console.log(id,'hero pixels',visibility.control,visibility.path);
      assert.ok(visibility.control>150&&visibility.path.every(x=>x>visibility.control*.4),id+' obscured the hero at an exit');
      await page.getByRole('button',{name:'Meet residents'}).click();
      const roster=page.locator('.resident');
      assert.equal(await roster.count(),count);
      if(id==='marshcamp'){
        const names=(await roster.allTextContents()).join(' ');
        for(const name of ['Olli','Sella','Ysra','Nell','Dain','Ada','Pell','Rue'])assert.ok(names.includes(name),name);
      }
      await page.locator('#view').click();
      await page.frameLocator('iframe').locator('#view').waitFor({state:'visible'});
      await page.locator('#view').click();
      assert.ok(await page.locator('#overview').isVisible());
    }
    assert.deepEqual(errors,[]);
    console.log(result);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
