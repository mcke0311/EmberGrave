// Exercise the critical route with the cinema option off and real recorded
// speech. Each run uses an isolated save and makes one decision.
const {run,boot,out}=require('./cinematics_harness.cjs');
run('embershards',async({create,check,equal})=>{
  const page=await create();
  await boot(page);
  await page.keyboard.press('Shift');
  await page.evaluate(()=>{
    Sfx.init();Sfx.setVol('master',.01);Sfx.setVol('voice',1);
    Game.options.cinematics=false;
    UI.openDialog(Game.state.npcs.find(n=>n.id==='sera'));
  });
  const play=(who,scope)=>page.waitForFunction(([who,scope])=>{
    const a=Sfx.speaking;
    return a?.playing&&a.scope===scope&&a.speaker===who;
  },[who,scope]);
  const button=name=>page.getByRole('button',{name,exact:true});
  await play('sera','dialog');
  check(await page.evaluate(()=>Sfx.speaking.text===DATA.DIALOGUE.hearth),'a town start still hears Seraneth’s warning');
  await button(await page.evaluate(()=>DATA.HUNT.promise)).click();
  await play('hero_vanguard','reply');
  check(await page.evaluate(()=>Sfx.speaking.text===DATA.HUNT.promise),'the hero can give the promise without replaying the opening');
  await page.evaluate(()=>{
    const s=Game.state;
    s.quests.q7.state='done';s.quests.q8b={state:'done'};s.quests.q9={state:'offered'};
    s.flags.choirTheft=true;
    UI.openDialog(s.npcs.find(n=>n.id==='sera'));
  });
  await page.getByRole('button',{name:/The Oathbreaker/}).click();
  await play('sera','dialog');
  check(await page.evaluate(()=>Sfx.speaking.text===DATA.QUESTS.find(q=>q.id==='q9').reminder),
    'taking the quest after the theft never sends the hero after three stones at the temple');
  await page.evaluate(()=>{
    UI.closeAll();
    const s=Game.state;
    s.quests.q9.state='done';
    s.quests.q12={state:'done'};
    s.quests.q13={state:'active'};
    UI.togglePanel('quest');
  });
  const tab=await page.evaluate(()=>DATA.QUEST_ACTS.find(a=>a.rn==='II').name);
  await page.locator('.qtab[title="'+tab+'"]').click();
  await page.locator('.qrow').filter({hasText:'The Mire Mother'}).click();
  const notes=await page.locator('.hunt-entry').allTextContents();
  check(notes.length===2&&notes[0].includes('2 of 3')&&notes[1].includes('I tried to swim'),
    'a later briefing cannot displace Tom’s last words');
  await button('Listen to Little Tom’s last words').click();
  await play('narrator','journal');
  await page.screenshot({path:out+'/last-words.png'});
  await page.evaluate(()=>UI.closeAll());
  check(await page.evaluate(()=>!Sfx.speaking),'closing the journal stops the reading');
  // Leave the final briefing unaccepted, as a player who took the portal can.
  await page.evaluate(async()=>{
    const s=Game.state;s.quests.q17={state:'done'};s.quests.q18={state:'offered'};
    for(const o of DATA.QUESTS.find(q=>q.id==='q18').objectives)DATA.CAMPAIGN.record(s,o);
    if(!await Game.enterMap('arena_vethriss'))throw Error('The throne is locked');
    const b=s.monsters.find(m=>m.defId==='vethriss');
    s.player.x=b.x+2;s.player.y=b.y;
    b.encounter.update(.01,s.player,s.map);b.takeDamage(1e9,s.player);
  });
  await play('Seraneth, Wounded','combat');
  const phase=()=>page.evaluate(()=>{
    const s=Game.state,m=s.monsters.find(m=>m.defId==='vethriss');
    return [m.encounter.phase,m.encounter.statusText(),DATA.HUNT.current(s),DATA.embershardHunt(s).count];
  });
  equal(await phase(),[0,'You promised to keep the Embershards','throne',3],'her request recalls the promise');
  await page.waitForFunction(()=>Game.state.monsters.find(m=>m.defId==='vethriss').encounter.elapsed>3.1);
  equal(await phase(),[0,'Her shadow is a serpent','throne',3],'her shadow appears before the blade');
  await page.screenshot({path:out+'/wounded.png'});
  await page.waitForFunction(()=>Game.state.flags.serpentRevealed);
  equal(await phase(),[1,'Seraneth’s blade breaks the disguise','serpent',3],'all clues precede the serpent');
  check(await page.evaluate(()=>Sfx.speaking?.speaker!=='Seraneth, Wounded'),'no pleading after the disguise falls');
  const burst=()=>page.evaluate(()=>{
    const s=Game.state,m=s.monsters.find(m=>m.defId==='vethriss');
    m.encounter.completeMechanic();m.takeDamage(1e9,s.player);
  });
  await burst();
  await page.waitForFunction(()=>{
    const e=Game.state.monsters.find(m=>m.defId==='vethriss').encounter;
    return e.bladeUntil-e.elapsed<.98;
  });
  await page.screenshot({path:out+'/blade.png'});
  await page.waitForFunction(()=>Game.state.monsters.find(m=>m.defId==='vethriss').encounter.phase===2);
  await play('vethriss','combat');
  await burst();
  await page.waitForSelector('.choicebtn');
  check(await page.evaluate(()=>Game.state.quests.q18.state==='reward'&&DATA.embershardHunt(Game.state).sealed&&
    !Game.state.flags.ending&&!Cinematics.active),'victory grants the choice before accepting the briefing');
  await play('narrator','choice');
  await play('vael','choice');
  await play('sera','choice');
  await page.getByRole('button',{name:/Seal It Away/}).click();
  await play('sera','epilogue');
  check(await page.evaluate(()=>Sfx.speaking.text===DATA.HUNT.endings.seal.line),'the Warden describes the cost');
  await play('vael','epilogue');
  await button('Return to the throne').click();
  check(await page.evaluate(()=>!Sfx.speaking&&!UI.cinematicActive()&&Game.state.quests.q18.state==='done'&&
    Game.state.unlockedDiff===1&&Game.state.flags.ending==='seal'),'normal play resumes after the ending');
}).catch(e=>{console.error(e);process.exitCode=1;});
