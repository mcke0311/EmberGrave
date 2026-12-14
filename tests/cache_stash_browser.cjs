'use strict';
// In an isolated context, exercise actual slot hit testing, persistence, and ground drops.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.on('pageerror',e=>errors.push(e.stack));
    await page.goto(base+'/index.html');await page.waitForSelector('#titleMenu button',{timeout:120000});
    await page.keyboard.press('Shift');
    await page.evaluate(async()=>{
      Sfx.init();Sfx.setVol('master',.01);
      await Game.newGame('Storage QA','vanguard',false);
      await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
      Game.debugFlags.god=true;UI.closeAll();
      // A v2 strongbox used the same array of items and no page metadata.
      // Fill every original cell, including equipment at the old bottom edge.
      const prior=Game.state.player.stash=Items.makeGrid(10,6);
      const blade=Items.fromBase('shortsword');
      Items.place(prior,blade,10-blade.w,6-blade.h);
      for(let i=0;i<60-blade.w*blade.h;i++)if(!Items.autoPlace(prior,Items.makeJewel(18)))throw Error('Old box filled too soon');
      const keys=box=>box.items.map(it=>[it.baseId,it.kind,it.gx,it.gy,it.w,it.h].join('/')).sort().join(',');
      const layout=keys(prior);
      Game.saveGame();await Game.loadGame(Game.listSaves()[0].slot);UI.closeAll();
      const p=Game.state.player;
      if(p.stash.h!==24||p.stash.pageRows!==6||keys(p.stash)!==layout)throw Error('Old strongbox layout changed');
      UI.openStorage();
      if(!document.querySelector('#panelLeft .storage-tab').innerText.includes('60 / 60'))throw Error('Old first page is incomplete');
      UI.closeAll();p.stash.items=[];p.inv.items=[];
      Items.place(p.inv,Items.makeJewel(40),0,0);
      Items.place(p.inv,Items.makeJewel(20),1,0);
      UI.openStorage();
    });
    const boxes=page.locator('#panelLeft .storage-tab'),pack=page.locator('#panelRight .invgrid .invitem');
    assert.equal(await boxes.count(),4);assert.equal(await pack.count(),2);
    await boxes.last().click();await pack.first().click({modifiers:['Shift']});
    assert.equal(await pack.count(),1);assert.match(await boxes.last().innerText(),/1 \/ 60/);
    await pack.first().click();
    await page.locator('#panelLeft .invcell').last().click({force:true});
    const positions=()=>page.evaluate(()=>Game.state.player.stash.items.map(it=>[it.gx,it.gy]));
    assert.deepEqual(await positions(),[[0,18],[9,23]]);
    if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/stash-last.jpg',quality:90});
    await boxes.first().click();assert.equal(await page.locator('#panelLeft .invitem').count(),0);
    await boxes.last().click();
    await page.locator('#panelLeft .invitem').first().click({modifiers:['Shift']});
    assert.deepEqual(await positions(),[[9,23]]);
    await page.evaluate(async()=>{
      UI.closeAll();Game.saveGame();await Game.loadGame(Game.listSaves()[0].slot);UI.closeAll();
    });
    assert.deepEqual(await positions(),[[9,23]]);
    assert.deepEqual(await page.evaluate(()=>{
      const p=Game.state.player, tall=Items.fromBase('shortsword'), s=p.stash;
      const test=[tall.h>1,![5,11,17].some(y=>Items.fits(s,tall,0,y))];
      for(let i=0;i<239;i++)if(!Items.autoPlace(s,Items.makeJewel(40)))throw Error('early capacity limit at '+i);
      test.push(s.items.length===240,!Items.canAutoPlace(s,Items.makeJewel(20)),Items.tidy(s));
      for(let i=0;i<p.inv.w*p.inv.h-1;i++)Items.autoPlace(p.inv,Items.makeJewel(20));
      test.push(p.inv.items.length===p.inv.w*p.inv.h);Game.saveGame();return test;
    }),[true,true,true,true,true,true]);
    const drops=await page.evaluate(()=>{
      const w=Game.state,p=w.player,m=w.map,items=p.inv.items.length,gold=p.gold;
      // Simulate a chest with a blocked footprint beside the player.
      const ox=(p.x|0)+1,oy=p.y|0,index=ox+oy*m.w,before=m.blocked[index];
      m.blocked[index]=1;
      const open=(kind,ev={})=>{
        const chest={x:ox+.5,y:oy+.5,type:'chest',interact:'event',event:true,ev:{kind,name:'QA chest',...ev}};
        m.props.push(chest);Game.coop.interactCommitted(chest,p);
        if(!chest.opened||!chest.spent)throw Error('cache did not open');
        const n=w.ground.length;Game.coop.interactCommitted(chest,p);
        if(w.ground.length!==n)throw Error('cache paid twice');
      };
      open('gold');open('glyph',{count:4});open('cache',{drops:3});
      const loose=w.ground.filter(g=>g.cacheDrop), glyph=loose.find(g=>g.item?.kind==='glyph');
      if(!glyph||!loose.some(g=>g.gold))throw Error('cache missing glyphs or gold');
      for(const g of loose)if(!TerrainNavigation.clear(m,g.x,g.y,.36)||m.hazard[(g.x|0)+(g.y|0)*m.w]||g.surfaceId!==0||g.toss<=0)throw Error('unsafe cache drop');
      Game.pickupGround(glyph);
      if(!w.ground.includes(glyph)||p.gold!==gold||p.inv.items.length!==items)throw Error('cache skipped ground or full bag');
      m.blocked[index]=before;
      Game.saveGame();return loose.filter(g=>g.item).length;
    });
    assert.ok(drops>=4);
    await page.evaluate(async()=>{await Game.loadGame(Game.listSaves()[0].slot);UI.closeAll();});
    const check=()=>page.evaluate(()=>[Game.state.player.stash.items.length,Game.state.ground.filter(g=>g.cacheDrop&&g.item).length]);
    assert.deepEqual(await check(),[240,drops]);
    await page.evaluate(async()=>{
      const s=Game.state,p=s.player;Items.remove(p.inv,p.inv.items[0]);
      Game.pickupGround(s.ground.find(g=>g.item?.kind==='glyph'));
      Game.saveGame();await Game.loadGame(Game.listSaves()[0].slot);UI.closeAll();
    });
    assert.deepEqual(await check(),[240,drops-1]);
    // Read the actual canvas plates, even at a non-default viewport scale.
    // All items have the same world position, so the offset labels are the
    // only way to select a specific one.
    await page.evaluate(()=>{
      const s=Game.state,p=s.player,ctx=document.getElementById('view').getContext('2d');
      Items.remove(p.inv,p.inv.items[0]);s.ground=[];window.qaNames={};
      const fill=ctx.fillText.bind(ctx);
      ctx.fillText=(text,x,y,...args)=>{
        if(String(text).startsWith('Chipped sunstone ')){
          const m=ctx.getTransform(),r=ctx.canvas.getBoundingClientRect();
          const sx=r.width/ctx.canvas.width,sy=r.height/ctx.canvas.height;
          qaNames[text]={x:r.left+(x*m.a+m.e)*sx,y:r.top+(y*m.d+m.f)*sy,w:ctx.measureText(text).width*m.a*sx};
        }
        return fill(text,x,y,...args);
      };
      for(let i=0;i<9;i++){
        const it=Items.makeJewel(40);it.name=it.baseName='Chipped sunstone '+(i+1);it.identified=true;
        s.ground.push({item:it,x:p.x,y:p.y,surfaceId:p.surfaceId||0,toss:0,cacheDrop:true});
      }
    });
    await page.waitForFunction(()=>Object.keys(qaNames).length===9);
    await page.waitForTimeout(500);
    const plates=await page.evaluate(()=>Object.values(qaNames));
    for(const [i,a] of plates.entries())for(const b of plates.slice(i+1))
      assert.ok(Math.abs(a.y-b.y)>14||a.x+a.w<b.x||b.x+b.w<a.x,'overlapping item names');
    if(process.env.SAGA_SHOTS)await page.screenshot({path:'tmp/cache-labels.jpg'});
    const last=await page.evaluate(()=>qaNames['Chipped sunstone 9']);
    await page.mouse.click(last.x+last.w/2,last.y-5);
    await page.waitForFunction(()=>Game.state.player.inv.items.some(it=>it.name==='Chipped sunstone 9'));
    assert.equal(await page.evaluate(()=>Game.state.ground.length),8);
    assert.deepEqual(errors,[]);
    console.log('PASS four-box UI, Shift transfer, last cell, full bag, safe cache drops, reload and single pickup');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
