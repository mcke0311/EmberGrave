/* Enter each act, revisit the destination, resolve former story triggers,
   and choose each ending from the same isolated uncommitted save. */
const {run,boot,ready,ids,out}=require('./cinematics_harness.cjs');
run('progression',async({create,check,equal})=>{
  let page;
  async function setup(options={}){
    page=await create(options);
    await page.route(/\/js\/game\.js(?:\?|$)/,async route=>{
      const response=await route.fetch(),body=(await response.text()).replace('    init, newGame, loadGame,',
        '    __cineQA:{interactStory,beaconQuestKill,flush:dt=>{state.time+=dt;for(let i=delayed.length-1;i>=0;i--)if(state.time>=delayed[i].t){const fn=delayed[i].fn;delayed.splice(i,1);fn();}},input:()=>({mouse:{...mouse},touch:{...touch}})},\n    init, newGame, loadGame,');
      await route.fulfill({response,body});
    });
    await boot(page);
    await page.evaluate(()=>{
      const request=Cinematics.request;
      window.requests=[];
      Cinematics.request=(id,options)=>{requests.push(id);return request(id,options);};
    });
  }
  const button=name=>page.getByRole('button',{name,exact:typeof name==='string'});
  async function travel(zone){
    await page.evaluate(async zone=>{
      if(Cinematics.active)throw Error('Unexpected interruption before '+zone);
      if(Game.state.map.bossArena)Game.state.map.bossArena.sealed=false;
      UI.closeAll();
      if(!await Game.enterMap(zone))throw Error('Fixture could not enter '+zone);
      Game.state.monsters=[];Game.state.fx=[];Game.state.projectiles=[];
    },zone);
  }
  async function arrival(id,zone,alreadyHere=false){
    if(!alreadyHere)await travel(zone);
    const state=await ready(page,id);
    check(!state.replay&&state.presentation==='illustrated'&&await page.evaluate(zone=>Game.state.map.id===zone,zone),
      id+' on first arrival in '+zone);
    if(id==='act3')await page.evaluate(()=>Cinematics.tick(100));
    else await button('Skip scene').click();
    check(await page.evaluate(id=>!Cinematics.active&&Game.state.characterFlags.cinematics.seen[id],id),id+' viewed once');
    await travel(zone);
    check(await page.evaluate(()=>!Cinematics.active),id+' never repeats');
  }
  async function guardedObject(zone,object,boss,prerequisite,guard){
    await page.evaluate(({prerequisite,guard})=>{
      const s=Game.state;s.quests[prerequisite]={state:'done'};
      for(const key of DATA.ROADS.ids(guard))DATA.CAMPAIGN.markSite(s,'guard_'+key);
    },{prerequisite,guard});
    await travel(zone);
    const result=await page.evaluate(({object,boss})=>{
      const s=Game.state,prop=s.map.props.find(p=>p.storyId===object);
      const interact=()=>Game.__cineQA.interactStory(prop);
      const found=()=>DATA.CAMPAIGN.found(s,s.map.id,object);
      delete s.flags['dead_'+boss+'@0'];interact();const guarded=!found();
      s.flags['dead_'+boss+'@0']=true;interact();
      const journal=JSON.stringify(s.flags.campaign);interact();
      return guarded&&found()&&!Cinematics.active&&JSON.stringify(s.flags.campaign)===journal;
    },{object,boss});
    check(result,object+' stays protected, then grants credit exactly once without a film');
  }
  await setup();
  await arrival('act1','north_wild');
  await travel('mines');
  check(await page.evaluate(()=>!Cinematics.active&&!Game.state.quests.q8),'the mines can be explored without the rescue quest');
  await travel('frosthaven');
  await page.evaluate(()=>{Game.state.quests.q8={state:'reward',count:3};UI.openDialog(Game.state.npcs.find(n=>n.id==='bryn'));});
  await button(/Those Who Hid.*claim reward/).click();
  check(await page.evaluate(()=>Game.state.quests.q8.state==='done'&&Game.state.npcs.some(n=>n.id==='freed')&&
    !Cinematics.active&&document.getElementById('questReceipt').innerText.includes('Those Who Hid')),
    'rescue grants the reward and receipt immediately');
  await travel('north_wild');
  check(await page.evaluate(()=>{
    const s=Game.state;s.quests.q8b={state:'active',beacons:0};
    const kill=a=>Game.__cineQA.beaconQuestKill({defId:'beacon',beaconId:a.id,x:a.x,y:a.y});
    const anchors=s.map.frontier.anchors.beacons;
    kill(anchors[2]);kill(anchors[0]);kill(anchors[0]);Game.__cineQA.flush(1);
    return !Cinematics.active&&s.quests.q8b.beacons===2&&!s.characterFlags.cinematics.unlocked.oathsworn;
  }),'two distinct stones cannot start the Oathsworn scene');
  await page.evaluate(()=>{
    const a=Game.state.map.frontier.anchors.beacons[1];
    Game.__cineQA.beaconQuestKill({defId:'beacon',beaconId:a.id,x:a.x,y:a.y});
    Game.__cineQA.flush(.65);
  });
  const scene=await ready(page,'oathsworn');
  check(!scene.replay&&scene.duration===13,'the third broken beacon introduces the three guards');
  const held=await page.evaluate(()=>Game.state.time);
  await page.waitForTimeout(250);
  check(await page.evaluate(t=>Game.state.time===t&&!Game.state.monsters.some(m=>m.def.oathBeacon),held),
    'the encounter waits for the film');
  await button('Skip scene').click();
  await page.waitForFunction(()=>Game.state.monsters.some(m=>m.def.oathBeacon));
  check(await page.evaluate(()=>{
    const s=Game.state,guards=s.monsters.filter(m=>m.def.oathBeacon);
    for(const a of s.map.frontier.anchors.beacons)
      Game.__cineQA.beaconQuestKill({defId:'beacon',beaconId:a.id,x:a.x,y:a.y});
    return s.characterFlags.cinematics.seen.oathsworn&&requests.filter(id=>id==='oathsworn').length===1&&
      guards.length===3&&guards.every(m=>s.map.frontier.anchors.beacons.some(a=>
        a.id===m.def.oathBeacon&&a.x===m.x&&a.y===m.y));
  }),'skipping releases a single zombie at each of the three stones');
  await page.evaluate(async()=>{
    const s=Game.state;s.flags.fn_temple_open=true;s.quests.q8b.state='done';
    if(!await Game.enterMap('arena_korvath'))throw Error('Temple failed to load');
    const m=s.monsters.find(m=>m.defId==='korvath'),p=s.player;
    p.x=m.x+2;p.y=m.y;m.encounter.update(.01,p,s.map);m.takeDamage(1e8,p,{},'phys');
  });
  await page.waitForFunction(()=>Game.state.monsters.some(m=>m.encounter?.stage==='theft'&&m.encounter.timer<.95));
  await page.screenshot({path:out+'/choir-enters.png'});
  const theft=await ready(page,'theft');
  check(!theft.replay&&await page.evaluate(()=>{
    const s=Game.state,m=s.monsters.find(m=>m.defId==='korvath'),h=DATA.embershardHunt(s);
    return h.theft&&!h.first&&m.encounter.phase===0&&m.hp===m.maxHp*.5;
  }),'the live entrance precedes the theft, the film holds the fight at half health');
  await button('Skip scene').click();
  await page.waitForFunction(()=>Game.state.monsters.some(m=>m.defId==='korvath'&&m.encounter.phase===1));
  check(await page.evaluate(()=>{
    const s=Game.state,m=s.monsters.find(m=>m.defId==='korvath');
    m.encounter.reset();
    s.player.x=m.x+2;s.player.y=m.y;
    m.encounter.update(.01,s.player,s.map);m.takeDamage(1e8,s.player,{},'phys');
    m.encounter.update(.01,s.player,s.map);m.takeDamage(1e8,s.player,{},'phys');
    return m.dead&&s.quests.q9.state==='reward'&&DATA.embershardHunt(s).count===1&&
      requests.filter(id=>id==='theft').length===1&&s.characterFlags.cinematics.seen.theft;
  }),'a retry after the theft grants the first Embershard once even before accepting q9');
  await travel('frosthaven');
  check(await page.evaluate(()=>{
    const s=Game.state;Game.completeQuest('q9');
    const award=()=>JSON.stringify([s.player.gold,s.player.xp,s.player.skillPts,s.player.inv]);
    const first=award();Game.completeQuest('q9');
    return !Cinematics.active&&s.quests.q9.state==='done'&&s.shrines.includes('marshcamp')&&first===award()&&
      document.getElementById('questReceipt').innerText.includes('Oris')&&!s.characterFlags.cinematics.unlocked.act2;
  }),'turn-in grants one reward and opens the route without playing the next introduction');
  await arrival('act2','marshcamp');
  await guardedObject('arena_mire_mother','mire_shard','mire_mother','q11','procession');
  await page.evaluate(()=>{Game.state.quests.q12={state:'done'};});
  await arrival('act3','khalcamp');
  await page.evaluate(()=>{
    Game.state.quests.q13={state:'done'};
    for(const key of DATA.ROADS.ids('prison'))DATA.CAMPAIGN.markSite(Game.state,'guard_'+key);
  });
  await travel('sand_tombs');
  check(await page.evaluate(()=>{
    const s=Game.state;s.quests.q14={state:'active'};
    Game.__cineQA.interactStory(s.npcs.find(n=>n.storyId==='imprisoned_scholar'));
    return !Cinematics.active&&!s.npcs.some(n=>n.storyId==='imprisoned_scholar')&&DATA.CAMPAIGN.found(s,'sand_tombs','imprisoned_scholar');
  }),'rescue removes the captive immediately');
  await guardedObject('arena_azram','fortress_map','azram','q14','audience');
  await page.evaluate(()=>{Game.state.quests.q15={state:'done'};});
  await arrival('act4','cathedral1');
  await page.evaluate(()=>{Game.state.quests.q16={state:'active'};Game.state.quests.q17={state:'active'};});
  check(await page.evaluate(async()=>!(await Game.enterMap('arena_empty_archangel'))),'soul ward still rejects early entry');
  check(await page.evaluate(async()=>!(await Game.enterMap('arena_malthoron'))),'seals, sword and priests still guard their arena');
  await page.evaluate(()=>{Game.state.quests.q16={state:'done'};Game.state.quests.q17={state:'done'};});
  await travel('arena_malthoron');
  await page.evaluate(()=>{
    const s=Game.state;s.flags['dead_malthoron@0']=true;
    Game.__cineQA.interactStory(s.map.props.find(p=>p.storyId==='hell_portal'));
  });
  await arrival('act5','hellgate',true);
  check(await page.evaluate(()=>Game.state.quests.q17.state==='done'),'portal travel preserves q17');
  // The story campaign suite exercises the road objectives in detail.
  await page.evaluate(()=>{for(const o of DATA.QUESTS.find(q=>q.id==='q18').objectives)DATA.CAMPAIGN.record(Game.state,o);});
  await travel('arena_vethriss');
  await page.evaluate(()=>{
    const s=Game.state,arena=s.map.bossArena,boss=new Monster('vethriss',arena.cx,arena.cy);
    s.quests.q18={state:'active'};boss.dead=true;s.monsters.push(boss);
    Game.onMonsterDeath(boss,s.player);Game.__cineQA.flush(4);
  });
  equal(await page.locator('.choicebtn').count(),3,'the last boss opens all three choices directly');
  check(await page.evaluate(()=>!Cinematics.active&&!Game.state.flags.ending&&!document.activeElement.matches('.choicebtn')),'no interstitial or preselection');
  await page.keyboard.press('Escape');
  check(await page.evaluate(()=>!Game.state.flags.ending),'Escape cannot choose an ending');
  await page.evaluate(()=>UI.closeEsc());
  await page.screenshot({path:out+'/last-core-choice.png'});
  const unchosen=await page.evaluate(()=>{
    Game.state.quests.q18={state:'reward'};Game.saveGame();
    const slot=Game.listSaves().find(s=>s.name==='Intro QA').slot;
    Game.saveAndQuit();
    return {slot,record:localStorage.getItem(slot)};
  });
  for(const [key,title] of [['destroy','Destroy the Core'],['give','Give It to Seraneth'],['seal','Seal It Away']]){
    await page.evaluate(async({slot,record})=>{localStorage.setItem(slot,record);await Game.loadGame(slot);},unchosen);
    equal(await page.locator('.choicebtn').count(),3,'unchosen finale restored for '+key);
    check(await page.evaluate(()=>{
      const copy=document.querySelector('#cinematic').innerText;
      return copy.includes(DATA.HUNT.lines.restored[1])&&copy.includes(DATA.HUNT.lines.warden[1])&&copy.includes(DATA.DIALOGUE.choice);
    }),'the restored Core, sealed gates and the Warden’s identity survive a reload');
    await button(new RegExp(title,'i')).click();
    await button('Return to the throne').waitFor();
    check(await page.evaluate(key=>document.querySelector('#cinematic').innerText.includes(DATA.HUNT.endings[key].line),key),'immediate consequence for '+key);
    await page.screenshot({path:out+'/epilogue-'+key+'.png'});
    const result=await page.evaluate(({slot,key})=>{
      const s=Game.state,data=JSON.parse(localStorage.getItem(slot));
      return !Cinematics.active&&s.flags.ending===key&&data.campaignsByDifficulty[0].flags.ending===key&&
        data.unlockedDiff>=1&&s.map.id==='arena_vethriss'&&Atlas.unlocked(s)&&
        !s.monsters.some(m=>m.defId==='vethriss'&&!m.dead)&&
        !Object.keys(data.characterFlags.cinematics.unlocked).some(id=>id.startsWith('ending_'));
    },{slot:unchosen.slot,key});
    check(result,key+' commits the ending, difficulty and Atlas without a movie');
    if(key==='give'){
      await button('Return to title').click();
      check(await page.evaluate(()=>!Game.state),'return to title from the epilogue');
    }else{
      await button('Return to the throne').click();
      check(await page.evaluate(()=>!UI.cinematicActive()&&Game.state.map.id==='arena_vethriss'),'resume collecting spoils after '+key);
      await page.evaluate(()=>Game.saveAndQuit());
    }
    await page.evaluate(async slot=>{await Game.loadGame(slot);},unchosen.slot);
    check(await page.evaluate(key=>Game.state.flags.ending===key&&!Cinematics.active&&!document.querySelector('.choicebtn'),key),
      key+' remains committed after reload');
    await page.evaluate(()=>Game.saveAndQuit());
  }
  equal(await page.evaluate(()=>[...new Set(requests)]),ids.slice(1),'only act arrivals, the third beacon and the theft started scenes');
  await page.close();

  // A real mobile thumbstick must be released before the first painting.
  const viewport={width:844,height:390};
  await setup({viewport,screen:viewport,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  check(await page.evaluate(()=>MobileControls.enabled&&!MobileShell.blocked),'mobile landscape shell enabled');
  const client=await page.context().newCDPSession(page);
  const stick=await page.locator('#mobileMoveZone').boundingBox();
  await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:stick.x+stick.width/2,y:stick.y+stick.height/2,radiusX:3,radiusY:3,force:1}]});
  await page.evaluate(()=>{Cinematics.request('act1',{replay:true});});
  await ready(page,'act1');
  check(await page.evaluate(()=>{
    const i=Game.__cineQA.input(),p=Game.state.player;
    return !i.touch.side&&!i.touch.x&&!i.touch.y&&!i.mouse.l&&!p.command&&!p.path;
  }),'starting playback clears held controls and movement commands');
  check(await page.locator('#mobileControls').isHidden(),'game controls are hidden during playback');
  await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.evaluate(()=>{Cinematics.setPaused(true);Cinematics.seek(2);});
  async function resizePhone(width,height){
    await page.setViewportSize({width,height});
    // MobileShell updates the game bounds on the next animation frame after resize.
    await page.waitForFunction(({width,height})=>{
      const bounds=document.querySelector('#game').getBoundingClientRect();
      return bounds.width===width&&bounds.height===height;
    },{width,height});
  }
  for(const [width,height] of [[844,390],[568,320]]){
    await resizePhone(width,height);
    const r=await page.locator('.cine-skip').boundingBox(),c=await page.locator('.cine-caption').boundingBox();
    check(r.width>=44&&r.height>=44&&r.x>=0&&r.y>=0&&r.x+r.width<=width&&c.y>=0&&c.y+c.height<=height,
      'safe readable controls on a '+width+'px touch device');
    await page.screenshot({path:out+'/touch-'+width+'.png'});
  }
  await button('Skip scene').tap();
  check(await page.evaluate(()=>!Cinematics.active&&!Game.state.player.command),'skip does not issue a movement command');
  await page.locator('#mobileControls').waitFor({state:'visible'});
  check(await page.locator('#mobileControls').isVisible(),'touch controls restored');
  await page.evaluate(()=>{
    Game.state.flags['dead_vethriss@0']=true;Game.state.quests.q18={state:'reward'};
    UI.openFinalChoice();
  });
  for(const [width,height] of [[844,390],[568,320]]){
    await resizePhone(width,height);
    check(await page.evaluate(()=>{
      const question=document.querySelector('#cinematic .cintext').getBoundingClientRect();
      const choices=[...document.querySelectorAll('.choicebtn')];
      return question.top>=0&&question.bottom<=innerHeight&&choices.length===3&&choices.every(b=>{
        const r=b.getBoundingClientRect();
        return r.x>=0&&r.right<=innerWidth&&r.y>=question.bottom&&r.bottom<=innerHeight&&r.height>=44;
      });
    }),'the question and all three choices fit on a '+width+'px touch device');
    await page.screenshot({path:out+'/last-core-choice-'+width+'.png'});
  }
  await button(/Destroy the Core/).tap();
  check(await page.evaluate(()=>Game.state.flags.ending==='destroy'&&!Cinematics.active),'third touch choice goes straight to the epilogue');
  await button('Return to the throne').tap();
}).catch(e=>{console.error(e);process.exitCode=1;});
