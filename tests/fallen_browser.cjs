const {chromium}=require('playwright'), fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 fs.mkdirSync('tmp',{recursive:true});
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
  console.log('PASS',await page.evaluate(require('./act4_frames.cjs')));
  // Review the shipped cutouts at a common zoom using the production renderer.
  const roster=await page.evaluate(()=>{
    const r=cathedralReview,S=r.win.eval('SpriteAssets'),A=r.win.eval('Act4EnemyAnimation');
    const art=document.createElement('canvas');art.width=1232;art.height=644;
    const ctx=art.getContext('2d'),poses=[
      ['hollow_knight','idle',3],['phantom_lancer','walk',1],['fallen_standard','rally',3],['choir_priest','heal',4],
      ['soul_eater','basic',2],['memory_wraith','strike',2],['bell_colossus','slam',2],['glass_widow','prism',3]
    ];
    ctx.fillStyle='#101015';ctx.fillRect(0,0,art.width,art.height);
    const names=[];
    for(const [i,[id,action,frame]] of poses.entries()){
      const mon=new r.api.Monster(id,10,10),asset='actor.act4.'+id;
      const row=A.sequences[id].indexOf(action),index=6*row+frame;
      const pose={state:'idle',ang:0,ex:{act4Animation:{asset,index,alpha:1}}};
      const x=160+i%4*304,y=268+Math.floor(i/4)*314;
      const g=S.actorGeometry(mon.spriteOpts,pose,x,y,1.70);
      if(row<0||g.frame.id!==asset||g.frame.index!==index||g.top<y-257||g.left<x-149||g.right>x+149)throw Error('Missing or clipped '+id);
      ctx.save();ctx.translate(x,y);
      const bg=ctx.createRadialGradient(0,-110,10,0,-110,210);
      bg.addColorStop(0,'#383744');bg.addColorStop(1,'#18181f');
      ctx.fillStyle=bg;ctx.fillRect(-150,-256,300,310);
      ctx.fillStyle='#121217';ctx.beginPath();ctx.ellipse(0,-3,65*mon.scale,9*mon.scale,0,0,2*Math.PI);ctx.fill();
      ctx.save();ctx.scale(1.70,1.70);S.drawActor(ctx,mon.spriteOpts,pose);ctx.restore();
      ctx.font='21px Georgia';ctx.textAlign='center';ctx.fillStyle='#e3cda7';ctx.fillText(mon.name,0,33);
      ctx.restore();names.push(mon.name);
    }
    return {image:art.toDataURL('image/png'),names};
  });
  assert.equal(new Set(roster.names).size,8);
  fs.writeFileSync('tmp/act4-roster.png',Buffer.from(roster.image.split(',')[1],'base64'));
  for(const [id,skill,elapsed,shape] of [['bell_colossus','slam',1,'circle'],['bell_colossus','slam',2.1,'ring'],['glass_widow','prism',1.3,'cross']]){
    const image=await page.evaluate(([id,skill,elapsed,shape])=>{
      const r=cathedralReview;r.demonstrate(id,skill);r.step(elapsed);
      const m=r.game.state.monsters[0],pose=m.pose().ex.act4Animation;
      if(m.enemySkills.warning()?.kind!==shape||pose?.id!==skill||pose.frame!==2)throw Error(id+' warning or pose out of sync');
      return r.win.document.getElementById('view').toDataURL('image/webp',.96);
    },[id,skill,elapsed,shape]);
    fs.writeFileSync('tmp/fallen-'+shape+'.webp',Buffer.from(image.split(',')[1],'base64'));
  }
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
