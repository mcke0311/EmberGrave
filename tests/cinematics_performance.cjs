/* Report measured CPU submission cost, excluding asset preparation and
   GPU completion. These samples are not device FPS estimates. */
const {run,boot,ids}=require('./cinematics_harness.cjs');
run('performance',async({create,check})=>{
  const page=await create(),samples=[];
  // Drive the production tick and canvas manually, paced by the display.
  await page.addInitScript(()=>{
    window.profileRAF=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=()=>0;
  });
  await boot(page);
  for(const [width,height] of [[844,390],[1920,1080],[3840,2160]]){
    await page.setViewportSize({width,height});
    for(const id of ids){
      await page.evaluate(id=>{Cinematics.request(id,{replay:true});},id);
      await page.waitForFunction(()=>Cinematics.state?.ready,null,{polling:50,timeout:60000});
      const result=await page.evaluate(async()=>{
        const s=Cinematics.state,d=CinematicScenes.get(s.id);
        if(s.fallback||s.presentation!=='illustrated')throw Error('Missing illustrated presentation');
        const canvas=document.getElementById('view'),ctx=canvas.getContext('2d');
        const draw=()=>Cinematics.drawIllustration(ctx,canvas.width,canvas.height);
        // The theft uses hard cuts to stay in time with the fight.
        const change=d.shots.find(shot=>shot.transition==='dissolve')||d.shots[1];
        const at=change.at-1;
        const step=3/89,ms=[];
        for(let i=0;i<30;i++){Cinematics.seek(at+i*3*step);draw();await new Promise(profileRAF);}
        Cinematics.seek(at);
        for(let i=0;i<90;i++){
          const start=performance.now();if(i)Cinematics.tick(step);
          if(!draw())throw Error('Illustration not drawn');
          ms.push(performance.now()-start);await new Promise(profileRAF);
        }
        const end=Cinematics.state.time;
        Cinematics.cancel('profile complete');
        const sorted=[...ms].sort((a,b)=>a-b);
        return {at,end,transition:change.transition,canvas:[canvas.width,canvas.height],median:sorted[44],p95:sorted[84],max:sorted[89],ms};
      });
      check(Math.abs(result.end-result.at-3)<.001&&result.max>0,id+' advanced through a '+result.transition);
      samples.push({width,height,id,...result});
      console.log(width+'px',id,'median',result.median.toFixed(2),'p95',result.p95.toFixed(2),'ms');
    }
  }
  return {method:'30 warm and 90 measured RAF-paced frames from one second before a dissolve or cut to two seconds after. Milliseconds include production timeline and draw submission only.',samples};
}).catch(e=>{console.error(e);process.exitCode=1;});
