// Serve the repository on localhost:8741, then run node tests/passage_travel_browser.cjs.
// The review iframe keeps saves in memory. Use real mouse/touch events and
// drive the game clock only until each transition commits.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const arg=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1];
const widths=arg('width')?[+arg('width')]:[1920,844];
const selected=arg('zones')?.split(','),seed=+(arg('seed')||12345);

async function exercise(browser,width){
  const phone=width<=844,height=phone?Math.max(320,Math.round(width*390/844)):1080,errors=[];
  const reducedMotion=process.argv.includes('--reduced-motion')?'reduce':'no-preference';
  const page=await browser.newPage({viewport:{width,height},hasTouch:phone,isMobile:phone,reducedMotion});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
  try{
    await page.goto('http://localhost:8741/tests/random_maps_review.html',{timeout:120000});
    await page.waitForFunction(()=>window.__reviewReady||window.__reviewError,null,{timeout:120000});
    const zones=await page.evaluate(()=>{
      if(window.__reviewError)throw Error(window.__reviewError);
      document.querySelector('header').style.display='none';
      return Object.keys(randomMapsQA.api.DATA.ZONES);
    });
    let count=0,locks=0;
    for(const zone of selected||zones){
      const targets=await page.evaluate(async({zone,width,seed})=>{
        const q=randomMapsQA;
        q.state.flags.opening.stage=zone==='frosthaven_approach'?'gate':'done';
        await q.load(zone,seed,width);
        return q.state.map.exits.map(e=>e.target);
      },{zone,width,seed});
      for(const [i,target] of targets.entries()){
        const id=width+' '+zone+' -> '+target;
        const gated=({north_wild:'shattered_temple',weeping_marsh:'drowned_crypt',desert_wastes:'underground_market',cathedral1:'cathedral2'})[zone]===target;
        for(const locked of gated?[true,false]:[false])try{
          const pt=await page.evaluate(async({zone,target,reload,seed,width,phone,locked})=>{
            const q=randomMapsQA,{Game,UI,TerrainNavigation:N}=q.api,s=q.state,r=Game.__mapQA;
            if(reload)await q.load(zone,seed,width);
            const m=s.map,ex=m.exits.find(e=>e.target===target);
            const th=m.thresholds?.find(t=>t.id===ex.thresholdId);
            const a=locked?th.approach:th?.arrival||m.arenaEntrance?.arrival||m.spawns.default;
            if(locked){
              s.quests={q1:{state:'active'}};s.flags.fn_temple_open=false;s.flags.pinnedQuest='q1';
              if(!r.passageLock(ex))throw Error('Missing lock hint');
              if(target==='shattered_temple'){
                for(const [quest,expected] of [
                  [{},/Abandoned Mines/],[{q8:{state:'offered',rescued:['a','b','c']}},/Bryn/],
                  [{q8:{state:'reward'}},/Bryn/],[{q8:{state:'done'}},/Halvar/],
                  [{q8b:{state:'active',beacons:2}},/beacons.*2\/3/],
                  [{q8b:{state:'active',trioSpawned:true,trioKilled:['barb_axe']}},/Oathsworn.*1\/3/]
                ]){
                  Object.assign(s.quests,quest);
                  if(!expected.test(r.passageLock(ex)))throw Error('Incorrect temple objective '+r.passageLock(ex));
                }
              }
            }
            // Test interaction independently of enemies wandering into the
            // scene. Static arrival clearance is checked on the live map.
            if(!N.clear(m,a.x,a.y,.36))throw Error('Blocked landing');
            s.monsters=[];s.player.action=null;UI.closeAll();r.place(a.x,a.y);
            UI.refreshHUD();r.updateCamera(5);r.render();
            const cam=r.camera(),g=r.passageGeometry(ex,cam);
            if(!g)throw Error('No painted entrance');
            const plate=r.plates.find(p=>p.ex===ex);
            if(!plate)throw Error('No destination label');
            const {x,y,w,h}=plate;
            const frame=document.querySelector('iframe'),doc=frame.contentDocument;
            const cv=doc.getElementById('view'),rect=cv.getBoundingClientRect(),outer=frame.getBoundingClientRect();
            if(x<0||y<0||(x+w)*cam.zoom>cv.width||(y+h)*cam.zoom>cv.height)throw Error('Label clipped');
            // The zone name ignores pointer events but remains visible for a
            // few seconds on arrival. A successful tap alone misses this.
            const name=doc.getElementById('zonelabel').getBoundingClientRect();
            if(phone&&name.width&&name.height&&rect.left+x*cam.zoom<name.right&&rect.left+(x+w)*cam.zoom>name.left&&
              rect.top+y*cam.zoom<name.bottom&&rect.top+(y+h)*cam.zoom>name.top)throw Error('Area name covers label');
            for(const px of [x+8/cam.zoom,x+w/2,x+w-8/cam.zoom]){
              if(r.hitExit(px,y+h/2)!==ex)throw Error('Label edge missed');
              for(const py of [y+6/cam.zoom,y+h/2,y+h-6/cam.zoom]){
                const el=doc.elementFromPoint(rect.left+px*cam.zoom*rect.width/cv.width,rect.top+py*cam.zoom*rect.height/cv.height);
                if(el!==cv)throw Error('Label covered by '+el?.outerHTML.slice(0,100));
              }
            }
            const arch={x:g.x,y:g.y-Math.min(45,g.height*.55)};
            if(arch.x<0||arch.x*cam.zoom>cv.width||arch.y<0||g.y*cam.zoom>cv.height)throw Error('Opening outside the view');
            if(arch.x>x&&arch.x<x+w&&arch.y>y&&arch.y<y+h)throw Error('Nameplate covers opening');
            if(r.hitExit(arch.x,arch.y)!==ex)throw Error('Aperture missed');
            const boat=g.boatScale&&{x:g.labelX,y:g.boatY-50};
            if(boat&&r.hitExit(boat.x,boat.y)!==ex)throw Error('Hull missed');
            if(m.bossArena?.dedicated){
              m.bossArena.sealed=true;r.render();
              if(r.plates.some(p=>p.ex===ex)||r.hitExit(arch.x,arch.y))throw Error('Sealed arena exit active');
              m.bossArena.sealed=false;r.render();
            }
            const p=phone||locked?{x:x+w/2,y:y+h/2}:boat||arch;
            const clientX=rect.left+p.x*cam.zoom*rect.width/cv.width;
            const clientY=rect.top+p.y*cam.zoom*rect.height/cv.height;
            const over=doc.elementFromPoint(clientX,clientY);
            if(over!==cv)throw Error('HUD covers '+[clientX,clientY]+': '+over?.outerHTML.slice(0,110));
            if(!Game.touchReady())throw Error('Input not ready');
            const approach=th?.approach||m.arenaEntrance?.approach;
            const walk=approach&&Math.hypot(a.x-approach.x,a.y-approach.y)>.9;
            return {x:outer.left+clientX,y:outer.top+clientY,key:ex.spawnKey,hint:locked&&r.passageLock(ex),walk:walk&&approach};
          },{zone,target,reload:i>0||gated&&!locked,seed,width,phone,locked});
          if(phone)await page.touchscreen.tap(pt.x,pt.y);else await page.mouse.click(pt.x,pt.y);
          if(locked){
            await page.waitForFunction(hint=>{
              const text=document.querySelector('iframe').contentDocument.querySelector('#msglog').textContent;
              return text.includes(hint);
            },pt.hint,{timeout:4000});
            assert.equal(await page.evaluate(()=>randomMapsQA.state.map.id),zone);
            locks++;continue;
          }
          await page.evaluate(async({target,key,walk})=>{
            const q=randomMapsQA,{Game,U,TerrainNavigation:N}=q.api,s=q.state,r=Game.__mapQA,p=s.player;
            const start=performance.now();
            let distance=Infinity;
            while(s.map.id!==target){
              if(performance.now()-start>30000)throw Error('Travel timed out at '+[s.map.id,p.x,p.y,p.command?.type]);
              if(Game.touchReady()){
                if(p.command?.type!=='interact')throw Error('Travel not queued: '+p.command?.type);
                if(walk)distance=Math.hypot(p.x-walk.x,p.y-walk.y);
                r.update(.04);
              }
              await new Promise(resolve=>setTimeout(resolve,5));
            }
            if(walk&&distance>.9)throw Error('Left before reaching the approach '+distance);
            const a=s.map.spawns[key];
            if(!a||Math.hypot(p.x-a.x,p.y-a.y)>.01||!N.clear(s.map,p.x,p.y,.36))throw Error('Wrong or unsafe arrival '+JSON.stringify({key,a,player:[p.x,p.y]}));
            const arena=s.map.bossArena,door=key==='from_arena'?s.map.arenaEntrance:
              s.map.thresholds?.find(t=>t.arrival.x===a.x&&t.arrival.y===a.y)?.opening;
            if(arena?.dedicated||key.startsWith('from_')){
              if(!arena?.dedicated&&!door)throw Error('No return door for '+key);
              const dx=arena?.dedicated?arena.cx-a.x:a.x-door.x,dy=arena?.dedicated?arena.cy-a.y:a.y-door.y;
              if(Math.cos(p.visAng-Math.atan2(U.isoY(dx,dy),U.isoX(dx,dy)))<.99)throw Error('Facing the wrong way');
            }
          },{target,key:pt.key,walk:pt.walk});
          count++;
        }catch(e){throw Error(id+(locked?' locked ':' ')+e.message);}
      }
      if(targets.length)console.log('PASS',width,zone,targets.length);
    }
    if(!selected){assert.equal(count,76);assert.ok(locks>=4);}
    assert.deepEqual(errors,[]);
    return count;
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    for(const w of widths)console.log('PASS',w,await exercise(browser,w),'transitions');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
