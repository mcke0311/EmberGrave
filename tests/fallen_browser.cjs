const {chromium}=require('playwright'), fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true}),errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1440,height:950}});
  page.on('pageerror',e=>errors.push(e.message));
  const root=process.cwd(),path=require('node:path');
  await page.route('http://127.0.0.1:8744/**',route=>{
    const file=path.resolve(root,'.'+decodeURIComponent(new URL(route.request().url()).pathname));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:''});
    return route.fulfill({path:file});
  });
  await page.goto('http://127.0.0.1:8744/tests/cathedral_review.html');
  await page.waitForFunction(()=>['passed','failed'].includes(document.body.dataset.testStatus),null,{timeout:120000});
  assert.equal(await page.locator('#error').innerText(),'');
  for(const [zone,view,width] of [['cathedral1','nave',1920],['cathedral2','ritual_0',3840],['cathedral_cinderwatch','landmark:memory',896],['cathedral_bastion','sanctuary',1920]]){
    const stats=await page.evaluate(async ([zone,view,width])=>{
      document.getElementById('width').value=width;
      const r=cathedralReview;await r.load('after',zone);r.showView(view);
      const c=r.win.document.getElementById('view');
      const thumb=document.createElement('canvas');thumb.width=1024;thumb.height=576;
      thumb.getContext('2d').drawImage(c,0,0,1024,576);
      return {width:c.width,height:c.height,scene:c.toDataURL('image/webp',.93),thumb:thumb.toDataURL('image/jpeg',.92),poses:r.game.state.monsters.map(m=>m.pose().ex.act4Animation?.asset)};
    },[zone,view,width]);
    console.log(zone,stats.width,stats.height,[...new Set(stats.poses)]);
    assert(stats.poses.length>0&&stats.poses.every(Boolean));
    for(const [key,ext]of [['thumb','jpg'],['scene','webp']])fs.writeFileSync('tmp/fallen-'+zone+'.'+ext,Buffer.from(stats[key].split(',')[1],'base64'));
  }
  for(const [id,attack,phase] of [['empty_archangel','fracture',1],['malthoron','last_watch',2]]){
    const result=await page.evaluate(async ([id,attack,phase])=>{
      const r=cathedralReview;
      document.getElementById('width').value=1920;
      await r.load('after','arena_'+id);
      const {game:g}=r,s=g.state,p=s.player,a=s.map.bossArena;
      const m=s.monsters.find(m=>m.defId===id),e=m.encounter;
      s.characterFlags['sawCine_'+id]=true;
      g.__cathedral.place(a.cx+2,a.cy);m.aggro=true;e.update(.01,p,s.map);
      e.phaseChange(phase);e.start(attack,p);
      g.__cathedral.render();
      for(let i=0;i<90;i++){s.time+=.025;e.update(.025,p,s.map);}
      g.__cathedral.render();
      const c=r.win.document.getElementById('view');
      return {stage:e.stage,scene:c.toDataURL('image/webp',.93),errors:r.win.__errors};
    },[id,attack,phase]);
    assert.equal(result.stage,'execute');assert.deepEqual(result.errors,[]);
    fs.writeFileSync('tmp/fallen-'+id+'.webp',Buffer.from(result.scene.split(',')[1],'base64'));
    console.log('PASS',id,attack);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
