// Run against the local review server. Each device uses a clean browser context.
'use strict';
const {chromium,webkit}=require('playwright'), assert=require('node:assert/strict'), fs=require('node:fs');
const webkitTouch=process.argv.includes('--webkit');
const base=process.env.GAME_REVIEW_URL||'http://127.0.0.1:8741';
const heroes=['vanguard','emberwitch','gravebinder','wildkeeper','veilranger'];
const errors=[],output=webkitTouch?'tmp/interface/webkit':'tmp/interface';
const snap=async(page,name)=>{
  if(!process.env.INTERFACE_SHOTS)return;
  fs.mkdirSync(output,{recursive:true});
  await page.screenshot({path:output+'/'+name+'.jpg',quality:95});
};

// Project actual world positions and inspect the active camera. No new game APIs.
async function openGame(browser,width,height,touch=false){
  const page=await browser.newPage({viewport:{width,height},screen:{width,height},hasTouch:touch,isMobile:touch});
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('response',r=>{if(r.status()>=400&&!r.url().includes('favicon'))errors.push(r.status()+' '+r.url());});
  await page.route('**/js/game.js*',route=>{
    const source=fs.readFileSync('js/game.js','utf8').replace('    init, newGame, loadGame,',`
    testFrame(){
      const c=camera(),r=canvas.getBoundingClientRect();
      const at=(x,y)=>[r.left+x*c.zoom*r.width/canvas.width,r.top+y*c.zoom*r.height/canvas.height];
      const n=state.npcs.find(n=>n.id==='sera');
      if(!conversationView)return {click:n&&at(U.isoX(n.x,n.y)-c.x,U.isoY(n.x,n.y)-c.y-surfaceLift(n.x,n.y,n.surfaceId)-26)};
      return {progress:c.t,hero:at(c.heroX,c.heroY),speaker:at(c.npcX,c.npcY),room:[c.roomX,c.roomY],zoom:c.zoom};
    },
    init, newGame, loadGame,`);
    return route.fulfill({contentType:'text/javascript',body:source});
  });
  page.setDefaultTimeout(15000);
  await page.goto(base+'/index.html'+(touch?'?touch=1':''),{timeout:120000});
  await page.waitForSelector('#titleMenu button',{timeout:120000});
  // Playwright's Windows WebKit build omits Web Audio. Only the mobile
  // presentation and input tests run here. Chrome also checks voice replay.
  if(webkitTouch)await page.evaluate(()=>{
    if(!window.AudioContext&&!window.webkitAudioContext)
      for(const key of Object.keys(Sfx))if(typeof Sfx[key]==='function')Sfx[key]=()=>{};
  });
  await page.keyboard.press('Shift');
  return page;
}

async function hero(page,id){
  await page.evaluate(async id=>{
    Sfx.init(); Sfx.setVol('master',.01);
    UI.closeAll();Game.options.cinematics=false;
    const names={vanguard:'Aldric',emberwitch:'Liora',gravebinder:'Osric',wildkeeper:'Rowan',veilranger:'Aveline'};
    await Game.newGame(names[id],id,false);
    await (await import('/tests/completed_hero_fixture.mjs')).loadCompletedHero(Game);
    Game.debugFlags.god=true;UI.closeAll();
  },id);
  await page.waitForFunction(id=>document.body.dataset.hero===id,id);
  return page.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--seal').trim());
}

async function meet(page,touch=false){
  await page.evaluate(()=>{
    const p=Game.state.player,n=Game.state.npcs.find(n=>n.id==='sera');
    p.x=n.x-.8;p.y=n.y+.8;
  });
  await page.waitForTimeout(650);
  const [x,y]=await page.evaluate(()=>Game.testFrame().click);
  if(touch)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  await page.waitForSelector('#panelCenter.conversation');
  assert.equal(await page.locator('.dlg-portrait').getAttribute('data-sheet'),'frosthaven');
}

async function checkShot(page){
  await page.waitForFunction(()=>Game.testFrame().progress===1);
  await page.evaluate(async()=>{
    const {root,speakerArt}=Conversation.current;
    await speakerArt?.decode();
    for(const image of root.querySelectorAll('.portrait img')){
      await image.decode();
      if(!image.naturalWidth || !image.getBoundingClientRect().width)throw Error('Missing portrait '+image.src);
    }
  });
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const p=await page.evaluate(()=>{
    const panel=Conversation.current.root, b=panel.getBoundingClientRect();
    const body=panel.querySelector('.dlg-body')||panel;
    const visible=el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible';
    return {...Game.testFrame(),width:innerWidth,height:innerHeight,left:b.left,top:b.top,right:b.right,bottom:b.bottom,
      fits:body.clientWidth>=body.scrollWidth-1 && body.clientHeight>62,
      clear:!['#hud','#mobileControls','#minimap','#questTracker'].some(q=>visible(document.querySelector(q)))};
  });
  const visibleWidth=p.room[1]<1?p.width:p.left,visibleHeight=p.room[1]<1?p.top:p.height;
  for(const [x,y] of [p.hero,p.speaker]){
    assert.ok(x>p.zoom*20 && x<visibleWidth-p.zoom*20 && y>p.zoom*78 && y<visibleHeight-6,JSON.stringify(p));
  }
  assert.ok(Math.abs(p.hero[0]-p.speaker[0])>=p.zoom*71,JSON.stringify(p));
  assert.ok(p.fits&&p.clear&&p.left>=0&&p.right<=p.width+1&&p.top>=0&&p.bottom<=p.height+1,JSON.stringify(p));
}
async function closed(page){
  await page.waitForFunction(()=>!Conversation.current&&!Game.testFrame().progress&&!document.body.classList.contains('in-conversation'));
  assert.equal(await page.locator('#panelCenter').getAttribute('aria-modal'),null);
}
async function effects(page,id){
  const readout=await page.evaluate(()=>{
    // Restore before the simulation advances. These are presentation inputs only.
    const s=Game.state,p=s.player;
    const change={tempo:2,tempoUntil:s.time+5,staticChg:12,boneWard:{hp:71.2,until:s.time+10},
      form:'fang',drawing:{t:.45,maxDraw:.9}};
    const saved=Object.fromEntries(Object.keys(change).map(k=>[k,p[k]]));
    const trap={owner:p,ttl:5};
    const read=()=>{UI.refreshHUD();return document.getElementById('combatReadout').textContent;};
    try{
      Object.assign(p,change);
      const active=read(),phone=document.getElementById('mobileCompany').textContent;
      p.drawing=null;s.traps.push(trap);
      return [active,phone,read()];
    } finally {
      if(s.traps.at(-1)===trap)s.traps.pop();
      Object.assign(p,saved);UI.refreshHUD();
    }
  });
  const expected={vanguard:'Tempo 2/3',emberwitch:'Static 12/20',gravebinder:'Ward 72',wildkeeper:'Wolf form',veilranger:'Draw 50%'}[id];
  assert.deepEqual(readout,[expected,expected,id==='veilranger'?'Traps 1/4':expected]);
}
async function buffClock(page){
  await page.evaluate(()=>{
    const s=Game.state;
    s.player.buffs.push(...DATA.EVENTS.filter(e=>e.kind==='buff').map(e=>({...e.buff,until:s.time+30})));
    UI.refreshBuffs();
  });
  assert.equal(await page.locator('#buffs .buffico > svg[data-sheet=arms]').count(),4);
  const time=()=>page.locator('#buffs .bt').first().innerText();
  await page.waitForFunction(()=>document.querySelector('#buffs .bt').innerText==='29s');
  await meet(page);await checkShot(page);
  const stopped=await time();
  await page.waitForTimeout(1250);
  assert.equal(await time(),stopped,'buff timers should pause with solo dialogue');
  await page.keyboard.press('Escape');await closed(page);
  await page.evaluate(()=>{Game.state.player.buffs=[];UI.refreshBuffs();});
}
async function desk(page){
  const seals=new Set([await hero(page,heroes[0])]);
  const counts=await page.evaluate(async()=>{
    const people=Object.entries(DATA.TOWN_RESIDENTS).flatMap(([sheet,list])=>list.map((resident,i)=>{
      const node=Conversation.face({...resident,spriteOpts:{npcArt:resident.art}});
      if(!node||node.dataset.sheet!==sheet||Number(node.dataset.cell)!==i)throw Error(resident.art);
      return node.dataset.sheet+':'+node.dataset.cell;
    }));
    for(const id of ['Mara','Iven','halla','anwen','Nell','Dain','Ada','Pell','Rue','Ilyan','Nessa','Jory','Fen','Elian',
      'surv_woman','surv_watch','surv_elder','Talla','Bastion sentry','Keeper of Karrhal','The Rimebound Captain',
      ...Object.keys(DATA.ENEMIES).filter(id=>DATA.ENEMIES[id].aggroLines?.length)]){
      const p=Conversation.face(id);
      people.push(p.dataset.sheet+':'+p.dataset.cell);
    }
    const paths=['bindings/binding','bindings/heraldry','bindings/rims','bindings/leather','bindings/realms','bindings/chart',...['town','frosthaven','marshcamp','khalcamp','hellgate','heroes','roads','remnants','adversaries','oathsworn'].map(s=>'portraits/'+s)];
    const fullSize=Object.values(DATA.TOWN_RESIDENTS).flat().map(p=>'speakers/'+p.art);
    paths.push(...fullSize);
    const talents=Object.values(DATA.SKILLS).concat(DATA.skillById('field_orders'));
    const icons=talents.map(s=>SkillIcons.create(s)).concat(
      ['sword','axe','mace','dagger','spear','bow','crossbow','wand','staff'].map(w=>SkillIcons.create(DATA.BASIC_ATTACK,44,w))
    );
    const paints=new Set(),cells=new Set();
    for(const svg of icons){
      const {sheet,cell,skill}=svg.dataset;
      const capacity=sheet==='gravebinder_rites'?4:24;
      if(!sheet||!(Number(cell)>=0&&Number(cell)<capacity)||cells.has(sheet+':'+cell))throw Error('Check painting for '+skill);
      paints.add('arts/'+sheet);cells.add(sheet+':'+cell);
      if(!svg.querySelector('image')?.href.baseVal.endsWith('/arts/'+sheet+'.webp'))throw Error('Missing image for '+skill);
    }
    const sheets=['vanguard','emberwitch','gravebinder','gravebinder_rites','wildkeeper','veilranger','arms'];
    if(paints.size!==sheets.length||sheets.some(sheet=>!paints.has('arts/'+sheet)))throw Error('Unexpected skill sheets: '+[...paints].join(', '));
    await Promise.all([...paths,...paints].map(path=>{const img=new Image();img.src='assets/ui/'+path+'.webp';return img.decode();}));
    return [people.length,new Set(people).size];
  });
  assert.equal(counts[0],counts[1],'distinct characters received duplicate portraits');
  console.log(counts[0]+' town, opening, road and enemy portraits verified');
  await meet(page);
  const state=()=>page.evaluate(()=>{
    const {time,player:p}=Game.state,n=Conversation.current.npc;
    return [time,p.x,p.y,p.hp,n.x,n.y,p.belt.map(i=>i?.count)];
  });
  const before=await state();
  await checkShot(page);await snap(page,'talk');
  await page.keyboard.press('End');assert.equal(await page.locator('.dlgopt:focus').innerText(),'Farewell');
  await page.keyboard.press('ArrowDown');assert.equal(await page.locator('.dlgopt:focus').getAttribute('data-ordinal'),'1');
  await page.keyboard.press('Tab');assert.ok(await page.evaluate(()=>document.activeElement.closest('.conversation')!==null));
  const topic=await page.evaluate(()=>Conversation.current.npc.def.talk[0]);
  const ordinal=await page.getByRole('button',{name:topic.q,exact:true}).getAttribute('data-ordinal');
  await page.keyboard.press(ordinal);
  await page.waitForSelector('.dlg-hero');
  assert.equal(await page.locator('.dlgtext').innerText(),topic.a);
  await page.keyboard.press('r');
  await page.waitForFunction(()=>Sfx.speaking?.speaker==='hero_vanguard');
  await page.keyboard.press('i');await page.keyboard.press('m');
  assert.deepEqual(await state(),before,'solo conversation moved the actors, advanced play or used a potion');
  assert.equal(await page.locator('#panelRight:visible').count(),0);
  await snap(page,'exchange');
  for(const [width,height] of [[1024,720],[640,360],[390,844],[1366,768]]){
    await page.setViewportSize({width,height});await checkShot(page);await snap(page,'talk-'+width);
  }
  await page.keyboard.press('Escape');await closed(page);
  assert.equal(await page.locator('#escmenu:visible').count(),0);
  await page.keyboard.press('m');assert.equal(await page.locator('#mapToggle').getAttribute('aria-pressed'),'true');
  await page.waitForTimeout(300);await snap(page,'chart');
  await page.keyboard.press('i');assert.equal(await page.locator('#mapToggle').getAttribute('aria-pressed'),'false');
  await page.keyboard.press('m');assert.equal(await page.locator('.panel:visible').count(),0);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{
    const n=Game.state.npcs.find(n=>n.id==='hewn'),p=Game.state.player;
    p.x=n.x+.6;p.y=n.y+.64;UI.openDialog(n);
  });
  await checkShot(page);
  const portrait=await page.locator('.dlg-portrait').getAttribute('data-cell');
  await page.getByRole('button',{name:'Trade',exact:true}).click();await closed(page);
  assert.equal(await page.locator('.vendor-portrait').getAttribute('data-cell'),portrait);
  await page.locator('.shop-entry').last().click();
  assert.ok(await page.locator('.shop-list').evaluate(l=>l.scrollHeight<=l.clientHeight||l.scrollTop>0),'shop lost scroll position');
  await snap(page,'vendor');await page.keyboard.press('Escape');
  await buffClock(page);
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [i,id] of heroes.entries()){
    if(i)seals.add(await hero(page,id));
    await effects(page,id);
    await page.evaluate(()=>{
      const p=Game.state.player,n=Game.state.npcs.find(n=>n.id==='sera');
      p.x=n.x+.8;p.y=n.y-.7;
      UI.openDialog(n);
    });
    await checkShot(page);
    await page.getByRole('button',{name:topic.q,exact:true}).click();
    assert.equal(await page.locator('.dlg-hero').getAttribute('data-cell'),String(i));
    await snap(page,id+'-reply');
    await page.locator('#panelCenter .pclose').click();await closed(page);
    await page.keyboard.press('c');
    assert.equal(await page.locator('.sheet-portrait').getAttribute('data-cell'),String(i));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.pause-portrait').getAttribute('data-cell'),String(i));
    await page.keyboard.press('Escape');
    await snap(page,id);
  }
  assert.equal(seals.size,heroes.length,'two classes use the same crest');
  await page.locator('#skillR').click();
  assert.equal(await page.locator('#skillPick .pickopt[aria-pressed=true]').getAttribute('aria-label'),'Assign Attack');
  await page.locator('#skillPick .picker-talents').click();
  await page.locator('.skill-learn').click();
  await page.keyboard.press('Escape');
  await page.locator('#skillR').click();
  assert.equal(await page.locator('#skillPick .pickopt').count(),2);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('#skillPick .pickopt:focus').getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#skillR:focus').count(),1);
  await page.evaluate(async()=>{
    const s=Game.state;
    s.quests.q8={state:'done'};s.quests.q12={state:'done'};
    s.flags.seen_act2=true;s.flags.regions={weeping_marsh:{done:true}};
    await Game.enterMap('marshcamp','default');
    const n=s.npcs.find(n=>n.ferryId);
    s.player.x=n.x+.8;s.player.y=n.y-.75;
    Game.interact(n);
  });
  await page.waitForSelector('dialog.conversation[open] .portrait');
  await checkShot(page);await snap(page,'ferry');
  await page.evaluate(()=>Sfx.stopVoice('road'));
  await page.keyboard.press('r');
  await page.waitForFunction(()=>Sfx.speaking?.scope==='road');
  await page.keyboard.press('Escape');
  await closed(page);
  assert.equal(await page.evaluate(()=>UI.escOpen()||UpgradeUI.active),false,'closing a conversation also paused the game');
}
async function phone(page,width,height){
  await hero(page,'gravebinder');await meet(page,true);
  await checkShot(page);await snap(page,'touch-'+width);
  const firstPainting=await page.locator('.dlg-portrait img').elementHandle();
  assert.ok(await page.locator('#workspaceClose').isVisible());
  assert.ok(await page.locator('.dlgopt').evaluateAll(list=>list.every(b=>b.getBoundingClientRect().height>=44)));
  await page.locator('.dlg-body').evaluate(el=>el.scrollTop=el.scrollHeight);
  await page.waitForSelector('.dlg-body:not(.more-below)');
  await page.getByRole('button',{name:'Farewell',exact:true}).tap();await closed(page);
  await meet(page,true);
  assert.ok(await firstPainting.evaluate(img=>img.isConnected&&img.complete&&img.naturalWidth>0),
    'reopening the same conversation should reuse the painting');
  await firstPainting.dispose();
  await checkShot(page);
  const portrait=await page.locator('.dlg-portrait').elementHandle();
  await page.locator('.dlgopt[data-ordinal="2"]').tap();
  assert.ok(await portrait.evaluate(el=>el.isConnected),'the same speaker stays visible through the reply');
  await portrait.dispose();
  await checkShot(page);
  if(width===844)assert.ok(await page.locator('.dlg-body').evaluate(el=>el.clientHeight>=el.scrollHeight-1),'short topic should fit');
  await snap(page,'answer-'+width);
  await page.locator('#workspaceClose').tap();await closed(page);
  await page.evaluate(()=>UI.openShrine());
  await page.locator('#wp-tab-1').tap();await snap(page,'travel-'+width);
  await page.locator('#workspaceClose').tap();
  assert.equal(await page.locator('#mobileAttack:visible').count(),1);
  await effects(page,'gravebinder');
  await page.locator('#mobileMap').tap();
  await page.waitForSelector('#mobileMap[aria-pressed=true]');
  assert.equal(await page.locator('#mobileAttack').isVisible(),false);
  await page.waitForTimeout(300);await snap(page,'chart-'+width);
  await page.touchscreen.tap(width/2,height/2);
  await page.waitForSelector('#mobileMap[aria-pressed=false]');
  assert.equal(await page.locator('#mobileAttack').isVisible(),true);
  assert.equal(await page.evaluate(()=>Game.state.player.command?.type||null),null);
  console.log('Touch '+width+' × '+height+' passed');
}
(async()=>{
  const browser=webkitTouch?await webkit.launch({headless:true}):await chromium.launch({channel:'chrome',headless:true});
  try{
    if(!webkitTouch){
      const pc=await openGame(browser,1366,768);
      await desk(pc);await pc.close();
    }
    for(const [w,h] of [[844,390],[568,320]]){
      const p=await openGame(browser,w,h,true);await phone(p,w,h);await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log(webkitTouch?'PASS WebKit dialogue, framing and touch controls':
      'PASS class bindings, portraits, camera framing, keyboard, trade, map and touch interaction');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
