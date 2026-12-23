// Exercise the real chart in a disposable browser context, including on a static release.
'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';

async function checkChart(browser,phone){
  const viewport=phone?{width:640,height:360}:{width:1366,height:768};
  const page=await browser.newPage({viewport,screen:viewport,hasTouch:phone,isMobile:phone});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/'+(phone?'?touch=1':''),{timeout:120000});
  await page.waitForSelector('#titleMenu button',{timeout:120000});
  await page.keyboard.press('Shift');
  await page.evaluate(async()=>{
    Sfx.setVol('master',0);
    Game.options.cinematics=false;
    await Game.newGame('Chart review','vanguard',false);
    Game.debugFlags.god=true;
    const s=Game.state;
    s.flags.opening.stage='done';s.flags.seenIntro=true;s.sessionSeed=12345;
    UI.hideOpening();UI.closeAll();
    if(!await Game.enterMap('north_wild')||!Game.castPortal())throw Error('Could not open a portal');
    s.monsters=[];
    const {map:m,player:p}=s;
    // Two identical rare drops, one on explored ground and one under the fog.
    const at=(x,y)=>({x:Math.floor(x*m.w)+.5,y:Math.floor(y*m.h)+.5});
    window.dropPoints=[at(.48,.54),at(.71,.42)];
    const drop=({x,y},seen)=>{
      const item=Object.assign(Items.fromBase('shortsword'),{rarity:'rare',identified:false,name:'Secret Blade'});
      m.explored[(x|0)+(y|0)*m.w]=seen;
      const gi={x,y,item,surfaceId:0};
      gi.filt=LootFilter.evaluate(gi,p);
      s.ground.push(gi);
    };
    m.explored.fill(1);
    drop(dropPoints[0],1);
    drop(dropPoints[1],0);
    LootFilter.setPreset('showall');
    LootFilter.addRule({name:'Chart test',conditions:[{prop:'rarity',op:'==',value:2}],action:{minimap:'#f35ac4'}});
  });
  await page.waitForFunction(()=>Game.state.ground[0].filt.minimap==='#f35ac4');
  const toggle=async open=>{
    if(phone)await page.locator('#mobileMap').tap();
    else await page.keyboard.press('m');
    await page.waitForSelector('#mapToggle[aria-pressed='+open+']',{state:'attached'});
  };
  // Observe a complete frame. Read the actual canvas so a stale cached mark also fails.
  const frame=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Map failed to render')),10000);
    const draw=FieldChart.draw,legend=FieldChart.legend,text=[];
    FieldChart.draw=(c,m,mask,explored,ox,oy,sc,...rest)=>{
      FieldChart.draw=draw;
      draw(c,m,mask,explored,ox,oy,sc,...rest);
      const fill=c.fillText;
      c.fillText=function(label,...args){text.push(label);fill.call(this,label,...args);};
      FieldChart.legend=(...args)=>{
        FieldChart.legend=legend;
        legend(...args);
        c.fillText=fill;
        const colors=dropPoints.map(gi=>{
          const pixels=c.getImageData(ox+gi.x*sc-6,oy+gi.y*sc-6,12,12).data;
          for(let i=0;i<pixels.length;i+=4)
            if(pixels[i]===243&&pixels[i+1]===90&&pixels[i+2]===196)return true;
          return false;
        });
        clearTimeout(timeout);
        resolve({text,colors});
      };
    };
  }));
  await toggle(true);
  let chart=await frame();
  assert.ok(chart.text.includes('Portal to Frosthaven'),chart.text.join(', '));
  assert.ok(chart.text.includes('Portal')&&chart.text.includes('Loot'));
  assert.ok(!chart.text.includes('Secret Blade'));
  assert.deepEqual(chart.colors,[true,false],'only explored, marked loot');
  if(process.env.INTERFACE_SHOTS)await page.screenshot({path:'tmp/chart-field-'+viewport.width+'.png'});
  await toggle(false);
  assert.ok(await page.evaluate(()=>Game.usePortal()));
  await toggle(true);
  chart=await frame();
  assert.ok(chart.text.includes('Portal to The Fallen North'),chart.text.join(', '));
  assert.ok(!chart.text.includes('Portal to Frosthaven'));
  if(process.env.INTERFACE_SHOTS)await page.screenshot({path:'tmp/chart-home-'+viewport.width+'.png'});
  await toggle(false);
  // Let the new filter take effect in town, then revisit cached ground.
  const changed=await page.evaluate(()=>{
    LootFilter.editRule(LootFilter.rules()[0].id,{action:{hide:true,minimap:'#f35ac4'}});
    return Game.state.time;
  });
  await page.waitForFunction(t=>Game.state.time>t,changed);
  assert.ok(await page.evaluate(()=>Game.usePortal()));
  await toggle(true);
  assert.deepEqual((await frame()).colors,[false,false],'filter changed in town applies on return');
  assert.ok(await page.evaluate(()=>Game.state.ground.every(g=>g.filt.hide)));
  await page.evaluate(()=>LootFilter.editRule(LootFilter.rules()[0].id,{action:{minimap:'#f35ac4'}}));
  await page.waitForFunction(()=>!Game.state.ground[0].filt.hide);
  assert.deepEqual((await frame()).colors,[true,false],'filter change restores the marker');
  await page.evaluate(()=>Game.pickupGround(Game.state.ground[0]));
  assert.deepEqual((await frame()).colors,[false,false],'pickup removes the marker');
  await toggle(false);
  assert.ok(await page.evaluate(()=>Game.enterMap('mines')));
  await toggle(true);
  assert.ok(!(await frame()).text.some(t=>t.startsWith('Portal to ')),'unrelated map');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS field chart, portal round trip, filter, fog and pickup at '+viewport.width+'px');
}

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{for(const phone of [false,true])await checkChart(browser,phone);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
