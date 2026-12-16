'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {createRelay}=require('../server/relay.cjs');
const {installWorkerBridge,hostState}=require('./coop_browser_helpers.cjs');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
  const relay=createRelay({origins:[new URL(base).origin]});
  await new Promise(r=>relay.server.listen(0,'127.0.0.1',r));
  const url='ws://127.0.0.1:'+relay.server.address().port+'/ws';
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
  const errors=[],pages=[];
  try{
    for(const size of [{width:1366,height:768},{width:844,height:390}]){
      const context=await browser.newContext({viewport:size,isMobile:size.width<900,hasTouch:size.width<900});
      await installWorkerBridge(context);
      const page=await context.newPage();pages.push(page);page.setDefaultTimeout(15000);
      page.on('pageerror',e=>errors.push(e.stack));
      page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))errors.push(m.text());});
      await page.addInitScript(url=>{window.COOP_CONFIG={relayUrl:url};},url);
      await page.goto(base+'/index.html',{timeout:120000});await page.waitForSelector('#titleMenu button',{timeout:120000});
      await page.keyboard.press('Shift');
      await page.evaluate(()=>{Sfx.init();Sfx.setVol('master',.01);Game.options.cinematics=false;});
    }
    const [host,guest]=pages;
    const code=await host.evaluate(async()=>Coop.connect('host',(await Coop.newHero('Host','vanguard')).id,null,null,{name:'Region test',seed:123}));
    await host.waitForFunction(()=>Coop.workerHost&&Game.state?.players.length===1&&!Coop.loading,null,{timeout:90000});
    await guest.evaluate(async code=>Coop.connect('join',(await Coop.newHero('Guest','veilranger')).id,code),code);
    await guest.waitForFunction(()=>Game.state?.players.length===2&&!Coop.loading,null,{timeout:90000});
    await Promise.all(pages.map(page=>page.evaluate(()=>CoopUI.close())));
    await hostState(host,()=>{
      const w=Game.state;
      w.quests.q12={state:'done'};w.quests.q15={state:'done'};w.quests.q16={state:'done'};w.shrines.push('khalcamp','desert_wastes','cathedral_cinderwatch');
    });
    const both=async zone=>{
      await hostState(host,()=>{
        const w=Game.state,stone=w.map.props.find(o=>o.interact==='shrine');
        for(const p of w.players){Game.coop.resetActor(p,{x:stone.x,y:stone.y,surfaceId:0});p.invulnT=180;}
      });
      for(const page of pages){
        assert.ok(await page.evaluate(zone=>Coop.submit({type:'travel',via:'shrine',zone}),zone));
        await page.waitForFunction(zone=>Game.state.map.id===zone&&!Coop.loading&&(zone==='khalcamp'||!!Game.state.map.region?.posts[0]._coopId),zone,{timeout:90000});
      }
      console.log('Arrived in',zone);
    };
    const visit=async(page,index)=>{
      const id=await page.evaluate(()=>Game.state.player._coopId);
      const target=await hostState(host,({id,index})=>{
        const w=Game.state,o=w.map.region.posts[index],p=Coop.players.get(id);
        w.monsters=[];Game.coop.resetActor(p,{x:o.x,y:o.y,surfaceId:0});return o._coopId;
      },{id,index});
      await page.waitForFunction(id=>{
        const s=Game.state,o=s.map.region.posts.find(p=>p._coopId===id);
        return o&&s.map.props.includes(o)&&Math.hypot(s.player.x-o.x,s.player.y-o.y)<2;
      },target);
      assert.ok(await page.evaluate(targetId=>Coop.submit({type:'interact',targetId}),target));
      await page.locator('.road-panel').waitFor();
    };
    await Promise.all(pages.map(p=>p.evaluate(()=>{Game.options.cinematics=true;})));
    await both('khalcamp');
    await Promise.all(pages.map(async p=>{
      await p.waitForFunction(()=>Cinematics.state?.id==='act3'&&Cinematics.state.ready&&Sfx.speaking?.scope==='cinema'&&Sfx.speaking.playing,null,{timeout:40000});
      assert.ok(await p.evaluate(()=>{Cinematics.setPaused(true);return !Cinematics.state.fallback&&Cinematics.state.presentation==='illustrated'&&!Cinematics.presentationWorld;}));
    }));
    await guest.getByRole('button',{name:'Skip scene'}).tap();
    assert.ok(await guest.evaluate(()=>!Cinematics.playing&&CoopUI.waitingForFilm));
    await host.getByRole('button',{name:'Skip scene'}).click();
    await Promise.all(pages.map(p=>p.waitForFunction(()=>!CoopUI.waitingForFilm&&!Cinematics.playing)));
    console.log('PASS narrated Act III introduction, late arrival, individual skip and shared resume');
    await both('desert_wastes');await visit(guest,0);
    const dial=guest.locator('.road-wheels button');
    for(let i=0;i<3;i++)for(let n=0;n<3&&!(await dial.nth(i).getAttribute('class'))?.includes('aligned');n++)await dial.nth(i).click();
    if(process.env.SAGA_SHOTS)await guest.screenshot({path:'tmp/sundial-coop.jpg'});
    await guest.getByRole('button',{name:'Open the sun road'}).click();
    await guest.getByRole('button',{name:/Cross to /}).click();
    await guest.waitForFunction(()=>Regions.entry(Game.state).paid);
    await host.waitForFunction(()=>Regions.entry(Game.state).paid);
    console.log('Shared sun road open');
    await both('cathedral_cinderwatch');
    await visit(guest,0);
    await guest.waitForFunction(()=>Sfx.speaking?.playing&&Sfx.speaking.scope==='road');
    await guest.getByRole('button',{name:'Leave the glass'}).click();
    await visit(guest,1);
    await guest.getByText('The host chooses a vow for the whole party.').waitFor();
    await guest.getByRole('button',{name:'Decide later'}).click();
    await visit(host,1);
    await host.getByRole('button',{name:/Shelter.*Take 4% less/}).click();
    await guest.waitForFunction(()=>Regions.entry(Game.state).done==='shelter');
    assert.ok(await guest.evaluate(()=>Regions.progress(Game.state).incoming===4&&DATA.ROADS.alternate(Game.state,'cinder_flank')));
    assert.deepEqual(errors,[]);
    console.log('PASS local relay · desktop host, mobile guest, shared sun road, voiced mirror and vow');
  }catch(e){
    console.log(errors.slice(0,3));
    for(const page of pages)console.log(await page.evaluate(()=>[Game.state?.map?.id,document.querySelector('.road-panel')?.innerText,document.querySelector('#msglog')?.innerText?.slice(-220)]).catch(()=>null));
    throw e;
  }finally{await browser.close();await relay.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
