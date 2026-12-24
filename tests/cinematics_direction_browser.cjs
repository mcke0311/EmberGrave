/* Check the actual game canvas, including the first frame after a backwards seek. */
const {run,boot,ready,ids,out}=require('./cinematics_harness.cjs');
run('direction',async({create,check,equal})=>{
  const page=await create(),shots=[];
  await boot(page);
  await page.evaluate(()=>{
    const render=CinematicIllustrations.draw;
    // Capture exactly what the renderer received, without changing its clock.
    CinematicIllustrations.draw=(ctx,d,images,time,w,h,reduced)=>{
      const shot=render(ctx,d,images,time,w,h,reduced);
      window.paint={d,images,time,w,h,reduced,shot};return shot;
    };
    window.sample=()=>{
      const {d,images,time,w,h,reduced,shot}=paint,source=document.getElementById('view');
      const next=d.shots.find(q=>q.at>time)?.at??d.duration,img=images.get(shot.art);
      const box=CinematicIllustrations.framing(shot,img,(time-shot.at)/(next-shot.at),w,h,reduced);
      // A thumbnail readback avoids changing the game's GPU acceleration.
      const cv=document.createElement('canvas');cv.width=80;cv.height=45;
      const ctx=cv.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(source,0,0,cv.width,cv.height);
      const px=Array.from(ctx.getImageData(0,0,cv.width,cv.height).data);
      return {box,px,reduced,art:shot.art,shot:Cinematics.state.shot,count:images.size,
        visible:!document.querySelector('.cine-loading,.cine-fallback')&&img.complete&&img.naturalWidth>=1200,
        full:box.x<=0&&box.y<=0&&box.x+box.w>=w-.01&&box.y+box.h>=h-.01&&px.every((n,i)=>i%4!==3||n===255)};
    };
  });
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  async function start(id){
    await page.evaluate(id=>{Cinematics.cancel();Cinematics.request(id,{replay:true});},id);
    const state=await ready(page,id);
    check(state.presentation==='illustrated',id+' uses the illustration renderer');
    await page.evaluate(()=>Cinematics.setPaused(true));
  }
  async function seek(t){
    await page.evaluate(t=>{if(!Cinematics.seek(t))throw Error('Seek failed at '+t);},t);
    await settle();
    return page.evaluate(()=>sample());
  }
  const delta=(a,b)=>a.reduce((n,v,i)=>n+Math.abs(v-b[i]),0)/a.length;
  const scenes=await page.evaluate(()=>CinematicScenes.all);
  equal(scenes.map(d=>d.id),ids);
  for(const d of scenes){
    await start(d.id);
    for(const [i,q] of d.shots.entries()){
      const before=await seek(q.at+1.1),label=d.id+' / '+q.id;
      check(before.full&&before.visible&&before.count===d.shots.length&&before.art===q.art&&before.shot===q.id,label+' fills the frame');
      if(q.location)equal(await page.locator('#cineTitle').textContent(),q.location,label+' names the landmark');
      const moving=await seek((d.shots[i+1]?.at??d.duration)-.25);
      check(delta(before.px,moving.px)>.2,label+' has visible motion');
      await seek(i===d.shots.length-1?0:d.duration-.1);
      const after=await seek(q.at+1.1),error=delta(before.px,after.px);
      equal(after.box,before.box,label+' repeatable crop');
      check(error<=.1,label+' repeatable picture after a seek ('+error+')');
      const file=d.id+'-'+(i+1)+'.png';
      await page.screenshot({path:out+'/'+file});
      shots.push({id:d.id,shot:q.id,file,art:q.art,meanError:error});
      const calls=await page.evaluate(q=>{
        const {d,images}=paint,ctx=document.createElement('canvas').getContext('2d'),calls=[];
        const draw=ctx.drawImage.bind(ctx);
        ctx.drawImage=(image,...a)=>{calls.push({src:new URL(image.src).pathname,opacity:ctx.globalAlpha});draw(image,...a);};
        CinematicIllustrations.draw(ctx,d,images,q.at+.25,320,180,false);return calls;
      },q);
      const blend=q.transition==='dissolve';
      check(calls.length===(blend?2:1)&&calls[0].opacity===1&&calls.at(-1).src.endsWith('/'+q.art+'.webp')&&
        (!blend||calls[1].opacity>0&&calls[1].opacity<1&&calls[0].src.endsWith('/'+d.shots[i-1].art+'.webp')),
        label+' opaque '+q.transition);
    }
    for(const [width,height] of [[844,390],[568,320]]){
      await page.setViewportSize({width,height});await settle();
      const issues=await page.evaluate(()=>{
        const {d,images}=paint,issues=[],cap=document.querySelector('.cine-caption');
        const skip=document.querySelector('.cine-skip').getBoundingClientRect();
        if(skip.height<44||skip.width<44||skip.x<0||skip.y<0||skip.right>innerWidth||skip.bottom>innerHeight)issues.push('skip');
        for(const c of d.captions){
          Cinematics.seek((c.at+c.to)/2);const r=cap.getBoundingClientRect();
          if(!cap.textContent.includes(c.text)||!cap.textContent.includes(c.speaker)||r.left<0||r.right>innerWidth||
            r.bottom>innerHeight||r.top<innerHeight*.6||!r.width||cap.scrollWidth>cap.clientWidth+1)issues.push(c.text);
        }
        for(const q of d.shots)for(const u of [0,1]){
          const {x,y,w,h}=CinematicIllustrations.framing(q,images.get(q.art),u,innerWidth,innerHeight,false);
          if(x>0||y>0||x+w<innerWidth-.01||y+h<innerHeight-.01)issues.push(q.id+' uncovered edge');
          const fx=(x+q.frame[0]*w)/innerWidth,fy=(y+q.frame[1]*h)/innerHeight;
          if(fx<.1||fx>.9||fy<.16||fy>.76)issues.push(q.id+' focal point');
        }
        return issues;
      });
      equal(issues,[],d.id+' on a '+width+'px phone');
    }
    await page.setViewportSize({width:1280,height:720});
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const d of scenes){
    await start(d.id);
    let last;
    for(const [i,q] of d.shots.entries()){
      const a=await seek(q.at+.05),b=await seek((d.shots[i+1]?.at??d.duration)-.1);
      check(a.reduced&&a.art===q.art&&b.art===a.art&&delta(a.px,b.px)===0,d.id+' static hold '+q.id);
      if(last)check(delta(a.px,last.px)>1,d.id+' still advances to '+q.id);
      last=b;
    }
  }
  await page.keyboard.press('Escape');
  check(!await page.locator('#appFatal').count(),'no fatal render errors');
  equal(new Set(shots.map(s=>s.art)).size,31);
  return shots;
}).catch(e=>{console.error(e);process.exitCode=1;});
